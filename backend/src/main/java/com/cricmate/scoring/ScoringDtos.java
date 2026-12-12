package com.cricmate.scoring;

import com.cricmate.common.Enums.CorrectionActionType;
import com.cricmate.common.Enums.DismissalType;
import com.cricmate.common.Enums.ExtraType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class ScoringDtos {
    private ScoringDtos() {}

    public record StartInningsRequest(
            Long battingTeamId,
            @NotNull Long strikerId,
            @NotNull Long nonStrikerId,
            @NotNull Long bowlerId
    ) {}

    public record SetActivePlayersRequest(
            Long strikerId,
            Long nonStrikerId,
            Long bowlerId
    ) {}

    public record RecordDeliveryRequest(
            Long strikerId,
            Long nonStrikerId,
            Long bowlerId,
            @Min(0) int batRuns,
            @Min(0) int extraRuns,
            ExtraType extraType,
            ExtraType secondaryExtraType,
            boolean wicket,
            DismissalType dismissalType,
            Long dismissedPlayerId,
            Long fielderId,
            Long nextBatterId,
            Long nextBowlerId,
            String clientDeliveryId,
            @Size(max = 300) String commentary
    ) {}

    public record UndoDeliveryRequest(
            @Size(max = 300) String reason
    ) {}

    public record CorrectDeliveryRequest(
            @NotNull Long deliveryId,
            @NotBlank @Size(max = 300) String reason,
            boolean deleteDelivery,
            @Min(0) int batRuns,
            @Min(0) int extraRuns,
            ExtraType extraType,
            ExtraType secondaryExtraType,
            boolean wicket,
            DismissalType dismissalType,
            Long dismissedPlayerId,
            Long fielderId
    ) {}

    public record ScoreCorrectionResponse(
            Long id,
            Long matchId,
            Long inningsId,
            Long deliveryId,
            CorrectionActionType actionType,
            String previousPayload,
            String newPayload,
            String reason,
            Long correctedByUserId,
            String correctedByName,
            Instant createdAt
    ) {}
}

