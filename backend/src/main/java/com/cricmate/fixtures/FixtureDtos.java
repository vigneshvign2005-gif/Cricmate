package com.cricmate.fixtures;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;

public final class FixtureDtos {
    private FixtureDtos() {}

    public record GenerateFixturesRequest(
            LocalDate startDate,
            LocalTime defaultMatchTime,
            Integer matchesPerDay
    ) {}

    public record CreateManualFixtureRequest(
            @NotNull Long homeTeamId,
            @NotNull Long awayTeamId,
            @NotBlank String roundName,
            String groupName,
            @NotNull LocalDate matchDate,
            @NotNull LocalTime matchTime,
            String venue
    ) {}

    public record RescheduleMatchRequest(
            @NotNull LocalDate matchDate,
            @NotNull LocalTime matchTime,
            String venue
    ) {}
}

