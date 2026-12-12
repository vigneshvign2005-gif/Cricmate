package com.cricmate.scoring;

import com.cricmate.common.Enums.DismissalType;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "wickets")
public class Wicket {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false)
    private Long matchId;

    @Column(name = "innings_id", nullable = false)
    private Long inningsId;

    @Column(name = "delivery_id", nullable = false)
    private Long deliveryId;

    @Column(name = "wicket_number", nullable = false)
    private int wicketNumber;

    @Column(name = "dismissed_player_id", nullable = false)
    private Long dismissedPlayerId;

    @Column(name = "bowler_id", nullable = false)
    private Long bowlerId;

    @Column(name = "fielder_id")
    private Long fielderId;

    @Enumerated(EnumType.STRING)
    @Column(name = "dismissal_type", nullable = false, length = 30)
    private DismissalType dismissalType;

    @Column(name = "bowler_credited", nullable = false)
    private boolean bowlerCredited = true;

    @Column(name = "team_score_at_wicket", nullable = false)
    private int teamScoreAtWicket;

    @Column(name = "over_at_wicket", nullable = false, length = 15)
    private String overAtWicket;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Long getMatchId() { return matchId; }
    public void setMatchId(Long matchId) { this.matchId = matchId; }
    public Long getInningsId() { return inningsId; }
    public void setInningsId(Long inningsId) { this.inningsId = inningsId; }
    public Long getDeliveryId() { return deliveryId; }
    public void setDeliveryId(Long deliveryId) { this.deliveryId = deliveryId; }
    public int getWicketNumber() { return wicketNumber; }
    public void setWicketNumber(int wicketNumber) { this.wicketNumber = wicketNumber; }
    public Long getDismissedPlayerId() { return dismissedPlayerId; }
    public void setDismissedPlayerId(Long dismissedPlayerId) { this.dismissedPlayerId = dismissedPlayerId; }
    public Long getBowlerId() { return bowlerId; }
    public void setBowlerId(Long bowlerId) { this.bowlerId = bowlerId; }
    public Long getFielderId() { return fielderId; }
    public void setFielderId(Long fielderId) { this.fielderId = fielderId; }
    public DismissalType getDismissalType() { return dismissalType; }
    public void setDismissalType(DismissalType dismissalType) { this.dismissalType = dismissalType; }
    public boolean isBowlerCredited() { return bowlerCredited; }
    public void setBowlerCredited(boolean bowlerCredited) { this.bowlerCredited = bowlerCredited; }
    public int getTeamScoreAtWicket() { return teamScoreAtWicket; }
    public void setTeamScoreAtWicket(int teamScoreAtWicket) { this.teamScoreAtWicket = teamScoreAtWicket; }
    public String getOverAtWicket() { return overAtWicket; }
    public void setOverAtWicket(String overAtWicket) { this.overAtWicket = overAtWicket; }
    public Instant getCreatedAt() { return createdAt; }
}

