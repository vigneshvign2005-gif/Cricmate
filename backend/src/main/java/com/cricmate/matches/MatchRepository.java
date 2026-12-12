package com.cricmate.matches;

import com.cricmate.common.Enums.MatchStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public interface MatchRepository extends JpaRepository<Match, Long> {
    List<Match> findByTournamentIdOrderByMatchNumberAsc(Long tournamentId);
    List<Match> findByTournamentIdAndRoundNameOrderByMatchNumberAsc(Long tournamentId, String roundName);
    boolean existsByTournamentId(Long tournamentId);
    List<Match> findByScorerUserIdOrderByMatchDateAscMatchTimeAsc(Long scorerUserId);

    @Query("SELECT m FROM Match m WHERE m.status IN :statuses ORDER BY m.updatedAt DESC")
    Page<Match> findByStatuses(@Param("statuses") List<MatchStatus> statuses, Pageable pageable);

    @Query("SELECT m FROM Match m WHERE m.matchDate = :date AND m.matchTime = :time " +
           "AND m.status <> com.cricmate.common.Enums$MatchStatus.CANCELLED " +
           "AND (:excludeMatchId IS NULL OR m.id <> :excludeMatchId) " +
           "AND (m.homeTeamId IN :teamIds OR m.awayTeamId IN :teamIds)")
    List<Match> findOverlappingMatches(
            @Param("date") LocalDate date,
            @Param("time") LocalTime time,
            @Param("teamIds") List<Long> teamIds,
            @Param("excludeMatchId") Long excludeMatchId);
}

