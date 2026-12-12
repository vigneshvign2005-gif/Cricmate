package com.cricmate.teams;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.*;
import com.cricmate.players.*;
import com.cricmate.players.PlayerDtos.PlayerResponse;
import com.cricmate.players.PlayerDtos.TeamSummaryLite;
import com.cricmate.teams.TeamDtos.*;
import com.cricmate.users.User;
import com.cricmate.users.UserService;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class TeamService {
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final UserService userService;
    private final AuditLogService auditLogService;

    public TeamService(
            TeamRepository teamRepository,
            PlayerRepository playerRepository,
            TeamMemberRepository teamMemberRepository,
            UserService userService,
            AuditLogService auditLogService) {
        this.teamRepository = teamRepository;
        this.playerRepository = playerRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.userService = userService;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public TeamDetailResponse createTeam(Long userId, CreateTeamRequest req) {
        String name = req.name().trim();
        if (teamRepository.existsByNameIgnoreCase(name)) {
            throw new ConflictException("A team with this name already exists: " + name);
        }
        User manager = userService.getEntity(userId);
        Team team = new Team();
        team.setName(name);
        team.setShortName(req.shortName().trim().toUpperCase());
        team.setLogoUrl(req.logoUrl());
        team.setCity(req.city().trim());
        team.setHomeGround(req.homeGround());
        team.setManager(manager);
        team.setActive(true);
        teamRepository.save(team);

        auditLogService.log(userId, "TEAM_CREATED", "TEAM", team.getId(), "Name=" + name);
        return getTeamDetail(team.getId());
    }

    @Transactional(readOnly = true)
    public PageResponse<TeamSummaryResponse> listTeams(String search, boolean mineOnly, Pageable pageable) {
        if (mineOnly) {
            Long uid = SecurityUtils.currentUserId();
            List<TeamSummaryResponse> list = teamRepository.findByManagerIdAndActiveTrueOrderByCreatedAtDesc(uid)
                    .stream().map(this::toSummary).toList();
            return new PageResponse<>(list, 0, list.size(), list.size(), 1, true);
        }
        var page = (search == null || search.isBlank())
                ? teamRepository.findByActiveTrue(pageable)
                : teamRepository.findByActiveTrueAndNameContainingIgnoreCase(search.trim(), pageable);
        return PageResponse.from(page.map(this::toSummary));
    }

    @Transactional(readOnly = true)
    public TeamDetailResponse getTeamDetail(Long teamId) {
        Team team = getActiveEntity(teamId);
        TeamSummaryLite lite = new TeamSummaryLite(team.getId(), team.getName(), team.getShortName());
        List<PlayerResponse> players = playerRepository.findByCurrentTeamIdAndActiveTrueOrderByFullNameAsc(teamId)
                .stream()
                .map(p -> PlayerResponse.from(p, lite, team.getCaptainPlayerId(), team.getViceCaptainPlayerId()))
                .toList();
        return new TeamDetailResponse(
                team.getId(),
                team.getName(),
                team.getShortName(),
                team.getLogoUrl(),
                team.getCity(),
                team.getHomeGround(),
                team.getCaptainPlayerId(),
                team.getViceCaptainPlayerId(),
                team.getManager().getId(),
                team.getManager().getFullName(),
                team.isActive(),
                team.getCreatedAt(),
                players
        );
    }

    @Transactional
    public TeamDetailResponse updateTeam(Long actorId, Long teamId, UpdateTeamRequest req) {
        Team team = getActiveEntity(teamId);
        verifyOwnershipOrAdmin(actorId, team);

        String newName = req.name().trim();
        if (!team.getName().equalsIgnoreCase(newName) && teamRepository.existsByNameIgnoreCase(newName)) {
            throw new ConflictException("A team with this name already exists: " + newName);
        }
        team.setName(newName);
        team.setShortName(req.shortName().trim().toUpperCase());
        team.setLogoUrl(req.logoUrl());
        team.setCity(req.city().trim());
        team.setHomeGround(req.homeGround());
        applyLeadership(team, req.captainPlayerId(), req.viceCaptainPlayerId());
        teamRepository.save(team);

        auditLogService.log(actorId, "TEAM_UPDATED", "TEAM", teamId, "Name=" + newName);
        return getTeamDetail(teamId);
    }

    @Transactional
    public TeamDetailResponse assignLeadership(Long actorId, Long teamId, AssignLeadershipRequest req) {
        Team team = getActiveEntity(teamId);
        verifyOwnershipOrAdmin(actorId, team);
        applyLeadership(team, req.captainPlayerId(), req.viceCaptainPlayerId());
        teamRepository.save(team);
        auditLogService.log(actorId, "TEAM_LEADERSHIP_UPDATED", "TEAM", teamId,
                "Captain=" + req.captainPlayerId() + ", VC=" + req.viceCaptainPlayerId());
        return getTeamDetail(teamId);
    }

    @Transactional
    public void deleteTeam(Long actorId, Long teamId) {
        Team team = getActiveEntity(teamId);
        verifyOwnershipOrAdmin(actorId, team);
        // Soft-deactivate so historical tournaments, matches, and player statistics remain intact.
        team.setActive(false);
        teamRepository.save(team);
        auditLogService.log(actorId, "TEAM_DEACTIVATED", "TEAM", teamId, "Soft-deleted preserving historical records");
    }

    public Team getActiveEntity(Long teamId) {
        return teamRepository.findByIdAndActiveTrue(teamId)
                .orElseThrow(() -> new ResourceNotFoundException("Active team not found with id: " + teamId));
    }

    public Team getAnyEntity(Long teamId) {
        return teamRepository.findById(teamId)
                .orElseThrow(() -> new ResourceNotFoundException("Team not found with id: " + teamId));
    }

    public void verifyOwnershipOrAdmin(Long actorId, Team team) {
        if (!SecurityUtils.hasRole("ROLE_ADMIN") && !team.getManager().getId().equals(actorId)) {
            throw new ForbiddenException("Only the team manager or an admin can modify this team");
        }
    }

    private void applyLeadership(Team team, Long captainId, Long viceCaptainId) {
        if (captainId != null && viceCaptainId != null && captainId.equals(viceCaptainId)) {
            throw new BadRequestException("Captain and vice-captain cannot be the same player");
        }
        if (captainId != null) {
            Player cap = playerRepository.findById(captainId)
                    .orElseThrow(() -> new ResourceNotFoundException("Captain player not found"));
            if (!team.getId().equals(cap.getCurrentTeamId()) || !cap.isActive()) {
                throw new BadRequestException("Captain must be an active player of this team");
            }
        }
        if (viceCaptainId != null) {
            Player vc = playerRepository.findById(viceCaptainId)
                    .orElseThrow(() -> new ResourceNotFoundException("Vice-captain player not found"));
            if (!team.getId().equals(vc.getCurrentTeamId()) || !vc.isActive()) {
                throw new BadRequestException("Vice-captain must be an active player of this team");
            }
        }
        team.setCaptainPlayerId(captainId);
        team.setViceCaptainPlayerId(viceCaptainId);

        List<TeamMember> activeMembers = teamMemberRepository.findByTeamIdAndActiveTrue(team.getId());
        for (TeamMember tm : activeMembers) {
            tm.setCaptain(captainId != null && captainId.equals(tm.getPlayerId()));
            tm.setViceCaptain(viceCaptainId != null && viceCaptainId.equals(tm.getPlayerId()));
        }
        teamMemberRepository.saveAll(activeMembers);
    }

    private TeamSummaryResponse toSummary(Team team) {
        int count = (int) playerRepository.countByCurrentTeamIdAndActiveTrue(team.getId());
        return new TeamSummaryResponse(
                team.getId(),
                team.getName(),
                team.getShortName(),
                team.getLogoUrl(),
                team.getCity(),
                team.getHomeGround(),
                team.getCaptainPlayerId(),
                team.getViceCaptainPlayerId(),
                team.getManager().getId(),
                team.getManager().getFullName(),
                count,
                team.isActive(),
                team.getCreatedAt()
        );
    }
}

