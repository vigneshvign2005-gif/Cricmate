# CricMate System Architecture

## 1. High-Level Architecture

```mermaid
flowchart TB
    Mobile["React Native + Expo Android App (TypeScript)"]
    OfflineQ["Persistent Offline Scoring Queue (AsyncStorage + SecureStore)"]
    REST["Spring Boot REST API (JWT + RBAC + Validation)"]
    WS["STOMP / WebSocket Live Broker (/topic/matches/{id}/live)"]
    Engine["Cricket Rules & Recalculation Engine"]
    TournamentSvc["Tournament, Fixture & Standings Engine"]
    MySQL["MySQL 8+ (Flyway Migrations + InnoDB Transactions)"]

    Mobile --> OfflineQ
    OfflineQ --> REST
    Mobile <-->|HTTPS JSON| REST
    Mobile <-->|STOMP / WS| WS
    REST --> Engine
    REST --> TournamentSvc
    Engine --> WS
    Engine --> MySQL
    TournamentSvc --> MySQL
```

## 2. Backend Module Design (`backend/src/main/java/com/cricmate/`)
- `auth/` — Registration, BCrypt login, JWT access & refresh token rotation, logout, forgot/reset password, Spring Security filters.
- `users/` — User profile, profile image update, role assignment (`ADMIN`), user listing.
- `teams/` — Team CRUD, ownership checks, captain/vice-captain assignment, historical `team_members`.
- `players/` — Player CRUD under teams, transfer-safe history, player profile & career stats aggregation.
- `tournaments/` — Tournament CRUD, rules configuration, status lifecycle (`DRAFT` -> `REGISTRATION_OPEN` -> `REGISTRATION_CLOSED` -> `ONGOING` -> `COMPLETED`).
- `registrations/` — Team tournament registration retrieving existing `players` from MySQL, squad validation, `tournament_squads` snapshot creation, organizer approve/reject workflow.
- `fixtures/` — Round Robin (single/double), Knockout (R16/QF/SF/Final), Group Stage + Knockout fixture generators, overlap conflict checks, manual scheduling/rescheduling/cancellation, automatic next-round winner advancement.
- `matches/` — Match details, Playing XI validation & locking, toss recording, scorer assignment.
- `scoring/` — Transactional ball-by-ball engine (`deliveries`, `wickets`, `fall_of_wickets`, `partnerships`, `innings`), legal/illegal delivery rules, strike rotation, over & innings completion, target & result determination, undo, audited score corrections, idempotency (`clientDeliveryId`), WebSocket STOMP broadcasting.
- `scorecard/` — Live scorecard & full match scorecard DTO assembly from persisted deliveries, innings, FOW, partnerships, and player stats.
- `standings/` — Automatic points table & NRR calculation from completed matches (including all-out full-overs treatment), group qualification, tournament winner/runner-up/awards finalization.
- `statistics/` — Player batting/bowling career & tournament leaderboards computed from `player_match_statistics` of completed matches.
- `notifications/` — Persistent user notifications on registration approvals, match assignments, fixture updates, and tournament completion.
- `history/` — Match history search, full historical scorecards, and authorized audit/score-correction history.
- `common/` — Global exception handling, OpenAPI config, audit logging service, shared enums, and pagination wrappers.

## 3. Data Flow Guarantee
1. **Team & Player Persistence**: Managers create a `Team` and add `Player` rows (`current_team_id` + `team_members` row).
2. **Tournament Registration**: Manager selects a tournament; backend loads existing players from MySQL and persists `tournament_teams` (`PENDING`) and `tournament_squads` snapshots.
3. **Organizer Approval & Fixtures**: Organizer approves teams (`APPROVED`). Fixture generator schedules only `APPROVED` teams and initializes `points_table` entries.
4. **Playing XI & Toss**: Authorized scorer/manager selects up to `playing_xi_size` players exclusively from `tournament_squads` for that team/tournament.
5. **Live Scoring & Offline Sync**: Scorer sends deliveries with unique `clientDeliveryId`. If offline, mobile persists the delivery in `AsyncStorage` and replays sequentially on reconnect. Backend enforces idempotency, updates MySQL transactionally, and broadcasts live state over STOMP `/topic/matches/{matchId}/live`.
6. **Completion**: On match completion, backend computes `player_match_statistics`, updates `points_table` and NRR (for league/group matches), advances knockout winners into next-round fixtures, and triggers winner/awards announcement after the Final.

