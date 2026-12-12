package com.cricmate;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class BaseIntegrationTest {

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    protected record AuthSession(Long userId, String accessToken, String refreshToken) {}

    protected AuthSession registerUser(String name, String email, String password, String role) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", name,
                                "email", email,
                                "password", password,
                                "role", role
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode data = objectMapper.readTree(res.getResponse().getContentAsString()).get("data");
        return new AuthSession(
                data.get("user").get("id").asLong(),
                data.get("accessToken").asText(),
                data.get("refreshToken").asText()
        );
    }

    protected AuthSession loginUser(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", password
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode data = objectMapper.readTree(res.getResponse().getContentAsString()).get("data");
        return new AuthSession(
                data.get("user").get("id").asLong(),
                data.get("accessToken").asText(),
                data.get("refreshToken").asText()
        );
    }

    protected Long createTeamWithPlayers(String token, String name, String shortName, String city, int playerCount) throws Exception {
        MvcResult teamRes = mockMvc.perform(post("/api/teams")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", name,
                                "shortName", shortName,
                                "city", city,
                                "homeGround", city + " Stadium"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long teamId = objectMapper.readTree(teamRes.getResponse().getContentAsString()).get("data").get("id").asLong();

        for (int i = 1; i <= playerCount; i++) {
            String role = i == 1 ? "WICKETKEEPER" : (i <= 6 ? "BATSMAN" : (i <= 10 ? "ALL_ROUNDER" : "BOWLER"));
            mockMvc.perform(post("/api/teams/" + teamId + "/players")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "fullName", shortName + " Player " + i,
                                    "jerseyNumber", i,
                                    "playerRole", role,
                                    "battingStyle", i % 3 == 0 ? "LEFT_HANDED" : "RIGHT_HANDED",
                                    "bowlingStyle", "Right-arm medium",
                                    "wicketkeeper", i == 1
                            ))))
                    .andExpect(status().isCreated());
        }
        return teamId;
    }

    protected List<Long> getTeamPlayerIds(String token, Long teamId) throws Exception {
        MvcResult res = mockMvc.perform(get("/api/teams/" + teamId + "/players")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode arr = objectMapper.readTree(res.getResponse().getContentAsString()).get("data");
        List<Long> ids = new ArrayList<>();
        for (JsonNode n : arr) {
            ids.add(n.get("id").asLong());
        }
        return ids;
    }
}

