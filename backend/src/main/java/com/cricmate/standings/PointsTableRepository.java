package com.cricmate.standings;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface PointsTableRepository extends JpaRepository<PointsTable, Long> {
    List<PointsTable> findByTournamentIdOrderByGroupNameAscPointsDescNetRunRateDesc(Long tournamentId);
    Optional<PointsTable> findByTournamentIdAndTeamId(Long tournamentId, Long teamId);
    void deleteByTournamentId(Long tournamentId);
}

