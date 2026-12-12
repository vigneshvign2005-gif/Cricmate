package com.cricmate.standings;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "points_table")
public class PointsTable {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tournament_id", nullable = false)
    private Long tournamentId;

    @Column(name = "team_id", nullable = false)
    private Long teamId;

    @Column(name = "group_name", length = 30)
    private String groupName;

    @Column(nullable = false)
    private int played = 0;

    @Column(nullable = false)
    private int won = 0;

    @Column(nullable = false)
    private int lost = 0;

    @Column(nullable = false)
    private int tied = 0;

    @Column(name = "no_result", nullable = false)
    private int noResult = 0;

    @Column(nullable = false)
    private int points = 0;

    @Column(name = "runs_for", nullable = false)
    private int runsFor = 0;

    @Column(name = "balls_faced", nullable = false)
    private int ballsFaced = 0;

    @Column(name = "runs_against", nullable = false)
    private int runsAgainst = 0;

    @Column(name = "balls_bowled", nullable = false)
    private int ballsBowled = 0;

    @Column(name = "net_run_rate", nullable = false)
    private double netRunRate = 0.0;

    @Column(nullable = false)
    private boolean qualified = false;

    @Column(nullable = false)
    private int position = 0;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getTournamentId() { return tournamentId; }
    public void setTournamentId(Long tournamentId) { this.tournamentId = tournamentId; }
    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }
    public String getGroupName() { return groupName; }
    public void setGroupName(String groupName) { this.groupName = groupName; }
    public int getPlayed() { return played; }
    public void setPlayed(int played) { this.played = played; }
    public int getWon() { return won; }
    public void setWon(int won) { this.won = won; }
    public int getLost() { return lost; }
    public void setLost(int lost) { this.lost = lost; }
    public int getTied() { return tied; }
    public void setTied(int tied) { this.tied = tied; }
    public int getNoResult() { return noResult; }
    public void setNoResult(int noResult) { this.noResult = noResult; }
    public int getPoints() { return points; }
    public void setPoints(int points) { this.points = points; }
    public int getRunsFor() { return runsFor; }
    public void setRunsFor(int runsFor) { this.runsFor = runsFor; }
    public int getBallsFaced() { return ballsFaced; }
    public void setBallsFaced(int ballsFaced) { this.ballsFaced = ballsFaced; }
    public int getRunsAgainst() { return runsAgainst; }
    public void setRunsAgainst(int runsAgainst) { this.runsAgainst = runsAgainst; }
    public int getBallsBowled() { return ballsBowled; }
    public void setBallsBowled(int ballsBowled) { this.ballsBowled = ballsBowled; }
    public double getNetRunRate() { return netRunRate; }
    public void setNetRunRate(double netRunRate) { this.netRunRate = netRunRate; }
    public boolean isQualified() { return qualified; }
    public void setQualified(boolean qualified) { this.qualified = qualified; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public Instant getUpdatedAt() { return updatedAt; }
}

