(async () => {
  const {
    qs,
    escapeHtml,
    formatDateTime,
    statusBadge,
    showToast,
    setButtonLoading,
    renderLoading,
    renderEmpty,
    renderErrorBanner,
    renderAppShell,
    getParam,
    hasAnyRole,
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
    activeKey: 'fixtures',
    pageTitle: 'Matches & Schedule',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();
  const modal = qs('#match-modal');
  let tournaments = [];
  let teams = [];
  let loadedMatches = [];

  const canOrganize = hasAnyRole(user, ['ROLE_ADMIN', 'ROLE_ORGANIZER']);
  if (!canOrganize) {
    qs('#open-create-match-btn').classList.add('hidden');
  }

  function closeModal() {
    modal.classList.remove('open');
  }

  function openModal(match = null) {
    if (!tournaments.length || teams.length < 2) {
      showToast('Ensure at least 1 tournament and 2 teams exist first.', 'warning');
      return;
    }
    qs('#match-edit-id').value = match ? match.id : '';
    qs('#match-modal-title').textContent = match ? `Edit Match #${match.matchNumber || ''}` : 'Create Match';
    qs('#match-tourn').innerHTML = tournaments
      .map((t) => `<option value="${t.id}">${escapeHtml(t.name)}</option>`)
      .join('');
    qs('#match-team-a').innerHTML = teams
      .map((tm) => `<option value="${tm.id}">${escapeHtml(tm.name)} (${escapeHtml(tm.shortName)})</option>`)
      .join('');
    qs('#match-team-b').innerHTML = teams
      .map((tm) => `<option value="${tm.id}">${escapeHtml(tm.name)} (${escapeHtml(tm.shortName)})</option>`)
      .join('');

    if (match) {
      qs('#match-tourn').value = match.tournamentId || tournaments[0].id;
      qs('#match-team-a').value = match.teamAId;
      qs('#match-team-b').value = match.teamBId;
      qs('#match-date').value = match.scheduledAt ? String(match.scheduledAt).slice(0, 16) : '';
      qs('#match-overs').value = match.oversPerInnings || 20;
      qs('#match-venue').value = match.venue || '';
      qs('#match-stage').value = match.stage || 'LEAGUE';
    } else {
      const filterT = qs('#match-tourn-filter').value;
      if (filterT) qs('#match-tourn').value = filterT;
      if (teams.length >= 2) qs('#match-team-b').value = teams[1].id;
      const dt = new Date(Date.now() + 3600000);
      dt.setMinutes(0, 0, 0);
      qs('#match-date').value = dt.toISOString().slice(0, 16);
      qs('#match-overs').value = 20;
      qs('#match-venue').value = '';
      qs('#match-stage').value = 'LEAGUE';
    }
    modal.classList.add('open');
  }

  qs('#open-create-match-btn').addEventListener('click', () => openModal(null));
  qs('#close-match-modal').addEventListener('click', closeModal);
  qs('#cancel-match-modal').addEventListener('click', closeModal);

  qs('#match-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = qs('#match-edit-id').value;
    const teamAId = qs('#match-team-a').value;
    const teamBId = qs('#match-team-b').value;
    if (teamAId === teamBId) {
      showToast('Team A and Team B must be different teams.', 'warning');
      return;
    }
    const payload = {
      tournamentId: qs('#match-tourn').value,
      teamAId,
      teamBId,
      scheduledAt: qs('#match-date').value,
      oversPerInnings: Number(qs('#match-overs').value || 20),
      venue: qs('#match-venue').value.trim(),
      stage: qs('#match-stage').value,
    };
    const btn = qs('#save-match-btn');
    setButtonLoading(btn, true, 'Saving...');
    try {
      if (editId) {
        await api.matches.updateDirect(editId, payload);
        showToast('Match updated.');
      } else {
        await api.matches.createDirect(payload);
        showToast('Match created and scheduled!');
      }
      closeModal();
      loadMatches();
    } catch (err) {
      showToast(err.userMessage, 'error');
    } finally {
      setButtonLoading(btn, false);
    }
  });

  async function loadMatches() {
    renderErrorBanner(errorEl, null);
    const wrap = qs('#matches-list-wrap');
    renderLoading(wrap, 'Loading matches from MongoDB...');
    try {
      const res = await api.matches.listAll({
        tournamentId: qs('#match-tourn-filter').value,
        status: qs('#match-status-filter').value,
        teamId: qs('#match-team-filter').value,
      });
      loadedMatches = res.data || [];
      qs('#matches-count-badge').textContent = `${loadedMatches.length} Match${loadedMatches.length === 1 ? '' : 'es'}`;

      if (!loadedMatches.length) {
        renderEmpty(
          wrap,
          'No Matches Found',
          'Schedule a match or generate fixtures from a tournament.',
          canOrganize ? '<button type="button" id="empty-create-match" class="btn btn-primary btn-sm">+ Create Match</button>' : ''
        );
        const eb = qs('#empty-create-match');
        if (eb) eb.addEventListener('click', () => openModal(null));
        return;
      }

      wrap.innerHTML = loadedMatches
        .map(
          (m) => `
        <div class="entity-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <span class="badge badge-slate">${escapeHtml(m.stage || 'LEAGUE')} &bull; Match #${m.matchNumber || '-'}</span>
            ${statusBadge(m.status)}
          </div>
          <div style="font-size:17px;font-weight:800">
            ${escapeHtml(m.teamAName)} <span class="muted">vs</span> ${escapeHtml(m.teamBName)}
          </div>
          <div class="muted" style="font-size:13px">
            ${escapeHtml(m.tournamentName || 'Tournament')} &bull; ${m.oversPerInnings || 20} overs<br>
            ${escapeHtml(m.venue || 'Venue TBD')} &bull; ${formatDateTime(m.scheduledAt)}
          </div>
          ${m.resultSummary ? `<div style="font-size:13px;font-weight:700;color:var(--green-dark)">${escapeHtml(m.resultSummary)}</div>` : ''}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
            <a href="playing-xi.html?matchId=${m.id}" class="btn btn-outline btn-sm">Playing XI</a>
            <a href="live-scoring.html?matchId=${m.id}" class="btn btn-primary btn-sm">${m.status === 'LIVE' ? 'Resume Live' : 'Live Score'}</a>
            <a href="scorecard.html?matchId=${m.id}" class="btn btn-secondary btn-sm">Scorecard</a>
            ${canOrganize && m.status !== 'COMPLETED' ? `<button type="button" class="btn btn-outline btn-sm" data-edit-m="${m.id}">Edit</button>` : ''}
            ${canOrganize && m.status === 'SCHEDULED' ? `<button type="button" class="btn btn-danger btn-sm" data-del-m="${m.id}">Delete</button>` : ''}
          </div>
        </div>
      `
        )
        .join('');

      const mMap = new Map(loadedMatches.map((m) => [String(m.id), m]));
      wrap.querySelectorAll('[data-edit-m]').forEach((btn) =>
        btn.addEventListener('click', () => openModal(mMap.get(btn.dataset.editM)))
      );
      wrap.querySelectorAll('[data-del-m]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          if (!window.confirm('Delete this scheduled match?')) return;
          try {
            await api.matches.remove(btn.dataset.delM);
            showToast('Match deleted.');
            loadMatches();
          } catch (err) {
            showToast(err.userMessage, 'error');
          }
        })
      );
    } catch (err) {
      renderErrorBanner(errorEl, err, loadMatches);
    }
  }

  async function boot() {
    try {
      const [tRes, tmRes] = await Promise.all([api.tournaments.list(), api.teams.list()]);
      tournaments = tRes.data || [];
      teams = tmRes.data || [];

      const initialT = getParam('tournamentId') || '';
      qs('#match-tourn-filter').innerHTML =
        '<option value="">All Tournaments</option>' +
        tournaments
          .map(
            (t) =>
              `<option value="${t.id}" ${String(t.id) === String(initialT) ? 'selected' : ''}>${escapeHtml(t.name)}</option>`
          )
          .join('');
      qs('#match-team-filter').innerHTML =
        '<option value="">All Teams</option>' +
        teams.map((tm) => `<option value="${tm.id}">${escapeHtml(tm.name)}</option>`).join('');

      qs('#match-tourn-filter').addEventListener('change', loadMatches);
      qs('#match-status-filter').addEventListener('change', loadMatches);
      qs('#match-team-filter').addEventListener('change', loadMatches);

      await loadMatches();
    } catch (err) {
      renderErrorBanner(errorEl, err, boot);
    }
  }

  boot();
})();
