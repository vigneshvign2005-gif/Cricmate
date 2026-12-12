# CricMate — Full-Stack Cricket Scoreboard & Tournament Management System

CricMate is a full-stack cricket scoreboard and tournament management web application built with **HTML5, CSS3, Vanilla JavaScript (Fetch API), Node.js, Express.js, Socket.IO, and MongoDB (Mongoose ODM)**.

## Tech Stack
- **Frontend**: HTML5, CSS3 (White & Green theme: `#16A34A`, `#FFFFFF`, `#F8FAFC`, `#1E293B`), Vanilla JavaScript, Fetch API, Socket.IO client
- **Backend**: Node.js, Express.js, Socket.IO, `bcryptjs`, `jsonwebtoken`, `dotenv`, `cors`, `helmet`, `express-validator`, `cookie-parser`
- **Database**: MongoDB + Mongoose ODM (MongoDB Atlas / local MongoDB)

## Project Structure
```text
CricMate/
  frontend/         # Responsive HTML5 pages, White & Green CSS3 theme, Vanilla JS controllers
  backend/          # Node.js + Express MVC API, Mongoose models, Socket.IO live updates, tests
  docs/             # architecture.md, api-documentation.md, setup-guide.md
  README.md
```

## Key Frontend Pages
- `index.html`, `login.html`, `register.html`
- `dashboard.html` (Live KPIs, upcoming/live fixtures, recent results, top teams & players)
- `teams.html` (Team CRUD, coach, captain, match stats, squad links)
- `players.html` (Player CRUD, country, career batting & bowling stats)
- `tournaments.html` & `registrations.html` (Tournaments with T10/T20/ODI/Test/Custom formats & team squad registrations)
- `matches.html`, `fixtures.html`, `playing-xi.html` (Match scheduling, fixtures, Playing XI & toss)
- `live-scoring.html`, `scorecard.html` (Ball-by-ball live scoring, undo, corrections, full scorecard)
- `results.html`, `points-table.html`, `history.html`, `leaderboard.html`, `settings.html`

## Key API Endpoints
- `GET /api/health` — Backend & MongoDB connectivity status
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/me`, `POST /api/auth/change-password`
- `GET /api/dashboard` — Aggregated counts, recent matches, upcoming fixtures, top teams & players
- `GET/POST /api/teams`, `GET/PUT/DELETE /api/teams/:id`, `GET/POST /api/teams/:id/players`
- `GET/POST /api/players`, `GET/PUT/DELETE /api/players/:id`, `GET /api/players/:id/statistics`
- `GET/POST /api/tournaments`, `GET/POST/PUT/DELETE /api/registrations`
- `GET/POST /api/matches`, `PUT/DELETE /api/matches/:id`, `POST /api/matches/:id/balls`, `POST /api/matches/:id/undo`, `GET /api/matches/:id/scorecard`

## Quick Start
1. **Configure Environment**:
   Copy `CricMate/backend/.env.example` to `CricMate/backend/.env` and set `MONGODB_URI` (local MongoDB or MongoDB Atlas) and `JWT_SECRET`.
2. **Install & Run Backend + Web Frontend (`http://localhost:5000`)**:
   ```bash
   cd CricMate/backend
   npm install
   npm start
   ```
   Open `http://localhost:5000/login.html` (or check `GET http://localhost:5000/api/health`).
3. **Run Tests**:
   ```bash
   cd CricMate/backend
   npm test
   ```

See [docs/setup-guide.md](docs/setup-guide.md) and [docs/api-documentation.md](docs/api-documentation.md) for full details.
