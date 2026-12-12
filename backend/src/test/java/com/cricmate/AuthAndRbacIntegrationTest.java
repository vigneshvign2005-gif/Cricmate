package com.cricmate;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AuthAndRbacIntegrationTest extends BaseIntegrationTest {

    @Test
    void registrationLoginRefreshLogoutAndPasswordResetFlow() throws Exception {
        String email = "auth_user_" + System.nanoTime() + "@cricmate.test";
        AuthSession reg = registerUser("Auth Test User", email, "Secret@123", "ROLE_TEAM_MANAGER");
        assertNotNull(reg.accessToken());
        assertNotNull(reg.refreshToken());

        // Duplicate email blocked
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Duplicate",
                                "email", email,
                                "password", "Secret@123"
                        ))))
                .andExpect(status().isConflict());

        // Self-registration as ADMIN blocked
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Evil Admin",
                                "email", "evil_" + System.nanoTime() + "@cricmate.test",
                                "password", "Secret@123",
                                "role", "ROLE_ADMIN"
                        ))))
                .andExpect(status().isForbidden());

        // Refresh token rotation
        var refreshRes = mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", reg.refreshToken()))))
                .andExpect(status().isOk())
                .andReturn();
        String newRefresh = objectMapper.readTree(refreshRes.getResponse().getContentAsString())
                .get("data").get("refreshToken").asText();
        assertNotEquals(reg.refreshToken(), newRefresh);

        // Old refresh token is now revoked
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", reg.refreshToken()))))
                .andExpect(status().isUnauthorized());

        // Forgot & reset password
        var forgotRes = mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(status().isOk())
                .andReturn();
        String resetToken = objectMapper.readTree(forgotRes.getResponse().getContentAsString())
                .get("data").get("resetToken").asText();
        assertNotNull(resetToken);

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", resetToken,
                                "newPassword", "NewSecret@456"
                        ))))
                .andExpect(status().isOk());

        // Login with new password succeeds
        AuthSession newSession = loginUser(email, "NewSecret@456");
        assertNotNull(newSession.accessToken());

        // Logout revokes refresh token
        mockMvc.perform(post("/api/auth/logout")
                        .header("Authorization", "Bearer " + newSession.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", newSession.refreshToken()))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", newSession.refreshToken()))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void backendEnforcesRoleBasedAccessControl() throws Exception {
        AuthSession viewer = registerUser("Viewer", "viewer_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_VIEWER");
        AuthSession manager = registerUser("Manager", "mgr_" + System.nanoTime() + "@cricmate.test", "Pass@123", "ROLE_TEAM_MANAGER");

        // Unauthenticated request rejected
        mockMvc.perform(get("/api/teams")).andExpect(status().isUnauthorized());

        // Viewer cannot create team or tournament
        mockMvc.perform(post("/api/teams")
                        .header("Authorization", "Bearer " + viewer.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Blocked Team",
                                "shortName", "BLK",
                                "city", "Delhi"
                        ))))
                .andExpect(status().isForbidden());

        // Manager can create team, but cannot create tournament or list all users
        mockMvc.perform(post("/api/teams")
                        .header("Authorization", "Bearer " + manager.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Manager Team " + System.nanoTime(),
                                "shortName", "MT",
                                "city", "Pune"
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/tournaments")
                        .header("Authorization", "Bearer " + manager.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Illegal Tournament",
                                "format", "SINGLE_ROUND_ROBIN",
                                "startDate", "2026-12-10",
                                "endDate", "2026-12-20",
                                "registrationDeadline", "2026-12-09",
                                "venue", "Pune"
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/users")
                        .header("Authorization", "Bearer " + manager.accessToken()))
                .andExpect(status().isForbidden());

        // Profile fetch & update works for any authenticated user
        var meRes = mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + viewer.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode me = objectMapper.readTree(meRes.getResponse().getContentAsString()).get("data");
        assertEquals("Viewer", me.get("fullName").asText());
    }
}

