package com.cricmate.fixtures;

import com.cricmate.common.*;
import com.cricmate.common.Enums.*;
import com.cricmate.fixtures.FixtureDtos.*;
import com.cricmate.matches.Match;
import com.cricmate.matches.MatchDtos.MatchResponse;
import com.cricmate.matches.MatchRepository;
import com.cricmate.matches.MatchService;
import com.cricmate.notifications.NotificationService;
import com.cricmate.registrations.TournamentTeam;
import com.cricmate.registrations.TournamentTeamRepository;
import com.cricmate.standings.PointsTable;
import com.cricmate.standings.PointsTableRepository;
import com.cricmate.teams.Team;
import com.cricmate.teams.TeamRepository;
import com.cricmate.tournaments.Tournament;
import com.cricmate.tournaments.TournamentRepository;
import com.cricmate.tournaments.TournamentService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;

@Service
public class FixtureService {
    private final MatchRepository matchRepository;
    private final MatchService matchService;
    private final TournamentService tournamentService;
    private final TournamentRepository tournamentRepository;
    private final TournamentTeamRepository tournamentTeamRepository;
    private final PointsTableRepository pointsTableRepository;
    private final TeamRepository teamRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    public FixtureService(
            MatchRepository matchRepository,
            MatchService matchService,
            TournamentService tournamentService,
            TournamentRepository tournamentRepository,
            TournamentTeamRepository tournamentTeamRepository,
            PointsTableRepository pointsTableRepository,
            TeamRepository teamRepository,
            NotificationService notificationService,
            AuditLogService auditLogService) {
        this.matchRepository = matchRepository;
        this.matchService = matchService;
        this.tournamentService = tournamentService;
        this.tournamentRepository = tournamentRepository;
        this.tournamentTeamRepository = tournamentTeamRepository;
        this.pointsTableRepository = pointsTableRepository;
        this.teamRepository = teamRepository;
        this.notificationService = notificationService;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public List<MatchResponse> generateFixtures(Long actorId, Long tournamentId, GenerateFixturesRequest req) {
        Tournament t = tournamentService.getEntity(tournamentId);
        tournamentService.verifyOrganizerOrAdmin(actorId, t);

        if (matchRepository.existsByTournamentId(tournamentId)) {
            throw new ConflictException("Fixtures have already been generated for this tournament");
        }
        List<TournamentTeam> approved = tournamentTeamRepository
                .findByTournamentIdAndRegistrationStatusOrderByRegisteredAtAsc(tournamentId, RegistrationStatus.APPROVED);
        if (approved.size() < 2) {
            throw new BadRequestException("At least 2 APPROVED teams are required to generate fixtures");
        }

        LocalDate baseDate = (req != null && req.startDate() != null) ? req.startDate() : t.getStartDate();
        LocalTime baseTime = (req != null && req.defaultMatchTime() != null) ? req.defaultMatchTime() : LocalTime.of(14, 0);
        int matchesPerDay = (req != null && req.matchesPerDay() != null && req.matchesPerDay() > 0)
                ? req.matchesPerDay() : 2;

        List<Match> created;
        switch (t.getFormat()) {
            case SINGLE_ROUND_ROBIN -> {
                initPointsTable(t, approved);
                created = generateRoundRobinMatches(t, approved.stream().map(TournamentTeam::getTeamId).toList(),
                        "LEAGUE", null, false, 1, baseDate, baseTime, matchesPerDay);
            }
            case DOUBLE_ROUND_ROBIN -> {
                initPointsTable(t, approved);
                created = generateRoundRobinMatches(t, approved.stream().map(TournamentTeam::getTeamId).toList(),
                        "LEAGUE", null, true, 1, baseDate, baseTime, matchesPerDay);
            }
            case SINGLE_ELIMINATION -> created = generateKnockoutBracket(t, approved, baseDate, baseTime, matchesPerDay);
            case DOUBLE_ELIMINATION -> created = generateDoubleEliminationBracket(t, approved, baseDate, baseTime, matchesPerDay);
            case GROUP_STAGE_KNOCKOUT -> created = generateGroupStageAndKnockout(t, approved, baseDate, baseTime, matchesPerDay);
            default -> throw new BadRequestException("Unsupported tournament format");
        }

        t.setStatus(TournamentStatus.ONGOING);
        tournamentRepository.save(t);
        auditLogService.log(actorId, "FIXTURES_GENERATED", "TOURNAMENT", tournamentId,
                "Format=" + t.getFormat() + ", Matches=" + created.size());
        return created.stream().map(matchService::toResponse).toList();
    }

    @Transactional
    public MatchResponse createManualFixture(Long actorId, Long tournamentId, CreateManualFixtureRequest req) {
        Tournament t = tournamentService.getEntity(tournamentId);
        tournamentService.verifyOrganizerOrAdmin(actorId, t);

        if (req.homeTeamId().equals(req.awayTeamId())) {
            throw new BadRequestException("Home team and away team must be different");
        }
        TournamentTeam homeReg = tournamentTeamRepository.findByTournamentIdAndTeamId(tournamentId, req.homeTeamId())
                .orElseThrow(() -> new BadRequestException("Home team is not registered in this tournament"));
        TournamentTeam awayReg = tournamentTeamRepository.findByTournamentIdAndTeamId(tournamentId, req.awayTeamId())
                .orElseThrow(() -> new BadRequestException("Away team is not registered in this tournament"));
        if (homeReg.getRegistrationStatus() != RegistrationStatus.APPROVED
                || awayReg.getRegistrationStatus() != RegistrationStatus.APPROVED) {
            throw new BadRequestException("Both teams must be APPROVED for this tournament");
        }

        List<Match> existing = matchRepository.findByTournamentIdOrderByMatchNumberAsc(tournamentId);
        boolean duplicatePair = existing.stream().anyMatch(m ->
                m.getStatus() != MatchStatus.CANCELLED
                        && Objects.equals(m.getRoundName(), req.roundName().trim())
                        && ((Objects.equals(m.getHomeTeamId(), req.homeTeamId()) && Objects.equals(m.getAwayTeamId(), req.awayTeamId()))
                        || (Objects.equals(m.getHomeTeamId(), req.awayTeamId()) && Objects.equals(m.getAwayTeamId(), req.homeTeamId()))));
        if (duplicatePair) {
            throw new ConflictException("Duplicate fixture for these teams in round " + req.roundName());
        }

        checkTeamOverlap(req.matchDate(), req.matchTime(), List.of(req.homeTeamId(), req.awayTeamId()), null);

        int nextNumber = existing.stream().mapToInt(Match::getMatchNumber).max().orElse(0) + 1;
        Match m = new Match();
        m.setTournamentId(tournamentId);
        m.setMatchNumber(nextNumber);
        m.setRoundName(req.roundName().trim());
        m.setRoundOrder(1);
        m.setGroupName(req.groupName());
        m.setHomeTeamId(req.homeTeamId());
        m.setAwayTeamId(req.awayTeamId());
        m.setMatchDate(req.matchDate());
        m.setMatchTime(req.matchTime());
        m.setVenue(req.venue() != null && !req.venue().isBlank() ? req.venue().trim() : t.getVenue());
        m.setOversPerInnings(t.getOversPerInnings());
        m.setWicketsPerInnings(t.getWicketsPerInnings());
        m.setStatus(MatchStatus.SCHEDULED);
        matchRepository.save(m);

        auditLogService.log(actorId, "MANUAL_FIXTURE_CREATED", "MATCH", m.getId(), "Tournament=" + tournamentId);
        return matchService.toResponse(m);
    }

    @Transactional(readOnly = true)
    public List<MatchResponse> listTournamentFixtures(Long tournamentId) {
        tournamentService.getEntity(tournamentId);
        return matchRepository.findByTournamentIdOrderByMatchNumberAsc(tournamentId)
                .stream().map(matchService::toResponse).toList();
    }

    @Transactional
    public MatchResponse rescheduleMatch(Long actorId, Long matchId, RescheduleMatchRequest req) {
        Match m = matchService.getEntity(matchId);
        Tournament t = tournamentService.getEntity(m.getTournamentId());
        tournamentService.verifyOrganizerOrAdmin(actorId, t);

        if (m.getStatus() == MatchStatus.COMPLETED || m.getStatus() == MatchStatus.IN_PROGRESS) {
            throw new BadRequestException("Cannot reschedule a match that is in progress or completed");
        }
        List<Long> teamIds = new ArrayList<>();
        if (m.getHomeTeamId() != null) teamIds.add(m.getHomeTeamId());
        if (m.getAwayTeamId() != null) teamIds.add(m.getAwayTeamId());
        if (!teamIds.isEmpty()) {
            checkTeamOverlap(req.matchDate(), req.matchTime(), teamIds, m.getId());
        }

        m.setMatchDate(req.matchDate());
        m.setMatchTime(req.matchTime());
        if (req.venue() != null && !req.venue().isBlank()) {
            m.setVenue(req.venue().trim());
        }
        matchRepository.save(m);

        notifyTeams(m, "Match Rescheduled",
                "Match #" + m.getMatchNumber() + " moved to " + req.matchDate() + " at " + req.matchTime());
        auditLogService.log(actorId, "MATCH_RESCHEDULED", "MATCH", matchId,
                "Date=" + req.matchDate() + ", Time=" + req.matchTime());
        return matchService.toResponse(m);
    }

    @Transactional
    public MatchResponse cancelMatch(Long actorId, Long matchId) {
        Match m = matchService.getEntity(matchId);
        Tournament t = tournamentService.getEntity(m.getTournamentId());
        tournamentService.verifyOrganizerOrAdmin(actorId, t);
        if (m.getStatus() == MatchStatus.COMPLETED) {
            throw new BadRequestException("Cannot cancel a completed match");
        }
        m.setStatus(MatchStatus.CANCELLED);
        m.setResultSummary("Match cancelled");
        matchRepository.save(m);

        notifyTeams(m, "Match Cancelled", "Match #" + m.getMatchNumber() + " has been cancelled.");
        auditLogService.log(actorId, "MATCH_CANCELLED", "MATCH", matchId, "Cancelled by organizer/admin");
        return matchService.toResponse(m);
    }

    @Transactional
    public void advanceWinnerToNextRound(Match completedMatch) {
        if ("GROUP_STAGE".equals(completedMatch.getRoundName())) {
            List<Match> groupMatches = matchRepository.findByTournamentIdAndRoundNameOrderByMatchNumberAsc(
                    completedMatch.getTournamentId(), "GROUP_STAGE");
            boolean allGroupDone = !groupMatches.isEmpty() && groupMatches.stream().allMatch(m ->
                    m.getStatus() == MatchStatus.COMPLETED || m.getStatus() == MatchStatus.TIED
                            || m.getStatus() == MatchStatus.NO_RESULT || m.getStatus() == MatchStatus.CANCELLED);
            if (allGroupDone) {
                advanceGroupStageKnockouts(completedMatch.getTournamentId());
            }
            return;
        }
        if (completedMatch.getWinnerTeamId() == null) return;
        List<Match> allMatches = matchRepository.findByTournamentIdOrderByMatchNumberAsc(completedMatch.getTournamentId());
        for (Match candidate : allMatches) {
            boolean changed = false;
            if (completedMatch.getId().equals(candidate.getHomeSourceMatchId()) && candidate.getHomeTeamId() == null) {
                candidate.setHomeTeamId(completedMatch.getWinnerTeamId());
                changed = true;
            }
            if (completedMatch.getId().equals(candidate.getAwaySourceMatchId()) && candidate.getAwayTeamId() == null) {
                candidate.setAwayTeamId(completedMatch.getWinnerTeamId());
                changed = true;
            }
            if (changed) {
                matchRepository.save(candidate);
            }
        }
    }

    @Transactional
    public List<MatchResponse> advanceGroupStageKnockouts(Long tournamentId) {
        Tournament t = tournamentService.getEntity(tournamentId);
        List<Match> matches = matchRepository.findByTournamentIdOrderByMatchNumberAsc(tournamentId);
        List<Match> groupMatches = matches.stream()
                .filter(m -> "GROUP_STAGE".equals(m.getRoundName()))
                .toList();
        if (groupMatches.isEmpty()) {
            return matches.stream().map(matchService::toResponse).toList();
        }
        boolean allGroupDone = groupMatches.stream().allMatch(m ->
                m.getStatus() == MatchStatus.COMPLETED || m.getStatus() == MatchStatus.TIED
                        || m.getStatus() == MatchStatus.NO_RESULT || m.getStatus() == MatchStatus.CANCELLED);
        if (!allGroupDone) {
            throw new BadRequestException("All group-stage matches must be completed before advancing to knockouts");
        }

        List<PointsTable> rows = pointsTableRepository
                .findByTournamentIdOrderByGroupNameAscPointsDescNetRunRateDesc(tournamentId);
        Map<String, List<PointsTable>> byGroup = new TreeMap<>();
        for (PointsTable pt : rows) {
            String g = pt.getGroupName() != null ? pt.getGroupName() : "Group A";
            byGroup.computeIfAbsent(g, k -> new ArrayList<>()).add(pt);
        }

        List<Long> qualifiers = new ArrayList<>();
        int qPerGroup = Math.max(1, t.getQualifyPerGroup());
        List<List<Long>> groupRanked = new ArrayList<>();
        for (var entry : byGroup.entrySet()) {
            List<PointsTable> sorted = entry.getValue().stream()
                    .sorted(Comparator.comparingInt(PointsTable::getPoints).reversed()
                            .thenComparing(Comparator.comparingDouble(PointsTable::getNetRunRate).reversed()))
                    .toList();
            List<Long> top = new ArrayList<>();
            for (int i = 0; i < sorted.size(); i++) {
                PointsTable pt = sorted.get(i);
                pt.setPosition(i + 1);
                boolean qual = i < qPerGroup;
                pt.setQualified(qual);
                if (qual) {
                    top.add(pt.getTeamId());
                    qualifiers.add(pt.getTeamId());
                }
            }
            pointsTableRepository.saveAll(sorted);
            groupRanked.add(top);
        }

        List<Match> sfMatches = matches.stream()
                .filter(m -> "SEMI_FINAL".equals(m.getRoundName()))
                .toList();
        if (sfMatches.size() == 2 && groupRanked.size() >= 2
                && groupRanked.get(0).size() >= 2 && groupRanked.get(1).size() >= 2) {
            // Cross-group semi-finals: A1 vs B2, B1 vs A2
            Match sf1 = sfMatches.get(0);
            if (sf1.getHomeTeamId() == null) sf1.setHomeTeamId(groupRanked.get(0).get(0));
            if (sf1.getAwayTeamId() == null) sf1.setAwayTeamId(groupRanked.get(1).get(1));
            Match sf2 = sfMatches.get(1);
            if (sf2.getHomeTeamId() == null) sf2.setHomeTeamId(groupRanked.get(1).get(0));
            if (sf2.getAwayTeamId() == null) sf2.setAwayTeamId(groupRanked.get(0).get(1));
            matchRepository.saveAll(sfMatches);
        } else {
            List<Match> finalMatches = matches.stream()
                    .filter(m -> "FINAL".equals(m.getRoundName()))
                    .toList();
            if (sfMatches.isEmpty() && finalMatches.size() == 1 && qualifiers.size() >= 2) {
                Match fin = finalMatches.get(0);
                if (fin.getHomeTeamId() == null) fin.setHomeTeamId(qualifiers.get(0));
                if (fin.getAwayTeamId() == null) fin.setAwayTeamId(qualifiers.get(1));
                matchRepository.save(fin);
            }
        }
        return matchRepository.findByTournamentIdOrderByMatchNumberAsc(tournamentId)
                .stream().map(matchService::toResponse).toList();
    }

    private List<Match> generateRoundRobinMatches(
            Tournament t,
            List<Long> teamIds,
            String roundName,
            String groupName,
            boolean doubleRound,
            int startingMatchNumber,
            LocalDate baseDate,
            LocalTime baseTime,
            int matchesPerDay) {
        List<Long> rotation = new ArrayList<>(teamIds);
        if (rotation.size() % 2 != 0) {
            rotation.add(null);
        }
        int n = rotation.size();
        int rounds = n - 1;
        int half = n / 2;

        List<long[]> pairings = new ArrayList<>();
        for (int r = 0; r < rounds; r++) {
            for (int i = 0; i < half; i++) {
                Long home = rotation.get(i);
                Long away = rotation.get(n - 1 - i);
                if (home != null && away != null) {
                    pairings.add(new long[]{home, away});
                }
            }
            Long last = rotation.remove(n - 1);
            rotation.add(1, last);
        }
        if (doubleRound) {
            int firstLegSize = pairings.size();
            for (int i = 0; i < firstLegSize; i++) {
                long[] p = pairings.get(i);
                pairings.add(new long[]{p[1], p[0]});
            }
        }

        List<Match> result = new ArrayList<>();
        ScheduleAllocator allocator = new ScheduleAllocator(baseDate, baseTime, matchesPerDay);
        int matchNum = startingMatchNumber;
        for (long[] pair : pairings) {
            var slot = allocator.nextSlot(pair[0], pair[1]);
            Match m = buildMatch(t, matchNum++, roundName, 1, groupName, null,
                    pair[0], pair[1], null, null, slot.date(), slot.time());
            result.add(matchRepository.save(m));
        }
        return result;
    }

    private List<Match> generateKnockoutBracket(
            Tournament t,
            List<TournamentTeam> approved,
            LocalDate baseDate,
            LocalTime baseTime,
            int matchesPerDay) {
        int n = approved.size();
        int bracketSize = 2;
        while (bracketSize < n) {
            bracketSize *= 2;
        }
        List<Long> seeds = approved.stream().map(TournamentTeam::getTeamId).toList();
        int totalRounds = Integer.numberOfTrailingZeros(bracketSize);

        ScheduleAllocator allocator = new ScheduleAllocator(baseDate, baseTime, matchesPerDay);
        List<Match> allMatches = new ArrayList<>();
        int matchNum = 1;

        // Track what feeds each slot in the next round: either a teamId (bye) or a Match (winner advances)
        record BracketNode(Long teamId, Match match) {}
        List<BracketNode> currentLayer = new ArrayList<>();

        int firstRoundSlots = bracketSize / 2;
        String firstRoundName = knockoutRoundName(firstRoundSlots);
        for (int i = 0; i < firstRoundSlots; i++) {
            Long seedA = i < n ? seeds.get(i) : null;
            int oppIndex = bracketSize - 1 - i;
            Long seedB = oppIndex < n ? seeds.get(oppIndex) : null;
            if (seedA != null && seedB != null) {
                var slot = allocator.nextSlot(seedA, seedB);
                Match m = buildMatch(t, matchNum++, firstRoundName, 1, null, i + 1,
                        seedA, seedB, null, null, slot.date(), slot.time());
                m = matchRepository.save(m);
                allMatches.add(m);
                currentLayer.add(new BracketNode(null, m));
            } else {
                // Bye: seed advances directly to next round without creating a fake match
                currentLayer.add(new BracketNode(seedA != null ? seedA : seedB, null));
            }
        }

        for (int r = 2; r <= totalRounds; r++) {
            int slots = currentLayer.size() / 2;
            String roundName = knockoutRoundName(slots);
            List<BracketNode> nextLayer = new ArrayList<>();
            for (int i = 0; i < slots; i++) {
                BracketNode left = currentLayer.get(i * 2);
                BracketNode right = currentLayer.get(i * 2 + 1);
                var slot = allocator.nextUnassignedSlot(r);
                Match m = buildMatch(
                        t,
                        matchNum++,
                        roundName,
                        r,
                        null,
                        i + 1,
                        left.teamId(),
                        right.teamId(),
                        left.match() != null ? left.match().getId() : null,
                        right.match() != null ? right.match().getId() : null,
                        slot.date(),
                        slot.time()
                );
                m = matchRepository.save(m);
                allMatches.add(m);
                nextLayer.add(new BracketNode(null, m));
            }
            currentLayer = nextLayer;
        }
        return allMatches;
    }

    private List<Match> generateDoubleEliminationBracket(
            Tournament t,
            List<TournamentTeam> approved,
            LocalDate baseDate,
            LocalTime baseTime,
            int matchesPerDay) {
        List<Match> winners = generateKnockoutBracket(t, approved, baseDate, baseTime, matchesPerDay);
        Match wbFinal = winners.get(winners.size() - 1);
        int nextNum = winners.size() + 1;
        LocalDate gfDate = (wbFinal.getMatchDate() != null ? wbFinal.getMatchDate() : baseDate).plusDays(2);
        Match grandFinal = buildMatch(
                t, nextNum, "FINAL", wbFinal.getRoundOrder() + 1, null, 1,
                null, null, wbFinal.getId(), null, gfDate, baseTime
        );
        grandFinal = matchRepository.save(grandFinal);
        List<Match> all = new ArrayList<>(winners);
        all.add(grandFinal);
        return all;
    }

    private List<Match> generateGroupStageAndKnockout(
            Tournament t,
            List<TournamentTeam> approved,
            LocalDate baseDate,
            LocalTime baseTime,
            int matchesPerDay) {
        initPointsTable(t, approved);
        int numGroups = Math.min(Math.max(1, t.getNumGroups()), Math.max(1, approved.size() / 2));
        Map<String, List<Long>> groups = new LinkedHashMap<>();
        for (int g = 0; g < numGroups; g++) {
            String gName = "Group " + (char) ('A' + g);
            groups.put(gName, new ArrayList<>());
        }
        List<String> groupNames = new ArrayList<>(groups.keySet());
        for (int i = 0; i < approved.size(); i++) {
            TournamentTeam tt = approved.get(i);
            String assigned = (tt.getGroupName() != null && groups.containsKey(tt.getGroupName()))
                    ? tt.getGroupName()
                    : groupNames.get(i % numGroups);
            tt.setGroupName(assigned);
            groups.get(assigned).add(tt.getTeamId());
            pointsTableRepository.findByTournamentIdAndTeamId(t.getId(), tt.getTeamId())
                    .ifPresent(pt -> {
                        pt.setGroupName(assigned);
                        pointsTableRepository.save(pt);
                    });
        }
        tournamentTeamRepository.saveAll(approved);

        List<Match> allMatches = new ArrayList<>();
        int matchNum = 1;
        LocalDate currentStart = baseDate;
        for (var entry : groups.entrySet()) {
            if (entry.getValue().size() >= 2) {
                List<Match> gm = generateRoundRobinMatches(
                        t, entry.getValue(), "GROUP_STAGE", entry.getKey(),
                        false, matchNum, currentStart, baseTime, matchesPerDay);
                allMatches.addAll(gm);
                matchNum += gm.size();
                currentStart = gm.stream().map(Match::getMatchDate).filter(Objects::nonNull)
                        .max(LocalDate::compareTo).orElse(currentStart).plusDays(1);
            }
        }

        int totalQualifiers = numGroups * Math.max(1, t.getQualifyPerGroup());
        LocalDate koDate = allMatches.stream().map(Match::getMatchDate).filter(Objects::nonNull)
                .max(LocalDate::compareTo).orElse(baseDate).plusDays(1);

        if (totalQualifiers >= 4) {
            Match sf1 = matchRepository.save(buildMatch(
                    t, matchNum++, "SEMI_FINAL", 2, null, 1,
                    null, null, null, null, koDate, baseTime));
            Match sf2 = matchRepository.save(buildMatch(
                    t, matchNum++, "SEMI_FINAL", 2, null, 2,
                    null, null, null, null, koDate, baseTime.plusHours(4)));
            Match fin = matchRepository.save(buildMatch(
                    t, matchNum, "FINAL", 3, null, 1,
                    null, null, sf1.getId(), sf2.getId(), koDate.plusDays(2), baseTime));
            allMatches.add(sf1);
            allMatches.add(sf2);
            allMatches.add(fin);
        } else {
            Match fin = matchRepository.save(buildMatch(
                    t, matchNum, "FINAL", 2, null, 1,
                    null, null, null, null, koDate, baseTime));
            allMatches.add(fin);
        }
        return allMatches;
    }

    private void initPointsTable(Tournament t, List<TournamentTeam> approved) {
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

    private String knockoutRoundName(int matchCountInRound) {
        return switch (matchCountInRound) {
            case 1 -> "FINAL";
            case 2 -> "SEMI_FINAL";
            case 4 -> "QUARTER_FINAL";
            case 8 -> "ROUND_OF_16";
            default -> "KNOCKOUT_ROUND";
        };
    }

    private Match buildMatch(
            Tournament t,
            int matchNumber,
            String roundName,
            int roundOrder,
            String groupName,
            Integer bracketSlot,
            Long homeTeamId,
            Long awayTeamId,
            Long homeSrcId,
            Long awaySrcId,
            LocalDate date,
            LocalTime time) {
        Match m = new Match();
        m.setTournamentId(t.getId());
        m.setMatchNumber(matchNumber);
        m.setRoundName(roundName);
        m.setRoundOrder(roundOrder);
        m.setGroupName(groupName);
        m.setBracketSlot(bracketSlot);
        m.setHomeTeamId(homeTeamId);
        m.setAwayTeamId(awayTeamId);
        m.setHomeSourceMatchId(homeSrcId);
        m.setAwaySourceMatchId(awaySrcId);
        m.setMatchDate(date);
        m.setMatchTime(time);
        m.setVenue(t.getVenue());
        m.setOversPerInnings(t.getOversPerInnings());
        m.setWicketsPerInnings(t.getWicketsPerInnings());
        m.setStatus(MatchStatus.SCHEDULED);
        return m;
    }

    private void checkTeamOverlap(LocalDate date, LocalTime time, List<Long> teamIds, Long excludeMatchId) {
        List<Match> conflicts = matchRepository.findOverlappingMatches(date, time, teamIds, excludeMatchId);
        if (!conflicts.isEmpty()) {
            throw new ConflictException("One of the teams already has an overlapping match scheduled at "
                    + date + " " + time);
        }
    }

    private void notifyTeams(Match m, String title, String message) {
        for (Long tid : List.of(
                m.getHomeTeamId() == null ? -1L : m.getHomeTeamId(),
                m.getAwayTeamId() == null ? -1L : m.getAwayTeamId())) {
            if (tid > 0) {
                teamRepository.findById(tid).ifPresent(team ->
                        notificationService.notify(team.getManager().getId(), title, message, "FIXTURE_UPDATE", "MATCH", m.getId()));
            }
        }
    }

    private static class ScheduleAllocator {
        private final LocalDate baseDate;
        private final LocalTime baseTime;
        private final int matchesPerDay;
        private final Map<String, Set<Long>> busyTeamsAtSlot = new HashMap<>();
        private int dayOffset = 0;
        private int slotIndex = 0;

        record Slot(LocalDate date, LocalTime time) {}

        ScheduleAllocator(LocalDate baseDate, LocalTime baseTime, int matchesPerDay) {
            this.baseDate = baseDate;
            this.baseTime = baseTime;
            this.matchesPerDay = matchesPerDay;
        }

        Slot nextSlot(Long teamA, Long teamB) {
            while (true) {
                LocalDate date = baseDate.plusDays(dayOffset);
                LocalTime time = baseTime.plusHours((long) slotIndex * 4);
                String key = date + "|" + time;
                Set<Long> busy = busyTeamsAtSlot.computeIfAbsent(key, k -> new HashSet<>());
                if (!busy.contains(teamA) && !busy.contains(teamB)) {
                    busy.add(teamA);
                    busy.add(teamB);
                    advanceCursor();
                    return new Slot(date, time);
                }
                advanceCursor();
            }
        }

        Slot nextUnassignedSlot(int roundOrder) {
            LocalDate date = baseDate.plusDays((long) roundOrder * 2 + dayOffset);
            LocalTime time = baseTime.plusHours((long) slotIndex * 4);
            advanceCursor();
            return new Slot(date, time);
        }

        private void advanceCursor() {
            slotIndex++;
            if (slotIndex >= matchesPerDay) {
                slotIndex = 0;
                dayOffset++;
            }
        }
    }
}
