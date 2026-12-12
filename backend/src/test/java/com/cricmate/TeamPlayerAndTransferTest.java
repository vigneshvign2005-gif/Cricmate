package com.cricmate;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class TeamPlayerAndTransferTest extends BaseIntegrationTest {

    @Test
    void teamCreationLeadershipDuplicateJerseyAndPlayerTransfer() throws Exception {
        AuthSession mgr = registerUser("Mgr", "team_mgr_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_TEAM_MANAGER");

        Long teamA = createTeamWithPlayers(mgr.accessToken(), "Team Alpha " + System.nanoTime(), "ALP", "Bengaluru", 15);
        Long teamB = createTeamWithPlayers(mgr.accessToken(), "Team Beta " + System.nanoTime(), "BET", "Hyderabad", 12);

        List<Long> alphaPlayers = getTeamPlayerIds(mgr.accessToken(), teamA);
        assertEquals(15, alphaPlayers.size());

        // Duplicate jersey number rejected
        mockMvc.perform(post("/api/teams/" + teamA + "/players")
                        .header("Authorization", "Bearer " + mgr.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Duplicate Jersey Player",
                                "jerseyNumber", 1,
                                "playerRole", "BATSMAN",
                                "battingStyle", "RIGHT_HANDED"
                        ))))
                .andExpect(status().isConflict());

        // Assign captain and vice-captain
        mockMvc.perform(put("/api/teams/" + teamA + "/leadership")
                        .header("Authorization", "Bearer " + mgr.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "captainPlayerId", alphaPlayers.get(0),
                                "viceCaptainPlayerId", alphaPlayers.get(1)
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.captainPlayerId").value(alphaPlayers.get(0)))
                .andExpect(jsonPath("$.data.viceCaptainPlayerId").value(alphaPlayers.get(1)));

        // Transfer player #15 to Team Beta with new jersey #99
        Long transferPlayerId = alphaPlayers.get(14);
        mockMvc.perform(post("/api/players/" + transferPlayerId + "/transfer")
                        .header("Authorization", "Bearer " + mgr.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "targetTeamId", teamB,
                                "jerseyNumber", 99
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentTeamId").value(teamB))
                .andExpect(jsonPath("$.data.jerseyNumber").value(99));

        assertEquals(14, getTeamPlayerIds(mgr.accessToken(), teamA).size());
        assertEquals(13, getTeamPlayerIds(mgr.accessToken(), teamB).size());

        // Remove player from Team B preserves player entity
        mockMvc.perform(delete("/api/players/" + transferPlayerId)
                        .header("Authorization", "Bearer " + mgr.accessToken()))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/players/" + transferPlayerId)
                        .header("Authorization", "Bearer " + mgr.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(transferPlayerId));
    }
}

