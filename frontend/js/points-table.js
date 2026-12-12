(async function initPointsTablePage() {
  const {
    qs,
    qsa,
    escapeHtml,
    getParam,
    renderAppShell,
    renderErrorBanner,
    renderLoading,
    renderEmpty,
    getPortalRole,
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

  renderAppShell({
    activeKey: 'points',
    pageTitle: 'Points Table & Leaderboards',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  const tournSelect = qs('#pt-tourn-select');
  const groupFilter = qs('#pt-group-filter');
  const sortSelect = qs('#pt-sort-by');
  let activeBoard = 'topRunScorers';
  let lastLeaderboard = null;
  let lastGroups = [];
  const isPlayer = getPortalRole(user) === 'PLAYER';
  const myTeamId = (() => {
    try {
      const teams = JSON.parse(window.sessionStorage.getItem('cricmate_teams') || '[]');
      const players = JSON.parse(window.sessionStorage.getItem('cricmate_players') || '[]');
      const owned = teams.find((t) => String(t.managerUserId) === String(user.id));
      if (owned) return String(owned.id);
      const mp = players.find((p) => String(p.name || '').trim().toLowerCase() === String(user.fullName || '').trim().toLowerCase());
      return mp ? String(mp.teamId) : null;
    } catch (_) {
      return null;
    }
  })();

  function renderPointsGroups() {
    const ptWrap = qs('#points-table-wrap');
    const selectedGroup = groupFilter?.value || '';
    const sortBy = sortSelect?.value || 'points';
    const filtered = selectedGroup ? lastGroups.filter((g) => g.groupName === selectedGroup) : lastGroups;

    if (!filtered.length || filtered.every((g) => !(g.rows || []).length)) {
      renderEmpty(ptWrap, 'No Standings Yet', 'Approve tournament teams to initialize the points table.');
      return;
    }

    ptWrap.innerHTML = filtered
      .map((g) => {
        const sortedRows = (g.rows || []).slice().sort((a, b) => {
          if (sortBy === 'won') return b.won - a.won || b.points - a.points || b.netRunRate - a.netRunRate;
          if (sortBy === 'nrr') return b.netRunRate - a.netRunRate || b.points - a.points;
          return b.points - a.points || b.netRunRate - a.netRunRate || b.won - a.won;
        });
        return `
          <h3 style="margin:8px 0 10px;font-size:15px">${escapeHtml(g.groupName)}</h3>
          <div class="table-wrap" style="margin-bottom:16px">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Pos</th><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>NR</th><th>Pts</th><th>NRR</th><th>For</th><th>Against</th><th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${sortedRows
                  .map(
                    (r, idx) => `
                    <tr style="${myTeamId && String(r.teamId) === myTeamId ? 'background:var(--primary-light);font-weight:700' : ''}">
                      <td class="mono">${idx + 1}</td>
                      <td><strong>${escapeHtml(r.teamName)}</strong> (${escapeHtml(r.teamShortName)}) ${myTeamId && String(r.teamId) === myTeamId ? '<span class="badge badge-green">My Team</span>' : ''}</td>
                      <td class="mono">${r.played}</td>
                      <td class="mono">${r.won}</td>
                      <td class="mono">${r.lost}</td>
                      <td class="mono">${r.tied}</td>
                      <td class="mono">${r.noResult}</td>
                      <td class="mono"><strong>${r.points}</strong></td>
                      <td class="mono">${Number(r.netRunRate || 0) >= 0 ? '+' : ''}${Number(r.netRunRate || 0).toFixed(3)}</td>
                      <td class="mono muted">${r.runsFor}/${escapeHtml(r.oversFaced)}</td>
                      <td class="mono muted">${r.runsAgainst}/${escapeHtml(r.oversBowled)}</td>
                      <td>${r.qualified ? '<span class="badge badge-green">Q</span>' : '<span class="muted">-</span>'}</td>
                    </tr>
                  `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `;
      })
      .join('');
  }

  function renderLeaderboard() {
    const wrap = qs('#leaderboard-wrap');
    if (!lastLeaderboard) return;
    const rows = lastLeaderboard[activeBoard] || [];
    if (!rows.length) {
      renderEmpty(wrap, 'No Completed Match Stats Yet', 'Complete at least one match to populate player leaderboards.');
      return;
    }

    const isBowling = activeBoard === 'topWicketTakers' || activeBoard === 'bestEconomies';
    const isMvp = activeBoard === 'playerOfTournamentStandings';

    if (isMvp) {
      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>#</th><th>Player</th><th>Team</th><th>Runs</th><th>Wkts</th><th>MVP Pts</th></tr>
            </thead>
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

    if (isBowling) {
      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>#</th><th>Player</th><th>Team</th><th>M</th><th>O</th><th>R</th><th>W</th><th>Econ</th></tr>
            </thead>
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
          <thead>
            <tr><th>#</th><th>Player</th><th>Team</th><th>M</th><th>Runs</th><th>HS</th><th>Avg</th><th>SR</th><th>4s</th><th>6s</th></tr>
          </thead>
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
                  <td class="mono">${r.highestScore ?? 0}${r.highestNotOut ? '*' : ''}</td>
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

  async function loadStandings(tournId) {
    renderErrorBanner(errorEl, null);
    qs('#pt-history-link').href = `history.html?tournamentId=${tournId}`;
    const ptWrap = qs('#points-table-wrap');
    renderLoading(ptWrap, 'Recalculating standings & Net Run Rate...');
    renderLoading(qs('#leaderboard-wrap'), 'Loading player leaderboards...');

    try {
      const [ptRes, lbRes] = await Promise.all([
        api.tournaments.pointsTable(tournId),
        api.tournaments.leaderboard(tournId),
      ]);
      lastGroups = ptRes.data?.groups || [];
      lastLeaderboard = lbRes.data || {};

      if (groupFilter) {
        const cur = groupFilter.value;
        groupFilter.innerHTML =
          '<option value="">All Groups</option>' +
          lastGroups.map((g) => `<option value="${escapeHtml(g.groupName)}">${escapeHtml(g.groupName)}</option>`).join('');
        if (cur && lastGroups.some((g) => g.groupName === cur)) groupFilter.value = cur;
      }

      renderPointsGroups();
      renderLeaderboard();
    } catch (err) {
      renderErrorBanner(errorEl, err, () => loadStandings(tournId));
    }
  }

  qsa('#leader-tabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      qsa('#leader-tabs .tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeBoard = btn.dataset.board;
      renderLeaderboard();
    });
  });

  async function boot() {
    try {
      const res = await api.tournaments.list();
      let tournaments = res.data || [];
      if (isPlayer) {
        const regs = JSON.parse(window.sessionStorage.getItem('cricmate_registrations') || '[]');
        const approvedTournIds = new Set(
          regs
            .filter((r) => myTeamId && String(r.teamId) === myTeamId && r.status === 'Approved')
            .map((r) => String(r.tournamentId))
        );
        tournaments = tournaments.filter((t) => approvedTournIds.has(String(t.id)));
      }
      if (!tournaments.length) {
        renderEmpty(
          qs('#points-table-wrap'),
          isPlayer ? 'No Approved Tournament Standings' : 'No Tournaments Available',
          isPlayer
            ? 'Your team is not registered & approved in any tournament yet.'
            : 'Create a tournament first.'
        );
        qs('#leaderboard-wrap').innerHTML = '';
        return;
      }
      const initialId = getParam('tournamentId') ? String(getParam('tournamentId')) : String(tournaments[0].id);
      tournSelect.innerHTML = tournaments
        .map((t) => `<option value="${t.id}" ${String(t.id) === initialId ? 'selected' : ''}>${escapeHtml(t.name)}</option>`)
        .join('');
      tournSelect.addEventListener('change', () => loadStandings(tournSelect.value));
      loadStandings(tournSelect.value);
    } catch (err) {
      renderErrorBanner(errorEl, err, boot);
    }
  }

  if (groupFilter) groupFilter.addEventListener('change', renderPointsGroups);
  if (sortSelect) sortSelect.addEventListener('change', renderPointsGroups);
  const refreshBtn = qs('#pt-refresh-btn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      if (tournSelect.value) loadStandings(tournSelect.value);
    });
  }

  boot();
})();
