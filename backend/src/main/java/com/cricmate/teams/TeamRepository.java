package com.cricmate.teams;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface TeamRepository extends JpaRepository<Team, Long> {
    boolean existsByNameIgnoreCase(String name);
    Optional<Team> findByIdAndActiveTrue(Long id);
    Page<Team> findByActiveTrue(Pageable pageable);
    Page<Team> findByActiveTrueAndNameContainingIgnoreCase(String name, Pageable pageable);
    List<Team> findByManagerIdAndActiveTrueOrderByCreatedAtDesc(Long managerId);
}

