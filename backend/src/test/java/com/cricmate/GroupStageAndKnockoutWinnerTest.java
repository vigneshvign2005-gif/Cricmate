package com.cricmate;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class GroupStageAndKnockoutWinnerTest extends BaseIntegrationTest {

    @Test
    void groupStageQualificationAdvancementFinalAndWinnerAnnouncement() throws Exception {
        AuthSession org = registerUser("Org", "gk_org_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_ORGANIZER");
        AuthSession mgr = registerUser("Mgr", "gk_mgr_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_TEAM_MANAGER");
        AuthSession scorer = registerUser("Scorer", "gk_scr_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_SCORER");

        List<Long> teamIds = new ArrayList<>();
        List<List<Long>> teamPlayers = new ArrayList<>();
        for (int i = 1; i <= 4; i++) {
            Long tid = createTeamWithPlayers(mgr.accessToken(),
                    "Group Team " + i + " " + System.nanoTime(), "GT" + i, "City" + i, 11);
            teamIds.add(tid);
            teamPlayers.add(getTeamPlayerIds(mgr.accessToken(), tid));
        }

        var tRes = mockMvc.perform(post("/api/tournaments")
                        .header("Authorization", "Bearer " + org.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("name", "Champions Trophy " + System.nanoTime()),
                                Map.entry("format", "GROUP_STAGE_KNOCKOUT"),
                                Map.entry("startDate", "2026-12-10"),
                                Map.entry("endDate", "2026-12-25"),
                                Map.entry("registrationDeadline", "2026-12-20"),
                                Map.entry("maxTeams", 8),
                                Map.entry("minSquadSize", 11),
                                Map.entry("maxSquadSize", 15),
                                Map.entry("playingXiSize", 11),
                                Map.entry("oversPerInnings", 1),
                                Map.entry("wicketsPerInnings", 10),
                                Map.entry("venue", "Eden Gardens"),
                                Map.entry("numGroups", 2),
                                Map.entry("qualifyPerGroup", 1)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long tId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("data").get("id").asLong();

        for (Long tid : teamIds) {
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
        JsonNode fixtures = objectMapper.readTree(fixRes.getResponse().getContentAsString()).get("data");
        assertEquals(3, fixtures.size()); // 2 group matches + 1 Final

        // Play both group matches (1 over each, home team wins)
        for (int i = 0; i < 2; i++) {
            JsonNode m = fixtures.get(i);
            playQuickOneOverMatch(scorer.accessToken(), m.get("id").asLong(),
                    m.get("homeTeam").get("id").asLong(),
                    m.get("awayTeam").get("id").asLong(),
                    teamPlayers.get(teamIds.indexOf(m.get("homeTeam").get("id").asLong())),
                    teamPlayers.get(teamIds.indexOf(m.get("awayTeam").get("id").asLong())));
        }

        // Verify Final now has the 2 qualified group winners populated!
        var updatedFixRes = mockMvc.perform(get("/api/tournaments/" + tId + "/fixtures")
                        .header("Authorization", "Bearer " + org.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode finalMatch = objectMapper.readTree(updatedFixRes.getResponse().getContentAsString()).get("data").get(2);
        assertEquals("FINAL", finalMatch.get("roundName").asText());
        assertFalse(finalMatch.get("homeTeam").isNull());
        assertFalse(finalMatch.get("awayTeam").isNull());

        Long finHome = finalMatch.get("homeTeam").get("id").asLong();
        Long finAway = finalMatch.get("awayTeam").get("id").asLong();
        playQuickOneOverMatch(scorer.accessToken(), finalMatch.get("id").asLong(),
                finHome, finAway,
                teamPlayers.get(teamIds.indexOf(finHome)),
                teamPlayers.get(teamIds.indexOf(finAway)));

        // Tournament should now be COMPLETED with winner, runner-up, player of tournament, and awards!
        var tFinalRes = mockMvc.perform(get("/api/tournaments/" + tId)
                        .header("Authorization", "Bearer " + org.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode tData = objectMapper.readTree(tFinalRes.getResponse().getContentAsString()).get("data");
        assertEquals("COMPLETED", tData.get("status").asText());
        assertEquals(finHome, tData.get("winnerTeamId").asLong());
        assertEquals(finAway, tData.get("runnerUpTeamId").asLong());
        assertFalse(tData.get("playerOfTournamentId").isNull());
        assertTrue(tData.get("awards").size() >= 3);
    }

    private void playQuickOneOverMatch(
            String scorerToken, Long matchId, Long homeId, Long awayId,
            List<Long> homePlayers, List<Long> awayPlayers) throws Exception {
        mockMvc.perform(post("/api/matches/" + matchId + "/playing-xi")
                        .header("Authorization", "Bearer " + scorerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("teams", List.of(
                                Map.of("teamId", homeId, "playingXiPlayerIds", homePlayers),
                                Map.of("teamId", awayId, "playingXiPlayerIds", awayPlayers)
                        )))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/matches/" + matchId + "/toss")
                        .header("Authorization", "Bearer " + scorerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tossWinnerTeamId", homeId,
                                "tossDecision", "BAT"
                        ))))
                .andExpect(status().isOk());

        var inn1Res = mockMvc.perform(post("/api/matches/" + matchId + "/innings")
                        .header("Authorization", "Bearer " + scorerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "strikerId", homePlayers.get(0),
                                "nonStrikerId", homePlayers.get(1),
                                "bowlerId", awayPlayers.get(10)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long inn1Id = objectMapper.readTree(inn1Res.getResponse().getContentAsString())
                .get("data").get("currentInnings").get("inningsId").asLong();

        for (int b = 0; b < 6; b++) {
            mockMvc.perform(post("/api/innings/" + inn1Id + "/deliveries")
                            .header("Authorization", "Bearer " + scorerToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("batRuns", b == 0 ? 6 : 1, "extraType", "NONE"))))
                    .andExpect(status().isCreated());
        }

        var inn2Res = mockMvc.perform(post("/api/matches/" + matchId + "/innings")
                        .header("Authorization", "Bearer " + scorerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "strikerId", awayPlayers.get(0),
                                "nonStrikerId", awayPlayers.get(1),
                                "bowlerId", homePlayers.get(10)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long inn2Id = objectMapper.readTree(inn2Res.getResponse().getContentAsString())
                .get("data").get("currentInnings").get("inningsId").asLong();

        for (int b = 0; b < 6; b++) {
            mockMvc.perform(post("/api/innings/" + inn2Id + "/deliveries")
                            .header("Authorization", "Bearer " + scorerToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("batRuns", 0, "extraType", "NONE"))))
                    .andExpect(status().isCreated());
        }
    }
}
