package com.cricmate.players;

import com.cricmate.common.Enums.BattingStyle;
import com.cricmate.common.Enums.PlayerRole;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "players")
public class Player {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "profile_image_url", length = 500)
    private String profileImageUrl;

    @Column(name = "jersey_number")
    private Integer jerseyNumber;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Enumerated(EnumType.STRING)
    @Column(name = "player_role", nullable = false, length = 30)
    private PlayerRole playerRole;

    @Enumerated(EnumType.STRING)
    @Column(name = "batting_style", nullable = false, length = 30)
    private BattingStyle battingStyle;

    @Column(name = "bowling_style", length = 50)
    private String bowlingStyle;

    @Column(name = "is_wicketkeeper", nullable = false)
    private boolean wicketkeeper = false;

    @Column(name = "current_team_id")
    private Long currentTeamId;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getProfileImageUrl() { return profileImageUrl; }
    public void setProfileImageUrl(String profileImageUrl) { this.profileImageUrl = profileImageUrl; }
    public Integer getJerseyNumber() { return jerseyNumber; }
    public void setJerseyNumber(Integer jerseyNumber) { this.jerseyNumber = jerseyNumber; }
    public LocalDate getDateOfBirth() { return dateOfBirth; }
    public void setDateOfBirth(LocalDate dateOfBirth) { this.dateOfBirth = dateOfBirth; }
    public PlayerRole getPlayerRole() { return playerRole; }
    public void setPlayerRole(PlayerRole playerRole) { this.playerRole = playerRole; }
    public BattingStyle getBattingStyle() { return battingStyle; }
    public void setBattingStyle(BattingStyle battingStyle) { this.battingStyle = battingStyle; }
    public String getBowlingStyle() { return bowlingStyle; }
    public void setBowlingStyle(String bowlingStyle) { this.bowlingStyle = bowlingStyle; }
    public boolean isWicketkeeper() { return wicketkeeper; }
    public void setWicketkeeper(boolean wicketkeeper) { this.wicketkeeper = wicketkeeper; }
    public Long getCurrentTeamId() { return currentTeamId; }
    public void setCurrentTeamId(Long currentTeamId) { this.currentTeamId = currentTeamId; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
