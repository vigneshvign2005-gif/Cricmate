package com.cricmate.scoring;

import org.springframework.data.jpa.repository.JpaRepository;

import com.cricmate.scorecard.FallOfWicket;

import java.util.List;

public interface FallOfWicketRepository extends JpaRepository<FallOfWicket, Long> {
    List<FallOfWicket> findByInningsIdOrderByWicketNumberAsc(Long inningsId);
    void deleteByInningsId(Long inningsId);
}

