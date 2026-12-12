package com.cricmate.matches;

import com.cricmate.common.Enums.MatchStatus;
import com.cricmate.common.Enums.TossDecision;
import com.cricmate.common.Enums.WinType;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "matches")
public class Match {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tournament_id", nullable = false)
    private Long tournamentId;

    @Column(name = "match_number", nullable = false)
    private int matchNumber;

    @Column(name = "round_name", nullable = false, length = 60)
    private String roundName;

    @Column(name = "round_order", nullable = false)
    private int roundOrder = 1;

    @Column(name = "group_name", length = 30)
    private String groupName;

    @Column(name = "bracket_slot")
    private Integer bracketSlot;

    @Column(name = "home_team_id")
    private Long homeTeamId;

    @Column(name = "away_team_id")
    private Long awayTeamId;

    @Column(name = "home_source_match_id")
    private Long homeSourceMatchId;

    @Column(name = "away_source_match_id")
    private Long awaySourceMatchId;

    @Column(name = "match_date")
    private LocalDate matchDate;

    @Column(name = "match_time")
    private LocalTime matchTime;

    @Column(nullable = false, length = 200)
    private String venue;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MatchStatus status = MatchStatus.SCHEDULED;

    @Column(name = "scorer_user_id")
    private Long scorerUserId;

    @Column(name = "toss_winner_team_id")
    private Long tossWinnerTeamId;

    @Enumerated(EnumType.STRING)
    @Column(name = "toss_decision", length = 10)
    private TossDecision tossDecision;

    @Column(name = "winner_team_id")
    private Long winnerTeamId;

    @Column(name = "result_summary", length = 255)
    private String resultSummary;

    @Column(name = "win_margin")
    private Integer winMargin;

    @Enumerated(EnumType.STRING)
    @Column(name = "win_type", length = 25)
    private WinType winType;

    @Column(name = "player_of_match_id")
    private Long playerOfMatchId;

    @Column(name = "overs_per_innings", nullable = false)
    private int oversPerInnings;

    @Column(name = "wickets_per_innings", nullable = false)
    private int wicketsPerInnings = 10;

    @Column(name = "target_runs")
    private Integer targetRuns;

    @Column(name = "is_super_over", nullable = false)
    private boolean superOver = false;

    @Column(name = "parent_match_id")
    private Long parentMatchId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getTournamentId() { return tournamentId; }
    public void setTournamentId(Long tournamentId) { this.tournamentId = tournamentId; }
    public int getMatchNumber() { return matchNumber; }
    public void setMatchNumber(int matchNumber) { this.matchNumber = matchNumber; }
    public String getRoundName() { return roundName; }
    public void setRoundName(String roundName) { this.roundName = roundName; }
    public int getRoundOrder() { return roundOrder; }
    public void setRoundOrder(int roundOrder) { this.roundOrder = roundOrder; }
    public String getGroupName() { return groupName; }
    public void setGroupName(String groupName) { this.groupName = groupName; }
    public Integer getBracketSlot() { return bracketSlot; }
    public void setBracketSlot(Integer bracketSlot) { this.bracketSlot = bracketSlot; }
    public Long getHomeTeamId() { return homeTeamId; }
    public void setHomeTeamId(Long homeTeamId) { this.homeTeamId = homeTeamId; }
    public Long getAwayTeamId() { return awayTeamId; }
    public void setAwayTeamId(Long awayTeamId) { this.awayTeamId = awayTeamId; }
    public Long getHomeSourceMatchId() { return homeSourceMatchId; }
    public void setHomeSourceMatchId(Long homeSourceMatchId) { this.homeSourceMatchId = homeSourceMatchId; }
    public Long getAwaySourceMatchId() { return awaySourceMatchId; }
    public void setAwaySourceMatchId(Long awaySourceMatchId) { this.awaySourceMatchId = awaySourceMatchId; }
    public LocalDate getMatchDate() { return matchDate; }
    public void setMatchDate(LocalDate matchDate) { this.matchDate = matchDate; }
    public LocalTime getMatchTime() { return matchTime; }
    public void setMatchTime(LocalTime matchTime) { this.matchTime = matchTime; }
    public String getVenue() { return venue; }
    public void setVenue(String venue) { this.venue = venue; }
    public MatchStatus getStatus() { return status; }
    public void setStatus(MatchStatus status) { this.status = status; }
    public Long getScorerUserId() { return scorerUserId; }
    public void setScorerUserId(Long scorerUserId) { this.scorerUserId = scorerUserId; }
    public Long getTossWinnerTeamId() { return tossWinnerTeamId; }
    public void setTossWinnerTeamId(Long tossWinnerTeamId) { this.tossWinnerTeamId = tossWinnerTeamId; }
    public TossDecision getTossDecision() { return tossDecision; }
    public void setTossDecision(TossDecision tossDecision) { this.tossDecision = tossDecision; }
    public Long getWinnerTeamId() { return winnerTeamId; }
    public void setWinnerTeamId(Long winnerTeamId) { this.winnerTeamId = winnerTeamId; }
    public String getResultSummary() { return resultSummary; }
    public void setResultSummary(String resultSummary) { this.resultSummary = resultSummary; }
    public Integer getWinMargin() { return winMargin; }
    public void setWinMargin(Integer winMargin) { this.winMargin = winMargin; }
    public WinType getWinType() { return winType; }
    public void setWinType(WinType winType) { this.winType = winType; }
    public Long getPlayerOfMatchId() { return playerOfMatchId; }
    public void setPlayerOfMatchId(Long playerOfMatchId) { this.playerOfMatchId = playerOfMatchId; }
    public int getOversPerInnings() { return oversPerInnings; }
    public void setOversPerInnings(int oversPerInnings) { this.oversPerInnings = oversPerInnings; }
    public int getWicketsPerInnings() { return wicketsPerInnings; }
    public void setWicketsPerInnings(int wicketsPerInnings) { this.wicketsPerInnings = wicketsPerInnings; }
    public Integer getTargetRuns() { return targetRuns; }
    public void setTargetRuns(Integer targetRuns) { this.targetRuns = targetRuns; }
    public boolean isSuperOver() { return superOver; }
    public void setSuperOver(boolean superOver) { this.superOver = superOver; }
    public Long getParentMatchId() { return parentMatchId; }
    public void setParentMatchId(Long parentMatchId) { this.parentMatchId = parentMatchId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

