# CricMate Database ER Diagram

```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned
    users ||--o{ refresh_tokens : owns
    users ||--o{ password_reset_tokens : requests
    users ||--o{ teams : manages
    users ||--o{ tournaments : organizes
    users ||--o{ matches : scores
    users ||--o{ notifications : receives
    users ||--o{ audit_logs : triggers

    teams ||--o{ players : current_roster
    teams ||--o{ team_members : membership_history
    players ||--o{ team_members : belongs_to

    tournaments ||--o{ tournament_teams : registers
    teams ||--o{ tournament_teams : enters
    tournament_teams ||--o{ tournament_squads : locks_squad
    players ||--o{ tournament_squads : snapshot_member

    tournaments ||--o{ matches : schedules
    teams ||--o{ matches : home_or_away
    matches ||--o{ match_players : playing_xi
    tournament_squads ||--o{ match_players : sourced_from

    matches ||--o{ innings : contains
    innings ||--o{ deliveries : ball_by_ball
    deliveries ||--o| wickets : records
    innings ||--o{ fall_of_wickets : tracks
    innings ||--o{ partnerships : aggregates
    innings ||--o{ score_corrections : audits

    tournaments ||--o{ points_table : ranks
    teams ||--o{ points_table : ranked_in
    matches ||--o{ player_match_statistics : computes
    players ||--o{ player_match_statistics : accumulates
    tournaments ||--o{ tournament_awards : grants
```

## Key Relational Guarantees
1. **Team -> Players -> Tournament Squad -> Match Lineup -> Scorecard**:
   - `players.current_team_id` and `team_members` track current and historical roster membership.
   - When a team registers in `tournament_teams`, `tournament_squads` captures both `player_id` FK and immutable snapshot fields (`player_name_snapshot`, `player_role_snapshot`, `jersey_number_snapshot`).
   - When Playing XI is selected in `match_players`, it references `tournament_squad_id` and `player_id` with `UNIQUE (match_id, player_id)` preventing a player from appearing for both teams.
   - `deliveries` and `player_match_statistics` reference `player_id` and `match_id`, so transferring or removing a player from a current team never corrupts or deletes historical match records.
2. **Idempotent Scoring**:
   - `deliveries` enforces `UNIQUE (innings_id, client_delivery_id)` so offline queue retries and reconnects never create duplicate deliveries.
3. **Audited Corrections**:
   - Corrections and undos write immutable rows into `score_corrections` and `audit_logs`, and deterministically recompute `innings`, `wickets`, `fall_of_wickets`, `partnerships`, and `player_match_statistics` inside a single database transaction.

