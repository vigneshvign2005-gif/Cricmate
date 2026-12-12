package com.cricmate.registrations;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.ApiResponse;
import com.cricmate.common.Enums.RegistrationStatus;
import com.cricmate.registrations.RegistrationDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tournaments/{tournamentId}")
@Tag(name = "Tournament Registrations", description = "Team & squad registration and organizer approval workflow")
public class RegistrationController {
    private final RegistrationService registrationService;

    public RegistrationController(RegistrationService registrationService) {
        this.registrationService = registrationService;
    }

    @GetMapping("/registrations/eligible-preview")
    @Operation(summary = "Preview existing team players from MySQL before submitting tournament registration")
    public ResponseEntity<ApiResponse<EligiblePreviewResponse>> previewEligible(
            @PathVariable Long tournamentId,
            @RequestParam Long teamId) {
        return ResponseEntity.ok(ApiResponse.ok(registrationService.previewEligibleTeam(tournamentId, teamId)));
    }

    @PostMapping("/registrations")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER','TEAM_MANAGER')")
    @Operation(summary = "Submit a team and eligible squad for a tournament")
    public ResponseEntity<ApiResponse<TournamentTeamResponse>> registerTeam(
            @PathVariable Long tournamentId,
            @Valid @RequestBody SubmitRegistrationRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Team registration submitted",
                        registrationService.registerTeam(SecurityUtils.currentUserId(), tournamentId, req)));
    }

    @GetMapping("/teams")
    @Operation(summary = "List registered teams and their tournament squads")
    public ResponseEntity<ApiResponse<List<TournamentTeamResponse>>> listTeams(
            @PathVariable Long tournamentId,
            @RequestParam(required = false) RegistrationStatus status) {
        return ResponseEntity.ok(ApiResponse.ok(registrationService.listTournamentTeams(tournamentId, status)));
    }

    @GetMapping("/teams/{teamId}/squad")
    @Operation(summary = "Get eligible tournament squad for a specific team")
    public ResponseEntity<ApiResponse<List<SquadPlayerResponse>>> getSquad(
            @PathVariable Long tournamentId,
            @PathVariable Long teamId) {
        return ResponseEntity.ok(ApiResponse.ok(registrationService.getTournamentSquad(tournamentId, teamId)));
    }

    @PostMapping("/registrations/{registrationId}/approve")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Approve a pending team registration")
    public ResponseEntity<ApiResponse<TournamentTeamResponse>> approve(
            @PathVariable Long tournamentId,
            @PathVariable Long registrationId,
            @RequestBody(required = false) ReviewRegistrationRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Registration approved",
                registrationService.approveRegistration(SecurityUtils.currentUserId(), tournamentId, registrationId, req)));
    }

    @PostMapping("/registrations/{registrationId}/reject")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Reject a team registration")
    public ResponseEntity<ApiResponse<TournamentTeamResponse>> reject(
            @PathVariable Long tournamentId,
            @PathVariable Long registrationId,
            @RequestBody(required = false) ReviewRegistrationRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Registration rejected",
                registrationService.rejectRegistration(SecurityUtils.currentUserId(), tournamentId, registrationId, req)));
    }
}

