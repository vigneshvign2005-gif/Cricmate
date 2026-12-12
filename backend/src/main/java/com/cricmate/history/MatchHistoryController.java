package com.cricmate.history;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.ApiResponse;
import com.cricmate.common.Enums.MatchStatus;
import com.cricmate.common.PageResponse;
import com.cricmate.matches.Match;
import com.cricmate.matches.MatchDtos.MatchResponse;
import com.cricmate.matches.MatchRepository;
import com.cricmate.matches.MatchService;
import com.cricmate.scorecard.ScorecardDtos.MatchScorecardResponse;
import com.cricmate.scorecard.ScorecardService;
import com.cricmate.scoring.ScoringDtos.ScoreCorrectionResponse;
import com.cricmate.scoring.ScoringService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/matches")
@Tag(name = "Match History & Live Feed", description = "Completed match history, audit trail, and live/upcoming match listings")
public class MatchHistoryController {
    private final MatchRepository matchRepository;
    private final MatchService matchService;
    private final ScorecardService scorecardService;
    private final ScoringService scoringService;

    public MatchHistoryController(
            MatchRepository matchRepository,
            MatchService matchService,
            ScorecardService scorecardService,
            ScoringService scoringService) {
        this.matchRepository = matchRepository;
        this.matchService = matchService;
        this.scorecardService = scorecardService;
        this.scoringService = scoringService;
    }

    public record MatchHistoryDetailResponse(
            MatchScorecardResponse scorecard,
            List<ScoreCorrectionResponse> corrections
    ) {}

    @GetMapping("/live")
    @Operation(summary = "List live and upcoming matches")
    public ResponseEntity<ApiResponse<PageResponse<MatchResponse>>> listLiveAndUpcoming(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Page<Match> result = matchRepository.findByStatuses(
                List.of(MatchStatus.IN_PROGRESS, MatchStatus.INNINGS_BREAK, MatchStatus.TOSS_DONE,
                        MatchStatus.LINEUP_SET, MatchStatus.SCHEDULED),
                PageRequest.of(page, size)
        );
        return ResponseEntity.ok(ApiResponse.ok(PageResponse.from(result.map(matchService::toResponse))));
    }

    @GetMapping("/history")
    @Operation(summary = "Get completed match history")
    public ResponseEntity<ApiResponse<PageResponse<MatchResponse>>> listHistory(
            @RequestParam(required = false) Long tournamentId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        if (tournamentId != null) {
            List<MatchResponse> filtered = matchRepository.findByTournamentIdOrderByMatchNumberAsc(tournamentId).stream()
                    .filter(m -> m.getStatus() == MatchStatus.COMPLETED
                            || m.getStatus() == MatchStatus.TIED
                            || m.getStatus() == MatchStatus.NO_RESULT)
                    .map(matchService::toResponse)
                    .toList();
            return ResponseEntity.ok(ApiResponse.ok(
                    new PageResponse<>(filtered, 0, filtered.size(), filtered.size(), 1, true)));
        }
        Page<Match> result = matchRepository.findByStatuses(
                List.of(MatchStatus.COMPLETED, MatchStatus.TIED, MatchStatus.NO_RESULT),
                PageRequest.of(page, size)
        );
        return ResponseEntity.ok(ApiResponse.ok(PageResponse.from(result.map(matchService::toResponse))));
    }

    @GetMapping("/{id}/history")
    @Operation(summary = "Get full historical match scorecard and authorized score correction audit trail")
    public ResponseEntity<ApiResponse<MatchHistoryDetailResponse>> getMatchHistoryDetail(@PathVariable Long id) {
        MatchScorecardResponse scorecard = scorecardService.getScorecard(id);
        boolean canViewAudit = SecurityUtils.hasRole("ROLE_ADMIN")
                || SecurityUtils.hasRole("ROLE_ORGANIZER")
                || SecurityUtils.hasRole("ROLE_SCORER");
        List<ScoreCorrectionResponse> corrections = canViewAudit ? scoringService.getCorrections(id) : List.of();
        return ResponseEntity.ok(ApiResponse.ok(new MatchHistoryDetailResponse(scorecard, corrections)));
    }
}

