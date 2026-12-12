package com.cricmate.scoring;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.ApiResponse;
import com.cricmate.scorecard.ScorecardDtos.MatchScorecardResponse;
import com.cricmate.scoring.ScoringDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Tag(name = "Live Scoring", description = "Innings startup, ball-by-ball scoring, undo, audited corrections, and super overs")
public class ScoringController {
    private final ScoringService scoringService;

    public ScoringController(ScoringService scoringService) {
        this.scoringService = scoringService;
    }

    @PostMapping("/api/matches/{matchId}/innings")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER','SCORER')")
    @Operation(summary = "Start the first or second innings of a match")
    public ResponseEntity<ApiResponse<MatchScorecardResponse>> startInnings(
            @PathVariable Long matchId,
            @Valid @RequestBody StartInningsRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Innings started",
                        scoringService.startInnings(SecurityUtils.currentUserId(), matchId, req)));
    }

    @PutMapping("/api/innings/{inningsId}/active-players")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER','SCORER')")
    @Operation(summary = "Update active striker, non-striker, or bowler")
    public ResponseEntity<ApiResponse<MatchScorecardResponse>> setActivePlayers(
            @PathVariable Long inningsId,
            @RequestBody SetActivePlayersRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Active players updated",
                scoringService.setActivePlayers(SecurityUtils.currentUserId(), inningsId, req)));
    }

    @PostMapping("/api/innings/{inningsId}/deliveries")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER','SCORER')")
    @Operation(summary = "Record a ball-by-ball delivery (idempotent with clientDeliveryId)")
    public ResponseEntity<ApiResponse<MatchScorecardResponse>> recordDelivery(
            @PathVariable Long inningsId,
            @Valid @RequestBody RecordDeliveryRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Delivery recorded",
                        scoringService.recordDelivery(SecurityUtils.currentUserId(), inningsId, req)));
    }

    @PostMapping("/api/innings/{inningsId}/undo")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER','SCORER')")
    @Operation(summary = "Undo the last recorded delivery with audit logging")
    public ResponseEntity<ApiResponse<MatchScorecardResponse>> undoLast(
            @PathVariable Long inningsId,
            @RequestBody(required = false) UndoDeliveryRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Last delivery undone",
                scoringService.undoLastDelivery(SecurityUtils.currentUserId(), inningsId, req)));
    }

    @PostMapping("/api/innings/{inningsId}/corrections")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER','SCORER')")
    @Operation(summary = "Correct or delete an earlier delivery with mandatory audit reason")
    public ResponseEntity<ApiResponse<MatchScorecardResponse>> correctDelivery(
            @PathVariable Long inningsId,
            @Valid @RequestBody CorrectDeliveryRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Score correction applied",
                scoringService.correctDelivery(SecurityUtils.currentUserId(), inningsId, req)));
    }

    @PostMapping("/api/matches/{matchId}/super-over")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER','SCORER')")
    @Operation(summary = "Start a Super Over for a tied match")
    public ResponseEntity<ApiResponse<MatchScorecardResponse>> startSuperOver(@PathVariable Long matchId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Super Over created",
                        scoringService.startSuperOver(SecurityUtils.currentUserId(), matchId)));
    }

    @GetMapping("/api/matches/{matchId}/corrections")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER','SCORER')")
    @Operation(summary = "View audited score correction history for a match")
    public ResponseEntity<ApiResponse<List<ScoreCorrectionResponse>>> getCorrections(@PathVariable Long matchId) {
        return ResponseEntity.ok(ApiResponse.ok(scoringService.getCorrections(matchId)));
    }
}

