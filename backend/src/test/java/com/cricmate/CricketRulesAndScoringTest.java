package com.cricmate;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class CricketRulesAndScoringTest extends BaseIntegrationTest {

    @Test
    void cricketScoringRulesExtrasWicketsUndoCorrectionsAndSuperOver() throws Exception {
        AuthSession org = registerUser("Org", "sc_org_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_ORGANIZER");
        AuthSession mgr = registerUser("Mgr", "sc_mgr_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_TEAM_MANAGER");
        AuthSession scorer = registerUser("Scorer", "sc_scr_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_SCORER");

        Long teamA = createTeamWithPlayers(mgr.accessToken(), "Rule Strikers " + System.nanoTime(), "RST", "Chennai", 12);
        Long teamB = createTeamWithPlayers(mgr.accessToken(), "Rule Bowlers " + System.nanoTime(), "RBW", "Kochi", 12);
        List<Long> pA = getTeamPlayerIds(mgr.accessToken(), teamA);
        List<Long> pB = getTeamPlayerIds(mgr.accessToken(), teamB);

        // 2-over match tournament for fast complete innings testing
        var tRes = mockMvc.perform(post("/api/tournaments")
                        .header("Authorization", "Bearer " + org.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("name", "Rules Cup " + System.nanoTime()),
                                Map.entry("format", "SINGLE_ELIMINATION"),
                                Map.entry("startDate", "2026-12-10"),
                                Map.entry("endDate", "2026-12-15"),
                                Map.entry("registrationDeadline", "2026-12-14"),
                                Map.entry("maxTeams", 4),
                                Map.entry("minSquadSize", 11),
                                Map.entry("maxSquadSize", 15),
                                Map.entry("playingXiSize", 11),
                                Map.entry("oversPerInnings", 2),
                                Map.entry("wicketsPerInnings", 10),
                                Map.entry("venue", "Practice Oval")
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long tId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("data").get("id").asLong();

        for (Long tid : List.of(teamA, teamB)) {
            var r = mockMvc.perform(post("/api/tournaments/" + tId + "/registrations")
                            .header("Authorization", "Bearer " + mgr.accessToken())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("teamId", tid))))
                    .andExpect(status().isCreated())
                    .andReturn();
            Long regId = objectMapper.readTree(r.getResponse().getContentAsString()).get("data").get("registrationId").asLong();
            mockMvc.perform(post("/api/tournaments/" + tId + "/registrations/" + regId + "/approve")
                            .header("Authorization", "Bearer " + org.accessToken()))
                    .andExpect(status().isOk());
        }

        var fixRes = mockMvc.perform(post("/api/tournaments/" + tId + "/fixtures/generate")
                        .header("Authorization", "Bearer " + org.accessToken()))
                .andExpect(status().isCreated())
                .andReturn();
        Long matchId = objectMapper.readTree(fixRes.getResponse().getContentAsString()).get("data").get(0).get("id").asLong();

        // Playing XI: reject player from wrong team
        mockMvc.perform(post("/api/matches/" + matchId + "/playing-xi")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("teams", List.of(
                                Map.of("teamId", teamA, "playingXiPlayerIds", List.of(pA.get(0), pB.get(0)))
                        )))))
                .andExpect(status().isBadRequest());

        // Save valid Playing XI (11 each)
        mockMvc.perform(post("/api/matches/" + matchId + "/playing-xi")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("teams", List.of(
                                Map.of("teamId", teamA, "playingXiPlayerIds", pA.subList(0, 11), "captainPlayerId", pA.get(0)),
                                Map.of("teamId", teamB, "playingXiPlayerIds", pB.subList(0, 11), "captainPlayerId", pB.get(0))
                        )))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("LINEUP_SET"));

        // Toss: Team A wins and bats
        mockMvc.perform(post("/api/matches/" + matchId + "/toss")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tossWinnerTeamId", teamA,
                                "tossDecision", "BAT"
                        ))))
                .andExpect(status().isOk());

        // Start Innings 1
        var inn1Res = mockMvc.perform(post("/api/matches/" + matchId + "/innings")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "strikerId", pA.get(0),
                                "nonStrikerId", pA.get(1),
                                "bowlerId", pB.get(10)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long inn1Id = objectMapper.readTree(inn1Res.getResponse().getContentAsString())
                .get("data").get("currentInnings").get("inningsId").asLong();

        // 1. Idempotency test: send delivery with clientDeliveryId twice -> only counted once
        String clientKey = "offline-ball-1";
        ball(scorer.accessToken(), inn1Id, Map.of("batRuns", 1, "extraType", "NONE", "clientDeliveryId", clientKey));
        JsonNode afterDup = ball(scorer.accessToken(), inn1Id, Map.of("batRuns", 1, "extraType", "NONE", "clientDeliveryId", clientKey));
        assertEquals(1, afterDup.get("currentInnings").get("totalRuns").asInt());
        assertEquals(1, afterDup.get("currentInnings").get("legalBalls").asInt());
        // Strike rotated after 1 run -> pA[1] is now striker
        assertEquals(pA.get(1), afterDup.get("currentInnings").get("currentStrikerId").asLong());

        // 2. Wide (not a legal ball, extraRuns=1, strike stays with pA[1])
        JsonNode afterWide = ball(scorer.accessToken(), inn1Id, Map.of("batRuns", 0, "extraRuns", 1, "extraType", "WIDE"));
        assertEquals(2, afterWide.get("currentInnings").get("totalRuns").asInt());
        assertEquals(1, afterWide.get("currentInnings").get("legalBalls").asInt());
        assertEquals(1, afterWide.get("currentInnings").get("extras").get("wides").asInt());

        // 3. No Ball + 4 off bat (not legal ball, +5 runs)
        JsonNode afterNb = ball(scorer.accessToken(), inn1Id, Map.of("batRuns", 4, "extraRuns", 1, "extraType", "NO_BALL"));
        assertEquals(7, afterNb.get("currentInnings").get("totalRuns").asInt());
        assertEquals(1, afterNb.get("currentInnings").get("legalBalls").asInt());

        // 4. Illegal bowled on No Ball must be rejected
        mockMvc.perform(post("/api/innings/" + inn1Id + "/deliveries")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "batRuns", 0, "extraRuns", 1, "extraType", "NO_BALL",
                                "wicket", true, "dismissalType", "BOWLED"
                        ))))
                .andExpect(status().isBadRequest());

        // 5. Run out on legal ball (bowler NOT credited wicket!) + nextBatter pA[2]
        JsonNode afterRo = ball(scorer.accessToken(), inn1Id, Map.of(
                "batRuns", 0, "extraType", "NONE",
                "wicket", true, "dismissalType", "RUN_OUT",
                "dismissedPlayerId", pA.get(1), "fielderId", pB.get(0),
                "nextBatterId", pA.get(2)
        ));
        assertEquals(1, afterRo.get("currentInnings").get("totalWickets").asInt());
        assertEquals(0, afterRo.get("currentInnings").get("bowlingTable").get(0).get("wickets").asInt());

        // 6. Undo that run out -> wickets back to 0, legalBalls back to 1
        var undoRes = mockMvc.perform(post("/api/innings/" + inn1Id + "/undo")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "Wrongly pressed out"))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode afterUndo = objectMapper.readTree(undoRes.getResponse().getContentAsString()).get("data");
        assertEquals(0, afterUndo.get("currentInnings").get("totalWickets").asInt());
        assertEquals(1, afterUndo.get("currentInnings").get("legalBalls").asInt());

        // 7. Audited correction on ball 1 (change 1 run to 4 runs)
        Long firstDeliveryId = afterUndo.get("currentInnings").get("recentDeliveries").get(0).get("id").asLong();
        var corrRes = mockMvc.perform(post("/api/innings/" + inn1Id + "/corrections")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "deliveryId", firstDeliveryId,
                                "reason", "Ball touched boundary rope",
                                "deleteDelivery", false,
                                "batRuns", 4,
                                "extraRuns", 0,
                                "extraType", "NONE",
                                "wicket", false
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode afterCorr = objectMapper.readTree(corrRes.getResponse().getContentAsString()).get("data");
        // Ball 1 (4) + Wide (1) + NB+4 (5) = 10 runs!
        assertEquals(10, afterCorr.get("currentInnings").get("totalRuns").asInt());

        // Finish over 1 (5 more legal dot balls) -> total 1.0 overs, 10/0
        for (int b = 0; b < 5; b++) {
            ball(scorer.accessToken(), inn1Id, Map.of("batRuns", 0, "extraType", "NONE"));
        }

        // Consecutive over by same bowler pB[10] must be rejected
        mockMvc.perform(post("/api/innings/" + inn1Id + "/deliveries")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "bowlerId", pB.get(10),
                                "batRuns", 0, "extraType", "NONE"
                        ))))
                .andExpect(status().isBadRequest());

        // Over 2 by pB[9]: 1 bye + 1 leg-bye + 4 dots (maiden over because byes/leg-byes don't count against bowler!)
        ball(scorer.accessToken(), inn1Id, Map.of("bowlerId", pB.get(9), "batRuns", 0, "extraRuns", 1, "extraType", "BYE"));
        ball(scorer.accessToken(), inn1Id, Map.of("batRuns", 0, "extraRuns", 1, "extraType", "LEG_BYE"));
        for (int b = 0; b < 4; b++) {
            ball(scorer.accessToken(), inn1Id, Map.of("batRuns", 0, "extraType", "NONE"));
        }

        // Innings 1 completed at 12 runs (2.0 overs) -> Target 13, status INNINGS_BREAK
        var sc1 = mockMvc.perform(get("/api/matches/" + matchId + "/scorecard")
                        .header("Authorization", "Bearer " + scorer.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode inn1Final = objectMapper.readTree(sc1.getResponse().getContentAsString()).get("data");
        assertEquals("INNINGS_BREAK", inn1Final.get("status").asText());
        assertEquals(13, inn1Final.get("targetRuns").asInt());
        assertEquals(1, inn1Final.get("innings").get(0).get("bowlingTable").get(1).get("maidens").asInt());

        // Start Innings 2 and tie the match at 12 runs!
        var inn2Res = mockMvc.perform(post("/api/matches/" + matchId + "/innings")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "strikerId", pB.get(0),
                                "nonStrikerId", pB.get(1),
                                "bowlerId", pA.get(10)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long inn2Id = objectMapper.readTree(inn2Res.getResponse().getContentAsString())
                .get("data").get("currentInnings").get("inningsId").asLong();

        // Over 1: two 6s + 4 dots = 12 runs
        ball(scorer.accessToken(), inn2Id, Map.of("batRuns", 6, "extraType", "NONE"));
        ball(scorer.accessToken(), inn2Id, Map.of("batRuns", 6, "extraType", "NONE"));
        for (int b = 0; b < 4; b++) {
            ball(scorer.accessToken(), inn2Id, Map.of("batRuns", 0, "extraType", "NONE"));
        }
        // Over 2: 6 dot balls -> Match TIED at 12 - 12
        for (int b = 0; b < 6; b++) {
            ball(scorer.accessToken(), inn2Id, Map.of("bowlerId", pA.get(9), "batRuns", 0, "extraType", "NONE"));
        }

        mockMvc.perform(get("/api/matches/" + matchId + "/scorecard")
                        .header("Authorization", "Bearer " + scorer.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("TIED"));

        // Start & complete Super Over -> Team B chases and wins!
        var soRes = mockMvc.perform(post("/api/matches/" + matchId + "/super-over")
                        .header("Authorization", "Bearer " + scorer.accessToken()))
                .andExpect(status().isCreated())
                .andReturn();
        Long soMatchId = objectMapper.readTree(soRes.getResponse().getContentAsString())
                .get("data").get("matchId").asLong();

        var soInn1 = mockMvc.perform(post("/api/matches/" + soMatchId + "/innings")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "battingTeamId", teamA,
                                "strikerId", pA.get(0),
                                "nonStrikerId", pA.get(1),
                                "bowlerId", pB.get(10)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long soInn1Id = objectMapper.readTree(soInn1.getResponse().getContentAsString())
                .get("data").get("currentInnings").get("inningsId").asLong();
        ball(scorer.accessToken(), soInn1Id, Map.of("batRuns", 4, "extraType", "NONE"));
        for (int b = 0; b < 5; b++) ball(scorer.accessToken(), soInn1Id, Map.of("batRuns", 0, "extraType", "NONE"));

        var soInn2 = mockMvc.perform(post("/api/matches/" + soMatchId + "/innings")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "strikerId", pB.get(0),
                                "nonStrikerId", pB.get(1),
                                "bowlerId", pA.get(10)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long soInn2Id = objectMapper.readTree(soInn2.getResponse().getContentAsString())
                .get("data").get("currentInnings").get("inningsId").asLong();
        ball(scorer.accessToken(), soInn2Id, Map.of("batRuns", 6, "extraType", "NONE"));

        // Parent match should now be COMPLETED with Team B as winner via Super Over, and Tournament finalized!
        mockMvc.perform(get("/api/matches/" + matchId + "/scorecard")
                        .header("Authorization", "Bearer " + scorer.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.winnerTeamId").value(teamB))
                .andExpect(jsonPath("$.data.winType").value("SUPER_OVER"));

        // Verify corrections audit trail is persisted
        mockMvc.perform(get("/api/matches/" + matchId + "/corrections")
                        .header("Authorization", "Bearer " + scorer.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));
    }

    private JsonNode ball(String token, Long inningsId, Map<String, Object> body) throws Exception {
        var res = mockMvc.perform(post("/api/innings/" + inningsId + "/deliveries")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("data");
    }
}
