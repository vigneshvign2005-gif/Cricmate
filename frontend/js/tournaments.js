(async function initTournamentsPage() {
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
    activeKey: 'tournaments',
    pageTitle: 'Tournaments & Squad Registrations',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  const canOrganize = hasAnyRole(user, ['ROLE_ORGANIZER', 'ROLE_ADMIN']);
  const canRegisterTeam = hasAnyRole(user, ['ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER', 'ROLE_ADMIN']);
  if (!canOrganize) {
    qs('#open-create-tourn-btn').classList.add('hidden');
  }

  let selectedTournId = getParam('tournamentId') ? String(getParam('tournamentId')) : null;
  const modal = qs('#tourn-modal');
  const regModal = qs('#register-team-modal');

  function openModal(tourn = null) {
    qs('#tourn-edit-id').value = tourn ? tourn.id : '';
    qs('#tourn-modal-title').textContent = tourn ? `Edit ${tourn.name}` : 'Create Tournament';
    qs('#tourn-name').value = tourn?.name || '';
    qs('#tourn-format').value = tourn?.format || 'SINGLE_ROUND_ROBIN';
    qs('#tourn-match-format').value = tourn?.matchFormat || 'T20';
    qs('#tourn-venue').value = tourn?.venue || '';
    qs('#tourn-start').value = tourn?.startDate ? String(tourn.startDate).slice(0, 10) : new Date().toISOString().slice(0, 10);
    qs('#tourn-end').value = tourn?.endDate ? String(tourn.endDate).slice(0, 10) : new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    qs('#tourn-reg-deadline').value = tourn?.registrationDeadline ? String(tourn.registrationDeadline).slice(0, 10) : new Date().toISOString().slice(0, 10);
    qs('#tourn-overs').value = tourn?.oversPerInnings || 20;
    qs('#tourn-max-teams').value = tourn?.maxTeams || 8;
    qs('#tourn-min-squad').value = tourn?.minSquadSize || 11;
    qs('#tourn-max-squad').value = tourn?.maxSquadSize || 18;
    qs('#tourn-xi-size').value = tourn?.playingXiSize || 11;
    qs('#tourn-ball').value = tourn?.ballType || 'LEATHER';
    qs('#tourn-logo').value = tourn?.logoUrl || '';
    qs('#tourn-organizer').value = tourn?.organizerName || user.fullName || '';
    qs('#tourn-description').value = tourn?.description || '';
    modal.classList.add('open');
  }

  function closeModal() {
    modal.classList.remove('open');
  }

  qs('#open-create-tourn-btn').addEventListener('click', () => openModal(null));
  qs('#close-tourn-modal').addEventListener('click', closeModal);
  qs('#cancel-tourn-modal').addEventListener('click', closeModal);
  qs('#reset-tourn-modal').addEventListener('click', () => {
    const editId = qs('#tourn-edit-id').value;
    qs('#tourn-form').reset();
    qs('#tourn-edit-id').value = editId;
    qs('#tourn-organizer').value = user.fullName || '';
  });
  qs('#close-reg-modal').addEventListener('click', () => regModal.classList.remove('open'));
  qs('#cancel-reg-modal').addEventListener('click', () => regModal.classList.remove('open'));

  async function loadEligiblePreview(tournamentId, teamId) {
    const previewEl = qs('#eligible-squad-preview');
    if (!teamId) {
      previewEl.innerHTML = '';
      return;
    }
    renderLoading(previewEl, 'Loading registered MySQL players for this team...');
    try {
      const res = await api.tournaments.eligiblePreview(tournamentId, teamId);
      const players = res.data?.existingTeamPlayers || res.data?.players || [];
      if (!players.length) {
        renderEmpty(
          previewEl,
          'Team Has No Players',
          'Add players to this team first; they will load here automatically without re-entry.',
          `<a href="players.html?teamId=${teamId}" class="btn btn-primary btn-sm">Add Players</a>`
        );
        return;
      }

      previewEl.innerHTML = `
        <div class="alert alert-info" style="margin-bottom:10px">
          <div>Loaded <strong>${players.length}</strong> registered players automatically from MySQL. Uncheck anyone unavailable.</div>
        </div>
        <div class="squad-checklist">
          ${players
            .map(
              (p) => `
              <label class="player-check-item selected">
                <input type="checkbox" name="reg-player-id" value="${p.id}" checked>
                <div>
                  <div style="font-weight:700;font-size:13.5px">${escapeHtml(p.fullName)} (#${p.jerseyNumber})</div>
                  <div class="muted" style="font-size:12px">${escapeHtml(p.playerRole)}</div>
                </div>
              </label>
            `
            )
            .join('')}
        </div>
      `;

      previewEl.querySelectorAll('input[name="reg-player-id"]').forEach((cb) => {
        cb.addEventListener('change', () => {
          cb.closest('.player-check-item').classList.toggle('selected', cb.checked);
        });
      });
    } catch (err) {
      previewEl.innerHTML = `<div class="alert alert-error">${escapeHtml(err.userMessage)}</div>`;
    }
  }

  async function openRegisterModal(tournamentId) {
    regModal.classList.add('open');
    const selectEl = qs('#reg-team-select');
    selectEl.innerHTML = '<option value="">Loading teams...</option>';
    try {
      const res = await api.teams.list({ mine: true });
      let teams = res.data || [];
      if (!teams.length && hasAnyRole(user, ['ROLE_ADMIN'])) {
        teams = (await api.teams.list()).data || [];
      }
      if (!teams.length) {
        selectEl.innerHTML = '<option value="">No managed teams available</option>';
        qs('#eligible-squad-preview').innerHTML =
          '<div class="empty-state"><h4>No Managed Teams</h4><p>Create a team under Teams before registering.</p><a href="teams.html" class="btn btn-primary btn-sm">Create Team</a></div>';
        return;
      }
      selectEl.innerHTML = teams
        .map((t) => `<option value="${t.id}">${escapeHtml(t.name)} (${escapeHtml(t.shortName)}) &bull; ${t.playerCount ?? 0} players</option>`)
        .join('');

      selectEl.onchange = () => loadEligiblePreview(tournamentId, selectEl.value);
      loadEligiblePreview(tournamentId, selectEl.value);

      qs('#submit-reg-btn').onclick = async () => {
        const checked = Array.from(document.querySelectorAll('input[name="reg-player-id"]:checked')).map((el) =>
          String(el.value)
        );
        const btn = qs('#submit-reg-btn');
        setButtonLoading(btn, true, 'Submitting...');
        try {
          await api.tournaments.registerTeam(tournamentId, {
            teamId: String(selectEl.value),
            playerIds: checked,
          });
          regModal.classList.remove('open');
          showToast('Team & squad registered for tournament.');
          loadTournamentDetail(tournamentId);
        } catch (err) {
          showToast(err.userMessage, 'error');
        } finally {
          setButtonLoading(btn, false);
        }
      };
    } catch (err) {
      showToast(err.userMessage, 'error');
    }
  }

  async function loadTournamentDetail(tournId) {
    selectedTournId = String(tournId);
    const wrap = qs('#tourn-detail-wrap');
    const actionsEl = qs('#tourn-detail-actions');
    renderLoading(wrap, 'Loading tournament details and registered teams...');
    actionsEl.innerHTML = '';

    try {
      const [tournRes, regRes] = await Promise.all([
        api.tournaments.get(tournId),
        api.tournaments.listRegistrations(tournId),
      ]);
      const t = tournRes.data;
      const regs = regRes.data || [];

      qs('#tourn-detail-title').textContent = t.name;
      qs('#tourn-detail-subtitle').textContent = `${t.matchFormat || 'T20'} • ${t.format} • ${t.oversPerInnings} overs • Squad ${t.minSquadSize}-${t.maxSquadSize} • XI ${t.playingXiSize}`;

      const isOwnerOrAdmin = hasAnyRole(user, ['ROLE_ADMIN']) || String(t.organizerUserId) === String(user.id);

      actionsEl.innerHTML = `
        <a href="fixtures.html?tournamentId=${t.id}" class="btn btn-secondary btn-sm">Fixtures</a>
        <a href="points-table.html?tournamentId=${t.id}" class="btn btn-outline btn-sm">Points Table</a>
        ${canRegisterTeam ? '<button type="button" class="btn btn-primary btn-sm" id="open-reg-team-btn">Register Team</button>' : ''}
        ${isOwnerOrAdmin ? '<button type="button" class="btn btn-outline btn-sm" id="edit-tourn-btn">Edit</button>' : ''}
        ${isOwnerOrAdmin && t.status === 'DRAFT' ? '<button type="button" class="btn btn-danger btn-sm" id="delete-tourn-btn">Delete Draft</button>' : ''}
      `;

      const regBtn = qs('#open-reg-team-btn');
      if (regBtn) regBtn.addEventListener('click', () => openRegisterModal(t.id));

      const editBtn = qs('#edit-tourn-btn');
      if (editBtn) editBtn.addEventListener('click', () => openModal(t));

      const delBtn = qs('#delete-tourn-btn');
      if (delBtn) {
        delBtn.addEventListener('click', async () => {
          if (!window.confirm(`Delete draft tournament "${t.name}"?`)) return;
          try {
            await api.tournaments.remove(t.id);
            showToast('Draft tournament deleted.');
            selectedTournId = null;
            loadTournaments();
          } catch (err) {
            showToast(err.userMessage, 'error');
          }
        });
      }

      const statusBar = isOwnerOrAdmin
        ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:16px;padding:12px;background:var(--primary-soft);border-radius:var(--radius-sm);border:1px solid var(--soft-green)">
            <span class="muted" style="font-size:13px">Status:</span>
            ${statusBadge(t.status)}
            ${t.status === 'DRAFT' ? '<button type="button" class="btn btn-primary btn-sm" data-tourn-status="REGISTRATION_OPEN">Open Registrations</button>' : ''}
            ${t.status === 'REGISTRATION_OPEN' ? '<button type="button" class="btn btn-warning btn-sm" data-tourn-status="REGISTRATION_CLOSED">Close Registrations</button>' : ''}
            ${['REGISTRATION_OPEN', 'REGISTRATION_CLOSED'].includes(t.status) ? '<button type="button" class="btn btn-primary btn-sm" data-tourn-status="ONGOING">Start Tournament</button>' : ''}
            ${t.status === 'ONGOING' ? '<button type="button" class="btn btn-secondary btn-sm" data-tourn-status="COMPLETED">Complete Tournament</button>' : ''}
            <button type="button" class="btn btn-secondary btn-sm" id="detail-gen-fixtures-btn">Generate Fixtures</button>
          </div>
        `
        : `<div style="margin-bottom:14px">${statusBadge(t.status)} &bull; <span class="muted">${formatDate(t.startDate)} to ${formatDate(t.endDate)}</span></div>`;

      const regsHtml = !regs.length
        ? `<div class="empty-state"><h4>No Registered Teams Yet</h4><p>Team managers can register teams using their existing MySQL rosters.</p></div>`
        : regs
            .map(
              (r) => `
              <div class="entity-card" style="margin-bottom:12px">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                  <div>
                    <strong>${escapeHtml(r.teamName)} (${escapeHtml(r.teamShortName)})</strong>
                    <div class="muted" style="font-size:12.5px">Squad snapshot: ${(r.squad || []).length} players ${r.groupName ? '• Group ' + escapeHtml(r.groupName) : ''}</div>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    ${statusBadge(r.registrationStatus)}
                    ${
                      isOwnerOrAdmin && r.registrationStatus === 'PENDING'
                        ? `<button type="button" class="btn btn-primary btn-sm" data-approve-reg="${r.registrationId}">Approve</button>
                           <button type="button" class="btn btn-danger btn-sm" data-reject-reg="${r.registrationId}">Reject</button>`
                        : ''
                    }
                  </div>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px">
                  ${(r.squad || [])
                    .map((p) => `<span class="badge badge-slate">${escapeHtml(p.playerName)} (#${p.jerseyNumber})</span>`)
                    .join('')}
                </div>
              </div>
            `
            )
            .join('');

      wrap.innerHTML = statusBar + regsHtml;

      wrap.querySelectorAll('[data-tourn-status]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api.tournaments.update(t.id, { status: btn.dataset.tournStatus });
            showToast(`Tournament status updated to ${btn.dataset.tournStatus}.`);
            if (getParam('action') === 'create') {
    if (canOrganize) {
      openModal(null);
    } else {
      renderErrorBanner(
        errorEl,
        'Your account does not have Organizer/Admin role. Sign in with an Organizer or Admin account to create tournaments.'
      );
    }
  }
  loadTournaments();
          } catch (err) {
            showToast(err.userMessage, 'error');
          }
        });
      });

      const genBtn = qs('#detail-gen-fixtures-btn');
      if (genBtn) {
        genBtn.addEventListener('click', async () => {
          setButtonLoading(genBtn, true, 'Generating...');
          try {
            await api.tournaments.generateFixtures(t.id);
            showToast('Fixtures generated and saved in MySQL.');
            window.location.href = `fixtures.html?tournamentId=${t.id}`;
          } catch (err) {
            showToast(err.userMessage, 'error');
          } finally {
            setButtonLoading(genBtn, false);
          }
        });
      }

      wrap.querySelectorAll('[data-approve-reg]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api.tournaments.approveRegistration(t.id, btn.dataset.approveReg, {});
            showToast('Registration approved & team added to standings.');
            loadTournamentDetail(t.id);
          } catch (err) {
            showToast(err.userMessage, 'error');
          }
        });
      });

      wrap.querySelectorAll('[data-reject-reg]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const notes = window.prompt('Rejection reason (optional):') || '';
          try {
            await api.tournaments.rejectRegistration(t.id, btn.dataset.rejectReg, { reviewNotes: notes });
            showToast('Registration rejected.');
            loadTournamentDetail(t.id);
          } catch (err) {
            showToast(err.userMessage, 'error');
          }
        });
      });
    } catch (err) {
      renderErrorBanner(errorEl, err, () => loadTournamentDetail(tournId));
    }
  }

  async function loadTournaments() {
    renderErrorBanner(errorEl, null);
    const listWrap = qs('#tournaments-list-wrap');
    renderLoading(listWrap, 'Loading tournaments...');
    try {
      const res = await api.tournaments.list({
        search: qs('#tourn-search-input').value.trim(),
        status: qs('#tourn-status-filter').value,
      });
      const tournaments = res.data || [];
      if (!tournaments.length) {
        renderEmpty(listWrap, 'No Tournaments Found', 'Create a tournament to start managing registrations and fixtures.');
        qs('#tourn-detail-wrap').innerHTML = '';
        return;
      }

      listWrap.innerHTML = tournaments
        .map(
          (t) => `
          <div class="entity-card" data-tourn-card="${t.id}" style="cursor:pointer;${String(selectedTournId) === String(t.id) ? 'border-color:var(--green)' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <strong>${escapeHtml(t.name)}</strong>
              ${statusBadge(t.status)}
            </div>
            <div class="muted" style="font-size:13px">
              ${escapeHtml(t.matchFormat || 'T20')} &bull; ${escapeHtml(t.format)} &bull; ${t.oversPerInnings} overs &bull; ${t.approvedTeamCount ?? 0}/${t.maxTeams} teams
            </div>
          </div>
        `
        )
        .join('');

      listWrap.querySelectorAll('[data-tourn-card]').forEach((el) => {
        el.addEventListener('click', () => loadTournamentDetail(el.dataset.tournCard));
      });

      const targetId = selectedTournId && tournaments.some((t) => String(t.id) === String(selectedTournId))
        ? selectedTournId
        : tournaments[0].id;
      loadTournamentDetail(targetId);
    } catch (err) {
      renderErrorBanner(errorEl, err, loadTournaments);
    }
  }

  qs('#tourn-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = qs('#tourn-edit-id').value;
    const payload = {
      name: qs('#tourn-name').value.trim(),
      format: qs('#tourn-format').value,
      matchFormat: qs('#tourn-match-format').value,
      venue: qs('#tourn-venue').value.trim(),
      startDate: qs('#tourn-start').value,
      endDate: qs('#tourn-end').value,
      registrationDeadline: qs('#tourn-reg-deadline').value,
      oversPerInnings: Number(qs('#tourn-overs').value),
      maxTeams: Number(qs('#tourn-max-teams').value),
      minSquadSize: Number(qs('#tourn-min-squad').value),
      maxSquadSize: Number(qs('#tourn-max-squad').value),
      playingXiSize: Number(qs('#tourn-xi-size').value),
      ballType: qs('#tourn-ball').value,
      logoUrl: qs('#tourn-logo').value.trim(),
      description: qs('#tourn-description').value.trim(),
    };

    const btn = qs('#save-tourn-btn');
    setButtonLoading(btn, true, 'Saving...');
    try {
      const res = editId ? await api.tournaments.update(editId, payload) : await api.tournaments.create(payload);
      selectedTournId = res.data.id;
      closeModal();
      showToast(editId ? 'Tournament updated.' : 'Tournament created.');
      if (window.location.search.includes('action=create')) {
        window.history.replaceState({}, '', `tournaments.html?tournamentId=${selectedTournId}`);
      }
      loadTournaments();
    } catch (err) {
      showToast(err.userMessage, 'error');
    } finally {
      setButtonLoading(btn, false);
    }
  });

  qs('#tourn-filter-btn').addEventListener('click', loadTournaments);
  qs('#tourn-status-filter').addEventListener('change', loadTournaments);

  if (getParam('action') === 'create') {
    if (canOrganize) {
      openModal(null);
    } else {
      renderErrorBanner(
        errorEl,
        'Your account does not have Organizer/Admin role. Sign in with an Organizer or Admin account to create tournaments.'
      );
    }
  }
  loadTournaments();
})();
