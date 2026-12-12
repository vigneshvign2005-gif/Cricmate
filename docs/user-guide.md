# CricMate User Guide

## User Roles
- **ADMIN**: Full platform oversight, role assignment, account activation.
- **ORGANIZER**: Create tournaments, open/close registrations, approve/reject teams, generate/reschedule fixtures.
- **TEAM MANAGER**: Create teams, add/edit/transfer/remove players, assign captain/vice-captain, submit tournament registrations.
- **SCORER**: Select Playing XI, record toss, run live ball-by-ball scoring, undo/correct deliveries with audit reasons.
- **VIEWER**: Follow live scorecards, points tables, leaderboards, and match history.

## Core Workflow
1. **Create Team & Players**: Team Manager creates a team (e.g., *Chennai Kings*) and adds 11–18 players.
2. **Create Tournament**: Organizer creates a tournament and selects format (`Single/Double Round Robin`, `Single/Double Elimination`, or `Group Stage + Knockout`).
3. **Register Team**: Team Manager opens the tournament, taps **Register Team**, reviews the automatically loaded existing players from MySQL, and submits.
4. **Approve & Generate Fixtures**: Organizer approves teams under **Registered Teams**, then taps **Generate Fixtures**.
5. **Playing XI & Toss**: Scorer opens a fixture, picks up to 11 eligible tournament squad players per team, and records the toss.
6. **Live Scoring**: Scorer starts Innings 1, selects openers and bowler, and records runs, extras (`Wide`, `No Ball`, `Bye`, `Leg Bye`, `Penalty`), and wickets using the one-hand keypad. Offline balls queue locally and sync automatically when reconnected.
7. **Standings, Leaderboards & Winner Announcement**: On match completion, points table, Net Run Rate, player career stats, tournament leaderboards, knockout advancement, and final winner awards update automatically.
