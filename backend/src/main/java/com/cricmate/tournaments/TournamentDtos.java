package com.cricmate.tournaments;

import com.cricmate.common.Enums.*;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class TournamentDtos {
    private TournamentDtos() {}

    public record CreateTournamentRequest(
            @NotBlank @Size(max = 150) String name,
            @Size(max = 500) String logoUrl,
            String description,
            @NotNull TournamentFormat format,
            @NotNull LocalDate startDate,
            @NotNull LocalDate endDate,
            @NotNull LocalDate registrationDeadline,
            @Min(2) Integer maxTeams,
            @Min(2) Integer minSquadSize,
            @Min(2) Integer maxSquadSize,
            @Min(2) Integer playingXiSize,
            @Min(1) Integer oversPerInnings,
            @Min(1) Integer wicketsPerInnings,
            BallType ballType,
            @NotBlank @Size(max = 200) String venue,
            TournamentStatus status,
            Integer pointsWin,
            Integer pointsTie,
            Integer pointsNoResult,
            Integer pointsLoss,
            Integer numGroups,
            Integer qualifyPerGroup,
            Boolean allowSuperOver,
            Boolean allOutFullOversNrr
    ) {}

    public record UpdateTournamentRequest(
            @NotBlank @Size(max = 150) String name,
            @Size(max = 500) String logoUrl,
            String description,
            @NotNull TournamentFormat format,
            @NotNull LocalDate startDate,
            @NotNull LocalDate endDate,
            @NotNull LocalDate registrationDeadline,
            @Min(2) Integer maxTeams,
            @Min(2) Integer minSquadSize,
            @Min(2) Integer maxSquadSize,
            @Min(2) Integer playingXiSize,
            @Min(1) Integer oversPerInnings,
            @Min(1) Integer wicketsPerInnings,
            BallType ballType,
            @NotBlank @Size(max = 200) String venue,
            Integer pointsWin,
            Integer pointsTie,
            Integer pointsNoResult,
            Integer pointsLoss,
            Integer numGroups,
            Integer qualifyPerGroup,
            Boolean allowSuperOver,
            Boolean allOutFullOversNrr
    ) {}

    public record AwardResponse(
            Long id,
            AwardType awardType,
            Long teamId,
            String teamName,
            Long playerId,
            String playerName,
            String statValue,
            String notes,
            Instant awardedAt
    ) {}

    public record TournamentResponse(
            Long id,
            String name,
            String logoUrl,
            String description,
            TournamentFormat format,
            LocalDate startDate,
            LocalDate endDate,
            LocalDate registrationDeadline,
            int maxTeams,
            int minSquadSize,
            int maxSquadSize,
            int playingXiSize,
            int oversPerInnings,
            int wicketsPerInnings,
            BallType ballType,
            String venue,
            Long organizerUserId,
            String organizerName,
            TournamentStatus status,
            int pointsWin,
            int pointsTie,
            int pointsNoResult,
            int pointsLoss,
            int numGroups,
            int qualifyPerGroup,
            boolean allowSuperOver,
            boolean allOutFullOversNrr,
            Long winnerTeamId,
            String winnerTeamName,
            String winnerTeamLogoUrl,
            Long runnerUpTeamId,
            String runnerUpTeamName,
            Long playerOfTournamentId,
            String playerOfTournamentName,
            Instant createdAt,
            List<AwardResponse> awards
    ) {}
}

