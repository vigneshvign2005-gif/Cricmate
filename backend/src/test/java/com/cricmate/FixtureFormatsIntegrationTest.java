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

class FixtureFormatsIntegrationTest extends BaseIntegrationTest {

    @Test
    void supportsRoundRobinDoubleRoundRobinKnockoutAndGroupStage() throws Exception {
        AuthSession org = registerUser("Org", "fix_org_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_ORGANIZER");
        AuthSession mgr = registerUser("Mgr", "fix_mgr_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_TEAM_MANAGER");

        List<Long> teamIds = new ArrayList<>();
        for (int i = 1; i <= 4; i++) {
            teamIds.add(createTeamWithPlayers(mgr.accessToken(),
                    "Fixture Team " + i + " " + System.nanoTime(), "FT" + i, "City" + i, 11));
        }

        // 1. Single Round Robin -> 4 teams => 6 matches
        Long tSingle = createAndApproveTournament(org.accessToken(), mgr.accessToken(),
                "Single League", "SINGLE_ROUND_ROBIN", teamIds, 2);
        var singleFix = generateFixtures(org.accessToken(), tSingle);
        assertEquals(6, singleFix.size());

        // 2. Double Round Robin -> 4 teams => 12 matches
        Long tDouble = createAndApproveTournament(org.accessToken(), mgr.accessToken(),
                "Double League", "DOUBLE_ROUND_ROBIN", teamIds, 2);
        var doubleFix = generateFixtures(org.accessToken(), tDouble);
        assertEquals(12, doubleFix.size());

        // 3. Single Elimination Knockout -> 4 teams => 2 Semi-Finals + 1 Final (with null placeholder teams!)
        Long tKo = createAndApproveTournament(org.accessToken(), mgr.accessToken(),
                "KO Cup", "SINGLE_ELIMINATION", teamIds, 2);
        var koFix = generateFixtures(org.accessToken(), tKo);
        assertEquals(3, koFix.size());
        assertEquals("SEMI_FINAL", koFix.get(0).get("roundName").asText());
        assertEquals("SEMI_FINAL", koFix.get(1).get("roundName").asText());
        JsonNode fin = koFix.get(2);
        assertEquals("FINAL", fin.get("roundName").asText());
        assertTrue(fin.get("homeTeam").isNull());
        assertTrue(fin.get("awayTeam").isNull());
        assertEquals(koFix.get(0).get("id").asLong(), fin.get("homeSourceMatchId").asLong());
        assertEquals(koFix.get(1).get("id").asLong(), fin.get("awaySourceMatchId").asLong());

        // 4. Group Stage + Knockout -> 4 teams in 2 groups => 2 group matches + 1 Final
        Long tGrp = createAndApproveTournament(org.accessToken(), mgr.accessToken(),
                "Group Cup", "GROUP_STAGE_KNOCKOUT", teamIds, 1);
        var grpFix = generateFixtures(org.accessToken(), tGrp);
        assertEquals(3, grpFix.size());
        assertEquals("GROUP_STAGE", grpFix.get(0).get("roundName").asText());
        assertEquals("GROUP_STAGE", grpFix.get(1).get("roundName").asText());
        assertEquals("FINAL", grpFix.get(2).get("roundName").asText());

        // 5. Overlap check on reschedule
        Long match1Id = singleFix.get(0).get("id").asLong();
        String match1Date = singleFix.get(0).get("matchDate").asText();
        String match1Time = singleFix.get(0).get("matchTime").asText();
        Long match2Id = singleFix.get(1).get("id").asLong();
        // Check if match 2 shares a team with match 1, or test manual fixture overlap on match1's teams
        Long h1 = singleFix.get(0).get("homeTeam").get("id").asLong();
        Long a1 = singleFix.get(0).get("awayTeam").get("id").asLong();
        mockMvc.perform(post("/api/tournaments/" + tSingle + "/fixtures")
                        .header("Authorization", "Bearer " + org.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "homeTeamId", h1,
                                "awayTeamId", a1,
                                "roundName", "EXHIBITION",
                                "matchDate", match1Date,
                                "matchTime", match1Time
                        ))))
                .andExpect(status().isConflict());

        // Valid reschedule succeeds
        mockMvc.perform(put("/api/matches/" + match2Id + "/schedule")
                        .header("Authorization", "Bearer " + org.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "matchDate", "2026-12-28",
                                "matchTime", "18:00:00",
                                "venue", "Chepauk"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.venue").value("Chepauk"));
    }

    private Long createAndApproveTournament(
            String orgToken, String mgrToken, String name, String format, List<Long> teamIds, int qualifyPerGroup) throws Exception {
        var tRes = mockMvc.perform(post("/api/tournaments")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("name", name + " " + System.nanoTime()),
                                Map.entry("format", format),
                                Map.entry("startDate", "2026-12-10"),
                                Map.entry("endDate", "2026-12-30"),
                                Map.entry("registrationDeadline", "2026-12-25"),
                                Map.entry("maxTeams", 8),
                                Map.entry("minSquadSize", 11),
                                Map.entry("maxSquadSize", 18),
                                Map.entry("playingXiSize", 11),
                                Map.entry("oversPerInnings", 5),
                                Map.entry("venue", "Central Ground"),
                                Map.entry("numGroups", 2),
                                Map.entry("qualifyPerGroup", qualifyPerGroup)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long tId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("data").get("id").asLong();

        for (Long teamId : teamIds) {
            var regRes = mockMvc.perform(post("/api/tournaments/" + tId + "/registrations")
                            .header("Authorization", "Bearer " + mgrToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("teamId", teamId))))
                    .andExpect(status().isCreated())
                    .andReturn();
            Long regId = objectMapper.readTree(regRes.getResponse().getContentAsString())
                    .get("data").get("registrationId").asLong();
            mockMvc.perform(post("/api/tournaments/" + tId + "/registrations/" + regId + "/approve")
                            .header("Authorization", "Bearer " + orgToken))
                    .andExpect(status().isOk());
        }
        return tId;
    }

    private JsonNode generateFixtures(String orgToken, Long tournamentId) throws Exception {
        var res = mockMvc.perform(post("/api/tournaments/" + tournamentId + "/fixtures/generate")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("data");
    }
}
