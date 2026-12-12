(async function initPlayersPage() {
  const {
    qs,
    escapeHtml,
    getParam,
    renderAppShell,
    renderErrorBanner,
    renderEmpty,
    setButtonLoading,
    showToast,
    hasAnyRole,
  } = window.CricMateUtils;
  const api = window.CricMateAPI;

  const TEAMS_KEY = 'cricmate_teams';
  const PLAYERS_KEY = 'cricmate_players';

  const ROLE_LABELS = {
    BATSMAN: 'Batsman',
    BOWLER: 'Bowler',
    ALL_ROUNDER: 'All-Rounder',
    WICKETKEEPER: 'Wicketkeeper',
    Batsman: 'Batsman',
    Bowler: 'Bowler',
    'All-Rounder': 'All-Rounder',
    Wicketkeeper: 'Wicketkeeper',
    'Opening Batter': 'Opening Batter',
    'Middle Order Batter': 'Middle Order Batter',
    'Wicket Keeper': 'Wicket Keeper',
    'All Rounder': 'All Rounder',
    'Fast Bowler': 'Fast Bowler',
    'Medium Pace Bowler': 'Medium Pace Bowler',
    'Spin Bowler': 'Spin Bowler',
  };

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

  function generatePlayerId(players) {
    let maxNum = 0;
    players.forEach((p) => {
      const m = /^player_(\d+)$/.exec(String(p.id || ''));
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    });
    return `player_${String(maxNum + 1).padStart(3, '0')}`;
  }

  function normalizeRoleCode(role) {
    const r = String(role || '').trim();
    if (['Batsman', 'BATSMAN', 'Opening Batter', 'Middle Order Batter'].includes(r)) return 'BATSMAN';
    if (['Bowler', 'BOWLER', 'Fast Bowler', 'Medium Pace Bowler', 'Spin Bowler'].includes(r)) return 'BOWLER';
    if (['All-Rounder', 'ALL_ROUNDER', 'All Rounder'].includes(r)) return 'ALL_ROUNDER';
    if (['Wicketkeeper', 'WICKETKEEPER', 'Wicket Keeper'].includes(r)) return 'WICKETKEEPER';
    return 'BATSMAN';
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

  renderAppShell({
    activeKey: 'players',
    pageTitle: 'Player Management',
    user,
    onLogout: async () => {
      await api.auth.logout().catch(() => {});
      api.setSocketToken('');
      window.location.replace('login.html');
    },
  });
  api.updateHealthBadge();

  const canManageAny = hasAnyRole(user, ['ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_TEAM_MANAGER', 'ROLE_PLAYER']);
  if (!canManageAny) {
    renderErrorBanner(
      errorEl,
      'Your account role is VIEWER (read-only). Sign in with an Admin or Player account to add, edit, or delete players.'
    );
  }

  let currentTeam = null;
  let allTeams = [];
  let currentPlayers = [];
  let selectedPlayerId = getParam('playerId') ? String(getParam('playerId')) : null;
  let uploadedPhotoDataUrl = '';

  const teamSelect = qs('#players-team-select');
  const modal = qs('#player-modal');
  const existingModal = qs('#existing-player-modal');

  function openPlayerModal(player = null) {
    if (!allTeams.length) {
      showToast('Create a team first before adding players.', 'warning');
      return;
    }
    uploadedPhotoDataUrl = '';
    const modalTeamSel = qs('#player-team-select');
    if (modalTeamSel) {
      modalTeamSel.innerHTML = allTeams
        .map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${escapeHtml(t.shortName)})</option>`)
        .join('');
      modalTeamSel.value = String(player?.teamId || currentTeam?.id || allTeams[0]?.id || '');
      modalTeamSel.disabled = false;
    }
    qs('#player-edit-id').value = player ? player.id : '';
    qs('#player-modal-title').textContent = player ? `Edit ${player.name}` : `Add Player to ${currentTeam?.name || 'Team'}`;
    qs('#player-name').value = player?.name || '';
    qs('#player-jersey').value = player?.jerseyNumber ?? '';
    qs('#player-age').value = player?.age ?? '';
    qs('#player-country').value = player?.country || '';
    qs('#player-role').value = normalizeRoleCode(player?.role);
    qs('#player-bat').value = player?.battingStyleCode || 'RIGHT_HANDED';
    qs('#player-bowl').value = player?.bowlingStyleCode || 'NONE';
    qs('#player-wk').checked = Boolean(player?.wicketkeeper) || normalizeRoleCode(player?.role) === 'WICKETKEEPER';
    const photo = player?.photo || '';
    qs('#player-photo').value = photo && !photo.startsWith('data:') ? photo : '';
    qs('#player-photo-file').value = '';
    if (photo.startsWith('data:')) uploadedPhotoDataUrl = photo;
    modal.classList.add('open');
  }

  function closeModal() {
    modal.classList.remove('open');
  }

  qs('#player-photo-file').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 1500000) {
      showToast('Please choose a photo smaller than 1.5 MB.', 'warning');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      uploadedPhotoDataUrl = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });

  qs('#open-add-player-btn').addEventListener('click', () => openPlayerModal(null));
  qs('#close-player-modal').addEventListener('click', closeModal);
  qs('#cancel-player-modal').addEventListener('click', closeModal);
  qs('#close-existing-modal').addEventListener('click', () => existingModal.classList.remove('open'));
  qs('#cancel-existing-modal').addEventListener('click', () => existingModal.classList.remove('open'));

  qs('#open-existing-player-btn').addEventListener('click', () => {
    if (!currentTeam) return;
    existingModal.classList.add('open');
    const sel = qs('#existing-player-select');
    const others = readStorage(PLAYERS_KEY).filter((p) => String(p.teamId) !== String(currentTeam.id));
    if (!others.length) {
      sel.innerHTML = '<option value="">No external players available</option>';
    } else {
      const teamNameMap = new Map(allTeams.map((t) => [String(t.id), t.name]));
      sel.innerHTML = others
        .map(
          (p) =>
            `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(ROLE_LABELS[p.role] || p.role)}${teamNameMap.get(String(p.teamId)) ? ' • ' + escapeHtml(teamNameMap.get(String(p.teamId))) : ''})</option>`
        )
        .join('');
    }
  });

  qs('#existing-player-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const existingId = qs('#existing-player-select').value;
    if (!existingId || !currentTeam) return;
    const jerseyVal = qs('#existing-player-jersey').value;
    const allPlayers = readStorage(PLAYERS_KEY);
    const target = allPlayers.find((p) => String(p.id) === String(existingId));
    if (!target) return;
    const nextJersey = jerseyVal ? Number(jerseyVal) : Number(target.jerseyNumber);
    const dupJersey = allPlayers.find(
      (p) => String(p.teamId) === String(currentTeam.id) && Number(p.jerseyNumber) === nextJersey && String(p.id) !== String(existingId)
    );
    if (dupJersey) {
      showToast(`Jersey #${nextJersey} is already taken in ${currentTeam.name}.`, 'error');
      return;
    }
    const updated = allPlayers.map((p) =>
      String(p.id) === String(existingId) ? { ...p, teamId: currentTeam.id, jerseyNumber: nextJersey } : p
    );
    writeStorage(PLAYERS_KEY, updated);
    selectedPlayerId = existingId;
    existingModal.classList.remove('open');
    showToast('Player transferred to team squad.');
    loadSquad(currentTeam.id);
  });

  function loadPlayerStats(playerId) {
    selectedPlayerId = String(playerId);
    const wrap = qs('#player-stats-wrap');
    const actionsEl = qs('#player-actions-wrap');
    const p = readStorage(PLAYERS_KEY).find((item) => String(item.id) === selectedPlayerId);

    if (!p) {
      wrap.innerHTML = '';
      actionsEl.innerHTML = '';
      return;
    }

    const canManage =
      currentTeam &&
      canManageAny &&
      (hasAnyRole(user, ['ROLE_ADMIN']) || String(currentTeam.managerUserId) === String(user.id));

    qs('#player-stats-title').textContent = `${p.name} (#${p.jerseyNumber ?? '-'})`;
    qs('#player-stats-subtitle').textContent = `${ROLE_LABELS[p.role] || p.role}${p.country ? ' • ' + p.country : ''}${p.age ? ' • Age ' + p.age : ''} • ${p.battingStyle || 'Right Hand'} • ${p.bowlingStyle || 'None'}`;

    if (canManage) {
      actionsEl.innerHTML = `
        <button type="button" class="btn btn-secondary btn-sm" id="edit-player-btn">Edit Player</button>
        <button type="button" class="btn btn-danger btn-sm" id="remove-player-btn">Delete Player</button>
      `;
      qs('#edit-player-btn').addEventListener('click', () => openPlayerModal(p));
      qs('#remove-player-btn').addEventListener('click', () => {
        if (!window.confirm(`Delete ${p.name} from ${currentTeam.name}?`)) return;
        const remaining = readStorage(PLAYERS_KEY).filter((item) => String(item.id) !== String(p.id));
        writeStorage(PLAYERS_KEY, remaining);
        showToast('Player deleted from sessionStorage.');
        selectedPlayerId = null;
        loadSquad(currentTeam.id);
      });
    } else {
      actionsEl.innerHTML = '';
    }

    wrap.innerHTML = `
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px">
        ${
          p.photo
            ? `<img src="${escapeHtml(p.photo)}" alt="${escapeHtml(p.name)}" style="width:64px;height:64px;border-radius:12px;object-fit:cover;border:1px solid var(--border)">`
            : `<div class="team-avatar" style="width:64px;height:64px;font-size:20px">#${escapeHtml(p.jerseyNumber ?? '-')}</div>`
        }
        <div>
          <div style="font-weight:800;font-size:17px">${escapeHtml(p.name)}</div>
          <div class="muted" style="font-size:13px">${escapeHtml(currentTeam?.name || '')} &bull; ${escapeHtml(ROLE_LABELS[p.role] || p.role)}</div>
          <div class="muted" style="font-size:12.5px">Country: ${escapeHtml(p.country || 'Not specified')} &bull; Age: ${escapeHtml(p.age ?? '-')}</div>
        </div>
      </div>
      <div class="kpi-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <div class="kpi-card">
          <div class="kpi-label">Jersey</div>
          <div class="kpi-value">#${escapeHtml(p.jerseyNumber ?? '-')}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Batting</div>
          <div class="kpi-value" style="font-size:16px">${escapeHtml(p.battingStyle || 'Right Hand')}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Bowling</div>
          <div class="kpi-value" style="font-size:16px">${escapeHtml(p.bowlingStyle || 'None')}</div>
        </div>
      </div>
    `;
  }

  function renderSquadTable() {
    const listWrap = qs('#players-list-wrap');
    const q = qs('#player-search-input').value.trim().toLowerCase();
    const roleFilter = qs('#player-role-filter').value;

    const filtered = currentPlayers.filter((p) => {
      const matchText = !q || `${p.name} ${p.jerseyNumber} ${p.role} ${p.country || ''}`.toLowerCase().includes(q);
      const matchRole = !roleFilter || normalizeRoleCode(p.role) === roleFilter;
      return matchText && matchRole;
    });

    if (!filtered.length) {
      renderEmpty(listWrap, 'No Players Found', 'Add players to this team or clear the active search/role filter.');
      return;
    }

    const canManage =
      currentTeam &&
      canManageAny &&
      (hasAnyRole(user, ['ROLE_ADMIN']) || String(currentTeam.managerUserId) === String(user.id));

    listWrap.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Player</th>
              <th>Age</th>
              <th>Role</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map(
                (p) => `
              <tr>
                <td class="mono">${escapeHtml(p.jerseyNumber ?? '-')}</td>
                <td><strong>${escapeHtml(p.name)}</strong></td>
                <td class="mono">${escapeHtml(p.age ?? '-')}</td>
                <td>${escapeHtml(ROLE_LABELS[p.role] || p.role)} ${p.wicketkeeper ? '<span class="badge badge-amber">WK</span>' : ''}</td>
                <td>
                  <div style="display:flex;gap:6px">
                    <button type="button" class="btn btn-secondary btn-sm" data-select-player="${escapeHtml(p.id)}">View</button>
                    ${canManage ? `<button type="button" class="btn btn-outline btn-sm" data-edit-row="${escapeHtml(p.id)}">Edit</button>` : ''}
                    ${canManage ? `<button type="button" class="btn btn-danger btn-sm" data-remove-row="${escapeHtml(p.id)}">Delete</button>` : ''}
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

    const pMap = new Map(currentPlayers.map((p) => [String(p.id), p]));
    listWrap.querySelectorAll('[data-select-player]').forEach((btn) =>
      btn.addEventListener('click', () => loadPlayerStats(btn.dataset.selectPlayer))
    );
    listWrap.querySelectorAll('[data-edit-row]').forEach((btn) =>
      btn.addEventListener('click', () => openPlayerModal(pMap.get(btn.dataset.editRow)))
    );
    listWrap.querySelectorAll('[data-remove-row]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const pl = pMap.get(btn.dataset.removeRow);
        if (!pl || !window.confirm(`Delete ${pl.name} from ${currentTeam.name}?`)) return;
        const remaining = readStorage(PLAYERS_KEY).filter((item) => String(item.id) !== String(pl.id));
        writeStorage(PLAYERS_KEY, remaining);
        showToast('Player deleted.');
        if (String(selectedPlayerId) === String(pl.id)) selectedPlayerId = null;
        loadSquad(currentTeam.id);
      })
    );
  }

  function loadSquad(teamId) {
    currentTeam = allTeams.find((t) => String(t.id) === String(teamId)) || null;
    if (!currentTeam) return;
    currentPlayers = readStorage(PLAYERS_KEY).filter((p) => String(p.teamId) === String(currentTeam.id));

    const canManage =
      canManageAny &&
      (hasAnyRole(user, ['ROLE_ADMIN']) || String(currentTeam.managerUserId) === String(user.id));
    qs('#open-add-player-btn').classList.toggle('hidden', !canManage);
    qs('#open-existing-player-btn').classList.toggle('hidden', !canManage);

    renderSquadTable();
    if (currentPlayers.length) {
      const targetPlayer =
        selectedPlayerId && currentPlayers.some((p) => String(p.id) === String(selectedPlayerId))
          ? selectedPlayerId
          : currentPlayers[0].id;
      loadPlayerStats(targetPlayer);
    } else {
      qs('#player-stats-wrap').innerHTML = '';
      qs('#player-actions-wrap').innerHTML = '';
      qs('#player-stats-title').textContent = 'Player Career Profile';
      qs('#player-stats-subtitle').textContent = 'Add a player to inspect their profile';
    }
  }

  function boot() {
    allTeams = readStorage(TEAMS_KEY);
    if (!allTeams.length) {
      teamSelect.innerHTML = '<option value="">No teams available</option>';
      renderEmpty(
        qs('#players-list-wrap'),
        'No Teams Available',
        'Create a team first before registering players.',
        canManageAny ? '<a href="teams.html?action=create" class="btn btn-primary btn-sm">+ Create New Team</a>' : ''
      );
      qs('#open-add-player-btn').classList.add('hidden');
      qs('#open-existing-player-btn').classList.add('hidden');
      return;
    }

    const paramTeamId = getParam('teamId') ? String(getParam('teamId')) : '';
    const initialTeamId = allTeams.some((t) => String(t.id) === paramTeamId) ? paramTeamId : String(allTeams[0].id);
    teamSelect.innerHTML = allTeams
      .map(
        (t) =>
          `<option value="${escapeHtml(t.id)}" ${String(t.id) === initialTeamId ? 'selected' : ''}>${escapeHtml(t.name)} (${escapeHtml(t.shortName)})</option>`
      )
      .join('');

    teamSelect.addEventListener('change', () => {
      selectedPlayerId = null;
      loadSquad(teamSelect.value);
    });

    loadSquad(teamSelect.value);
    if (getParam('action') === 'add' && !qs('#open-add-player-btn').classList.contains('hidden')) {
      openPlayerModal(null);
    }
  }

  qs('#player-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = qs('#player-edit-id').value;
    const selectedTeamId = qs('#player-team-select')?.value || currentTeam?.id || '';
    const name = qs('#player-name').value.trim();
    const jerseyNumber = Number(qs('#player-jersey').value);

    if (!selectedTeamId || !allTeams.some((t) => String(t.id) === String(selectedTeamId))) {
      showToast('Please select a valid team.', 'error');
      return;
    }
    if (!name || Number.isNaN(jerseyNumber)) {
      showToast('Player Name and Jersey Number are required.', 'error');
      return;
    }

    const allPlayers = readStorage(PLAYERS_KEY);
    const dupJersey = allPlayers.find(
      (p) =>
        String(p.teamId) === String(selectedTeamId) &&
        Number(p.jerseyNumber) === jerseyNumber &&
        String(p.id) !== String(editId)
    );
    if (dupJersey) {
      showToast(`Jersey #${jerseyNumber} is already assigned in this team.`, 'error');
      return;
    }

    const roleCode = qs('#player-role').value;
    const batSel = qs('#player-bat');
    const bowlSel = qs('#player-bowl');
    const btn = qs('#save-player-btn');
    setButtonLoading(btn, true, 'Saving...');

    try {
      const now = new Date().toISOString();
      const record = {
        id: editId || generatePlayerId(allPlayers),
        teamId: String(selectedTeamId),
        name,
        photo: uploadedPhotoDataUrl || qs('#player-photo').value.trim(),
        jerseyNumber,
        age: qs('#player-age').value ? Number(qs('#player-age').value) : null,
        country: qs('#player-country').value.trim(),
        role: ROLE_LABELS[roleCode] || 'Batsman',
        battingStyleCode: batSel.value,
        battingStyle: batSel.options[batSel.selectedIndex]?.text || 'Right Handed',
        bowlingStyleCode: bowlSel.value,
        bowlingStyle: bowlSel.options[bowlSel.selectedIndex]?.text || 'None',
        wicketkeeper: qs('#player-wk').checked || roleCode === 'WICKETKEEPER',
        createdAt: editId
          ? allPlayers.find((p) => String(p.id) === String(editId))?.createdAt || now
          : now,
        updatedAt: now,
      };

      const nextPlayers = editId
        ? allPlayers.map((p) => (String(p.id) === String(editId) ? { ...p, ...record } : p))
        : [record, ...allPlayers];

      writeStorage(PLAYERS_KEY, nextPlayers);
      selectedPlayerId = record.id;
      closeModal();
      showToast(editId ? 'Player updated in sessionStorage.' : 'Player added to sessionStorage!');
      if (String(selectedTeamId) !== String(teamSelect.value)) {
        teamSelect.value = String(selectedTeamId);
      }
      loadSquad(teamSelect.value);
    } finally {
      setButtonLoading(btn, false);
    }
  });

  qs('#player-search-input').addEventListener('input', renderSquadTable);
  qs('#player-role-filter').addEventListener('change', renderSquadTable);

  boot();
})();
