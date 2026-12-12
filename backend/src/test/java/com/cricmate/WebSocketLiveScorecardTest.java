package com.cricmate;

import com.cricmate.scorecard.ScorecardDtos.MatchScorecardResponse;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.lang.reflect.Type;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class WebSocketLiveScorecardTest {

    @LocalServerPort
    private int port;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void authenticatedWebSocketReceivesLiveDeliveryUpdates() throws Exception {
        String orgToken = reg("WS Org", "ws_org_" + System.nanoTime() + "@cricmate.test", "ROLE_ORGANIZER");
        String mgrToken = reg("WS Mgr", "ws_mgr_" + System.nanoTime() + "@cricmate.test", "ROLE_TEAM_MANAGER");
        String scorerToken = reg("WS Scorer", "ws_scr_" + System.nanoTime() + "@cricmate.test", "ROLE_SCORER");
        String viewerToken = reg("WS Viewer", "ws_view_" + System.nanoTime() + "@cricmate.test", "ROLE_VIEWER");

        Long teamA = createTeam(mgrToken, "WS Alpha " + System.nanoTime(), "WSA");
        Long teamB = createTeam(mgrToken, "WS Beta " + System.nanoTime(), "WSB");
        List<Long> pA = addPlayers(mgrToken, teamA, "A");
        List<Long> pB = addPlayers(mgrToken, teamB, "B");

        var tRes = mockMvc.perform(post("/api/tournaments")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("name", "WS League " + System.nanoTime()),
                                Map.entry("format", "SINGLE_ROUND_ROBIN"),
                                Map.entry("startDate", "2026-12-10"),
                                Map.entry("endDate", "2026-12-15"),
                                Map.entry("registrationDeadline", "2026-12-14"),
                                Map.entry("minSquadSize", 11),
                                Map.entry("maxSquadSize", 15),
                                Map.entry("playingXiSize", 11),
                                Map.entry("oversPerInnings", 5),
                                Map.entry("venue", "WS Ground")
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long tId = objectMapper.readTree(tRes.getResponse().getContentAsString()).get("data").get("id").asLong();

        for (Long tid : List.of(teamA, teamB)) {
            var r = mockMvc.perform(post("/api/tournaments/" + tId + "/registrations")
                            .header("Authorization", "Bearer " + mgrToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("teamId", tid))))
                    .andExpect(status().isCreated())
                    .andReturn();
            Long regId = objectMapper.readTree(r.getResponse().getContentAsString()).get("data").get("registrationId").asLong();
            mockMvc.perform(post("/api/tournaments/" + tId + "/registrations/" + regId + "/approve")
                            .header("Authorization", "Bearer " + orgToken))
                    .andExpect(status().isOk());
        }

        var fixRes = mockMvc.perform(post("/api/tournaments/" + tId + "/fixtures/generate")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isCreated())
                .andReturn();
        Long matchId = objectMapper.readTree(fixRes.getResponse().getContentAsString()).get("data").get(0).get("id").asLong();

        mockMvc.perform(post("/api/matches/" + matchId + "/playing-xi")
                        .header("Authorization", "Bearer " + scorerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("teams", List.of(
                                Map.of("teamId", teamA, "playingXiPlayerIds", pA),
                                Map.of("teamId", teamB, "playingXiPlayerIds", pB)
                        )))))
                .andExpect(status().isOk());

        var innRes = mockMvc.perform(post("/api/matches/" + matchId + "/innings")
                        .header("Authorization", "Bearer " + scorerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "strikerId", pA.get(0),
                                "nonStrikerId", pA.get(1),
                                "bowlerId", pB.get(10)
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        Long innId = objectMapper.readTree(innRes.getResponse().getContentAsString())
                .get("data").get("currentInnings").get("inningsId").asLong();

        WebSocketStompClient stompClient = new WebSocketStompClient(new StandardWebSocketClient());
        MappingJackson2MessageConverter conv = new MappingJackson2MessageConverter();
        conv.setObjectMapper(objectMapper);
        stompClient.setMessageConverter(conv);

        StompHeaders connectHeaders = new StompHeaders();
        connectHeaders.add("Authorization", "Bearer " + viewerToken);

        CompletableFuture<MatchScorecardResponse> received = new CompletableFuture<>();
        CompletableFuture<Void> subscribed = new CompletableFuture<>();

        StompSession session = stompClient.connectAsync(
                "ws://localhost:" + port + "/ws",
                new WebSocketHttpHeaders(),
                connectHeaders,
                new StompSessionHandlerAdapter() {}
        ).get(5, TimeUnit.SECONDS);

        session.subscribe("/topic/matches/" + matchId + "/live", new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return MatchScorecardResponse.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                received.complete((MatchScorecardResponse) payload);
            }
        });
        subscribed.complete(null);
        Thread.sleep(200);

        mockMvc.perform(post("/api/innings/" + innId + "/deliveries")
                        .header("Authorization", "Bearer " + scorerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "batRuns", 6,
                                "extraType", "NONE"
                        ))))
                .andExpect(status().isCreated());

        MatchScorecardResponse liveUpdate = received.get(5, TimeUnit.SECONDS);
        assertNotNull(liveUpdate);
        assertEquals(6, liveUpdate.currentInnings().totalRuns());
        session.disconnect();
    }

    private String reg(String name, String email, String role) throws Exception {
        var res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", name, "email", email, "password", "Pass@123", "role", role
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("data").get("accessToken").asText();
    }

    private Long createTeam(String token, String name, String sn) throws Exception {
        var res = mockMvc.perform(post("/api/teams")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", name, "shortName", sn, "city", "Chennai"))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("data").get("id").asLong();
    }

    private List<Long> addPlayers(String token, Long teamId, String prefix) throws Exception {
        java.util.ArrayList<Long> ids = new java.util.ArrayList<>();
        for (int i = 1; i <= 11; i++) {
            var res = mockMvc.perform(post("/api/teams/" + teamId + "/players")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "fullName", prefix + " Player " + i,
                                    "jerseyNumber", i,
                                    "playerRole", i <= 5 ? "BATSMAN" : "BOWLER",
                                    "battingStyle", "RIGHT_HANDED"
                            ))))
                    .andExpect(status().isCreated())
                    .andReturn();
            ids.add(objectMapper.readTree(res.getResponse().getContentAsString()).get("data").get("id").asLong());
        }
        return ids;
    }
}
