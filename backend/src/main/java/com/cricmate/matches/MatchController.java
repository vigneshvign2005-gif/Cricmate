package com.cricmate.matches;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.ApiResponse;
import com.cricmate.matches.MatchDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/matches")
@Tag(name = "Matches & Lineups", description = "Match details, Playing XI selection, toss, and scorer assignment")
public class MatchController {
    private final MatchService matchService;

    public MatchController(MatchService matchService) {
        this.matchService = matchService;
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get match details and lineups")
    public ResponseEntity<ApiResponse<MatchResponse>> getMatch(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(matchService.getMatch(id)));
    }

    @GetMapping("/assigned")
    @PreAuthorize("hasAnyRole('SCORER','ADMIN')")
    @Operation(summary = "Get matches assigned to the current scorer")
    public ResponseEntity<ApiResponse<List<MatchResponse>>> getAssignedMatches() {
        return ResponseEntity.ok(ApiResponse.ok(matchService.listAssignedMatchesForScorer(SecurityUtils.currentUserId())));
    }

    @GetMapping("/{id}/eligible-players")
    @Operation(summary = "Get eligible approved tournament squads for both teams in a match")
    public ResponseEntity<ApiResponse<EligiblePlayersResponse>> getEligiblePlayers(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(matchService.getEligiblePlayers(id)));
    }

    @PostMapping("/{id}/playing-xi")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER','SCORER','TEAM_MANAGER')")
    @Operation(summary = "Save Playing XI, substitutes, captain, and wicketkeeper for one or both teams")
    public ResponseEntity<ApiResponse<MatchResponse>> savePlayingXi(
            @PathVariable Long id,
            @Valid @RequestBody PlayingXiRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Playing XI saved",
                matchService.savePlayingXi(SecurityUtils.currentUserId(), id, req)));
    }

    @PostMapping("/{id}/toss")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER','SCORER')")
    @Operation(summary = "Record match toss winner and decision")
    public ResponseEntity<ApiResponse<MatchResponse>> recordToss(
            @PathVariable Long id,
            @Valid @RequestBody TossRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Toss recorded",
                matchService.recordToss(SecurityUtils.currentUserId(), id, req)));
    }

    @PutMapping("/{id}/scorer")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Assign an official scorer to a match")
    public ResponseEntity<ApiResponse<MatchResponse>> assignScorer(
            @PathVariable Long id,
            @Valid @RequestBody AssignScorerRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Scorer assigned",
                matchService.assignScorer(SecurityUtils.currentUserId(), id, req)));
    }
}

