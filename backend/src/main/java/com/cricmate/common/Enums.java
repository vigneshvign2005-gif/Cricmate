package com.cricmate.common;

public final class Enums {
    private Enums() {}

    public enum RoleName {
        ROLE_ADMIN,
        ROLE_ORGANIZER,
        ROLE_TEAM_MANAGER,
        ROLE_SCORER,
        ROLE_VIEWER
    }

    public enum PlayerRole {
        BATSMAN,
        BOWLER,
        ALL_ROUNDER,
        WICKETKEEPER
    }

    public enum BattingStyle {
        RIGHT_HANDED,
        LEFT_HANDED
    }

    public enum TournamentFormat {
        SINGLE_ROUND_ROBIN,
        DOUBLE_ROUND_ROBIN,
        SINGLE_ELIMINATION,
        DOUBLE_ELIMINATION,
        GROUP_STAGE_KNOCKOUT
    }

    public enum TournamentStatus {
        DRAFT,
        REGISTRATION_OPEN,
        REGISTRATION_CLOSED,
        ONGOING,
        COMPLETED,
        CANCELLED
    }

    public enum BallType {
        LEATHER,
        TENNIS,
        SYNTHETIC
    }

    public enum RegistrationStatus {
        PENDING,
        APPROVED,
        REJECTED
    }

    public enum MatchStatus {
        SCHEDULED,
        LINEUP_SET,
        TOSS_DONE,
        IN_PROGRESS,
        INNINGS_BREAK,
        COMPLETED,
        TIED,
        NO_RESULT,
        ABANDONED,
        CANCELLED
    }

    public enum TossDecision {
        BAT,
        BOWL
    }

    public enum WinType {
        RUNS,
        WICKETS,
        TIE,
        SUPER_OVER,
        NO_RESULT
    }

    public enum ExtraType {
        NONE,
        WIDE,
        NO_BALL,
        BYE,
        LEG_BYE,
        PENALTY
    }

    public enum DismissalType {
        BOWLED(true),
        CAUGHT(true),
        LBW(true),
        RUN_OUT(false),
        STUMPED(true),
        HIT_WICKET(true),
        RETIRED_OUT(false),
        OBSTRUCTING_FIELD(false),
        TIMED_OUT(false),
        HANDLED_BALL(false);

        private final boolean bowlerCredited;

        DismissalType(boolean bowlerCredited) {
            this.bowlerCredited = bowlerCredited;
        }

        public boolean isBowlerCredited() {
            return bowlerCredited;
        }
    }

    public enum CorrectionActionType {
        UNDO_LAST,
        EDIT_DELIVERY,
        DELETE_DELIVERY,
        RESULT_OVERRIDE
    }

    public enum AwardType {
        CHAMPION,
        RUNNER_UP,
        PLAYER_OF_TOURNAMENT,
        BEST_BATSMAN,
        BEST_BOWLER,
        MOST_SIXES
    }
}

