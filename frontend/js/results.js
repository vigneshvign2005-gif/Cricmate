(async () => {
  const {
    qs,
    escapeHtml,
    formatDate,
    statusBadge,
    renderLoading,
    renderEmpty,
    renderErrorBanner,
    renderAppShell,
    getPortalRole,
    getParam,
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

  renderAppShell({
    activeKey: 'results',
    pageTitle: 'Match Results',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  let allResults = [];
  let myTeam = null;

  function resolveMyTeam() {
    try {
      const teams = JSON.parse(window.sessionStorage.getItem('cricmate_teams') || '[]');
      const players = JSON.parse(window.sessionStorage.getItem('cricmate_players') || '[]');
      const owned = teams.find((t) => String(t.managerUserId) === String(user.id));
      if (owned) return owned;
      const mp = players.find((p) => String(p.name || '').trim().toLowerCase() === String(user.fullName || '').trim().toLowerCase());
      return mp ? teams.find((t) => String(t.id) === String(mp.teamId)) || null : null;
    } catch (_) {
      return null;
    }
  }

  function extractMargin(m) {
    const s = String(m.resultSummary || '').trim();
    if (!s) return m.status === 'NO_RESULT' ? 'No Result' : '-';
    const idx = s.toLowerCase().indexOf('won by ');
    return idx !== -1 ? s.slice(idx) : s;
  }

  function renderResults() {
    const wrap = qs('#results-list-wrap');
    const q = qs('#res-search-input').value.trim().toLowerCase();
    const filtered = allResults.filter((m) => {
      if (isPlayer) {
        if (!myTeam) return false;
        if (String(m.teamAId) !== String(myTeam.id) && String(m.teamBId) !== String(myTeam.id)) return false;
      }
      return (
        !q ||
        `${m.teamAName} ${m.teamBName} ${m.winnerTeamName || ''} ${m.resultSummary || ''} ${m.tournamentName || ''}`
          .toLowerCase()
          .includes(q)
      );
    });
    qs('#results-count-badge').textContent = `${filtered.length} Result${filtered.length === 1 ? '' : 's'}`;

    if (!filtered.length) {
      renderEmpty(
        wrap,
        'No Match Results Yet',
        isPlayer
          ? 'Completed matches involving your team will appear here.'
          : 'Completed matches will appear here with final scores, winning margins, and scorecard links.'
      );
      return;
    }

    wrap.innerHTML = filtered
      .map((m) => {
        const inn1 = m.inningsSummary?.[0];
        const inn2 = m.inningsSummary?.[1];
        const loserName = m.winnerTeamId
          ? String(m.winnerTeamId) === String(m.teamAId)
            ? m.teamBName
            : m.teamAName
          : null;
        const myTeamName = myTeam ? (String(m.teamAId) === String(myTeam.id) ? m.teamAName : m.teamBName) : m.teamAName;
        const oppTeamName = myTeam ? (String(m.teamAId) === String(myTeam.id) ? m.teamBName : m.teamAName) : m.teamBName;

        return `
        <div class="entity-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <span class="badge badge-slate">${escapeHtml(m.tournamentName || 'Tournament')} &bull; ${formatDate(m.completedAt || m.scheduledAt)}</span>
            ${statusBadge(m.status)}
          </div>
          <div style="font-size:17px;font-weight:800">
            ${
              isPlayer
                ? `${escapeHtml(myTeamName)} <span class="muted">vs</span> ${escapeHtml(oppTeamName)}`
                : `${escapeHtml(m.teamAName)} <span class="muted">vs</span> ${escapeHtml(m.teamBName)}`
            }
          </div>
          ${
            inn1 || inn2
              ? `
            <div style="display:grid;gap:4px;font-size:13.5px;background:var(--primary-soft);padding:10px;border-radius:var(--radius-sm)">
              ${inn1 ? `<div><strong>${escapeHtml(inn1.battingTeamName)}:</strong> <span class="mono">${inn1.runs}/${inn1.wickets} (${inn1.overs} ov)</span></div>` : ''}
              ${inn2 ? `<div><strong>${escapeHtml(inn2.battingTeamName)}:</strong> <span class="mono">${inn2.runs}/${inn2.wickets} (${inn2.overs} ov)</span></div>` : ''}
            </div>
          `
              : ''
          }
          <div style="font-size:13.5px;font-weight:700;color:var(--green-dark)">
            ${escapeHtml(m.resultSummary || (m.status === 'NO_RESULT' ? 'No Result' : 'Match Tied'))}
          </div>
          <div class="muted" style="font-size:12.5px">
            ${m.winnerTeamName ? `Winner: <strong>${escapeHtml(m.winnerTeamName)}</strong> &bull; Loser: ${escapeHtml(loserName || '-')} &bull; ` : ''}
            Margin: <strong>${escapeHtml(extractMargin(m))}</strong> &bull; ${escapeHtml(m.venue || 'TBD')}
          </div>
          <div style="display:flex;gap:8px;margin-top:4px">
            <a href="scorecard.html?matchId=${encodeURIComponent(m.id)}" class="btn btn-primary btn-sm">View Full Scorecard</a>
            <a href="history.html?matchId=${encodeURIComponent(m.id)}" class="btn btn-outline btn-sm">Match Details</a>
          </div>
        </div>
      `;
      })
      .join('');
  }

  async function loadResults() {
    renderErrorBanner(errorEl, null);
    const wrap = qs('#results-list-wrap');
    renderLoading(wrap, 'Loading match results...');
    try {
      myTeam = resolveMyTeam();
      const tournId = qs('#res-tourn-filter').value;
      const res = await api.matches.listAll({ tournamentId: tournId || undefined });
      allResults = (res.data || [])
        .filter((m) => ['COMPLETED', 'NO_RESULT', 'ABANDONED'].includes(String(m.status || '').toUpperCase()))
        .sort((a, b) => new Date(b.completedAt || b.scheduledAt || 0) - new Date(a.completedAt || a.scheduledAt || 0));
      renderResults();
    } catch (err) {
      renderErrorBanner(errorEl, err, loadResults);
    }
  }

  async function boot() {
    try {
      const tRes = await api.tournaments.list();
      const tournaments = tRes.data || [];
      const initialT = getParam('tournamentId') || '';
      qs('#res-tourn-filter').innerHTML =
        '<option value="">All Tournaments</option>' +
        tournaments
          .map(
            (t) =>
              `<option value="${escapeHtml(t.id)}" ${String(t.id) === String(initialT) ? 'selected' : ''}>${escapeHtml(t.name)}</option>`
          )
          .join('');
      qs('#res-tourn-filter').addEventListener('change', loadResults);
      qs('#res-search-input').addEventListener('input', renderResults);
      await loadResults();
    } catch (err) {
      renderErrorBanner(errorEl, err, boot);
    }
  }

  boot();
})();
