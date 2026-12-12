package com.cricmate.scorecard;

import jakarta.persistence.*;

@Entity
@Table(name = "fall_of_wickets")
public class FallOfWicket {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false)
    private Long matchId;

    @Column(name = "innings_id", nullable = false)
    private Long inningsId;

    @Column(name = "wicket_number", nullable = false)
    private int wicketNumber;

    @Column(nullable = false)
    private int score;

    @Column(name = "over_text", nullable = false, length = 15)
    private String overText;

    @Column(name = "dismissed_player_id", nullable = false)
    private Long dismissedPlayerId;

    @Column(name = "dismissed_player_name", nullable = false, length = 120)
    private String dismissedPlayerName;

    @Column(name = "delivery_id", nullable = false)
    private Long deliveryId;

    public Long getId() { return id; }
    public Long getMatchId() { return matchId; }
    public void setMatchId(Long matchId) { this.matchId = matchId; }
    public Long getInningsId() { return inningsId; }
    public void setInningsId(Long inningsId) { this.inningsId = inningsId; }
    public int getWicketNumber() { return wicketNumber; }
    public void setWicketNumber(int wicketNumber) { this.wicketNumber = wicketNumber; }
    public int getScore() { return score; }
    public void setScore(int score) { this.score = score; }
    public String getOverText() { return overText; }
    public void setOverText(String overText) { this.overText = overText; }
    public Long getDismissedPlayerId() { return dismissedPlayerId; }
    public void setDismissedPlayerId(Long dismissedPlayerId) { this.dismissedPlayerId = dismissedPlayerId; }
    public String getDismissedPlayerName() { return dismissedPlayerName; }
    public void setDismissedPlayerName(String dismissedPlayerName) { this.dismissedPlayerName = dismissedPlayerName; }
    public Long getDeliveryId() { return deliveryId; }
    public void setDeliveryId(Long deliveryId) { this.deliveryId = deliveryId; }
}

