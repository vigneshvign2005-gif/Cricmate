package com.cricmate.matches;

import com.cricmate.common.Enums.*;
import com.cricmate.registrations.RegistrationDtos.SquadPlayerResponse;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class MatchDtos {
    private MatchDtos() {}

    public record TeamLite(
            Long id,
            String name,
            String shortName,
            String logoUrl
    ) {}

    public record MatchPlayerResponse(
            Long id,
            Long matchId,
            Long teamId,
            Long playerId,
            String playerName,
            PlayerRole playerRole,
            BattingStyle battingStyle,
            String bowlingStyle,
            boolean playingXi,
            boolean substitute,
            boolean captain,
            boolean wicketkeeper,
            Integer battingOrder
    ) {
        public static MatchPlayerResponse from(MatchPlayer mp) {
            return new MatchPlayerResponse(
                    mp.getId(), mp.getMatchId(), mp.getTeamId(), mp.getPlayerId(),
                    mp.getPlayerNameSnapshot(), mp.getPlayerRoleSnapshot(),
                    mp.getBattingStyleSnapshot(), mp.getBowlingStyleSnapshot(),
                    mp.isPlayingXi(), mp.isSubstitute(), mp.isCaptain(), mp.isWicketkeeper(),
                    mp.getBattingOrder()
            );
        }
    }

    public record MatchResponse(
            Long id,
            Long tournamentId,
            String tournamentName,
            int matchNumber,
            String roundName,
            int roundOrder,
            String groupName,
            TeamLite homeTeam,
            TeamLite awayTeam,
            Long homeSourceMatchId,
            Long awaySourceMatchId,
            LocalDate matchDate,
            LocalTime matchTime,
            String venue,
            MatchStatus status,
            Long scorerUserId,
            String scorerName,
            Long tossWinnerTeamId,
            TossDecision tossDecision,
            Long winnerTeamId,
            String winnerTeamName,
            String resultSummary,
            Integer winMargin,
            WinType winType,
            Long playerOfMatchId,
            String playerOfMatchName,
            int oversPerInnings,
            int wicketsPerInnings,
            int playingXiSize,
            Integer targetRuns,
            boolean superOver,
            Long parentMatchId,
            List<MatchPlayerResponse> homeLineup,
            List<MatchPlayerResponse> awayLineup
    ) {}

    public record EligiblePlayersResponse(
            Long matchId,
            Long tournamentId,
            int playingXiSize,
            TeamLite homeTeam,
            List<SquadPlayerResponse> homeSquad,
            TeamLite awayTeam,
            List<SquadPlayerResponse> awaySquad
    ) {}

    public record TeamLineupSubmission(
            @NotNull Long teamId,
            @NotEmpty List<Long> playingXiPlayerIds,
            List<Long> substitutePlayerIds,
            Long captainPlayerId,
            Long wicketkeeperPlayerId
    ) {}

    public record PlayingXiRequest(
            @NotEmpty List<TeamLineupSubmission> teams
    ) {}

    public record TossRequest(
            @NotNull Long tossWinnerTeamId,
            @NotNull TossDecision tossDecision
    ) {}

    public record AssignScorerRequest(
            @NotNull Long scorerUserId
    ) {}
}

