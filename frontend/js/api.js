/**
 * CricMate Real Backend API Client (Node.js + Express + MongoDB Atlas).
 * All auth, teams, players, tournaments, fixtures, and live scoring data
 * are persisted in the backend database rather than browser sessionStorage.
 */
(function initApi(global) {
  const cfg = global.CricMateConfig || {
    API_BASE_URL: 'http://localhost:5000/api',
    REQUEST_TIMEOUT_MS: 15000,
  };

  const TOKEN_KEY = 'cricmate_auth_token';

  class ApiError extends Error {
    constructor(message, { status = 400, code = 'BAD_REQUEST', userMessage = message, details = null } = {}) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      this.userMessage = userMessage || message;
      this.details = details;
    }
  }

  function getSocketToken() {
    try {
      return global.localStorage.getItem(TOKEN_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function setSocketToken(token) {
    try {
      if (token) {
        global.localStorage.setItem(TOKEN_KEY, String(token));
      } else {
        global.localStorage.removeItem(TOKEN_KEY);
      }
    } catch (_) {
      // Ignore storage errors
    }
  }

  function buildQuery(params = {}) {
    const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
    if (!entries.length) return '';
    return '?' + new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
  }

  async function request(path, { method = 'GET', body, timeoutMs } = {}) {
    const baseUrl = (global.CricMateConfig && global.CricMateConfig.API_BASE_URL) || cfg.API_BASE_URL;
    const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || cfg.REQUEST_TIMEOUT_MS || 15000);

    const headers = {};
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const token = getSocketToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
      response = await global.fetch(url, {
        method,
        headers,
        credentials: 'include',
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      if (err && err.name === 'AbortError') {
        throw new ApiError('Request timed out', {
          status: 408,
          code: 'TIMEOUT',
          userMessage: 'Server request timed out. Please try again.',
        });
      }
      throw new ApiError('Network error', {
        status: 0,
        code: 'NETWORK_ERROR',
        userMessage: 'Unable to reach CricMate server. Please check your internet connection.',
      });
    }
    clearTimeout(timer);

    let payload = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      payload = await response.json().catch(() => null);
    } else {
      const text = await response.text().catch(() => '');
      payload = text ? { message: text } : null;
    }

    if (!response.ok) {
      const msg = payload?.message || payload?.error || `Request failed (${response.status})`;
      if (response.status === 401 && path !== '/auth/login' && path !== '/auth/register') {
        setSocketToken('');
      }
      throw new ApiError(msg, {
        status: response.status,
        code: payload?.code || 'API_ERROR',
        userMessage: msg,
        details: payload?.details || null,
      });
    }

    return payload || { success: true, data: null };
  }

  const api = {
    ApiError,
    request,
    getSocketToken,
    setSocketToken,

    async health() {
      return request('/health');
    },

    async updateHealthBadge() {
      const pill = document.getElementById('api-health-pill');
      if (!pill) return;
      try {
        const res = await api.health();
        const connected = res?.database === 'connected';
        pill.className = connected ? 'badge badge-green' : 'badge badge-amber';
        pill.textContent = connected ? 'Database Connected' : 'DB Reconnecting';
      } catch (_) {
        pill.className = 'badge badge-red';
        pill.textContent = 'Server Offline';
      }
    },

    async dashboard() {
      return request('/dashboard');
    },

    auth: {
      register: async (body) => {
        const res = await request('/auth/register', { method: 'POST', body });
        const token = res?.data?.token || res?.data?.accessToken || '';
        if (token) setSocketToken(token);
        return res;
      },
      login: async (body) => {
        const res = await request('/auth/login', { method: 'POST', body });
        const token = res?.data?.token || res?.data?.accessToken || '';
        if (token) setSocketToken(token);
        return res;
      },
      logout: async () => {
        try {
          return await request('/auth/logout', { method: 'POST' });
        } finally {
          setSocketToken('');
        }
      },
      me: async () => request('/auth/me'),
      updateMe: async (body) => request('/auth/me', { method: 'PUT', body }),
      forgotPassword: async (body) => request('/auth/forgot-password', { method: 'POST', body }),
      validateResetToken: async (token) =>
        request(`/auth/reset-password/validate${buildQuery({ token })}`),
      resetPassword: async (body) => request('/auth/reset-password', { method: 'POST', body }),
      changePassword: async (body) => request('/auth/change-password', { method: 'POST', body }),
    },

    teams: {
      list: async (params = {}) => request(`/teams${buildQuery(params)}`),
      my: async () => request('/teams/my'),
      get: async (id) => request(`/teams/${encodeURIComponent(id)}`),
      create: async (body) => request('/teams', { method: 'POST', body }),
      update: async (id, body) => request(`/teams/${encodeURIComponent(id)}`, { method: 'PUT', body }),
      remove: async (id) => request(`/teams/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      listPlayers: async (teamId) => request(`/teams/${encodeURIComponent(teamId)}/players`),
      addPlayer: async (teamId, body) =>
        request(`/teams/${encodeURIComponent(teamId)}/players`, { method: 'POST', body }),
      removePlayer: async (teamId, playerId) =>
        request(`/teams/${encodeURIComponent(teamId)}/players/${encodeURIComponent(playerId)}`, { method: 'DELETE' }),
    },

    players: {
      list: async (search = '') => request(`/players${buildQuery({ search })}`),
      get: async (id) => request(`/players/${encodeURIComponent(id)}`),
      create: async (body) => request('/players', { method: 'POST', body }),
      update: async (id, body) => request(`/players/${encodeURIComponent(id)}`, { method: 'PUT', body }),
      remove: async (id) => request(`/players/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      statistics: async (id) => request(`/players/${encodeURIComponent(id)}/statistics`),
    },

    tournaments: {
      list: async (params = {}) => request(`/tournaments${buildQuery(params)}`),
      get: async (id) => request(`/tournaments/${encodeURIComponent(id)}`),
      create: async (body) => request('/tournaments', { method: 'POST', body }),
      update: async (id, body) => request(`/tournaments/${encodeURIComponent(id)}`, { method: 'PUT', body }),
      remove: async (id) => request(`/tournaments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      previewEligible: async (tournamentId, teamId) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/registrations/eligible-preview${buildQuery({ teamId })}`),
      eligiblePreview: async (tournamentId, teamId) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/registrations/eligible-preview${buildQuery({ teamId })}`),
      registerTeam: async (tournamentId, body) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/registrations`, { method: 'POST', body }),
      listTeams: async (tournamentId, status) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/teams${buildQuery({ status })}`),
      listRegistrations: async (tournamentId, status) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/teams${buildQuery({ status })}`),
      approveRegistration: async (tournamentId, registrationId, body = {}) =>
        request(
          `/tournaments/${encodeURIComponent(tournamentId)}/registrations/${encodeURIComponent(registrationId)}/approve`,
          { method: 'POST', body }
        ),
      rejectRegistration: async (tournamentId, registrationId, body = {}) =>
        request(
          `/tournaments/${encodeURIComponent(tournamentId)}/registrations/${encodeURIComponent(registrationId)}/reject`,
          { method: 'POST', body }
        ),
      generateFixtures: async (tournamentId, body = {}) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/fixtures/generate`, { method: 'POST', body }),
      createFixture: async (tournamentId, body) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/fixtures`, { method: 'POST', body }),
      listFixtures: async (tournamentId) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/fixtures`),
      fixtures: async (tournamentId) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/fixtures`),
      pointsTable: async (tournamentId) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/points-table`),
      leaderboard: async (tournamentId) =>
        request(`/tournaments/${encodeURIComponent(tournamentId)}/leaderboard`),
    },

    registrations: {
      list: async (params = {}) => request(`/registrations${buildQuery(params)}`),
      create: async (body) => request('/registrations', { method: 'POST', body }),
      update: async (id, body) => request(`/registrations/${encodeURIComponent(id)}`, { method: 'PUT', body }),
      remove: async (id) => request(`/registrations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    },

    matches: {
      listAll: async (params = {}) => request(`/matches${buildQuery(params)}`),
      create: async (body) => request('/matches', { method: 'POST', body }),
      createDirect: async (body) => request('/matches', { method: 'POST', body }),
      update: async (id, body) => request(`/matches/${encodeURIComponent(id)}`, { method: 'PUT', body }),
      updateDirect: async (id, body) => request(`/matches/${encodeURIComponent(id)}`, { method: 'PUT', body }),
      remove: async (id) => request(`/matches/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      live: async () => request('/matches/live'),
      liveList: async () => request('/matches/live'),
      history: async (params = {}) => request(`/matches/history${buildQuery(params)}`),
      historyList: async (params = {}) => request(`/matches/history${buildQuery(params)}`),
      historyDetail: async (id) => request(`/matches/${encodeURIComponent(id)}/history`),
      get: async (id) => request(`/matches/${encodeURIComponent(id)}`),
      eligiblePlayers: async (id) => request(`/matches/${encodeURIComponent(id)}/eligible-players`),
      savePlayingXi: async (id, body) =>
        request(`/matches/${encodeURIComponent(id)}/playing-xi`, { method: 'POST', body }),
      recordToss: async (id, body) =>
        request(`/matches/${encodeURIComponent(id)}/toss`, { method: 'POST', body }),
      startInnings: async (id, body) =>
        request(`/matches/${encodeURIComponent(id)}/innings`, { method: 'POST', body }),
      recordBall: async (id, body) =>
        request(`/matches/${encodeURIComponent(id)}/balls`, { method: 'POST', body }),
      recordDelivery: async (inningsId, body) => api.innings.recordDelivery(inningsId, body),
      undo: async (id) => request(`/matches/${encodeURIComponent(id)}/undo`, { method: 'POST' }),
      undoDelivery: async (inningsId) => api.innings.undoDelivery(inningsId),
      updateActivePlayers: async (inningsId, body) => api.innings.setActivePlayers(inningsId, body),
      selectNextBowler: async (inningsId, bowlerId) =>
        api.innings.setActivePlayers(inningsId, { bowlerId }),
      endOver: async (inningsId) => api.innings.setActivePlayers(inningsId, { rotateStrike: true }),
      endInnings: async (inningsId) => api.innings.end(inningsId),
      resetInnings: async (inningsId) => api.innings.undoDelivery(inningsId),
      reschedule: async (id, body) =>
        request(`/matches/${encodeURIComponent(id)}/schedule`, { method: 'PUT', body }),
      complete: async (id) => request(`/matches/${encodeURIComponent(id)}/complete`, { method: 'POST' }),
      completeMatch: async (id) => request(`/matches/${encodeURIComponent(id)}/complete`, { method: 'POST' }),
      scorecard: async (id) => request(`/matches/${encodeURIComponent(id)}/scorecard`),
      liveScorecard: async (id) => request(`/matches/${encodeURIComponent(id)}/live`),
    },

    innings: {
      setActivePlayers: async (inningsId, body) =>
        request(`/innings/${encodeURIComponent(inningsId)}/active-players`, { method: 'PUT', body }),
      recordDelivery: async (inningsId, body) =>
        request(`/innings/${encodeURIComponent(inningsId)}/deliveries`, { method: 'POST', body }),
      undoDelivery: async (inningsId) =>
        request(`/innings/${encodeURIComponent(inningsId)}/undo`, { method: 'POST' }),
      end: async (inningsId) =>
        request(`/innings/${encodeURIComponent(inningsId)}/end`, { method: 'POST' }),
      correctDelivery: async (inningsId, body) =>
        request(`/innings/${encodeURIComponent(inningsId)}/corrections`, { method: 'POST', body }),
    },

    notifications: {
      list: async () => request('/notifications'),
      markRead: async (id) => request(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PUT' }),
      markAllRead: async () => request('/notifications/read-all', { method: 'PUT' }),
    },

    async ensureSession({ redirectOnFail = true } = {}) {
      try {
        const res = await api.auth.me();
        return res.data;
      } catch (err) {
        if (err.status === 401 && redirectOnFail) {
          setSocketToken('');
          const next = global.location.pathname.split('/').pop() || 'login.html';
          global.location.replace(`login.html?next=${encodeURIComponent(next)}`);
          return null;
        }
        throw err;
      }
    },
  };

  global.CricMateAPI = api;
})(window);
