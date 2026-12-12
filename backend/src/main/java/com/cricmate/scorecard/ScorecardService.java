package com.cricmate.scorecard;

import com.cricmate.common.Enums.ExtraType;
import com.cricmate.common.ResourceNotFoundException;
import com.cricmate.matches.Match;
import com.cricmate.matches.MatchPlayer;
import com.cricmate.matches.MatchPlayerRepository;
import com.cricmate.matches.MatchRepository;
import com.cricmate.scorecard.ScorecardDtos.*;
import com.cricmate.scoring.*;
import com.cricmate.statistics.PlayerMatchStatistic;
import com.cricmate.statistics.PlayerMatchStatisticRepository;
import com.cricmate.teams.Team;
import com.cricmate.teams.TeamRepository;
import com.cricmate.tournaments.Tournament;
import com.cricmate.tournaments.TournamentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class ScorecardService {
    private final MatchRepository matchRepository;
    private final MatchPlayerRepository matchPlayerRepository;
    private final InningsRepository inningsRepository;
    private final DeliveryRepository deliveryRepository;
    private final FallOfWicketRepository fowRepository;
    private final PartnershipRepository partnershipRepository;
    private final PlayerMatchStatisticRepository statsRepository;
    private final TournamentRepository tournamentRepository;
    private final TeamRepository teamRepository;

    public ScorecardService(
            MatchRepository matchRepository,
            MatchPlayerRepository matchPlayerRepository,
            InningsRepository inningsRepository,
            DeliveryRepository deliveryRepository,
            FallOfWicketRepository fowRepository,
            PartnershipRepository partnershipRepository,
            PlayerMatchStatisticRepository statsRepository,
            TournamentRepository tournamentRepository,
            TeamRepository teamRepository) {
        this.matchRepository = matchRepository;
        this.matchPlayerRepository = matchPlayerRepository;
        this.inningsRepository = inningsRepository;
        this.deliveryRepository = deliveryRepository;
        this.fowRepository = fowRepository;
        this.partnershipRepository = partnershipRepository;
        this.statsRepository = statsRepository;
        this.tournamentRepository = tournamentRepository;
        this.teamRepository = teamRepository;
    }

    @Transactional(readOnly = true)
    public MatchScorecardResponse getScorecard(Long matchId) {
        Match m = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found"));
        Tournament t = tournamentRepository.findById(m.getTournamentId())
                .orElseThrow(() -> new ResourceNotFoundException("Tournament not found"));
        Team home = m.getHomeTeamId() == null ? null : teamRepository.findById(m.getHomeTeamId()).orElse(null);
        Team away = m.getAwayTeamId() == null ? null : teamRepository.findById(m.getAwayTeamId()).orElse(null);
        Team winner = m.getWinnerTeamId() == null ? null : teamRepository.findById(m.getWinnerTeamId()).orElse(null);

        List<MatchPlayer> matchPlayers = matchPlayerRepository.findByMatchIdOrderByTeamIdAscBattingOrderAsc(matchId);
        Map<Long, String> playerNames = matchPlayers.stream()
                .collect(Collectors.toMap(MatchPlayer::getPlayerId, MatchPlayer::getPlayerNameSnapshot, (a, b) -> a));

        List<Innings> inningsList = inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId);
        List<InningsScorecard> inningsCards = new ArrayList<>();
        for (Innings inn : inningsList) {
            inningsCards.add(buildInningsScorecard(m, inn, matchPlayers, playerNames));
        }
        InningsScorecard current = inningsCards.stream()
                .filter(ic -> !ic.completed())
                .findFirst()
                .orElse(inningsCards.isEmpty() ? null : inningsCards.get(inningsCards.size() - 1));

        String potmName = m.getPlayerOfMatchId() == null ? null : playerNames.get(m.getPlayerOfMatchId());

        return new MatchScorecardResponse(
                m.getId(),
                t.getId(),
                t.getName(),
                m.getMatchNumber(),
                m.getRoundName(),
                m.getVenue(),
                m.getStatus(),
                m.getOversPerInnings(),
                m.getWicketsPerInnings(),
                home == null ? null : home.getId(),
                home == null ? "TBD" : home.getName(),
                home == null ? "TBD" : home.getShortName(),
                home == null ? null : home.getLogoUrl(),
                away == null ? null : away.getId(),
                away == null ? "TBD" : away.getName(),
                away == null ? "TBD" : away.getShortName(),
                away == null ? null : away.getLogoUrl(),
                m.getTossWinnerTeamId(),
                m.getTossDecision(),
                m.getTargetRuns(),
                m.getWinnerTeamId(),
                winner == null ? null : winner.getName(),
                m.getWinType(),
                m.getWinMargin(),
                m.getResultSummary(),
                m.getPlayerOfMatchId(),
                potmName,
                current,
                inningsCards
        );
    }

    private InningsScorecard buildInningsScorecard(
            Match m,
            Innings inn,
            List<MatchPlayer> matchPlayers,
            Map<Long, String> playerNames) {
        Team batTeam = teamRepository.findById(inn.getBattingTeamId()).orElse(null);
        Team bowlTeam = teamRepository.findById(inn.getBowlingTeamId()).orElse(null);

        List<PlayerMatchStatistic> pmsList = statsRepository.findByMatchIdAndInningsNumber(m.getId(), inn.getInningsNumber());
        Map<Long, PlayerMatchStatistic> pmsByPlayer = pmsList.stream()
                .collect(Collectors.toMap(PlayerMatchStatistic::getPlayerId, p -> p, (a, b) -> a));

        List<BattingRow> battingRows = matchPlayers.stream()
                .filter(mp -> mp.getTeamId().equals(inn.getBattingTeamId()) && mp.isPlayingXi())
                .map(mp -> {
                    PlayerMatchStatistic s = pmsByPlayer.get(mp.getPlayerId());
                    int runs = s == null ? 0 : s.getRunsScored();
                    int balls = s == null ? 0 : s.getBallsFaced();
                    int fours = s == null ? 0 : s.getFours();
                    int sixes = s == null ? 0 : s.getSixes();
                    boolean out = s != null && s.isOut();
                    boolean isStriker = mp.getPlayerId().equals(inn.getCurrentStrikerId());
                    boolean isNonStriker = mp.getPlayerId().equals(inn.getCurrentNonStrikerId());
                    String dismissal = s != null && s.getDismissalSummary() != null
                            ? s.getDismissalSummary()
                            : ((balls > 0 || isStriker || isNonStriker) ? "not out" : "yet to bat");
                    double sr = balls > 0 ? round2((runs * 100.0) / balls) : 0.0;
                    Integer pos = s != null && s.getBattingPosition() != null ? s.getBattingPosition() : mp.getBattingOrder();
                    return new BattingRow(mp.getPlayerId(), mp.getPlayerNameSnapshot(), runs, balls, fours, sixes,
                            sr, out, dismissal, isStriker, isNonStriker, pos);
                })
                .sorted(Comparator.comparingInt(r -> r.battingPosition() == null ? 999 : r.battingPosition()))
                .toList();

        List<BowlingRow> bowlingRows = pmsList.stream()
                .filter(s -> s.getTeamId().equals(inn.getBowlingTeamId())
                        && (s.getOversBowledBalls() > 0 || s.getWidesBowled() > 0 || s.getNoBallsBowled() > 0
                        || s.getPlayerId().equals(inn.getCurrentBowlerId())))
                .map(s -> {
                    int balls = s.getOversBowledBalls();
                    String overs = (balls / 6) + "." + (balls % 6);
                    double econ = balls > 0 ? round2((s.getRunsConceded() * 6.0) / balls) : 0.0;
                    return new BowlingRow(
                            s.getPlayerId(),
                            playerNames.getOrDefault(s.getPlayerId(), "Bowler"),
                            overs,
                            s.getMaidens(),
                            s.getRunsConceded(),
                            s.getWicketsTaken(),
                            econ,
                            s.getWidesBowled(),
                            s.getNoBallsBowled(),
                            s.getPlayerId().equals(inn.getCurrentBowlerId())
                    );
                })
                .toList();

        List<FallOfWicketRow> fow = fowRepository.findByInningsIdOrderByWicketNumberAsc(inn.getId()).stream()
                .map(f -> new FallOfWicketRow(f.getWicketNumber(), f.getScore(), f.getOverText(),
                        f.getDismissedPlayerId(), f.getDismissedPlayerName()))
                .toList();

        List<PartnershipRow> partnerships = partnershipRepository.findByInningsIdOrderByWicketNumberAsc(inn.getId()).stream()
                .map(p -> new PartnershipRow(
                        p.getWicketNumber(),
                        p.getBatter1Id(),
                        playerNames.getOrDefault(p.getBatter1Id(), "Batter 1"),
                        p.getBatter1Runs(),
                        p.getBatter1Balls(),
                        p.getBatter2Id(),
                        playerNames.getOrDefault(p.getBatter2Id(), "Batter 2"),
                        p.getBatter2Runs(),
                        p.getBatter2Balls(),
                        p.getExtras(),
                        p.getTotalRuns(),
                        p.getTotalBalls(),
                        p.isActive()
                ))
                .toList();

        List<Delivery> allDeliveries = deliveryRepository.findByInningsIdAndDeletedFalseOrderBySequenceNumberAsc(inn.getId());
        int startIdx = Math.max(0, allDeliveries.size() - 18);
        List<DeliverySummary> recent = allDeliveries.subList(startIdx, allDeliveries.size()).stream()
                .map(d -> new DeliverySummary(d.getId(), d.getSequenceNumber(), d.getOverNumber(),
                        d.getBallInOver(), formatBallLabel(d), d.getTotalRuns(), d.isWicket(), d.getCommentary()))
                .toList();
        DeliverySummary lastBall = recent.isEmpty() ? null : recent.get(recent.size() - 1);

        double crr = inn.getLegalBalls() > 0 ? round2((inn.getTotalRuns() * 6.0) / inn.getLegalBalls()) : 0.0;
        Double rrr = null;
        if (inn.getTargetRuns() != null && !inn.isCompleted()) {
            int runsNeeded = Math.max(0, inn.getTargetRuns() - inn.getTotalRuns());
            int ballsRemaining = (m.getOversPerInnings() * 6) - inn.getLegalBalls();
            if (ballsRemaining > 0) {
                rrr = round2((runsNeeded * 6.0) / ballsRemaining);
            }
        }

        return new InningsScorecard(
                inn.getId(),
                inn.getInningsNumber(),
                inn.getBattingTeamId(),
                batTeam == null ? "Batting Team" : batTeam.getName(),
                batTeam == null ? "BAT" : batTeam.getShortName(),
                batTeam == null ? null : batTeam.getLogoUrl(),
                inn.getBowlingTeamId(),
                bowlTeam == null ? "Bowling Team" : bowlTeam.getName(),
                inn.getTotalRuns(),
                inn.getTotalWickets(),
                inn.getLegalBalls(),
                inn.getOversCompletedText(),
                crr,
                rrr,
                inn.getTargetRuns(),
                inn.isCompleted(),
                inn.isAllOut(),
                inn.getCurrentStrikerId(),
                inn.getCurrentStrikerId() == null ? null : playerNames.get(inn.getCurrentStrikerId()),
                inn.getCurrentNonStrikerId(),
                inn.getCurrentNonStrikerId() == null ? null : playerNames.get(inn.getCurrentNonStrikerId()),
                inn.getCurrentBowlerId(),
                inn.getCurrentBowlerId() == null ? null : playerNames.get(inn.getCurrentBowlerId()),
                new ExtrasBreakdown(inn.getExtrasTotal(), inn.getWides(), inn.getNoBalls(),
                        inn.getByes(), inn.getLegByes(), inn.getPenaltyRuns()),
                battingRows,
                bowlingRows,
                fow,
                partnerships,
                recent,
                lastBall
        );
    }

    private String formatBallLabel(Delivery d) {
        if (d.isWicket()) {
            return d.getTotalRuns() > 0 ? ("W+" + d.getTotalRuns()) : "W";
        }
        if (d.getExtraType() == ExtraType.WIDE) {
            return d.getExtraRuns() > 1 ? ("Wd+" + (d.getExtraRuns() - 1)) : "Wd";
        }
        if (d.getExtraType() == ExtraType.NO_BALL) {
            int extraOffBatOrRuns = d.getTotalRuns() - 1;
            return extraOffBatOrRuns > 0 ? ("Nb+" + extraOffBatOrRuns) : "Nb";
        }
        if (d.getExtraType() == ExtraType.BYE) {
            return "B" + d.getExtraRuns();
        }
        if (d.getExtraType() == ExtraType.LEG_BYE) {
            return "LB" + d.getExtraRuns();
        }
        if (d.getExtraType() == ExtraType.PENALTY) {
            return "P" + d.getExtraRuns();
        }
        return d.getBatRuns() == 0 ? "•" : String.valueOf(d.getBatRuns());
    }

    private double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}

