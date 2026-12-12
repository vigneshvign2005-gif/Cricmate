# CricMate REST & WebSocket API Documentation

Base URL (Node.js + Express backend & HTML5 frontend): `http://localhost:5000/api`
Health Check: `GET /api/health` -> `{"status":"UP","application":"CricMate"}`
WebSocket (Socket.IO): `http://localhost:5000` (emit `join-match` with `matchId`, listen on `scorecard:update`)

Spring Boot Alternate Backend: `http://localhost:8080/api` | Swagger UI: `http://localhost:8080/swagger-ui.html` | OpenAPI JSON: `http://localhost:8080/v3/api-docs`

All responses are wrapped in:
```json
{
  "success": true,
  "message": "Success",
  "data": { ... },
  "timestamp": "2026-12-03T15:00:00Z"
}
```

## 1. Authentication (`/api/auth`)
- `POST /api/auth/register` — Register user (`fullName`, `email`, `password`, `phone`, `role`: `ROLE_VIEWER`, `ROLE_TEAM_MANAGER`, `ROLE_ORGANIZER`, `ROLE_SCORER`). Rejects `ROLE_ADMIN` self-registration and duplicate emails.
- `POST /api/auth/login` — Authenticate with `email` + `password`; returns `accessToken`, `refreshToken`, and `user`.
- `POST /api/auth/refresh` — Rotate `refreshToken` and obtain fresh `accessToken` + `refreshToken`.
- `POST /api/auth/logout` — Revoke refresh token(s).
- `POST /api/auth/forgot-password` — Issue time-limited reset token.
- `POST /api/auth/reset-password` — Reset password using valid token.

## 2. Users (`/api/users`)
- `GET /api/users/me` — Get current user profile.
- `PUT /api/users/me` — Update current user profile.
- `GET /api/users` (`ROLE_ADMIN`) — Paginated user list with search.
- `GET /api/users/by-role/{roleName}` (`ROLE_ADMIN`, `ROLE_ORGANIZER`) — Active users holding role.
- `PUT /api/users/{id}/roles` (`ROLE_ADMIN`) — Assign roles.
- `PUT /api/users/{id}/status` (`ROLE_ADMIN`) — Activate/deactivate account.

## 3. Teams (`/api/teams`) & Players (`/api/players`)
- `POST /api/teams` (`ADMIN`, `TEAM_MANAGER`, `ORGANIZER`) — Create team.
- `GET /api/teams?search=&mine=false&page=0&size=20` — List active teams.
- `GET /api/teams/{id}` — Team details + active squad.
- `PUT /api/teams/{id}` — Update team details + captain/vice-captain.
- `PUT /api/teams/{id}/leadership` — Assign captain & vice-captain.
- `DELETE /api/teams/{id}` — Soft-deactivate team preserving historical match records.
- `POST /api/teams/{teamId}/players` — Add player to team.
- `GET /api/teams/{teamId}/players` — List team's active players.
- `GET /api/players/{id}` — Get player profile.
- `PUT /api/players/{id}` — Update player details.
- `DELETE /api/players/{id}` — Remove player from current team preserving historical stats.
- `POST /api/players/{id}/transfer` — Transfer player to another team preserving historical stats.
- `GET /api/players/{id}/statistics` — Career batting & bowling statistics.

