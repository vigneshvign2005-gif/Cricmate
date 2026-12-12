(async function initPlayerDashboard() {
  const {
    qs,
    escapeHtml,
    statusBadge,
    renderAppShell,
    renderErrorBanner,
    renderEmpty,
    renderLoading,
    showToast,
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

  if (getPortalRole(user) === 'ADMIN') {
    window.location.replace('admin-dashboard.html');
    return;
  }

  renderAppShell({
    activeKey: 'dashboard',
    pageTitle: 'Player Dashboard',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  function readSessionList(key) {
    try {
      const raw = window.sessionStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function resolveMyTeam(teams, players) {
    const owned = teams.find((t) => String(t.managerUserId) === String(user.id));
    if (owned) return owned;
    const matchedPlayer = players.find(
      (p) => String(p.name || '').trim().toLowerCase() === String(user.fullName || '').trim().toLowerCase()
    );
    if (matchedPlayer) {
      return teams.find((t) => String(t.id) === String(matchedPlayer.teamId)) || null;
    }
    return null;
  }

  function extractWinningMargin(m) {
    const summary = String(m.resultSummary || '').trim();
    if (!summary) return '-';
    const idx = summary.toLowerCase().indexOf('won by ');
    if (idx !== -1) return summary.slice(idx);
    return summary;
  }

  async function loadDashboard() {
    renderErrorBanner(errorEl, null);
    const tWrap = qs('#pl-tournaments-wrap');
    const lWrap = qs('#pl-live-wrap');
    const rWrap = qs('#pl-results-wrap');

    renderLoading(tWrap, 'Loading tournaments...');
    renderLoading(lWrap, 'Loading live matches...');
    renderLoading(rWrap, 'Loading match results...');

    try {
      const teams = readSessionList('cricmate_teams');
      const players = readSessionList('cricmate_players');
      const tournaments = readSessionList('cricmate_tournaments');
      const registrations = readSessionList('cricmate_registrations');
      const matchesRes = await api.matches.listAll();
      const allMatches = matchesRes.data || [];

      const myTeam = resolveMyTeam(teams, players);

      // 1. My Team
      const logoEl = qs('#pl-kpi-logo');
      if (myTeam) {
        const squadCount = players.filter((p) => String(p.teamId) === String(myTeam.id)).length;
        const logo = myTeam.logo || myTeam.logoUrl || '';
        logoEl.innerHTML = logo
          ? `<img src="${escapeHtml(logo)}" alt="${escapeHtml(myTeam.shortName)}" style="width:32px;height:32px;border-radius:8px;object-fit:cover;border:1px solid var(--border)">`
          : `<span class="team-avatar" style="width:32px;height:32px;font-size:12px">${escapeHtml(myTeam.shortName)}</span>`;
        qs('#pl-kpi-team').textContent = myTeam.name;
        qs('#pl-kpi-team-meta').textContent = `Captain: ${myTeam.captain || myTeam.captainName || 'Unassigned'} • ${squadCount} Squad Players`;
      } else {
        logoEl.innerHTML = '';
        qs('#pl-kpi-team').textContent = 'No Team';
        qs('#pl-kpi-team-meta').textContent = 'Create or join a team • 0 Squad Players';
      }

      // 2. Tournaments associated with my team
      const myRegs = myTeam
        ? registrations.filter((r) => String(r.teamId) === String(myTeam.id))
        : [];
      qs('#pl-kpi-tournaments').textContent = myRegs.length;

      if (!myTeam || !myRegs.length) {
        renderEmpty(
          tWrap,
          'No Registered Tournaments',
          myTeam
            ? `${myTeam.name} is not registered in any tournament yet.`
            : 'Create or link your team first to see registered tournaments.'
        );
      } else {
        tWrap.innerHTML = myRegs
          .map((r) => {
            const t = tournaments.find((item) => String(item.id) === String(r.tournamentId));
            return `
              <div class="entity-card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <strong>${escapeHtml(t ? t.name : 'Tournament')}</strong>
                  ${statusBadge(r.status || 'Pending')}
                </div>
                <div class="muted" style="font-size:12.5px">
                  Format: ${escapeHtml(t ? `${t.matchFormat || 'T20'} (${t.format || 'League'})` : '-')}
                </div>
              </div>
            `;
          })
          .join('');
      }

      // Filter matches involving my team
      const myMatches = myTeam
        ? allMatches.filter(
            (m) => String(m.teamAId) === String(myTeam.id) || String(m.teamBId) === String(myTeam.id)
          )
        : [];

      // 3. Live Matches involving my team
      const liveMatches = myMatches.filter((m) =>
        ['LIVE', 'IN_PROGRESS'].includes(String(m.status || '').toUpperCase())
      );
      qs('#pl-kpi-live').textContent = liveMatches.length;

      if (!liveMatches.length) {
        renderEmpty(lWrap, 'No Live Matches', 'There are no live matches involving your team right now.');
      } else {
        lWrap.innerHTML = liveMatches
          .map((m) => {
            const opponentName = String(m.teamAId) === String(myTeam.id) ? m.teamBName : m.teamAName;
            const activeInn = (m.inningsSummary || [])[m.inningsSummary.length - 1];
            const scoreText = activeInn ? `${activeInn.runs}/${activeInn.wickets}` : '0/0';
            const oversText = activeInn ? `${activeInn.overs} ov` : '0.0 ov';
            return `
              <div class="entity-card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <strong>vs ${escapeHtml(opponentName)}</strong>
                  ${statusBadge(m.status)}
                </div>
                <div style="font-size:14px;font-weight:700">
                  <span class="mono">${escapeHtml(scoreText)}</span> &bull; <span class="muted">${escapeHtml(oversText)}</span>
                </div>
                <div>
                  <a href="live-scoring.html?matchId=${encodeURIComponent(m.id)}" class="btn btn-primary btn-sm">View Live Score</a>
                </div>
              </div>
            `;
          })
          .join('');
      }

      // 4. Completed Matches involving my team
      const completedMatches = myMatches
        .filter((m) => String(m.status || '').toUpperCase() === 'COMPLETED')
        .sort(
          (a, b) =>
            new Date(b.completedAt || b.updatedAt || b.createdAt || 0) -
            new Date(a.completedAt || a.updatedAt || a.createdAt || 0)
        );
      qs('#pl-kpi-completed').textContent = completedMatches.length;

      // 5. Match Results Table
      if (!completedMatches.length) {
        renderEmpty(
          rWrap,
          'No Match Results Yet',
          'Completed matches involving your team will appear here automatically.'
        );
      } else {
        rWrap.innerHTML = `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Match</th>
                  <th>My Team</th>
                  <th>Opponent</th>
                  <th>Final Score</th>
                  <th>Match Result</th>
                  <th>Winning Margin</th>
                  <th>Scorecard</th>
                </tr>
              </thead>
              <tbody>
                ${completedMatches
                  .map((m) => {
                    const isTeamA = String(m.teamAId) === String(myTeam.id);
                    const myName = isTeamA ? m.teamAName : m.teamBName;
                    const oppName = isTeamA ? m.teamBName : m.teamAName;
                    const inn1 = m.inningsSummary?.[0];
                    const inn2 = m.inningsSummary?.[1];
                    const scoreText =
                      inn1 || inn2
                        ? `${inn1 ? `${inn1.runs}/${inn1.wickets} (${inn1.overs})` : '-'}${inn2 ? ` vs ${inn2.runs}/${inn2.wickets} (${inn2.overs})` : ''}`
                        : '-';
                    const resultLabel = m.winnerTeamId
                      ? String(m.winnerTeamId) === String(myTeam.id)
                        ? 'Won'
                        : 'Lost'
                      : 'Tied';
                    return `
                      <tr>
                        <td><strong>Match #${escapeHtml(m.matchNumber || '-')}</strong></td>
                        <td>${escapeHtml(myName)}</td>
                        <td>${escapeHtml(oppName)}</td>
                        <td class="mono">${escapeHtml(scoreText)}</td>
                        <td><span class="badge ${resultLabel === 'Won' ? 'badge-green' : resultLabel === 'Lost' ? 'badge-red' : 'badge-slate'}">${escapeHtml(resultLabel)}</span></td>
                        <td>${escapeHtml(extractWinningMargin(m))}</td>
                        <td><a href="scorecard.html?matchId=${encodeURIComponent(m.id)}" class="btn btn-outline btn-sm">View Scorecard</a></td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        `;
      }
    } catch (err) {
      renderErrorBanner(errorEl, err, loadDashboard);
    }
  }

  qs('#pl-refresh-btn').addEventListener('click', () => {
    loadDashboard();
    showToast('Dashboard refreshed.', 'info');
  });

  window.addEventListener('storage', loadDashboard);
  window.addEventListener('focus', loadDashboard);
  window.addEventListener('pageshow', loadDashboard);
  loadDashboard();
})();
