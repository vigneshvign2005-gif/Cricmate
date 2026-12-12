package com.cricmate.registrations;

import com.cricmate.common.Enums.BattingStyle;
import com.cricmate.common.Enums.PlayerRole;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "tournament_squads")
public class TournamentSquad {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tournament_id", nullable = false)
    private Long tournamentId;

    @Column(name = "tournament_team_id", nullable = false)
    private Long tournamentTeamId;

    @Column(name = "team_id", nullable = false)
    private Long teamId;

    @Column(name = "player_id", nullable = false)
    private Long playerId;

    @Column(name = "player_name_snapshot", nullable = false, length = 120)
    private String playerNameSnapshot;

    @Enumerated(EnumType.STRING)
    @Column(name = "player_role_snapshot", nullable = false, length = 30)
    private PlayerRole playerRoleSnapshot;

    @Enumerated(EnumType.STRING)
    @Column(name = "batting_style_snapshot", nullable = false, length = 30)
    private BattingStyle battingStyleSnapshot;

    @Column(name = "bowling_style_snapshot", length = 50)
    private String bowlingStyleSnapshot;

    @Column(name = "jersey_number_snapshot")
    private Integer jerseyNumberSnapshot;

    @Column(name = "is_wicketkeeper_snapshot", nullable = false)
    private boolean wicketkeeperSnapshot = false;

    @Column(name = "is_eligible", nullable = false)
    private boolean eligible = true;

    @Column(name = "added_at", nullable = false, updatable = false)
    private Instant addedAt = Instant.now();

    public Long getId() { return id; }
    public Long getTournamentId() { return tournamentId; }
    public void setTournamentId(Long tournamentId) { this.tournamentId = tournamentId; }
    public Long getTournamentTeamId() { return tournamentTeamId; }
    public void setTournamentTeamId(Long tournamentTeamId) { this.tournamentTeamId = tournamentTeamId; }
    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }
    public Long getPlayerId() { return playerId; }
    public void setPlayerId(Long playerId) { this.playerId = playerId; }
    public String getPlayerNameSnapshot() { return playerNameSnapshot; }
    public void setPlayerNameSnapshot(String playerNameSnapshot) { this.playerNameSnapshot = playerNameSnapshot; }
    public PlayerRole getPlayerRoleSnapshot() { return playerRoleSnapshot; }
    public void setPlayerRoleSnapshot(PlayerRole playerRoleSnapshot) { this.playerRoleSnapshot = playerRoleSnapshot; }
    public BattingStyle getBattingStyleSnapshot() { return battingStyleSnapshot; }
    public void setBattingStyleSnapshot(BattingStyle battingStyleSnapshot) { this.battingStyleSnapshot = battingStyleSnapshot; }
    public String getBowlingStyleSnapshot() { return bowlingStyleSnapshot; }
    public void setBowlingStyleSnapshot(String bowlingStyleSnapshot) { this.bowlingStyleSnapshot = bowlingStyleSnapshot; }
    public Integer getJerseyNumberSnapshot() { return jerseyNumberSnapshot; }
    public void setJerseyNumberSnapshot(Integer jerseyNumberSnapshot) { this.jerseyNumberSnapshot = jerseyNumberSnapshot; }
    public boolean isWicketkeeperSnapshot() { return wicketkeeperSnapshot; }
    public void setWicketkeeperSnapshot(boolean wicketkeeperSnapshot) { this.wicketkeeperSnapshot = wicketkeeperSnapshot; }
    public boolean isEligible() { return eligible; }
    public void setEligible(boolean eligible) { this.eligible = eligible; }
    public Instant getAddedAt() { return addedAt; }
}

