(async function initPlayingXiPage() {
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
    activeKey: 'playing-xi',
    pageTitle: 'Playing XI & Toss Setup',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  const matchSelect = qs('#pxi-match-select');
  const container = qs('#pxi-container');

  async function loadMatch(matchId) {
    renderErrorBanner(errorEl, null);
    qs('#pxi-score-link').href = `live-scoring.html?matchId=${matchId}`;
    renderLoading(container, 'Loading approved tournament squads...');
    try {
      const [elRes, matchRes] = await Promise.all([api.matches.eligiblePlayers(matchId), api.matches.get(matchId)]);
      const data = elRes.data || {};
      const m = matchRes.data || {};
      const homeExisting = new Set((m.homeLineup || []).filter((p) => p.playingXi).map((p) => String(p.playerId)));
      const awayExisting = new Set((m.awayLineup || []).filter((p) => p.playingXi).map((p) => String(p.playerId)));
      const teams = [
        { teamId: data.homeTeam?.id, teamName: data.homeTeam?.name, players: data.homeSquad || [], existing: homeExisting },
        { teamId: data.awayTeam?.id, teamName: data.awayTeam?.name, players: data.awaySquad || [], existing: awayExisting },
      ].filter((t) => t.teamId);

      if (!teams.length) {
        renderEmpty(container, 'Teams Not Assigned', 'Generate fixtures with approved teams first.');
        return;
      }

      const requiredXi = data.playingXiSize || 11;
      container.innerHTML = `
        <div class="section-grid grid-2" style="margin-bottom:18px">
          ${teams
            .map(
              (team) => `
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">${escapeHtml(team.teamName)}</h3>
                  <p class="card-subtitle">Select ${requiredXi} players from approved tournament squad</p>
                </div>
                <span class="badge badge-blue" data-xi-count="${team.teamId}">0 selected</span>
              </div>
              <div class="form-grid" style="margin-bottom:12px">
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
                    const checked = team.existing.size > 0 ? team.existing.has(String(p.playerId)) : idx < requiredXi;
                    return `
                      <label class="player-check-item ${checked ? 'selected' : ''}">
                        <input type="checkbox" data-xi-team="${team.teamId}" value="${p.playerId}" ${checked ? 'checked' : ''}>
                        <div>
                          <div style="font-weight:700;font-size:13px">${escapeHtml(p.playerName)} (#${p.jerseyNumber})</div>
                          <div class="muted" style="font-size:11.5px">${escapeHtml(p.playerRole)}</div>
                        </div>
                      </label>`;
                  })
                  .join('')}
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px">
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <strong>Toss:</strong>
            <select id="pxi-toss-winner" class="form-control" style="width:auto">
              ${teams.map((t) => `<option value="${t.teamId}" ${String(m.tossWinnerTeamId) === String(t.teamId) ? 'selected' : ''}>${escapeHtml(t.teamName)}</option>`).join('')}
            </select>
            <select id="pxi-toss-decision" class="form-control" style="width:auto">
              <option value="BAT" ${m.tossDecision === 'BAT' ? 'selected' : ''}>Bat First</option>
              <option value="BOWL" ${m.tossDecision === 'BOWL' ? 'selected' : ''}>Bowl First</option>
            </select>
            <button type="button" id="pxi-save-toss-btn" class="btn btn-secondary btn-sm">Save Toss</button>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button type="button" id="pxi-reset-btn" class="btn btn-outline">Reset Selection</button>
            <button type="button" id="pxi-save-xi-btn" class="btn btn-primary">Confirm Playing XI</button>
          </div>
        </div>
      `;

      const refreshCounts = () => {
        teams.forEach((team) => {
          const cnt = container.querySelectorAll(`input[data-xi-team="${team.teamId}"]:checked`).length;
          const badge = container.querySelector(`[data-xi-count="${team.teamId}"]`);
          if (badge) badge.textContent = `${cnt} selected`;
        });
      };
      container.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.addEventListener('change', () => {
          cb.closest('.player-check-item').classList.toggle('selected', cb.checked);
          refreshCounts();
        });
      });
      refreshCounts();

      qs('#pxi-reset-btn').addEventListener('click', () => {
        container.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
          cb.checked = false;
          cb.closest('.player-check-item').classList.remove('selected');
        });
        refreshCounts();
        showToast('Playing XI selection cleared.', 'info');
      });

      qs('#pxi-save-xi-btn').addEventListener('click', async () => {
        const btn = qs('#pxi-save-xi-btn');
        setButtonLoading(btn, true, 'Saving...');
        try {
          await api.matches.savePlayingXi(matchId, {
            teams: teams.map((t) => ({
              teamId: String(t.teamId),
              playingXiPlayerIds: Array.from(container.querySelectorAll(`input[data-xi-team="${t.teamId}"]:checked`)).map((el) =>
                String(el.value)
              ),
              captainPlayerId: container.querySelector(`[data-xi-captain="${t.teamId}"]`).value || undefined,
              wicketkeeperPlayerId: container.querySelector(`[data-xi-wk="${t.teamId}"]`).value || undefined,
            })),
          });
          showToast('Playing XI saved to MongoDB.');
        } catch (err) {
          showToast(err.userMessage, 'error');
        } finally {
          setButtonLoading(btn, false);
        }
      });

      qs('#pxi-save-toss-btn').addEventListener('click', async () => {
        const btn = qs('#pxi-save-toss-btn');
        setButtonLoading(btn, true, 'Saving...');
        try {
          await api.matches.recordToss(matchId, {
            tossWinnerTeamId: String(qs('#pxi-toss-winner').value),
            tossDecision: qs('#pxi-toss-decision').value,
          });
          showToast('Toss recorded.');
        } catch (err) {
          showToast(err.userMessage, 'error');
        } finally {
          setButtonLoading(btn, false);
        }
      });
    } catch (err) {
      renderErrorBanner(errorEl, err, () => loadMatch(matchId));
    }
  }

  try {
    const res = await api.matches.liveList();
    const matches = res.data || [];
    const paramId = getParam('matchId');
    if (paramId && !matches.some((m) => String(m.id) === String(paramId))) {
      const single = await api.matches.get(paramId);
      matches.unshift(single.data);
    }
    if (!matches.length) {
      renderEmpty(container, 'No Matches Available', 'Generate fixtures in a tournament first.');
      return;
    }
    const initialId = paramId ? String(paramId) : String(matches[0].id);
    matchSelect.innerHTML = matches
      .map(
        (m) =>
          `<option value="${m.id}" ${String(m.id) === initialId ? 'selected' : ''}>Match #${m.matchNumber}: ${escapeHtml(m.homeTeam?.shortName || 'HOME')} vs ${escapeHtml(m.awayTeam?.shortName || 'AWAY')}</option>`
      )
      .join('');
    matchSelect.addEventListener('change', () => loadMatch(matchSelect.value));
    loadMatch(matchSelect.value);
  } catch (err) {
    renderErrorBanner(errorEl, err);
  }
})();
