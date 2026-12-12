package com.cricmate.registrations;

import com.cricmate.common.Enums.RegistrationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface TournamentTeamRepository extends JpaRepository<TournamentTeam, Long> {
    Optional<TournamentTeam> findByTournamentIdAndTeamId(Long tournamentId, Long teamId);
    boolean existsByTournamentIdAndTeamId(Long tournamentId, Long teamId);
    List<TournamentTeam> findByTournamentIdOrderByRegisteredAtAsc(Long tournamentId);
    List<TournamentTeam> findByTournamentIdAndRegistrationStatusOrderByRegisteredAtAsc(Long tournamentId, RegistrationStatus status);
    long countByTournamentIdAndRegistrationStatus(Long tournamentId, RegistrationStatus status);
}

