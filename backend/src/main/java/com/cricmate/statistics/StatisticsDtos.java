package com.cricmate.statistics;

import java.util.List;

public final class StatisticsDtos {
    private StatisticsDtos() {}

    public record PlayerBattingStats(
            Long playerId,
            String playerName,
            String teamName,
            int matches,
            int innings,
            int runs,
            int highestScore,
            boolean highestNotOut,
            double average,
            double strikeRate,
            int fifties,
            int hundreds,
            int fours,
            int sixes
    ) {}

    public record PlayerBowlingStats(
            Long playerId,
            String playerName,
            String teamName,
            int matches,
            String overs,
            int runsConceded,
            int wickets,
            String bestBowling,
            double average,
            double economy,
            double strikeRate,
            int maidens
    ) {}

    public record PlayerFantasyRow(
            Long playerId,
            String playerName,
            String teamName,
            int matches,
            int runs,
            int wickets,
            double fantasyPoints
    ) {}

    public record PlayerCareerStatsResponse(
            Long playerId,
            String playerName,
            PlayerBattingStats batting,
            PlayerBowlingStats bowling
    ) {}

    public record TournamentLeaderboardResponse(
            Long tournamentId,
            String tournamentName,
            List<PlayerBattingStats> topRunScorers,
            List<PlayerBowlingStats> topWicketTakers,
            List<PlayerBattingStats> bestStrikeRates,
            List<PlayerBowlingStats> bestEconomies,
            List<PlayerBattingStats> mostSixes,
            List<PlayerBattingStats> mostFours,
            List<PlayerFantasyRow> playerOfTournamentStandings
    ) {}
}

