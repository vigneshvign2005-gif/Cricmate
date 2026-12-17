(async function initDashboard() {
  const {
    qs,
    escapeHtml,
    renderAppShell,
    getPortalRole,
    renderErrorBanner,
    renderLoading,
    renderEmpty,
    showToast,
    statusBadge,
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

  if (getPortalRole(user) !== 'ADMIN') {
    window.location.replace('player-dashboard.html');
    return;
  }

  renderAppShell({
    activeKey: 'dashboard',
    pageTitle: 'Admin Dashboard',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  function extractWinningMargin(m) {
    const summary = String(m.resultSummary || '').trim();
    if (!summary) return '-';
    const idx = summary.toLowerCase().indexOf('won by ');
    if (idx !== -1) return summary.slice(idx);
    return summary;
  }

  async function loadDashboardData() {
    renderErrorBanner(errorEl, null);
    const resultsWrap = qs('#admin-results-wrap');
    renderLoading(resultsWrap, 'Loading dashboard summary...');

    try {
      const [teamsRes, tournsRes, matchesRes] = await Promise.all([
        api.teams.list().catch(() => ({ data: [] })),
        api.tournaments.list().catch(() => ({ data: [] })),
        api.matches.listAll().catch(() => ({ data: [] })),
      ]);
      const teams = Array.isArray(teamsRes?.data) ? teamsRes.data : [];
      const tournaments = Array.isArray(tournsRes?.data) ? tournsRes.data : [];
      const allMatches = Array.isArray(matchesRes?.data) ? matchesRes.data : [];

      const liveMatches = allMatches.filter((m) => ['LIVE', 'IN_PROGRESS'].includes(String(m.status || '').toUpperCase()));
      const completedMatches = allMatches
        .filter((m) => String(m.status || '').toUpperCase() === 'COMPLETED')
        .sort((a, b) => new Date(b.completedAt || b.updatedAt || b.createdAt || 0) - new Date(a.completedAt || a.updatedAt || a.createdAt || 0));

      qs('#kpi-teams-count').textContent = teams.length;
      qs('#kpi-tournaments-count').textContent = tournaments.length;
      qs('#kpi-live-count').textContent = liveMatches.length;
      qs('#kpi-completed-count').textContent = completedMatches.length;

      if (!completedMatches.length) {
        renderEmpty(
          resultsWrap,
          'No Completed Matches Yet',
          'Completed match results will appear here automatically once a match finishes.'
        );
        return;
      }

      resultsWrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Match</th>
                <th>Team A</th>
                <th>Team B</th>
                <th>Final Score</th>
                <th>Winner</th>
                <th>Winning Margin</th>
                <th>Match Status</th>
              </tr>
            </thead>
            <tbody>
              ${completedMatches
                .map((m) => {
                  const inn1 = m.inningsSummary?.[0];
                  const inn2 = m.inningsSummary?.[1];
                  const scoreText =
                    inn1 || inn2
                      ? `${inn1 ? `${inn1.runs}/${inn1.wickets} (${inn1.overs})` : '-'}${inn2 ? ` vs ${inn2.runs}/${inn2.wickets} (${inn2.overs})` : ''}`
                      : '-';
                  return `
                    <tr data-open-scorecard="${escapeHtml(m.id)}" style="cursor:pointer">
                      <td><strong>Match #${escapeHtml(m.matchNumber || '-')}</strong><div class="muted" style="font-size:11.5px">${escapeHtml(m.tournamentName || '')}</div></td>
                      <td>${escapeHtml(m.teamAName)}</td>
                      <td>${escapeHtml(m.teamBName)}</td>
                      <td class="mono">${escapeHtml(scoreText)}</td>
                      <td><strong>${escapeHtml(m.winnerTeamName || 'Tie / No Result')}</strong></td>
                      <td>${escapeHtml(extractWinningMargin(m))}</td>
                      <td>${statusBadge(m.status)}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      resultsWrap.querySelectorAll('[data-open-scorecard]').forEach((row) => {
        row.addEventListener('click', () => {
          window.location.href = `scorecard.html?matchId=${encodeURIComponent(row.dataset.openScorecard)}`;
        });
      });
    } catch (err) {
      renderErrorBanner(errorEl, err, loadDashboardData);
    }
  }

  qs('#refresh-dashboard-btn').addEventListener('click', () => {
    loadDashboardData();
    showToast('Dashboard refreshed.', 'info');
  });

  window.addEventListener('storage', loadDashboardData);
  loadDashboardData();
})();
