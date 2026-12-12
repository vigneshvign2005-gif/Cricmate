package com.cricmate.scoring;

import com.cricmate.common.Enums.DismissalType;
import com.cricmate.common.Enums.ExtraType;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "deliveries")
public class Delivery {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false)
    private Long matchId;

    @Column(name = "innings_id", nullable = false)
    private Long inningsId;

    @Column(name = "sequence_number", nullable = false)
    private int sequenceNumber;

    @Column(name = "over_number", nullable = false)
    private int overNumber;

    @Column(name = "ball_in_over", nullable = false)
    private int ballInOver;

    @Column(name = "legal_ball_number", nullable = false)
    private int legalBallNumber;

    @Column(name = "striker_id", nullable = false)
    private Long strikerId;

    @Column(name = "non_striker_id", nullable = false)
    private Long nonStrikerId;

    @Column(name = "bowler_id", nullable = false)
    private Long bowlerId;

    @Column(name = "bat_runs", nullable = false)
    private int batRuns = 0;

    @Column(name = "extra_runs", nullable = false)
    private int extraRuns = 0;

    @Column(name = "total_runs", nullable = false)
    private int totalRuns = 0;

    @Enumerated(EnumType.STRING)
    @Column(name = "extra_type", nullable = false, length = 20)
    private ExtraType extraType = ExtraType.NONE;

    @Enumerated(EnumType.STRING)
    @Column(name = "secondary_extra_type", nullable = false, length = 20)
    private ExtraType secondaryExtraType = ExtraType.NONE;

    @Column(name = "is_legal_delivery", nullable = false)
    private boolean legalDelivery = true;

    @Column(name = "is_four", nullable = false)
    private boolean four = false;

    @Column(name = "is_six", nullable = false)
    private boolean six = false;

    @Column(name = "is_wicket", nullable = false)
    private boolean wicket = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "dismissal_type", length = 30)
    private DismissalType dismissalType;

    @Column(name = "dismissed_player_id")
    private Long dismissedPlayerId;

    @Column(name = "fielder_id")
    private Long fielderId;

    @Column(name = "bowler_credited_wicket", nullable = false)
    private boolean bowlerCreditedWicket = false;

    @Column(name = "client_delivery_id", length = 100)
    private String clientDeliveryId;

    @Column(name = "scorer_id", nullable = false)
    private Long scorerId;

    @Column(name = "is_deleted", nullable = false)
    private boolean deleted = false;

    @Column(length = 300)
    private String commentary;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Long getMatchId() { return matchId; }
    public void setMatchId(Long matchId) { this.matchId = matchId; }
    public Long getInningsId() { return inningsId; }
    public void setInningsId(Long inningsId) { this.inningsId = inningsId; }
    public int getSequenceNumber() { return sequenceNumber; }
    public void setSequenceNumber(int sequenceNumber) { this.sequenceNumber = sequenceNumber; }
    public int getOverNumber() { return overNumber; }
    public void setOverNumber(int overNumber) { this.overNumber = overNumber; }
    public int getBallInOver() { return ballInOver; }
    public void setBallInOver(int ballInOver) { this.ballInOver = ballInOver; }
    public int getLegalBallNumber() { return legalBallNumber; }
    public void setLegalBallNumber(int legalBallNumber) { this.legalBallNumber = legalBallNumber; }
    public Long getStrikerId() { return strikerId; }
    public void setStrikerId(Long strikerId) { this.strikerId = strikerId; }
    public Long getNonStrikerId() { return nonStrikerId; }
    public void setNonStrikerId(Long nonStrikerId) { this.nonStrikerId = nonStrikerId; }
    public Long getBowlerId() { return bowlerId; }
    public void setBowlerId(Long bowlerId) { this.bowlerId = bowlerId; }
    public int getBatRuns() { return batRuns; }
    public void setBatRuns(int batRuns) { this.batRuns = batRuns; }
    public int getExtraRuns() { return extraRuns; }
    public void setExtraRuns(int extraRuns) { this.extraRuns = extraRuns; }
    public int getTotalRuns() { return totalRuns; }
    public void setTotalRuns(int totalRuns) { this.totalRuns = totalRuns; }
    public ExtraType getExtraType() { return extraType; }
    public void setExtraType(ExtraType extraType) { this.extraType = extraType; }
    public ExtraType getSecondaryExtraType() { return secondaryExtraType; }
    public void setSecondaryExtraType(ExtraType secondaryExtraType) { this.secondaryExtraType = secondaryExtraType; }
    public boolean isLegalDelivery() { return legalDelivery; }
    public void setLegalDelivery(boolean legalDelivery) { this.legalDelivery = legalDelivery; }
    public boolean isFour() { return four; }
    public void setFour(boolean four) { this.four = four; }
    public boolean isSix() { return six; }
    public void setSix(boolean six) { this.six = six; }
    public boolean isWicket() { return wicket; }
    public void setWicket(boolean wicket) { this.wicket = wicket; }
    public DismissalType getDismissalType() { return dismissalType; }
    public void setDismissalType(DismissalType dismissalType) { this.dismissalType = dismissalType; }
    public Long getDismissedPlayerId() { return dismissedPlayerId; }
    public void setDismissedPlayerId(Long dismissedPlayerId) { this.dismissedPlayerId = dismissedPlayerId; }
    public Long getFielderId() { return fielderId; }
    public void setFielderId(Long fielderId) { this.fielderId = fielderId; }
    public boolean isBowlerCreditedWicket() { return bowlerCreditedWicket; }
    public void setBowlerCreditedWicket(boolean bowlerCreditedWicket) { this.bowlerCreditedWicket = bowlerCreditedWicket; }
    public String getClientDeliveryId() { return clientDeliveryId; }
    public void setClientDeliveryId(String clientDeliveryId) { this.clientDeliveryId = clientDeliveryId; }
    public Long getScorerId() { return scorerId; }
    public void setScorerId(Long scorerId) { this.scorerId = scorerId; }
    public boolean isDeleted() { return deleted; }
    public void setDeleted(boolean deleted) { this.deleted = deleted; }
    public String getCommentary() { return commentary; }
    public void setCommentary(String commentary) { this.commentary = commentary; }
    public Instant getCreatedAt() { return createdAt; }
}

