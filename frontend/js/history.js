(async function initHistoryPage() {
  const {
    qs,
    escapeHtml,
    getParam,
    renderAppShell,
    renderErrorBanner,
    renderLoading,
    renderEmpty,
    statusBadge,
    formatDate,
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
    activeKey: 'history',
    pageTitle: 'Match History & Tournament Awards',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  const tournSelect = qs('#hist-tourn-filter');
  const teamSelect = qs('#hist-team-filter');
  const statusSelect = qs('#hist-status-filter');
  const dateInput = qs('#hist-date-filter');
  const searchInput = qs('#hist-search-input');
  const downloadBtn = qs('#hist-download-btn');
  const winnerWrap = qs('#tournament-winner-wrap');

  let loadedMatches = [];
  let selectedDetail = null;

  async function loadMatchDetail(matchId) {
    const wrap = qs('#history-detail-wrap');
    const fullLink = qs('#hist-full-sc-link');
    renderLoading(wrap, 'Loading historical scorecard & audit log...');
    fullLink.classList.remove('hidden');
    fullLink.href = `scorecard.html?matchId=${matchId}`;

    try {
      const res = await api.matches.historyDetail(matchId);
      selectedDetail = res.data;
      if (downloadBtn) downloadBtn.classList.remove('hidden');

      const { scorecard: sc, corrections = [] } = res.data;
      qs('#hist-detail-title').textContent = `${sc.homeTeamName} vs ${sc.awayTeamName}`;
      qs('#hist-detail-subtitle').textContent = `${sc.tournamentName} • ${sc.resultSummary || sc.status}`;

      const inningsHtml = (sc.innings || [])
        .map(
          (inn) => `
          <div class="entity-card" style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong>Innings ${inn.inningsNumber}: ${escapeHtml(inn.battingTeamName)}</strong>
              <span class="mono" style="font-weight:800">${inn.totalRuns}/${inn.totalWickets} (${escapeHtml(inn.oversText)})</span>
            </div>
            <div class="muted" style="font-size:12.5px">
              Top Scorers: ${(inn.battingTable || [])
                .slice()
                .sort((a, b) => b.runs - a.runs)
                .slice(0, 3)
                .map((b) => `${escapeHtml(b.playerName)} ${b.runs}(${b.balls})`)
                .join(', ') || 'N/A'}
            </div>
            <div class="muted" style="font-size:12.5px">
              Top Bowlers: ${(inn.bowlingTable || [])
                .slice()
                .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
                .slice(0, 3)
                .map((bw) => `${escapeHtml(bw.playerName)} ${bw.wickets}/${bw.runsConceded}`)
                .join(', ') || 'N/A'}
            </div>
          </div>
        `
        )
        .join('');

      const auditHtml = `
        <h3 style="margin:14px 0 8px;font-size:15px">Audited Score Corrections (${corrections.length})</h3>
        ${corrections.length
          ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Action</th><th>Reason</th><th>By</th></tr></thead><tbody>${corrections
              .map(
                (c) => `
                  <tr>
                    <td><span class="badge badge-amber">${escapeHtml(c.actionType)}</span></td>
                    <td>${escapeHtml(c.reason)}</td>
                    <td class="muted">${escapeHtml(c.correctedByName)}</td>
                  </tr>
                `
              )
              .join('')}</tbody></table></div>`
          : '<div class="muted" style="font-size:13px">No post-ball score corrections recorded.</div>'}
      `;

      wrap.innerHTML =
        (sc.playerOfMatchName
          ? `<div class="alert alert-success"><div><strong>Player of the Match:</strong> ${escapeHtml(sc.playerOfMatchName)}</div></div>`
          : '') +
        inningsHtml +
        auditHtml;
    } catch (err) {
      renderErrorBanner(errorEl, err, () => loadMatchDetail(matchId));
    }
  }

  function renderMatchList() {
    const listWrap = qs('#history-list-wrap');
    const teamId = teamSelect?.value || '';
    const statusVal = statusSelect?.value || '';
    const dateVal = dateInput?.value || '';
    const q = (searchInput?.value || '').trim().toLowerCase();

    const filtered = loadedMatches.filter((m) => {
      const aId = String(m.teamAId || m.homeTeam?.id || '');
      const bId = String(m.teamBId || m.awayTeam?.id || '');
      if (teamId && aId !== teamId && bId !== teamId) return false;
      if (statusVal && String(m.status || '').toUpperCase() !== statusVal) return false;
      const mDate = String(m.matchDate || m.scheduledAt || '').slice(0, 10);
      if (dateVal && mDate !== dateVal) return false;
      if (q) {
        const hay = `${m.teamAName || m.homeTeam?.name || ''} ${m.teamBName || m.awayTeam?.name || ''} ${m.tournamentName || ''} ${m.venue || ''} ${m.resultSummary || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      renderEmpty(
        listWrap,
        loadedMatches.length ? 'No Matching Records' : 'No Matches Recorded Yet',
        loadedMatches.length ? 'Adjust your team, status, date, or search filter.' : 'Create fixtures or complete live scoring to view match history here.'
      );
      if (!loadedMatches.length) qs('#history-detail-wrap').innerHTML = '';
      return;
    }

    listWrap.innerHTML = filtered
      .map(
        (m) => `
        <div class="entity-card" data-hist-match="${escapeHtml(m.id)}" style="cursor:pointer">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <strong>${escapeHtml(m.teamAName || m.homeTeam?.name || 'Team A')} vs ${escapeHtml(m.teamBName || m.awayTeam?.name || 'Team B')}</strong>
            ${statusBadge(m.status)}
          </div>
          <div class="muted" style="font-size:13px">${escapeHtml(m.tournamentName)} &bull; ${formatDate(m.scheduledAt || m.matchDate)} &bull; ${escapeHtml(m.venue || 'TBD')}</div>
          ${m.resultSummary ? `<div style="color:var(--primary-dark);font-size:13px;font-weight:600">${escapeHtml(m.resultSummary)}</div>` : ''}
          <div style="display:flex;gap:8px;margin-top:4px">
            <button type="button" class="btn btn-outline btn-sm" data-hist-match="${escapeHtml(m.id)}">View Match Details</button>
            <a href="scorecard.html?matchId=${encodeURIComponent(m.id)}" class="btn btn-secondary btn-sm">View Scorecard</a>
          </div>
        </div>
      `
      )
      .join('');

    listWrap.querySelectorAll('[data-hist-match]').forEach((card) => {
      card.addEventListener('click', () => loadMatchDetail(card.dataset.histMatch));
    });

    loadMatchDetail(filtered[0].id);
  }

  async function loadTournamentAwards(tournId) {
    if (!tournId) {
      winnerWrap.innerHTML = '';
      return;
    }
    try {
      const res = await api.tournaments.get(tournId);
      const t = res.data;
      if (!t.winnerTeamName && !(t.awards || []).length) {
        winnerWrap.innerHTML = '';
        return;
      }
      winnerWrap.innerHTML = `
        <div class="winner-banner">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
            <div>
              <div class="badge badge-green" style="margin-bottom:8px">TOURNAMENT CHAMPIONS</div>
              <h2 style="margin:0">${escapeHtml(t.name)} — ${escapeHtml(t.winnerTeamName || 'Winner Announced')}</h2>
              <div class="muted" style="margin-top:4px">
                ${t.runnerUpTeamName ? `Runner-up: <strong>${escapeHtml(t.runnerUpTeamName)}</strong>` : ''}
                ${t.playerOfTournamentName ? ` &bull; Player of the Tournament: <strong>${escapeHtml(t.playerOfTournamentName)}</strong>` : ''}
              </div>
            </div>
          </div>
          ${(t.awards || []).length
            ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">${t.awards
                .map(
                  (a) =>
                    `<span class="badge badge-green">${escapeHtml(a.awardName || a.award_name || a.awardType || 'Award')}: ${escapeHtml(a.playerName || a.teamName || a.metricValue || '')}</span>`
                )
                .join('')}</div>`
            : ''}
        </div>
      `;
    } catch (_) {
      winnerWrap.innerHTML = '';
    }
  }

  async function loadHistory(tournId) {
    renderErrorBanner(errorEl, null);
    renderLoading(qs('#history-list-wrap'), 'Loading match history from MongoDB...');
    loadTournamentAwards(tournId);

    try {
      const res = await api.matches.historyList(tournId || null);
      loadedMatches = res.data || [];
      renderMatchList();
    } catch (err) {
      renderErrorBanner(errorEl, err, () => loadHistory(tournId));
    }
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      if (!selectedDetail) return;
      const blob = new Blob([JSON.stringify(selectedDetail, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cricmate-match-${selectedDetail.scorecard?.matchId || 'scorecard'}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  if (teamSelect) teamSelect.addEventListener('change', renderMatchList);
  if (statusSelect) statusSelect.addEventListener('change', renderMatchList);
  if (dateInput) dateInput.addEventListener('change', renderMatchList);
  if (searchInput) searchInput.addEventListener('input', renderMatchList);

  async function boot() {
    try {
      const [tRes, teamsRes] = await Promise.all([api.tournaments.list(), api.teams.list()]);
      const tournaments = tRes.data || [];
      const teams = teamsRes.data || [];
      const paramId = getParam('tournamentId') || '';

      tournSelect.innerHTML =
        '<option value="">All Tournaments</option>' +
        tournaments
          .map(
            (t) => `<option value="${t.id}" ${String(t.id) === String(paramId) ? 'selected' : ''}>${escapeHtml(t.name)}</option>`
          )
          .join('');

      if (teamSelect) {
        teamSelect.innerHTML =
          '<option value="">All Teams</option>' +
          teams.map((tm) => `<option value="${tm.id}">${escapeHtml(tm.name)}</option>`).join('');
      }

      tournSelect.addEventListener('change', () => loadHistory(tournSelect.value));
      loadHistory(tournSelect.value);
    } catch (err) {
      renderErrorBanner(errorEl, err, boot);
    }
  }

  boot();
})();
