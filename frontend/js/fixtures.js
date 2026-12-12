(async function initFixturesPage() {
  const {
    qs,
    escapeHtml,
    getParam,
    renderAppShell,
    renderErrorBanner,
    renderLoading,
    renderEmpty,
    setButtonLoading,
    showToast,
    hasAnyRole,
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
    activeKey: 'fixtures',
    pageTitle: 'Fixtures & Playing XI',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  const canOrganize = hasAnyRole(user, ['ROLE_ORGANIZER', 'ROLE_ADMIN']);
  const canScore = hasAnyRole(user, ['ROLE_SCORER', 'ROLE_ORGANIZER', 'ROLE_ADMIN']);
  if (!canOrganize) {
    qs('#generate-fixtures-btn').classList.add('hidden');
    qs('#open-create-match-btn').classList.add('hidden');
  }

  const tournSelect = qs('#fixtures-tourn-select');
  const xiModal = qs('#xi-modal');
  const tossModal = qs('#toss-modal');
  const schedModal = qs('#schedule-modal');
  const cmModal = qs('#create-match-modal');

  qs('#close-xi-modal').addEventListener('click', () => xiModal.classList.remove('open'));
  qs('#cancel-xi-modal').addEventListener('click', () => xiModal.classList.remove('open'));
  qs('#close-toss-modal').addEventListener('click', () => tossModal.classList.remove('open'));
  qs('#cancel-toss-modal').addEventListener('click', () => tossModal.classList.remove('open'));
  qs('#close-sched-modal').addEventListener('click', () => schedModal.classList.remove('open'));
  qs('#cancel-sched-modal').addEventListener('click', () => schedModal.classList.remove('open'));
  qs('#close-cm-modal').addEventListener('click', () => cmModal.classList.remove('open'));
  qs('#cancel-cm-modal').addEventListener('click', () => cmModal.classList.remove('open'));

  async function openPlayingXiModal(match) {
    xiModal.classList.add('open');
    const bodyEl = qs('#xi-modal-body');
    qs('#xi-modal-title').textContent = `Playing XI: ${match.homeTeam?.shortName || 'HOME'} vs ${match.awayTeam?.shortName || 'AWAY'}`;
    renderLoading(bodyEl, 'Fetching eligible tournament squad players...');

    try {
      const [eligibleRes, matchRes] = await Promise.all([
        api.matches.eligiblePlayers(match.id),
        api.matches.get(match.id),
      ]);
      const data = eligibleRes.data || {};
      const matchDetail = matchRes.data || {};
      const homeExisting = new Set((matchDetail.homeLineup || []).filter((p) => p.playingXi).map((p) => String(p.playerId)));
      const awayExisting = new Set((matchDetail.awayLineup || []).filter((p) => p.playingXi).map((p) => String(p.playerId)));
      const teams = [
        { teamId: data.homeTeam?.id, teamName: data.homeTeam?.name, players: data.homeSquad || [], existingSet: homeExisting },
        { teamId: data.awayTeam?.id, teamName: data.awayTeam?.name, players: data.awaySquad || [], existingSet: awayExisting },
      ].filter((t) => t.teamId);

      if (!teams.length || teams.every((t) => !t.players.length)) {
        renderEmpty(bodyEl, 'No Eligible Squads Found', 'Ensure both teams have approved tournament registrations.');
        return;
      }

      const requiredXi = data.playingXiSize || 11;
      bodyEl.innerHTML = teams
        .map(
          (team) => `
          <div class="card" style="margin-bottom:14px;padding:14px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
              <strong>${escapeHtml(team.teamName)} (Pick ${requiredXi})</strong>
              <span class="badge badge-blue" data-xi-count="${team.teamId}">0 selected</span>
            </div>
            <div class="form-grid" style="margin-bottom:10px">
              <div class="form-group">
                <label class="form-label">Captain</label>
                <select class="form-control" data-xi-captain="${team.teamId}">
                  <option value="">Auto / Optional</option>
                  ${team.players.map((p) => `<option value="${p.playerId}">${escapeHtml(p.playerName)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Wicketkeeper</label>
                <select class="form-control" data-xi-wk="${team.teamId}">
                  <option value="">Auto / Optional</option>
                  ${team.players.map((p) => `<option value="${p.playerId}" ${p.wicketkeeper ? 'selected' : ''}>${escapeHtml(p.playerName)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="squad-checklist">
              ${team.players
                .map((p, idx) => {
                  const preChecked =
                    team.existingSet.size > 0 ? team.existingSet.has(String(p.playerId)) : idx < requiredXi;
                  return `
                      <label class="player-check-item ${preChecked ? 'selected' : ''}">
                        <input type="checkbox" data-xi-team="${team.teamId}" value="${p.playerId}" ${preChecked ? 'checked' : ''}>
                        <div>
                          <div style="font-weight:700;font-size:13px">${escapeHtml(p.playerName)} (#${p.jerseyNumber})</div>
                          <div class="muted" style="font-size:11.5px">${escapeHtml(p.playerRole)}</div>
                        </div>
                      </label>
                    `;
                })
                .join('')}
            </div>
          </div>
        `
        )
        .join('');

      function refreshCounts() {
        teams.forEach((team) => {
          const count = bodyEl.querySelectorAll(`input[data-xi-team="${team.teamId}"]:checked`).length;
          const badge = bodyEl.querySelector(`[data-xi-count="${team.teamId}"]`);
          if (badge) badge.textContent = `${count} selected`;
        });
      }

      bodyEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.addEventListener('change', () => {
          cb.closest('.player-check-item').classList.toggle('selected', cb.checked);
          refreshCounts();
        });
      });
      refreshCounts();

      qs('#save-xi-btn').onclick = async () => {
        const payload = {
          teams: teams.map((team) => ({
            teamId: team.teamId,
            playingXiPlayerIds: Array.from(bodyEl.querySelectorAll(`input[data-xi-team="${team.teamId}"]:checked`)).map(
              (el) => String(el.value)
            ),
            captainPlayerId: bodyEl.querySelector(`[data-xi-captain="${team.teamId}"]`).value || undefined,
            wicketkeeperPlayerId: bodyEl.querySelector(`[data-xi-wk="${team.teamId}"]`).value || undefined,
          })),
        };
        const btn = qs('#save-xi-btn');
        setButtonLoading(btn, true, 'Saving XI...');
        try {
          await api.matches.savePlayingXi(match.id, payload);
          xiModal.classList.remove('open');
          showToast('Playing XI locked into match_players table.');
          loadFixtures(tournSelect.value);
        } catch (err) {
          showToast(err.userMessage, 'error');
        } finally {
          setButtonLoading(btn, false);
        }
      };
    } catch (err) {
      bodyEl.innerHTML = `<div class="alert alert-error">${escapeHtml(err.userMessage)}</div>`;
    }
  }

  function openTossModal(match) {
    qs('#toss-match-id').value = match.id;
    qs('#toss-winner-select').innerHTML = `
      <option value="${match.homeTeam?.id}">${escapeHtml(match.homeTeam?.name || 'Home')}</option>
      <option value="${match.awayTeam?.id}">${escapeHtml(match.awayTeam?.name || 'Away')}</option>
    `;
    tossModal.classList.add('open');
  }

  function openScheduleModal(match) {
    qs('#sched-match-id').value = match.id;
    qs('#sched-date').value = match.matchDate ? String(match.matchDate).slice(0, 10) : '';
    qs('#sched-time').value = match.matchTime || '14:00';
    qs('#sched-venue').value = match.venue || '';
    schedModal.classList.add('open');
  }

  async function loadFixtures(tournId) {
    renderErrorBanner(errorEl, null);
    qs('#fixtures-points-link').href = `points-table.html?tournamentId=${tournId}`;
    const listWrap = qs('#fixtures-list-wrap');
    renderLoading(listWrap, 'Loading fixtures from MySQL...');

    try {
      const res = await api.tournaments.fixtures(tournId);
      const fixtures = res.data || [];

      const knockoutFixtures = fixtures.filter((f) => ['QUARTER_FINAL', 'SEMI_FINAL', 'FINAL'].includes(f.roundName));
      const bracketCard = qs('#bracket-card');
      if (knockoutFixtures.length) {
        bracketCard.classList.remove('hidden');
        const stages = ['QUARTER_FINAL', 'SEMI_FINAL', 'FINAL'].filter((s) =>
          knockoutFixtures.some((f) => f.roundName === s)
        );
        qs('#bracket-container').innerHTML = stages
          .map(
            (stage) => `
            <div class="bracket-round">
              <h4>${escapeHtml(stage.replace(/_/g, ' '))}</h4>
              ${knockoutFixtures
                .filter((f) => f.roundName === stage)
                .map(
                  (f) => `
                  <div class="entity-card">
                    <div style="display:flex;justify-content:space-between;align-items:center">
                      <span class="mono muted">#${f.matchNumber}</span>
                      ${statusBadge(f.status)}
                    </div>
                    <div><strong>${escapeHtml(f.homeTeam?.name || 'TBD')}</strong> vs <strong>${escapeHtml(f.awayTeam?.name || 'TBD')}</strong></div>
                    ${f.resultSummary ? `<div class="muted" style="font-size:12.5px">${escapeHtml(f.resultSummary)}</div>` : ''}
                  </div>
                `
                )
                .join('')}
            </div>
          `
          )
          .join('');
      } else {
        bracketCard.classList.add('hidden');
      }

      if (!fixtures.length) {
        renderEmpty(
          listWrap,
          'No Fixtures Generated Yet',
          'Approve at least 2 tournament teams and click Generate Fixtures to build the schedule.'
        );
        return;
      }

      listWrap.innerHTML = fixtures
        .map(
          (m) => `
          <div class="entity-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div>
                <span class="badge badge-slate">Match #${m.matchNumber} &bull; ${escapeHtml(m.roundName || 'LEAGUE')}</span>
              </div>
              ${statusBadge(m.status)}
            </div>
            <div style="font-size:16px;font-weight:700">
              ${escapeHtml(m.homeTeam?.name || 'TBD')} <span class="muted">vs</span> ${escapeHtml(m.awayTeam?.name || 'TBD')}
            </div>
            <div class="muted" style="font-size:13px">
              ${formatDate(m.matchDate)} ${m.matchTime ? '• ' + escapeHtml(m.matchTime) : ''} &bull; ${escapeHtml(m.venue || 'Venue TBD')}
            </div>
            ${m.resultSummary ? `<div style="color:var(--green);font-size:13px;font-weight:600">${escapeHtml(m.resultSummary)}</div>` : ''}
            <div class="toolbar-group" style="margin-top:4px">
              ${canScore && m.homeTeam && m.awayTeam && m.status !== 'COMPLETED' ? `<button type="button" class="btn btn-outline btn-sm" data-xi-match="${m.id}">Playing XI</button>` : ''}
              ${canScore && m.homeTeam && m.awayTeam && m.status !== 'COMPLETED' ? `<button type="button" class="btn btn-outline btn-sm" data-toss-match="${m.id}">Toss</button>` : ''}
              ${canOrganize && m.status !== 'COMPLETED' ? `<button type="button" class="btn btn-outline btn-sm" data-sched-match="${m.id}">Reschedule</button>` : ''}
              ${canOrganize && ['SCHEDULED', 'LINEUP_SET', 'TOSS_DONE'].includes(m.status) ? `<button type="button" class="btn btn-danger btn-sm" data-del-match="${m.id}">Delete</button>` : ''}
              ${canScore && m.homeTeam && m.awayTeam && m.status !== 'COMPLETED' ? `<a href="live-scoring.html?matchId=${m.id}" class="btn btn-primary btn-sm">Score Match</a>` : ''}
              <a href="scorecard.html?matchId=${m.id}" class="btn btn-secondary btn-sm">Scorecard</a>
            </div>
          </div>
        `
        )
        .join('');

      const byId = new Map(fixtures.map((f) => [String(f.id), f]));
      listWrap.querySelectorAll('[data-xi-match]').forEach((btn) =>
        btn.addEventListener('click', () => openPlayingXiModal(byId.get(btn.dataset.xiMatch)))
      );
      listWrap.querySelectorAll('[data-toss-match]').forEach((btn) =>
        btn.addEventListener('click', () => openTossModal(byId.get(btn.dataset.tossMatch)))
      );
      listWrap.querySelectorAll('[data-sched-match]').forEach((btn) =>
        btn.addEventListener('click', () => openScheduleModal(byId.get(btn.dataset.schedMatch)))
      );
      listWrap.querySelectorAll('[data-del-match]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          const m = byId.get(btn.dataset.delMatch);
          if (!m || !window.confirm(`Delete Match #${m.matchNumber}?`)) return;
          try {
            await api.matches.remove(m.id);
            showToast('Match deleted.');
            loadFixtures(tournId);
          } catch (err) {
            showToast(err.userMessage, 'error');
          }
        })
      );
    } catch (err) {
      renderErrorBanner(errorEl, err, () => loadFixtures(tournId));
    }
  }

  qs('#open-create-match-btn').addEventListener('click', async () => {
    const tournId = tournSelect.value;
    if (!tournId) return;
    try {
      const regRes = await api.tournaments.listRegistrations(tournId, 'APPROVED');
      const approved = regRes.data || [];
      if (approved.length < 2) {
        showToast('At least 2 APPROVED teams are required before scheduling a match.', 'warning');
        return;
      }
      const opts = approved.map((r) => `<option value="${r.teamId}">${escapeHtml(r.teamName)}</option>`).join('');
      qs('#cm-home-team').innerHTML = opts;
      qs('#cm-away-team').innerHTML = opts;
      if (approved.length > 1) qs('#cm-away-team').selectedIndex = 1;
      qs('#cm-date').value = new Date().toISOString().slice(0, 10);
      cmModal.classList.add('open');
    } catch (err) {
      showToast(err.userMessage, 'error');
    }
  });

  qs('#create-match-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const homeTeamId = qs('#cm-home-team').value;
    const awayTeamId = qs('#cm-away-team').value;
    if (homeTeamId === awayTeamId) {
      showToast('Select two different teams.', 'error');
      return;
    }
    const btn = qs('#save-cm-btn');
    setButtonLoading(btn, true, 'Creating...');
    try {
      await api.tournaments.createFixture(tournSelect.value, {
        homeTeamId,
        awayTeamId,
        matchDate: qs('#cm-date').value,
        matchTime: qs('#cm-time').value,
        venue: qs('#cm-venue').value.trim(),
      });
      cmModal.classList.remove('open');
      showToast('Match scheduled in MongoDB.');
      loadFixtures(tournSelect.value);
    } catch (err) {
      showToast(err.userMessage, 'error');
    } finally {
      setButtonLoading(btn, false);
    }
  });

  qs('#generate-fixtures-btn').addEventListener('click', async () => {
    const tournId = tournSelect.value;
    if (!tournId) return;
    const btn = qs('#generate-fixtures-btn');
    setButtonLoading(btn, true, 'Generating...');
    try {
      await api.tournaments.generateFixtures(tournId);
      showToast('Fixtures generated cleanly.');
      loadFixtures(tournId);
    } catch (err) {
      showToast(err.userMessage, 'error');
    } finally {
      setButtonLoading(btn, false);
    }
  });

  qs('#toss-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const matchId = qs('#toss-match-id').value;
    const btn = qs('#save-toss-btn');
    setButtonLoading(btn, true, 'Saving...');
    try {
      await api.matches.recordToss(matchId, {
        tossWinnerTeamId: String(qs('#toss-winner-select').value),
        tossDecision: qs('#toss-decision-select').value,
      });
      tossModal.classList.remove('open');
      showToast('Toss saved in MySQL.');
      loadFixtures(tournSelect.value);
    } catch (err) {
      showToast(err.userMessage, 'error');
    } finally {
      setButtonLoading(btn, false);
    }
  });

  qs('#schedule-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const matchId = qs('#sched-match-id').value;
    const btn = qs('#save-sched-btn');
    setButtonLoading(btn, true, 'Updating...');
    try {
      await api.matches.reschedule(matchId, {
        matchDate: qs('#sched-date').value,
        matchTime: qs('#sched-time').value,
        venue: qs('#sched-venue').value.trim(),
      });
      schedModal.classList.remove('open');
      showToast('Match schedule updated.');
      loadFixtures(tournSelect.value);
    } catch (err) {
      showToast(err.userMessage, 'error');
    } finally {
      setButtonLoading(btn, false);
    }
  });

  async function boot() {
    try {
      const res = await api.tournaments.list();
      const tournaments = res.data || [];
      if (!tournaments.length) {
        renderEmpty(
          qs('#fixtures-list-wrap'),
          'No Tournaments Available',
          'Create a tournament and approve teams first.',
          '<a href="tournaments.html" class="btn btn-primary btn-sm">Open Tournaments</a>'
        );
        return;
      }
      const initialId = getParam('tournamentId') ? String(getParam('tournamentId')) : String(tournaments[0].id);
      tournSelect.innerHTML = tournaments
        .map((t) => `<option value="${t.id}" ${String(t.id) === initialId ? 'selected' : ''}>${escapeHtml(t.name)} (${escapeHtml(t.format)})</option>`)
        .join('');

      tournSelect.addEventListener('change', () => loadFixtures(tournSelect.value));
      loadFixtures(tournSelect.value);
    } catch (err) {
      renderErrorBanner(errorEl, err, boot);
    }
  }

  boot();
})();
