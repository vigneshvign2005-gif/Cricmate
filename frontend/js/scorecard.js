(async function initScorecardPage() {
  const {
    qs,
    escapeHtml,
    getParam,
    renderAppShell,
    renderErrorBanner,
    renderLoading,
    renderEmpty,
    statusBadge,
  } = window.CricMateUtils;
  const api = window.CricMateAPI;
  const cfg = window.CricMateConfig;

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
    activeKey: 'scorecard',
    pageTitle: 'Live Match Scorecard',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  const matchSelect = qs('#sc-match-select');
  const container = qs('#scorecard-container');
  const socketBadge = qs('#socket-status-badge');
  let activeInningsIdx = 0;
  let socket = null;
  let lastScorecard = null;

  function renderScorecard(sc) {
    lastScorecard = sc;
    if (!sc) return;

    const inningsList = sc.innings || [];
    if (activeInningsIdx >= inningsList.length) activeInningsIdx = Math.max(0, inningsList.length - 1);
    const activeInn = inningsList[activeInningsIdx] || null;

    const headerHtml = `
      <div class="scoreboard-hero">
        <div>
          <div class="muted" style="font-size:13px">${escapeHtml(sc.tournamentName)} &bull; Match #${sc.matchNumber} &bull; ${escapeHtml(sc.venue || 'TBD')}</div>
          <h2 style="margin:6px 0">${escapeHtml(sc.homeTeamName)} vs ${escapeHtml(sc.awayTeamName)}</h2>
          ${sc.resultSummary ? `<div style="color:var(--green);font-weight:700">${escapeHtml(sc.resultSummary)}</div>` : ''}
          ${sc.playerOfMatchName ? `<div class="muted" style="font-size:13px;margin-top:4px">Player of the Match: <strong>${escapeHtml(sc.playerOfMatchName)}</strong></div>` : ''}
        </div>
        <div>${statusBadge(sc.status)}</div>
      </div>
    `;

    if (!inningsList.length) {
      container.innerHTML =
        headerHtml +
        `<div class="empty-state"><h4>Match Not Started Yet</h4><p>No deliveries have been bowled yet. Start the innings from Live Scoring Console.</p></div>`;
      return;
    }

    const tabsHtml = `
      <div class="tabs">
        ${inningsList
          .map(
            (inn, idx) => `
            <button type="button" class="tab-btn ${idx === activeInningsIdx ? 'active' : ''}" data-inn-tab="${idx}">
              ${escapeHtml(inn.battingTeamShortName || inn.battingTeamName)} — ${inn.totalRuns}/${inn.totalWickets} (${escapeHtml(inn.oversText)})
            </button>
          `
          )
          .join('')}
      </div>
    `;

    const inn = activeInn;
    const bodyHtml = `
      <div class="card" style="margin-bottom:18px">
        <div class="card-header">
          <div>
            <h3 class="card-title">${escapeHtml(inn.battingTeamName)} Batting</h3>
            <p class="card-subtitle">CRR: ${Number(inn.runRate || 0).toFixed(2)} ${inn.targetRuns ? `• Target ${inn.targetRuns} • RRR ${Number(inn.requiredRunRate || 0).toFixed(2)}` : ''}</p>
          </div>
          <span class="mono" style="font-size:18px;font-weight:800">${inn.totalRuns}/${inn.totalWickets} (${escapeHtml(inn.oversText)} ov)</span>
        </div>

        <div class="table-wrap" style="margin-bottom:16px">
          <table class="data-table">
            <thead>
              <tr>
                <th>Batter</th>
                <th>Dismissal</th>
                <th>R</th>
                <th>B</th>
                <th>4s</th>
                <th>6s</th>
                <th>SR</th>
              </tr>
            </thead>
            <tbody>
              ${(inn.battingTable || [])
                .map(
                  (b) => `
                  <tr>
                    <td><strong>${escapeHtml(b.playerName)}</strong>${b.striker ? ' *' : ''}</td>
                    <td class="muted">${escapeHtml(b.dismissalSummary)}</td>
                    <td class="mono"><strong>${b.runs}</strong></td>
                    <td class="mono">${b.balls}</td>
                    <td class="mono">${b.fours}</td>
                    <td class="mono">${b.sixes}</td>
                    <td class="mono">${Number(b.strikeRate || 0).toFixed(1)}</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>

        <div class="alert alert-info" style="margin-bottom:16px">
          <div>
            <strong>Extras: ${inn.extras?.total || 0}</strong>
            (Wides ${inn.extras?.wides || 0}, No Balls ${inn.extras?.noBalls || 0}, Byes ${inn.extras?.byes || 0}, Leg Byes ${inn.extras?.legByes || 0}, Penalty ${inn.extras?.penaltyRuns || 0})
          </div>
        </div>

        <h3 class="card-title" style="margin-bottom:10px">${escapeHtml(inn.bowlingTeamName)} Bowling</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Bowler</th>
                <th>O</th>
                <th>M</th>
                <th>R</th>
                <th>W</th>
                <th>Econ</th>
              </tr>
            </thead>
            <tbody>
              ${(inn.bowlingTable || [])
                .map(
                  (bw) => `
                  <tr>
                    <td><strong>${escapeHtml(bw.playerName)}</strong>${bw.currentBowler ? ' *' : ''}</td>
                    <td class="mono">${escapeHtml(bw.overs)}</td>
                    <td class="mono">${bw.maidens}</td>
                    <td class="mono">${bw.runsConceded}</td>
                    <td class="mono"><strong>${bw.wickets}</strong></td>
                    <td class="mono">${Number(bw.economy || 0).toFixed(2)}</td>
                  </tr>
                `
                )
                .join('') || '<tr><td colspan="6" class="muted">No overs bowled yet</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="section-grid grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px">Fall of Wickets</h3>
          ${(inn.fallOfWickets || []).length
            ? `<div style="display:flex;flex-wrap:wrap;gap:8px">${inn.fallOfWickets
                .map(
                  (f) => `<span class="badge badge-red">${f.wicketNumber}-${f.score} (${escapeHtml(f.dismissedPlayerName)}, ${escapeHtml(f.overText)})</span>`
                )
                .join('')}</div>`
            : '<div class="muted">No wickets fallen yet.</div>'}
        </div>

        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px">Partnerships</h3>
          ${(inn.partnerships || []).length
            ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Wkt</th><th>Pair</th><th>Runs (Balls)</th></tr></thead><tbody>${inn.partnerships
                .map(
                  (p) => `
                    <tr>
                      <td class="mono">#${p.wicketNumber}</td>
                      <td>${escapeHtml(p.batter1Name)} &amp; ${escapeHtml(p.batter2Name)}</td>
                      <td class="mono">${p.totalRuns} (${p.totalBalls})</td>
                    </tr>
                  `
                )
                .join('')}</tbody></table></div>`
            : '<div class="muted">No partnership records yet.</div>'}
        </div>
      </div>
    `;

    container.innerHTML = headerHtml + tabsHtml + bodyHtml;
    container.querySelectorAll('[data-inn-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeInningsIdx = Number(btn.dataset.innTab);
        renderScorecard(lastScorecard);
      });
    });
  }

  function connectSocket(matchId) {
    if (typeof window.io !== 'function') {
      socketBadge.textContent = 'Live Socket: Unavailable (Polling REST)';
      return;
    }
    if (socket) socket.disconnect();
    socket = window.io(cfg.BACKEND_ORIGIN, {
      withCredentials: true,
      auth: { token: api.getSocketToken() },
    });
    socket.on('connect', () => {
      socketBadge.className = 'badge badge-green';
      socketBadge.textContent = 'Live Socket: Connected';
      socket.emit('join-match', String(matchId));
    });
    socket.on('scorecard:update', (payload) => {
      if (String(payload?.matchId) === String(matchId)) {
        renderScorecard(payload);
      }
    });
    socket.on('connect_error', () => {
      socketBadge.className = 'badge badge-amber';
      socketBadge.textContent = 'Live Socket: Reconnecting...';
    });
  }

  async function loadScorecard(matchId) {
    renderErrorBanner(errorEl, null);
    renderLoading(container, 'Loading live scorecard from MySQL...');
    try {
      const res = await api.matches.scorecard(matchId);
      renderScorecard(res.data);
      connectSocket(matchId);
    } catch (err) {
      renderErrorBanner(errorEl, err, () => loadScorecard(matchId));
    }
  }

  qs('#refresh-sc-btn').addEventListener('click', () => {
    if (matchSelect.value) loadScorecard(matchSelect.value);
  });

  qs('#print-sc-btn').addEventListener('click', () => window.print());
  qs('#pdf-sc-btn').addEventListener('click', () => window.print());
  qs('#share-sc-btn').addEventListener('click', async () => {
    const shareUrl = `${window.location.origin}/scorecard.html?matchId=${matchSelect.value || ''}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'CricMate Scorecard', url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        window.CricMateUtils.showToast('Scorecard link copied to clipboard.');
      }
    } catch (_) {
      // User cancelled share dialog
    }
  });

  async function boot() {
    try {
      const [liveRes, histRes] = await Promise.all([api.matches.liveList(), api.matches.historyList()]);
      const combined = [...(liveRes.data || []), ...(histRes.data || [])];
      const unique = [];
      const seen = new Set();
      combined.forEach((m) => {
        if (!seen.has(m.id)) {
          seen.add(m.id);
          unique.push(m);
        }
      });

      const paramId = getParam('matchId');
      if (paramId && !seen.has(String(paramId))) {
        const one = await api.matches.get(paramId);
        unique.unshift(one.data);
      }

      if (!unique.length) {
        renderEmpty(container, 'No Matches Available', 'Create fixtures in a tournament to view scorecards.');
        return;
      }

      const initialId = paramId ? String(paramId) : String(unique[0].id);
      matchSelect.innerHTML = unique
        .map(
          (m) =>
            `<option value="${m.id}" ${String(m.id) === initialId ? 'selected' : ''}>Match #${m.matchNumber}: ${escapeHtml(m.teamAShortName || m.homeTeam?.shortName || m.teamAName)} vs ${escapeHtml(m.teamBShortName || m.awayTeam?.shortName || m.teamBName)} (${escapeHtml(m.status)})</option>`
        )
        .join('');

      matchSelect.addEventListener('change', () => loadScorecard(matchSelect.value));
      loadScorecard(matchSelect.value);
    } catch (err) {
      renderErrorBanner(errorEl, err, boot);
    }
  }

  boot();
})();
