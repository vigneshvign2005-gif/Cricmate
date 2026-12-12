package com.cricmate.players;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface PlayerRepository extends JpaRepository<Player, Long> {
    List<Player> findByCurrentTeamIdAndActiveTrueOrderByFullNameAsc(Long teamId);
    Optional<Player> findByCurrentTeamIdAndJerseyNumberAndActiveTrue(Long teamId, Integer jerseyNumber);
    long countByCurrentTeamIdAndActiveTrue(Long teamId);
}

