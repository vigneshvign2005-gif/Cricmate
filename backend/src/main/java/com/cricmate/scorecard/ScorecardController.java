package com.cricmate.scorecard;

import com.cricmate.common.ApiResponse;
import com.cricmate.scorecard.ScorecardDtos.MatchScorecardResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/matches/{matchId}")
@Tag(name = "Scorecards", description = "Live and full match scorecards")
public class ScorecardController {
    private final ScorecardService scorecardService;

    public ScorecardController(ScorecardService scorecardService) {
        this.scorecardService = scorecardService;
    }

    @GetMapping("/live")
    @Operation(summary = "Get live match scorecard snapshot")
    public ResponseEntity<ApiResponse<MatchScorecardResponse>> getLive(@PathVariable Long matchId) {
        return ResponseEntity.ok(ApiResponse.ok(scorecardService.getScorecard(matchId)));
    }

    @GetMapping("/scorecard")
    @Operation(summary = "Get full match scorecard")
    public ResponseEntity<ApiResponse<MatchScorecardResponse>> getScorecard(@PathVariable Long matchId) {
        return ResponseEntity.ok(ApiResponse.ok(scorecardService.getScorecard(matchId)));
    }
}