## 4. Tournaments & Registrations (`/api/tournaments`)
- `POST /api/tournaments` (`ADMIN`, `ORGANIZER`) — Create tournament (`SINGLE_ROUND_ROBIN`, `DOUBLE_ROUND_ROBIN`, `SINGLE_ELIMINATION`, `DOUBLE_ELIMINATION`, `GROUP_STAGE_KNOCKOUT`).
- `GET /api/tournaments?status=&search=&page=0&size=20` — List tournaments.
- `GET /api/tournaments/{id}` — Tournament details & awards.
- `PUT /api/tournaments/{id}` — Update tournament rules & dates.
- `DELETE /api/tournaments/{id}` — Delete `DRAFT` tournament.
- `POST /api/tournaments/{id}/open-registration` / `close-registration` — Toggle registration window.
- `GET /api/tournaments/{id}/registrations/eligible-preview?teamId=` — Preview existing MySQL players for a team.
- `POST /api/tournaments/{id}/registrations` — Submit team + squad snapshot (`tournament_teams` + `tournament_squads`).
- `GET /api/tournaments/{id}/teams?status=` — List registered teams & squads.
- `GET /api/tournaments/{id}/teams/{teamId}/squad` — Eligible tournament squad.
- `POST /api/tournaments/{id}/registrations/{registrationId}/approve` (`ADMIN`, `ORGANIZER`)
- `POST /api/tournaments/{id}/registrations/{registrationId}/reject` (`ADMIN`, `ORGANIZER`)
- `GET /api/tournaments/{id}/awards` — Champion, runner-up, MVP, best batsman/bowler/most sixes.

## 5. Fixtures, Lineups & Matches (`/api/matches`)
- `POST /api/tournaments/{id}/fixtures/generate` (`ADMIN`, `ORGANIZER`) — Generate fixtures from `APPROVED` teams.
- `POST /api/tournaments/{id}/fixtures` (`ADMIN`, `ORGANIZER`) — Create manual fixture with overlap check.
- `GET /api/tournaments/{id}/fixtures` — List tournament fixtures.
- `POST /api/tournaments/{id}/fixtures/advance-knockouts` — Populate knockouts from completed group standings.
- `GET /api/matches/{id}` — Match details & lineups.
- `PUT /api/matches/{id}/schedule` — Reschedule with team overlap prevention.
- `POST /api/matches/{id}/cancel` — Cancel match.
- `PUT /api/matches/{id}/scorer` — Assign official scorer.
- `GET /api/matches/assigned` (`SCORER`, `ADMIN`) — Matches assigned to logged-in scorer.
- `GET /api/matches/{id}/eligible-players` — Load approved tournament squads for both teams.
- `POST /api/matches/{id}/playing-xi` — Save & validate Playing XI, substitutes, captain, wicketkeeper.
- `POST /api/matches/{id}/toss` — Record toss winner and decision (`BAT` / `BOWL`).

## 6. Live Scoring, Scorecards & WebSockets
- `POST /api/matches/{id}/innings` — Start Innings 1 or 2.
- `PUT /api/innings/{id}/active-players` — Update striker, non-striker, or bowler.
- `POST /api/innings/{id}/deliveries` — Record ball-by-ball delivery (idempotent via `clientDeliveryId`).
- `POST /api/innings/{id}/undo` — Audited undo of last delivery + full recalculation.
- `POST /api/innings/{id}/corrections` — Audited edit/delete of earlier delivery + full recalculation.
- `POST /api/matches/{id}/super-over` — Start Super Over for `TIED` match.
- `GET /api/matches/{id}/corrections` — View score correction audit log.
- `GET /api/matches/{id}/live` & `GET /api/matches/{id}/scorecard` — Full scorecard snapshot.
- **WebSocket STOMP Endpoint**: `ws://<host>:8080/ws`
  - Connect Header: `Authorization: Bearer <accessToken>`
  - Subscribe Topic: `/topic/matches/{matchId}/live` (receives updated `MatchScorecardResponse` on every delivery, undo, and correction).

## 7. Standings, Leaderboards, History & Notifications
- `GET /api/tournaments/{id}/points-table` — Group/league points table and NRR.
- `GET /api/tournaments/{id}/leaderboard` — Top run scorers, wicket takers, strike rates, economies, sixes, fours, MVP.
- `GET /api/matches/live` — Live & upcoming matches feed.
- `GET /api/matches/history?tournamentId=&page=0&size=20` — Completed match history.
- `GET /api/matches/{id}/history` — Historical scorecard & authorized correction audit trail.
- `GET /api/notifications`, `GET /api/notifications/unread-count`, `PUT /api/notifications/{id}/read`, `PUT /api/notifications/read-all`.
