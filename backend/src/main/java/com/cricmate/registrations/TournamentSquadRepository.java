package com.cricmate.registrations;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface TournamentSquadRepository extends JpaRepository<TournamentSquad, Long> {
    List<TournamentSquad> findByTournamentIdAndTeamIdAndEligibleTrueOrderByPlayerNameSnapshotAsc(Long tournamentId, Long teamId);
    List<TournamentSquad> findByTournamentTeamIdOrderByPlayerNameSnapshotAsc(Long tournamentTeamId);
    Optional<TournamentSquad> findByTournamentIdAndTeamIdAndPlayerIdAndEligibleTrue(Long tournamentId, Long teamId, Long playerId);
}

