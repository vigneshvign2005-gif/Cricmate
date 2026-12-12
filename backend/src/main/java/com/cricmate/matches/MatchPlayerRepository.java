package com.cricmate.matches;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface MatchPlayerRepository extends JpaRepository<MatchPlayer, Long> {
    List<MatchPlayer> findByMatchIdAndTeamIdOrderByBattingOrderAscPlayerNameSnapshotAsc(Long matchId, Long teamId);
    List<MatchPlayer> findByMatchIdAndTeamIdAndPlayingXiTrueOrderByBattingOrderAscPlayerNameSnapshotAsc(Long matchId, Long teamId);
    List<MatchPlayer> findByMatchIdOrderByTeamIdAscBattingOrderAsc(Long matchId);
    Optional<MatchPlayer> findByMatchIdAndPlayerId(Long matchId, Long playerId);
    void deleteByMatchIdAndTeamId(Long matchId, Long teamId);
}

