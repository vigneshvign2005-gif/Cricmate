package com.cricmate.scoring;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PartnershipRepository extends JpaRepository<Partnership, Long> {
    List<Partnership> findByInningsIdOrderByWicketNumberAsc(Long inningsId);
    void deleteByInningsId(Long inningsId);
}

