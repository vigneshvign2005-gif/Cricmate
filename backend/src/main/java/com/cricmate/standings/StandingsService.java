package com.cricmate.standings;

import com.cricmate.common.AuditLogService;
import com.cricmate.common.Enums.*;
import com.cricmate.common.ResourceNotFoundException;
import com.cricmate.matches.Match;
import com.cricmate.matches.MatchRepository;
import com.cricmate.notifications.NotificationService;
import com.cricmate.players.PlayerRepository;
import com.cricmate.registrations.TournamentTeam;
import com.cricmate.registrations.TournamentTeamRepository;
import com.cricmate.scoring.Innings;
import com.cricmate.scoring.InningsRepository;
import com.cricmate.standings.StandingsDtos.*;
import com.cricmate.statistics.PlayerMatchStatistic;
import com.cricmate.statistics.PlayerMatchStatisticRepository;
import com.cricmate.teams.Team;
import com.cricmate.teams.TeamRepository;
import com.cricmate.tournaments.Tournament;
import com.cricmate.tournaments.TournamentAward;
import com.cricmate.tournaments.TournamentAwardRepository;
import com.cricmate.tournaments.TournamentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class StandingsService {
    private final TournamentRepository tournamentRepository;
    private final TournamentAwardRepository awardRepository;
    private final TournamentTeamRepository tournamentTeamRepository;
    private final MatchRepository matchRepository;
    private final InningsRepository inningsRepository;
    private final PointsTableRepository pointsTableRepository;
    private final PlayerMatchStatisticRepository statsRepository;
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    public StandingsService(
            TournamentRepository tournamentRepository,
            TournamentAwardRepository awardRepository,
            TournamentTeamRepository tournamentTeamRepository,
            MatchRepository matchRepository,
            InningsRepository inningsRepository,
            PointsTableRepository pointsTableRepository,
            PlayerMatchStatisticRepository statsRepository,
            TeamRepository teamRepository,
            PlayerRepository playerRepository,
            NotificationService notificationService,
            AuditLogService auditLogService) {
        this.tournamentRepository = tournamentRepository;
        this.awardRepository = awardRepository;
        this.tournamentTeamRepository = tournamentTeamRepository;
        this.matchRepository = matchRepository;
        this.inningsRepository = inningsRepository;
        this.pointsTableRepository = pointsTableRepository;
        this.statsRepository = statsRepository;
        this.teamRepository = teamRepository;
        this.playerRepository = playerRepository;
        this.notificationService = notificationService;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public PointsTableResponse getPointsTable(Long tournamentId) {
        Tournament t = tournamentRepository.findById(tournamentId)
                .orElseThrow(() -> new ResourceNotFoundException("Tournament not found"));
        ensureRowsForApprovedTeams(t);
        List<PointsTable> rows = pointsTableRepository
                .findByTournamentIdOrderByGroupNameAscPointsDescNetRunRateDesc(tournamentId);
        return buildResponse(t, rows);
    }

    @Transactional
    public void recalculatePointsTable(Long tournamentId) {
        Tournament t = tournamentRepository.findById(tournamentId)
                .orElseThrow(() -> new ResourceNotFoundException("Tournament not found"));

        List<TournamentTeam> approved = tournamentTeamRepository
                .findByTournamentIdAndRegistrationStatusOrderByRegisteredAtAsc(tournamentId, RegistrationStatus.APPROVED);
        Map<Long, PointsTable> tableMap = new LinkedHashMap<>();
        for (TournamentTeam tt : approved) {
            PointsTable pt = pointsTableRepository.findByTournamentIdAndTeamId(tournamentId, tt.getTeamId())
                    .orElseGet(() -> {
                        PointsTable fresh = new PointsTable();
                        fresh.setTournamentId(tournamentId);
                        fresh.setTeamId(tt.getTeamId());
                        return fresh;
                    });
            pt.setGroupName(tt.getGroupName());
            pt.setPlayed(0);
            pt.setWon(0);
            pt.setLost(0);
            pt.setTied(0);
            pt.setNoResult(0);
            pt.setPoints(0);
            pt.setRunsFor(0);
            pt.setBallsFaced(0);
            pt.setRunsAgainst(0);
            pt.setBallsBowled(0);
            pt.setNetRunRate(0.0);
            pt.setQualified(false);
            pt.setPosition(0);
            tableMap.put(tt.getTeamId(), pt);
        }

        List<Match> matches = matchRepository.findByTournamentIdOrderByMatchNumberAsc(tournamentId);
        for (Match m : matches) {
            if (m.isSuperOver()) continue;
            if (!"LEAGUE".equals(m.getRoundName()) && !"GROUP_STAGE".equals(m.getRoundName())) continue;
            if (m.getStatus() != MatchStatus.COMPLETED && m.getStatus() != MatchStatus.TIED
                    && m.getStatus() != MatchStatus.NO_RESULT) {
                continue;
            }
            if (m.getHomeTeamId() == null || m.getAwayTeamId() == null) continue;
            PointsTable homePt = tableMap.get(m.getHomeTeamId());
            PointsTable awayPt = tableMap.get(m.getAwayTeamId());
            if (homePt == null || awayPt == null) continue;

            homePt.setPlayed(homePt.getPlayed() + 1);
            awayPt.setPlayed(awayPt.getPlayed() + 1);

            if (m.getStatus() == MatchStatus.NO_RESULT || m.getWinType() == WinType.NO_RESULT) {
                homePt.setNoResult(homePt.getNoResult() + 1);
                awayPt.setNoResult(awayPt.getNoResult() + 1);
                homePt.setPoints(homePt.getPoints() + t.getPointsNoResult());
                awayPt.setPoints(awayPt.getPoints() + t.getPointsNoResult());
                continue;
            }

            if (m.getStatus() == MatchStatus.TIED || (m.getWinnerTeamId() == null && m.getWinType() == WinType.TIE)) {
                homePt.setTied(homePt.getTied() + 1);
                awayPt.setTied(awayPt.getTied() + 1);
                homePt.setPoints(homePt.getPoints() + t.getPointsTie());
                awayPt.setPoints(awayPt.getPoints() + t.getPointsTie());
            } else if (m.getWinnerTeamId() != null) {
                PointsTable winPt = m.getWinnerTeamId().equals(m.getHomeTeamId()) ? homePt : awayPt;
                PointsTable losePt = m.getWinnerTeamId().equals(m.getHomeTeamId()) ? awayPt : homePt;
                winPt.setWon(winPt.getWon() + 1);
                winPt.setPoints(winPt.getPoints() + t.getPointsWin());
                losePt.setLost(losePt.getLost() + 1);
                losePt.setPoints(losePt.getPoints() + t.getPointsLoss());
            }

            // NRR accumulation from actual completed innings
            List<Innings> inningsList = inningsRepository.findByMatchIdOrderByInningsNumberAsc(m.getId());
            for (Innings inn : inningsList) {
                PointsTable batPt = tableMap.get(inn.getBattingTeamId());
                PointsTable bowlPt = tableMap.get(inn.getBowlingTeamId());
                if (batPt == null || bowlPt == null) continue;

                int effectiveBalls = (inn.isAllOut() && t.isAllOutFullOversNrr())
                        ? m.getOversPerInnings() * 6
                        : inn.getLegalBalls();
                batPt.setRunsFor(batPt.getRunsFor() + inn.getTotalRuns());
                batPt.setBallsFaced(batPt.getBallsFaced() + effectiveBalls);
                bowlPt.setRunsAgainst(bowlPt.getRunsAgainst() + inn.getTotalRuns());
                bowlPt.setBallsBowled(bowlPt.getBallsBowled() + effectiveBalls);
            }
        }

        // Compute NRR and rank within groups
        Map<String, List<PointsTable>> byGroup = new TreeMap<>();
        for (PointsTable pt : tableMap.values()) {
            double forRate = pt.getBallsFaced() > 0 ? (pt.getRunsFor() * 6.0) / pt.getBallsFaced() : 0.0;
            double againstRate = pt.getBallsBowled() > 0 ? (pt.getRunsAgainst() * 6.0) / pt.getBallsBowled() : 0.0;
            double nrr = Math.round((forRate - againstRate) * 1000.0) / 1000.0;
            pt.setNetRunRate(nrr);
            String gKey = pt.getGroupName() != null ? pt.getGroupName() : "Standings";
            byGroup.computeIfAbsent(gKey, k -> new ArrayList<>()).add(pt);
        }

        int qualifyLimit = t.getFormat() == TournamentFormat.GROUP_STAGE_KNOCKOUT ? t.getQualifyPerGroup() : 4;
        for (List<PointsTable> groupRows : byGroup.values()) {
            groupRows.sort(Comparator.comparingInt(PointsTable::getPoints).reversed()
                    .thenComparing(Comparator.comparingDouble(PointsTable::getNetRunRate).reversed())
                    .thenComparing(Comparator.comparingInt(PointsTable::getWon).reversed()));
            for (int i = 0; i < groupRows.size(); i++) {
                PointsTable pt = groupRows.get(i);
                pt.setPosition(i + 1);
                pt.setQualified(i < qualifyLimit && pt.getPlayed() > 0);
            }
        }

        pointsTableRepository.saveAll(tableMap.values());
    }

    @Transactional
    public void finalizeTournamentIfFinalCompleted(Match completedMatch) {
        if (!"FINAL".equals(completedMatch.getRoundName()) || completedMatch.isSuperOver()) return;
        if (completedMatch.getStatus() != MatchStatus.COMPLETED || completedMatch.getWinnerTeamId() == null) return;

        Tournament t = tournamentRepository.findById(completedMatch.getTournamentId()).orElse(null);
        if (t == null) return;

        Long winnerId = completedMatch.getWinnerTeamId();
        Long runnerUpId = winnerId.equals(completedMatch.getHomeTeamId())
                ? completedMatch.getAwayTeamId()
                : completedMatch.getHomeTeamId();

        t.setWinnerTeamId(winnerId);
        t.setRunnerUpTeamId(runnerUpId);
        t.setStatus(TournamentStatus.COMPLETED);

        awardRepository.deleteByTournamentId(t.getId());
        awardRepository.flush();

        List<TournamentAward> awards = new ArrayList<>();
        awards.add(createAward(t.getId(), AwardType.CHAMPION, winnerId, null, completedMatch.getResultSummary(), "Tournament Champion"));
        awards.add(createAward(t.getId(), AwardType.RUNNER_UP, runnerUpId, null, null, "Tournament Runner-Up"));

        // Calculate tournament player awards from completed matches
        Set<Long> completedMatchIds = matchRepository.findByTournamentIdOrderByMatchNumberAsc(t.getId()).stream()
                .filter(m -> m.getStatus() == MatchStatus.COMPLETED || m.getStatus() == MatchStatus.TIED)
                .map(Match::getId)
                .collect(Collectors.toSet());

        List<PlayerMatchStatistic> allStats = statsRepository.findByTournamentId(t.getId()).stream()
                .filter(s -> completedMatchIds.contains(s.getMatchId()))
                .toList();

        if (!allStats.isEmpty()) {
            Map<Long, Double> fantasyByPlayer = new HashMap<>();
            Map<Long, Integer> runsByPlayer = new HashMap<>();
            Map<Long, Integer> sixesByPlayer = new HashMap<>();
            Map<Long, Integer> wicketsByPlayer = new HashMap<>();
            Map<Long, Integer> runsConcededByPlayer = new HashMap<>();
            Map<Long, Long> teamByPlayer = new HashMap<>();

            for (PlayerMatchStatistic s : allStats) {
                teamByPlayer.put(s.getPlayerId(), s.getTeamId());
                fantasyByPlayer.merge(s.getPlayerId(), s.getFantasyPoints(), Double::sum);
                runsByPlayer.merge(s.getPlayerId(), s.getRunsScored(), Integer::sum);
                sixesByPlayer.merge(s.getPlayerId(), s.getSixes(), Integer::sum);
                wicketsByPlayer.merge(s.getPlayerId(), s.getWicketsTaken(), Integer::sum);
                runsConcededByPlayer.merge(s.getPlayerId(), s.getRunsConceded(), Integer::sum);
            }

            fantasyByPlayer.entrySet().stream()
                    .max(Map.Entry.comparingByValue())
                    .ifPresent(e -> {
                        t.setPlayerOfTournamentId(e.getKey());
                        awards.add(createAward(t.getId(), AwardType.PLAYER_OF_TOURNAMENT,
                                teamByPlayer.get(e.getKey()), e.getKey(),
                                String.format("%.1f pts", e.getValue()), "Player of the Tournament"));
                    });

            runsByPlayer.entrySet().stream()
                    .filter(e -> e.getValue() > 0)
                    .max(Map.Entry.comparingByValue())
                    .ifPresent(e -> awards.add(createAward(t.getId(), AwardType.BEST_BATSMAN,
                            teamByPlayer.get(e.getKey()), e.getKey(),
                            e.getValue() + " runs", "Leading Run Scorer")));

            wicketsByPlayer.entrySet().stream()
                    .filter(e -> e.getValue() > 0)
                    .max(Comparator.<Map.Entry<Long, Integer>>comparingInt(Map.Entry::getValue)
                            .thenComparing(e -> -runsConcededByPlayer.getOrDefault(e.getKey(), 0)))
                    .ifPresent(e -> awards.add(createAward(t.getId(), AwardType.BEST_BOWLER,
                            teamByPlayer.get(e.getKey()), e.getKey(),
                            e.getValue() + " wkts", "Leading Wicket Taker")));

            sixesByPlayer.entrySet().stream()
                    .filter(e -> e.getValue() > 0)
                    .max(Map.Entry.comparingByValue())
                    .ifPresent(e -> awards.add(createAward(t.getId(), AwardType.MOST_SIXES,
                            teamByPlayer.get(e.getKey()), e.getKey(),
                            e.getValue() + " sixes", "Most Sixes")));
        }

        awardRepository.saveAll(awards);
        tournamentRepository.save(t);

        Team winner = teamRepository.findById(winnerId).orElse(null);
        String winnerName = winner != null ? winner.getName() : "Champion";
        notificationService.notify(
                t.getOrganizer().getId(),
                "Tournament Completed",
                winnerName + " won " + t.getName() + "!",
                "TOURNAMENT_COMPLETED",
                "TOURNAMENT",
                t.getId()
        );
        if (winner != null) {
            notificationService.notify(
                    winner.getManager().getId(),
                    "Champions!",
                    "Congratulations! " + winnerName + " won " + t.getName() + "!",
                    "TOURNAMENT_CHAMPION",
                    "TOURNAMENT",
                    t.getId()
            );
        }
        auditLogService.log(null, "TOURNAMENT_COMPLETED", "TOURNAMENT", t.getId(), "WinnerTeamId=" + winnerId);
    }

    private TournamentAward createAward(Long tournamentId, AwardType type, Long teamId, Long playerId, String stat, String notes) {
        TournamentAward a = new TournamentAward();
        a.setTournamentId(tournamentId);
        a.setAwardType(type);
        a.setTeamId(teamId);
        a.setPlayerId(playerId);
        a.setStatValue(stat);
        a.setNotes(notes);
        return a;
    }

    private void ensureRowsForApprovedTeams(Tournament t) {
        List<TournamentTeam> approved = tournamentTeamRepository
                .findByTournamentIdAndRegistrationStatusOrderByRegisteredAtAsc(t.getId(), RegistrationStatus.APPROVED);
        for (TournamentTeam tt : approved) {
            if (pointsTableRepository.findByTournamentIdAndTeamId(t.getId(), tt.getTeamId()).isEmpty()) {
                PointsTable pt = new PointsTable();
                pt.setTournamentId(t.getId());
                pt.setTeamId(tt.getTeamId());
                pt.setGroupName(tt.getGroupName());
                pointsTableRepository.save(pt);
            }
        }
    }

    private PointsTableResponse buildResponse(Tournament t, List<PointsTable> rows) {
        Map<Long, Team> teamsById = teamRepository.findAllById(
                rows.stream().map(PointsTable::getTeamId).toList())
                .stream().collect(Collectors.toMap(Team::getId, Function.identity()));

        Map<String, List<PointsTableRowResponse>> grouped = new TreeMap<>();
        for (PointsTable pt : rows) {
            String g = pt.getGroupName() != null && !pt.getGroupName().isBlank() ? pt.getGroupName() : "Standings";
            Team team = teamsById.get(pt.getTeamId());
            PointsTableRowResponse row = new PointsTableRowResponse(
                    pt.getTeamId(),
                    team == null ? "Unknown" : team.getName(),
                    team == null ? "UNK" : team.getShortName(),
                    team == null ? null : team.getLogoUrl(),
                    g,
                    pt.getPosition(),
                    pt.getPlayed(),
                    pt.getWon(),
                    pt.getLost(),
                    pt.getTied(),
                    pt.getNoResult(),
                    pt.getPoints(),
                    pt.getRunsFor(),
                    formatOvers(pt.getBallsFaced()),
                    pt.getRunsAgainst(),
                    formatOvers(pt.getBallsBowled()),
                    pt.getNetRunRate(),
                    pt.isQualified()
            );
            grouped.computeIfAbsent(g, k -> new ArrayList<>()).add(row);
        }

        List<PointsTableGroupResponse> groups = grouped.entrySet().stream()
                .map(e -> {
                    List<PointsTableRowResponse> sorted = e.getValue().stream()
                            .sorted(Comparator.comparingInt(PointsTableRowResponse::points).reversed()
                                    .thenComparing(Comparator.comparingDouble(PointsTableRowResponse::netRunRate).reversed()))
                            .toList();
                    return new PointsTableGroupResponse(e.getKey(), sorted);
                })
                .toList();
        return new PointsTableResponse(t.getId(), t.getName(), groups);
    }

    private String formatOvers(int balls) {
        return (balls / 6) + "." + (balls % 6);
    }
}

