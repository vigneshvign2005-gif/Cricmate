package com.cricmate.players;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.ApiResponse;
import com.cricmate.players.PlayerDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Tag(name = "Players", description = "Player registration, roster assignment, and transfers")
public class PlayerController {
    private final PlayerService playerService;

    public PlayerController(PlayerService playerService) {
        this.playerService = playerService;
    }

    @PostMapping("/api/teams/{teamId}/players")
    @PreAuthorize("hasAnyRole('ADMIN','TEAM_MANAGER')")
    @Operation(summary = "Add a player to a team")
    public ResponseEntity<ApiResponse<PlayerResponse>> addPlayer(
            @PathVariable Long teamId,
            @Valid @RequestBody CreatePlayerRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Player added to team",
                        playerService.addPlayerToTeam(SecurityUtils.currentUserId(), teamId, req)));
    }

    @GetMapping("/api/teams/{teamId}/players")
    @Operation(summary = "Get active players registered in a team")
    public ResponseEntity<ApiResponse<List<PlayerResponse>>> getTeamPlayers(@PathVariable Long teamId) {
        return ResponseEntity.ok(ApiResponse.ok(playerService.listTeamPlayers(teamId)));
    }

    @GetMapping("/api/players/{id}")
    @Operation(summary = "Get player profile")
    public ResponseEntity<ApiResponse<PlayerResponse>> getPlayer(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(playerService.getPlayer(id)));
    }

    @PutMapping("/api/players/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','TEAM_MANAGER')")
    @Operation(summary = "Update player details")
    public ResponseEntity<ApiResponse<PlayerResponse>> updatePlayer(
            @PathVariable Long id,
            @Valid @RequestBody UpdatePlayerRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Player updated",
                playerService.updatePlayer(SecurityUtils.currentUserId(), id, req)));
    }

    @DeleteMapping("/api/players/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','TEAM_MANAGER')")
    @Operation(summary = "Remove player from current team while preserving historical match records")
    public ResponseEntity<ApiResponse<Void>> removePlayer(@PathVariable Long id) {
        playerService.removePlayerFromTeam(SecurityUtils.currentUserId(), id);
        return ResponseEntity.ok(ApiResponse.ok("Player removed from current team", null));
    }

    @PostMapping("/api/players/{id}/transfer")
    @PreAuthorize("hasAnyRole('ADMIN','TEAM_MANAGER')")
    @Operation(summary = "Transfer player to another team preserving historical match records")
    public ResponseEntity<ApiResponse<PlayerResponse>> transferPlayer(
            @PathVariable Long id,
            @Valid @RequestBody TransferPlayerRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Player transferred",
                playerService.transferPlayer(SecurityUtils.currentUserId(), id, req)));
    }
}

