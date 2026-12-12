package com.cricmate.tournaments;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.*;
import com.cricmate.common.Enums.BallType;
import com.cricmate.common.Enums.TournamentStatus;
import com.cricmate.players.PlayerRepository;
import com.cricmate.teams.Team;
import com.cricmate.teams.TeamRepository;
import com.cricmate.tournaments.TournamentDtos.*;
import com.cricmate.users.User;
import com.cricmate.users.UserService;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class TournamentService {
    private final TournamentRepository tournamentRepository;
    private final TournamentAwardRepository awardRepository;
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final UserService userService;
    private final AuditLogService auditLogService;

    public TournamentService(
            TournamentRepository tournamentRepository,
            TournamentAwardRepository awardRepository,
            TeamRepository teamRepository,
            PlayerRepository playerRepository,
            UserService userService,
            AuditLogService auditLogService) {
        this.tournamentRepository = tournamentRepository;
        this.awardRepository = awardRepository;
        this.teamRepository = teamRepository;
        this.playerRepository = playerRepository;
        this.userService = userService;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public TournamentResponse createTournament(Long actorId, CreateTournamentRequest req) {
        validateDates(req.startDate(), req.endDate(), req.registrationDeadline());
        User organizer = userService.getEntity(actorId);

        int minSquad = req.minSquadSize() != null ? req.minSquadSize() : 11;
        int maxSquad = req.maxSquadSize() != null ? req.maxSquadSize() : 18;
        int xiSize = req.playingXiSize() != null ? req.playingXiSize() : 11;
        int wicketsPerInn = req.wicketsPerInnings() != null ? req.wicketsPerInnings() : Math.max(1, xiSize - 1);
        validateSquadRules(minSquad, maxSquad, xiSize, wicketsPerInn);

        Tournament t = new Tournament();
        t.setName(req.name().trim());
        t.setLogoUrl(req.logoUrl());
        t.setDescription(req.description());
        t.setFormat(req.format());
        t.setStartDate(req.startDate());
        t.setEndDate(req.endDate());
        t.setRegistrationDeadline(req.registrationDeadline());
        t.setMaxTeams(req.maxTeams() != null ? req.maxTeams() : 8);
        t.setMinSquadSize(minSquad);
        t.setMaxSquadSize(maxSquad);
        t.setPlayingXiSize(xiSize);
        t.setOversPerInnings(req.oversPerInnings() != null ? req.oversPerInnings() : 20);
        t.setWicketsPerInnings(wicketsPerInn);
        t.setBallType(req.ballType() != null ? req.ballType() : BallType.LEATHER);
        t.setVenue(req.venue().trim());
        t.setOrganizer(organizer);
        t.setStatus(req.status() != null ? req.status() : TournamentStatus.REGISTRATION_OPEN);
        t.setPointsWin(req.pointsWin() != null ? req.pointsWin() : 2);
        t.setPointsTie(req.pointsTie() != null ? req.pointsTie() : 1);
        t.setPointsNoResult(req.pointsNoResult() != null ? req.pointsNoResult() : 1);
        t.setPointsLoss(req.pointsLoss() != null ? req.pointsLoss() : 0);
        t.setNumGroups(req.numGroups() != null ? Math.max(1, req.numGroups()) : 2);
        t.setQualifyPerGroup(req.qualifyPerGroup() != null ? Math.max(1, req.qualifyPerGroup()) : 2);
        t.setAllowSuperOver(req.allowSuperOver() == null || req.allowSuperOver());
        t.setAllOutFullOversNrr(req.allOutFullOversNrr() == null || req.allOutFullOversNrr());
        tournamentRepository.save(t);

        auditLogService.log(actorId, "TOURNAMENT_CREATED", "TOURNAMENT", t.getId(), "Name=" + t.getName());
        return toResponse(t);
    }

    @Transactional(readOnly = true)
    public PageResponse<TournamentResponse> listTournaments(TournamentStatus status, String search, Pageable pageable) {
        var page = status != null
                ? tournamentRepository.findByStatus(status, pageable)
                : (search != null && !search.isBlank()
                ? tournamentRepository.findByNameContainingIgnoreCase(search.trim(), pageable)
                : tournamentRepository.findAll(pageable));
        return PageResponse.from(page.map(this::toResponse));
    }

    @Transactional(readOnly = true)
    public TournamentResponse getTournament(Long id) {
        return toResponse(getEntity(id));
    }

    @Transactional
    public TournamentResponse updateTournament(Long actorId, Long id, UpdateTournamentRequest req) {
        Tournament t = getEntity(id);
        verifyOrganizerOrAdmin(actorId, t);
        validateDates(req.startDate(), req.endDate(), req.registrationDeadline());

        int minSquad = req.minSquadSize() != null ? req.minSquadSize() : t.getMinSquadSize();
        int maxSquad = req.maxSquadSize() != null ? req.maxSquadSize() : t.getMaxSquadSize();
        int xiSize = req.playingXiSize() != null ? req.playingXiSize() : t.getPlayingXiSize();
        int wicketsPerInn = req.wicketsPerInnings() != null ? req.wicketsPerInnings() : t.getWicketsPerInnings();
        validateSquadRules(minSquad, maxSquad, xiSize, wicketsPerInn);

        t.setName(req.name().trim());
        t.setLogoUrl(req.logoUrl());
        t.setDescription(req.description());
        t.setFormat(req.format());
        t.setStartDate(req.startDate());
        t.setEndDate(req.endDate());
        t.setRegistrationDeadline(req.registrationDeadline());
        if (req.maxTeams() != null) t.setMaxTeams(req.maxTeams());
        t.setMinSquadSize(minSquad);
        t.setMaxSquadSize(maxSquad);
        t.setPlayingXiSize(xiSize);
        if (req.oversPerInnings() != null) t.setOversPerInnings(req.oversPerInnings());
        t.setWicketsPerInnings(wicketsPerInn);
        if (req.ballType() != null) t.setBallType(req.ballType());
        t.setVenue(req.venue().trim());
        if (req.pointsWin() != null) t.setPointsWin(req.pointsWin());
        if (req.pointsTie() != null) t.setPointsTie(req.pointsTie());
        if (req.pointsNoResult() != null) t.setPointsNoResult(req.pointsNoResult());
        if (req.pointsLoss() != null) t.setPointsLoss(req.pointsLoss());
        if (req.numGroups() != null) t.setNumGroups(Math.max(1, req.numGroups()));
        if (req.qualifyPerGroup() != null) t.setQualifyPerGroup(Math.max(1, req.qualifyPerGroup()));
        if (req.allowSuperOver() != null) t.setAllowSuperOver(req.allowSuperOver());
        if (req.allOutFullOversNrr() != null) t.setAllOutFullOversNrr(req.allOutFullOversNrr());
        tournamentRepository.save(t);

        auditLogService.log(actorId, "TOURNAMENT_UPDATED", "TOURNAMENT", id, "Updated rules/details");
        return toResponse(t);
    }

    @Transactional
    public void deleteDraftTournament(Long actorId, Long id) {
        Tournament t = getEntity(id);
        verifyOrganizerOrAdmin(actorId, t);
        if (t.getStatus() != TournamentStatus.DRAFT) {
            throw new BadRequestException("Only DRAFT tournaments can be deleted");
        }
        tournamentRepository.delete(t);
        auditLogService.log(actorId, "TOURNAMENT_DELETED", "TOURNAMENT", id, "Deleted draft tournament");
    }

    @Transactional
    public TournamentResponse updateStatus(Long actorId, Long id, TournamentStatus targetStatus) {
        Tournament t = getEntity(id);
        verifyOrganizerOrAdmin(actorId, t);
        t.setStatus(targetStatus);
        tournamentRepository.save(t);
        auditLogService.log(actorId, "TOURNAMENT_STATUS_CHANGED", "TOURNAMENT", id, "Status=" + targetStatus);
        return toResponse(t);
    }

    @Transactional(readOnly = true)
    public List<AwardResponse> getAwards(Long tournamentId) {
        getEntity(tournamentId);
        return awardRepository.findByTournamentIdOrderByIdAsc(tournamentId).stream()
                .map(a -> {
                    String teamName = a.getTeamId() == null ? null
                            : teamRepository.findById(a.getTeamId()).map(Team::getName).orElse(null);
                    String playerName = a.getPlayerId() == null ? null
                            : playerRepository.findById(a.getPlayerId()).map(p -> p.getFullName()).orElse(null);
                    return new AwardResponse(a.getId(), a.getAwardType(), a.getTeamId(), teamName,
                            a.getPlayerId(), playerName, a.getStatValue(), a.getNotes(), a.getAwardedAt());
                })
                .toList();
    }

    public Tournament getEntity(Long id) {
        return tournamentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Tournament not found with id: " + id));
    }

    public void verifyOrganizerOrAdmin(Long actorId, Tournament t) {
        if (!SecurityUtils.hasRole("ROLE_ADMIN") && !t.getOrganizer().getId().equals(actorId)) {
            throw new ForbiddenException("Only the tournament organizer or an admin can perform this action");
        }
    }

    public TournamentResponse toResponse(Tournament t) {
        Team winner = t.getWinnerTeamId() == null ? null : teamRepository.findById(t.getWinnerTeamId()).orElse(null);
        Team runnerUp = t.getRunnerUpTeamId() == null ? null : teamRepository.findById(t.getRunnerUpTeamId()).orElse(null);
        String potName = t.getPlayerOfTournamentId() == null ? null
                : playerRepository.findById(t.getPlayerOfTournamentId()).map(p -> p.getFullName()).orElse(null);
        List<AwardResponse> awards = awardRepository.findByTournamentIdOrderByIdAsc(t.getId()).stream()
                .map(a -> {
                    String teamName = a.getTeamId() == null ? null
                            : teamRepository.findById(a.getTeamId()).map(Team::getName).orElse(null);
                    String playerName = a.getPlayerId() == null ? null
                            : playerRepository.findById(a.getPlayerId()).map(p -> p.getFullName()).orElse(null);
                    return new AwardResponse(a.getId(), a.getAwardType(), a.getTeamId(), teamName,
                            a.getPlayerId(), playerName, a.getStatValue(), a.getNotes(), a.getAwardedAt());
                })
                .toList();
        return new TournamentResponse(
                t.getId(),
                t.getName(),
                t.getLogoUrl(),
                t.getDescription(),
                t.getFormat(),
                t.getStartDate(),
                t.getEndDate(),
                t.getRegistrationDeadline(),
                t.getMaxTeams(),
                t.getMinSquadSize(),
                t.getMaxSquadSize(),
                t.getPlayingXiSize(),
                t.getOversPerInnings(),
                t.getWicketsPerInnings(),
                t.getBallType(),
                t.getVenue(),
                t.getOrganizer().getId(),
                t.getOrganizer().getFullName(),
                t.getStatus(),
                t.getPointsWin(),
                t.getPointsTie(),
                t.getPointsNoResult(),
                t.getPointsLoss(),
                t.getNumGroups(),
                t.getQualifyPerGroup(),
                t.isAllowSuperOver(),
                t.isAllOutFullOversNrr(),
                t.getWinnerTeamId(),
                winner == null ? null : winner.getName(),
                winner == null ? null : winner.getLogoUrl(),
                t.getRunnerUpTeamId(),
                runnerUp == null ? null : runnerUp.getName(),
                t.getPlayerOfTournamentId(),
                potName,
                t.getCreatedAt(),
                awards
        );
    }

    private void validateDates(java.time.LocalDate start, java.time.LocalDate end, java.time.LocalDate deadline) {
        if (end.isBefore(start)) {
            throw new BadRequestException("Tournament end date cannot be before start date");
        }
        if (deadline.isAfter(end)) {
            throw new BadRequestException("Registration deadline cannot be after tournament end date");
        }
    }

    private void validateSquadRules(int minSquad, int maxSquad, int xiSize, int wicketsPerInn) {
        if (minSquad > maxSquad) {
            throw new BadRequestException("Minimum squad size cannot exceed maximum squad size");
        }
        if (xiSize > maxSquad) {
            throw new BadRequestException("Playing XI size cannot exceed maximum squad size");
        }
        if (wicketsPerInn >= xiSize) {
            throw new BadRequestException("Wickets per innings must be less than Playing XI size");
        }
    }
}

