package com.cricmate.teams;

import com.cricmate.players.PlayerDtos.PlayerResponse;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class TeamDtos {
    private TeamDtos() {}

    public record CreateTeamRequest(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Size(max = 12) String shortName,
            @Size(max = 500) String logoUrl,
            @NotBlank @Size(max = 100) String city,
            @Size(max = 150) String homeGround
    ) {}

    public record UpdateTeamRequest(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Size(max = 12) String shortName,
            @Size(max = 500) String logoUrl,
            @NotBlank @Size(max = 100) String city,
            @Size(max = 150) String homeGround,
            Long captainPlayerId,
            Long viceCaptainPlayerId
    ) {}

    public record AssignLeadershipRequest(
            Long captainPlayerId,
            Long viceCaptainPlayerId
    ) {}

    public record TeamSummaryResponse(
            Long id,
            String name,
            String shortName,
            String logoUrl,
            String city,
            String homeGround,
            Long captainPlayerId,
            Long viceCaptainPlayerId,
            Long managerUserId,
            String managerName,
            int playerCount,
            boolean active,
            Instant createdAt
    ) {}

    public record TeamDetailResponse(
            Long id,
            String name,
            String shortName,
            String logoUrl,
            String city,
            String homeGround,
            Long captainPlayerId,
            Long viceCaptainPlayerId,
            Long managerUserId,
            String managerName,
            boolean active,
            Instant createdAt,
            List<PlayerResponse> players
    ) {}
}

