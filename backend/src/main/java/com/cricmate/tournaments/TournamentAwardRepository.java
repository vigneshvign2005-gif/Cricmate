package com.cricmate.tournaments;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TournamentAwardRepository extends JpaRepository<TournamentAward, Long> {
    List<TournamentAward> findByTournamentIdOrderByIdAsc(Long tournamentId);
    void deleteByTournamentId(Long tournamentId);
}

