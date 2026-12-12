package com.cricmate.statistics;

import jakarta.persistence.*;

@Entity
@Table(name = "player_match_statistics")
public class PlayerMatchStatistic {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false)
    private Long matchId;

    @Column(name = "tournament_id", nullable = false)
    private Long tournamentId;

    @Column(name = "team_id", nullable = false)
    private Long teamId;

    @Column(name = "player_id", nullable = false)
    private Long playerId;

    @Column(name = "innings_number", nullable = false)
    private int inningsNumber;

    @Column(name = "runs_scored", nullable = false)
    private int runsScored = 0;

    @Column(name = "balls_faced", nullable = false)
    private int ballsFaced = 0;

    @Column(nullable = false)
    private int fours = 0;

    @Column(nullable = false)
    private int sixes = 0;

    @Column(name = "is_out", nullable = false)
    private boolean out = false;

    @Column(name = "dismissal_summary", length = 200)
    private String dismissalSummary;

    @Column(name = "batting_position")
    private Integer battingPosition;

    @Column(name = "overs_bowled_balls", nullable = false)
    private int oversBowledBalls = 0;

    @Column(nullable = false)
    private int maidens = 0;

    @Column(name = "runs_conceded", nullable = false)
    private int runsConceded = 0;

    @Column(name = "wickets_taken", nullable = false)
    private int wicketsTaken = 0;

    @Column(name = "wides_bowled", nullable = false)
    private int widesBowled = 0;

    @Column(name = "no_balls_bowled", nullable = false)
    private int noBallsBowled = 0;

    @Column(nullable = false)
    private int catches = 0;

    @Column(nullable = false)
    private int stumpings = 0;

    @Column(name = "run_outs", nullable = false)
    private int runOuts = 0;

    @Column(name = "fantasy_points", nullable = false)
    private double fantasyPoints = 0.0;

    public Long getId() { return id; }
    public Long getMatchId() { return matchId; }
    public void setMatchId(Long matchId) { this.matchId = matchId; }
    public Long getTournamentId() { return tournamentId; }
    public void setTournamentId(Long tournamentId) { this.tournamentId = tournamentId; }
    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }
    public Long getPlayerId() { return playerId; }
    public void setPlayerId(Long playerId) { this.playerId = playerId; }
    public int getInningsNumber() { return inningsNumber; }
    public void setInningsNumber(int inningsNumber) { this.inningsNumber = inningsNumber; }
    public int getRunsScored() { return runsScored; }
    public void setRunsScored(int runsScored) { this.runsScored = runsScored; }
    public int getBallsFaced() { return ballsFaced; }
    public void setBallsFaced(int ballsFaced) { this.ballsFaced = ballsFaced; }
    public int getFours() { return fours; }
    public void setFours(int fours) { this.fours = fours; }
    public int getSixes() { return sixes; }
    public void setSixes(int sixes) { this.sixes = sixes; }
    public boolean isOut() { return out; }
    public void setOut(boolean out) { this.out = out; }
    public String getDismissalSummary() { return dismissalSummary; }
    public void setDismissalSummary(String dismissalSummary) { this.dismissalSummary = dismissalSummary; }
    public Integer getBattingPosition() { return battingPosition; }
    public void setBattingPosition(Integer battingPosition) { this.battingPosition = battingPosition; }
    public int getOversBowledBalls() { return oversBowledBalls; }
    public void setOversBowledBalls(int oversBowledBalls) { this.oversBowledBalls = oversBowledBalls; }
    public int getMaidens() { return maidens; }
    public void setMaidens(int maidens) { this.maidens = maidens; }
    public int getRunsConceded() { return runsConceded; }
    public void setRunsConceded(int runsConceded) { this.runsConceded = runsConceded; }
    public int getWicketsTaken() { return wicketsTaken; }
    public void setWicketsTaken(int wicketsTaken) { this.wicketsTaken = wicketsTaken; }
    public int getWidesBowled() { return widesBowled; }
    public void setWidesBowled(int widesBowled) { this.widesBowled = widesBowled; }
    public int getNoBallsBowled() { return noBallsBowled; }
    public void setNoBallsBowled(int noBallsBowled) { this.noBallsBowled = noBallsBowled; }
    public int getCatches() { return catches; }
    public void setCatches(int catches) { this.catches = catches; }
    public int getStumpings() { return stumpings; }
    public void setStumpings(int stumpings) { this.stumpings = stumpings; }
    public int getRunOuts() { return runOuts; }
    public void setRunOuts(int runOuts) { this.runOuts = runOuts; }
    public double getFantasyPoints() { return fantasyPoints; }
    public void setFantasyPoints(double fantasyPoints) { this.fantasyPoints = fantasyPoints; }
}

