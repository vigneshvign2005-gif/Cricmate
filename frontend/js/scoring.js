(async function initScoringPage() {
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
    getPortalRole,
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

  const isAdmin = getPortalRole(user) === 'ADMIN';

  renderAppShell({
    activeKey: 'scoring',
    pageTitle: isAdmin ? 'Live Score Entry Console' : 'Live Match Score',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  const tournSelect = qs('#scoring-tourn-select');
  const matchSelect = qs('#scoring-match-select');
  const subnavEl = qs('#scoring-subnav');
  const mainEl = qs('#scoring-main-container');
  const wktModal = qs('#wicket-modal');
  const changeModal = qs('#players-change-modal');
  const nextBowlerModal = qs('#next-bowler-modal');

  let state = {
    tournaments: [],
    matches: [],
    match: null,
    scorecard: null,
    teamAPlayers: [],
    teamBPlayers: [],
    selectedExtra: 'NONE',
    selectedNextBowlerId: null,
    sending: false,
  };

  qs('#close-wicket-modal').addEventListener('click', () => wktModal.classList.remove('open'));
  qs('#cancel-wicket-modal').addEventListener('click', () => wktModal.classList.remove('open'));
  qs('#close-change-modal').addEventListener('click', () => changeModal.classList.remove('open'));
  qs('#cancel-change-modal').addEventListener('click', () => changeModal.classList.remove('open'));
  qs('#close-next-bowler-modal').addEventListener('click', () => nextBowlerModal.classList.remove('open'));
  qs('#cancel-next-bowler-modal').addEventListener('click', () => nextBowlerModal.classList.remove('open'));

  function getTeamPlayers(teamId) {
    if (!state.match) return [];
    return String(teamId) === String(state.match.teamAId) ? state.teamAPlayers : state.teamBPlayers;
  }

  function renderSubnav(activeInn) {
    if (!subnavEl) return;
    const items = isAdmin
      ? [
          { label: 'Scoreboard', target: '#scoreboard' },
          { label: 'Ball-by-Ball Entry', target: '#ball-entry' },
          { label: 'Over Management', target: '#over-management' },
          { label: 'Change Bowler', action: 'change-bowler' },
          { label: 'Change Batsman', action: 'change-batsman' },
          { label: 'Innings Management', target: '#innings-management' },
          { label: 'Batting Scorecard', target: '#batting-scorecard' },
          { label: 'Bowling Scorecard', target: '#bowling-scorecard' },
        ]
      : [
          { label: 'Live Score', target: '#scoreboard' },
          { label: 'Current Over', target: '#over-management' },
          { label: 'Over History', target: '#over-history' },
          { label: 'Batting Scorecard', target: '#batting-scorecard' },
          { label: 'Bowling Scorecard', target: '#bowling-scorecard' },
          { label: 'Player Performance', href: 'player-dashboard.html#stats' },
        ];

    subnavEl.innerHTML = items
      .map((it) =>
        it.href
          ? `<a class="tab-btn" href="${it.href}">${escapeHtml(it.label)}</a>`
          : `<button type="button" class="tab-btn" ${it.target ? `data-scroll-target="${it.target}"` : ''} ${it.action ? `data-subnav-action="${it.action}"` : ''}>${escapeHtml(it.label)}</button>`
      )
      .join('');

    subnavEl.querySelectorAll('[data-scroll-target]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const el = document.querySelector(btn.dataset.scrollTarget);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      })
    );

    subnavEl.querySelectorAll('[data-subnav-action]').forEach((btn) =>
      btn.addEventListener('click', () => {
        if (!activeInn || activeInn.status === 'COMPLETED') {
          showToast('Start an active innings first.', 'warning');
          return;
        }
        if (btn.dataset.subnavAction === 'change-bowler') {
          openNextBowlerModal(activeInn, { isOverCompletion: Boolean(activeInn.awaitingNextBowler) });
        } else if (btn.dataset.subnavAction === 'change-batsman') {
          const openBtn = qs('#open-change-players-btn');
          if (openBtn) openBtn.click();
        }
      })
    );
  }

  function openNextBowlerModal(activeInn, { isOverCompletion = true } = {}) {
    if (!isAdmin || !activeInn || activeInn.status === 'COMPLETED') return;
    const m = state.match;
    const bowlPl = getTeamPlayers(activeInn.bowlingTeamId);
    const maxOversPerBowler = Math.max(1, Math.ceil(Number(m.oversPerInnings || 20) / 5));
    const bowlStatsMap = new Map((activeInn.bowling || []).map((b) => [String(b.playerId), b]));
    const atStartOfOver = activeInn.legalBalls % 6 === 0;

    state.selectedNextBowlerId = null;
    const confirmBtn = qs('#confirm-next-bowler-btn');
    confirmBtn.disabled = true;

    qs('#next-bowler-modal-title').textContent = 'Select Next Over Bowler';
    qs('#next-bowler-modal-subtitle').textContent = isOverCompletion
      ? `Over ${Math.floor(activeInn.legalBalls / 6)} completed. Select an eligible bowler for Over ${activeInn.currentOver || Math.floor(activeInn.legalBalls / 6) + 1} (Max ${maxOversPerBowler} overs/bowler).`
      : `Select an eligible bowler (Max ${maxOversPerBowler} overs/bowler).`;

    const errBox = qs('#next-bowler-error');
    const listEl = qs('#next-bowler-list');

    if (!bowlPl.length) {
      errBox.classList.remove('hidden');
      errBox.innerHTML = '<div class="alert alert-error">No bowling team players found.</div>';
      listEl.innerHTML = '';
      nextBowlerModal.classList.add('open');
      return;
    }

    let eligibleCount = 0;
    listEl.innerHTML = bowlPl
      .map((p) => {
        const stat = bowlStatsMap.get(String(p.id)) || { overs: '0.0', wickets: 0, runsConceded: 0, economy: 0, legalBalls: 0 };
        const isPrevOver = (isOverCompletion || atStartOfOver) && activeInn.previousBowlerId && String(p.id) === String(activeInn.previousBowlerId);
        const isMaxed = Number(stat.legalBalls || 0) >= maxOversPerBowler * 6;
        const isUnavailable = p.unavailable || p.injured;
        const disabled = isPrevOver || isMaxed || isUnavailable;
        if (!disabled) eligibleCount += 1;

        let reasonBadge = '<span class="badge badge-green">Eligible</span>';
        if (isPrevOver) reasonBadge = '<span class="badge badge-amber">Previous Over</span>';
        else if (isMaxed) reasonBadge = `<span class="badge badge-red">Max ${maxOversPerBowler} Ov</span>`;
        else if (isUnavailable) reasonBadge = '<span class="badge badge-red">Unavailable</span>';

        const avatar = p.photo
          ? `<img src="${escapeHtml(p.photo)}" alt="${escapeHtml(p.name)}" style="width:38px;height:38px;border-radius:8px;object-fit:cover;border:1px solid var(--border)">`
          : `<div class="team-avatar" style="width:38px;height:38px;font-size:13px">#${escapeHtml(p.jerseyNumber ?? '-')}</div>`;

        return `
          <button type="button" class="entity-card" data-pick-bowler="${escapeHtml(p.id)}" ${disabled ? 'disabled' : ''} style="text-align:left;width:100%;cursor:${disabled ? 'not-allowed' : 'pointer'};opacity:${disabled ? '0.55' : '1'}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%">
              <div style="display:flex;align-items:center;gap:10px">
                ${avatar}
                <div>
                  <div style="font-weight:700;font-size:14px">${escapeHtml(p.name)}</div>
                  <div class="muted" style="font-size:12px">${escapeHtml(p.role || 'Bowler')}</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
                <div class="mono" style="font-size:12.5px">O: <strong>${stat.overs}</strong> &bull; W: <strong>${stat.wickets}</strong> &bull; R: <strong>${stat.runsConceded}</strong> &bull; Econ: <strong>${stat.economy}</strong></div>
                ${reasonBadge}
              </div>
            </div>
          </button>
        `;
      })
      .join('');

    if (eligibleCount === 0) {
      errBox.classList.remove('hidden');
      errBox.innerHTML = '<div class="alert alert-error">No eligible bowler is available under consecutive-over and max-overs rules.</div>';
    } else {
      errBox.classList.add('hidden');
      errBox.innerHTML = '';
    }

    listEl.querySelectorAll('[data-pick-bowler]:not(:disabled)').forEach((btn) =>
      btn.addEventListener('click', () => {
        state.selectedNextBowlerId = btn.dataset.pickBowler;
        listEl.querySelectorAll('[data-pick-bowler]').forEach((el) => {
          el.style.borderColor = '';
          el.style.background = '';
        });
        btn.style.borderColor = 'var(--primary)';
        btn.style.background = 'var(--primary-soft)';
        confirmBtn.disabled = false;
      })
    );

    confirmBtn.onclick = async () => {
      if (!state.selectedNextBowlerId) return;
      setButtonLoading(confirmBtn, true, 'Confirming...');
      try {
        await api.matches.selectNextBowler(activeInn.id, state.selectedNextBowlerId);
        nextBowlerModal.classList.remove('open');
        showToast('Next over bowler confirmed. Scoring resumed.');
        await loadMatch(m.id);
      } catch (err) {
        errBox.classList.remove('hidden');
        errBox.innerHTML = `<div class="alert alert-error">${escapeHtml(err.userMessage)}</div>`;
      } finally {
        setButtonLoading(confirmBtn, false);
      }
    };

    const undoFromModal = qs('#undo-from-bowler-modal');
    if (undoFromModal) {
      undoFromModal.classList.toggle('hidden', !activeInn.awaitingNextBowler);
      undoFromModal.onclick = async () => {
        await api.matches.undoDelivery(activeInn.id);
        nextBowlerModal.classList.remove('open');
        showToast('Last ball undone and over state restored.');
        await loadMatch(m.id);
      };
    }

    nextBowlerModal.classList.add('open');
  }

  function defaultInningsTeams() {
    const m = state.match;
    const inns = state.scorecard?.innings || [];
    if (!inns.length) {
      return { batId: m.teamAId, bowlId: m.teamBId, innNum: 1 };
    }
    const inn1 = inns[0];
    return { batId: inn1.bowlingTeamId, bowlId: inn1.battingTeamId, innNum: 2 };
  }

  function renderStartInningsForm() {
    const m = state.match;
    renderSubnav(null);
    if (!isAdmin) {
      renderEmpty(
        mainEl,
        'Match Not Started Yet',
        `${m.teamAName} vs ${m.teamBName} is scheduled. Live scores will appear once the Admin starts the match.`
      );
      return;
    }

    const { batId, bowlId, innNum } = defaultInningsTeams();
    const batOptions = [
      { id: m.teamAId, name: m.teamAName },
      { id: m.teamBId, name: m.teamBName },
    ];

    if (!state.teamAPlayers.length || !state.teamBPlayers.length) {
      renderEmpty(
        mainEl,
        'Squad Players Required',
        'Both teams need at least 1 player in their squad before starting live scoring.',
        `<a href="players.html" class="btn btn-primary btn-sm">Add Team Players</a>`
      );
      return;
    }

    mainEl.innerHTML = `
      <div class="card" style="max-width:740px">
        <div class="card-header">
          <div>
            <h2 class="card-title">Start Innings #${innNum}</h2>
            <p class="card-subtitle">${escapeHtml(m.teamAName)} vs ${escapeHtml(m.teamBName)} &bull; ${m.oversPerInnings || 20} overs</p>
          </div>
          ${statusBadge(m.status)}
        </div>
        <form id="start-innings-form" class="form-grid">
          <div class="form-group">
            <label class="form-label" for="start-bat-team">Batting Team</label>
            <select id="start-bat-team" class="form-control">
              ${batOptions.map((t) => `<option value="${escapeHtml(t.id)}" ${String(t.id) === String(batId) ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="start-bowl-team">Bowling Team</label>
            <select id="start-bowl-team" class="form-control">
              ${batOptions.map((t) => `<option value="${escapeHtml(t.id)}" ${String(t.id) === String(bowlId) ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="start-striker">Opening Striker *</label>
            <select id="start-striker" class="form-control" required></select>
          </div>
          <div class="form-group">
            <label class="form-label" for="start-non-striker">Opening Non-Striker *</label>
            <select id="start-non-striker" class="form-control" required></select>
          </div>
          <div class="form-group full">
            <label class="form-label" for="start-bowler">Opening Bowler *</label>
            <select id="start-bowler" class="form-control" required></select>
          </div>
          <div class="form-group full">
            <button type="submit" id="start-innings-btn" class="btn btn-primary">Start Match &amp; Innings #${innNum}</button>
          </div>
        </form>
      </div>
    `;

    function syncPlayerDropdowns() {
      const bId = qs('#start-bat-team').value;
      const fId = qs('#start-bowl-team').value;
      const batPl = getTeamPlayers(bId);
      const bowlPl = getTeamPlayers(fId);
      qs('#start-striker').innerHTML = batPl
        .map((p, i) => `<option value="${escapeHtml(p.id)}" ${i === 0 ? 'selected' : ''}>${escapeHtml(p.name)} (#${escapeHtml(p.jerseyNumber ?? '-')})</option>`)
        .join('');
      qs('#start-non-striker').innerHTML = batPl
        .map((p, i) => `<option value="${escapeHtml(p.id)}" ${i === (batPl.length > 1 ? 1 : 0) ? 'selected' : ''}>${escapeHtml(p.name)} (#${escapeHtml(p.jerseyNumber ?? '-')})</option>`)
        .join('');
      qs('#start-bowler').innerHTML = bowlPl
        .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (#${escapeHtml(p.jerseyNumber ?? '-')})</option>`)
        .join('');
    }

    qs('#start-bat-team').addEventListener('change', (e) => {
      qs('#start-bowl-team').value = String(e.target.value) === String(m.teamAId) ? m.teamBId : m.teamAId;
      syncPlayerDropdowns();
    });
    qs('#start-bowl-team').addEventListener('change', (e) => {
      qs('#start-bat-team').value = String(e.target.value) === String(m.teamAId) ? m.teamBId : m.teamAId;
      syncPlayerDropdowns();
    });
    syncPlayerDropdowns();

    qs('#start-innings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const strikerId = qs('#start-striker').value;
      const nonStrikerId = qs('#start-non-striker').value;
      const bowlerId = qs('#start-bowler').value;
      if (getTeamPlayers(qs('#start-bat-team').value).length > 1 && strikerId === nonStrikerId) {
        showToast('Striker and Non-Striker must be different players.', 'warning');
        return;
      }
      const btn = qs('#start-innings-btn');
      setButtonLoading(btn, true, 'Starting...');
      try {
        await api.matches.startInnings(m.id, {
          battingTeamId: qs('#start-bat-team').value,
          bowlingTeamId: qs('#start-bowl-team').value,
          strikerId,
          nonStrikerId,
          bowlerId,
        });
        showToast(`Innings #${innNum} started!`);
        await loadMatch(m.id);
      } catch (err) {
        showToast(err.userMessage, 'error');
      } finally {
        setButtonLoading(btn, false);
      }
    });
  }

  function renderActiveScoringConsole() {
    const m = state.match;
    const sc = state.scorecard;
    const inns = sc.innings || [];
    const activeInn = inns.find((i) => i.status === 'IN_PROGRESS') || inns[inns.length - 1];
    renderSubnav(activeInn);

    if (!activeInn) {
      renderStartInningsForm();
      return;
    }

    const inn1 = inns[0];
    const target = activeInn.inningsNumber === 2 && inn1 ? inn1.runs + 1 : null;
    const crr = activeInn.legalBalls > 0 ? (activeInn.runs / (activeInn.legalBalls / 6)).toFixed(2) : '0.00';
    const maxBalls = (m.oversPerInnings || 20) * 6;
    const remBalls = Math.max(0, maxBalls - activeInn.legalBalls);
    const rrr = target && remBalls > 0 ? (Math.max(0, target - activeInn.runs) / (remBalls / 6)).toFixed(2) : '-';

    const batTeamName = String(activeInn.battingTeamId) === String(m.teamAId) ? m.teamAName : m.teamBName;
    const bowlTeamName = String(activeInn.bowlingTeamId) === String(m.teamAId) ? m.teamAName : m.teamBName;

    const striker = (activeInn.batting || []).find((b) => String(b.playerId) === String(activeInn.strikerId));
    const nonStriker = (activeInn.batting || []).find((b) => String(b.playerId) === String(activeInn.nonStrikerId));
    const bowler = (activeInn.bowling || []).find((b) => String(b.playerId) === String(activeInn.bowlerId));

    const ex = activeInn.extras || { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0, total: 0 };
    const part = activeInn.partnership || { runs: 0, balls: 0 };
    const fow = activeInn.fallOfWickets || [];
    const oversList = activeInn.overSummaries || [];
    const recent = activeInn.recentBalls || [];
    const curOv = activeInn.currentOverSummary || { overNumber: activeInn.currentOver || 1, balls: [], runs: 0, wickets: 0 };
    const prevOv = activeInn.previousOverSummary || null;

    const isCompleted = m.status === 'COMPLETED';
    const isInningsDone = activeInn.status === 'COMPLETED';
    const awaitingBowler = Boolean(activeInn.awaitingNextBowler) && !isInningsDone && !isCompleted;

    const awaitingBanner = awaitingBowler && isAdmin
      ? `<div class="alert alert-warning" style="margin-bottom:16px;justify-content:space-between">
          <div><strong>Over ${Math.floor(activeInn.legalBalls / 6)} Completed!</strong> Scoring is paused until you select the next over bowler.</div>
          <button type="button" id="reopen-next-bowler-btn" class="btn btn-primary btn-sm">Select Next Over Bowler</button>
        </div>`
      : '';

    const adminControlsHtml = !isAdmin
      ? `<div class="alert alert-info" style="margin-bottom:16px">Read-only Player View: Live scores, current over, and bowler updates appear automatically.</div>`
      : isCompleted
        ? `<div id="innings-management" class="alert alert-success" style="margin-bottom:16px"><strong>Match Completed:</strong> ${escapeHtml(m.resultSummary || 'Match completed')}</div>`
        : isInningsDone
          ? `<div id="innings-management" class="card" style="margin-bottom:18px">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Innings #${activeInn.inningsNumber} Completed (${activeInn.runs}/${activeInn.wickets} in ${activeInn.overs} ov)</h3>
                  <p class="card-subtitle">${inns.length < 2 ? 'Start the 2nd innings or complete the match.' : 'Both innings complete — finalize the match result.'}</p>
                </div>
                <div class="toolbar-group">
                  ${inns.length < 2 ? '<button type="button" id="start-next-inn-btn" class="btn btn-primary">Start 2nd Innings</button>' : ''}
                  <button type="button" id="complete-match-btn" class="btn btn-secondary">Complete Match</button>
                </div>
              </div>
            </div>`
          : `
            <div id="ball-entry" class="card" style="margin-bottom:18px">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Ball-by-Ball Scoring Pad</h3>
                  <p class="card-subtitle">
                    Striker: <strong>${escapeHtml(striker?.playerName || 'Select')}*</strong> (${striker?.runs ?? 0}(${striker?.balls ?? 0})) &bull;
                    Non-Striker: <strong>${escapeHtml(nonStriker?.playerName || 'Select')}</strong> (${nonStriker?.runs ?? 0}(${nonStriker?.balls ?? 0})) &bull;
                    Bowler: <strong>${escapeHtml(bowler?.playerName || 'Select')}</strong> (${bowler?.overs ?? '0.0'}-${bowler?.runsConceded ?? 0}-${bowler?.wickets ?? 0})
                  </p>
                </div>
                <div class="toolbar-group">
                  <button type="button" id="open-change-players-btn" class="btn btn-outline btn-sm">Change Batters / Bowler</button>
                </div>
              </div>

              <div style="display:grid;gap:12px">
                <div>
                  <div class="muted" style="font-size:12px;font-weight:700;margin-bottom:6px">EXTRAS MODE</div>
                  <div class="toolbar-group">
                    ${['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE'].map((exType) => `
                      <button type="button" class="btn btn-sm ${state.selectedExtra === exType ? 'btn-primary' : 'btn-outline'}" data-extra-mode="${exType}" ${awaitingBowler ? 'disabled' : ''}>
                        ${exType === 'NONE' ? 'Normal Ball' : exType.replace(/_/g, ' ')}
                      </button>
                    `).join('')}
                    <button type="button" id="btn-penalty-runs" class="btn btn-sm btn-outline" ${awaitingBowler ? 'disabled' : ''}>Penalty (+5)</button>
                  </div>
                </div>

                <div>
                  <div class="muted" style="font-size:12px;font-weight:700;margin-bottom:6px">RUNS</div>
                  <div class="scoring-pad">
                    ${[0, 1, 2, 3, 4, 6].map((r) => `
                      <button type="button" class="score-btn ${r === 4 || r === 6 ? 'boundary' : ''}" data-score-run="${r}" ${awaitingBowler ? 'disabled' : ''}>${r}</button>
                    `).join('')}
                  </div>
                </div>

                <div id="innings-management">
                  <div class="muted" style="font-size:12px;font-weight:700;margin-bottom:6px">WICKET &amp; MATCH ACTIONS</div>
                  <div class="toolbar-group">
                    <button type="button" id="btn-record-wicket" class="btn btn-danger" ${awaitingBowler ? 'disabled' : ''}>WICKET</button>
                    <button type="button" id="btn-undo-ball" class="btn btn-outline">Undo Last Ball</button>
                    <button type="button" id="btn-swap-strike" class="btn btn-outline" ${awaitingBowler ? 'disabled' : ''}>Change Striker</button>
                    <button type="button" id="btn-end-over" class="btn btn-outline" ${awaitingBowler || (activeInn.legalBalls > 0 && activeInn.legalBalls % 6 === 0) ? '' : 'disabled'}>End Over</button>
                    <button type="button" id="btn-end-innings" class="btn btn-secondary">End Innings</button>
                    <button type="button" id="btn-complete-match" class="btn btn-primary">Complete Match</button>
                    <button type="button" id="btn-reset-innings" class="btn btn-danger btn-sm">Reset Innings</button>
                  </div>
                </div>
              </div>
            </div>
          `;

    mainEl.innerHTML = `
      <div id="scoreboard" class="scoreboard-banner" style="margin-bottom:18px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
              ${statusBadge(m.status)}
              <span class="badge badge-slate">Innings #${activeInn.inningsNumber}</span>
              <span class="muted" style="font-size:12.5px">${escapeHtml(m.tournamentName)}</span>
            </div>
            <h2 style="margin:0;font-size:20px">${escapeHtml(batTeamName)} <span class="muted">vs</span> ${escapeHtml(bowlTeamName)}</h2>
            ${target ? `<div style="font-size:13px;font-weight:700;color:var(--green-dark);margin-top:4px">Target: ${target} &bull; Need ${Math.max(0, target - activeInn.runs)} runs from ${remBalls} balls (RRR ${rrr})</div>` : ''}
          </div>
          <div style="text-align:right">
            <div class="score-big">${activeInn.runs}/${activeInn.wickets}</div>
            <div class="muted" style="font-size:13.5px">Overs: <strong>${activeInn.overs}</strong> / ${m.oversPerInnings || 20} &bull; CRR: <strong>${crr}</strong></div>
          </div>
        </div>
        <div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;border-top:1px solid var(--border);padding-top:10px">
          <div style="font-size:12.5px">
            <strong>Partnership:</strong> ${part.runs} (${part.balls}) &bull;
            <strong>Extras:</strong> ${ex.total} (wd ${ex.wides}, nb ${ex.noBalls}, b ${ex.byes}, lb ${ex.legByes}, pen ${ex.penalty})
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            <span class="muted" style="font-size:12px">Recent:</span>
            ${recent.length ? recent.map((b) => `<span class="ball-chip ${b === 'W' ? 'wkt' : b === '4' || b === '6' ? 'bound' : ''}">${escapeHtml(b)}</span>`).join('') : '<span class="muted" style="font-size:12px">No balls yet</span>'}
          </div>
        </div>
      </div>

      ${awaitingBanner}
      ${adminControlsHtml}

      <div id="over-management" class="om-shell">
        <div class="om-header">
          <div>
            <div class="om-breadcrumb">${isAdmin ? 'Admin' : 'Player'} &gt; Live Scoring &gt; Over Management</div>
            <h3 style="margin:0;font-size:20px;color:#172b3a">Over Management</h3>
            <p class="muted" style="margin:2px 0 0;font-size:13px">Manage current over, change bowler and view over details.</p>
          </div>
          <div class="toolbar-group">
            <span class="badge ${awaitingBowler ? 'badge-amber' : 'badge-green'}">
              ${awaitingBowler ? 'Over Completed &bull; Next Bowler Required' : 'Over In Progress'}
            </span>
          </div>
        </div>

        <div class="om-grid">
          <!-- Current Over Card -->
          <div class="om-card">
            <div class="om-green-header">
              <strong>Current Over — Over #${activeInn.currentOver || 1}</strong>
              <span class="mono" style="font-size:13px">Innings #${activeInn.inningsNumber}</span>
            </div>
            <div class="om-card-body">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
                <div style="display:flex;align-items:center;gap:10px">
                  <div class="team-avatar" style="width:42px;height:42px;font-size:14px">${escapeHtml((bowler?.playerName || 'BW').slice(0, 2).toUpperCase())}</div>
                  <div>
                    <div style="font-weight:800;font-size:15px;color:#172b3a">${escapeHtml(bowler?.playerName || 'Unassigned Bowler')}</div>
                    <div class="muted" style="font-size:12.5px">${bowler ? `${bowler.overs} Overs &bull; ${bowler.runsConceded} Runs &bull; ${bowler.wickets} Wkts &bull; Econ ${bowler.economy}` : 'Select bowler to begin'}</div>
                  </div>
                </div>
                ${
                  isAdmin && !isInningsDone && !isCompleted
                    ? `<button type="button" id="over-mgmt-change-bowler" class="btn btn-primary btn-sm">Change Bowler</button>`
                    : ''
                }
              </div>
              <div class="om-stats-row">
                <div class="om-stat-box">
                  <div class="om-stat-label">Over #</div>
                  <div class="om-stat-val">${activeInn.currentOver || 1}</div>
                </div>
                <div class="om-stat-box">
                  <div class="om-stat-label">Legal Balls</div>
                  <div class="om-stat-val">${awaitingBowler ? '6/6' : `${activeInn.legalBallCount ?? (activeInn.legalBalls % 6)}/6`}</div>
                </div>
                <div class="om-stat-box">
                  <div class="om-stat-label">Over Runs</div>
                  <div class="om-stat-val">${curOv.runs}</div>
                </div>
                <div class="om-stat-box">
                  <div class="om-stat-label">Over Wickets</div>
                  <div class="om-stat-val">${curOv.wickets || 0}</div>
                </div>
              </div>
            </div>
          </div>

          <!-- Match Overview Card -->
          <div class="om-card">
            <div class="om-green-header" style="background:#172b3a">
              <strong>Match Overview</strong>
              ${statusBadge(m.status)}
            </div>
            <div class="om-card-body" style="display:grid;gap:6px;font-size:13px">
              <div><strong>Tournament:</strong> ${escapeHtml(m.tournamentName)}</div>
              <div><strong>Batting Team:</strong> ${escapeHtml(batTeamName)}</div>
              <div><strong>Bowling Team:</strong> ${escapeHtml(bowlTeamName)}</div>
              <div><strong>Current Innings:</strong> Innings #${activeInn.inningsNumber} (${activeInn.runs}/${activeInn.wickets} in ${activeInn.overs} ov)</div>
              <div><strong>Target:</strong> ${target ? `${target} runs (RRR ${rrr})` : '1st Innings'}</div>
              <div><strong>Previous Over:</strong> ${prevOv ? `Over ${prevOv.overNumber} (${prevOv.runs} R, ${prevOv.wickets || 0} W)` : 'None'}</div>
            </div>
          </div>
        </div>

        <!-- Over Details Card (6 Ball Boxes) -->
        <div class="om-card" style="margin-bottom:16px">
          <div class="om-card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
              <strong>Over Details — Ball-by-Ball Delivery Boxes</strong>
              ${
                awaitingBowler
                  ? `<span style="color:#008f50;font-weight:700;font-size:13px">&#10004; Over Completed &bull; Next Bowler Required</span>`
                  : ''
              }
            </div>
            <div class="om-ball-grid">
              ${[0, 1, 2, 3, 4, 5]
                .map((slotIdx) => {
                  const targetOv = awaitingBowler ? Math.max(1, (activeInn.currentOver || 2) - 1) : (activeInn.currentOver || 1);
                  const ovDeliveries = (activeInn.deliveries || []).filter(
                    (d) => Number(d.overNumber) === Number(targetOv) && d.legalDelivery
                  );
                  const d = ovDeliveries[slotIdx];
                  if (!d) {
                    return `<div class="om-ball-box empty"><div class="om-ball-title">Ball ${slotIdx + 1}</div><div class="om-ball-val">-</div></div>`;
                  }
                  let cls = '';
                  let text = `${d.runsOffBat} ${d.runsOffBat === 1 ? 'Run' : 'Runs'}`;
                  if (d.wicket) {
                    cls = 'wicket';
                    text = 'Wicket';
                  } else if (d.extraType === 'BYE') {
                    cls = 'extra';
                    text = `Bye (${d.extraRuns})`;
                  } else if (d.extraType === 'LEG_BYE') {
                    cls = 'extra';
                    text = `Leg Bye (${d.extraRuns})`;
                  } else if (d.runsOffBat === 4 || d.runsOffBat === 6) {
                    cls = 'boundary';
                  }
                  return `<div class="om-ball-box ${cls}"><div class="om-ball-title">Ball ${slotIdx + 1}</div><div class="om-ball-val">${escapeHtml(text)}</div></div>`;
                })
                .join('')}
            </div>
            ${(() => {
              const targetOv = awaitingBowler ? Math.max(1, (activeInn.currentOver || 2) - 1) : (activeInn.currentOver || 1);
              const extrasInOv = (activeInn.deliveries || []).filter(
                (d) => Number(d.overNumber) === Number(targetOv) && !d.legalDelivery
              );
              if (!extrasInOv.length) return '';
              return `<div style="margin-top:10px;font-size:12.5px" class="muted"><strong>Illegal / Extra Deliveries in Over ${targetOv}:</strong> ${extrasInOv
                .map((d) => `<span class="ball-chip extra" style="height:26px;min-width:28px;font-size:11px">${escapeHtml(d.extraType === 'WIDE' ? `WD+${d.extraRuns}` : d.extraType === 'NO_BALL' ? `NB+${d.runsOffBat}` : `P+${d.extraRuns}`)}</span>`)
                .join(' ')}</div>`;
            })()}
          </div>
        </div>

        <!-- Bottom Action Buttons -->
        <div class="toolbar-group">
          <button type="button" id="over-mgmt-history-btn" class="btn btn-outline btn-sm">View Over History</button>
          <button type="button" id="over-mgmt-figures-btn" class="btn btn-outline btn-sm">View Bowling Figures</button>
          ${
            isAdmin && !isInningsDone && !isCompleted
              ? `<button type="button" id="over-mgmt-change-batsman" class="btn btn-outline btn-sm">Change Batsman</button>
                 <button type="button" id="over-mgmt-end-over" class="btn btn-secondary btn-sm" ${awaitingBowler || (activeInn.legalBalls > 0 && activeInn.legalBalls % 6 === 0) ? '' : 'disabled'}>End Over</button>
                 <button type="button" id="over-mgmt-end-innings" class="btn btn-secondary btn-sm">End Innings</button>
                 <button type="button" id="over-mgmt-complete-match" class="btn btn-primary btn-sm">Complete Match</button>`
              : ''
          }
        </div>
      </div>

      <div class="section-grid grid-2" style="margin-bottom:18px">
        <div id="batting-scorecard" class="card">
          <div class="card-header"><h3 class="card-title">Batting Scorecard</h3></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Player</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
              <tbody>
                ${(activeInn.batting || [])
                  .map((b) => {
                    const isCrease = String(b.playerId) === String(activeInn.strikerId) || String(b.playerId) === String(activeInn.nonStrikerId);
                    return `
                      <tr style="${isCrease && !b.out ? 'background:var(--primary-light)' : ''}">
                        <td>
                          <strong>${escapeHtml(b.playerName)}${String(b.playerId) === String(activeInn.strikerId) ? '*' : ''}</strong>
                          <div class="muted" style="font-size:11.5px">${escapeHtml(b.dismissalText || 'not out')}</div>
                        </td>
                        <td class="mono"><strong>${b.runs}</strong></td>
                        <td class="mono">${b.balls}</td>
                        <td class="mono">${b.fours}</td>
                        <td class="mono">${b.sixes}</td>
                        <td class="mono">${b.strikeRate}</td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div id="bowling-scorecard" class="card">
          <div class="card-header"><h3 class="card-title">Bowling Scorecard</h3></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th><th>Balls</th><th>WD</th><th>NB</th></tr></thead>
              <tbody>
                ${(activeInn.bowling || [])
                  .map(
                    (bw) => `
                  <tr style="${String(bw.playerId) === String(activeInn.bowlerId) ? 'background:var(--primary-light)' : ''}">
                    <td><strong>${escapeHtml(bw.playerName)}</strong></td>
                    <td class="mono">${bw.overs}</td>
                    <td class="mono">${bw.maidens ?? 0}</td>
                    <td class="mono">${bw.runsConceded}</td>
                    <td class="mono"><strong>${bw.wickets}</strong></td>
                    <td class="mono">${bw.economy}</td>
                    <td class="mono">${bw.legalBalls ?? 0}</td>
                    <td class="mono">${bw.wides ?? 0}</td>
                    <td class="mono">${bw.noBalls ?? 0}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="section-grid grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">Fall of Wickets</h3></div>
          ${
            !fow.length
              ? '<div class="muted" style="font-size:13px">No wickets fallen yet.</div>'
              : `<div style="display:flex;flex-wrap:wrap;gap:8px">${fow
                  .map((f) => `<span class="badge badge-slate">${f.wicketNumber}-${f.score.split('/')[0]} (${escapeHtml(f.playerName)}, ${f.overs} ov)</span>`)
                  .join('')}</div>`
          }
        </div>
        <div id="over-history" class="card">
          <div class="card-header"><h3 class="card-title">Over-by-Over History</h3></div>
          ${
            !oversList.length
              ? '<div class="muted" style="font-size:13px">No overs bowled yet.</div>'
              : `<div style="display:grid;gap:6px;max-height:180px;overflow-y:auto">${oversList
                  .slice()
                  .reverse()
                  .map((ov) => `<div style="font-size:12.5px"><strong>Over ${ov.overNumber} (${ov.runs} R, ${ov.wickets || 0} W):</strong> ${ov.balls.map((b) => escapeHtml(b)).join(' • ')}</div>`)
                  .join('')}</div>`
          }
        </div>
      </div>
    `;

    if (!isAdmin) return;

    if (awaitingBowler) {
      openNextBowlerModal(activeInn, { isOverCompletion: true });
    }

    const reopenBtn = qs('#reopen-next-bowler-btn');
    if (reopenBtn) {
      reopenBtn.addEventListener('click', () => openNextBowlerModal(activeInn, { isOverCompletion: true }));
    }

    const overChangeBowlerBtn = qs('#over-mgmt-change-bowler');
    if (overChangeBowlerBtn) {
      overChangeBowlerBtn.addEventListener('click', () => openNextBowlerModal(activeInn, { isOverCompletion: awaitingBowler }));
    }

    const figuresBtn = qs('#over-mgmt-figures-btn');
    if (figuresBtn) {
      figuresBtn.addEventListener('click', () => qs('#bowling-scorecard')?.scrollIntoView({ behavior: 'smooth' }));
    }

    const historyBtn = qs('#over-mgmt-history-btn');
    if (historyBtn) {
      historyBtn.addEventListener('click', () => qs('#over-history')?.scrollIntoView({ behavior: 'smooth' }));
    }

    qs('#over-mgmt-change-batsman')?.addEventListener('click', () => qs('#open-change-players-btn')?.click());
    qs('#over-mgmt-end-over')?.addEventListener('click', () => qs('#btn-end-over')?.click());
    qs('#over-mgmt-end-innings')?.addEventListener('click', () => qs('#btn-end-innings')?.click());
    qs('#over-mgmt-complete-match')?.addEventListener('click', () => qs('#btn-complete-match')?.click());

    // Bind Admin scoring handlers
    mainEl.querySelectorAll('[data-extra-mode]').forEach((btn) =>
      btn.addEventListener('click', () => {
        state.selectedExtra = btn.dataset.extraMode;
        renderActiveScoringConsole();
      })
    );

    mainEl.querySelectorAll('[data-score-run]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        if (state.sending || awaitingBowler) return;
        const val = Number(btn.dataset.scoreRun);
        const exMode = state.selectedExtra;
        let payload;
        if (exMode === 'NONE') {
          payload = { runsOffBat: val, extraType: 'NONE', extraRuns: 0 };
        } else if (exMode === 'WIDE') {
          payload = { runsOffBat: 0, extraType: 'WIDE', extraRuns: 1 + val };
        } else if (exMode === 'NO_BALL') {
          payload = { runsOffBat: val, extraType: 'NO_BALL', extraRuns: 1 };
        } else {
          payload = { runsOffBat: 0, extraType: exMode, extraRuns: val };
        }
        state.sending = true;
        try {
          const prevOvers = Math.floor(activeInn.legalBalls / 6);
          const res = await api.matches.recordDelivery(activeInn.id, payload);
          state.selectedExtra = 'NONE';
          const updatedInn = (res.data?.innings || []).find((i) => String(i.id) === String(activeInn.id));
          if (updatedInn && updatedInn.awaitingNextBowler && Math.floor(updatedInn.legalBalls / 6) > prevOvers) {
            showToast(`Over ${Math.floor(updatedInn.legalBalls / 6)} completed! Select next over bowler.`, 'info');
          }
          await loadMatch(m.id);
        } catch (err) {
          showToast(err.userMessage, 'error');
        } finally {
          state.sending = false;
        }
      })
    );

    const penBtn = qs('#btn-penalty-runs');
    if (penBtn) {
      penBtn.addEventListener('click', async () => {
        await api.matches.recordDelivery(activeInn.id, { runsOffBat: 0, extraType: 'PENALTY', extraRuns: 5 });
        showToast('5 Penalty runs added.');
        await loadMatch(m.id);
      });
    }

    const undoBtn = qs('#btn-undo-ball');
    if (undoBtn) {
      undoBtn.addEventListener('click', async () => {
        await api.matches.undoDelivery(activeInn.id);
        showToast('Last ball undone.');
        await loadMatch(m.id);
      });
    }

    const swapBtn = qs('#btn-swap-strike');
    if (swapBtn) {
      swapBtn.addEventListener('click', async () => {
        await api.matches.updateActivePlayers(activeInn.id, {
          strikerId: activeInn.nonStrikerId,
          nonStrikerId: activeInn.strikerId,
        });
        showToast('Strike rotated.');
        await loadMatch(m.id);
      });
    }

    const endOverBtn = qs('#btn-end-over');
    if (endOverBtn) {
      endOverBtn.addEventListener('click', async () => {
        await api.matches.endOver(activeInn.id);
        showToast('Over ended and strike rotated.');
        await loadMatch(m.id);
        openNextBowlerModal(activeInn, { isOverCompletion: true });
      });
    }

    const endInnBtn = qs('#btn-end-innings');
    if (endInnBtn) {
      endInnBtn.addEventListener('click', async () => {
        if (!window.confirm('End this innings?')) return;
        await api.matches.endInnings(activeInn.id);
        showToast('Innings ended.');
        await loadMatch(m.id);
      });
    }

    const resetInnBtn = qs('#btn-reset-innings');
    if (resetInnBtn) {
      resetInnBtn.addEventListener('click', async () => {
        if (!window.confirm('Reset all balls recorded in this innings?')) return;
        await api.matches.resetInnings(activeInn.id);
        showToast('Innings reset.');
        await loadMatch(m.id);
      });
    }

    const compBtn = qs('#btn-complete-match') || qs('#complete-match-btn');
    if (compBtn) {
      compBtn.addEventListener('click', async () => {
        if (!window.confirm('Complete match and publish final result & points table?')) return;
        await api.matches.completeMatch(m.id);
        showToast('Match completed and result published!');
        await loadMatch(m.id);
      });
    }

    const nextInnBtn = qs('#start-next-inn-btn');
    if (nextInnBtn) {
      nextInnBtn.addEventListener('click', () => renderStartInningsForm());
    }

    const changeBtn = qs('#open-change-players-btn');
    if (changeBtn) {
      changeBtn.addEventListener('click', () => {
        const batPl = getTeamPlayers(activeInn.battingTeamId);
        const bowlPl = getTeamPlayers(activeInn.bowlingTeamId);
        qs('#chg-striker').innerHTML = batPl.map((p) => `<option value="${escapeHtml(p.id)}" ${String(p.id) === String(activeInn.strikerId) ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('');
        qs('#chg-non-striker').innerHTML = batPl.map((p) => `<option value="${escapeHtml(p.id)}" ${String(p.id) === String(activeInn.nonStrikerId) ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('');
        qs('#chg-bowler').innerHTML = bowlPl.map((p) => `<option value="${escapeHtml(p.id)}" ${String(p.id) === String(activeInn.bowlerId) ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('');
        changeModal.classList.add('open');

        qs('#players-change-form').onsubmit = async (e) => {
          e.preventDefault();
          await api.matches.updateActivePlayers(activeInn.id, {
            strikerId: qs('#chg-striker').value,
            nonStrikerId: qs('#chg-non-striker').value,
            bowlerId: qs('#chg-bowler').value,
          });
          changeModal.classList.remove('open');
          showToast('Active batters & bowler updated.');
          await loadMatch(m.id);
        };
      });
    }

    const wktBtn = qs('#btn-record-wicket');
    if (wktBtn) {
      wktBtn.addEventListener('click', () => {
        const batPl = getTeamPlayers(activeInn.battingTeamId);
        const bowlPl = getTeamPlayers(activeInn.bowlingTeamId);
        const outIds = new Set((activeInn.batting || []).filter((b) => b.out).map((b) => String(b.playerId)));
        const onCrease = [
          { id: activeInn.strikerId, name: striker?.playerName || 'Striker' },
          { id: activeInn.nonStrikerId, name: nonStriker?.playerName || 'Non-Striker' },
        ].filter((x) => x.id);

        qs('#wkt-dismissed').innerHTML = onCrease.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('');
        qs('#wkt-fielder').innerHTML = '<option value="">None</option>' + bowlPl.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('');
        const availableNext = batPl.filter((p) => !outIds.has(String(p.id)) && String(p.id) !== String(activeInn.strikerId) && String(p.id) !== String(activeInn.nonStrikerId));
        qs('#wkt-next-batter').innerHTML = '<option value="">None (All Out / Last Batter)</option>' + availableNext.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('');
        wktModal.classList.add('open');

        qs('#wicket-form').onsubmit = async (e) => {
          e.preventDefault();
          await api.matches.recordDelivery(activeInn.id, {
            runsOffBat: Number(qs('#wkt-runs').value || 0),
            extraType: 'NONE',
            extraRuns: 0,
            wicket: true,
            dismissalType: qs('#wkt-type').value,
            dismissedPlayerId: qs('#wkt-dismissed').value,
            fielderId: qs('#wkt-fielder').value || null,
            nextBatterId: qs('#wkt-next-batter').value || null,
          });
          wktModal.classList.remove('open');
          showToast('Wicket recorded!');
          await loadMatch(m.id);
        };
      });
    }
  }

  async function loadMatch(matchId) {
    if (!matchId) {
      renderEmpty(mainEl, 'No Match Selected', 'Select or create a fixture first.');
      return;
    }
    qs('#open-live-card-link').href = `scorecard.html?matchId=${encodeURIComponent(matchId)}`;
    renderLoading(mainEl, 'Loading match scorecard...');
    try {
      const [scRes, elRes] = await Promise.all([api.matches.scorecard(matchId), api.matches.eligiblePlayers(matchId)]);
      state.scorecard = scRes.data;
      state.match = scRes.data.match;
      state.teamAPlayers = elRes.data.teamAPlayers || [];
      state.teamBPlayers = elRes.data.teamBPlayers || [];
      renderActiveScoringConsole();
    } catch (err) {
      renderErrorBanner(errorEl, err, () => loadMatch(matchId));
    }
  }

  function populateMatchDropdown() {
    const tId = tournSelect.value;
    const filtered = state.matches.filter((m) => !tId || String(m.tournamentId) === String(tId));
    if (!filtered.length) {
      matchSelect.innerHTML = '<option value="">No fixtures available</option>';
      renderSubnav(null);
      renderEmpty(mainEl, 'No Fixtures Found', 'Create or generate fixtures for a tournament first.', isAdmin ? '<a href="fixtures.html" class="btn btn-primary btn-sm">Go to Fixtures</a>' : '');
      return;
    }
    const reqMatch = getParam('matchId');
    const targetId = reqMatch && filtered.some((m) => String(m.id) === String(reqMatch)) ? reqMatch : filtered[0].id;
    matchSelect.innerHTML = filtered
      .map((m) => `<option value="${escapeHtml(m.id)}" ${String(m.id) === String(targetId) ? 'selected' : ''}>${escapeHtml(m.teamAName)} vs ${escapeHtml(m.teamBName)} (${escapeHtml(m.status)})</option>`)
      .join('');
    loadMatch(matchSelect.value);
  }

  async function boot() {
    try {
      const [tRes, mRes] = await Promise.all([api.tournaments.list(), api.matches.listAll()]);
      state.tournaments = tRes.data || [];
      state.matches = mRes.data || [];
      tournSelect.innerHTML =
        '<option value="">All Tournaments</option>' +
        state.tournaments.map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('');
      tournSelect.addEventListener('change', populateMatchDropdown);
      matchSelect.addEventListener('change', () => loadMatch(matchSelect.value));
      populateMatchDropdown();
    } catch (err) {
      renderErrorBanner(errorEl, err, boot);
    }
  }

  boot();
})();
