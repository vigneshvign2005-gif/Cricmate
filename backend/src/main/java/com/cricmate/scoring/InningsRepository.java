package com.cricmate.scoring;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface InningsRepository extends JpaRepository<Innings, Long> {
    List<Innings> findByMatchIdOrderByInningsNumberAsc(Long matchId);
    Optional<Innings> findByMatchIdAndInningsNumber(Long matchId, int inningsNumber);
}

