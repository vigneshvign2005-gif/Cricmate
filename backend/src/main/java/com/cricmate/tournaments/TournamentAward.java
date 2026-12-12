package com.cricmate.tournaments;

import com.cricmate.common.Enums.AwardType;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "tournament_awards")
public class TournamentAward {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tournament_id", nullable = false)
    private Long tournamentId;

    @Enumerated(EnumType.STRING)
    @Column(name = "award_type", nullable = false, length = 40)
    private AwardType awardType;

    @Column(name = "team_id")
    private Long teamId;

    @Column(name = "player_id")
    private Long playerId;

    @Column(name = "stat_value", length = 80)
    private String statValue;

    @Column(length = 255)
    private String notes;

    @Column(name = "awarded_at", nullable = false, updatable = false)
    private Instant awardedAt = Instant.now();

    public Long getId() { return id; }
    public Long getTournamentId() { return tournamentId; }
    public void setTournamentId(Long tournamentId) { this.tournamentId = tournamentId; }
    public AwardType getAwardType() { return awardType; }
    public void setAwardType(AwardType awardType) { this.awardType = awardType; }
    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }
    public Long getPlayerId() { return playerId; }
    public void setPlayerId(Long playerId) { this.playerId = playerId; }
    public String getStatValue() { return statValue; }
    public void setStatValue(String statValue) { this.statValue = statValue; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getAwardedAt() { return awardedAt; }
}

