/**
 * CricMate SessionStorage Client (HTML5 + CSS3 + Vanilla JS)
 * Persists users, teams, players, tournaments, registrations, fixtures, matches,
 * and ball-by-ball scores in browser sessionStorage using standardized keys.
 */
(function initApi(global) {
  const KEYS = {
    USERS: 'cricmate_users',
    CURRENT_USER: 'cricmate_current_user',
    PORTAL_ROLE: 'cricmate_portal_role',
    TEAMS: 'cricmate_teams',
    PLAYERS: 'cricmate_players',
    TOURNAMENTS: 'cricmate_tournaments',
    REGISTRATIONS: 'cricmate_registrations',
    FIXTURES: 'cricmate_fixtures',
    MATCHES: 'cricmate_matches',
    SCORES: 'cricmate_scores',
    NOTIFICATIONS: 'cricmate_notifications',
  };

  class ApiError extends Error {
    constructor(message, { status = 400, code = 'BAD_REQUEST', userMessage = message, details = null } = {}) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      this.userMessage = userMessage;
      this.details = details;
    }
  }

  function readList(key) {
    try {
      const raw = global.sessionStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeList(key, list) {
    global.sessionStorage.setItem(key, JSON.stringify(list));
  }

  function readObj(key) {
    try {
      const raw = global.sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function writeObj(key, obj) {
    if (obj === null || obj === undefined) {
      global.sessionStorage.removeItem(key);
    } else {
      global.sessionStorage.setItem(key, JSON.stringify(obj));
    }
  }

  function nextId(prefix, list) {
    let maxNum = 0;
    list.forEach((item) => {
      const m = new RegExp(`^${prefix}_(\\d+)$`).exec(String(item.id || ''));
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    });
    return `${prefix}_${String(maxNum + 1).padStart(3, '0')}`;
  }

  function seedDefaultUsers() {
    const users = readList(KEYS.USERS);
    if (users.length > 0) return users;
    const now = new Date().toISOString();
    const seeded = [
      {
        id: 'user_001',
        fullName: 'Tournament Admin',
        email: 'admin@cricmate.com',
        password: 'Admin@123',
        phone: '+91 9876500001',
        roles: ['ROLE_ADMIN'],
        portalRole: 'ADMIN',
        createdAt: now,
      },
      {
        id: 'user_002',
        fullName: 'Cricket Player',
        email: 'player@cricmate.com',
        password: 'Player@123',
        phone: '+91 9876500002',
        roles: ['ROLE_PLAYER'],
        portalRole: 'PLAYER',
        createdAt: now,
      },
    ];
    writeList(KEYS.USERS, seeded);
    return seeded;
  }

  function purgeDemoRecords() {
    const existingTeams = readList(KEYS.TEAMS);
    const realTeams = existingTeams.filter(
      (t) => t && !t.isDemo && !/^team_mock_/i.test(String(t.id || ''))
    );
    if (realTeams.length !== existingTeams.length) {
      writeList(KEYS.TEAMS, realTeams);
    }

    const existingPlayers = readList(KEYS.PLAYERS);
    const realPlayers = existingPlayers.filter(
      (p) => p && !p.isDemo && !/^player_mock_/i.test(String(p.id || ''))
    );
    if (realPlayers.length !== existingPlayers.length) {
      writeList(KEYS.PLAYERS, realPlayers);
    }

    try {
      global.sessionStorage.removeItem('cricmate_demo_seeded');
    } catch (_) {
      // Ignore storage error
    }
  }

  function safeUser(u) {
    if (!u) return null;
    const { password, ...rest } = u;
    return rest;
  }

  function getCurrentUser() {
    const u = readObj(KEYS.CURRENT_USER);
    if (!u) {
      throw new ApiError('Authentication required.', {
        status: 401,
        code: 'UNAUTHORIZED',
        userMessage: 'Please sign in to continue.',
      });
    }
    return u;
  }

  function isAdminUser(u) {
    const roles = Array.isArray(u?.roles) ? u.roles : [];
    return roles.includes('ROLE_ADMIN') || roles.includes('ROLE_ORGANIZER');
  }

  function requireAdmin(u) {
    if (!isAdminUser(u)) {
      throw new ApiError('Access Denied – Admin permission required.', {
        status: 403,
        code: 'FORBIDDEN',
        userMessage: 'Access Denied – Admin permission required.',
      });
    }
  }

  function addNotification(title, message) {
    const list = readList(KEYS.NOTIFICATIONS);
    list.unshift({
      id: nextId('note', list),
      title,
      message,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    writeList(KEYS.NOTIFICATIONS, list.slice(0, 50));
  }

  function normalizeTeam(t, players) {
    if (!t) return null;
    const teamPlayers = players.filter((p) => String(p.teamId) === String(t.id));
    return {
      ...t,
      id: String(t.id),
      logoUrl: t.logo || t.logoUrl || '',
      logo: t.logo || t.logoUrl || '',
      captainName: t.captain || t.captainName || '',
      captain: t.captain || t.captainName || '',
      coachName: t.coach || t.coachName || '',
      coach: t.coach || t.coachName || '',
      playerCount: teamPlayers.length,
    };
  }

  function normalizePlayer(p, teams) {
    if (!p) return null;
    const tm = teams.find((t) => String(t.id) === String(p.teamId));
    return {
      ...p,
      id: String(p.id),
      fullName: p.name || p.fullName || '',
      name: p.name || p.fullName || '',
      playerRole: p.role || p.playerRole || 'Batsman',
      role: p.role || p.playerRole || 'Batsman',
      profileImageUrl: p.photo || p.profileImageUrl || '',
      photo: p.photo || p.profileImageUrl || '',
      currentTeamId: p.teamId ? String(p.teamId) : null,
      currentTeamName: tm ? tm.name : null,
    };
  }

  function mapRegistration(r, tournaments, teams, players) {
    const tourn = tournaments.find((t) => String(t.id) === String(r.tournamentId));
    const team = teams.find((t) => String(t.id) === String(r.teamId));
    const squadIds = Array.isArray(r.playerIds) ? r.playerIds.map(String) : [];
    const squadPlayers = squadIds
      .map((pid) => players.find((p) => String(p.id) === pid))
      .filter(Boolean)
      .map((p) => normalizePlayer(p, teams));

    const missingWarnings = [];
    if (!tourn) missingWarnings.push(`Missing tournament record (${r.tournamentId})`);
    if (!team) missingWarnings.push(`Missing team record (${r.teamId})`);
    if (squadIds.length > squadPlayers.length) {
      missingWarnings.push(`${squadIds.length - squadPlayers.length} squad player(s) missing`);
    }

    return {
      ...r,
      id: String(r.id),
      tournamentId: String(r.tournamentId),
      tournamentName: tourn ? tourn.name : null,
      tournament: tourn || null,
      teamId: String(r.teamId),
      teamName: team ? team.name : null,
      teamShortName: team ? team.shortName : null,
      teamLogo: team ? team.logo || team.logoUrl || '' : '',
      captainName: team ? team.captain || team.captainName || 'Unassigned' : 'Unknown',
      coachName: team ? team.coach || team.coachName || 'Unassigned' : 'Unknown',
      homeGround: team ? team.homeGround || team.city || 'TBD' : 'TBD',
      team: team ? normalizeTeam(team, players) : null,
      playerIds: squadIds,
      squadPlayers,
      squadSize: squadPlayers.length,
      status: r.status || 'Pending',
      registeredAt: r.registeredAt || r.createdAt,
      dataIntegrityWarning: missingWarnings.length ? missingWarnings.join('; ') : null,
    };
  }

  function computeInningsStats(inn, allPlayers) {
    const deliveries = Array.isArray(inn.deliveries) ? inn.deliveries : [];
    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;
    const extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0, total: 0 };
    const fallOfWickets = [];
    const overMap = new Map();
    const bowlerOverMap = new Map();
    let partRuns = 0;
    let partBalls = 0;
    const batMap = new Map();
    const bowlMap = new Map();

    const getBat = (pid) => {
      const k = String(pid || '');
      if (!k) return null;
      if (!batMap.has(k)) {
        const pl = allPlayers.find((p) => String(p.id) === k);
        batMap.set(k, {
          playerId: k,
          playerName: pl ? pl.name || pl.fullName : 'Batter',
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          out: false,
          dismissalText: 'not out',
        });
      }
      return batMap.get(k);
    };

    const getBowl = (pid) => {
      const k = String(pid || '');
      if (!k) return null;
      if (!bowlMap.has(k)) {
        const pl = allPlayers.find((p) => String(p.id) === k);
        bowlMap.set(k, {
          playerId: k,
          playerName: pl ? pl.name || pl.fullName : 'Bowler',
          legalBalls: 0,
          runsConceded: 0,
          wickets: 0,
          maidens: 0,
          wides: 0,
          noBalls: 0,
        });
      }
      return bowlMap.get(k);
    };

    if (inn.strikerId) getBat(inn.strikerId);
    if (inn.nonStrikerId) getBat(inn.nonStrikerId);
    if (inn.bowlerId) getBowl(inn.bowlerId);

    const recentBalls = [];

    deliveries.forEach((d) => {
      const extraType = String(d.extraType || 'NONE').toUpperCase();
      const isWide = extraType === 'WIDE';
      const isNoBall = extraType === 'NO_BALL';
      const isPenalty = extraType === 'PENALTY';
      const isLegal = !isWide && !isNoBall && !isPenalty;
      const batRuns = Number(d.runsOffBat || 0);
      const extraRuns = Number(d.extraRuns !== undefined ? d.extraRuns : (isWide || isNoBall ? 1 : 0));
      const totalBallRuns = batRuns + extraRuns;
      const curOverIdx = Math.floor(legalBalls / 6) + 1;

      runs += totalBallRuns;
      partRuns += totalBallRuns;
      if (!isWide && !isPenalty) partBalls += 1;
      if (isLegal) legalBalls += 1;

      if (isWide) {
        extras.wides += extraRuns;
        extras.total += extraRuns;
      } else if (isNoBall) {
        extras.noBalls += extraRuns;
        extras.total += extraRuns;
      } else if (extraType === 'BYE') {
        extras.byes += extraRuns;
        extras.total += extraRuns;
      } else if (extraType === 'LEG_BYE') {
        extras.legByes += extraRuns;
        extras.total += extraRuns;
      } else if (isPenalty) {
        extras.penalty += extraRuns;
        extras.total += extraRuns;
      }

      const bat = getBat(d.strikerId);
      if (bat && !isPenalty) {
        if (!isWide) bat.balls += 1;
        bat.runs += batRuns;
        if (batRuns === 4) bat.fours += 1;
        if (batRuns === 6) bat.sixes += 1;
      }

      const bowl = getBowl(d.bowlerId);
      const bowlConceded = extraType !== 'BYE' && extraType !== 'LEG_BYE' && !isPenalty ? totalBallRuns : 0;
      if (bowl && !isPenalty) {
        if (isLegal) bowl.legalBalls += 1;
        if (isWide) bowl.wides += 1;
        if (isNoBall) bowl.noBalls += 1;
        bowl.runsConceded += bowlConceded;
        const bOverKey = `${d.bowlerId}_${curOverIdx}`;
        const bOv = bowlerOverMap.get(bOverKey) || { bowlerId: String(d.bowlerId), legal: 0, conceded: 0 };
        if (isLegal) bOv.legal += 1;
        bOv.conceded += bowlConceded;
        bowlerOverMap.set(bOverKey, bOv);
      }

      let label = String(batRuns);
      if (d.wicket) label = 'W';
      else if (isWide) label = extraRuns > 1 ? `WD+${extraRuns - 1}` : 'WD';
      else if (isNoBall) label = batRuns > 0 ? `NB+${batRuns}` : 'NB';
      else if (extraType === 'BYE') label = `B${extraRuns}`;
      else if (extraType === 'LEG_BYE') label = `LB${extraRuns}`;
      else if (isPenalty) label = `P+${extraRuns}`;
      recentBalls.push(label);

      const ovEntry = overMap.get(curOverIdx) || { overNumber: curOverIdx, balls: [], runs: 0, wickets: 0 };
      ovEntry.balls.push(label);
      ovEntry.runs += totalBallRuns;
      if (d.wicket) ovEntry.wickets += 1;
      overMap.set(curOverIdx, ovEntry);

      if (d.wicket) {
        wickets += 1;
        const outBat = getBat(d.dismissedPlayerId || d.strikerId);
        const nonBowlerDismissals = ['RUN_OUT', 'OBSTRUCTING_THE_FIELD', 'HIT_THE_BALL_TWICE', 'TIMED_OUT', 'HANDLED_THE_BALL'];
        const dType = String(d.dismissalType || 'OUT').toUpperCase();
        if (outBat) {
          outBat.out = true;
          outBat.dismissalText = dType.replace(/_/g, ' ').toLowerCase();
        }
        if (bowl && !nonBowlerDismissals.includes(dType)) {
          bowl.wickets += 1;
        }
        fallOfWickets.push({
          wicketNumber: wickets,
          score: `${runs}/${wickets}`,
          overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
          playerName: outBat ? outBat.playerName : 'Batter',
          dismissalText: outBat ? outBat.dismissalText : 'out',
        });
        partRuns = 0;
        partBalls = 0;
      }
    });

    bowlerOverMap.forEach((bOv) => {
      if (bOv.legal === 6 && bOv.conceded === 0) {
        const bowl = bowlMap.get(bOv.bowlerId);
        if (bowl) bowl.maidens += 1;
      }
    });

    const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
    const batting = Array.from(batMap.values()).map((b) => ({
      ...b,
      strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
    }));
    const bowling = Array.from(bowlMap.values()).map((b) => ({
      ...b,
      overs: `${Math.floor(b.legalBalls / 6)}.${b.legalBalls % 6}`,
      economy: b.legalBalls > 0 ? Number((b.runsConceded / (b.legalBalls / 6)).toFixed(2)) : 0,
    }));

    const overSummaries = Array.from(overMap.values());
    const currentOverNum = inn.awaitingNextBowler ? Math.floor(legalBalls / 6) + 1 : Math.floor(legalBalls / 6) + 1;
    const currentOverSummary = overMap.get(currentOverNum) || { overNumber: currentOverNum, balls: [], runs: 0, wickets: 0 };
    const previousOverSummary = currentOverNum > 1 ? (overMap.get(currentOverNum - 1) || null) : null;

    return {
      ...inn,
      runs,
      wickets,
      legalBalls,
      currentOver: currentOverNum,
      legalBallCount: inn.awaitingNextBowler ? 0 : legalBalls % 6,
      overs,
      extras,
      fallOfWickets,
      partnership: { runs: partRuns, balls: partBalls },
      overSummaries,
      currentOverSummary,
      previousOverSummary,
      recentBalls: recentBalls.slice(-12),
      batting,
      bowling,
    };
  }

  function buildMatchView(m, tournaments, teams, players, scores) {
    const tourn = tournaments.find((t) => String(t.id) === String(m.tournamentId));
    const teamA = teams.find((t) => String(t.id) === String(m.teamAId));
    const teamB = teams.find((t) => String(t.id) === String(m.teamBId));
    const matchInnings = scores
      .filter((s) => String(s.matchId) === String(m.id))
      .sort((a, b) => Number(a.inningsNumber || 1) - Number(b.inningsNumber || 1))
      .map((inn) => {
        const computed = computeInningsStats(inn, players);
        const bt = teams.find((t) => String(t.id) === String(inn.battingTeamId));
        return {
          ...computed,
          battingTeamName: bt ? bt.name : 'Team',
        };
      });

    return {
      ...m,
      id: String(m.id),
      tournamentId: String(m.tournamentId),
      tournamentName: tourn ? tourn.name : 'Tournament',
      teamAId: String(m.teamAId),
      teamAName: teamA ? teamA.name : 'Team A',
      teamAShortName: teamA ? teamA.shortName : 'TMA',
      teamBId: String(m.teamBId),
      teamBName: teamB ? teamB.name : 'Team B',
      teamBShortName: teamB ? teamB.shortName : 'TMB',
      inningsSummary: matchInnings,
    };
  }

  function syncFixturesWithMatches(matches) {
    writeList(KEYS.FIXTURES, matches);
    writeList(KEYS.MATCHES, matches);
  }

  const api = {
    ApiError,
    KEYS,
    getSocketToken: () => readObj(KEYS.CURRENT_USER)?.id || '',
    setSocketToken: (token) => {
      if (!token) {
        writeObj(KEYS.CURRENT_USER, null);
        global.sessionStorage.removeItem(KEYS.PORTAL_ROLE);
      }
    },

    health: async () => ({
      success: true,
      message: 'CricMate sessionStorage Engine Active',
      status: 'UP',
      application: 'CricMate',
      database: 'sessionStorage',
    }),

    dashboard: async () => {
      getCurrentUser();
      const teams = readList(KEYS.TEAMS);
      const players = readList(KEYS.PLAYERS);
      const tournaments = readList(KEYS.TOURNAMENTS);
      const matches = readList(KEYS.MATCHES);
      const scores = readList(KEYS.SCORES);

      const mappedMatches = matches.map((m) => buildMatchView(m, tournaments, teams, players, scores));
      const liveMatches = mappedMatches.filter((m) => m.status === 'LIVE');
      const upcoming = mappedMatches.filter((m) => ['SCHEDULED', 'TOSS_COMPLETED'].includes(m.status));
      const completed = mappedMatches.filter((m) => m.status === 'COMPLETED');

      return {
        success: true,
        data: {
          counts: {
            totalTeams: teams.length,
            totalPlayers: players.length,
            totalTournaments: tournaments.length,
            totalMatches: matches.length,
            liveMatchesCount: liveMatches.length,
            upcomingMatchesCount: upcoming.length,
            completedMatchesCount: completed.length,
          },
          recentMatches: completed.slice(0, 6),
          upcomingFixtures: [...liveMatches, ...upcoming].slice(0, 6),
          topTeams: teams.slice(0, 5).map((t) => normalizeTeam(t, players)),
          topPlayers: players.slice(0, 5).map((p) => normalizePlayer(p, teams)),
          recentTournaments: tournaments.slice(0, 5),
        },
      };
    },

    auth: {
      register: async ({ fullName, email, phone, role, password }) => {
        const users = seedDefaultUsers();
        const normalizedEmail = String(email || '').trim().toLowerCase();
        if (['ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_TEAM_MANAGER', 'ROLE_SCORER'].includes(role)) {
          throw new ApiError('Public registration is restricted to Player accounts', {
            status: 403,
            code: 'FORBIDDEN',
            userMessage: 'Public registration is restricted to Player accounts.',
          });
        }
        if (users.some((u) => u.email === normalizedEmail)) {
          throw new ApiError('An account with this email already exists', {
            status: 409,
            code: 'CONFLICT',
            userMessage: 'An account with this email already exists.',
          });
        }
        const chosenRole = role === 'ROLE_VIEWER' ? 'ROLE_VIEWER' : 'ROLE_PLAYER';
        const portalRole = 'PLAYER';
        const newUser = {
          id: nextId('user', users),
          fullName: String(fullName || '').trim(),
          email: normalizedEmail,
          phone: phone || '',
          password: String(password || ''),
          roles: [chosenRole],
          portalRole,
          createdAt: new Date().toISOString(),
        };
        users.push(newUser);
        writeList(KEYS.USERS, users);
        const safe = safeUser(newUser);
        writeObj(KEYS.CURRENT_USER, safe);
        global.sessionStorage.setItem(KEYS.PORTAL_ROLE, portalRole);
        return { success: true, message: 'Account registered', data: { token: safe.id, user: safe } };
      },

      login: async ({ email, password }) => {
        const users = seedDefaultUsers();
        const normalizedEmail = String(email || '').trim().toLowerCase();
        const found = users.find((u) => u.email === normalizedEmail && u.password === String(password || ''));
        if (!found) {
          throw new ApiError('Invalid email or password', {
            status: 401,
            code: 'UNAUTHORIZED',
            userMessage: 'Invalid email or password.',
          });
        }
        const safe = safeUser(found);
        const portalRole = isAdminUser(safe) ? 'ADMIN' : 'PLAYER';
        writeObj(KEYS.CURRENT_USER, safe);
        global.sessionStorage.setItem(KEYS.PORTAL_ROLE, portalRole);
        return { success: true, message: 'Login successful', data: { token: safe.id, user: safe } };
      },

      logout: async () => {
        writeObj(KEYS.CURRENT_USER, null);
        global.sessionStorage.removeItem(KEYS.PORTAL_ROLE);
        return { success: true, data: null };
      },

      me: async () => {
        const user = getCurrentUser();
        return { success: true, data: user };
      },

      updateMe: async (body) => {
        const user = getCurrentUser();
        const users = seedDefaultUsers();
        const updated = {
          ...user,
          fullName: body.fullName || user.fullName,
          phone: body.phone !== undefined ? body.phone : user.phone,
          profileImageUrl: body.profileImageUrl !== undefined ? body.profileImageUrl : user.profileImageUrl,
        };
        writeList(
          KEYS.USERS,
          users.map((u) => (String(u.id) === String(user.id) ? { ...u, ...updated } : u))
        );
        writeObj(KEYS.CURRENT_USER, updated);
        return { success: true, data: updated };
      },

      changePassword: async ({ currentPassword, newPassword }) => {
        const user = getCurrentUser();
        const users = seedDefaultUsers();
        const full = users.find((u) => String(u.id) === String(user.id));
        if (!full || full.password !== currentPassword) {
          throw new ApiError('Current password is incorrect', {
            status: 400,
            userMessage: 'Current password is incorrect.',
          });
        }
        writeList(
          KEYS.USERS,
          users.map((u) => (String(u.id) === String(user.id) ? { ...u, password: newPassword } : u))
        );
        return { success: true, message: 'Password updated' };
      },

      forgotPassword: async () => ({
        success: true,
        data: { message: 'Reset token issued for sessionStorage demo.', resetToken: 'SESSION-RESET-2026' },
      }),
      resetPassword: async () => ({ success: true, message: 'Password reset completed.' }),
    },

    teams: {
      list: async (params = {}) => {
        const user = getCurrentUser();
        const teams = readList(KEYS.TEAMS);
        const players = readList(KEYS.PLAYERS);
        const q = String(params.search || '').trim().toLowerCase();
        const filtered = teams.filter((t) => {
          if (params.mine && String(t.managerUserId) !== String(user.id)) return false;
          if (!q) return true;
          return `${t.name} ${t.shortName} ${t.city || ''} ${t.homeGround || ''}`.toLowerCase().includes(q);
        });
        return { success: true, data: filtered.map((t) => normalizeTeam(t, players)) };
      },
      get: async (id) => {
        getCurrentUser();
        const teams = readList(KEYS.TEAMS);
        const players = readList(KEYS.PLAYERS);
        const t = teams.find((item) => String(item.id) === String(id));
        if (!t) throw new ApiError('Team not found', { status: 404, userMessage: 'Team not found.' });
        return { success: true, data: normalizeTeam(t, players) };
      },
      listPlayers: async (teamId) => {
        getCurrentUser();
        const teams = readList(KEYS.TEAMS);
        const players = readList(KEYS.PLAYERS).filter((p) => String(p.teamId) === String(teamId));
        return { success: true, data: players.map((p) => normalizePlayer(p, teams)) };
      },
    },

    players: {
      list: async (search = '') => {
        getCurrentUser();
        const teams = readList(KEYS.TEAMS);
        const players = readList(KEYS.PLAYERS);
        const q = String(search || '').trim().toLowerCase();
        const filtered = players.filter((p) => !q || `${p.name} ${p.role}`.toLowerCase().includes(q));
        return { success: true, data: filtered.map((p) => normalizePlayer(p, teams)) };
      },
      statistics: async (playerId) => {
        getCurrentUser();
        const scores = readList(KEYS.SCORES);
        const allPlayers = readList(KEYS.PLAYERS);
        let matches = 0;
        let runs = 0;
        let balls = 0;
        let outs = 0;
        let highestScore = 0;
        let wickets = 0;
        let runsConceded = 0;
        let bowlBalls = 0;
        let bestWkts = 0;
        let bestRuns = 999;

        const seenMatches = new Set();
        scores.forEach((inn) => {
          const stats = computeInningsStats(inn, allPlayers);
          const bat = stats.batting.find((b) => String(b.playerId) === String(playerId));
          const bowl = stats.bowling.find((b) => String(b.playerId) === String(playerId));
          if (bat || bowl) seenMatches.add(String(inn.matchId));
          if (bat) {
            runs += bat.runs;
            balls += bat.balls;
            if (bat.out) outs += 1;
            if (bat.runs > highestScore) highestScore = bat.runs;
          }
          if (bowl) {
            wickets += bowl.wickets;
            runsConceded += bowl.runsConceded;
            bowlBalls += bowl.legalBalls;
            if (bowl.wickets > bestWkts || (bowl.wickets === bestWkts && bowl.runsConceded < bestRuns)) {
              bestWkts = bowl.wickets;
              bestRuns = bowl.runsConceded;
            }
          }
        });
        matches = seenMatches.size;
        return {
          success: true,
          data: {
            batting: {
              matches,
              runs,
              average: outs > 0 ? Number((runs / outs).toFixed(2)) : runs,
              strikeRate: balls > 0 ? Number(((runs / balls) * 100).toFixed(1)) : 0,
              highestScore,
            },
            bowling: {
              matches,
              wickets,
              economy: bowlBalls > 0 ? Number((runsConceded / (bowlBalls / 6)).toFixed(2)) : 0,
              bestBowling: bestWkts > 0 ? `${bestWkts}/${bestRuns}` : '-',
            },
          },
        };
      },
    },

    tournaments: {
      list: async (params = {}) => {
        getCurrentUser();
        const tourns = readList(KEYS.TOURNAMENTS);
        const regs = readList(KEYS.REGISTRATIONS);
        const q = String(params.search || '').trim().toLowerCase();
        const filtered = tourns.filter((t) => {
          if (params.status && t.status !== params.status) return false;
          if (!q) return true;
          return `${t.name} ${t.venue || ''} ${t.matchFormat || ''}`.toLowerCase().includes(q);
        });
        return {
          success: true,
          data: filtered.map((t) => ({
            ...t,
            approvedTeamCount: regs.filter((r) => String(r.tournamentId) === String(t.id) && r.status === 'Approved').length,
          })),
        };
      },
      create: async (body) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const tourns = readList(KEYS.TOURNAMENTS);
        const now = new Date().toISOString();
        const t = {
          id: nextId('tourn', tourns),
          name: String(body.name || '').trim(),
          format: body.format || 'SINGLE_ROUND_ROBIN',
          matchFormat: body.matchFormat || 'T20',
          venue: String(body.venue || '').trim(),
          startDate: body.startDate,
          endDate: body.endDate,
          registrationDeadline: body.registrationDeadline,
          oversPerInnings: Number(body.oversPerInnings || 20),
          maxTeams: Number(body.maxTeams || 8),
          minSquadSize: Number(body.minSquadSize || 1),
          maxSquadSize: Number(body.maxSquadSize || 18),
          playingXiSize: Number(body.playingXiSize || 11),
          ballType: body.ballType || 'LEATHER',
          logoUrl: body.logoUrl || '',
          description: body.description || '',
          organizerUserId: user.id,
          organizerName: user.fullName,
          status: 'REGISTRATION_OPEN',
          createdAt: now,
        };
        tourns.unshift(t);
        writeList(KEYS.TOURNAMENTS, tourns);
        return { success: true, message: 'Tournament created', data: t };
      },
      get: async (id) => {
        getCurrentUser();
        const t = readList(KEYS.TOURNAMENTS).find((item) => String(item.id) === String(id));
        if (!t) throw new ApiError('Tournament not found', { status: 404, userMessage: 'Tournament not found.' });
        return { success: true, data: t };
      },
      update: async (id, body) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const tourns = readList(KEYS.TOURNAMENTS);
        const idx = tourns.findIndex((t) => String(t.id) === String(id));
        if (idx === -1) throw new ApiError('Tournament not found', { status: 404, userMessage: 'Tournament not found.' });
        tourns[idx] = { ...tourns[idx], ...body, id: String(id), updatedAt: new Date().toISOString() };
        writeList(KEYS.TOURNAMENTS, tourns);
        return { success: true, data: tourns[idx] };
      },
      remove: async (id) => {
        const user = getCurrentUser();
        requireAdmin(user);
        writeList(
          KEYS.TOURNAMENTS,
          readList(KEYS.TOURNAMENTS).filter((t) => String(t.id) !== String(id))
        );
        return { success: true, data: null };
      },
      eligiblePreview: async (tournamentId, teamId) => {
        getCurrentUser();
        const teams = readList(KEYS.TEAMS);
        const players = readList(KEYS.PLAYERS).filter((p) => String(p.teamId) === String(teamId));
        return {
          success: true,
          data: {
            existingTeamPlayers: players.map((p) => normalizePlayer(p, teams)),
          },
        };
      },
      registerTeam: async (tournamentId, body) => api.registrations.create({ ...body, tournamentId }),
      listRegistrations: async (tournamentId, status) => {
        const res = await api.registrations.list({ tournamentId, status });
        return res;
      },
      approveRegistration: async (tournamentId, regId) => api.registrations.update(regId, { status: 'Approved' }),
      rejectRegistration: async (tournamentId, regId, body = {}) =>
        api.registrations.update(regId, { status: 'Rejected', rejectionReason: body.notes || body.rejectionReason || 'Rejected by Admin' }),

      generateFixtures: async (tournamentId) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const tourn = readList(KEYS.TOURNAMENTS).find((t) => String(t.id) === String(tournamentId));
        if (!tourn) throw new ApiError('Tournament not found', { status: 404 });
        const approved = readList(KEYS.REGISTRATIONS).filter(
          (r) => String(r.tournamentId) === String(tournamentId) && r.status === 'Approved'
        );
        if (approved.length < 2) {
          throw new ApiError('At least 2 Approved teams are required to generate fixtures.', {
            status: 400,
            userMessage: 'At least 2 Approved teams are required to generate fixtures.',
          });
        }
        const matches = readList(KEYS.MATCHES);
        let matchNo = matches.filter((m) => String(m.tournamentId) === String(tournamentId)).length;
        const created = [];
        for (let i = 0; i < approved.length; i += 1) {
          for (let j = i + 1; j < approved.length; j += 1) {
            matchNo += 1;
            const m = {
              id: nextId('match', [...matches, ...created]),
              tournamentId: String(tournamentId),
              teamAId: String(approved[i].teamId),
              teamBId: String(approved[j].teamId),
              matchNumber: matchNo,
              stage: 'LEAGUE',
              venue: tourn.venue || 'Main Ground',
              oversPerInnings: Number(tourn.oversPerInnings || 20),
              scheduledAt: new Date(Date.now() + matchNo * 86400000).toISOString().slice(0, 16),
              status: 'SCHEDULED',
              createdAt: new Date().toISOString(),
            };
            created.push(m);
          }
        }
        syncFixturesWithMatches([...created, ...matches]);
        return { success: true, data: created };
      },

      createFixture: async (tournamentId, body) => api.matches.createDirect({ ...body, tournamentId }),
      fixtures: async (tournamentId) => api.matches.listAll({ tournamentId }),

      pointsTable: async (tournamentId) => {
        getCurrentUser();
        const teams = readList(KEYS.TEAMS);
        const regs = readList(KEYS.REGISTRATIONS).filter(
          (r) => String(r.tournamentId) === String(tournamentId) && r.status === 'Approved'
        );
        const matches = readList(KEYS.MATCHES).filter(
          (m) => String(m.tournamentId) === String(tournamentId) && ['COMPLETED', 'NO_RESULT', 'ABANDONED'].includes(String(m.status || '').toUpperCase())
        );
        const scores = readList(KEYS.SCORES);
        const players = readList(KEYS.PLAYERS);

        const table = new Map();
        regs.forEach((r) => {
          const tm = teams.find((t) => String(t.id) === String(r.teamId));
          if (!tm) return;
          table.set(String(tm.id), {
            teamId: String(tm.id),
            teamName: tm.name,
            teamShortName: tm.shortName,
            played: 0,
            won: 0,
            lost: 0,
            tied: 0,
            noResult: 0,
            points: 0,
            runsFor: 0,
            ballsFor: 0,
            runsAgainst: 0,
            ballsAgainst: 0,
            netRunRate: 0,
            nrr: 0,
          });
        });

        matches.forEach((m) => {
          const st = String(m.status || '').toUpperCase();
          const rowA = table.get(String(m.teamAId));
          const rowB = table.get(String(m.teamBId));
          if (rowA) rowA.played += 1;
          if (rowB) rowB.played += 1;

          if (st === 'NO_RESULT' || st === 'ABANDONED') {
            if (rowA) { rowA.noResult += 1; rowA.points += 1; }
            if (rowB) { rowB.noResult += 1; rowB.points += 1; }
            return;
          }

          if (m.winnerTeamId) {
            const winRow = table.get(String(m.winnerTeamId));
            const loseId = String(m.winnerTeamId) === String(m.teamAId) ? m.teamBId : m.teamAId;
            const loseRow = table.get(String(loseId));
            if (winRow) { winRow.won += 1; winRow.points += 2; }
            if (loseRow) loseRow.lost += 1;
          } else {
            if (rowA) { rowA.tied += 1; rowA.points += 1; }
            if (rowB) { rowB.tied += 1; rowB.points += 1; }
          }

          const inns = scores.filter((s) => String(s.matchId) === String(m.id)).map((s) => computeInningsStats(s, players));
          inns.forEach((inn) => {
            const bt = table.get(String(inn.battingTeamId));
            const ftId = String(inn.battingTeamId) === String(m.teamAId) ? m.teamBId : m.teamAId;
            const ft = table.get(String(ftId));
            if (bt) {
              bt.runsFor += inn.runs;
              bt.ballsFor += Math.max(inn.legalBalls, 1);
            }
            if (ft) {
              ft.runsAgainst += inn.runs;
              ft.ballsAgainst += Math.max(inn.legalBalls, 1);
            }
          });
        });

        const fmtOv = (b) => `${Math.floor(b / 6)}.${b % 6}`;
        const rows = Array.from(table.values())
          .map((r) => {
            const rrFor = r.ballsFor > 0 ? r.runsFor / (r.ballsFor / 6) : 0;
            const rrAgainst = r.ballsAgainst > 0 ? r.runsAgainst / (r.ballsAgainst / 6) : 0;
            const nrrVal = Number((rrFor - rrAgainst).toFixed(3));
            return {
              ...r,
              oversFaced: fmtOv(r.ballsFor),
              oversBowled: fmtOv(r.ballsAgainst),
              netRunRate: nrrVal,
              nrr: nrrVal,
            };
          })
          .sort((a, b) => b.points - a.points || b.netRunRate - a.netRunRate || b.won - a.won)
          .map((r, idx) => ({ ...r, qualified: idx < 4 && r.played > 0 }));

        return {
          success: true,
          data: {
            groups: [{ groupName: 'Standings', rows }],
            rows,
          },
        };
      },

      leaderboard: async (tournamentId, { teamId = '' } = {}) => {
        getCurrentUser();
        const matches = readList(KEYS.MATCHES).filter(
          (m) =>
            String(m.status || '').toUpperCase() === 'COMPLETED' &&
            (!tournamentId || String(m.tournamentId) === String(tournamentId))
        );
        const matchIds = new Set(matches.map((m) => String(m.id)));
        const players = readList(KEYS.PLAYERS);
        const teams = readList(KEYS.TEAMS);
        const scores = readList(KEYS.SCORES).filter((s) => matchIds.has(String(s.matchId)));

        const batTotals = new Map();
        const bowlTotals = new Map();
        const teamStatsMap = new Map();

        const getTeamPerf = (tid) => {
          const k = String(tid);
          if (!teamStatsMap.has(k)) {
            const tm = teams.find((t) => String(t.id) === k);
            teamStatsMap.set(k, {
              teamId: k,
              teamName: tm ? tm.name : 'Team',
              teamShortName: tm ? tm.shortName : 'TM',
              logo: tm ? tm.logo || tm.logoUrl || '' : '',
              matchesPlayed: 0,
              wins: 0,
              losses: 0,
              ties: 0,
              totalRuns: 0,
              totalBalls: 0,
              totalWickets: 0,
              recentResults: [],
            });
          }
          return teamStatsMap.get(k);
        };

        matches.forEach((m) => {
          const pA = getTeamPerf(m.teamAId);
          const pB = getTeamPerf(m.teamBId);
          pA.matchesPlayed += 1;
          pB.matchesPlayed += 1;
          if (m.winnerTeamId) {
            if (String(m.winnerTeamId) === String(m.teamAId)) {
              pA.wins += 1;
              pB.losses += 1;
              pA.recentResults.push('W');
              pB.recentResults.push('L');
            } else {
              pB.wins += 1;
              pA.losses += 1;
              pB.recentResults.push('W');
              pA.recentResults.push('L');
            }
          } else {
            pA.ties += 1;
            pB.ties += 1;
            pA.recentResults.push('T');
            pB.recentResults.push('T');
          }
        });

        scores.forEach((inn) => {
          const stats = computeInningsStats(inn, players);
          const btPerf = getTeamPerf(inn.battingTeamId);
          const ftPerf = getTeamPerf(inn.bowlingTeamId);
          btPerf.totalRuns += stats.runs;
          btPerf.totalBalls += stats.legalBalls;
          ftPerf.totalWickets += stats.wickets;

          stats.batting.forEach((b) => {
            const prev = batTotals.get(b.playerId) || {
              playerId: b.playerId,
              playerName: b.playerName,
              matchesSet: new Set(),
              runs: 0,
              balls: 0,
              fours: 0,
              sixes: 0,
              outs: 0,
              highestScore: 0,
            };
            prev.matchesSet.add(String(inn.matchId));
            prev.runs += b.runs;
            prev.balls += b.balls;
            prev.fours += b.fours;
            prev.sixes += b.sixes;
            if (b.out) prev.outs += 1;
            prev.highestScore = Math.max(prev.highestScore, b.runs);
            batTotals.set(b.playerId, prev);
          });

          stats.bowling.forEach((b) => {
            const prev = bowlTotals.get(b.playerId) || {
              playerId: b.playerId,
              playerName: b.playerName,
              matchesSet: new Set(),
              wickets: 0,
              runsConceded: 0,
              legalBalls: 0,
              maidens: 0,
              bestWkts: 0,
              bestRuns: 999,
            };
            prev.matchesSet.add(String(inn.matchId));
            prev.wickets += b.wickets;
            prev.runsConceded += b.runsConceded;
            prev.legalBalls += b.legalBalls;
            prev.maidens += b.maidens || 0;
            if (b.wickets > prev.bestWkts || (b.wickets === prev.bestWkts && b.runsConceded < prev.bestRuns)) {
              prev.bestWkts = b.wickets;
              prev.bestRuns = b.runsConceded;
            }
            bowlTotals.set(b.playerId, prev);
          });
        });

        const topRunScorers = Array.from(batTotals.values())
          .map((b) => {
            const pl = players.find((p) => String(p.id) === String(b.playerId));
            const tm = pl ? teams.find((t) => String(t.id) === String(pl.teamId)) : null;
            return {
              playerId: b.playerId,
              playerName: b.playerName,
              teamId: pl ? String(pl.teamId) : '',
              teamName: tm ? tm.name : '',
              matches: b.matchesSet.size,
              runs: b.runs,
              balls: b.balls,
              fours: b.fours,
              sixes: b.sixes,
              highestScore: b.highestScore,
              average: b.outs > 0 ? Number((b.runs / b.outs).toFixed(2)) : b.runs,
              strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
            };
          })
          .filter((r) => !teamId || r.teamId === String(teamId))
          .sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate);

        const topWicketTakers = Array.from(bowlTotals.values())
          .map((b) => {
            const pl = players.find((p) => String(p.id) === String(b.playerId));
            const tm = pl ? teams.find((t) => String(t.id) === String(pl.teamId)) : null;
            return {
              playerId: b.playerId,
              playerName: b.playerName,
              teamId: pl ? String(pl.teamId) : '',
              teamName: tm ? tm.name : '',
              matches: b.matchesSet.size,
              overs: `${Math.floor(b.legalBalls / 6)}.${b.legalBalls % 6}`,
              runsConceded: b.runsConceded,
              wickets: b.wickets,
              maidens: b.maidens,
              economy: b.legalBalls > 0 ? Number((b.runsConceded / (b.legalBalls / 6)).toFixed(2)) : 0,
              bestBowling: b.bestWkts > 0 || b.bestRuns < 999 ? `${b.bestWkts}/${b.bestRuns === 999 ? 0 : b.bestRuns}` : '-',
            };
          })
          .filter((r) => !teamId || r.teamId === String(teamId))
          .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);

        const bestEconomies = topWicketTakers.slice().sort((a, b) => a.economy - b.economy || b.wickets - a.wickets);

        const mvpMap = new Map();
        topRunScorers.forEach((b) => {
          mvpMap.set(b.playerId, { playerId: b.playerId, playerName: b.playerName, teamId: b.teamId, teamName: b.teamName, runs: b.runs, wickets: 0, fantasyPoints: b.runs });
        });
        topWicketTakers.forEach((b) => {
          const cur = mvpMap.get(b.playerId) || { playerId: b.playerId, playerName: b.playerName, teamId: b.teamId, teamName: b.teamName, runs: 0, wickets: 0, fantasyPoints: 0 };
          cur.wickets = b.wickets;
          cur.fantasyPoints += b.wickets * 25;
          mvpMap.set(b.playerId, cur);
        });
        const playerOfTournamentStandings = Array.from(mvpMap.values()).sort((a, b) => b.fantasyPoints - a.fantasyPoints);

        const teamPerformance = Array.from(teamStatsMap.values())
          .map((tp) => {
            const topBat = topRunScorers.find((b) => b.teamId === tp.teamId) || null;
            const topBowl = topWicketTakers.find((b) => b.teamId === tp.teamId) || null;
            return {
              ...tp,
              runRate: tp.totalBalls > 0 ? Number((tp.totalRuns / (tp.totalBalls / 6)).toFixed(2)) : 0,
              topBatsman: topBat ? `${topBat.playerName} (${topBat.runs})` : '-',
              topBowler: topBowl ? `${topBowl.playerName} (${topBowl.wickets})` : '-',
            };
          })
          .filter((tp) => !teamId || tp.teamId === String(teamId));

        return {
          success: true,
          data: {
            topRunScorers,
            topWicketTakers,
            bestEconomies,
            playerOfTournamentStandings,
            teamPerformance,
            topBatters: topRunScorers,
            topBowlers: topWicketTakers,
          },
        };
      },
    },

    registrations: {
      list: async (params = {}) => {
        const user = getCurrentUser();
        const regs = readList(KEYS.REGISTRATIONS);
        const tournaments = readList(KEYS.TOURNAMENTS);
        const teams = readList(KEYS.TEAMS);
        const players = readList(KEYS.PLAYERS);
        const admin = isAdminUser(user);

        const filtered = regs.filter((r) => {
          if (!admin && String(r.submittedByUserId) !== String(user.id)) {
            const tm = teams.find((t) => String(t.id) === String(r.teamId));
            if (!tm || String(tm.managerUserId) !== String(user.id)) return false;
          }
          if (params.tournamentId && String(r.tournamentId) !== String(params.tournamentId)) return false;
          if (params.status && String(r.status) !== String(params.status)) return false;
          return true;
        });

        return {
          success: true,
          data: filtered.map((r) => mapRegistration(r, tournaments, teams, players)),
        };
      },

      create: async (body) => {
        const user = getCurrentUser();
        const tournaments = readList(KEYS.TOURNAMENTS);
        const teams = readList(KEYS.TEAMS);
        const players = readList(KEYS.PLAYERS);
        const regs = readList(KEYS.REGISTRATIONS);

        const tournamentId = String(body.tournamentId || '');
        const teamId = String(body.teamId || '');
        const tourn = tournaments.find((t) => String(t.id) === tournamentId);
        if (!tourn) throw new ApiError('Invalid tournament selected.', { status: 400, userMessage: 'Please select a valid tournament.' });
        const team = teams.find((t) => String(t.id) === teamId);
        if (!team) throw new ApiError('Invalid team selected.', { status: 400, userMessage: 'Please select a valid team.' });

        if (!isAdminUser(user) && String(team.managerUserId) !== String(user.id)) {
          throw new ApiError('You can only register your own team.', { status: 403, userMessage: 'You can only register your own team.' });
        }

        const dup = regs.find(
          (r) => String(r.tournamentId) === tournamentId && String(r.teamId) === teamId && r.status !== 'Withdrawn'
        );
        if (dup) {
          throw new ApiError(`${team.name} is already registered for ${tourn.name}.`, {
            status: 409,
            userMessage: `${team.name} is already registered for ${tourn.name}.`,
          });
        }

        const activeCount = regs.filter((r) => String(r.tournamentId) === tournamentId && r.status !== 'Rejected' && r.status !== 'Withdrawn').length;
        if (activeCount >= Number(tourn.maxTeams || 8)) {
          throw new ApiError('Tournament team registration limit reached.', {
            status: 400,
            userMessage: `Maximum ${tourn.maxTeams} teams allowed in ${tourn.name}.`,
          });
        }

        const teamPlayers = players.filter((p) => String(p.teamId) === teamId);
        const requestedIds = Array.isArray(body.playerIds) && body.playerIds.length
          ? body.playerIds.map(String)
          : teamPlayers.map((p) => String(p.id));
        const validSquad = requestedIds.filter((pid) => teamPlayers.some((p) => String(p.id) === pid));

        const minSq = Number(tourn.minSquadSize || 1);
        const maxSq = Number(tourn.maxSquadSize || 18);
        if (validSquad.length < minSq) {
          throw new ApiError(`Minimum ${minSq} squad player(s) required (selected ${validSquad.length}).`, {
            status: 400,
            userMessage: `Minimum ${minSq} squad player(s) required for ${tourn.name}. Currently ${validSquad.length} selected.`,
          });
        }
        if (validSquad.length > maxSq) {
          throw new ApiError(`Maximum ${maxSq} squad players allowed (selected ${validSquad.length}).`, {
            status: 400,
            userMessage: `Maximum ${maxSq} squad players allowed for ${tourn.name}.`,
          });
        }

        const now = new Date().toISOString();
        const record = {
          id: nextId('reg', regs),
          tournamentId,
          teamId,
          playerIds: validSquad,
          status: 'Pending',
          submittedByUserId: String(user.id),
          submittedByName: user.fullName,
          registeredAt: now,
          approvedAt: null,
          rejectionReason: null,
        };
        regs.unshift(record);
        writeList(KEYS.REGISTRATIONS, regs);
        addNotification('Tournament Registration Submitted', `${team.name} registered for ${tourn.name} (Pending).`);
        return {
          success: true,
          message: 'Registration submitted (Pending Approval).',
          data: mapRegistration(record, tournaments, teams, players),
        };
      },

      update: async (id, body) => {
        const user = getCurrentUser();
        const regs = readList(KEYS.REGISTRATIONS);
        const idx = regs.findIndex((r) => String(r.id) === String(id));
        if (idx === -1) throw new ApiError('Registration not found.', { status: 404, userMessage: 'Registration not found.' });

        const existing = regs[idx];
        const nextStatus = body.status || existing.status;

        if (nextStatus === 'Approved' || nextStatus === 'Rejected') {
          requireAdmin(user);
        } else if (!isAdminUser(user) && String(existing.submittedByUserId) !== String(user.id)) {
          throw new ApiError('Permission denied.', { status: 403, userMessage: 'Permission denied.' });
        }

        const now = new Date().toISOString();
        regs[idx] = {
          ...existing,
          status: nextStatus,
          approvedAt: nextStatus === 'Approved' ? now : existing.approvedAt,
          approvedBy: nextStatus === 'Approved' ? user.fullName : existing.approvedBy,
          rejectionReason: nextStatus === 'Rejected' ? (body.rejectionReason || body.notes || 'Rejected by Admin') : null,
          updatedAt: now,
        };
        writeList(KEYS.REGISTRATIONS, regs);

        const tournaments = readList(KEYS.TOURNAMENTS);
        const teams = readList(KEYS.TEAMS);
        const players = readList(KEYS.PLAYERS);
        const mapped = mapRegistration(regs[idx], tournaments, teams, players);
        addNotification(`Registration ${nextStatus}`, `${mapped.teamName || 'Team'} in ${mapped.tournamentName || 'Tournament'} is now ${nextStatus}.`);
        return { success: true, message: `Registration ${nextStatus}.`, data: mapped };
      },

      remove: async (id) => {
        const user = getCurrentUser();
        const regs = readList(KEYS.REGISTRATIONS);
        const existing = regs.find((r) => String(r.id) === String(id));
        if (!existing) throw new ApiError('Registration not found.', { status: 404 });
        if (!isAdminUser(user) && String(existing.submittedByUserId) !== String(user.id)) {
          throw new ApiError('Access Denied – Admin permission required.', { status: 403, userMessage: 'Access Denied.' });
        }
        writeList(
          KEYS.REGISTRATIONS,
          regs.filter((r) => String(r.id) !== String(id))
        );
        return { success: true, data: null };
      },
    },

    matches: {
      listAll: async (params = {}) => {
        getCurrentUser();
        const tournaments = readList(KEYS.TOURNAMENTS);
        const teams = readList(KEYS.TEAMS);
        const players = readList(KEYS.PLAYERS);
        const scores = readList(KEYS.SCORES);
        const matches = readList(KEYS.MATCHES);
        const filtered = matches.filter((m) => {
          if (params.tournamentId && String(m.tournamentId) !== String(params.tournamentId)) return false;
          if (params.status && String(m.status) !== String(params.status)) return false;
          if (params.teamId && String(m.teamAId) !== String(params.teamId) && String(m.teamBId) !== String(params.teamId)) return false;
          return true;
        });
        return { success: true, data: filtered.map((m) => buildMatchView(m, tournaments, teams, players, scores)) };
      },
      createDirect: async (body) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const matches = readList(KEYS.MATCHES);
        const tournaments = readList(KEYS.TOURNAMENTS);
        const teams = readList(KEYS.TEAMS);
        const players = readList(KEYS.PLAYERS);
        const scores = readList(KEYS.SCORES);

        const approvedRegs = readList(KEYS.REGISTRATIONS).filter(
          (r) => String(r.tournamentId) === String(body.tournamentId) && r.status === 'Approved'
        );
        const approvedTeamIds = new Set(approvedRegs.map((r) => String(r.teamId)));
        if (approvedTeamIds.size > 0 && (!approvedTeamIds.has(String(body.teamAId)) || !approvedTeamIds.has(String(body.teamBId)))) {
          throw new ApiError('Both teams must have Approved tournament registration.', {
            status: 400,
            userMessage: 'Both teams must have Approved tournament registration before scheduling a fixture.',
          });
        }

        const m = {
          id: nextId('match', matches),
          tournamentId: String(body.tournamentId),
          teamAId: String(body.teamAId),
          teamBId: String(body.teamBId),
          matchNumber: matches.filter((x) => String(x.tournamentId) === String(body.tournamentId)).length + 1,
          stage: body.stage || 'LEAGUE',
          venue: body.venue || 'Main Ground',
          oversPerInnings: Number(body.oversPerInnings || 20),
          scheduledAt: body.scheduledAt || new Date().toISOString().slice(0, 16),
          status: 'SCHEDULED',
          createdAt: new Date().toISOString(),
        };
        matches.unshift(m);
        syncFixturesWithMatches(matches);
        return { success: true, data: buildMatchView(m, tournaments, teams, players, scores) };
      },
      updateDirect: async (id, body) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const matches = readList(KEYS.MATCHES);
        const idx = matches.findIndex((m) => String(m.id) === String(id));
        if (idx === -1) throw new ApiError('Match not found', { status: 404 });
        matches[idx] = { ...matches[idx], ...body, id: String(id), updatedAt: new Date().toISOString() };
        syncFixturesWithMatches(matches);
        return {
          success: true,
          data: buildMatchView(matches[idx], readList(KEYS.TOURNAMENTS), readList(KEYS.TEAMS), readList(KEYS.PLAYERS), readList(KEYS.SCORES)),
        };
      },
      reschedule: async (id, body) => api.matches.updateDirect(id, body),
      remove: async (id) => {
        const user = getCurrentUser();
        requireAdmin(user);
        syncFixturesWithMatches(readList(KEYS.MATCHES).filter((m) => String(m.id) !== String(id)));
        return { success: true, data: null };
      },
      liveList: async () => api.matches.listAll({ status: 'LIVE' }),
      historyList: async (tournamentId) => {
        const res = await api.matches.listAll({ tournamentId });
        const rows = (res.data || []).map((m) => ({
          ...m,
          homeTeamName: m.teamAName,
          awayTeamName: m.teamBName,
        }));
        return { success: true, data: rows };
      },
      get: async (id) => {
        getCurrentUser();
        const m = readList(KEYS.MATCHES).find((x) => String(x.id) === String(id));
        if (!m) throw new ApiError('Match not found', { status: 404 });
        return {
          success: true,
          data: buildMatchView(m, readList(KEYS.TOURNAMENTS), readList(KEYS.TEAMS), readList(KEYS.PLAYERS), readList(KEYS.SCORES)),
        };
      },
      historyDetail: async (id) => {
        const scRes = await api.matches.scorecard(id);
        return {
          success: true,
          data: {
            scorecard: scRes.data,
            corrections: [],
          },
        };
      },
      eligiblePlayers: async (id) => {
        const mRes = await api.matches.get(id);
        const m = mRes.data;
        const players = readList(KEYS.PLAYERS);
        const teams = readList(KEYS.TEAMS);
        return {
          success: true,
          data: {
            teamAPlayers: players.filter((p) => String(p.teamId) === String(m.teamAId)).map((p) => normalizePlayer(p, teams)),
            teamBPlayers: players.filter((p) => String(p.teamId) === String(m.teamBId)).map((p) => normalizePlayer(p, teams)),
          },
        };
      },
      savePlayingXi: async (id, body) => {
        const user = getCurrentUser();
        requireAdmin(user);
        return api.matches.updateDirect(id, { playingXi: body });
      },
      recordToss: async (id, body) => {
        const user = getCurrentUser();
        requireAdmin(user);
        return api.matches.updateDirect(id, { toss: body, status: 'TOSS_COMPLETED' });
      },
      startInnings: async (id, body) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const scores = readList(KEYS.SCORES);
        const existing = scores.filter((s) => String(s.matchId) === String(id));
        const inn = {
          id: nextId('inn', scores),
          matchId: String(id),
          inningsNumber: existing.length + 1,
          battingTeamId: String(body.battingTeamId),
          bowlingTeamId: String(body.bowlingTeamId),
          strikerId: body.strikerId || null,
          nonStrikerId: body.nonStrikerId || null,
          bowlerId: body.bowlerId || null,
          status: 'IN_PROGRESS',
          deliveries: [],
        };
        scores.push(inn);
        writeList(KEYS.SCORES, scores);
        await api.matches.updateDirect(id, { status: 'LIVE' });
        return { success: true, data: inn };
      },
      updateActivePlayers: async (inningsId, body) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const scores = readList(KEYS.SCORES);
        const idx = scores.findIndex((s) => String(s.id) === String(inningsId));
        if (idx === -1) throw new ApiError('Innings not found', { status: 404 });
        scores[idx] = { ...scores[idx], ...body };
        writeList(KEYS.SCORES, scores);
        return { success: true, data: scores[idx] };
      },
      recordDelivery: async (inningsId, body) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const scores = readList(KEYS.SCORES);
        const idx = scores.findIndex((s) => String(s.id) === String(inningsId));
        if (idx === -1) throw new ApiError('Innings not found', { status: 404 });
        const inn = scores[idx];
        if (inn.status === 'COMPLETED') {
          throw new ApiError('Innings is already completed.', { status: 400, userMessage: 'Innings is already completed.' });
        }
        if (inn.awaitingNextBowler) {
          throw new ApiError('Over completed. Please select the next over bowler before continuing.', {
            status: 400,
            userMessage: 'Over completed. Please select the next over bowler first.',
          });
        }

        const allPlayers = readList(KEYS.PLAYERS);
        const matches = readList(KEYS.MATCHES);
        const match = matches.find((m) => String(m.id) === String(inn.matchId));
        const beforeStats = computeInningsStats(inn, allPlayers);

        const extraType = String(body.extraType || 'NONE').toUpperCase();
        const isWide = extraType === 'WIDE';
        const isNoBall = extraType === 'NO_BALL';
        const isPenalty = extraType === 'PENALTY';
        const legalDelivery = !isWide && !isNoBall && !isPenalty;
        const runsOffBat = Number(body.runsOffBat || 0);
        const extraRuns = Number(body.extraRuns !== undefined ? body.extraRuns : (isWide || isNoBall ? 1 : 0));
        const totalBallRuns = runsOffBat + extraRuns;
        const nextLegal = beforeStats.legalBalls + (legalDelivery ? 1 : 0);
        const nextRuns = beforeStats.runs + totalBallRuns;
        const nextWickets = beforeStats.wickets + (body.wicket ? 1 : 0);

        const ballEvent = {
          matchId: inn.matchId,
          inningsId: inn.id,
          overNumber: Math.floor(beforeStats.legalBalls / 6) + 1,
          ballNumber: (beforeStats.legalBalls % 6) + (legalDelivery ? 1 : 0),
          strikerId: body.strikerId || inn.strikerId,
          nonStrikerId: inn.nonStrikerId,
          bowlerId: body.bowlerId || inn.bowlerId,
          prevStrikerId: inn.strikerId,
          prevNonStrikerId: inn.nonStrikerId,
          prevBowlerId: inn.bowlerId,
          prevPreviousBowlerId: inn.previousBowlerId || null,
          runsOffBat,
          extraRuns,
          extraType,
          wicket: Boolean(body.wicket),
          dismissalType: body.dismissalType || null,
          fielderId: body.fielderId || null,
          dismissedPlayerId: body.dismissedPlayerId || null,
          legalDelivery,
          teamTotalAfterBall: nextRuns,
          wicketsAfterBall: nextWickets,
          timestamp: new Date().toISOString(),
        };

        inn.deliveries.push(ballEvent);

        // Strike rotation rules
        let curStriker = inn.strikerId;
        let curNonStriker = inn.nonStrikerId;
        if (ballEvent.wicket && body.nextBatterId) {
          if (String(ballEvent.dismissedPlayerId || curStriker) === String(curNonStriker)) {
            curNonStriker = String(body.nextBatterId);
          } else {
            curStriker = String(body.nextBatterId);
          }
        }

        let runningRunsForRotation = runsOffBat;
        if (extraType === 'BYE' || extraType === 'LEG_BYE') runningRunsForRotation += extraRuns;
        else if (isWide && extraRuns > 1) runningRunsForRotation += extraRuns - 1;
        if (runningRunsForRotation % 2 === 1) {
          [curStriker, curNonStriker] = [curNonStriker, curStriker];
        }

        // Check automatic innings completion conditions
        const maxOvers = Number(match?.oversPerInnings || 20);
        const maxBalls = maxOvers * 6;
        const batSquadCount = allPlayers.filter((p) => String(p.teamId) === String(inn.battingTeamId)).length;
        const maxWickets = Math.min(10, Math.max(1, batSquadCount - 1));
        const inn1 = scores.find((s) => String(s.matchId) === String(inn.matchId) && Number(s.inningsNumber) === 1);
        const inn1Runs = inn1 ? computeInningsStats(inn1, allPlayers).runs : null;
        const target = Number(inn.inningsNumber) === 2 && inn1Runs !== null ? inn1Runs + 1 : null;

        const allOversCompleted = nextLegal >= maxBalls;
        const allOut = nextWickets >= maxWickets;
        const targetAchieved = target !== null && nextRuns >= target;
        const inningsCompleted = allOversCompleted || allOut || targetAchieved;

        const overCompleted = legalDelivery && nextLegal > 0 && nextLegal % 6 === 0;
        if (overCompleted) {
          // Swap strike once at end of completed over
          [curStriker, curNonStriker] = [curNonStriker, curStriker];
        }

        inn.strikerId = curStriker;
        inn.nonStrikerId = curNonStriker;

        if (inningsCompleted) {
          inn.status = 'COMPLETED';
          inn.awaitingNextBowler = false;
        } else if (overCompleted) {
          inn.previousBowlerId = inn.bowlerId;
          inn.awaitingNextBowler = true;
          inn.currentOver = Math.floor(nextLegal / 6) + 1;
          inn.legalBallCount = 0;
        } else {
          inn.currentOver = Math.floor(nextLegal / 6) + 1;
          inn.legalBallCount = nextLegal % 6;
        }

        writeList(KEYS.SCORES, scores);

        // Mirror structured ballEvents into cricmate_matches
        const mIdx = matches.findIndex((m) => String(m.id) === String(inn.matchId));
        if (mIdx !== -1) {
          const matchEvents = scores.filter((s) => String(s.matchId) === String(inn.matchId)).flatMap((s) => s.deliveries);
          matches[mIdx] = { ...matches[mIdx], ballEvents: matchEvents };
          syncFixturesWithMatches(matches);
        }

        return api.matches.scorecard(inn.matchId);
      },
      selectNextBowler: async (inningsId, bowlerId) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const scores = readList(KEYS.SCORES);
        const idx = scores.findIndex((s) => String(s.id) === String(inningsId));
        if (idx === -1) throw new ApiError('Innings not found', { status: 404 });
        const inn = scores[idx];
        if (inn.status === 'COMPLETED') {
          throw new ApiError('Innings is already completed.', { status: 400 });
        }

        const allPlayers = readList(KEYS.PLAYERS);
        const matches = readList(KEYS.MATCHES);
        const match = matches.find((m) => String(m.id) === String(inn.matchId));
        const maxOversPerBowler = Math.max(1, Math.ceil(Number(match?.oversPerInnings || 20) / 5));

        const bowlPl = allPlayers.find((p) => String(p.id) === String(bowlerId) && String(p.teamId) === String(inn.bowlingTeamId));
        if (!bowlPl) {
          throw new ApiError('Selected bowler does not belong to the bowling team.', {
            status: 400,
            userMessage: 'Selected bowler must belong to the bowling team.',
          });
        }

        const stats = computeInningsStats(inn, allPlayers);
        const atStartOfOver = stats.legalBalls % 6 === 0;
        if ((inn.awaitingNextBowler || atStartOfOver) && inn.previousBowlerId && String(bowlerId) === String(inn.previousBowlerId)) {
          throw new ApiError('The previous over bowler cannot bowl consecutive overs.', {
            status: 400,
            userMessage: 'Previous over bowler cannot bowl consecutive overs.',
          });
        }

        const bStat = stats.bowling.find((b) => String(b.playerId) === String(bowlerId));
        if (bStat && bStat.legalBalls >= maxOversPerBowler * 6) {
          throw new ApiError(`Bowler has reached maximum quota of ${maxOversPerBowler} overs.`, {
            status: 400,
            userMessage: `${bowlPl.name} has already bowled the maximum ${maxOversPerBowler} overs.`,
          });
        }

        inn.bowlerId = String(bowlerId);
        inn.awaitingNextBowler = false;
        writeList(KEYS.SCORES, scores);
        return api.matches.scorecard(inn.matchId);
      },
      undoDelivery: async (inningsId) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const scores = readList(KEYS.SCORES);
        const idx = scores.findIndex((s) => String(s.id) === String(inningsId));
        if (idx === -1) throw new ApiError('Innings not found', { status: 404 });
        const inn = scores[idx];
        const popped = inn.deliveries.pop();
        if (popped) {
          inn.status = 'IN_PROGRESS';
          inn.awaitingNextBowler = false;
          if (popped.prevStrikerId) inn.strikerId = popped.prevStrikerId;
          if (popped.prevNonStrikerId) inn.nonStrikerId = popped.prevNonStrikerId;
          if (popped.prevBowlerId) inn.bowlerId = popped.prevBowlerId;
          inn.previousBowlerId = popped.prevPreviousBowlerId || null;
        }
        writeList(KEYS.SCORES, scores);
        const matches = readList(KEYS.MATCHES);
        const mIdx = matches.findIndex((m) => String(m.id) === String(inn.matchId));
        if (mIdx !== -1) {
          const matchEvents = scores.filter((s) => String(s.matchId) === String(inn.matchId)).flatMap((s) => s.deliveries);
          matches[mIdx] = { ...matches[mIdx], ballEvents: matchEvents };
          syncFixturesWithMatches(matches);
        }
        return api.matches.scorecard(inn.matchId);
      },
      endOver: async (inningsId, nextBowlerId = null) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const scores = readList(KEYS.SCORES);
        const idx = scores.findIndex((s) => String(s.id) === String(inningsId));
        if (idx === -1) throw new ApiError('Innings not found', { status: 404 });
        const inn = scores[idx];
        [inn.strikerId, inn.nonStrikerId] = [inn.nonStrikerId, inn.strikerId];
        if (nextBowlerId) inn.bowlerId = String(nextBowlerId);
        writeList(KEYS.SCORES, scores);
        return api.matches.scorecard(inn.matchId);
      },
      resetInnings: async (inningsId) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const scores = readList(KEYS.SCORES);
        const idx = scores.findIndex((s) => String(s.id) === String(inningsId));
        if (idx === -1) throw new ApiError('Innings not found', { status: 404 });
        scores[idx].deliveries = [];
        writeList(KEYS.SCORES, scores);
        return api.matches.scorecard(scores[idx].matchId);
      },
      endInnings: async (inningsId) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const scores = readList(KEYS.SCORES);
        const idx = scores.findIndex((s) => String(s.id) === String(inningsId));
        if (idx === -1) throw new ApiError('Innings not found', { status: 404 });
        scores[idx].status = 'COMPLETED';
        writeList(KEYS.SCORES, scores);
        return { success: true, data: scores[idx] };
      },
      correctDelivery: async () => ({ success: true, data: null }),
      completeMatch: async (id) => {
        const user = getCurrentUser();
        requireAdmin(user);
        const scRes = await api.matches.scorecard(id);
        const sc = scRes.data;
        const inns = sc.innings || [];
        let winnerTeamId = null;
        let winnerTeamName = null;
        let resultSummary = 'Match completed';
        if (inns.length >= 2) {
          const i1 = inns[0];
          const i2 = inns[1];
          if (i1.runs > i2.runs) {
            winnerTeamId = i1.battingTeamId;
            winnerTeamName = i1.battingTeamName;
            resultSummary = `${winnerTeamName} won by ${i1.runs - i2.runs} runs`;
          } else if (i2.runs > i1.runs) {
            winnerTeamId = i2.battingTeamId;
            winnerTeamName = i2.battingTeamName;
            resultSummary = `${winnerTeamName} won by ${Math.max(1, 10 - i2.wickets)} wickets`;
          } else {
            resultSummary = 'Match Tied';
          }
        }
        const updated = await api.matches.updateDirect(id, {
          status: 'COMPLETED',
          winnerTeamId,
          winnerTeamName,
          resultSummary,
          completedAt: new Date().toISOString(),
        });
        return updated;
      },
      scorecard: async (id) => {
        getCurrentUser();
        const mRes = await api.matches.get(id);
        const m = mRes.data;
        const rawInns = m.inningsSummary || [];
        const inn1Runs = rawInns[0]?.runs ?? null;
        const maxBalls = Number(m.oversPerInnings || 20) * 6;

        const innings = rawInns.map((inn) => {
          const targetRuns = Number(inn.inningsNumber) === 2 && inn1Runs !== null ? inn1Runs + 1 : null;
          const runRate = inn.legalBalls > 0 ? Number((inn.runs / (inn.legalBalls / 6)).toFixed(2)) : 0;
          const remBalls = Math.max(0, maxBalls - inn.legalBalls);
          const requiredRunRate = targetRuns && remBalls > 0 ? Number((Math.max(0, targetRuns - inn.runs) / (remBalls / 6)).toFixed(2)) : 0;
          const battingTable = (inn.batting || []).map((b) => ({
            ...b,
            fours: b.fours ?? 0,
            sixes: b.sixes ?? 0,
          }));
          const bowlingTable = (inn.bowling || []).map((bw) => ({
            ...bw,
            oversText: bw.overs || '0.0',
            maidens: bw.maidens ?? 0,
          }));
          return {
            ...inn,
            totalRuns: inn.runs,
            totalWickets: inn.wickets,
            oversText: inn.overs || '0.0',
            runRate,
            targetRuns,
            requiredRunRate,
            battingTable,
            bowlingTable,
            extrasBreakdown: inn.extras || { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0, total: 0 },
          };
        });

        return {
          success: true,
          data: {
            match: m,
            matchId: m.id,
            tournamentName: m.tournamentName,
            matchNumber: m.matchNumber || 1,
            venue: m.venue || 'TBD',
            status: m.status,
            resultSummary: m.resultSummary || '',
            homeTeamName: m.teamAName,
            awayTeamName: m.teamBName,
            innings,
          },
        };
      },
      liveScorecard: async (id) => api.matches.scorecard(id),
    },

    notifications: {
      list: async () => {
        getCurrentUser();
        return { success: true, data: readList(KEYS.NOTIFICATIONS) };
      },
      markRead: async (id) => {
        const list = readList(KEYS.NOTIFICATIONS).map((n) => (String(n.id) === String(id) ? { ...n, isRead: true } : n));
        writeList(KEYS.NOTIFICATIONS, list);
        return { success: true };
      },
      markAllRead: async () => {
        const list = readList(KEYS.NOTIFICATIONS).map((n) => ({ ...n, isRead: true }));
        writeList(KEYS.NOTIFICATIONS, list);
        return { success: true };
      },
    },

    async ensureSession({ redirectOnFail = true } = {}) {
      try {
        const res = await api.auth.me();
        return res.data;
      } catch (err) {
        if (err.status === 401 && redirectOnFail) {
          global.location.replace(`login.html?next=${encodeURIComponent(global.location.pathname.split('/').pop() || 'login.html')}`);
          return null;
        }
        throw err;
      }
    },

    async updateHealthBadge() {
      const pill = document.getElementById('api-health-pill');
      if (!pill) return;
      pill.className = 'badge badge-green';
      pill.textContent = 'SessionStorage Active';
    },
  };

  seedDefaultUsers();
  purgeDemoRecords();

  global.CricMateAPI = api;
})(window);
