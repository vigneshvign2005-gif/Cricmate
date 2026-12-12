package com.cricmate.scoring;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ScoreCorrectionRepository extends JpaRepository<ScoreCorrection, Long> {
    List<ScoreCorrection> findByMatchIdOrderByCreatedAtDesc(Long matchId);
}

