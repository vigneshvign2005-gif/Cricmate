package com.cricmate.players;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface TeamMemberRepository extends JpaRepository<TeamMember, Long> {
    List<TeamMember> findByTeamIdAndActiveTrue(Long teamId);
    Optional<TeamMember> findByTeamIdAndPlayerIdAndActiveTrue(Long teamId, Long playerId);
    List<TeamMember> findByPlayerIdOrderByJoinedAtDesc(Long playerId);
}

