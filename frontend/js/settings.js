(async () => {
  const {
    qs,
    escapeHtml,
    showToast,
    setButtonLoading,
    renderErrorBanner,
    renderAppShell,
    getPortalRole,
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

  async function performLogout() {
    await api.auth.logout().catch(() => {});
    api.setSocketToken('');
    try {
      window.sessionStorage.removeItem('cricmate_current_user');
      window.sessionStorage.removeItem('cricmate_portal_role');
    } catch (_) {
      // Ignore storage errors
    }
    window.location.replace('login.html');
  }

  renderAppShell({
    activeKey: 'settings',
    pageTitle: isAdmin ? 'Admin Profile' : 'My Profile',
    user,
    onLogout: performLogout,
  });
  api.updateHealthBadge();

  let uploadedAvatarDataUrl = '';

  function getInitials(name) {
    const parts = String(name || 'CM').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'CM';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function readSessionList(key) {
    try {
      const raw = window.sessionStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function resolvePlayerTeamInfo(u) {
    const teams = readSessionList('cricmate_teams');
    const players = readSessionList('cricmate_players');
    const ownedTeam = teams.find((t) => String(t.managerUserId) === String(u.id));
    const matchedPlayer = players.find(
      (p) => String(p.name || '').trim().toLowerCase() === String(u.fullName || '').trim().toLowerCase()
    );
    const playerTeam = ownedTeam || (matchedPlayer ? teams.find((t) => String(t.id) === String(matchedPlayer.teamId)) : null);
    return { team: playerTeam, player: matchedPlayer };
  }

  function renderAvatar(u) {
    const circle = qs('#prof-avatar-circle');
    if (!circle) return;
    const img = String(u.profileImageUrl || u.avatarUrl || u.avatar || '').trim();
    const initials = getInitials(u.fullName);
    if (img) {
      circle.innerHTML = `<img src="${escapeHtml(img)}" alt="${escapeHtml(u.fullName || 'Profile')}">`;
      const imgEl = circle.querySelector('img');
      if (imgEl) {
        imgEl.addEventListener('error', () => {
          circle.textContent = initials;
        });
      }
    } else {
      circle.textContent = initials;
    }
  }

  function populateProfile(u) {
    qs('#prof-name-display').textContent = u.fullName || (isAdmin ? 'Administrator' : 'Player');
    qs('#prof-email-display').textContent = u.email || 'No email available';
    qs('#prof-role-badge').textContent = isAdmin ? 'Administrator' : 'Player';
    renderAvatar(u);

    qs('#prof-name').value = u.fullName || '';
    qs('#prof-phone').value = u.phone || '';
    const img = String(u.profileImageUrl || u.avatarUrl || '').trim();
    if (img && !img.startsWith('data:')) {
      qs('#prof-avatar').value = img;
    } else {
      qs('#prof-avatar').value = '';
    }

    const metaItems = [
      { label: 'Role', value: isAdmin ? 'Administrator' : 'Player' },
      { label: 'Phone', value: u.phone ? u.phone : 'Not provided' },
      { label: 'Account ID', value: u.id || 'Active' },
    ];

    if (!isAdmin) {
      const { team, player } = resolvePlayerTeamInfo(u);
      if (team) {
        const players = readSessionList('cricmate_players');
        const squadCount = players.filter((p) => String(p.teamId) === String(team.id)).length;
        metaItems.push({
          label: 'Team',
          value: `${team.name}${team.shortName ? ` (${team.shortName})` : ''} • ${squadCount} Players`,
        });
      } else {
        metaItems.push({ label: 'Team', value: 'No team assigned' });
      }
      if (player?.role) {
        metaItems.push({ label: 'Playing Role', value: player.role });
      }
    }

    qs('#prof-meta-grid').innerHTML = metaItems
      .map(
        (item) => `
      <div class="profile-meta-item">
        <div class="profile-meta-label">${escapeHtml(item.label)}</div>
        <div class="profile-meta-value">${escapeHtml(item.value)}</div>
      </div>`
      )
      .join('');
  }

  populateProfile(user);

  // Edit Profile toggle & submission
  const editPanel = qs('#profile-edit-panel');
  const toggleEditBtn = qs('#toggle-edit-profile-btn');
  const cancelEditBtn = qs('#cancel-edit-profile-btn');

  toggleEditBtn.addEventListener('click', () => {
    const isHidden = editPanel.classList.toggle('hidden');
    toggleEditBtn.textContent = isHidden ? 'Edit Profile' : 'Close Editor';
  });

  cancelEditBtn.addEventListener('click', () => {
    editPanel.classList.add('hidden');
    toggleEditBtn.textContent = 'Edit Profile';
    populateProfile(user);
  });

  qs('#prof-avatar-file').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1500000) {
      showToast('Please choose an image smaller than 1.5 MB.', 'warning');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      uploadedAvatarDataUrl = String(reader.result || '');
      renderAvatar({ ...user, profileImageUrl: uploadedAvatarDataUrl });
    };
    reader.readAsDataURL(file);
  });

  qs('#profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = qs('#save-profile-btn');
    setButtonLoading(btn, true, 'Saving...');
    try {
      const nextImg = uploadedAvatarDataUrl || qs('#prof-avatar').value.trim();
      const res = await api.auth.updateMe({
        fullName: qs('#prof-name').value.trim(),
        phone: qs('#prof-phone').value.trim(),
        profileImageUrl: nextImg,
      });
      if (res.data) {
        user = res.data;
        populateProfile(user);
        renderAppShell({
          activeKey: 'settings',
          pageTitle: isAdmin ? 'Admin Profile' : 'My Profile',
          user,
          onLogout: performLogout,
        });
        api.updateHealthBadge();
      }
      editPanel.classList.add('hidden');
      toggleEditBtn.textContent = 'Edit Profile';
      showToast('Profile updated successfully.');
    } catch (err) {
      showToast(err.userMessage || 'Failed to update profile.', 'error');
    } finally {
      setButtonLoading(btn, false);
    }
  });

  // 2. PWA Install Section
  const installBtn = qs('#pwa-install-btn');
  const pwaStatusWrap = qs('#pwa-status-wrap');

  function isIosDevice() {
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');
  }

  function isStandaloneMode() {
    return Boolean(
      window.__cricmateAppInstalled ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true
    );
  }

  function renderPwaState() {
    if (!installBtn || !pwaStatusWrap) return;

    if (isStandaloneMode()) {
      installBtn.classList.add('hidden');
      pwaStatusWrap.innerHTML = '<div style="margin-top:10px"><span class="badge badge-green">Installed on this device</span></div>';
      return;
    }

    if (window.__cricmateDeferredInstallPrompt) {
      installBtn.classList.remove('hidden');
      installBtn.disabled = false;
      pwaStatusWrap.innerHTML = '';
      return;
    }

    installBtn.classList.add('hidden');
    if (isIosDevice()) {
      pwaStatusWrap.innerHTML =
        '<div class="pwa-instructions"><strong>Install on iPhone / iPad:</strong> In Safari, tap <strong>Share</strong> &rarr; <strong>Add to Home Screen</strong> &rarr; <strong>Add</strong>.</div>';
    } else {
      pwaStatusWrap.innerHTML =
        '<div class="pwa-instructions">Install prompt is not currently available in this browser. Open CricMate in <strong>Chrome</strong> or <strong>Edge</strong> over HTTPS, or select <strong>Install CricMate</strong> / <strong>Add to Home Screen</strong> from your browser menu.</div>';
    }
  }

  renderPwaState();
  window.addEventListener('cricmate:pwa-state-change', renderPwaState);

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      const promptEvent = window.__cricmateDeferredInstallPrompt;
      if (!promptEvent) {
        renderPwaState();
        return;
      }
      installBtn.disabled = true;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        window.__cricmateDeferredInstallPrompt = null;
        if (choice && choice.outcome === 'accepted') {
          showToast('Installing CricMate...');
        }
      } catch (_) {
        showToast('Could not open install prompt.', 'warning');
      } finally {
        renderPwaState();
      }
    });
  }

  // 3. Logout with Confirmation Modal
  const logoutBtn = qs('#settings-logout-btn');
  const logoutModal = qs('#logout-confirm-modal');
  const cancelLogoutBtn = qs('#cancel-logout-btn');
  const confirmLogoutBtn = qs('#confirm-logout-btn');

  function openLogoutModal() {
    if (logoutModal) logoutModal.classList.remove('hidden');
  }

  function closeLogoutModal() {
    if (logoutModal) logoutModal.classList.add('hidden');
  }

  if (logoutBtn) logoutBtn.addEventListener('click', openLogoutModal);
  if (cancelLogoutBtn) cancelLogoutBtn.addEventListener('click', closeLogoutModal);
  if (logoutModal) {
    logoutModal.addEventListener('click', (e) => {
      if (e.target === logoutModal) closeLogoutModal();
    });
  }
  if (confirmLogoutBtn) {
    confirmLogoutBtn.addEventListener('click', async () => {
      setButtonLoading(confirmLogoutBtn, true, 'Logging out...');
      await performLogout();
    });
  }
})();
