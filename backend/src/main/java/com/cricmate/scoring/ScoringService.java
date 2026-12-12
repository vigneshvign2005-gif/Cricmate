package com.cricmate.scoring;

import com.cricmate.common.*;
import com.cricmate.common.Enums.*;
import com.cricmate.fixtures.FixtureService;
import com.cricmate.matches.Match;
import com.cricmate.matches.MatchPlayer;
import com.cricmate.matches.MatchPlayerRepository;
import com.cricmate.matches.MatchRepository;
import com.cricmate.matches.MatchService;
import com.cricmate.scorecard.ScorecardDtos.MatchScorecardResponse;
import com.cricmate.scorecard.FallOfWicket;
import com.cricmate.scorecard.ScorecardService;
import com.cricmate.scoring.ScoringDtos.*;
import com.cricmate.standings.StandingsService;
import com.cricmate.statistics.PlayerMatchStatistic;
import com.cricmate.statistics.PlayerMatchStatisticRepository;
import com.cricmate.teams.Team;
import com.cricmate.teams.TeamRepository;
import com.cricmate.users.User;
import com.cricmate.users.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ScoringService {
    private final MatchRepository matchRepository;
    private final MatchPlayerRepository matchPlayerRepository;
    private final InningsRepository inningsRepository;
    private final DeliveryRepository deliveryRepository;
    private final WicketRepository wicketRepository;
    private final FallOfWicketRepository fowRepository;
    private final PartnershipRepository partnershipRepository;
    private final ScoreCorrectionRepository scoreCorrectionRepository;
    private final PlayerMatchStatisticRepository statsRepository;
    private final TeamRepository teamRepository;
    private final UserRepository userRepository;
    private final MatchService matchService;
    private final FixtureService fixtureService;
    private final StandingsService standingsService;
    private final ScorecardService scorecardService;
    private final SimpMessagingTemplate messagingTemplate;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;

    public ScoringService(
            MatchRepository matchRepository,
            MatchPlayerRepository matchPlayerRepository,
            InningsRepository inningsRepository,
            DeliveryRepository deliveryRepository,
            WicketRepository wicketRepository,
            FallOfWicketRepository fowRepository,
            PartnershipRepository partnershipRepository,
            ScoreCorrectionRepository scoreCorrectionRepository,
            PlayerMatchStatisticRepository statsRepository,
            TeamRepository teamRepository,
            UserRepository userRepository,
            MatchService matchService,
            FixtureService fixtureService,
            StandingsService standingsService,
            ScorecardService scorecardService,
            SimpMessagingTemplate messagingTemplate,
            AuditLogService auditLogService,
            ObjectMapper objectMapper) {
        this.matchRepository = matchRepository;
        this.matchPlayerRepository = matchPlayerRepository;
        this.inningsRepository = inningsRepository;
        this.deliveryRepository = deliveryRepository;
        this.wicketRepository = wicketRepository;
        this.fowRepository = fowRepository;
        this.partnershipRepository = partnershipRepository;
        this.scoreCorrectionRepository = scoreCorrectionRepository;
        this.statsRepository = statsRepository;
        this.teamRepository = teamRepository;
        this.userRepository = userRepository;
        this.matchService = matchService;
        this.fixtureService = fixtureService;
        this.standingsService = standingsService;
        this.scorecardService = scorecardService;
        this.messagingTemplate = messagingTemplate;
        this.auditLogService = auditLogService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public MatchScorecardResponse startInnings(Long actorId, Long matchId, StartInningsRequest req) {
        Match match = matchService.getEntity(matchId);
        matchService.verifyScorerOrOrganizerOrAdmin(actorId, match);

        if (match.getStatus() == MatchStatus.CANCELLED || match.getStatus() == MatchStatus.COMPLETED) {
            throw new BadRequestException("Cannot start innings on a cancelled or completed match");
        }
        if (match.getHomeTeamId() == null || match.getAwayTeamId() == null) {
            throw new BadRequestException("Teams are not assigned for this match");
        }

        List<MatchPlayer> homeXi = matchPlayerRepository
                .findByMatchIdAndTeamIdAndPlayingXiTrueOrderByBattingOrderAscPlayerNameSnapshotAsc(matchId, match.getHomeTeamId());
        List<MatchPlayer> awayXi = matchPlayerRepository
                .findByMatchIdAndTeamIdAndPlayingXiTrueOrderByBattingOrderAscPlayerNameSnapshotAsc(matchId, match.getAwayTeamId());
        if (homeXi.isEmpty() || awayXi.isEmpty()) {
            throw new BadRequestException("Playing XI must be saved for both teams before starting innings");
        }

        List<Innings> existing = inningsRepository.findByMatchIdOrderByInningsNumberAsc(matchId);
        int nextInningsNum;
        Long battingTeamId;
        Long bowlingTeamId;
        Integer targetRuns = null;

        if (existing.isEmpty()) {
            nextInningsNum = 1;
            battingTeamId = resolveFirstInningsBattingTeam(match, req.battingTeamId());
            bowlingTeamId = battingTeamId.equals(match.getHomeTeamId()) ? match.getAwayTeamId() : match.getHomeTeamId();
        } else if (existing.size() == 1) {
            Innings inn1 = existing.get(0);
            if (!inn1.isCompleted()) {
                throw new BadRequestException("First innings must be completed before starting the second innings");
            }
            nextInningsNum = 2;
            battingTeamId = inn1.getBowlingTeamId();
            bowlingTeamId = inn1.getBattingTeamId();
            targetRuns = inn1.getTotalRuns() + 1;
            match.setTargetRuns(targetRuns);
        } else {
            throw new BadRequestException("Both innings have already been started for this match");
        }

        Set<Long> battingXiIds = (battingTeamId.equals(match.getHomeTeamId()) ? homeXi : awayXi)
                .stream().map(MatchPlayer::getPlayerId).collect(Collectors.toSet());
        Set<Long> bowlingXiIds = (bowlingTeamId.equals(match.getHomeTeamId()) ? homeXi : awayXi)
                .stream().map(MatchPlayer::getPlayerId).collect(Collectors.toSet());

        if (req.strikerId().equals(req.nonStrikerId())) {
            throw new BadRequestException("Striker and non-striker must be different players");
        }
        if (!battingXiIds.contains(req.strikerId()) || !battingXiIds.contains(req.nonStrikerId())) {
            throw new BadRequestException("Openers must belong to the batting team's Playing XI");
        }
        if (!bowlingXiIds.contains(req.bowlerId())) {
            throw new BadRequestException("Opening bowler must belong to the bowling team's Playing XI");
        }

        Innings inn = new Innings();
        inn.setMatchId(matchId);
        inn.setInningsNumber(nextInningsNum);
        inn.setBattingTeamId(battingTeamId);
        inn.setBowlingTeamId(bowlingTeamId);
        inn.setTargetRuns(targetRuns);
        inn.setCurrentStrikerId(req.strikerId());
        inn.setCurrentNonStrikerId(req.nonStrikerId());
        inn.setCurrentBowlerId(req.bowlerId());
        inningsRepository.save(inn);

        match.setStatus(MatchStatus.IN_PROGRESS);
        matchRepository.save(match);

        auditLogService.log(actorId, "INNINGS_STARTED", "INNINGS", inn.getId(),
                "Match=" + matchId + ", Innings=" + nextInningsNum);
        return publishLive(matchId);
    }

    @Transactional
    public MatchScorecardResponse setActivePlayers(Long actorId, Long inningsId, SetActivePlayersRequest req) {
        Innings inn = getInningsEntity(inningsId);
        Match match = matchService.getEntity(inn.getMatchId());
        matchService.verifyScorerOrOrganizerOrAdmin(actorId, match);
        if (inn.isCompleted()) {
            throw new BadRequestException("Innings is already completed");
        }

        Set<Long> batXi = playingXiIds(match.getId(), inn.getBattingTeamId());
        Set<Long> bowlXi = playingXiIds(match.getId(), inn.getBowlingTeamId());
        Set<Long> dismissed = wicketRepository.findByInningsIdOrderByWicketNumberAsc(inningsId)
                .stream().map(Wicket::getDismissedPlayerId).collect(Collectors.toSet());

        if (req.strikerId() != null) {
            if (!batXi.contains(req.strikerId()) || dismissed.contains(req.strikerId())) {
                throw new BadRequestException("Invalid striker selection");
            }
            inn.setCurrentStrikerId(req.strikerId());
        }
        if (req.nonStrikerId() != null) {
            if (!batXi.contains(req.nonStrikerId()) || dismissed.contains(req.nonStrikerId())) {
                throw new BadRequestException("Invalid non-striker selection");
            }
            inn.setCurrentNonStrikerId(req.nonStrikerId());
        }
        if (inn.getCurrentStrikerId() != null && inn.getCurrentStrikerId().equals(inn.getCurrentNonStrikerId())) {
            throw new BadRequestException("Striker and non-striker cannot be the same player");
        }
        if (req.bowlerId() != null) {
            if (!bowlXi.contains(req.bowlerId())) {
                throw new BadRequestException("Selected bowler is not in the bowling team's Playing XI");
            }
            validateConsecutiveOverBowler(inn, req.bowlerId(), bowlXi.size());
            inn.setCurrentBowlerId(req.bowlerId());
        }
        inningsRepository.save(inn);
        return publishLive(match.getId());
    }

    @Transactional
    public MatchScorecardResponse recordDelivery(Long actorId, Long inningsId, RecordDeliveryRequest req) {
        Innings inn = getInningsEntity(inningsId);
        Match match = matchService.getEntity(inn.getMatchId());
        matchService.verifyScorerOrOrganizerOrAdmin(actorId, match);

        // Idempotency check for offline queue retries / double-tap protection
        if (req.clientDeliveryId() != null && !req.clientDeliveryId().isBlank()) {
            var dup = deliveryRepository.findByInningsIdAndClientDeliveryId(inningsId, req.clientDeliveryId().trim());
            if (dup.isPresent()) {
                return scorecardService.getScorecard(match.getId());
            }
        }

        if (inn.isCompleted()) {
            throw new BadRequestException("This innings is already completed");
        }

        Long strikerId = req.strikerId() != null ? req.strikerId() : inn.getCurrentStrikerId();
        Long nonStrikerId = req.nonStrikerId() != null ? req.nonStrikerId() : inn.getCurrentNonStrikerId();
        Long bowlerId = req.bowlerId() != null ? req.bowlerId() : inn.getCurrentBowlerId();

        if (strikerId == null || nonStrikerId == null || bowlerId == null) {
            throw new BadRequestException("Striker, non-striker, and bowler must be selected before recording a delivery");
        }
        if (strikerId.equals(nonStrikerId)) {
            throw new BadRequestException("Striker and non-striker cannot be the same player");
        }

        Set<Long> batXi = playingXiIds(match.getId(), inn.getBattingTeamId());
        Set<Long> bowlXi = playingXiIds(match.getId(), inn.getBowlingTeamId());
        if (!batXi.contains(strikerId) || !batXi.contains(nonStrikerId)) {
            throw new BadRequestException("Batters must belong to the batting team's Playing XI");
        }
        if (!bowlXi.contains(bowlerId)) {
            throw new BadRequestException("Bowler must belong to the bowling team's Playing XI");
        }

        Set<Long> alreadyOut = wicketRepository.findByInningsIdOrderByWicketNumberAsc(inningsId)
                .stream().map(Wicket::getDismissedPlayerId).collect(Collectors.toSet());
        if (alreadyOut.contains(strikerId) || alreadyOut.contains(nonStrikerId)) {
            throw new BadRequestException("An already dismissed batter cannot bat again");
        }
        validateConsecutiveOverBowler(inn, bowlerId, bowlXi.size());

        ExtraType extraType = req.extraType() == null ? ExtraType.NONE : req.extraType();
        ExtraType secondaryExtra = req.secondaryExtraType() == null ? ExtraType.NONE : req.secondaryExtraType();

        NormalizedRuns runs = normalizeDeliveryRuns(req.batRuns(), req.extraRuns(), extraType, secondaryExtra);
        boolean isLegal = isLegalDelivery(extraType);

        Long dismissedId = null;
        if (req.wicket()) {
            if (req.dismissalType() == null) {
                throw new BadRequestException("Dismissal type is required when recording a wicket");
            }
            dismissedId = req.dismissedPlayerId() != null ? req.dismissedPlayerId() : strikerId;
            if (!dismissedId.equals(strikerId) && !dismissedId.equals(nonStrikerId)) {
                throw new BadRequestException("Dismissed player must be either the striker or non-striker");
            }
            validateDismissalRules(extraType, req.dismissalType(), dismissedId, strikerId);
            if (req.fielderId() != null && !bowlXi.contains(req.fielderId())) {
                throw new BadRequestException("Fielder must belong to the bowling team");
            }
        }

        List<Delivery> existing = deliveryRepository.findByInningsIdOrderBySequenceNumberAsc(inningsId);
        int nextSeq = existing.isEmpty() ? 1 : existing.get(existing.size() - 1).getSequenceNumber() + 1;

        Delivery d = new Delivery();
        d.setMatchId(match.getId());
        d.setInningsId(inningsId);
        d.setSequenceNumber(nextSeq);
        d.setStrikerId(strikerId);
        d.setNonStrikerId(nonStrikerId);
        d.setBowlerId(bowlerId);
        d.setBatRuns(runs.batRuns());
        d.setExtraRuns(runs.extraRuns());
        d.setTotalRuns(runs.batRuns() + runs.extraRuns());
        d.setExtraType(extraType);
        d.setSecondaryExtraType(secondaryExtra);
        d.setLegalDelivery(isLegal);
        d.setFour(runs.batRuns() == 4);
        d.setSix(runs.batRuns() == 6);
        d.setWicket(req.wicket());
        d.setDismissalType(req.wicket() ? req.dismissalType() : null);
        d.setDismissedPlayerId(dismissedId);
        d.setFielderId(req.wicket() ? req.fielderId() : null);
        d.setBowlerCreditedWicket(req.wicket() && req.dismissalType().isBowlerCredited());
        d.setClientDeliveryId(req.clientDeliveryId() == null || req.clientDeliveryId().isBlank()
                ? null : req.clientDeliveryId().trim());
        d.setScorerId(actorId);
        d.setCommentary(req.commentary());
        d.setOverNumber(1);
        d.setBallInOver(1);
        d.setLegalBallNumber(0);
        deliveryRepository.save(d);

        recalculateInningsAndMatchState(match, inn, req.nextBatterId(), req.nextBowlerId(), true);
        return publishLive(match.getId());
    }

    @Transactional
    public MatchScorecardResponse undoLastDelivery(Long actorId, Long inningsId, UndoDeliveryRequest req) {
        Innings inn = getInningsEntity(inningsId);
        Match match = matchService.getEntity(inn.getMatchId());
        matchService.verifyScorerOrOrganizerOrAdmin(actorId, match);

        List<Delivery> active = deliveryRepository.findByInningsIdAndDeletedFalseOrderBySequenceNumberAsc(inningsId);
        if (active.isEmpty()) {
            throw new BadRequestException("No deliveries available to undo in this innings");
        }
        Delivery last = active.get(active.size() - 1);
        String prevJson = toJson(last);
        last.setDeleted(true);
        deliveryRepository.save(last);

        ScoreCorrection sc = new ScoreCorrection();
        sc.setMatchId(match.getId());
        sc.setInningsId(inningsId);
        sc.setDeliveryId(last.getId());
        sc.setActionType(CorrectionActionType.UNDO_LAST);
        sc.setPreviousPayload(prevJson);
        sc.setNewPayload("{\"deleted\":true}");
        sc.setReason(req != null && req.reason() != null && !req.reason().isBlank()
                ? req.reason().trim() : "Undo last delivery");
        sc.setCorrectedByUserId(actorId);
        scoreCorrectionRepository.save(sc);

        auditLogService.log(actorId, "DELIVERY_UNDONE", "DELIVERY", last.getId(), sc.getReason());
        if (active.size() == 1) {
            inn.setCurrentStrikerId(last.getStrikerId());
            inn.setCurrentNonStrikerId(last.getNonStrikerId());
            inn.setCurrentBowlerId(last.getBowlerId());
        }
        recalculateInningsAndMatchState(match, inn, null, null, false);
        return publishLive(match.getId());
    }

    @Transactional
    public MatchScorecardResponse correctDelivery(Long actorId, Long inningsId, CorrectDeliveryRequest req) {
        Innings inn = getInningsEntity(inningsId);
        Match match = matchService.getEntity(inn.getMatchId());
        matchService.verifyScorerOrOrganizerOrAdmin(actorId, match);

        Delivery d = deliveryRepository.findById(req.deliveryId())
                .orElseThrow(() -> new ResourceNotFoundException("Delivery not found"));
        if (!d.getInningsId().equals(inningsId)) {
            throw new BadRequestException("Delivery does not belong to this innings");
        }
        String prevJson = toJson(d);

        if (req.deleteDelivery()) {
            d.setDeleted(true);
        } else {
            ExtraType extraType = req.extraType() == null ? ExtraType.NONE : req.extraType();
            ExtraType secondaryExtra = req.secondaryExtraType() == null ? ExtraType.NONE : req.secondaryExtraType();
            NormalizedRuns runs = normalizeDeliveryRuns(req.batRuns(), req.extraRuns(), extraType, secondaryExtra);
            d.setBatRuns(runs.batRuns());
            d.setExtraRuns(runs.extraRuns());
            d.setTotalRuns(runs.batRuns() + runs.extraRuns());
            d.setExtraType(extraType);
            d.setSecondaryExtraType(secondaryExtra);
            d.setLegalDelivery(isLegalDelivery(extraType));
            d.setFour(runs.batRuns() == 4);
            d.setSix(runs.batRuns() == 6);
            d.setWicket(req.wicket());
            if (req.wicket()) {
                if (req.dismissalType() == null) {
                    throw new BadRequestException("Dismissal type is required when wicket=true");
                }
                Long dismissed = req.dismissedPlayerId() != null ? req.dismissedPlayerId() : d.getStrikerId();
                validateDismissalRules(extraType, req.dismissalType(), dismissed, d.getStrikerId());
                d.setDismissalType(req.dismissalType());
                d.setDismissedPlayerId(dismissed);
                d.setFielderId(req.fielderId());
                d.setBowlerCreditedWicket(req.dismissalType().isBowlerCredited());
            } else {
                d.setDismissalType(null);
                d.setDismissedPlayerId(null);
                d.setFielderId(null);
                d.setBowlerCreditedWicket(false);
            }
        }
        deliveryRepository.save(d);

        ScoreCorrection sc = new ScoreCorrection();
        sc.setMatchId(match.getId());
        sc.setInningsId(inningsId);
        sc.setDeliveryId(d.getId());
        sc.setActionType(req.deleteDelivery() ? CorrectionActionType.DELETE_DELIVERY : CorrectionActionType.EDIT_DELIVERY);
        sc.setPreviousPayload(prevJson);
        sc.setNewPayload(toJson(d));
        sc.setReason(req.reason().trim());
        sc.setCorrectedByUserId(actorId);
        scoreCorrectionRepository.save(sc);

        auditLogService.log(actorId, "SCORE_CORRECTED", "INNINGS", inningsId,
                "Delivery=" + d.getId() + ", Reason=" + req.reason().trim());
        recalculateInningsAndMatchState(match, inn, null, null, false);
        return publishLive(match.getId());
    }

    @Transactional
    public MatchScorecardResponse startSuperOver(Long actorId, Long matchId) {
        Match parent = matchService.getEntity(matchId);
        matchService.verifyScorerOrOrganizerOrAdmin(actorId, parent);
        if (parent.getStatus() != MatchStatus.TIED) {
            throw new BadRequestException("Super Over can only be started for a TIED match");
        }
        List<Match> existingMatches = matchRepository.findByTournamentIdOrderByMatchNumberAsc(parent.getTournamentId());
        int nextNum = existingMatches.stream().mapToInt(Match::getMatchNumber).max().orElse(0) + 1;

        Match so = new Match();
        so.setTournamentId(parent.getTournamentId());
        so.setMatchNumber(nextNum);
        so.setRoundName(parent.getRoundName() + "_SUPER_OVER");
        so.setRoundOrder(parent.getRoundOrder());
        so.setGroupName(parent.getGroupName());
        so.setHomeTeamId(parent.getHomeTeamId());
        so.setAwayTeamId(parent.getAwayTeamId());
        so.setMatchDate(parent.getMatchDate());
        so.setMatchTime(parent.getMatchTime());
        so.setVenue(parent.getVenue());
        so.setScorerUserId(parent.getScorerUserId());
        so.setOversPerInnings(1);
        so.setWicketsPerInnings(2);
        so.setSuperOver(true);
        so.setParentMatchId(parent.getId());
        so.setStatus(MatchStatus.LINEUP_SET);
        matchRepository.save(so);

        List<MatchPlayer> parentPlayers = matchPlayerRepository.findByMatchIdOrderByTeamIdAscBattingOrderAsc(parent.getId());
        for (MatchPlayer mp : parentPlayers) {
            MatchPlayer copy = new MatchPlayer();
            copy.setMatchId(so.getId());
            copy.setTeamId(mp.getTeamId());
            copy.setPlayerId(mp.getPlayerId());
            copy.setTournamentSquadId(mp.getTournamentSquadId());
            copy.setPlayerNameSnapshot(mp.getPlayerNameSnapshot());
            copy.setPlayerRoleSnapshot(mp.getPlayerRoleSnapshot());
            copy.setBattingStyleSnapshot(mp.getBattingStyleSnapshot());
            copy.setBowlingStyleSnapshot(mp.getBowlingStyleSnapshot());
            copy.setPlayingXi(mp.isPlayingXi());
            copy.setSubstitute(mp.isSubstitute());
            copy.setCaptain(mp.isCaptain());
            copy.setWicketkeeper(mp.isWicketkeeper());
            copy.setBattingOrder(mp.getBattingOrder());
            matchPlayerRepository.save(copy);
        }
        return scorecardService.getScorecard(so.getId());
    }

    @Transactional(readOnly = true)
    public List<ScoreCorrectionResponse> getCorrections(Long matchId) {
        return scoreCorrectionRepository.findByMatchIdOrderByCreatedAtDesc(matchId).stream()
                .map(sc -> {
                    String name = userRepository.findById(sc.getCorrectedByUserId())
                            .map(User::getFullName).orElse("Scorer");
                    return new ScoreCorrectionResponse(
                            sc.getId(), sc.getMatchId(), sc.getInningsId(), sc.getDeliveryId(),
                            sc.getActionType(), sc.getPreviousPayload(), sc.getNewPayload(),
                            sc.getReason(), sc.getCorrectedByUserId(), name, sc.getCreatedAt()
                    );
                })
                .toList();
    }

    private void recalculateInningsAndMatchState(
            Match match,
            Innings inn,
            Long explicitNextBatterId,
            Long explicitNextBowlerId,
            boolean liveDelivery) {
        List<Delivery> deliveries = deliveryRepository.findByInningsIdAndDeletedFalseOrderBySequenceNumberAsc(inn.getId());
        Map<Long, String> playerNames = matchPlayerRepository.findByMatchIdOrderByTeamIdAscBattingOrderAsc(match.getId())
                .stream().collect(Collectors.toMap(MatchPlayer::getPlayerId, MatchPlayer::getPlayerNameSnapshot, (a, b) -> a));

        wicketRepository.deleteByInningsId(inn.getId());
        fowRepository.deleteByInningsId(inn.getId());
        partnershipRepository.deleteByInningsId(inn.getId());
        statsRepository.deleteByMatchIdAndInningsNumber(match.getId(), inn.getInningsNumber());
        wicketRepository.flush();
        fowRepository.flush();
        partnershipRepository.flush();
        statsRepository.flush();

        int totalRuns = 0;
        int totalWickets = 0;
        int legalBalls = 0;
        int extrasTotal = 0;
        int wides = 0;
        int noBalls = 0;
        int byes = 0;
        int legByes = 0;
        int penaltyRuns = 0;

        Map<Long, PlayerMatchStatistic> batStats = new LinkedHashMap<>();
        Map<Long, PlayerMatchStatistic> bowlStats = new LinkedHashMap<>();
        Map<Long, PlayerMatchStatistic> fieldStats = new LinkedHashMap<>();
        int nextBatPos = 1;

        // Track overs for maiden calculation: key = bowlerId + ":" + overNumber
        record OverTracker(Long bowlerId, int legalCount, int bowlerRunsInOver) {}
        Map<String, OverTracker> overTrackers = new LinkedHashMap<>();

        List<Wicket> wicketsToSave = new ArrayList<>();
        List<FallOfWicket> fowToSave = new ArrayList<>();
        List<Partnership> partnershipsToSave = new ArrayList<>();
        Partnership currentPartnership = null;

        Long lastStriker = inn.getCurrentStrikerId();
        Long lastNonStriker = inn.getCurrentNonStrikerId();
        Long lastBowler = inn.getCurrentBowlerId();

        for (Delivery d : deliveries) {
            boolean isLegal = isLegalDelivery(d.getExtraType());
            d.setLegalDelivery(isLegal);
            if (isLegal) {
                legalBalls++;
                d.setLegalBallNumber(legalBalls);
                d.setOverNumber((legalBalls - 1) / 6 + 1);
                d.setBallInOver((legalBalls - 1) % 6 + 1);
            } else {
                d.setLegalBallNumber(legalBalls);
                d.setOverNumber(legalBalls / 6 + 1);
                d.setBallInOver((legalBalls % 6) + 1);
            }

            totalRuns += d.getTotalRuns();
            extrasTotal += d.getExtraRuns();
            switch (d.getExtraType()) {
                case WIDE -> {
                    wides += d.getExtraRuns();
                }
                case NO_BALL -> {
                    if (d.getSecondaryExtraType() == ExtraType.BYE) {
                        noBalls += 1;
                        byes += Math.max(0, d.getExtraRuns() - 1);
                    } else if (d.getSecondaryExtraType() == ExtraType.LEG_BYE) {
                        noBalls += 1;
                        legByes += Math.max(0, d.getExtraRuns() - 1);
                    } else {
                        noBalls += d.getExtraRuns();
                    }
                }
                case BYE -> byes += d.getExtraRuns();
                case LEG_BYE -> legByes += d.getExtraRuns();
                case PENALTY -> penaltyRuns += d.getExtraRuns();
                case NONE -> {}
            }

            // Ensure batting stat rows exist in order of crease appearance
            if (!batStats.containsKey(d.getStrikerId())) {
                batStats.put(d.getStrikerId(), createStat(match, inn.getInningsNumber(), inn.getBattingTeamId(), d.getStrikerId(), nextBatPos++));
            }
            if (!batStats.containsKey(d.getNonStrikerId())) {
                batStats.put(d.getNonStrikerId(), createStat(match, inn.getInningsNumber(), inn.getBattingTeamId(), d.getNonStrikerId(), nextBatPos++));
            }
            PlayerMatchStatistic strikerStat = batStats.get(d.getStrikerId());
            strikerStat.setRunsScored(strikerStat.getRunsScored() + d.getBatRuns());
            if (d.getExtraType() != ExtraType.WIDE && d.getExtraType() != ExtraType.PENALTY) {
                strikerStat.setBallsFaced(strikerStat.getBallsFaced() + 1);
            }
            if (d.isFour()) strikerStat.setFours(strikerStat.getFours() + 1);
            if (d.isSix()) strikerStat.setSixes(strikerStat.getSixes() + 1);

            // Bowler stats
            PlayerMatchStatistic bowlerStat = bowlStats.computeIfAbsent(d.getBowlerId(),
                    bid -> createStat(match, inn.getInningsNumber(), inn.getBowlingTeamId(), bid, null));
            if (isLegal) {
                bowlerStat.setOversBowledBalls(bowlerStat.getOversBowledBalls() + 1);
            }
            int bowlerRuns = bowlerRunsConceded(d);
            bowlerStat.setRunsConceded(bowlerStat.getRunsConceded() + bowlerRuns);
            if (d.getExtraType() == ExtraType.WIDE) {
                bowlerStat.setWidesBowled(bowlerStat.getWidesBowled() + 1);
            } else if (d.getExtraType() == ExtraType.NO_BALL) {
                bowlerStat.setNoBallsBowled(bowlerStat.getNoBallsBowled() + 1);
            }

            String overKey = d.getBowlerId() + ":" + d.getOverNumber();
            OverTracker prevOver = overTrackers.getOrDefault(overKey, new OverTracker(d.getBowlerId(), 0, 0));
            overTrackers.put(overKey, new OverTracker(
                    d.getBowlerId(),
                    prevOver.legalCount() + (isLegal ? 1 : 0),
                    prevOver.bowlerRunsInOver() + bowlerRuns
            ));

            // Partnerships
            if (currentPartnership == null || !currentPartnership.isActive()) {
                currentPartnership = new Partnership();
                currentPartnership.setMatchId(match.getId());
                currentPartnership.setInningsId(inn.getId());
                currentPartnership.setWicketNumber(totalWickets + 1);
                currentPartnership.setBatter1Id(d.getStrikerId());
                currentPartnership.setBatter2Id(d.getNonStrikerId());
                currentPartnership.setActive(true);
                partnershipsToSave.add(currentPartnership);
            }
            if (d.getStrikerId().equals(currentPartnership.getBatter1Id())) {
                currentPartnership.setBatter1Runs(currentPartnership.getBatter1Runs() + d.getBatRuns());
                if (d.getExtraType() != ExtraType.WIDE && d.getExtraType() != ExtraType.PENALTY) {
                    currentPartnership.setBatter1Balls(currentPartnership.getBatter1Balls() + 1);
                }
            } else if (d.getStrikerId().equals(currentPartnership.getBatter2Id())) {
                currentPartnership.setBatter2Runs(currentPartnership.getBatter2Runs() + d.getBatRuns());
                if (d.getExtraType() != ExtraType.WIDE && d.getExtraType() != ExtraType.PENALTY) {
                    currentPartnership.setBatter2Balls(currentPartnership.getBatter2Balls() + 1);
                }
            }
            currentPartnership.setExtras(currentPartnership.getExtras() + d.getExtraRuns());
            currentPartnership.setTotalRuns(currentPartnership.getTotalRuns() + d.getTotalRuns());
            if (isLegal) {
                currentPartnership.setTotalBalls(currentPartnership.getTotalBalls() + 1);
            }

            // Wickets & FOW
            String overText = formatOvers(legalBalls);
            if (d.isWicket()) {
                totalWickets++;
                Long dismissedId = d.getDismissedPlayerId() != null ? d.getDismissedPlayerId() : d.getStrikerId();
                boolean bowlerCredited = d.getDismissalType() != null && d.getDismissalType().isBowlerCredited();
                d.setBowlerCreditedWicket(bowlerCredited);
                if (bowlerCredited) {
                    bowlerStat.setWicketsTaken(bowlerStat.getWicketsTaken() + 1);
                }
                if (d.getFielderId() != null) {
                    PlayerMatchStatistic fs = fieldStats.computeIfAbsent(d.getFielderId(),
                            fid -> createStat(match, inn.getInningsNumber(), inn.getBowlingTeamId(), fid, null));
                    if (d.getDismissalType() == DismissalType.CAUGHT) fs.setCatches(fs.getCatches() + 1);
                    else if (d.getDismissalType() == DismissalType.STUMPED) fs.setStumpings(fs.getStumpings() + 1);
                    else if (d.getDismissalType() == DismissalType.RUN_OUT) fs.setRunOuts(fs.getRunOuts() + 1);
                }

                PlayerMatchStatistic outBatterStat = batStats.get(dismissedId);
                if (outBatterStat != null) {
                    outBatterStat.setOut(true);
                    outBatterStat.setDismissalSummary(formatDismissal(d, playerNames));
                }

                Wicket w = new Wicket();
                w.setMatchId(match.getId());
                w.setInningsId(inn.getId());
                w.setDeliveryId(d.getId());
                w.setWicketNumber(totalWickets);
                w.setDismissedPlayerId(dismissedId);
                w.setBowlerId(d.getBowlerId());
                w.setFielderId(d.getFielderId());
                w.setDismissalType(d.getDismissalType());
                w.setBowlerCredited(bowlerCredited);
                w.setTeamScoreAtWicket(totalRuns);
                w.setOverAtWicket(overText);
                wicketsToSave.add(w);

                FallOfWicket fow = new FallOfWicket();
                fow.setMatchId(match.getId());
                fow.setInningsId(inn.getId());
                fow.setWicketNumber(totalWickets);
                fow.setScore(totalRuns);
                fow.setOverText(overText);
                fow.setDismissedPlayerId(dismissedId);
                fow.setDismissedPlayerName(playerNames.getOrDefault(dismissedId, "Batter"));
                fow.setDeliveryId(d.getId());
                fowToSave.add(fow);

                currentPartnership.setActive(false);
            }

            // Compute next crease state after this delivery
            Long curS = d.getStrikerId();
            Long curNS = d.getNonStrikerId();
            int crossedRuns = runsForStrikeRotation(d);
            if (crossedRuns % 2 == 1) {
                Long tmp = curS;
                curS = curNS;
                curNS = tmp;
            }
            if (d.isWicket()) {
                Long outId = d.getDismissedPlayerId() != null ? d.getDismissedPlayerId() : d.getStrikerId();
                if (outId.equals(curS)) curS = null;
                else if (outId.equals(curNS)) curNS = null;
            }
            if (isLegal && legalBalls % 6 == 0) {
                Long tmp = curS;
                curS = curNS;
                curNS = tmp;
                lastBowler = null;
            } else {
                lastBowler = d.getBowlerId();
            }
            lastStriker = curS;
            lastNonStriker = curNS;
        }

        // Apply maiden overs to bowler stats
        for (OverTracker ot : overTrackers.values()) {
            if (ot.legalCount() == 6 && ot.bowlerRunsInOver() == 0) {
                PlayerMatchStatistic bs = bowlStats.get(ot.bowlerId());
                if (bs != null) bs.setMaidens(bs.getMaidens() + 1);
            }
        }

        // Merge batting, bowling, and fielding stats per player for this innings
        Map<Long, PlayerMatchStatistic> mergedStats = new LinkedHashMap<>();
        for (var e : batStats.entrySet()) {
            mergedStats.put(e.getKey(), e.getValue());
        }
        for (var e : bowlStats.entrySet()) {
            PlayerMatchStatistic existing = mergedStats.get(e.getKey());
            if (existing == null) {
                mergedStats.put(e.getKey(), e.getValue());
            } else {
                existing.setOversBowledBalls(e.getValue().getOversBowledBalls());
                existing.setMaidens(e.getValue().getMaidens());
                existing.setRunsConceded(e.getValue().getRunsConceded());
                existing.setWicketsTaken(e.getValue().getWicketsTaken());
                existing.setWidesBowled(e.getValue().getWidesBowled());
                existing.setNoBallsBowled(e.getValue().getNoBallsBowled());
            }
        }
        for (var e : fieldStats.entrySet()) {
            PlayerMatchStatistic existing = mergedStats.get(e.getKey());
            if (existing == null) {
                mergedStats.put(e.getKey(), e.getValue());
            } else {
                existing.setCatches(e.getValue().getCatches());
                existing.setStumpings(e.getValue().getStumpings());
                existing.setRunOuts(e.getValue().getRunOuts());
            }
        }
        for (PlayerMatchStatistic s : mergedStats.values()) {
            double fp = s.getRunsScored()
                    + (s.getFours() * 1.0)
                    + (s.getSixes() * 2.0)
                    + (s.getRunsScored() >= 50 ? 8.0 : 0.0)
                    + (s.getRunsScored() >= 100 ? 16.0 : 0.0)
                    + (s.getWicketsTaken() * 25.0)
                    + (s.getMaidens() * 12.0)
                    + (s.getCatches() * 8.0)
                    + (s.getStumpings() * 12.0)
                    + (s.getRunOuts() * 10.0);
            s.setFantasyPoints(fp);
        }

        deliveryRepository.saveAll(deliveries);
        wicketRepository.saveAll(wicketsToSave);
        fowRepository.saveAll(fowToSave);
        partnershipRepository.saveAll(partnershipsToSave);
        statsRepository.saveAll(mergedStats.values());

        if (liveDelivery) {
            if (lastStriker == null && explicitNextBatterId != null) lastStriker = explicitNextBatterId;
            if (lastNonStriker == null && explicitNextBatterId != null) lastNonStriker = explicitNextBatterId;
            if (lastBowler == null && explicitNextBowlerId != null) lastBowler = explicitNextBowlerId;
        }

        int maxBalls = match.getOversPerInnings() * 6;
        int maxWickets = match.getWicketsPerInnings();
        boolean allOut = totalWickets >= maxWickets;
        boolean oversFinished = legalBalls >= maxBalls;
        boolean targetChased = inn.getInningsNumber() == 2 && inn.getTargetRuns() != null && totalRuns >= inn.getTargetRuns();
        boolean innCompleted = allOut || oversFinished || targetChased;

        inn.setTotalRuns(totalRuns);
        inn.setTotalWickets(totalWickets);
        inn.setLegalBalls(legalBalls);
        inn.setOversCompletedText(formatOvers(legalBalls));
        inn.setExtrasTotal(extrasTotal);
        inn.setWides(wides);
        inn.setNoBalls(noBalls);
        inn.setByes(byes);
        inn.setLegByes(legByes);
        inn.setPenaltyRuns(penaltyRuns);
        inn.setAllOut(allOut);
        inn.setCompleted(innCompleted);
        inn.setCompletedAt(innCompleted ? Instant.now() : null);
        inn.setCurrentStrikerId(innCompleted ? null : lastStriker);
        inn.setCurrentNonStrikerId(innCompleted ? null : lastNonStriker);
        inn.setCurrentBowlerId(innCompleted ? null : lastBowler);
        inningsRepository.save(inn);

        syncMatchStatusAndStandings(match, inn);
    }

    private void syncMatchStatusAndStandings(Match match, Innings updatedInn) {
        List<Innings> allInnings = inningsRepository.findByMatchIdOrderByInningsNumberAsc(match.getId());
        if (updatedInn.getInningsNumber() == 1) {
            if (updatedInn.isCompleted()) {
                match.setTargetRuns(updatedInn.getTotalRuns() + 1);
                if (allInnings.size() == 1) {
                    match.setStatus(MatchStatus.INNINGS_BREAK);
                }
            } else {
                match.setTargetRuns(null);
                match.setStatus(MatchStatus.IN_PROGRESS);
            }
            matchRepository.save(match);
            return;
        }

        // Innings 2
        Innings inn1 = allInnings.get(0);
        Innings inn2 = updatedInn;
        if (!inn2.isCompleted()) {
            match.setStatus(MatchStatus.IN_PROGRESS);
            match.setWinnerTeamId(null);
            match.setWinMargin(null);
            match.setWinType(null);
            match.setResultSummary(null);
            match.setPlayerOfMatchId(null);
            matchRepository.save(match);
            standingsService.recalculatePointsTable(match.getTournamentId());
            return;
        }

        Team bat1Team = teamRepository.findById(inn1.getBattingTeamId()).orElse(null);
        Team bat2Team = teamRepository.findById(inn2.getBattingTeamId()).orElse(null);
        String team1Name = bat1Team != null ? bat1Team.getName() : "Team 1";
        String team2Name = bat2Team != null ? bat2Team.getName() : "Team 2";

        if (inn2.getTotalRuns() >= (inn2.getTargetRuns() != null ? inn2.getTargetRuns() : inn1.getTotalRuns() + 1)) {
            int wicketsRemaining = Math.max(1, match.getWicketsPerInnings() - inn2.getTotalWickets());
            match.setWinnerTeamId(inn2.getBattingTeamId());
            match.setWinType(WinType.WICKETS);
            match.setWinMargin(wicketsRemaining);
            match.setResultSummary(team2Name + " won by " + wicketsRemaining + (wicketsRemaining == 1 ? " wicket" : " wickets"));
            match.setStatus(MatchStatus.COMPLETED);
        } else if (inn2.getTotalRuns() == inn1.getTotalRuns()) {
            match.setWinnerTeamId(null);
            match.setWinType(WinType.TIE);
            match.setWinMargin(0);
            match.setResultSummary("Match tied (" + inn1.getTotalRuns() + " - " + inn2.getTotalRuns() + ")");
            match.setStatus(MatchStatus.TIED);
        } else {
            int runMargin = inn1.getTotalRuns() - inn2.getTotalRuns();
            match.setWinnerTeamId(inn1.getBattingTeamId());
            match.setWinType(WinType.RUNS);
            match.setWinMargin(runMargin);
            match.setResultSummary(team1Name + " won by " + runMargin + (runMargin == 1 ? " run" : " runs"));
            match.setStatus(MatchStatus.COMPLETED);
        }

        // Player of the match from match fantasy points
        Map<Long, Double> matchPoints = new HashMap<>();
        for (PlayerMatchStatistic s : statsRepository.findByMatchId(match.getId())) {
            matchPoints.merge(s.getPlayerId(), s.getFantasyPoints(), Double::sum);
        }
        matchPoints.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .ifPresent(e -> match.setPlayerOfMatchId(e.getKey()));

        matchRepository.save(match);

        // If this is a Super Over resolving a parent match
        if (match.isSuperOver() && match.getParentMatchId() != null && match.getStatus() == MatchStatus.COMPLETED) {
            Match parent = matchRepository.findById(match.getParentMatchId()).orElse(null);
            if (parent != null) {
                parent.setWinnerTeamId(match.getWinnerTeamId());
                parent.setWinType(WinType.SUPER_OVER);
                parent.setStatus(MatchStatus.COMPLETED);
                String wName = teamRepository.findById(match.getWinnerTeamId()).map(Team::getName).orElse("Winner");
                parent.setResultSummary(wName + " won via Super Over");
                matchRepository.save(parent);
                standingsService.recalculatePointsTable(parent.getTournamentId());
                fixtureService.advanceWinnerToNextRound(parent);
                standingsService.finalizeTournamentIfFinalCompleted(parent);
            }
            return;
        }

        standingsService.recalculatePointsTable(match.getTournamentId());
        fixtureService.advanceWinnerToNextRound(match);
        standingsService.finalizeTournamentIfFinalCompleted(match);
    }

    private MatchScorecardResponse publishLive(Long matchId) {
        MatchScorecardResponse scorecard = scorecardService.getScorecard(matchId);
        messagingTemplate.convertAndSend("/topic/matches/" + matchId + "/live", scorecard);
        return scorecard;
    }

    private Long resolveFirstInningsBattingTeam(Match match, Long requestedBattingTeamId) {
        if (match.getTossWinnerTeamId() != null && match.getTossDecision() != null) {
            Long tossWinner = match.getTossWinnerTeamId();
            Long otherTeam = tossWinner.equals(match.getHomeTeamId()) ? match.getAwayTeamId() : match.getHomeTeamId();
            Long expectedBatting = match.getTossDecision() == TossDecision.BAT ? tossWinner : otherTeam;
            if (requestedBattingTeamId != null && !requestedBattingTeamId.equals(expectedBatting)) {
                throw new BadRequestException("Batting team does not match the recorded toss decision");
            }
            return expectedBatting;
        }
        if (requestedBattingTeamId != null) {
            if (!requestedBattingTeamId.equals(match.getHomeTeamId()) && !requestedBattingTeamId.equals(match.getAwayTeamId())) {
                throw new BadRequestException("Invalid batting team for this match");
            }
            return requestedBattingTeamId;
        }
        return match.getHomeTeamId();
    }

    private Set<Long> playingXiIds(Long matchId, Long teamId) {
        return matchPlayerRepository
                .findByMatchIdAndTeamIdAndPlayingXiTrueOrderByBattingOrderAscPlayerNameSnapshotAsc(matchId, teamId)
                .stream().map(MatchPlayer::getPlayerId).collect(Collectors.toSet());
    }

    private void validateConsecutiveOverBowler(Innings inn, Long bowlerId, int bowlingTeamSize) {
        if (bowlingTeamSize <= 1) return;
        List<Delivery> deliveries = deliveryRepository.findByInningsIdAndDeletedFalseOrderBySequenceNumberAsc(inn.getId());
        if (deliveries.isEmpty()) return;
        Delivery last = deliveries.get(deliveries.size() - 1);
        if (last.isLegalDelivery() && last.getLegalBallNumber() % 6 == 0 && last.getBowlerId().equals(bowlerId)) {
            throw new BadRequestException("A bowler cannot bowl two consecutive overs");
        }
    }

    private record NormalizedRuns(int batRuns, int extraRuns) {}

    private NormalizedRuns normalizeDeliveryRuns(int batRuns, int extraRuns, ExtraType extraType, ExtraType secondary) {
        return switch (extraType) {
            case NONE -> {
                if (extraRuns != 0) throw new BadRequestException("Extra runs must be 0 when extraType is NONE");
                yield new NormalizedRuns(batRuns, 0);
            }
            case WIDE -> {
                if (batRuns != 0) throw new BadRequestException("Bat runs cannot be scored off a Wide delivery");
                yield new NormalizedRuns(0, Math.max(1, extraRuns));
            }
            case NO_BALL -> {
                int minExtras = Math.max(1, extraRuns);
                if ((secondary == ExtraType.BYE || secondary == ExtraType.LEG_BYE) && batRuns != 0) {
                    throw new BadRequestException("Bat runs must be 0 when secondary extra is BYE or LEG_BYE");
                }
                yield new NormalizedRuns(batRuns, minExtras);
            }
            case BYE, LEG_BYE, PENALTY -> {
                if (batRuns != 0) throw new BadRequestException("Bat runs must be 0 for " + extraType);
                yield new NormalizedRuns(0, Math.max(1, extraRuns));
            }
        };
    }

    private boolean isLegalDelivery(ExtraType extraType) {
        return extraType == ExtraType.NONE || extraType == ExtraType.BYE || extraType == ExtraType.LEG_BYE;
    }

    private void validateDismissalRules(ExtraType extraType, DismissalType dismissalType, Long dismissedId, Long strikerId) {
        if (extraType == ExtraType.WIDE) {
            if (dismissalType == DismissalType.BOWLED || dismissalType == DismissalType.CAUGHT || dismissalType == DismissalType.LBW) {
                throw new BadRequestException(dismissalType + " cannot occur off a Wide delivery");
            }
        }
        if (extraType == ExtraType.NO_BALL) {
            if (dismissalType != DismissalType.RUN_OUT && dismissalType != DismissalType.OBSTRUCTING_FIELD
                    && dismissalType != DismissalType.HANDLED_BALL) {
                throw new BadRequestException(dismissalType + " cannot occur off a No Ball");
            }
        }
        if ((dismissalType == DismissalType.BOWLED || dismissalType == DismissalType.CAUGHT
                || dismissalType == DismissalType.LBW || dismissalType == DismissalType.STUMPED
                || dismissalType == DismissalType.HIT_WICKET) && !dismissedId.equals(strikerId)) {
            throw new BadRequestException(dismissalType + " can only dismiss the striker");
        }
    }

    private int bowlerRunsConceded(Delivery d) {
        return switch (d.getExtraType()) {
            case NONE -> d.getBatRuns();
            case WIDE -> d.getExtraRuns();
            case NO_BALL -> d.getBatRuns() + ((d.getSecondaryExtraType() == ExtraType.BYE || d.getSecondaryExtraType() == ExtraType.LEG_BYE)
                    ? 1 : d.getExtraRuns());
            case BYE, LEG_BYE, PENALTY -> 0;
        };
    }

    private int runsForStrikeRotation(Delivery d) {
        return switch (d.getExtraType()) {
            case NONE -> d.getBatRuns();
            case BYE, LEG_BYE -> d.getExtraRuns();
            case WIDE -> Math.max(0, d.getExtraRuns() - 1);
            case NO_BALL -> d.getBatRuns() + ((d.getSecondaryExtraType() == ExtraType.BYE || d.getSecondaryExtraType() == ExtraType.LEG_BYE)
                    ? Math.max(0, d.getExtraRuns() - 1) : 0);
            case PENALTY -> 0;
        };
    }

    private PlayerMatchStatistic createStat(Match match, int inningsNum, Long teamId, Long playerId, Integer batPos) {
        PlayerMatchStatistic s = new PlayerMatchStatistic();
        s.setMatchId(match.getId());
        s.setTournamentId(match.getTournamentId());
        s.setTeamId(teamId);
        s.setPlayerId(playerId);
        s.setInningsNumber(inningsNum);
        s.setBattingPosition(batPos);
        return s;
    }

    private String formatDismissal(Delivery d, Map<Long, String> names) {
        String bowler = names.getOrDefault(d.getBowlerId(), "Bowler");
        String fielder = d.getFielderId() != null ? names.getOrDefault(d.getFielderId(), "Fielder") : "Sub";
        return switch (d.getDismissalType()) {
            case BOWLED -> "b " + bowler;
            case CAUGHT -> "c " + fielder + " b " + bowler;
            case LBW -> "lbw b " + bowler;
            case STUMPED -> "st " + fielder + " b " + bowler;
            case RUN_OUT -> "run out (" + fielder + ")";
            case HIT_WICKET -> "hit wicket b " + bowler;
            case RETIRED_OUT -> "retired out";
            case OBSTRUCTING_FIELD -> "obstructing the field";
            case TIMED_OUT -> "timed out";
            case HANDLED_BALL -> "handled the ball";
        };
    }

    private String formatOvers(int legalBalls) {
        return (legalBalls / 6) + "." + (legalBalls % 6);
    }

    private Innings getInningsEntity(Long inningsId) {
        return inningsRepository.findById(inningsId)
                .orElseThrow(() -> new ResourceNotFoundException("Innings not found"));
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return String.valueOf(obj);
        }
    }
}
