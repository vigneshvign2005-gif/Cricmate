(async function initLeaderboardPage() {
  const {
    qs,
    qsa,
    escapeHtml,
    getParam,
    renderAppShell,
    getPortalRole,
    renderErrorBanner,
    renderLoading,
    renderEmpty,
  } = window.CricMateUtils;
  const api = window.CricMateAPI;

  const errorEl = qs('#page-error');
  let user;
  try {
    user = await api.ensureSession({ redirectOnFail: true });
    if (!user) return;
  } catch (err) {
    renderErrorBanner(errorEl, err, () => window.location.reload());
    return;
  }

  const isPlayer = getPortalRole(user) === 'PLAYER';
  const reqTab = getParam('tab') || '';

  renderAppShell({
    activeKey: reqTab === 'team' ? 'points' : 'leaderboard',
    pageTitle: isPlayer ? (reqTab === 'team' ? 'Team Performance' : 'My Performance') : 'Performance Analysis',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  const tournSelect = qs('#lb-tourn-select');
  const teamFilter = qs('#lb-team-filter');
  const wrap = qs('#leaderboard-wrap');
  const myPerfCard = qs('#my-performance-card');
  let activeBoard = reqTab === 'team' ? 'teamPerformance' : 'topRunScorers';
  let lastData = null;

  function resolvePlayerContext() {
    try {
      const teams = JSON.parse(window.sessionStorage.getItem('cricmate_teams') || '[]');
      const players = JSON.parse(window.sessionStorage.getItem('cricmate_players') || '[]');
      const myPlayer =
        players.find((p) => String(p.name || '').trim().toLowerCase() === String(user.fullName || '').trim().toLowerCase()) ||
        null;
      const ownedTeam = teams.find((t) => String(t.managerUserId) === String(user.id)) || null;
      const myTeam = myPlayer
        ? teams.find((t) => String(t.id) === String(myPlayer.teamId)) || ownedTeam
        : ownedTeam;
      return { myPlayer, myTeam };
    } catch (_) {
      return { myPlayer: null, myTeam: null };
    }
  }

  function renderMyPerformance(data) {
    if (!myPerfCard) return;
    const { myPlayer, myTeam } = resolvePlayerContext();
    if (!isPlayer && reqTab !== 'my') {
      myPerfCard.classList.add('hidden');
      return;
    }

    myPerfCard.classList.remove('hidden');
    if (!myPlayer) {
      myPerfCard.innerHTML = `
        <div class="card-header">
          <div>
            <h2 class="card-title">My Performance — ${escapeHtml(user.fullName)}</h2>
            <p class="card-subtitle">${myTeam ? `Team: ${escapeHtml(myTeam.name)}` : 'No player profile linked yet'}</p>
          </div>
        </div>
        <div class="empty-state">
          <h4>No Player Statistics Linked Yet</h4>
          <p>Add a player matching your name (<strong>${escapeHtml(user.fullName)}</strong>) to a team and complete a match to track your personal stats.</p>
        </div>
      `;
      return;
    }

    const bat = (data.topRunScorers || []).find((b) => String(b.playerId) === String(myPlayer.id)) || {};
    const bowl = (data.topWicketTakers || []).find((b) => String(b.playerId) === String(myPlayer.id)) || {};

    myPerfCard.innerHTML = `
      <div class="card-header">
        <div>
          <h2 class="card-title">My Performance — ${escapeHtml(myPlayer.name)}</h2>
          <p class="card-subtitle">Team: <strong>${escapeHtml(myTeam ? myTeam.name : 'Unassigned')}</strong> &bull; ${escapeHtml(myPlayer.role || 'Player')}</p>
        </div>
        <span class="badge badge-green">#${escapeHtml(myPlayer.jerseyNumber ?? '-')}</span>
      </div>
      <div class="kpi-grid" style="grid-template-columns:repeat(5,minmax(0,1fr))">
        <div class="kpi-card"><div class="kpi-label">Matches</div><div class="kpi-value">${bat.matches || bowl.matches || 0}</div></div>
        <div class="kpi-card"><div class="kpi-label">Runs (HS)</div><div class="kpi-value">${bat.runs ?? 0}</div><div class="kpi-meta">HS: ${bat.highestScore ?? 0} &bull; 4s/6s: ${bat.fours ?? 0}/${bat.sixes ?? 0}</div></div>
        <div class="kpi-card"><div class="kpi-label">Avg / SR</div><div class="kpi-value" style="font-size:20px">${Number(bat.average || 0).toFixed(2)}</div><div class="kpi-meta">SR: ${Number(bat.strikeRate || 0).toFixed(1)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Wickets</div><div class="kpi-value">${bowl.wickets ?? 0}</div><div class="kpi-meta">Best: ${escapeHtml(bowl.bestBowling || '-')}</div></div>
        <div class="kpi-card"><div class="kpi-label">Economy</div><div class="kpi-value" style="font-size:20px">${Number(bowl.economy || 0).toFixed(2)}</div><div class="kpi-meta">Overs: ${escapeHtml(bowl.overs || '0.0')}</div></div>
      </div>
    `;
  }

  function renderBoard() {
    if (!lastData) return;
    renderMyPerformance(lastData);

    const search = (qs('#lb-player-search')?.value || '').trim().toLowerCase();
    const { myTeam } = resolvePlayerContext();
    const effectiveTeamFilter = isPlayer && reqTab === 'team' && myTeam ? String(myTeam.id) : (teamFilter?.value || '');
    const rawRows = lastData[activeBoard] || [];
    const rows = rawRows.filter((r) => {
      if (effectiveTeamFilter && String(r.teamId || '') !== effectiveTeamFilter) return false;
      if (!search) return true;
      return `${r.playerName || ''} ${r.teamName || ''}`.toLowerCase().includes(search);
    });

    if (!rows.length) {
      renderEmpty(
        wrap,
        rawRows.length ? 'No Matching Records' : 'No Completed Match Stats Yet',
        rawRows.length ? 'Try clearing the team or search filter.' : 'Complete at least one match to compute statistics.'
      );
      return;
    }

    if (activeBoard === 'teamPerformance') {
      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Team</th><th>M</th><th>W</th><th>L</th><th>Runs</th><th>Wkts</th><th>Run Rate</th><th>Recent</th><th>Top Batter</th><th>Top Bowler</th></tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (tp) => `
                <tr>
                  <td><strong>${escapeHtml(tp.teamName)}</strong> (${escapeHtml(tp.teamShortName)})</td>
                  <td class="mono">${tp.matchesPlayed}</td>
                  <td class="mono">${tp.wins}</td>
                  <td class="mono">${tp.losses}</td>
                  <td class="mono">${tp.totalRuns}</td>
                  <td class="mono">${tp.totalWickets}</td>
                  <td class="mono">${Number(tp.runRate || 0).toFixed(2)}</td>
                  <td class="mono">${escapeHtml((tp.recentResults || []).slice(-5).join(' ') || '-')}</td>
                  <td class="muted">${escapeHtml(tp.topBatsman || '-')}</td>
                  <td class="muted">${escapeHtml(tp.topBowler || '-')}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    if (activeBoard === 'playerOfTournamentStandings') {
      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>#</th><th>Player</th><th>Team</th><th>Runs</th><th>Wkts</th><th>MVP Pts</th></tr></thead>
            <tbody>
              ${rows
                .map(
                  (r, i) => `
                  <tr>
                    <td class="mono">${i + 1}</td>
                    <td><strong>${escapeHtml(r.playerName)}</strong></td>
                    <td class="muted">${escapeHtml(r.teamName)}</td>
                    <td class="mono">${r.runs ?? 0}</td>
                    <td class="mono">${r.wickets ?? 0}</td>
                    <td class="mono"><strong>${r.fantasyPoints ?? 0}</strong></td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    if (activeBoard === 'topWicketTakers' || activeBoard === 'bestEconomies') {
      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>#</th><th>Player</th><th>Team</th><th>M</th><th>O</th><th>R</th><th>W</th><th>Best</th><th>Econ</th></tr></thead>
            <tbody>
              ${rows
                .map(
                  (r, i) => `
                  <tr>
                    <td class="mono">${i + 1}</td>
                    <td><strong>${escapeHtml(r.playerName)}</strong></td>
                    <td class="muted">${escapeHtml(r.teamName)}</td>
                    <td class="mono">${r.matches ?? 0}</td>
                    <td class="mono">${escapeHtml(r.overs || '0.0')}</td>
                    <td class="mono">${r.runsConceded ?? 0}</td>
                    <td class="mono"><strong>${r.wickets ?? 0}</strong></td>
                    <td class="mono">${escapeHtml(r.bestBowling || '-')}</td>
                    <td class="mono">${Number(r.economy || 0).toFixed(2)}</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    wrap.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>#</th><th>Player</th><th>Team</th><th>M</th><th>Runs</th><th>HS</th><th>Avg</th><th>SR</th><th>4s</th><th>6s</th></tr></thead>
          <tbody>
            ${rows
              .map(
                (r, i) => `
                <tr>
                  <td class="mono">${i + 1}</td>
                  <td><strong>${escapeHtml(r.playerName)}</strong></td>
                  <td class="muted">${escapeHtml(r.teamName)}</td>
                  <td class="mono">${r.matches ?? 0}</td>
                  <td class="mono"><strong>${r.runs ?? 0}</strong></td>
                  <td class="mono">${r.highestScore ?? 0}</td>
                  <td class="mono">${Number(r.average || 0).toFixed(2)}</td>
                  <td class="mono">${Number(r.strikeRate || 0).toFixed(1)}</td>
                  <td class="mono">${r.fours ?? 0}</td>
                  <td class="mono">${r.sixes ?? 0}</td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  async function loadBoard(tournId) {
    renderErrorBanner(errorEl, null);
    qs('#lb-points-link').href = tournId ? `points-table.html?tournamentId=${encodeURIComponent(tournId)}` : 'points-table.html';
    renderLoading(wrap, 'Computing statistics from completed matches...');
    try {
      const res = await api.tournaments.leaderboard(tournId || undefined);
      lastData = res.data || {};
      renderBoard();
    } catch (err) {
      renderErrorBanner(errorEl, err, () => loadBoard(tournId));
    }
  }

  qsa('#leader-tabs .tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.board === activeBoard);
    btn.addEventListener('click', () => {
      qsa('#leader-tabs .tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeBoard = btn.dataset.board;
      renderBoard();
    });
  });

  qs('#lb-player-search')?.addEventListener('input', renderBoard);
  teamFilter?.addEventListener('change', renderBoard);

  async function boot() {
    try {
      const [tRes, tmRes] = await Promise.all([api.tournaments.list(), api.teams.list()]);
      const tournaments = tRes.data || [];
      const teams = tmRes.data || [];

      const initialId = getParam('tournamentId') || '';
      tournSelect.innerHTML =
        '<option value="">All Tournaments</option>' +
        tournaments
          .map((t) => `<option value="${escapeHtml(t.id)}" ${String(t.id) === String(initialId) ? 'selected' : ''}>${escapeHtml(t.name)}</option>`)
          .join('');

      if (teamFilter) {
        teamFilter.innerHTML =
          '<option value="">All Teams</option>' +
          teams.map((tm) => `<option value="${escapeHtml(tm.id)}">${escapeHtml(tm.name)}</option>`).join('');
      }

      tournSelect.addEventListener('change', () => loadBoard(tournSelect.value));
      loadBoard(tournSelect.value);
    } catch (err) {
      renderErrorBanner(errorEl, err, boot);
    }
  }

  boot();
})();
