package com.cricmate.statistics;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PlayerMatchStatisticRepository extends JpaRepository<PlayerMatchStatistic, Long> {
    List<PlayerMatchStatistic> findByMatchIdAndInningsNumber(Long matchId, int inningsNumber);
    List<PlayerMatchStatistic> findByMatchId(Long matchId);
    List<PlayerMatchStatistic> findByTournamentId(Long tournamentId);
    List<PlayerMatchStatistic> findByPlayerId(Long playerId);
    void deleteByMatchIdAndInningsNumber(Long matchId, int inningsNumber);
}

