package com.cricmate.players;

import com.cricmate.common.*;
import com.cricmate.common.Enums.PlayerRole;
import com.cricmate.players.PlayerDtos.*;
import com.cricmate.teams.Team;
import com.cricmate.teams.TeamRepository;
import com.cricmate.teams.TeamService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class PlayerService {
    private final PlayerRepository playerRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final TeamService teamService;
    private final TeamRepository teamRepository;
    private final AuditLogService auditLogService;

    public PlayerService(
            PlayerRepository playerRepository,
            TeamMemberRepository teamMemberRepository,
            TeamService teamService,
            TeamRepository teamRepository,
            AuditLogService auditLogService) {
        this.playerRepository = playerRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.teamService = teamService;
        this.teamRepository = teamRepository;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public PlayerResponse addPlayerToTeam(Long actorId, Long teamId, CreatePlayerRequest req) {
        Team team = teamService.getActiveEntity(teamId);
        teamService.verifyOwnershipOrAdmin(actorId, team);

        if (req.jerseyNumber() != null) {
            playerRepository.findByCurrentTeamIdAndJerseyNumberAndActiveTrue(teamId, req.jerseyNumber())
                    .ifPresent(existing -> {
                        throw new ConflictException("Jersey #" + req.jerseyNumber() + " is already assigned in this team");
                    });
        }

        Player player = new Player();
        player.setFullName(req.fullName().trim());
        player.setProfileImageUrl(req.profileImageUrl());
        player.setJerseyNumber(req.jerseyNumber());
        player.setDateOfBirth(req.dateOfBirth());
        player.setPlayerRole(req.playerRole());
        player.setBattingStyle(req.battingStyle());
        player.setBowlingStyle(req.bowlingStyle());
        player.setWicketkeeper(Boolean.TRUE.equals(req.wicketkeeper()) || req.playerRole() == PlayerRole.WICKETKEEPER);
        player.setCurrentTeamId(teamId);
        player.setActive(true);
        playerRepository.save(player);

        TeamMember member = new TeamMember();
        member.setTeamId(teamId);
        member.setPlayerId(player.getId());
        member.setJerseyNumber(req.jerseyNumber());
        member.setActive(true);
        teamMemberRepository.save(member);

        auditLogService.log(actorId, "PLAYER_ADDED", "PLAYER", player.getId(), "TeamId=" + teamId);
        return toResponse(player, team);
    }

    @Transactional(readOnly = true)
    public List<PlayerResponse> listTeamPlayers(Long teamId) {
        Team team = teamService.getAnyEntity(teamId);
        TeamSummaryLite lite = new TeamSummaryLite(team.getId(), team.getName(), team.getShortName());
        return playerRepository.findByCurrentTeamIdAndActiveTrueOrderByFullNameAsc(teamId).stream()
                .map(p -> PlayerResponse.from(p, lite, team.getCaptainPlayerId(), team.getViceCaptainPlayerId()))
                .toList();
    }

    @Transactional(readOnly = true)
    public PlayerResponse getPlayer(Long playerId) {
        Player player = getEntity(playerId);
        Team team = player.getCurrentTeamId() != null ? teamRepository.findById(player.getCurrentTeamId()).orElse(null) : null;
        return toResponse(player, team);
    }

    @Transactional
    public PlayerResponse updatePlayer(Long actorId, Long playerId, UpdatePlayerRequest req) {
        Player player = getEntity(playerId);
        Team team = null;
        if (player.getCurrentTeamId() != null) {
            team = teamService.getAnyEntity(player.getCurrentTeamId());
            teamService.verifyOwnershipOrAdmin(actorId, team);
            if (req.jerseyNumber() != null) {
                playerRepository.findByCurrentTeamIdAndJerseyNumberAndActiveTrue(team.getId(), req.jerseyNumber())
                        .filter(other -> !other.getId().equals(playerId))
                        .ifPresent(other -> {
                            throw new ConflictException("Jersey #" + req.jerseyNumber() + " is already assigned in this team");
                        });
            }
        }

        player.setFullName(req.fullName().trim());
        player.setProfileImageUrl(req.profileImageUrl());
        player.setJerseyNumber(req.jerseyNumber());
        player.setDateOfBirth(req.dateOfBirth());
        player.setPlayerRole(req.playerRole());
        player.setBattingStyle(req.battingStyle());
        player.setBowlingStyle(req.bowlingStyle());
        player.setWicketkeeper(Boolean.TRUE.equals(req.wicketkeeper()) || req.playerRole() == PlayerRole.WICKETKEEPER);
        playerRepository.save(player);

        if (team != null) {
            teamMemberRepository.findByTeamIdAndPlayerIdAndActiveTrue(team.getId(), playerId)
                    .ifPresent(tm -> {
                        tm.setJerseyNumber(req.jerseyNumber());
                        teamMemberRepository.save(tm);
                    });
        }

        auditLogService.log(actorId, "PLAYER_UPDATED", "PLAYER", playerId, "Name=" + player.getFullName());
        return toResponse(player, team);
    }

    @Transactional
    public void removePlayerFromTeam(Long actorId, Long playerId) {
        Player player = getEntity(playerId);
        if (player.getCurrentTeamId() != null) {
            Long oldTeamId = player.getCurrentTeamId();
            Team team = teamService.getAnyEntity(oldTeamId);
            teamService.verifyOwnershipOrAdmin(actorId, team);

            teamMemberRepository.findByTeamIdAndPlayerIdAndActiveTrue(oldTeamId, playerId)
                    .ifPresent(tm -> {
                        tm.setActive(false);
                        tm.setCaptain(false);
                        tm.setViceCaptain(false);
                        tm.setLeftAt(Instant.now());
                        teamMemberRepository.save(tm);
                    });
            if (playerId.equals(team.getCaptainPlayerId())) {
                team.setCaptainPlayerId(null);
            }
            if (playerId.equals(team.getViceCaptainPlayerId())) {
                team.setViceCaptainPlayerId(null);
            }
            teamRepository.save(team);
        }
        // Preserve player row and all historical tournament_squads, match_players, deliveries, and stats.
        player.setCurrentTeamId(null);
        playerRepository.save(player);
        auditLogService.log(actorId, "PLAYER_REMOVED_FROM_TEAM", "PLAYER", playerId, "Preserved historical match records");
    }

    @Transactional
    public PlayerResponse transferPlayer(Long actorId, Long playerId, TransferPlayerRequest req) {
        Player player = getEntity(playerId);
        Team targetTeam = teamService.getActiveEntity(req.targetTeamId());
        teamService.verifyOwnershipOrAdmin(actorId, targetTeam);

        if (player.getCurrentTeamId() != null) {
            Team oldTeam = teamService.getAnyEntity(player.getCurrentTeamId());
            teamService.verifyOwnershipOrAdmin(actorId, oldTeam);
            teamMemberRepository.findByTeamIdAndPlayerIdAndActiveTrue(oldTeam.getId(), playerId)
                    .ifPresent(tm -> {
                        tm.setActive(false);
                        tm.setCaptain(false);
                        tm.setViceCaptain(false);
                        tm.setLeftAt(Instant.now());
                        teamMemberRepository.save(tm);
                    });
            if (playerId.equals(oldTeam.getCaptainPlayerId())) {
                oldTeam.setCaptainPlayerId(null);
            }
            if (playerId.equals(oldTeam.getViceCaptainPlayerId())) {
                oldTeam.setViceCaptainPlayerId(null);
            }
            teamRepository.save(oldTeam);
        }

        Integer newJersey = req.jerseyNumber() != null ? req.jerseyNumber() : player.getJerseyNumber();
        if (newJersey != null) {
            playerRepository.findByCurrentTeamIdAndJerseyNumberAndActiveTrue(targetTeam.getId(), newJersey)
                    .ifPresent(other -> {
                        throw new ConflictException("Jersey #" + newJersey + " is already taken in target team");
                    });
        }

        player.setCurrentTeamId(targetTeam.getId());
        player.setJerseyNumber(newJersey);
        player.setActive(true);
        playerRepository.save(player);

        TeamMember newMember = new TeamMember();
        newMember.setTeamId(targetTeam.getId());
        newMember.setPlayerId(player.getId());
        newMember.setJerseyNumber(newJersey);
        newMember.setActive(true);
        teamMemberRepository.save(newMember);

        auditLogService.log(actorId, "PLAYER_TRANSFERRED", "PLAYER", playerId, "ToTeamId=" + targetTeam.getId());
        return toResponse(player, targetTeam);
    }

    public Player getEntity(Long playerId) {
        return playerRepository.findById(playerId)
                .orElseThrow(() -> new ResourceNotFoundException("Player not found with id: " + playerId));
    }

    private PlayerResponse toResponse(Player p, Team team) {
        TeamSummaryLite lite = team == null ? null : new TeamSummaryLite(team.getId(), team.getName(), team.getShortName());
        return PlayerResponse.from(
                p,
                lite,
                team == null ? null : team.getCaptainPlayerId(),
                team == null ? null : team.getViceCaptainPlayerId()
        );
    }
}

