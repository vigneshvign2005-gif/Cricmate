(async () => {
  const {
    qs,
    escapeHtml,
    formatDate,
    formatDateTime,
    statusBadge,
    showToast,
    setButtonLoading,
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

  const portalRole = getPortalRole(user);
  const isAdmin = portalRole === 'ADMIN';

  renderAppShell({
    activeKey: 'registration',
    pageTitle: 'Tournament Registration',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  if (!isAdmin) {
    qs('#reg-page-title').textContent = 'My Team Tournament Registrations';
    qs('#reg-page-subtitle').textContent = 'Select a tournament, choose your team & squad, and track approval status';
  } else {
    qs('#reg-page-title').textContent = 'Tournament Registrations (Admin Approval)';
    qs('#reg-page-subtitle').textContent = 'Review submitted squads, inspect complete team details, and directly Approve or Reject registrations';
  }

  const regModal = qs('#reg-modal');
  const detailsModal = qs('#reg-details-modal');
  let tournaments = [];
  let teams = [];
  let loadedRows = [];

  function closeRegModal() {
    regModal.classList.remove('open');
  }

  function closeDetailsModal() {
    detailsModal.classList.remove('open');
  }

  qs('#close-reg-modal').addEventListener('click', closeRegModal);
  qs('#cancel-reg-modal').addEventListener('click', closeRegModal);
  qs('#close-reg-details-modal').addEventListener('click', closeDetailsModal);
  qs('#close-reg-details-btn').addEventListener('click', closeDetailsModal);

  async function loadSquadPreview() {
    const tId = qs('#reg-modal-tourn').value;
    const teamId = qs('#reg-modal-team').value;
    const tournInfoEl = qs('#reg-tourn-info');
    const teamInfoEl = qs('#reg-team-info');
    const previewEl = qs('#reg-squad-preview');

    const t = tournaments.find((item) => String(item.id) === String(tId));
    const tm = teams.find((item) => String(item.id) === String(teamId));

    tournInfoEl.innerHTML = t
      ? `<div class="alert alert-info" style="font-size:13px">
          <div><strong>${escapeHtml(t.name)}</strong> (${escapeHtml(t.matchFormat || 'T20')}) &bull; Venue: ${escapeHtml(t.venue || 'TBD')} &bull; Dates: ${formatDate(t.startDate)} – ${formatDate(t.endDate)} &bull; Squad Rules: <strong>${t.minSquadSize || 1}–${t.maxSquadSize || 18} players</strong></div>
        </div>`
      : '';

    teamInfoEl.innerHTML = tm
      ? `<div style="padding:10px 12px;border:1px solid var(--border);border-radius:var(--radius-sm);background:#fff;font-size:13px">
          <strong>${escapeHtml(tm.name)}</strong> (${escapeHtml(tm.shortName)}) &bull; Captain: ${escapeHtml(tm.captain || tm.captainName || 'Unassigned')} &bull; Coach: ${escapeHtml(tm.coach || tm.coachName || 'Unassigned')} &bull; Ground: ${escapeHtml(tm.homeGround || tm.city || 'TBD')}
        </div>`
      : '';

    if (!tId || !teamId) {
      previewEl.innerHTML = '';
      return;
    }

    renderLoading(previewEl, 'Loading team squad from sessionStorage...');
    try {
      const res = await api.tournaments.eligiblePreview(tId, teamId);
      const players = res.data?.existingTeamPlayers || [];
      if (!players.length) {
        renderEmpty(
          previewEl,
          'Team Has No Players',
          'Add players to this team before registering for a tournament.',
          `<a href="players.html?teamId=${encodeURIComponent(teamId)}&action=add" class="btn btn-primary btn-sm">+ Add Players</a>`
        );
        return;
      }
      previewEl.innerHTML = `
        <div style="font-size:13px;font-weight:700;margin-bottom:6px">Select Squad Players (${players.length} available)</div>
        <div style="max-height:240px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px">
          ${players
            .map(
              (p) => `
            <label style="display:flex;align-items:center;justify-content:space-between;padding:8px;border-bottom:1px solid var(--border);cursor:pointer">
              <span style="display:flex;align-items:center;gap:10px">
                <input type="checkbox" name="reg-player-id" value="${escapeHtml(p.id)}" checked>
                <strong>${escapeHtml(p.name || p.fullName)}</strong>
                <span class="muted">#${escapeHtml(p.jerseyNumber ?? '-')}</span>
              </span>
              <span class="badge badge-slate">${escapeHtml(p.role || p.playerRole)}</span>
            </label>
          `
            )
            .join('')}
        </div>
      `;
    } catch (err) {
      previewEl.innerHTML = `<div class="alert alert-error">${escapeHtml(err.userMessage)}</div>`;
    }
  }

  async function openRegModal() {
    if (!tournaments.length) {
      showToast('No tournaments available yet. Ask an Admin to create a tournament first.', 'warning');
      return;
    }
    const availableTeams = isAdmin ? teams : teams.filter((tm) => String(tm.managerUserId) === String(user.id));
    if (!availableTeams.length) {
      showToast('You have not created any teams yet. Create your team first!', 'warning');
      return;
    }

    const filterTourn = qs('#reg-tourn-filter').value;
    qs('#reg-modal-tourn').innerHTML = tournaments
      .map(
        (t) =>
          `<option value="${escapeHtml(t.id)}" ${String(t.id) === String(filterTourn) ? 'selected' : ''}>${escapeHtml(t.name)} (${escapeHtml(t.matchFormat || 'T20')})</option>`
      )
      .join('');
    qs('#reg-modal-team').innerHTML = availableTeams
      .map((tm) => `<option value="${escapeHtml(tm.id)}">${escapeHtml(tm.name)} (${escapeHtml(tm.shortName)})</option>`)
      .join('');
    regModal.classList.add('open');
    await loadSquadPreview();
  }

  qs('#open-reg-modal-btn').addEventListener('click', openRegModal);
  qs('#reg-modal-tourn').addEventListener('change', loadSquadPreview);
  qs('#reg-modal-team').addEventListener('change', loadSquadPreview);

  qs('#submit-reg-btn').addEventListener('click', async () => {
    const tId = qs('#reg-modal-tourn').value;
    const teamId = qs('#reg-modal-team').value;
    const checked = Array.from(document.querySelectorAll('input[name="reg-player-id"]:checked')).map((el) =>
      String(el.value)
    );
    const btn = qs('#submit-reg-btn');
    setButtonLoading(btn, true, 'Submitting...');
    try {
      await api.registrations.create({ tournamentId: tId, teamId, playerIds: checked });
      closeRegModal();
      showToast('Registration submitted (Pending Approval).');
      loadRegistrations();
    } catch (err) {
      showToast(err.userMessage, 'error');
    } finally {
      setButtonLoading(btn, false);
    }
  });

  function openDetailsModal(reg) {
    if (!reg) return;
    qs('#reg-details-title').textContent = `${reg.teamName || 'Unknown Team'} — Registration Details`;

    const t = reg.tournament;
    const tm = reg.team;
    const squad = reg.squadPlayers || [];

    const warningHtml = reg.dataIntegrityWarning
      ? `<div class="alert alert-error" style="margin-bottom:14px"><strong>Data Integrity Warning:</strong> ${escapeHtml(reg.dataIntegrityWarning)}</div>`
      : '';

    qs('#reg-details-body').innerHTML = `
      ${warningHtml}
      <div class="section-grid grid-2" style="margin-bottom:14px">
        <div style="padding:12px;border:1px solid var(--border);border-radius:var(--radius-sm)">
          <div style="font-size:12px;font-weight:800;color:var(--green-dark);margin-bottom:8px">TOURNAMENT INFORMATION</div>
          <div style="display:grid;gap:4px;font-size:13px">
            <div><strong>Tournament:</strong> ${escapeHtml(t ? t.name : 'Missing Tournament')}</div>
            <div><strong>Format:</strong> ${escapeHtml(t ? `${t.matchFormat || 'T20'} (${t.format || 'League'})` : '-')}</div>
            <div><strong>Dates:</strong> ${t ? `${formatDate(t.startDate)} – ${formatDate(t.endDate)}` : '-'}</div>
            <div><strong>Venue:</strong> ${escapeHtml(t?.venue || '-')}</div>
          </div>
        </div>
        <div style="padding:12px;border:1px solid var(--border);border-radius:var(--radius-sm)">
          <div style="font-size:12px;font-weight:800;color:var(--green-dark);margin-bottom:8px">TEAM INFORMATION</div>
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
            ${
              reg.teamLogo
                ? `<img src="${escapeHtml(reg.teamLogo)}" alt="Logo" style="width:40px;height:40px;border-radius:8px;object-fit:cover;border:1px solid var(--border)">`
                : `<div class="team-avatar" style="width:40px;height:40px;font-size:13px">${escapeHtml(reg.teamShortName || 'TM')}</div>`
            }
            <div>
              <div style="font-weight:800">${escapeHtml(tm ? tm.name : 'Missing Team')} (${escapeHtml(reg.teamShortName || '-')})</div>
              <div class="muted" style="font-size:12px">${escapeHtml(reg.homeGround || 'TBD')}</div>
            </div>
          </div>
          <div style="display:grid;gap:3px;font-size:13px">
            <div><strong>Captain:</strong> ${escapeHtml(reg.captainName)}</div>
            <div><strong>Coach:</strong> ${escapeHtml(reg.coachName)}</div>
          </div>
        </div>
      </div>

      <div style="padding:12px;border:1px solid var(--border);border-radius:var(--radius-sm);margin-bottom:14px">
        <div style="font-size:12px;font-weight:800;color:var(--green-dark);margin-bottom:8px">REGISTRATION INFORMATION</div>
        <div style="display:flex;flex-wrap:wrap;gap:16px;font-size:13px;align-items:center">
          <div><strong>Registration ID:</strong> <span class="mono">${escapeHtml(reg.id)}</span></div>
          <div><strong>Submitted:</strong> ${formatDateTime(reg.registeredAt)}</div>
          <div><strong>Submitted By:</strong> ${escapeHtml(reg.submittedByName || 'User')}</div>
          <div><strong>Status:</strong> ${statusBadge(reg.status)}</div>
          ${reg.approvedAt ? `<div><strong>Approved:</strong> ${formatDateTime(reg.approvedAt)}</div>` : ''}
          ${reg.rejectionReason ? `<div style="color:var(--danger)"><strong>Rejection Reason:</strong> ${escapeHtml(reg.rejectionReason)}</div>` : ''}
        </div>
      </div>

      <div style="padding:12px;border:1px solid var(--border);border-radius:var(--radius-sm)">
        <div style="font-size:12px;font-weight:800;color:var(--green-dark);margin-bottom:8px">SQUAD INFORMATION (${squad.length} Players)</div>
        ${
          !squad.length
            ? '<div class="muted">No squad players linked to this registration.</div>'
            : `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>#</th><th>Player Name</th><th>Role</th><th>Batting</th><th>Bowling</th></tr></thead>
                  <tbody>
                    ${squad
                      .map(
                        (p) => `
                      <tr>
                        <td class="mono">${escapeHtml(p.jerseyNumber ?? '-')}</td>
                        <td><strong>${escapeHtml(p.name || p.fullName)}</strong></td>
                        <td>${escapeHtml(p.role || p.playerRole)}</td>
                        <td class="muted">${escapeHtml(p.battingStyle || 'Right Hand')}</td>
                        <td class="muted">${escapeHtml(p.bowlingStyle || 'None')}</td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;

    const footer = qs('#reg-details-footer');
    footer.innerHTML = `
      ${isAdmin && reg.status !== 'Approved' ? `<button type="button" class="btn btn-primary" id="modal-approve-btn">Approve</button>` : ''}
      ${isAdmin && reg.status !== 'Rejected' ? `<button type="button" class="btn btn-danger" id="modal-reject-btn">Reject</button>` : ''}
      <button type="button" class="btn btn-outline" id="close-reg-details-btn">Close</button>
    `;
    qs('#close-reg-details-btn').addEventListener('click', closeDetailsModal);
    const appBtn = qs('#modal-approve-btn');
    if (appBtn) {
      appBtn.addEventListener('click', async () => {
        await api.registrations.update(reg.id, { status: 'Approved' });
        closeDetailsModal();
        showToast(`${reg.teamName || 'Team'} approved!`);
        loadRegistrations();
      });
    }
    const rejBtn = qs('#modal-reject-btn');
    if (rejBtn) {
      rejBtn.addEventListener('click', async () => {
        const reason = window.prompt('Enter rejection reason:', 'Squad rules not met');
        if (reason === null) return;
        await api.registrations.update(reg.id, { status: 'Rejected', rejectionReason: reason });
        closeDetailsModal();
        showToast(`${reg.teamName || 'Team'} rejected.`);
        loadRegistrations();
      });
    }

    detailsModal.classList.add('open');
  }

  async function loadRegistrations() {
    renderErrorBanner(errorEl, null);
    const wrap = qs('#registrations-list-wrap');
    renderLoading(wrap, 'Loading registrations...');
    try {
      const tournamentId = qs('#reg-tourn-filter').value;
      const status = qs('#reg-status-filter').value;
      const res = await api.registrations.list({ tournamentId, status });
      loadedRows = res.data || [];
      qs('#reg-count-badge').textContent = `${loadedRows.length} Registration${loadedRows.length === 1 ? '' : 's'}`;

      if (!loadedRows.length) {
        renderEmpty(
          wrap,
          'No Registrations Found',
          'Register a team for a tournament to see entries here.',
          '<button type="button" id="empty-reg-btn" class="btn btn-primary btn-sm">+ Register Team</button>'
        );
        const emptyBtn = qs('#empty-reg-btn');
        if (emptyBtn) emptyBtn.addEventListener('click', openRegModal);
        return;
      }

      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tournament</th>
                <th>Team</th>
                <th>Captain</th>
                <th>Squad</th>
                <th>Status</th>
                <th>Registered</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${loadedRows
                .map(
                  (r) => `
                <tr>
                  <td>
                    ${
                      r.tournamentName
                        ? `<strong>${escapeHtml(r.tournamentName)}</strong>`
                        : '<span class="badge badge-red">Missing Tournament</span>'
                    }
                  </td>
                  <td>
                    ${
                      r.teamName
                        ? `<strong>${escapeHtml(r.teamName)}</strong> <span class="badge badge-slate">${escapeHtml(r.teamShortName || '')}</span>`
                        : '<span class="badge badge-red">Missing Team</span>'
                    }
                    ${r.dataIntegrityWarning ? `<div class="muted" style="font-size:11.5px;color:var(--danger)">${escapeHtml(r.dataIntegrityWarning)}</div>` : ''}
                  </td>
                  <td>${escapeHtml(r.captainName || 'Unassigned')}</td>
                  <td class="mono">${r.squadSize ?? 0} players</td>
                  <td>
                    ${statusBadge(r.status)}
                    ${r.status === 'Rejected' && r.rejectionReason ? `<div class="muted" style="font-size:11.5px;color:var(--danger)">${escapeHtml(r.rejectionReason)}</div>` : ''}
                  </td>
                  <td class="muted">${formatDate(r.registeredAt)}</td>
                  <td>
                    <div style="display:flex;gap:6px;flex-wrap:wrap">
                      <button type="button" class="btn btn-secondary btn-sm" data-view-r="${escapeHtml(r.id)}">View Details</button>
                      ${
                        isAdmin && r.status !== 'Approved'
                          ? `<button type="button" class="btn btn-primary btn-sm" data-approve-r="${escapeHtml(r.id)}">Approve</button>`
                          : ''
                      }
                      ${
                        isAdmin && r.status !== 'Rejected'
                          ? `<button type="button" class="btn btn-outline btn-sm" data-reject-r="${escapeHtml(r.id)}">Reject</button>`
                          : ''
                      }
                      ${
                        isAdmin
                          ? `<button type="button" class="btn btn-danger btn-sm" data-remove-r="${escapeHtml(r.id)}">Remove</button>`
                          : r.status === 'Pending'
                            ? `<button type="button" class="btn btn-outline btn-sm" data-withdraw-r="${escapeHtml(r.id)}">Withdraw</button>`
                            : ''
                      }
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      const rowMap = new Map(loadedRows.map((r) => [String(r.id), r]));
      wrap.querySelectorAll('[data-view-r]').forEach((btn) =>
        btn.addEventListener('click', () => openDetailsModal(rowMap.get(btn.dataset.viewR)))
      );

      wrap.querySelectorAll('[data-approve-r]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          try {
            await api.registrations.update(btn.dataset.approveR, { status: 'Approved' });
            showToast('Team registration Approved.');
            loadRegistrations();
          } catch (err) {
            showToast(err.userMessage, 'error');
          }
        })
      );

      wrap.querySelectorAll('[data-reject-r]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          const reason = window.prompt('Rejection reason (optional):', 'Squad requirements not met');
          if (reason === null) return;
          try {
            await api.registrations.update(btn.dataset.rejectR, { status: 'Rejected', rejectionReason: reason });
            showToast('Team registration Rejected.');
            loadRegistrations();
          } catch (err) {
            showToast(err.userMessage, 'error');
          }
        })
      );

      wrap.querySelectorAll('[data-withdraw-r]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          if (!window.confirm('Withdraw this registration?')) return;
          try {
            await api.registrations.update(btn.dataset.withdrawR, { status: 'Withdrawn' });
            showToast('Registration withdrawn.');
            loadRegistrations();
          } catch (err) {
            showToast(err.userMessage, 'error');
          }
        })
      );

      wrap.querySelectorAll('[data-remove-r]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          if (!window.confirm('Remove this tournament registration?')) return;
          try {
            await api.registrations.remove(btn.dataset.removeR);
            showToast('Registration removed.');
            loadRegistrations();
          } catch (err) {
            showToast(err.userMessage, 'error');
          }
        })
      );
    } catch (err) {
      renderErrorBanner(errorEl, err, loadRegistrations);
    }
  }

  async function boot() {
    try {
      const [tRes, tmRes] = await Promise.all([api.tournaments.list(), api.teams.list()]);
      tournaments = tRes.data || [];
      teams = tmRes.data || [];

      const initialT = getParam('tournamentId') || '';
      const sel = qs('#reg-tourn-filter');
      sel.innerHTML =
        '<option value="">All Tournaments</option>' +
        tournaments
          .map(
            (t) =>
              `<option value="${escapeHtml(t.id)}" ${String(t.id) === String(initialT) ? 'selected' : ''}>${escapeHtml(t.name)}</option>`
          )
          .join('');

      sel.addEventListener('change', loadRegistrations);
      qs('#reg-status-filter').addEventListener('change', loadRegistrations);
      await loadRegistrations();
    } catch (err) {
      renderErrorBanner(errorEl, err, boot);
    }
  }

  boot();
})();
