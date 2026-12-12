package com.cricmate.standings;

import java.util.List;

public final class StandingsDtos {
    private StandingsDtos() {}

    public record PointsTableRowResponse(
            Long teamId,
            String teamName,
            String teamShortName,
            String teamLogoUrl,
            String groupName,
            int position,
            int played,
            int won,
            int lost,
            int tied,
            int noResult,
            int points,
            int runsFor,
            String oversFaced,
            int runsAgainst,
            String oversBowled,
            double netRunRate,
            boolean qualified
    ) {}

    public record PointsTableGroupResponse(
            String groupName,
            List<PointsTableRowResponse> rows
    ) {}

    public record PointsTableResponse(
            Long tournamentId,
            String tournamentName,
            List<PointsTableGroupResponse> groups
    ) {}
}

