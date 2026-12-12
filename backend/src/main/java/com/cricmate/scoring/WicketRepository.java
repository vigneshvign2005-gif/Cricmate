package com.cricmate.scoring;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface WicketRepository extends JpaRepository<Wicket, Long> {
    List<Wicket> findByInningsIdOrderByWicketNumberAsc(Long inningsId);
    void deleteByInningsId(Long inningsId);
}

