package com.cricmate.registrations;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.*;
import com.cricmate.common.Enums.PlayerRole;
import com.cricmate.common.Enums.RegistrationStatus;
import com.cricmate.common.Enums.TournamentStatus;
import com.cricmate.notifications.NotificationService;
import com.cricmate.players.Player;
import com.cricmate.players.PlayerDtos.PlayerResponse;
import com.cricmate.players.PlayerDtos.TeamSummaryLite;
import com.cricmate.players.PlayerRepository;
import com.cricmate.registrations.RegistrationDtos.*;
import com.cricmate.teams.Team;
import com.cricmate.teams.TeamRepository;
import com.cricmate.teams.TeamService;
import com.cricmate.tournaments.Tournament;
import com.cricmate.tournaments.TournamentService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class RegistrationService {
    private final TournamentTeamRepository tournamentTeamRepository;
    private final TournamentSquadRepository tournamentSquadRepository;
    private final TournamentService tournamentService;
    private final TeamService teamService;
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    public RegistrationService(
            TournamentTeamRepository tournamentTeamRepository,
            TournamentSquadRepository tournamentSquadRepository,
            TournamentService tournamentService,
            TeamService teamService,
            TeamRepository teamRepository,
            PlayerRepository playerRepository,
            NotificationService notificationService,
            AuditLogService auditLogService) {
        this.tournamentTeamRepository = tournamentTeamRepository;
        this.tournamentSquadRepository = tournamentSquadRepository;
        this.tournamentService = tournamentService;
        this.teamService = teamService;
        this.teamRepository = teamRepository;
        this.playerRepository = playerRepository;
        this.notificationService = notificationService;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public EligiblePreviewResponse previewEligibleTeam(Long tournamentId, Long teamId) {
        Tournament t = tournamentService.getEntity(tournamentId);
        Team team = teamService.getActiveEntity(teamId);
        TeamSummaryLite lite = new TeamSummaryLite(team.getId(), team.getName(), team.getShortName());
        List<PlayerResponse> players = playerRepository.findByCurrentTeamIdAndActiveTrueOrderByFullNameAsc(teamId)
                .stream()
                .map(p -> PlayerResponse.from(p, lite, team.getCaptainPlayerId(), team.getViceCaptainPlayerId()))
                .toList();
        return new EligiblePreviewResponse(
                t.getId(), t.getName(), t.getMinSquadSize(), t.getMaxSquadSize(),
                team.getId(), team.getName(), players
        );
    }

    @Transactional
    public TournamentTeamResponse registerTeam(Long actorId, Long tournamentId, SubmitRegistrationRequest req) {
        Tournament tournament = tournamentService.getEntity(tournamentId);
        if (tournament.getStatus() != TournamentStatus.REGISTRATION_OPEN) {
            throw new BadRequestException("Registrations are not open for this tournament");
        }
        if (LocalDate.now().isAfter(tournament.getRegistrationDeadline())) {
            throw new BadRequestException("Tournament registration deadline has passed");
        }
        Team team = teamService.getActiveEntity(req.teamId());
        if (!SecurityUtils.hasRole("ROLE_ADMIN")
                && !SecurityUtils.hasRole("ROLE_ORGANIZER")
                && !team.getManager().getId().equals(actorId)) {
            throw new ForbiddenException("Only the team manager, organizer, or admin can register this team");
        }
        if (tournamentTeamRepository.existsByTournamentIdAndTeamId(tournamentId, team.getId())) {
            throw new ConflictException("Team is already registered for this tournament");
        }
        long approvedCount = tournamentTeamRepository.countByTournamentIdAndRegistrationStatus(
                tournamentId, RegistrationStatus.APPROVED);
        if (approvedCount >= tournament.getMaxTeams()) {
            throw new BadRequestException("Tournament has already reached maximum approved teams");
        }

        List<Player> activeTeamPlayers = playerRepository.findByCurrentTeamIdAndActiveTrueOrderByFullNameAsc(team.getId());
        Map<Long, Player> byId = activeTeamPlayers.stream()
                .collect(Collectors.toMap(Player::getId, Function.identity()));

        List<Player> selectedPlayers;
        if (req.playerIds() == null || req.playerIds().isEmpty()) {
            selectedPlayers = activeTeamPlayers;
        } else {
            Set<Long> uniqueIds = new LinkedHashSet<>(req.playerIds());
            selectedPlayers = new ArrayList<>();
            for (Long pid : uniqueIds) {
                Player p = byId.get(pid);
                if (p == null) {
                    throw new BadRequestException("Player ID " + pid + " is not an active member of team " + team.getName());
                }
                selectedPlayers.add(p);
            }
        }

        if (selectedPlayers.size() < tournament.getMinSquadSize()) {
            throw new BadRequestException("Squad size (" + selectedPlayers.size()
                    + ") is below tournament minimum (" + tournament.getMinSquadSize() + ")");
        }
        if (selectedPlayers.size() > tournament.getMaxSquadSize()) {
            throw new BadRequestException("Squad size (" + selectedPlayers.size()
                    + ") exceeds tournament maximum (" + tournament.getMaxSquadSize() + ")");
        }

        TournamentTeam tt = new TournamentTeam();
        tt.setTournamentId(tournamentId);
        tt.setTeamId(team.getId());
        tt.setRegistrationStatus(RegistrationStatus.PENDING);
        tt.setSubmittedByUserId(actorId);
        tournamentTeamRepository.save(tt);

        List<TournamentSquad> squadRows = new ArrayList<>();
        for (Player p : selectedPlayers) {
            TournamentSquad sq = new TournamentSquad();
            sq.setTournamentId(tournamentId);
            sq.setTournamentTeamId(tt.getId());
            sq.setTeamId(team.getId());
            sq.setPlayerId(p.getId());
            sq.setPlayerNameSnapshot(p.getFullName());
            sq.setPlayerRoleSnapshot(p.getPlayerRole());
            sq.setBattingStyleSnapshot(p.getBattingStyle());
            sq.setBowlingStyleSnapshot(p.getBowlingStyle());
            sq.setJerseyNumberSnapshot(p.getJerseyNumber());
            sq.setWicketkeeperSnapshot(p.isWicketkeeper() || p.getPlayerRole() == PlayerRole.WICKETKEEPER);
            sq.setEligible(true);
            squadRows.add(sq);
        }
        tournamentSquadRepository.saveAll(squadRows);

        notificationService.notify(
                tournament.getOrganizer().getId(),
                "New Tournament Registration",
                team.getName() + " registered for " + tournament.getName() + " (" + squadRows.size() + " players).",
                "REGISTRATION_SUBMITTED",
                "TOURNAMENT",
                tournamentId
        );
        auditLogService.log(actorId, "TOURNAMENT_TEAM_REGISTERED", "TOURNAMENT_TEAM", tt.getId(),
                "Tournament=" + tournamentId + ", Team=" + team.getId() + ", Squad=" + squadRows.size());
        return toResponse(tt, team, squadRows);
    }

    @Transactional(readOnly = true)
    public List<TournamentTeamResponse> listTournamentTeams(Long tournamentId, RegistrationStatus status) {
        tournamentService.getEntity(tournamentId);
        List<TournamentTeam> regs = status == null
                ? tournamentTeamRepository.findByTournamentIdOrderByRegisteredAtAsc(tournamentId)
                : tournamentTeamRepository.findByTournamentIdAndRegistrationStatusOrderByRegisteredAtAsc(tournamentId, status);
        return regs.stream().map(tt -> {
            Team team = teamRepository.findById(tt.getTeamId()).orElse(null);
            List<TournamentSquad> squad = tournamentSquadRepository.findByTournamentTeamIdOrderByPlayerNameSnapshotAsc(tt.getId());
            return toResponse(tt, team, squad);
        }).toList();
    }

    @Transactional(readOnly = true)
    public List<SquadPlayerResponse> getTournamentSquad(Long tournamentId, Long teamId) {
        tournamentService.getEntity(tournamentId);
        return tournamentSquadRepository
                .findByTournamentIdAndTeamIdAndEligibleTrueOrderByPlayerNameSnapshotAsc(tournamentId, teamId)
                .stream().map(SquadPlayerResponse::from).toList();
    }

    @Transactional
    public TournamentTeamResponse approveRegistration(
            Long actorId, Long tournamentId, Long registrationId, ReviewRegistrationRequest req) {
        Tournament tournament = tournamentService.getEntity(tournamentId);
        tournamentService.verifyOrganizerOrAdmin(actorId, tournament);

        TournamentTeam tt = tournamentTeamRepository.findById(registrationId)
                .orElseThrow(() -> new ResourceNotFoundException("Registration not found"));
        if (!tt.getTournamentId().equals(tournamentId)) {
            throw new BadRequestException("Registration does not belong to this tournament");
        }
        if (tt.getRegistrationStatus() == RegistrationStatus.APPROVED) {
            throw new ConflictException("Registration is already approved");
        }
        long approvedCount = tournamentTeamRepository.countByTournamentIdAndRegistrationStatus(
                tournamentId, RegistrationStatus.APPROVED);
        if (approvedCount >= tournament.getMaxTeams()) {
            throw new BadRequestException("Tournament maximum teams limit (" + tournament.getMaxTeams() + ") reached");
        }

        tt.setRegistrationStatus(RegistrationStatus.APPROVED);
        tt.setReviewedByUserId(actorId);
        tt.setReviewedAt(Instant.now());
        if (req != null) {
            tt.setReviewNotes(req.reviewNotes());
            if (req.groupName() != null && !req.groupName().isBlank()) {
                tt.setGroupName(req.groupName().trim());
            }
        }
        tournamentTeamRepository.save(tt);

        Team team = teamRepository.findById(tt.getTeamId()).orElse(null);
        List<TournamentSquad> squad = tournamentSquadRepository.findByTournamentTeamIdOrderByPlayerNameSnapshotAsc(tt.getId());

        if (team != null) {
            notificationService.notify(
                    team.getManager().getId(),
                    "Registration Approved",
                    team.getName() + " has been approved for " + tournament.getName(),
                    "REGISTRATION_APPROVED",
                    "TOURNAMENT",
                    tournamentId
            );
        }
        auditLogService.log(actorId, "REGISTRATION_APPROVED", "TOURNAMENT_TEAM", tt.getId(),
                "Tournament=" + tournamentId + ", Team=" + tt.getTeamId());
        return toResponse(tt, team, squad);
    }

    @Transactional
    public TournamentTeamResponse rejectRegistration(
            Long actorId, Long tournamentId, Long registrationId, ReviewRegistrationRequest req) {
        Tournament tournament = tournamentService.getEntity(tournamentId);
        tournamentService.verifyOrganizerOrAdmin(actorId, tournament);

        TournamentTeam tt = tournamentTeamRepository.findById(registrationId)
                .orElseThrow(() -> new ResourceNotFoundException("Registration not found"));
        if (!tt.getTournamentId().equals(tournamentId)) {
            throw new BadRequestException("Registration does not belong to this tournament");
        }
        tt.setRegistrationStatus(RegistrationStatus.REJECTED);
        tt.setReviewedByUserId(actorId);
        tt.setReviewedAt(Instant.now());
        tt.setReviewNotes(req != null ? req.reviewNotes() : "Rejected by organizer");
        tournamentTeamRepository.save(tt);

        Team team = teamRepository.findById(tt.getTeamId()).orElse(null);
        List<TournamentSquad> squad = tournamentSquadRepository.findByTournamentTeamIdOrderByPlayerNameSnapshotAsc(tt.getId());
        if (team != null) {
            notificationService.notify(
                    team.getManager().getId(),
                    "Registration Rejected",
                    team.getName() + " registration for " + tournament.getName() + " was rejected.",
                    "REGISTRATION_REJECTED",
                    "TOURNAMENT",
                    tournamentId
            );
        }
        auditLogService.log(actorId, "REGISTRATION_REJECTED", "TOURNAMENT_TEAM", tt.getId(),
                "Tournament=" + tournamentId + ", Team=" + tt.getTeamId());
        return toResponse(tt, team, squad);
    }

    private TournamentTeamResponse toResponse(TournamentTeam tt, Team team, List<TournamentSquad> squad) {
        return new TournamentTeamResponse(
                tt.getId(),
                tt.getTournamentId(),
                tt.getTeamId(),
                team == null ? "Unknown Team" : team.getName(),
                team == null ? "UNK" : team.getShortName(),
                team == null ? null : team.getLogoUrl(),
                team == null ? null : team.getCity(),
                tt.getRegistrationStatus(),
                tt.getGroupName(),
                tt.getReviewNotes(),
                squad.size(),
                tt.getRegisteredAt(),
                tt.getReviewedAt(),
                squad.stream().map(SquadPlayerResponse::from).toList()
        );
    }
}

