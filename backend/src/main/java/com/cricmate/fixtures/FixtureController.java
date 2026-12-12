package com.cricmate.fixtures;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.ApiResponse;
import com.cricmate.fixtures.FixtureDtos.*;
import com.cricmate.matches.MatchDtos.MatchResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Tag(name = "Fixtures", description = "Automatic & manual fixture generation, scheduling, and knockout advancement")
public class FixtureController {
    private final FixtureService fixtureService;

    public FixtureController(FixtureService fixtureService) {
        this.fixtureService = fixtureService;
    }

    @PostMapping("/api/tournaments/{id}/fixtures/generate")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Automatically generate fixtures from approved tournament teams")
    public ResponseEntity<ApiResponse<List<MatchResponse>>> generate(
            @PathVariable Long id,
            @RequestBody(required = false) GenerateFixturesRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Fixtures generated",
                        fixtureService.generateFixtures(SecurityUtils.currentUserId(), id, req)));
    }

    @PostMapping("/api/tournaments/{id}/fixtures")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Create a manual fixture between two approved teams")
    public ResponseEntity<ApiResponse<MatchResponse>> createManual(
            @PathVariable Long id,
            @Valid @RequestBody CreateManualFixtureRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Fixture created",
                        fixtureService.createManualFixture(SecurityUtils.currentUserId(), id, req)));
    }

    @GetMapping("/api/tournaments/{id}/fixtures")
    @Operation(summary = "Get all fixtures for a tournament")
    public ResponseEntity<ApiResponse<List<MatchResponse>>> list(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(fixtureService.listTournamentFixtures(id)));
    }

    @PostMapping("/api/tournaments/{id}/fixtures/advance-knockouts")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Advance group stage qualifiers to knockout fixtures")
    public ResponseEntity<ApiResponse<List<MatchResponse>>> advanceKnockouts(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok("Knockout bracket updated",
                fixtureService.advanceGroupStageKnockouts(id)));
    }

    @PutMapping("/api/matches/{id}/schedule")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Reschedule match date, time, or venue")
    public ResponseEntity<ApiResponse<MatchResponse>> reschedule(
            @PathVariable Long id,
            @Valid @RequestBody RescheduleMatchRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Match rescheduled",
                fixtureService.rescheduleMatch(SecurityUtils.currentUserId(), id, req)));
    }

    @PostMapping("/api/matches/{id}/cancel")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Cancel a scheduled match")
    public ResponseEntity<ApiResponse<MatchResponse>> cancel(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok("Match cancelled",
                fixtureService.cancelMatch(SecurityUtils.currentUserId(), id)));
    }
}

