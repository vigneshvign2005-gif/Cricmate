package com.cricmate.standings;

import com.cricmate.common.ApiResponse;
import com.cricmate.standings.StandingsDtos.PointsTableResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tournaments/{tournamentId}/points-table")
@Tag(name = "Standings", description = "Tournament points table and Net Run Rate")
public class StandingsController {
    private final StandingsService standingsService;

    public StandingsController(StandingsService standingsService) {
        this.standingsService = standingsService;
    }

    @GetMapping
    @Operation(summary = "Get tournament points table and NRR standings")
    public ResponseEntity<ApiResponse<PointsTableResponse>> getPointsTable(@PathVariable Long tournamentId) {
        return ResponseEntity.ok(ApiResponse.ok(standingsService.getPointsTable(tournamentId)));
    }
}

