package com.cricmate.matches;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.*;
import com.cricmate.common.Enums.MatchStatus;
import com.cricmate.common.Enums.RegistrationStatus;
import com.cricmate.common.Enums.RoleName;
import com.cricmate.notifications.NotificationService;
import com.cricmate.players.PlayerRepository;
import com.cricmate.registrations.RegistrationDtos.SquadPlayerResponse;
import com.cricmate.registrations.TournamentSquad;
import com.cricmate.registrations.TournamentSquadRepository;
import com.cricmate.registrations.TournamentTeamRepository;
import com.cricmate.teams.Team;
import com.cricmate.teams.TeamRepository;
import com.cricmate.tournaments.Tournament;
import com.cricmate.tournaments.TournamentService;
import com.cricmate.users.User;
import com.cricmate.users.UserRepository;
import com.cricmate.matches.MatchDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class MatchService {
    private final MatchRepository matchRepository;
    private final MatchPlayerRepository matchPlayerRepository;
    private final TournamentService tournamentService;
    private final TournamentTeamRepository tournamentTeamRepository;
    private final TournamentSquadRepository tournamentSquadRepository;
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    public MatchService(
            MatchRepository matchRepository,
            MatchPlayerRepository matchPlayerRepository,
            TournamentService tournamentService,
            TournamentTeamRepository tournamentTeamRepository,
            TournamentSquadRepository tournamentSquadRepository,
            TeamRepository teamRepository,
            PlayerRepository playerRepository,
            UserRepository userRepository,
            NotificationService notificationService,
            AuditLogService auditLogService) {
        this.matchRepository = matchRepository;
        this.matchPlayerRepository = matchPlayerRepository;
        this.tournamentService = tournamentService;
        this.tournamentTeamRepository = tournamentTeamRepository;
        this.tournamentSquadRepository = tournamentSquadRepository;
        this.teamRepository = teamRepository;
        this.playerRepository = playerRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public MatchResponse getMatch(Long matchId) {
        Match m = getEntity(matchId);
        return toResponse(m);
    }

    @Transactional(readOnly = true)
    public List<MatchResponse> listAssignedMatchesForScorer(Long scorerId) {
        return matchRepository.findByScorerUserIdOrderByMatchDateAscMatchTimeAsc(scorerId)
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public EligiblePlayersResponse getEligiblePlayers(Long matchId) {
        Match m = getEntity(matchId);
        Tournament t = tournamentService.getEntity(m.getTournamentId());
        if (m.getHomeTeamId() == null || m.getAwayTeamId() == null) {
            throw new BadRequestException("Match participants have not been determined yet from previous rounds");
        }
        Team home = teamRepository.findById(m.getHomeTeamId())
                .orElseThrow(() -> new ResourceNotFoundException("Home team not found"));
        Team away = teamRepository.findById(m.getAwayTeamId())
                .orElseThrow(() -> new ResourceNotFoundException("Away team not found"));

        List<SquadPlayerResponse> homeSquad = tournamentSquadRepository
                .findByTournamentIdAndTeamIdAndEligibleTrueOrderByPlayerNameSnapshotAsc(m.getTournamentId(), home.getId())
                .stream()
                .map(sq -> new SquadPlayerResponse(sq.getId(), sq.getPlayerId(), sq.getPlayerNameSnapshot(),
                        sq.getPlayerRoleSnapshot(), sq.getBattingStyleSnapshot(), sq.getBowlingStyleSnapshot(),
                        sq.getJerseyNumberSnapshot(), sq.isWicketkeeperSnapshot(), sq.isEligible()))
                .toList();
        List<SquadPlayerResponse> awaySquad = tournamentSquadRepository
                .findByTournamentIdAndTeamIdAndEligibleTrueOrderByPlayerNameSnapshotAsc(m.getTournamentId(), away.getId())
                .stream()
                .map(sq -> new SquadPlayerResponse(sq.getId(), sq.getPlayerId(), sq.getPlayerNameSnapshot(),
                        sq.getPlayerRoleSnapshot(), sq.getBattingStyleSnapshot(), sq.getBowlingStyleSnapshot(),
                        sq.getJerseyNumberSnapshot(), sq.isWicketkeeperSnapshot(), sq.isEligible()))
                .toList();

        return new EligiblePlayersResponse(
                m.getId(),
                t.getId(),
                t.getPlayingXiSize(),
                toTeamLite(home),
                homeSquad,
                toTeamLite(away),
                awaySquad
        );
    }

    @Transactional
    public MatchResponse savePlayingXi(Long actorId, Long matchId, PlayingXiRequest req) {
        Match m = getEntity(matchId);
        Tournament t = tournamentService.getEntity(m.getTournamentId());
        if (m.getHomeTeamId() == null || m.getAwayTeamId() == null) {
            throw new BadRequestException("Both teams must be assigned before selecting Playing XI");
        }
        if (m.getStatus() == MatchStatus.IN_PROGRESS || m.getStatus() == MatchStatus.INNINGS_BREAK
                || m.getStatus() == MatchStatus.COMPLETED || m.getStatus() == MatchStatus.TIED) {
            throw new BadRequestException("Cannot change Playing XI after match has started or completed");
        }
        verifyLineupPermission(actorId, m, req);

        Set<Long> crossTeamPlayerCheck = new HashSet<>();
        for (TeamLineupSubmission sub : req.teams()) {
            Long teamId = sub.teamId();
            if (!teamId.equals(m.getHomeTeamId()) && !teamId.equals(m.getAwayTeamId())) {
                throw new BadRequestException("Team ID " + teamId + " is not part of this match");
            }
            var tt = tournamentTeamRepository.findByTournamentIdAndTeamId(t.getId(), teamId)
                    .orElseThrow(() -> new BadRequestException("Team is not registered in this tournament"));
            if (tt.getRegistrationStatus() != RegistrationStatus.APPROVED) {
                throw new BadRequestException("Only APPROVED tournament teams can submit Playing XI");
            }

            List<TournamentSquad> squadList = tournamentSquadRepository
                    .findByTournamentIdAndTeamIdAndEligibleTrueOrderByPlayerNameSnapshotAsc(t.getId(), teamId);
            Map<Long, TournamentSquad> squadByPlayerId = squadList.stream()
                    .collect(Collectors.toMap(TournamentSquad::getPlayerId, Function.identity()));

            Set<Long> xiSet = new LinkedHashSet<>(sub.playingXiPlayerIds());
            if (xiSet.size() > t.getPlayingXiSize()) {
                throw new BadRequestException("Playing XI cannot exceed " + t.getPlayingXiSize() + " players");
            }
            int minXi = Math.min(2, t.getPlayingXiSize());
            if (xiSet.size() < minXi) {
                throw new BadRequestException("Playing XI must contain at least " + minXi + " players");
            }

            Set<Long> subSet = sub.substitutePlayerIds() == null ? Set.of() : new LinkedHashSet<>(sub.substitutePlayerIds());
            for (Long pid : xiSet) {
                if (!squadByPlayerId.containsKey(pid)) {
                    throw new BadRequestException("Player ID " + pid + " is not in the approved tournament squad for team " + teamId);
                }
                if (!crossTeamPlayerCheck.add(pid)) {
                    throw new ConflictException("Player ID " + pid + " cannot represent both teams in the same match");
                }
            }
            for (Long sid : subSet) {
                if (xiSet.contains(sid)) {
                    throw new BadRequestException("Player ID " + sid + " cannot be both in Playing XI and substitute list");
                }
                if (!squadByPlayerId.containsKey(sid)) {
                    throw new BadRequestException("Substitute player ID " + sid + " is not in the tournament squad");
                }
                if (!crossTeamPlayerCheck.add(sid)) {
                    throw new ConflictException("Player ID " + sid + " cannot represent both teams in the same match");
                }
            }
            if (sub.captainPlayerId() != null && !xiSet.contains(sub.captainPlayerId())) {
                throw new BadRequestException("Selected captain must be part of the Playing XI");
            }
            if (sub.wicketkeeperPlayerId() != null && !xiSet.contains(sub.wicketkeeperPlayerId())) {
                throw new BadRequestException("Selected wicketkeeper must be part of the Playing XI");
            }

            matchPlayerRepository.deleteByMatchIdAndTeamId(matchId, teamId);
            matchPlayerRepository.flush();

            List<MatchPlayer> entities = new ArrayList<>();
            int order = 1;
            for (Long pid : xiSet) {
                TournamentSquad sq = squadByPlayerId.get(pid);
                MatchPlayer mp = new MatchPlayer();
                mp.setMatchId(matchId);
                mp.setTeamId(teamId);
                mp.setPlayerId(pid);
                mp.setTournamentSquadId(sq.getId());
                mp.setPlayerNameSnapshot(sq.getPlayerNameSnapshot());
                mp.setPlayerRoleSnapshot(sq.getPlayerRoleSnapshot());
                mp.setBattingStyleSnapshot(sq.getBattingStyleSnapshot());
                mp.setBowlingStyleSnapshot(sq.getBowlingStyleSnapshot());
                mp.setPlayingXi(true);
                mp.setSubstitute(false);
                mp.setCaptain(pid.equals(sub.captainPlayerId()));
                mp.setWicketkeeper(pid.equals(sub.wicketkeeperPlayerId()) || sq.isWicketkeeperSnapshot());
                mp.setBattingOrder(order++);
                entities.add(mp);
            }
            for (Long sid : subSet) {
                TournamentSquad sq = squadByPlayerId.get(sid);
                MatchPlayer mp = new MatchPlayer();
                mp.setMatchId(matchId);
                mp.setTeamId(teamId);
                mp.setPlayerId(sid);
                mp.setTournamentSquadId(sq.getId());
                mp.setPlayerNameSnapshot(sq.getPlayerNameSnapshot());
                mp.setPlayerRoleSnapshot(sq.getPlayerRoleSnapshot());
                mp.setBattingStyleSnapshot(sq.getBattingStyleSnapshot());
                mp.setBowlingStyleSnapshot(sq.getBowlingStyleSnapshot());
                mp.setPlayingXi(false);
                mp.setSubstitute(true);
                mp.setCaptain(false);
                mp.setWicketkeeper(sq.isWicketkeeperSnapshot());
                entities.add(mp);
            }
            matchPlayerRepository.saveAll(entities);
        }

        // Verify cross-team uniqueness even if submitted in two separate requests
        List<MatchPlayer> homeXi = matchPlayerRepository.findByMatchIdAndTeamIdAndPlayingXiTrueOrderByBattingOrderAscPlayerNameSnapshotAsc(matchId, m.getHomeTeamId());
        List<MatchPlayer> awayXi = matchPlayerRepository.findByMatchIdAndTeamIdAndPlayingXiTrueOrderByBattingOrderAscPlayerNameSnapshotAsc(matchId, m.getAwayTeamId());
        Set<Long> homeIds = homeXi.stream().map(MatchPlayer::getPlayerId).collect(Collectors.toSet());
        for (MatchPlayer ap : awayXi) {
            if (homeIds.contains(ap.getPlayerId())) {
                throw new ConflictException("Player ID " + ap.getPlayerId() + " cannot represent both teams in the same match");
            }
        }
        if (!homeXi.isEmpty() && !awayXi.isEmpty() && m.getStatus() == MatchStatus.SCHEDULED) {
            m.setStatus(MatchStatus.LINEUP_SET);
            matchRepository.save(m);
        }

        auditLogService.log(actorId, "PLAYING_XI_SAVED", "MATCH", matchId, "Teams updated=" + req.teams().size());
        return toResponse(m);
    }

    @Transactional
    public MatchResponse recordToss(Long actorId, Long matchId, TossRequest req) {
        Match m = getEntity(matchId);
        verifyScorerOrOrganizerOrAdmin(actorId, m);
        if (m.getHomeTeamId() == null || m.getAwayTeamId() == null) {
            throw new BadRequestException("Teams must be assigned before toss");
        }
        if (!req.tossWinnerTeamId().equals(m.getHomeTeamId()) && !req.tossWinnerTeamId().equals(m.getAwayTeamId())) {
            throw new BadRequestException("Toss winner must be either the home or away team");
        }
        List<MatchPlayer> homeXi = matchPlayerRepository.findByMatchIdAndTeamIdAndPlayingXiTrueOrderByBattingOrderAscPlayerNameSnapshotAsc(matchId, m.getHomeTeamId());
        List<MatchPlayer> awayXi = matchPlayerRepository.findByMatchIdAndTeamIdAndPlayingXiTrueOrderByBattingOrderAscPlayerNameSnapshotAsc(matchId, m.getAwayTeamId());
        if (homeXi.isEmpty() || awayXi.isEmpty()) {
            throw new BadRequestException("Playing XI must be saved for both teams before recording the toss");
        }
        if (m.getStatus() == MatchStatus.IN_PROGRESS || m.getStatus() == MatchStatus.COMPLETED) {
            throw new BadRequestException("Cannot change toss after match has started");
        }
        m.setTossWinnerTeamId(req.tossWinnerTeamId());
        m.setTossDecision(req.tossDecision());
        m.setStatus(MatchStatus.TOSS_DONE);
        matchRepository.save(m);
        auditLogService.log(actorId, "MATCH_TOSS_RECORDED", "MATCH", matchId,
                "Winner=" + req.tossWinnerTeamId() + ", Decision=" + req.tossDecision());
        return toResponse(m);
    }

    @Transactional
    public MatchResponse assignScorer(Long actorId, Long matchId, AssignScorerRequest req) {
        Match m = getEntity(matchId);
        Tournament t = tournamentService.getEntity(m.getTournamentId());
        tournamentService.verifyOrganizerOrAdmin(actorId, t);

        User scorer = userRepository.findById(req.scorerUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Scorer user not found"));
        boolean canScore = scorer.getRoles().stream()
                .anyMatch(r -> r.getName() == RoleName.ROLE_SCORER || r.getName() == RoleName.ROLE_ADMIN);
        if (!canScore) {
            throw new BadRequestException("Assigned user must hold ROLE_SCORER or ROLE_ADMIN");
        }
        m.setScorerUserId(scorer.getId());
        matchRepository.save(m);

        notificationService.notify(
                scorer.getId(),
                "Match Scorer Assignment",
                "You have been assigned to score Match #" + m.getMatchNumber() + " (" + t.getName() + ")",
                "SCORER_ASSIGNED",
                "MATCH",
                matchId
        );
        auditLogService.log(actorId, "SCORER_ASSIGNED", "MATCH", matchId, "ScorerId=" + scorer.getId());
        return toResponse(m);
    }

    public Match getEntity(Long matchId) {
        return matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + matchId));
    }

    public void verifyScorerOrOrganizerOrAdmin(Long actorId, Match m) {
        if (SecurityUtils.hasRole("ROLE_ADMIN")) return;
        if (SecurityUtils.hasRole("ROLE_SCORER")) {
            if (m.getScorerUserId() == null || m.getScorerUserId().equals(actorId)) {
                return;
            }
            throw new ForbiddenException("This match is assigned to a different scorer");
        }
        if (SecurityUtils.hasRole("ROLE_ORGANIZER")) {
            Tournament t = tournamentService.getEntity(m.getTournamentId());
            if (t.getOrganizer().getId().equals(actorId)) return;
        }
        throw new ForbiddenException("Only the assigned scorer, tournament organizer, or admin can perform this action");
    }

    private void verifyLineupPermission(Long actorId, Match m, PlayingXiRequest req) {
        if (SecurityUtils.hasRole("ROLE_ADMIN")) return;
        if (SecurityUtils.hasRole("ROLE_SCORER")) {
            if (m.getScorerUserId() == null || m.getScorerUserId().equals(actorId)) return;
        }
        if (SecurityUtils.hasRole("ROLE_ORGANIZER")) {
            Tournament t = tournamentService.getEntity(m.getTournamentId());
            if (t.getOrganizer().getId().equals(actorId)) return;
        }
        if (SecurityUtils.hasRole("ROLE_TEAM_MANAGER")) {
            for (TeamLineupSubmission sub : req.teams()) {
                Team team = teamRepository.findById(sub.teamId()).orElse(null);
                if (team == null || !team.getManager().getId().equals(actorId)) {
                    throw new ForbiddenException("Team managers can only set Playing XI for their own team");
                }
            }
            return;
        }
        throw new ForbiddenException("Not authorized to select Playing XI");
    }

    public MatchResponse toResponse(Match m) {
        Tournament t = tournamentService.getEntity(m.getTournamentId());
        Team home = m.getHomeTeamId() == null ? null : teamRepository.findById(m.getHomeTeamId()).orElse(null);
        Team away = m.getAwayTeamId() == null ? null : teamRepository.findById(m.getAwayTeamId()).orElse(null);
        Team winner = m.getWinnerTeamId() == null ? null : teamRepository.findById(m.getWinnerTeamId()).orElse(null);
        String scorerName = m.getScorerUserId() == null ? null
                : userRepository.findById(m.getScorerUserId()).map(User::getFullName).orElse(null);
        String potmName = m.getPlayerOfMatchId() == null ? null
                : playerRepository.findById(m.getPlayerOfMatchId()).map(p -> p.getFullName()).orElse(null);

        List<MatchPlayerResponse> homeLineup = m.getHomeTeamId() == null ? List.of()
                : matchPlayerRepository.findByMatchIdAndTeamIdOrderByBattingOrderAscPlayerNameSnapshotAsc(m.getId(), m.getHomeTeamId())
                .stream().map(MatchPlayerResponse::from).toList();
        List<MatchPlayerResponse> awayLineup = m.getAwayTeamId() == null ? List.of()
                : matchPlayerRepository.findByMatchIdAndTeamIdOrderByBattingOrderAscPlayerNameSnapshotAsc(m.getId(), m.getAwayTeamId())
                .stream().map(MatchPlayerResponse::from).toList();

        return new MatchResponse(
                m.getId(),
                m.getTournamentId(),
                t.getName(),
                m.getMatchNumber(),
                m.getRoundName(),
                m.getRoundOrder(),
                m.getGroupName(),
                toTeamLite(home),
                toTeamLite(away),
                m.getHomeSourceMatchId(),
                m.getAwaySourceMatchId(),
                m.getMatchDate(),
                m.getMatchTime(),
                m.getVenue(),
                m.getStatus(),
                m.getScorerUserId(),
                scorerName,
                m.getTossWinnerTeamId(),
                m.getTossDecision(),
                m.getWinnerTeamId(),
                winner == null ? null : winner.getName(),
                m.getResultSummary(),
                m.getWinMargin(),
                m.getWinType(),
                m.getPlayerOfMatchId(),
                potmName,
                m.getOversPerInnings(),
                m.getWicketsPerInnings(),
                t.getPlayingXiSize(),
                m.getTargetRuns(),
                m.isSuperOver(),
                m.getParentMatchId(),
                homeLineup,
                awayLineup
        );
    }

    private TeamLite toTeamLite(Team team) {
        if (team == null) return null;
        return new TeamLite(team.getId(), team.getName(), team.getShortName(), team.getLogoUrl());
    }
}

