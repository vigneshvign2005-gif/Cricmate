package com.cricmate.players;

import com.cricmate.common.Enums.BattingStyle;
import com.cricmate.common.Enums.PlayerRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;

public final class PlayerDtos {
    private PlayerDtos() {}

    public record CreatePlayerRequest(
            @NotBlank @Size(max = 120) String fullName,
            @Size(max = 500) String profileImageUrl,
            Integer jerseyNumber,
            LocalDate dateOfBirth,
            @NotNull PlayerRole playerRole,
            @NotNull BattingStyle battingStyle,
            @Size(max = 50) String bowlingStyle,
            Boolean wicketkeeper
    ) {}

    public record UpdatePlayerRequest(
            @NotBlank @Size(max = 120) String fullName,
            @Size(max = 500) String profileImageUrl,
            Integer jerseyNumber,
            LocalDate dateOfBirth,
            @NotNull PlayerRole playerRole,
            @NotNull BattingStyle battingStyle,
            @Size(max = 50) String bowlingStyle,
            Boolean wicketkeeper
    ) {}

    public record TransferPlayerRequest(
            @NotNull Long targetTeamId,
            Integer jerseyNumber
    ) {}

    public record PlayerResponse(
            Long id,
            String fullName,
            String profileImageUrl,
            Integer jerseyNumber,
            LocalDate dateOfBirth,
            PlayerRole playerRole,
            BattingStyle battingStyle,
            String bowlingStyle,
            boolean wicketkeeper,
            Long currentTeamId,
            String currentTeamName,
            boolean captain,
            boolean viceCaptain,
            boolean active,
            Instant createdAt
    ) {
        public static PlayerResponse from(Player p, TeamSummaryLite team, Long captainId, Long viceCaptainId) {
            return new PlayerResponse(
                    p.getId(),
                    p.getFullName(),
                    p.getProfileImageUrl(),
                    p.getJerseyNumber(),
                    p.getDateOfBirth(),
                    p.getPlayerRole(),
                    p.getBattingStyle(),
                    p.getBowlingStyle(),
                    p.isWicketkeeper() || p.getPlayerRole() == PlayerRole.WICKETKEEPER,
                    p.getCurrentTeamId(),
                    team == null ? null : team.name(),
                    captainId != null && captainId.equals(p.getId()),
                    viceCaptainId != null && viceCaptainId.equals(p.getId()),
                    p.isActive(),
                    p.getCreatedAt()
            );
        }
    }

    public record TeamSummaryLite(Long id, String name, String shortName) {}
}

