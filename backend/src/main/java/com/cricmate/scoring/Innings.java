package com.cricmate.scoring;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "innings")
public class Innings {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false)
    private Long matchId;

    @Column(name = "innings_number", nullable = false)
    private int inningsNumber;

    @Column(name = "batting_team_id", nullable = false)
    private Long battingTeamId;

    @Column(name = "bowling_team_id", nullable = false)
    private Long bowlingTeamId;

    @Column(name = "total_runs", nullable = false)
    private int totalRuns = 0;

    @Column(name = "total_wickets", nullable = false)
    private int totalWickets = 0;

    @Column(name = "legal_balls", nullable = false)
    private int legalBalls = 0;

    @Column(name = "overs_completed_text", nullable = false, length = 15)
    private String oversCompletedText = "0.0";

    @Column(name = "extras_total", nullable = false)
    private int extrasTotal = 0;

    @Column(nullable = false)
    private int wides = 0;

    @Column(name = "no_balls", nullable = false)
    private int noBalls = 0;

    @Column(nullable = false)
    private int byes = 0;

    @Column(name = "leg_byes", nullable = false)
    private int legByes = 0;

    @Column(name = "penalty_runs", nullable = false)
    private int penaltyRuns = 0;

    @Column(name = "target_runs")
    private Integer targetRuns;

    @Column(name = "is_completed", nullable = false)
    private boolean completed = false;

    @Column(name = "is_all_out", nullable = false)
    private boolean allOut = false;

    @Column(name = "current_striker_id")
    private Long currentStrikerId;

    @Column(name = "current_non_striker_id")
    private Long currentNonStrikerId;

    @Column(name = "current_bowler_id")
    private Long currentBowlerId;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt = Instant.now();

    @Column(name = "completed_at")
    private Instant completedAt;

    public Long getId() { return id; }
    public Long getMatchId() { return matchId; }
    public void setMatchId(Long matchId) { this.matchId = matchId; }
    public int getInningsNumber() { return inningsNumber; }
    public void setInningsNumber(int inningsNumber) { this.inningsNumber = inningsNumber; }
    public Long getBattingTeamId() { return battingTeamId; }
    public void setBattingTeamId(Long battingTeamId) { this.battingTeamId = battingTeamId; }
    public Long getBowlingTeamId() { return bowlingTeamId; }
    public void setBowlingTeamId(Long bowlingTeamId) { this.bowlingTeamId = bowlingTeamId; }
    public int getTotalRuns() { return totalRuns; }
    public void setTotalRuns(int totalRuns) { this.totalRuns = totalRuns; }
    public int getTotalWickets() { return totalWickets; }
    public void setTotalWickets(int totalWickets) { this.totalWickets = totalWickets; }
    public int getLegalBalls() { return legalBalls; }
    public void setLegalBalls(int legalBalls) { this.legalBalls = legalBalls; }
    public String getOversCompletedText() { return oversCompletedText; }
    public void setOversCompletedText(String oversCompletedText) { this.oversCompletedText = oversCompletedText; }
    public int getExtrasTotal() { return extrasTotal; }
    public void setExtrasTotal(int extrasTotal) { this.extrasTotal = extrasTotal; }
    public int getWides() { return wides; }
    public void setWides(int wides) { this.wides = wides; }
    public int getNoBalls() { return noBalls; }
    public void setNoBalls(int noBalls) { this.noBalls = noBalls; }
    public int getByes() { return byes; }
    public void setByes(int byes) { this.byes = byes; }
    public int getLegByes() { return legByes; }
    public void setLegByes(int legByes) { this.legByes = legByes; }
    public int getPenaltyRuns() { return penaltyRuns; }
    public void setPenaltyRuns(int penaltyRuns) { this.penaltyRuns = penaltyRuns; }
    public Integer getTargetRuns() { return targetRuns; }
    public void setTargetRuns(Integer targetRuns) { this.targetRuns = targetRuns; }
    public boolean isCompleted() { return completed; }
    public void setCompleted(boolean completed) { this.completed = completed; }
    public boolean isAllOut() { return allOut; }
    public void setAllOut(boolean allOut) { this.allOut = allOut; }
    public Long getCurrentStrikerId() { return currentStrikerId; }
    public void setCurrentStrikerId(Long currentStrikerId) { this.currentStrikerId = currentStrikerId; }
    public Long getCurrentNonStrikerId() { return currentNonStrikerId; }
    public void setCurrentNonStrikerId(Long currentNonStrikerId) { this.currentNonStrikerId = currentNonStrikerId; }
    public Long getCurrentBowlerId() { return currentBowlerId; }
    public void setCurrentBowlerId(Long currentBowlerId) { this.currentBowlerId = currentBowlerId; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}

