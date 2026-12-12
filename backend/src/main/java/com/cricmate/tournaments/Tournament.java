package com.cricmate.tournaments;

import com.cricmate.common.Enums.BallType;
import com.cricmate.common.Enums.TournamentFormat;
import com.cricmate.common.Enums.TournamentStatus;
import com.cricmate.users.User;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "tournaments")
public class Tournament {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(name = "logo_url", length = 500)
    private String logoUrl;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private TournamentFormat format;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "registration_deadline", nullable = false)
    private LocalDate registrationDeadline;

    @Column(name = "max_teams", nullable = false)
    private int maxTeams = 8;

    @Column(name = "min_squad_size", nullable = false)
    private int minSquadSize = 11;

    @Column(name = "max_squad_size", nullable = false)
    private int maxSquadSize = 18;

    @Column(name = "playing_xi_size", nullable = false)
    private int playingXiSize = 11;

    @Column(name = "overs_per_innings", nullable = false)
    private int oversPerInnings = 20;

    @Column(name = "wickets_per_innings", nullable = false)
    private int wicketsPerInnings = 10;

    @Enumerated(EnumType.STRING)
    @Column(name = "ball_type", nullable = false, length = 30)
    private BallType ballType = BallType.LEATHER;

    @Column(nullable = false, length = 200)
    private String venue;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organizer_user_id", nullable = false)
    private User organizer;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 35)
    private TournamentStatus status = TournamentStatus.REGISTRATION_OPEN;

    @Column(name = "points_win", nullable = false)
    private int pointsWin = 2;

    @Column(name = "points_tie", nullable = false)
    private int pointsTie = 1;

    @Column(name = "points_no_result", nullable = false)
    private int pointsNoResult = 1;

    @Column(name = "points_loss", nullable = false)
    private int pointsLoss = 0;

    @Column(name = "num_groups", nullable = false)
    private int numGroups = 2;

    @Column(name = "qualify_per_group", nullable = false)
    private int qualifyPerGroup = 2;

    @Column(name = "allow_super_over", nullable = false)
    private boolean allowSuperOver = true;

    @Column(name = "all_out_full_overs_nrr", nullable = false)
    private boolean allOutFullOversNrr = true;

    @Column(name = "winner_team_id")
    private Long winnerTeamId;

    @Column(name = "runner_up_team_id")
    private Long runnerUpTeamId;

    @Column(name = "player_of_tournament_id")
    private Long playerOfTournamentId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getLogoUrl() { return logoUrl; }
    public void setLogoUrl(String logoUrl) { this.logoUrl = logoUrl; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public TournamentFormat getFormat() { return format; }
    public void setFormat(TournamentFormat format) { this.format = format; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public LocalDate getRegistrationDeadline() { return registrationDeadline; }
    public void setRegistrationDeadline(LocalDate registrationDeadline) { this.registrationDeadline = registrationDeadline; }
    public int getMaxTeams() { return maxTeams; }
    public void setMaxTeams(int maxTeams) { this.maxTeams = maxTeams; }
    public int getMinSquadSize() { return minSquadSize; }
    public void setMinSquadSize(int minSquadSize) { this.minSquadSize = minSquadSize; }
    public int getMaxSquadSize() { return maxSquadSize; }
    public void setMaxSquadSize(int maxSquadSize) { this.maxSquadSize = maxSquadSize; }
    public int getPlayingXiSize() { return playingXiSize; }
    public void setPlayingXiSize(int playingXiSize) { this.playingXiSize = playingXiSize; }
    public int getOversPerInnings() { return oversPerInnings; }
    public void setOversPerInnings(int oversPerInnings) { this.oversPerInnings = oversPerInnings; }
    public int getWicketsPerInnings() { return wicketsPerInnings; }
    public void setWicketsPerInnings(int wicketsPerInnings) { this.wicketsPerInnings = wicketsPerInnings; }
    public BallType getBallType() { return ballType; }
    public void setBallType(BallType ballType) { this.ballType = ballType; }
    public String getVenue() { return venue; }
    public void setVenue(String venue) { this.venue = venue; }
    public User getOrganizer() { return organizer; }
    public void setOrganizer(User organizer) { this.organizer = organizer; }
    public TournamentStatus getStatus() { return status; }
    public void setStatus(TournamentStatus status) { this.status = status; }
    public int getPointsWin() { return pointsWin; }
    public void setPointsWin(int pointsWin) { this.pointsWin = pointsWin; }
    public int getPointsTie() { return pointsTie; }
    public void setPointsTie(int pointsTie) { this.pointsTie = pointsTie; }
    public int getPointsNoResult() { return pointsNoResult; }
    public void setPointsNoResult(int pointsNoResult) { this.pointsNoResult = pointsNoResult; }
    public int getPointsLoss() { return pointsLoss; }
    public void setPointsLoss(int pointsLoss) { this.pointsLoss = pointsLoss; }
    public int getNumGroups() { return numGroups; }
    public void setNumGroups(int numGroups) { this.numGroups = numGroups; }
    public int getQualifyPerGroup() { return qualifyPerGroup; }
    public void setQualifyPerGroup(int qualifyPerGroup) { this.qualifyPerGroup = qualifyPerGroup; }
    public boolean isAllowSuperOver() { return allowSuperOver; }
    public void setAllowSuperOver(boolean allowSuperOver) { this.allowSuperOver = allowSuperOver; }
    public boolean isAllOutFullOversNrr() { return allOutFullOversNrr; }
    public void setAllOutFullOversNrr(boolean allOutFullOversNrr) { this.allOutFullOversNrr = allOutFullOversNrr; }
    public Long getWinnerTeamId() { return winnerTeamId; }
    public void setWinnerTeamId(Long winnerTeamId) { this.winnerTeamId = winnerTeamId; }
    public Long getRunnerUpTeamId() { return runnerUpTeamId; }
    public void setRunnerUpTeamId(Long runnerUpTeamId) { this.runnerUpTeamId = runnerUpTeamId; }
    public Long getPlayerOfTournamentId() { return playerOfTournamentId; }
    public void setPlayerOfTournamentId(Long playerOfTournamentId) { this.playerOfTournamentId = playerOfTournamentId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

