package com.cricmate.scoring;

import jakarta.persistence.*;

@Entity
@Table(name = "partnerships")
public class Partnership {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false)
    private Long matchId;

    @Column(name = "innings_id", nullable = false)
    private Long inningsId;

    @Column(name = "wicket_number", nullable = false)
    private int wicketNumber;

    @Column(name = "batter1_id", nullable = false)
    private Long batter1Id;

    @Column(name = "batter2_id", nullable = false)
    private Long batter2Id;

    @Column(name = "batter1_runs", nullable = false)
    private int batter1Runs = 0;

    @Column(name = "batter1_balls", nullable = false)
    private int batter1Balls = 0;

    @Column(name = "batter2_runs", nullable = false)
    private int batter2Runs = 0;

    @Column(name = "batter2_balls", nullable = false)
    private int batter2Balls = 0;

    @Column(nullable = false)
    private int extras = 0;

    @Column(name = "total_runs", nullable = false)
    private int totalRuns = 0;

    @Column(name = "total_balls", nullable = false)
    private int totalBalls = 0;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    public Long getId() { return id; }
    public Long getMatchId() { return matchId; }
    public void setMatchId(Long matchId) { this.matchId = matchId; }
    public Long getInningsId() { return inningsId; }
    public void setInningsId(Long inningsId) { this.inningsId = inningsId; }
    public int getWicketNumber() { return wicketNumber; }
    public void setWicketNumber(int wicketNumber) { this.wicketNumber = wicketNumber; }
    public Long getBatter1Id() { return batter1Id; }
    public void setBatter1Id(Long batter1Id) { this.batter1Id = batter1Id; }
    public Long getBatter2Id() { return batter2Id; }
    public void setBatter2Id(Long batter2Id) { this.batter2Id = batter2Id; }
    public int getBatter1Runs() { return batter1Runs; }
    public void setBatter1Runs(int batter1Runs) { this.batter1Runs = batter1Runs; }
    public int getBatter1Balls() { return batter1Balls; }
    public void setBatter1Balls(int batter1Balls) { this.batter1Balls = batter1Balls; }
    public int getBatter2Runs() { return batter2Runs; }
    public void setBatter2Runs(int batter2Runs) { this.batter2Runs = batter2Runs; }
    public int getBatter2Balls() { return batter2Balls; }
    public void setBatter2Balls(int batter2Balls) { this.batter2Balls = batter2Balls; }
    public int getExtras() { return extras; }
    public void setExtras(int extras) { this.extras = extras; }
    public int getTotalRuns() { return totalRuns; }
    public void setTotalRuns(int totalRuns) { this.totalRuns = totalRuns; }
    public int getTotalBalls() { return totalBalls; }
    public void setTotalBalls(int totalBalls) { this.totalBalls = totalBalls; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}

