package com.cricmate;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class FinalAcceptanceIntegrationTest extends BaseIntegrationTest {

    @Test
    void fullAcceptanceEndToEndFlowChennaiKingsCricMatePremierLeague() throws Exception {
        AuthSession organizer = registerUser("CPL Organizer", "cpl_org_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_ORGANIZER");
        AuthSession manager = registerUser("Team Manager", "cpl_mgr_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_TEAM_MANAGER");
        AuthSession scorer = registerUser("Official Scorer", "cpl_scr_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_SCORER");
        AuthSession viewer = registerUser("Cricket Fan", "cpl_view_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_VIEWER");

        // 1. Create "Chennai Kings" and add 15 players
        Long chennaiId = createTeamWithPlayers(manager.accessToken(), "Chennai Kings", "CSK", "Chennai", 15);
        Long mumbaiId = createTeamWithPlayers(manager.accessToken(), "Mumbai Challengers", "MUM", "Mumbai", 15);

        // 2. Create tournament "CricMate Premier League" (5 overs per innings for full match simulation)
        var tRes = mockMvc.perform(post("/api/tournaments")
                        .header("Authorization", "Bearer " + organizer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("name", "CricMate Premier League"),
                                Map.entry("format", "SINGLE_ROUND_ROBIN"),
                                Map.entry("startDate", "2026-12-10"),
                                Map.entry("endDate", "2026-12-20"),
                                Map.entry("registrationDeadline", "2026-12-18"),
                                Map.entry("maxTeams", 8),
                                Map.entry("minSquadSize", 11),
                                Map.entry("maxSquadSize", 18),
                                Map.entry("playingXiSize", 11),
                                Map.entry("oversPerInnings", 2),
                                Map.entry("wicketsPerInnings", 10),
                                Map.entry("venue", "M. A. Chidambaram Stadium")
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long tournamentId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("data").get("id").asLong();

        // 3. Preview eligible Chennai Kings players directly from DB without re-entering
        var previewRes = mockMvc.perform(get("/api/tournaments/" + tournamentId + "/registrations/eligible-preview")
                        .param("teamId", String.valueOf(chennaiId))
                        .header("Authorization", "Bearer " + manager.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode previewPlayers = objectMapper.readTree(previewRes.getResponse().getContentAsString())
                .get("data").get("existingTeamPlayers");
        assertEquals(15, previewPlayers.size());

        // 4. Register Chennai Kings and Mumbai Challengers (all 15 players included automatically)
        Long regChennai = submitRegistration(manager.accessToken(), tournamentId, chennaiId);
        Long regMumbai = submitRegistration(manager.accessToken(), tournamentId, mumbaiId);

        // Approve both teams
        mockMvc.perform(post("/api/tournaments/" + tournamentId + "/registrations/" + regChennai + "/approve")
                        .header("Authorization", "Bearer " + organizer.accessToken()))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/tournaments/" + tournamentId + "/registrations/" + regMumbai + "/approve")
                        .header("Authorization", "Bearer " + organizer.accessToken()))
                .andExpect(status().isOk());

        // 5. Generate fixtures
        var fixRes = mockMvc.perform(post("/api/tournaments/" + tournamentId + "/fixtures/generate")
                        .header("Authorization", "Bearer " + organizer.accessToken()))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode fixtures = objectMapper.readTree(fixRes.getResponse().getContentAsString()).get("data");
        assertEquals(1, fixtures.size());
        Long matchId = fixtures.get(0).get("id").asLong();

        // Assign scorer
        mockMvc.perform(put("/api/matches/" + matchId + "/scorer")
                        .header("Authorization", "Bearer " + organizer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("scorerUserId", scorer.userId()))))
                .andExpect(status().isOk());

        // 6. Open fixture and verify all 15 Chennai Kings players appear in eligible-players
        var eligRes = mockMvc.perform(get("/api/matches/" + matchId + "/eligible-players")
                        .header("Authorization", "Bearer " + scorer.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode eligData = objectMapper.readTree(eligRes.getResponse().getContentAsString()).get("data");
        boolean chennaiIsHome = eligData.get("homeTeam").get("id").asLong() == chennaiId;
        JsonNode chennaiSquad = chennaiIsHome ? eligData.get("homeSquad") : eligData.get("awaySquad");
        JsonNode mumbaiSquad = chennaiIsHome ? eligData.get("awaySquad") : eligData.get("homeSquad");
        assertEquals(15, chennaiSquad.size());
        assertEquals(15, mumbaiSquad.size());

        List<Long> chennaiXi = extractPlayerIds(chennaiSquad, 11);
        List<Long> mumbaiXi = extractPlayerIds(mumbaiSquad, 11);

        // 7. Select 11 players as Playing XI for each team
        mockMvc.perform(post("/api/matches/" + matchId + "/playing-xi")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("teams", List.of(
                                Map.of("teamId", chennaiId, "playingXiPlayerIds", chennaiXi,
                                        "captainPlayerId", chennaiXi.get(0), "wicketkeeperPlayerId", chennaiXi.get(0)),
                                Map.of("teamId", mumbaiId, "playingXiPlayerIds", mumbaiXi,
                                        "captainPlayerId", mumbaiXi.get(0), "wicketkeeperPlayerId", mumbaiXi.get(0))
                        )))))
                .andExpect(status().isOk());

        // Toss: Chennai Kings win and choose to bat
        mockMvc.perform(post("/api/matches/" + matchId + "/toss")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tossWinnerTeamId", chennaiId,
                                "tossDecision", "BAT"
                        ))))
                .andExpect(status().isOk());

        // 8. Start Innings 1 (Chennai Kings batting)
        var inn1Res = mockMvc.perform(post("/api/matches/" + matchId + "/innings")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "strikerId", chennaiXi.get(0),
                                "nonStrikerId", chennaiXi.get(1),
                                "bowlerId", mumbaiXi.get(10)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long inn1Id = objectMapper.readTree(inn1Res.getResponse().getContentAsString())
                .get("data").get("currentInnings").get("inningsId").asLong();

        // Over 1: 4, 6, Wd, 1, 0, W (caught), 2 => 14/1 (1.0 overs)
        sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 4, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 6, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 0, "extraRuns", 1, "extraType", "WIDE"));
        sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 1, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 0, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn1Id, Map.of(
                "batRuns", 0, "extraType", "NONE",
                "wicket", true, "dismissalType", "CAUGHT", "fielderId", mumbaiXi.get(2),
                "nextBatterId", chennaiXi.get(2)
        ));
        sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 2, "extraType", "NONE"));

        // Over 2 by mumbaiXi[9]: 6, 4, 0, 1, 2, 1 => +14 => 28/1 (2.0 overs)
        sendBall(scorer.accessToken(), inn1Id, Map.of("bowlerId", mumbaiXi.get(9), "batRuns", 6, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 4, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 0, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 1, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 2, "extraType", "NONE"));
        JsonNode inn1Done = sendBall(scorer.accessToken(), inn1Id, Map.of("batRuns", 1, "extraType", "NONE"));
        assertEquals("INNINGS_BREAK", inn1Done.get("status").asText());
        assertEquals(28, inn1Done.get("innings").get(0).get("totalRuns").asInt());
        assertEquals(1, inn1Done.get("innings").get(0).get("totalWickets").asInt());
        assertEquals(29, inn1Done.get("targetRuns").asInt());

        // 9. Start Innings 2 (Mumbai Challengers chasing 29)
        var inn2Res = mockMvc.perform(post("/api/matches/" + matchId + "/innings")
                        .header("Authorization", "Bearer " + scorer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "strikerId", mumbaiXi.get(0),
                                "nonStrikerId", mumbaiXi.get(1),
                                "bowlerId", chennaiXi.get(10)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long inn2Id = objectMapper.readTree(inn2Res.getResponse().getContentAsString())
                .get("data").get("currentInnings").get("inningsId").asLong();

        // Over 1: 1, 0, W (bowled), 4, 0, 1 => 6/1
        sendBall(scorer.accessToken(), inn2Id, Map.of("batRuns", 1, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn2Id, Map.of("batRuns", 0, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn2Id, Map.of(
                "batRuns", 0, "extraType", "NONE",
                "wicket", true, "dismissalType", "BOWLED",
                "nextBatterId", mumbaiXi.get(2)
        ));
        sendBall(scorer.accessToken(), inn2Id, Map.of("batRuns", 4, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn2Id, Map.of("batRuns", 0, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn2Id, Map.of("batRuns", 1, "extraType", "NONE"));

        // Over 2: 2, 0, 4, 1, 0, 1 => +8 => 14/1 (2.0 overs) -> Chennai Kings win by 14 runs!
        sendBall(scorer.accessToken(), inn2Id, Map.of("bowlerId", chennaiXi.get(9), "batRuns", 2, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn2Id, Map.of("batRuns", 0, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn2Id, Map.of("batRuns", 4, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn2Id, Map.of("batRuns", 1, "extraType", "NONE"));
        sendBall(scorer.accessToken(), inn2Id, Map.of("batRuns", 0, "extraType", "NONE"));
        JsonNode matchDone = sendBall(scorer.accessToken(), inn2Id, Map.of("batRuns", 1, "extraType", "NONE"));

        // 10. Verify match result & full scorecard
        assertEquals("COMPLETED", matchDone.get("status").asText());
        assertEquals(chennaiId, matchDone.get("winnerTeamId").asLong());
        assertEquals("RUNS", matchDone.get("winType").asText());
        assertEquals(14, matchDone.get("winMargin").asInt());
        assertTrue(matchDone.get("resultSummary").asText().contains("Chennai Kings won by 14 runs"));
        assertFalse(matchDone.get("playerOfMatchId").isNull());

        // 11. Verify Points Table and NRR
        var ptRes = mockMvc.perform(get("/api/tournaments/" + tournamentId + "/points-table")
                        .header("Authorization", "Bearer " + viewer.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode ptRows = objectMapper.readTree(ptRes.getResponse().getContentAsString())
                .get("data").get("groups").get(0).get("rows");
        assertEquals(2, ptRows.size());
        assertEquals(chennaiId, ptRows.get(0).get("teamId").asLong());
        assertEquals(2, ptRows.get(0).get("points").asInt());
        assertEquals(1, ptRows.get(0).get("won").asInt());
        assertEquals(7.0, ptRows.get(0).get("netRunRate").asDouble(), 0.01); // (28/2.0) - (14/2.0) = +7.000
        assertEquals(-7.0, ptRows.get(1).get("netRunRate").asDouble(), 0.01);

        // 12. Verify Player Statistics & Leaderboards
        var lbRes = mockMvc.perform(get("/api/tournaments/" + tournamentId + "/leaderboard")
                        .header("Authorization", "Bearer " + viewer.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode lb = objectMapper.readTree(lbRes.getResponse().getContentAsString()).get("data");
        assertTrue(lb.get("topRunScorers").size() > 0);
        assertTrue(lb.get("topWicketTakers").size() > 0);
        assertTrue(lb.get("mostSixes").size() > 0);
        assertTrue(lb.get("mostFours").size() > 0);

        Long topBatterId = lb.get("topRunScorers").get(0).get("playerId").asLong();
        mockMvc.perform(get("/api/players/" + topBatterId + "/statistics")
                        .header("Authorization", "Bearer " + viewer.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.batting.runs").isNumber());

        // 13. Verify Match History
        mockMvc.perform(get("/api/matches/history")
                        .param("tournamentId", String.valueOf(tournamentId))
                        .header("Authorization", "Bearer " + viewer.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content.length()").value(1))
                .andExpect(jsonPath("$.data.content[0].winnerTeamId").value(chennaiId));

        mockMvc.perform(get("/api/matches/" + matchId + "/history")
                        .header("Authorization", "Bearer " + viewer.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scorecard.innings.length()").value(2));
    }

    private Long submitRegistration(String token, Long tournamentId, Long teamId) throws Exception {
        var res = mockMvc.perform(post("/api/tournaments/" + tournamentId + "/registrations")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("teamId", teamId))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("data").get("registrationId").asLong();
    }

    private List<Long> extractPlayerIds(JsonNode squadArr, int limit) {
        java.util.ArrayList<Long> ids = new java.util.ArrayList<>();
        for (int i = 0; i < Math.min(limit, squadArr.size()); i++) {
            ids.add(squadArr.get(i).get("playerId").asLong());
        }
        return ids;
    }

    private JsonNode sendBall(String token, Long inningsId, Map<String, Object> body) throws Exception {
        var res = mockMvc.perform(post("/api/innings/" + inningsId + "/deliveries")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("data");
    }
}
