package com.cricmate.matches;

import com.cricmate.common.Enums.BattingStyle;
import com.cricmate.common.Enums.PlayerRole;
import jakarta.persistence.*;

@Entity
@Table(name = "match_players")
public class MatchPlayer {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false)
    private Long matchId;

    @Column(name = "team_id", nullable = false)
    private Long teamId;

    @Column(name = "player_id", nullable = false)
    private Long playerId;

    @Column(name = "tournament_squad_id", nullable = false)
    private Long tournamentSquadId;

    @Column(name = "player_name_snapshot", nullable = false, length = 120)
    private String playerNameSnapshot;

    @Enumerated(EnumType.STRING)
    @Column(name = "player_role_snapshot", nullable = false, length = 30)
    private PlayerRole playerRoleSnapshot;

    @Enumerated(EnumType.STRING)
    @Column(name = "batting_style_snapshot", nullable = false, length = 30)
    private BattingStyle battingStyleSnapshot;

    @Column(name = "bowling_style_snapshot", length = 50)
    private String bowlingStyleSnapshot;

    @Column(name = "is_playing_xi", nullable = false)
    private boolean playingXi = true;

    @Column(name = "is_substitute", nullable = false)
    private boolean substitute = false;

    @Column(name = "is_captain", nullable = false)
    private boolean captain = false;

    @Column(name = "is_wicketkeeper", nullable = false)
    private boolean wicketkeeper = false;

    @Column(name = "batting_order")
    private Integer battingOrder;

    public Long getId() { return id; }
    public Long getMatchId() { return matchId; }
    public void setMatchId(Long matchId) { this.matchId = matchId; }
    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }
    public Long getPlayerId() { return playerId; }
    public void setPlayerId(Long playerId) { this.playerId = playerId; }
    public Long getTournamentSquadId() { return tournamentSquadId; }
    public void setTournamentSquadId(Long tournamentSquadId) { this.tournamentSquadId = tournamentSquadId; }
    public String getPlayerNameSnapshot() { return playerNameSnapshot; }
    public void setPlayerNameSnapshot(String playerNameSnapshot) { this.playerNameSnapshot = playerNameSnapshot; }
    public PlayerRole getPlayerRoleSnapshot() { return playerRoleSnapshot; }
    public void setPlayerRoleSnapshot(PlayerRole playerRoleSnapshot) { this.playerRoleSnapshot = playerRoleSnapshot; }
    public BattingStyle getBattingStyleSnapshot() { return battingStyleSnapshot; }
    public void setBattingStyleSnapshot(BattingStyle battingStyleSnapshot) { this.battingStyleSnapshot = battingStyleSnapshot; }
    public String getBowlingStyleSnapshot() { return bowlingStyleSnapshot; }
    public void setBowlingStyleSnapshot(String bowlingStyleSnapshot) { this.bowlingStyleSnapshot = bowlingStyleSnapshot; }
    public boolean isPlayingXi() { return playingXi; }
    public void setPlayingXi(boolean playingXi) { this.playingXi = playingXi; }
    public boolean isSubstitute() { return substitute; }
    public void setSubstitute(boolean substitute) { this.substitute = substitute; }
    public boolean isCaptain() { return captain; }
    public void setCaptain(boolean captain) { this.captain = captain; }
    public boolean isWicketkeeper() { return wicketkeeper; }
    public void setWicketkeeper(boolean wicketkeeper) { this.wicketkeeper = wicketkeeper; }
    public Integer getBattingOrder() { return battingOrder; }
    public void setBattingOrder(Integer battingOrder) { this.battingOrder = battingOrder; }
}

