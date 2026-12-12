package com.cricmate.statistics;

import com.cricmate.common.Enums.MatchStatus;
import com.cricmate.common.ResourceNotFoundException;
import com.cricmate.matches.Match;
import com.cricmate.matches.MatchRepository;
import com.cricmate.players.Player;
import com.cricmate.players.PlayerRepository;
import com.cricmate.statistics.StatisticsDtos.*;
import com.cricmate.teams.Team;
import com.cricmate.teams.TeamRepository;
import com.cricmate.tournaments.Tournament;
import com.cricmate.tournaments.TournamentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class StatisticsService {
    private final PlayerMatchStatisticRepository statsRepository;
    private final MatchRepository matchRepository;
    private final TournamentRepository tournamentRepository;
    private final PlayerRepository playerRepository;
    private final TeamRepository teamRepository;

    public StatisticsService(
            PlayerMatchStatisticRepository statsRepository,
            MatchRepository matchRepository,
            TournamentRepository tournamentRepository,
            PlayerRepository playerRepository,
            TeamRepository teamRepository) {
        this.statsRepository = statsRepository;
        this.matchRepository = matchRepository;
        this.tournamentRepository = tournamentRepository;
        this.playerRepository = playerRepository;
        this.teamRepository = teamRepository;
    }

    @Transactional(readOnly = true)
    public TournamentLeaderboardResponse getTournamentLeaderboard(Long tournamentId) {
        Tournament t = tournamentRepository.findById(tournamentId)
                .orElseThrow(() -> new ResourceNotFoundException("Tournament not found"));

        Set<Long> completedMatchIds = matchRepository.findByTournamentIdOrderByMatchNumberAsc(tournamentId).stream()
                .filter(m -> m.getStatus() == MatchStatus.COMPLETED || m.getStatus() == MatchStatus.TIED)
                .map(Match::getId)
                .collect(Collectors.toSet());

        List<PlayerMatchStatistic> rows = statsRepository.findByTournamentId(tournamentId).stream()
                .filter(s -> completedMatchIds.contains(s.getMatchId()))
                .toList();

        AggregatedStats agg = aggregate(rows);

        List<PlayerBattingStats> topRuns = agg.batting().stream()
                .filter(b -> b.innings() > 0)
                .sorted(Comparator.comparingInt(PlayerBattingStats::runs).reversed()
                        .thenComparing(Comparator.comparingDouble(PlayerBattingStats::strikeRate).reversed()))
                .limit(20).toList();

        List<PlayerBowlingStats> topWickets = agg.bowling().stream()
                .filter(b -> b.wickets() > 0 || !b.overs().equals("0.0"))
                .sorted(Comparator.comparingInt(PlayerBowlingStats::wickets).reversed()
                        .thenComparingDouble(PlayerBowlingStats::economy))
                .limit(20).toList();

        List<PlayerBattingStats> bestSr = agg.batting().stream()
                .filter(b -> b.runs() > 0)
                .sorted(Comparator.comparingDouble(PlayerBattingStats::strikeRate).reversed())
                .limit(20).toList();

        List<PlayerBowlingStats> bestEcon = agg.bowling().stream()
                .filter(b -> !b.overs().equals("0.0"))
                .sorted(Comparator.comparingDouble(PlayerBowlingStats::economy))
                .limit(20).toList();

        List<PlayerBattingStats> mostSixes = agg.batting().stream()
                .filter(b -> b.sixes() > 0)
                .sorted(Comparator.comparingInt(PlayerBattingStats::sixes).reversed()
                        .thenComparingInt(PlayerBattingStats::runs).reversed())
                .limit(20).toList();

        List<PlayerBattingStats> mostFours = agg.batting().stream()
                .filter(b -> b.fours() > 0)
                .sorted(Comparator.comparingInt(PlayerBattingStats::fours).reversed()
                        .thenComparingInt(PlayerBattingStats::runs).reversed())
                .limit(20).toList();

        List<PlayerFantasyRow> potStandings = agg.fantasy().stream()
                .sorted(Comparator.comparingDouble(PlayerFantasyRow::fantasyPoints).reversed())
                .limit(20).toList();

        return new TournamentLeaderboardResponse(
                t.getId(), t.getName(),
                topRuns, topWickets, bestSr, bestEcon, mostSixes, mostFours, potStandings
        );
    }

    @Transactional(readOnly = true)
    public PlayerCareerStatsResponse getPlayerCareerStats(Long playerId) {
        Player player = playerRepository.findById(playerId)
                .orElseThrow(() -> new ResourceNotFoundException("Player not found"));
        List<PlayerMatchStatistic> raw = statsRepository.findByPlayerId(playerId);
        Set<Long> completedMatchIds = matchRepository.findAllById(
                        raw.stream().map(PlayerMatchStatistic::getMatchId).collect(Collectors.toSet()))
                .stream()
                .filter(m -> m.getStatus() == MatchStatus.COMPLETED || m.getStatus() == MatchStatus.TIED)
                .map(Match::getId)
                .collect(Collectors.toSet());

        List<PlayerMatchStatistic> valid = raw.stream()
                .filter(s -> completedMatchIds.contains(s.getMatchId()))
                .toList();
        AggregatedStats agg = aggregate(valid);

        String teamName = player.getCurrentTeamId() == null ? null
                : teamRepository.findById(player.getCurrentTeamId()).map(Team::getName).orElse(null);

        PlayerBattingStats bat = agg.batting().isEmpty()
                ? new PlayerBattingStats(playerId, player.getFullName(), teamName, 0, 0, 0, 0, false, 0, 0, 0, 0, 0, 0)
                : agg.batting().get(0);
        PlayerBowlingStats bowl = agg.bowling().isEmpty()
                ? new PlayerBowlingStats(playerId, player.getFullName(), teamName, 0, "0.0", 0, 0, "0/0", 0, 0, 0, 0)
                : agg.bowling().get(0);

        return new PlayerCareerStatsResponse(playerId, player.getFullName(), bat, bowl);
    }

    private record AggregatedStats(
            List<PlayerBattingStats> batting,
            List<PlayerBowlingStats> bowling,
            List<PlayerFantasyRow> fantasy
    ) {}

    private AggregatedStats aggregate(List<PlayerMatchStatistic> rows) {
        Map<Long, List<PlayerMatchStatistic>> byPlayer = rows.stream()
                .collect(Collectors.groupingBy(PlayerMatchStatistic::getPlayerId));

        Map<Long, Player> players = playerRepository.findAllById(byPlayer.keySet()).stream()
                .collect(Collectors.toMap(Player::getId, Function.identity()));
        Map<Long, Team> teams = teamRepository.findAllById(
                        rows.stream().map(PlayerMatchStatistic::getTeamId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Team::getId, Function.identity()));

        List<PlayerBattingStats> battingList = new ArrayList<>();
        List<PlayerBowlingStats> bowlingList = new ArrayList<>();
        List<PlayerFantasyRow> fantasyList = new ArrayList<>();

        for (var entry : byPlayer.entrySet()) {
            Long pid = entry.getKey();
            List<PlayerMatchStatistic> pRows = entry.getValue();
            Player p = players.get(pid);
            String pName = p != null ? p.getFullName() : "Player #" + pid;
            Long lastTeamId = pRows.get(pRows.size() - 1).getTeamId();
            String teamName = teams.containsKey(lastTeamId) ? teams.get(lastTeamId).getName() : "Team";

            int matches = (int) pRows.stream().map(PlayerMatchStatistic::getMatchId).distinct().count();
            int batInnings = 0;
            int totalRuns = 0;
            int totalBalls = 0;
            int outs = 0;
            int hs = 0;
            boolean hsNotOut = false;
            int fifties = 0;
            int hundreds = 0;
            int fours = 0;
            int sixes = 0;

            int bowlBalls = 0;
            int runsConceded = 0;
            int wickets = 0;
            int maidens = 0;
            int bestWkts = -1;
            int bestRuns = Integer.MAX_VALUE;
            double totalFantasy = 0.0;

            for (PlayerMatchStatistic s : pRows) {
                totalFantasy += s.getFantasyPoints();
                if (s.getBallsFaced() > 0 || s.isOut() || s.getRunsScored() > 0) {
                    batInnings++;
                    totalRuns += s.getRunsScored();
                    totalBalls += s.getBallsFaced();
                    if (s.isOut()) outs++;
                    if (s.getRunsScored() > hs || (s.getRunsScored() == hs && !s.isOut())) {
                        hs = s.getRunsScored();
                        hsNotOut = !s.isOut();
                    }
                    if (s.getRunsScored() >= 100) hundreds++;
                    else if (s.getRunsScored() >= 50) fifties++;
                    fours += s.getFours();
                    sixes += s.getSixes();
                }

                if (s.getOversBowledBalls() > 0 || s.getWidesBowled() > 0 || s.getNoBallsBowled() > 0) {
                    bowlBalls += s.getOversBowledBalls();
                    runsConceded += s.getRunsConceded();
                    wickets += s.getWicketsTaken();
                    maidens += s.getMaidens();
                    if (s.getWicketsTaken() > bestWkts
                            || (s.getWicketsTaken() == bestWkts && s.getRunsConceded() < bestRuns)) {
                        bestWkts = s.getWicketsTaken();
                        bestRuns = s.getRunsConceded();
                    }
                }
            }

            double batAvg = outs > 0 ? round2((double) totalRuns / outs) : totalRuns;
            double batSr = totalBalls > 0 ? round2((totalRuns * 100.0) / totalBalls) : 0.0;
            battingList.add(new PlayerBattingStats(pid, pName, teamName, matches, batInnings,
                    totalRuns, hs, hsNotOut, batAvg, batSr, fifties, hundreds, fours, sixes));

            String overs = (bowlBalls / 6) + "." + (bowlBalls % 6);
            String bestBowl = bestWkts >= 0 ? (bestWkts + "/" + bestRuns) : "0/0";
            double bowlAvg = wickets > 0 ? round2((double) runsConceded / wickets) : 0.0;
            double econ = bowlBalls > 0 ? round2((runsConceded * 6.0) / bowlBalls) : 0.0;
            double bowlSr = wickets > 0 ? round2((double) bowlBalls / wickets) : 0.0;
            bowlingList.add(new PlayerBowlingStats(pid, pName, teamName, matches, overs,
                    runsConceded, wickets, bestBowl, bowlAvg, econ, bowlSr, maidens));

            fantasyList.add(new PlayerFantasyRow(pid, pName, teamName, matches, totalRuns, wickets, round2(totalFantasy)));
        }

        return new AggregatedStats(battingList, bowlingList, fantasyList);
    }

    private double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}

