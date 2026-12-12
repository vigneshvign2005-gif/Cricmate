package com.cricmate.teams;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.ApiResponse;
import com.cricmate.common.PageResponse;
import com.cricmate.teams.TeamDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/teams")
@Tag(name = "Teams", description = "Team creation, roster management, and leadership")
public class TeamController {
    private final TeamService teamService;

    public TeamController(TeamService teamService) {
        this.teamService = teamService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','TEAM_MANAGER','ORGANIZER')")
    @Operation(summary = "Create a new cricket team")
    public ResponseEntity<ApiResponse<TeamDetailResponse>> createTeam(@Valid @RequestBody CreateTeamRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Team created successfully",
                        teamService.createTeam(SecurityUtils.currentUserId(), req)));
    }

    @GetMapping
    @Operation(summary = "List active teams")
    public ResponseEntity<ApiResponse<PageResponse<TeamSummaryResponse>>> listTeams(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "false") boolean mine,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                teamService.listTeams(search, mine, PageRequest.of(page, size, Sort.by("name").ascending()))));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get team profile and squad")
    public ResponseEntity<ApiResponse<TeamDetailResponse>> getTeam(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(teamService.getTeamDetail(id)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','TEAM_MANAGER')")
    @Operation(summary = "Update team details")
    public ResponseEntity<ApiResponse<TeamDetailResponse>> updateTeam(
            @PathVariable Long id,
            @Valid @RequestBody UpdateTeamRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Team updated",
                teamService.updateTeam(SecurityUtils.currentUserId(), id, req)));
    }

    @PutMapping("/{id}/leadership")
    @PreAuthorize("hasAnyRole('ADMIN','TEAM_MANAGER')")
    @Operation(summary = "Assign team captain and vice-captain")
    public ResponseEntity<ApiResponse<TeamDetailResponse>> assignLeadership(
            @PathVariable Long id,
            @RequestBody AssignLeadershipRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Team leadership updated",
                teamService.assignLeadership(SecurityUtils.currentUserId(), id, req)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','TEAM_MANAGER')")
    @Operation(summary = "Deactivate a team while preserving historical match records")
    public ResponseEntity<ApiResponse<Void>> deleteTeam(@PathVariable Long id) {
        teamService.deleteTeam(SecurityUtils.currentUserId(), id);
        return ResponseEntity.ok(ApiResponse.ok("Team deactivated", null));
    }
}

