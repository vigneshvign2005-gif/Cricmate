package com.cricmate.registrations;

import com.cricmate.common.Enums.BattingStyle;
import com.cricmate.common.Enums.PlayerRole;
import com.cricmate.common.Enums.RegistrationStatus;
import com.cricmate.players.PlayerDtos.PlayerResponse;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class RegistrationDtos {
    private RegistrationDtos() {}

    public record SubmitRegistrationRequest(
            @NotNull Long teamId,
            List<Long> playerIds
    ) {}

    public record ReviewRegistrationRequest(
            @Size(max = 500) String reviewNotes,
            @Size(max = 30) String groupName
    ) {}

    public record SquadPlayerResponse(
            Long squadId,
            Long playerId,
            String playerName,
            PlayerRole playerRole,
            BattingStyle battingStyle,
            String bowlingStyle,
            Integer jerseyNumber,
            boolean wicketkeeper,
            boolean eligible
    ) {
        static SquadPlayerResponse from(TournamentSquad sq) {
            return new SquadPlayerResponse(
                    sq.getId(),
                    sq.getPlayerId(),
                    sq.getPlayerNameSnapshot(),
                    sq.getPlayerRoleSnapshot(),
                    sq.getBattingStyleSnapshot(),
                    sq.getBowlingStyleSnapshot(),
                    sq.getJerseyNumberSnapshot(),
                    sq.isWicketkeeperSnapshot(),
                    sq.isEligible()
            );
        }
    }

    public record TournamentTeamResponse(
            Long registrationId,
            Long tournamentId,
            Long teamId,
            String teamName,
            String teamShortName,
            String teamLogoUrl,
            String city,
            RegistrationStatus status,
            String groupName,
            String reviewNotes,
            int squadCount,
            Instant registeredAt,
            Instant reviewedAt,
            List<SquadPlayerResponse> squad
    ) {}

    public record EligiblePreviewResponse(
            Long tournamentId,
            String tournamentName,
            int minSquadSize,
            int maxSquadSize,
            Long teamId,
            String teamName,
            List<PlayerResponse> existingTeamPlayers
    ) {}
}

