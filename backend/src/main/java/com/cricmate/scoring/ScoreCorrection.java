package com.cricmate.scoring;

import com.cricmate.common.Enums.CorrectionActionType;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "score_corrections")
public class ScoreCorrection {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false)
    private Long matchId;

    @Column(name = "innings_id", nullable = false)
    private Long inningsId;

    @Column(name = "delivery_id")
    private Long deliveryId;

    @Enumerated(EnumType.STRING)
    @Column(name = "action_type", nullable = false, length = 30)
    private CorrectionActionType actionType;

    @Column(name = "previous_payload", columnDefinition = "TEXT")
    private String previousPayload;

    @Column(name = "new_payload", columnDefinition = "TEXT")
    private String newPayload;

    @Column(nullable = false, length = 300)
    private String reason;

    @Column(name = "corrected_by_user_id", nullable = false)
    private Long correctedByUserId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Long getMatchId() { return matchId; }
    public void setMatchId(Long matchId) { this.matchId = matchId; }
    public Long getInningsId() { return inningsId; }
    public void setInningsId(Long inningsId) { this.inningsId = inningsId; }
    public Long getDeliveryId() { return deliveryId; }
    public void setDeliveryId(Long deliveryId) { this.deliveryId = deliveryId; }
    public CorrectionActionType getActionType() { return actionType; }
    public void setActionType(CorrectionActionType actionType) { this.actionType = actionType; }
    public String getPreviousPayload() { return previousPayload; }
    public void setPreviousPayload(String previousPayload) { this.previousPayload = previousPayload; }
    public String getNewPayload() { return newPayload; }
    public void setNewPayload(String newPayload) { this.newPayload = newPayload; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public Long getCorrectedByUserId() { return correctedByUserId; }
    public void setCorrectedByUserId(Long correctedByUserId) { this.correctedByUserId = correctedByUserId; }
    public Instant getCreatedAt() { return createdAt; }
}

