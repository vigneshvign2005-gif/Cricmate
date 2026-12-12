package com.cricmate.statistics;

import com.cricmate.common.ApiResponse;
import com.cricmate.statistics.StatisticsDtos.PlayerCareerStatsResponse;
import com.cricmate.statistics.StatisticsDtos.TournamentLeaderboardResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@Tag(name = "Statistics & Leaderboards", description = "Calculated batting/bowling stats and tournament leaderboards")
public class StatisticsController {
    private final StatisticsService statisticsService;

    public StatisticsController(StatisticsService statisticsService) {
        this.statisticsService = statisticsService;
    }

    @GetMapping("/api/tournaments/{tournamentId}/leaderboard")
    @Operation(summary = "Get tournament player leaderboards computed from completed matches")
    public ResponseEntity<ApiResponse<TournamentLeaderboardResponse>> getLeaderboard(@PathVariable Long tournamentId) {
        return ResponseEntity.ok(ApiResponse.ok(statisticsService.getTournamentLeaderboard(tournamentId)));
    }

    @GetMapping("/api/players/{playerId}/statistics")
    @Operation(summary = "Get player career batting and bowling statistics")
    public ResponseEntity<ApiResponse<PlayerCareerStatsResponse>> getPlayerStats(@PathVariable Long playerId) {
        return ResponseEntity.ok(ApiResponse.ok(statisticsService.getPlayerCareerStats(playerId)));
    }
}

