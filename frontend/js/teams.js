(async function initTeamsPage() {
  const {
    qs,
    escapeHtml,
    getParam,
    renderAppShell,
    renderErrorBanner,
    setButtonLoading,
    showToast,
    hasAnyRole,
    formatDate,
  } = window.CricMateUtils;
  const api = window.CricMateAPI;

  const TEAMS_KEY = 'cricmate_teams';
  const PLAYERS_KEY = 'cricmate_players';

  function readStorage(key) {
    try {
      const raw = window.sessionStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeStorage(key, data) {
    window.sessionStorage.setItem(key, JSON.stringify(data));
  }

  function generateTeamId(teams) {
    let maxNum = 0;
    teams.forEach((t) => {
      const m = /^team_(\d+)$/.exec(String(t.id || ''));
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    });
    return `team_${String(maxNum + 1).padStart(3, '0')}`;
  }

  const errorEl = qs('#page-error');
  let user;
  try {
    user = await api.ensureSession({ redirectOnFail: true });
    if (!user) return;
  } catch (err) {
    renderErrorBanner(errorEl, err, () => window.location.reload());
    return;
  }

  const actionParam = getParam('action');
  renderAppShell({
    activeKey: actionParam === 'create' ? 'create-team' : 'teams',
    pageTitle: 'My Teams & Squad Management',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  const canCreate = hasAnyRole(user, ['ROLE_TEAM_MANAGER', 'ROLE_ORGANIZER', 'ROLE_ADMIN', 'ROLE_PLAYER']);
  if (!canCreate) {
    qs('#open-create-team-btn').classList.add('hidden');
    renderErrorBanner(
      errorEl,
      'Your account role is VIEWER (read-only). Sign in with an Admin or Player account to create teams.'
    );
  }

  let selectedTeamId = getParam('teamId') ? String(getParam('teamId')) : null;
  let mineOnly = false;
  let uploadedLogoDataUrl = '';
  let loadedTeams = [];
  let isSubmitting = false;

  const modal = qs('#team-modal');
  const form = qs('#team-form');
  const logoPreviewWrap = qs('#team-logo-preview-wrap');
  const logoPreviewImg = qs('#team-logo-preview');

  function updateLogoPreview(src) {
    if (src) {
      logoPreviewImg.src = src;
      logoPreviewWrap.classList.remove('hidden');
    } else {
      logoPreviewImg.removeAttribute('src');
      logoPreviewWrap.classList.add('hidden');
    }
  }

  function openModal(team = null) {
    if (!canCreate) {
      showToast('VIEWER accounts cannot create or edit teams.', 'error');
      return;
    }
    uploadedLogoDataUrl = '';
    qs('#team-edit-id').value = team ? team.id : '';
    qs('#team-modal-title').textContent = team ? `Edit ${team.name}` : 'Create New Team';
    qs('#save-team-btn').textContent = team ? 'Save Changes' : 'Save Team';
    qs('#team-name').value = team?.name || '';
    qs('#team-short').value = team?.shortName || '';
    qs('#team-city').value = team?.city || team?.homeGround || '';
    qs('#team-ground').value = team?.homeGround || '';
    qs('#team-captain').value = team?.captain || team?.captainName || '';
    qs('#team-coach').value = team?.coach || team?.coachName || '';
    qs('#team-contact').value = team?.contactInfo || '';
    qs('#team-description').value = team?.description || '';
    const existingLogo = team?.logo || team?.logoUrl || '';
    qs('#team-logo').value = existingLogo && !existingLogo.startsWith('data:') ? existingLogo : '';
    qs('#team-logo-file').value = '';
    if (existingLogo.startsWith('data:')) uploadedLogoDataUrl = existingLogo;
    updateLogoPreview(existingLogo);
    modal.classList.add('open');
  }

  function closeModal({ resetForm = false } = {}) {
    modal.classList.remove('open');
    if (resetForm) {
      form.reset();
      qs('#team-edit-id').value = '';
      uploadedLogoDataUrl = '';
      updateLogoPreview('');
    }
  }

  qs('#team-logo-file').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      showToast('Invalid file type. Please select an image (PNG, JPG, WebP, SVG).', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 1500000) {
      showToast('Please choose an image smaller than 1.5 MB.', 'warning');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      uploadedLogoDataUrl = String(reader.result || '');
      updateLogoPreview(uploadedLogoDataUrl);
    };
    reader.readAsDataURL(file);
  });

  qs('#team-logo').addEventListener('input', (e) => {
    if (!uploadedLogoDataUrl) {
      updateLogoPreview(e.target.value.trim());
    }
  });

  qs('#open-create-team-btn').addEventListener('click', () => openModal(null));
  qs('#close-team-modal').addEventListener('click', () => closeModal());
  qs('#cancel-team-modal').addEventListener('click', () => closeModal({ resetForm: true }));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  qs('#reset-team-form').addEventListener('click', () => {
    const editId = qs('#team-edit-id').value;
    form.reset();
    qs('#team-edit-id').value = editId;
    uploadedLogoDataUrl = '';
    updateLogoPreview('');
  });

  function loadTeamDetails(teamId) {
    selectedTeamId = String(teamId);
    const wrap = qs('#team-detail-container');
    const actionsEl = qs('#team-detail-actions');
    const teams = readStorage(TEAMS_KEY);
    const team = teams.find((t) => String(t.id) === selectedTeamId);

    if (!team) {
      wrap.innerHTML = '';
      actionsEl.innerHTML = '';
      return;
    }

    const allPlayers = readStorage(PLAYERS_KEY);
    const players = allPlayers.filter((p) => String(p.teamId) === selectedTeamId);

    const captainText = team.captain || team.captainName || 'Unassigned';
    const coachText = team.coach || team.coachName || 'Unassigned';

    qs('#team-detail-title').textContent = `${team.name} (${team.shortName})`;
    qs('#team-detail-subtitle').textContent = `${team.city || team.homeGround || 'TBD'}${team.homeGround ? ' • ' + team.homeGround : ''} • Captain: ${captainText}`;

    const canManageThisTeam =
      canCreate && (hasAnyRole(user, ['ROLE_ADMIN']) || String(team.managerUserId) === String(user.id));

    actionsEl.innerHTML = `
      <a href="players.html?teamId=${encodeURIComponent(team.id)}&action=add" class="btn btn-primary btn-sm">+ Add Players (${players.length})</a>
      ${canManageThisTeam ? '<button type="button" class="btn btn-secondary btn-sm" id="edit-this-team-btn">Edit Team</button>' : ''}
      ${canManageThisTeam ? '<button type="button" class="btn btn-danger btn-sm" id="delete-this-team-btn">Delete Team</button>' : ''}
    `;

    if (canManageThisTeam) {
      qs('#edit-this-team-btn').addEventListener('click', () => openModal(team));
      qs('#delete-this-team-btn').addEventListener('click', () => {
        if (!window.confirm(`Delete team "${team.name}"?`)) return;
        const remainingTeams = readStorage(TEAMS_KEY).filter((t) => String(t.id) !== String(team.id));
        writeStorage(TEAMS_KEY, remainingTeams);
        const updatedPlayers = readStorage(PLAYERS_KEY).filter((p) => String(p.teamId) !== String(team.id));
        writeStorage(PLAYERS_KEY, updatedPlayers);
        showToast('Team deleted from sessionStorage.');
        selectedTeamId = null;
        loadTeams();
      });
    }

    const metaBox = `
      <div class="alert alert-info" style="margin-bottom:14px">
        <div>
          ${team.description ? `<div style="margin-bottom:4px">${escapeHtml(team.description)}</div>` : ''}
          <div style="font-size:12.5px">
            <strong>Captain:</strong> ${escapeHtml(captainText)} &bull;
            <strong>Coach:</strong> ${escapeHtml(coachText)} &bull;
            <strong>Home Ground:</strong> ${escapeHtml(team.homeGround || team.city || 'TBD')} &bull;
            <strong>Contact:</strong> ${escapeHtml(team.contactInfo || 'Not provided')} &bull;
            <strong>Created:</strong> ${formatDate(team.createdAt)}
          </div>
        </div>
      </div>
    `;

    const leadershipHtml =
      canManageThisTeam && players.length
        ? `
          <form id="leadership-form" class="form-grid" style="margin-bottom:16px;padding:12px;background:var(--primary-soft);border-radius:var(--radius-sm);border:1px solid var(--soft-green)">
            <div class="form-group">
              <label class="form-label" for="captain-select">Assign Captain from Squad</label>
              <select id="captain-select" class="form-control">
                <option value="">Unassigned</option>
                ${players.map((p) => `<option value="${escapeHtml(p.id)}" ${String(team.captainPlayerId) === String(p.id) ? 'selected' : ''}>${escapeHtml(p.name)} (#${escapeHtml(p.jerseyNumber ?? '-')})</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="vc-select">Assign Vice-Captain</label>
              <select id="vc-select" class="form-control">
                <option value="">Unassigned</option>
                ${players.map((p) => `<option value="${escapeHtml(p.id)}" ${String(team.viceCaptainPlayerId) === String(p.id) ? 'selected' : ''}>${escapeHtml(p.name)} (#${escapeHtml(p.jerseyNumber ?? '-')})</option>`).join('')}
              </select>
            </div>
            <div class="form-group full" style="display:flex;flex-direction:row;justify-content:flex-end">
              <button type="submit" class="btn btn-secondary btn-sm" id="save-leadership-btn">Update Captain &amp; VC</button>
            </div>
          </form>
        `
        : '';

    const squadHtml = !players.length
      ? `<div class="empty-state"><h4>No Registered Players Yet</h4><p>Add players to this team so they appear in the squad list.</p><a href="players.html?teamId=${encodeURIComponent(team.id)}&action=add" class="btn btn-primary btn-sm">+ Add Players</a></div>`
      : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Player</th>
                <th>Role</th>
                <th>Batting / Bowling</th>
                <th>Profile</th>
              </tr>
            </thead>
            <tbody>
              ${players
                .map(
                  (p) => `
                <tr>
                  <td class="mono">${escapeHtml(p.jerseyNumber ?? '-')}</td>
                  <td>
                    <strong>${escapeHtml(p.name)}</strong>
                    ${String(team.captainPlayerId) === String(p.id) ? '<span class="badge badge-green">C</span>' : ''}
                    ${String(team.viceCaptainPlayerId) === String(p.id) ? '<span class="badge badge-blue">VC</span>' : ''}
                  </td>
                  <td>${escapeHtml(p.role || 'Batsman')} ${p.wicketkeeper ? '<span class="badge badge-amber">WK</span>' : ''}</td>
                  <td class="muted">${escapeHtml(p.battingStyle || 'Right Hand')} / ${escapeHtml(p.bowlingStyle || 'None')}</td>
                  <td><a class="btn btn-outline btn-sm" href="players.html?teamId=${encodeURIComponent(team.id)}&playerId=${encodeURIComponent(p.id)}">Open</a></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

    wrap.innerHTML = metaBox + leadershipHtml + squadHtml;

    const leadForm = qs('#leadership-form');
    if (leadForm) {
      leadForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const capId = qs('#captain-select').value || null;
        const vcId = qs('#vc-select').value || null;
        const capPlayer = players.find((p) => String(p.id) === String(capId));
        const nextTeams = readStorage(TEAMS_KEY).map((t) =>
          String(t.id) === String(team.id)
            ? {
                ...t,
                captainPlayerId: capId,
                viceCaptainPlayerId: vcId,
                captain: capPlayer ? capPlayer.name : t.captain,
                updatedAt: new Date().toISOString(),
              }
            : t
        );
        writeStorage(TEAMS_KEY, nextTeams);
        showToast('Captain & vice-captain updated.');
        loadTeams();
      });
    }
  }

  function loadTeams() {
    if (canCreate) renderErrorBanner(errorEl, null);
    const listEl = qs('#teams-list-container');
    qs('#teams-panel-title').textContent = mineOnly ? 'My Teams' : 'All Registered Teams';

    const search = qs('#team-search-input').value.trim().toLowerCase();
    const citySel = qs('#team-city-filter');
    const sortSel = qs('#team-sort-select');
    const allTeams = readStorage(TEAMS_KEY);
    const allPlayers = readStorage(PLAYERS_KEY);

    if (citySel) {
      const cities = Array.from(new Set(allTeams.map((t) => t.city).filter(Boolean))).sort();
      const curCity = citySel.value;
      citySel.innerHTML =
        '<option value="">All Cities</option>' +
        cities.map((c) => `<option value="${escapeHtml(c)}" ${c === curCity ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');
    }

    loadedTeams = allTeams.filter((t) => {
      if (mineOnly && String(t.managerUserId) !== String(user.id)) return false;
      if (citySel && citySel.value && t.city !== citySel.value) return false;
      if (!search) return true;
      const hay = `${t.name} ${t.shortName} ${t.city || ''} ${t.homeGround || ''} ${t.captain || ''} ${t.coach || ''}`.toLowerCase();
      return hay.includes(search);
    });

    if (sortSel && sortSel.value === 'az') {
      loadedTeams.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortSel && sortSel.value === 'za') {
      loadedTeams.sort((a, b) => b.name.localeCompare(a.name));
    }

    if (!loadedTeams.length) {
      const msg = mineOnly
        ? "You haven't created any teams yet. Create your first cricket team!"
        : 'No teams match your search.';
      listEl.innerHTML = `
        <div class="empty-state">
          <h4>No Teams Found</h4>
          <p>${escapeHtml(msg)}</p>
          ${canCreate ? '<button type="button" id="empty-create-team-btn" class="btn btn-primary">+ Create New Team</button>' : ''}
        </div>
      `;
      const emptyBtn = qs('#empty-create-team-btn');
      if (emptyBtn) emptyBtn.addEventListener('click', () => openModal(null));
      qs('#team-detail-container').innerHTML = '';
      qs('#team-detail-actions').innerHTML = '';
      return;
    }

    listEl.innerHTML = loadedTeams
      .map((t) => {
        const canManage = canCreate && (hasAnyRole(user, ['ROLE_ADMIN']) || String(t.managerUserId) === String(user.id));
        const logo = t.logo || t.logoUrl || '';
        const logoHtml = logo
          ? `<img src="${escapeHtml(logo)}" alt="${escapeHtml(t.shortName)}" style="width:44px;height:44px;border-radius:10px;object-fit:cover;border:1px solid var(--border)">`
          : `<div class="team-avatar">${escapeHtml(t.shortName)}</div>`;
        const playerCount = allPlayers.filter((p) => String(p.teamId) === String(t.id)).length;
        return `
          <div class="entity-card" style="${String(selectedTeamId) === String(t.id) ? 'border-color:var(--primary);background:var(--primary-soft)' : ''}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
              <div style="display:flex;align-items:center;gap:12px">
                ${logoHtml}
                <div>
                  <div style="font-weight:800;font-size:15.5px">${escapeHtml(t.name)} <span class="badge badge-slate">${escapeHtml(t.shortName)}</span></div>
                  <div class="muted" style="font-size:12.5px">
                    Captain: ${escapeHtml(t.captain || t.captainName || 'TBD')} &bull; Coach: ${escapeHtml(t.coach || t.coachName || 'TBD')} &bull; Ground: ${escapeHtml(t.homeGround || t.city || 'TBD')}
                  </div>
                  <div class="muted" style="font-size:11.5px">${playerCount} Players &bull; Created ${formatDate(t.createdAt)}</div>
                </div>
              </div>
            </div>
            <div class="toolbar-group">
              <button type="button" class="btn btn-secondary btn-sm" data-view-team="${escapeHtml(t.id)}">View Team</button>
              <a href="players.html?teamId=${encodeURIComponent(t.id)}&action=add" class="btn btn-primary btn-sm">Add Players</a>
              ${canManage ? `<button type="button" class="btn btn-outline btn-sm" data-edit-team="${escapeHtml(t.id)}">Edit Team</button>` : ''}
              ${canManage ? `<button type="button" class="btn btn-danger btn-sm" data-delete-team="${escapeHtml(t.id)}">Delete Team</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    const byId = new Map(loadedTeams.map((t) => [String(t.id), t]));
    listEl.querySelectorAll('[data-view-team]').forEach((btn) =>
      btn.addEventListener('click', () => loadTeamDetails(btn.dataset.viewTeam))
    );
    listEl.querySelectorAll('[data-edit-team]').forEach((btn) =>
      btn.addEventListener('click', () => openModal(byId.get(btn.dataset.editTeam)))
    );
    listEl.querySelectorAll('[data-delete-team]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const team = byId.get(btn.dataset.deleteTeam);
        if (!team || !window.confirm(`Delete team "${team.name}"?`)) return;
        const remainingTeams = readStorage(TEAMS_KEY).filter((t) => String(t.id) !== String(team.id));
        writeStorage(TEAMS_KEY, remainingTeams);
        const remainingPlayers = readStorage(PLAYERS_KEY).filter((p) => String(p.teamId) !== String(team.id));
        writeStorage(PLAYERS_KEY, remainingPlayers);
        showToast('Team deleted.');
        if (String(selectedTeamId) === String(team.id)) selectedTeamId = null;
        loadTeams();
      })
    );

    const targetId = selectedTeamId && byId.has(String(selectedTeamId)) ? selectedTeamId : loadedTeams[0].id;
    loadTeamDetails(targetId);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!canCreate) {
      showToast('VIEWER accounts cannot create or edit teams.', 'error');
      return;
    }

    const editId = qs('#team-edit-id').value;
    const name = qs('#team-name').value.trim();
    const shortName = qs('#team-short').value.trim().toUpperCase();
    const city = qs('#team-city').value.trim();

    if (!name || !shortName || !city) {
      showToast('Team Name, Short Name, and Team Location are required.', 'error');
      return;
    }

    const teams = readStorage(TEAMS_KEY);
    const duplicate = teams.find(
      (t) => t.name.trim().toLowerCase() === name.toLowerCase() && String(t.id) !== String(editId)
    );
    if (duplicate) {
      showToast(`Team "${name}" already exists.`, 'error');
      return;
    }

    const btn = qs('#save-team-btn');
    isSubmitting = true;
    setButtonLoading(btn, true, editId ? 'Saving...' : 'Saving Team...');

    try {
      const now = new Date().toISOString();
      const logoVal = uploadedLogoDataUrl || qs('#team-logo').value.trim();
      const record = {
        id: editId || generateTeamId(teams),
        name,
        shortName,
        logo: logoVal,
        captain: qs('#team-captain').value.trim(),
        coach: qs('#team-coach').value.trim(),
        homeGround: qs('#team-ground').value.trim() || city,
        city,
        description: qs('#team-description').value.trim(),
        contactInfo: qs('#team-contact').value.trim(),
        managerUserId: editId
          ? teams.find((t) => String(t.id) === String(editId))?.managerUserId || String(user.id)
          : String(user.id),
        createdAt: editId
          ? teams.find((t) => String(t.id) === String(editId))?.createdAt || now
          : now,
        updatedAt: now,
      };

      const nextTeams = editId
        ? teams.map((t) => (String(t.id) === String(editId) ? { ...t, ...record } : t))
        : [record, ...teams];

      writeStorage(TEAMS_KEY, nextTeams);
      selectedTeamId = record.id;
      mineOnly = true;
      qs('#tab-my-teams').classList.add('active');
      qs('#tab-all-teams').classList.remove('active');
      closeModal({ resetForm: true });
      showToast(editId ? 'Team updated in sessionStorage.' : 'Team created successfully!');
      if (window.location.search.includes('action=create')) {
        window.history.replaceState({}, '', `teams.html?teamId=${encodeURIComponent(selectedTeamId)}`);
      }
      loadTeams();
    } finally {
      isSubmitting = false;
      setButtonLoading(btn, false);
    }
  });

  qs('#tab-my-teams').addEventListener('click', () => {
    mineOnly = true;
    qs('#tab-my-teams').classList.add('active');
    qs('#tab-all-teams').classList.remove('active');
    loadTeams();
  });

  qs('#tab-all-teams').addEventListener('click', () => {
    mineOnly = false;
    qs('#tab-all-teams').classList.add('active');
    qs('#tab-my-teams').classList.remove('active');
    loadTeams();
  });

  qs('#team-search-btn').addEventListener('click', loadTeams);
  qs('#team-search-input').addEventListener('input', loadTeams);
  qs('#team-city-filter')?.addEventListener('change', loadTeams);
  qs('#team-sort-select')?.addEventListener('change', loadTeams);
  qs('#refresh-teams-btn').addEventListener('click', () => {
    loadTeams();
    showToast('Team list refreshed.', 'info');
  });

  loadTeams();
  if (actionParam === 'create' && canCreate) {
    openModal(null);
  }
})();
