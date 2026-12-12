package com.cricmate.tournaments;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.ApiResponse;
import com.cricmate.common.Enums.TournamentStatus;
import com.cricmate.common.PageResponse;
import com.cricmate.tournaments.TournamentDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tournaments")
@Tag(name = "Tournaments", description = "Tournament lifecycle, formats, rules, and awards")
public class TournamentController {
    private final TournamentService tournamentService;

    public TournamentController(TournamentService tournamentService) {
        this.tournamentService = tournamentService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Create a new tournament")
    public ResponseEntity<ApiResponse<TournamentResponse>> create(@Valid @RequestBody CreateTournamentRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tournament created",
                        tournamentService.createTournament(SecurityUtils.currentUserId(), req)));
    }

    @GetMapping
    @Operation(summary = "List tournaments")
    public ResponseEntity<ApiResponse<PageResponse<TournamentResponse>>> list(
            @RequestParam(required = false) TournamentStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                tournamentService.listTournaments(status, search, PageRequest.of(page, size, Sort.by("id").descending()))));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get tournament details")
    public ResponseEntity<ApiResponse<TournamentResponse>> get(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(tournamentService.getTournament(id)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Update tournament details and rules")
    public ResponseEntity<ApiResponse<TournamentResponse>> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateTournamentRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Tournament updated",
                tournamentService.updateTournament(SecurityUtils.currentUserId(), id, req)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Delete a DRAFT tournament")
    public ResponseEntity<ApiResponse<Void>> deleteDraft(@PathVariable Long id) {
        tournamentService.deleteDraftTournament(SecurityUtils.currentUserId(), id);
        return ResponseEntity.ok(ApiResponse.ok("Draft tournament deleted", null));
    }

    @PostMapping("/{id}/open-registration")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Open team registrations for a tournament")
    public ResponseEntity<ApiResponse<TournamentResponse>> openRegistration(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok("Registrations opened",
                tournamentService.updateStatus(SecurityUtils.currentUserId(), id, TournamentStatus.REGISTRATION_OPEN)));
    }

    @PostMapping("/{id}/close-registration")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "Close team registrations for a tournament")
    public ResponseEntity<ApiResponse<TournamentResponse>> closeRegistration(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok("Registrations closed",
                tournamentService.updateStatus(SecurityUtils.currentUserId(), id, TournamentStatus.REGISTRATION_CLOSED)));
    }

    @GetMapping("/{id}/awards")
    @Operation(summary = "Get tournament awards and winner announcement details")
    public ResponseEntity<ApiResponse<List<AwardResponse>>> awards(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(tournamentService.getAwards(id)));
    }
}

