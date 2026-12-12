package com.cricmate.scorecard;

import com.cricmate.common.Enums.MatchStatus;
import com.cricmate.common.Enums.TossDecision;
import com.cricmate.common.Enums.WinType;
import java.util.List;

public final class ScorecardDtos {
    private ScorecardDtos() {}

    public record BattingRow(
            Long playerId,
            String playerName,
            int runs,
            int balls,
            int fours,
            int sixes,
            double strikeRate,
            boolean out,
            String dismissalSummary,
            boolean striker,
            boolean nonStriker,
            Integer battingPosition
    ) {}

    public record BowlingRow(
            Long playerId,
            String playerName,
            String overs,
            int maidens,
            int runsConceded,
            int wickets,
            double economy,
            int wides,
            int noBalls,
            boolean currentBowler
    ) {}

    public record FallOfWicketRow(
            int wicketNumber,
            int score,
            String overText,
            Long dismissedPlayerId,
            String dismissedPlayerName
    ) {}

    public record PartnershipRow(
            int wicketNumber,
            Long batter1Id,
            String batter1Name,
            int batter1Runs,
            int batter1Balls,
            Long batter2Id,
            String batter2Name,
            int batter2Runs,
            int batter2Balls,
            int extras,
            int totalRuns,
            int totalBalls,
            boolean active
    ) {}

    public record ExtrasBreakdown(
            int total,
            int wides,
            int noBalls,
            int byes,
            int legByes,
            int penaltyRuns
    ) {}

    public record DeliverySummary(
            Long id,
            int sequenceNumber,
            int overNumber,
            int ballInOver,
            String label,
            int totalRuns,
            boolean wicket,
            String commentary
    ) {}

    public record InningsScorecard(
            Long inningsId,
            int inningsNumber,
            Long battingTeamId,
            String battingTeamName,
            String battingTeamShortName,
            String battingTeamLogoUrl,
            Long bowlingTeamId,
            String bowlingTeamName,
            int totalRuns,
            int totalWickets,
            int legalBalls,
            String oversText,
            double runRate,
            Double requiredRunRate,
            Integer targetRuns,
            boolean completed,
            boolean allOut,
            Long currentStrikerId,
            String currentStrikerName,
            Long currentNonStrikerId,
            String currentNonStrikerName,
            Long currentBowlerId,
            String currentBowlerName,
            ExtrasBreakdown extras,
            List<BattingRow> battingTable,
            List<BowlingRow> bowlingTable,
            List<FallOfWicketRow> fallOfWickets,
            List<PartnershipRow> partnerships,
            List<DeliverySummary> recentDeliveries,
            DeliverySummary lastBall
    ) {}

    public record MatchScorecardResponse(
            Long matchId,
            Long tournamentId,
            String tournamentName,
            int matchNumber,
            String roundName,
            String venue,
            MatchStatus status,
            int oversPerInnings,
            int wicketsPerInnings,
            Long homeTeamId,
            String homeTeamName,
            String homeTeamShortName,
            String homeTeamLogoUrl,
            Long awayTeamId,
            String awayTeamName,
            String awayTeamShortName,
            String awayTeamLogoUrl,
            Long tossWinnerTeamId,
            TossDecision tossDecision,
            Integer targetRuns,
            Long winnerTeamId,
            String winnerTeamName,
            WinType winType,
            Integer winMargin,
            String resultSummary,
            Long playerOfMatchId,
            String playerOfMatchName,
            InningsScorecard currentInnings,
            List<InningsScorecard> innings
    ) {}
}

