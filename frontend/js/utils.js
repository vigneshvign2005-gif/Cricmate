/**
 * Shared UI, formatting, validation, role, and app-shell helpers.
 */
(function initUtils(global) {
  function qs(selector, root = document) {
    return root.querySelector(selector);
  }

  function qsa(selector, root = document) {
    return Array.from(root.querySelectorAll(selector));
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getParam(name) {
    return new URLSearchParams(global.location.search).get(name);
  }

  function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 4200);
  }

  function renderErrorBanner(targetEl, error, retryFn) {
    if (!targetEl) return;
    if (!error) {
      targetEl.innerHTML = '';
      targetEl.classList.add('hidden');
      return;
    }
    const message = typeof error === 'string' ? error : error.userMessage || error.message || 'Request failed';
    targetEl.classList.remove('hidden');
    targetEl.innerHTML = `
      <div class="alert alert-error">
        <div>
          <strong>Action Needed:</strong> ${escapeHtml(message)}
        </div>
        ${retryFn ? '<button type="button" class="btn btn-sm btn-outline" data-retry-btn>Retry</button>' : ''}
      </div>
    `;
    if (retryFn) {
      const btn = targetEl.querySelector('[data-retry-btn]');
      if (btn) btn.addEventListener('click', retryFn);
    }
  }

  function renderLoading(targetEl, label = 'Loading from database...') {
    if (!targetEl) return;
    targetEl.innerHTML = `<div class="loading-box"><span class="spinner"></span><span>${escapeHtml(label)}</span></div>`;
  }

  function renderEmpty(targetEl, title, description, actionHtml = '') {
    if (!targetEl) return;
    targetEl.innerHTML = `
      <div class="empty-state">
        <h4>${escapeHtml(title)}</h4>
        <p>${escapeHtml(description)}</p>
        ${actionHtml}
      </div>
    `;
  }

  function setButtonLoading(btn, loading, loadingText = 'Saving...') {
    if (!btn) return;
    if (loading) {
      btn.dataset.originalText = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner" style="width:14px;height:14px;border-width:2px"></span> ${escapeHtml(loadingText)}`;
    } else {
      btn.disabled = false;
      if (btn.dataset.originalText) {
        btn.innerHTML = btn.dataset.originalText;
      }
    }
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function formatDate(value) {
    if (!value) return 'TBD';
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) return String(value).slice(0, 10);
    return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function formatDateTime(value) {
    if (!value) return 'TBD';
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) return String(value);
    return dt.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function formatOvers(legalBalls) {
    const balls = Number(legalBalls || 0);
    return `${Math.floor(balls / 6)}.${balls % 6}`;
  }

  function roleLabels(user) {
    return Array.isArray(user?.roles) ? user.roles : [];
  }

  function hasAnyRole(user, allowed) {
    const roles = roleLabels(user);
    if (roles.includes('ROLE_ADMIN')) return true;
    return allowed.some((r) => roles.includes(r));
  }

  function getPortalRole(user) {
    const roles = roleLabels(user);
    const isAdminOrOrganizer = ['ROLE_ADMIN', 'ROLE_ORGANIZER', 'ROLE_TEAM_MANAGER', 'ROLE_SCORER'].some((r) =>
      roles.includes(r)
    );
    const portalRole = isAdminOrOrganizer ? 'ADMIN' : 'PLAYER';
    try {
      global.sessionStorage.setItem('cricmate_portal_role', portalRole);
    } catch (_) {
      // Ignore storage error
    }
    return portalRole;
  }

  function getPortalDashboard(user) {
    return getPortalRole(user) === 'ADMIN' ? 'admin-dashboard.html' : 'player-dashboard.html';
  }

  function statusBadge(status) {
    const s = String(status || '').toUpperCase();
    if (s === 'LIVE' || s === 'IN_PROGRESS') {
      return `<span class="badge badge-red"><span class="live-dot"></span> ${escapeHtml(s)}</span>`;
    }
    if (['COMPLETED', 'APPROVED', 'ACTIVE'].includes(s)) {
      return `<span class="badge badge-green">${escapeHtml(status)}</span>`;
    }
    if (['REGISTRATION_OPEN', 'SCHEDULED', 'UPCOMING', 'TOSS_DONE'].includes(s)) {
      return `<span class="badge badge-blue">${escapeHtml(s.replace(/_/g, ' '))}</span>`;
    }
    if (['PENDING', 'DRAFT', 'INNINGS_BREAK', 'PAUSED'].includes(s)) {
      return `<span class="badge badge-amber">${escapeHtml(status)}</span>`;
    }
    if (['REJECTED', 'CANCELLED', 'ABANDONED'].includes(s)) {
      return `<span class="badge badge-red">${escapeHtml(status)}</span>`;
    }
    if (s === 'WITHDRAWN') {
      return `<span class="badge badge-slate">Withdrawn</span>`;
    }
    return `<span class="badge badge-slate">${escapeHtml(s || 'N/A')}</span>`;
  }

  const ICONS = {
    dashboard: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    teams: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    'create-team': '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
    players: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    tournaments: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
    registration: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    fixtures: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    'playing-xi': '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    scoring: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
    scorecard: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/></svg>',
    points: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/></svg>',
    leaderboard: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    history: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>',
    profile: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>',
    results: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/></svg>',
    notifications: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    settings: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    logout: '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
  };

  const ADMIN_NAV_ITEMS = [
    { href: 'admin-dashboard.html', key: 'dashboard', label: 'Dashboard' },
    { href: 'teams.html', key: 'teams', label: 'Teams & Players' },
    { href: 'tournaments.html', key: 'tournaments', label: 'Tournaments' },
    { href: 'fixtures.html', key: 'fixtures', label: 'Match Management' },
    { href: 'live-scoring.html', key: 'scoring', label: 'Live Scoring' },
    { href: 'results.html', key: 'results', label: 'Results & Analytics' },
    { href: 'settings.html', key: 'settings', label: 'Settings' },
  ];

  function resolveAdminActiveKey(activeKey) {
    if (['players', 'create-team'].includes(activeKey)) return 'teams';
    if (activeKey === 'registration') return 'tournaments';
    if (activeKey === 'playing-xi') return 'fixtures';
    if (['scorecard', 'points', 'leaderboard', 'history'].includes(activeKey)) return 'results';
    if (['profile', 'notifications'].includes(activeKey)) return 'settings';
    return activeKey;
  }

  const PLAYER_NAV_ITEMS = [
    { href: 'player-dashboard.html', key: 'dashboard', label: 'Dashboard' },
    { href: 'teams.html', key: 'teams', label: 'My Team' },
    { href: 'tournaments.html', key: 'tournaments', label: 'Tournaments' },
    { href: 'live-scoring.html', key: 'scoring', label: 'Live Score' },
    { href: 'leaderboard.html?tab=my', key: 'leaderboard', label: 'Performance' },
    { href: 'results.html', key: 'results', label: 'Results' },
    { href: 'settings.html', key: 'settings', label: 'My Profile' },
  ];

  function resolvePlayerActiveKey(activeKey) {
    if (['players', 'create-team'].includes(activeKey)) return 'teams';
    if (['registration', 'fixtures', 'playing-xi'].includes(activeKey)) return 'tournaments';
    if (['points', 'history'].includes(activeKey)) return 'results';
    if (activeKey === 'scorecard') return 'scoring';
    if (['profile', 'notifications'].includes(activeKey)) return 'settings';
    return activeKey;
  }

  function renderAppShell({ activeKey, pageTitle, user, onLogout }) {
    const sidebarEl = document.getElementById('app-sidebar');
    const topbarEl = document.getElementById('app-topbar');
    const bottomNavEl = document.getElementById('app-bottom-nav');

    const portalRole = getPortalRole(user);
    const isAdminPortal = portalRole === 'ADMIN';
    const navItems = isAdminPortal ? ADMIN_NAV_ITEMS : PLAYER_NAV_ITEMS;
    const effectiveActiveKey = isAdminPortal ? resolveAdminActiveKey(activeKey) : resolvePlayerActiveKey(activeKey);
    const dashboardHref = getPortalDashboard(user);
    const roles = roleLabels(user).map((r) => r.replace('ROLE_', '')).join(', ') || 'PLAYER';

    if (sidebarEl) {
      const isCollapsed = global.sessionStorage.getItem('cricmate_sidebar_collapsed') === '1';
      document.body.classList.toggle('sidebar-collapsed', isCollapsed);

      sidebarEl.innerHTML = `
        <div class="sidebar-header-row">
          <a href="${dashboardHref}" class="sidebar-brand" style="text-decoration:none;color:inherit">
            <div class="brand-badge">CM</div>
            <div class="brand-text">
              <div class="brand-title">CricMate</div>
              <div class="brand-sub">${isAdminPortal ? 'Admin Portal' : 'Player Portal'}</div>
            </div>
          </a>
          <button type="button" id="sidebar-collapse-btn" class="btn btn-outline btn-sm" style="padding:4px 8px;min-width:30px" title="${isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}" aria-label="Toggle sidebar">${isCollapsed ? '&raquo;' : '&laquo;'}</button>
        </div>
        ${
          isAdminPortal
            ? `<div class="sidebar-cta-wrap" style="padding:8px 10px 2px">
          <a href="teams.html?action=create" class="btn btn-primary btn-sm" style="width:100%">+ Create New Team</a>
        </div>`
            : ''
        }
        <nav class="sidebar-nav" aria-label="Primary Navigation">
          <div class="nav-section-label">${isAdminPortal ? 'Admin Menu' : 'Player Menu'}</div>
          ${navItems.map(
            (item) => `
              <a class="nav-link ${item.key === effectiveActiveKey ? 'active' : ''}" href="${item.href}" title="${escapeHtml(item.label)}">
                ${ICONS[item.key] || ''}
                <span>${escapeHtml(item.label)}</span>
              </a>
            `
          ).join('')}
          <button type="button" id="sidebar-nav-logout-btn" class="nav-link" title="Logout" style="background:transparent;border:none;width:100%;text-align:left;cursor:pointer;color:var(--danger)">
            ${ICONS.logout}
            <span>Logout</span>
          </button>
        </nav>
        <div class="sidebar-footer">
          <div style="font-weight:700;font-size:13px">${escapeHtml(user?.fullName || 'Guest')}</div>
          <div class="muted" style="font-size:11.5px">${escapeHtml(portalRole)} (${escapeHtml(roles)})</div>
        </div>
      `;

      const collapseBtn = document.getElementById('sidebar-collapse-btn');
      if (collapseBtn) {
        collapseBtn.addEventListener('click', () => {
          const next = !document.body.classList.contains('sidebar-collapsed');
          document.body.classList.toggle('sidebar-collapsed', next);
          global.sessionStorage.setItem('cricmate_sidebar_collapsed', next ? '1' : '0');
          collapseBtn.innerHTML = next ? '&raquo;' : '&laquo;';
          collapseBtn.title = next ? 'Expand Sidebar' : 'Collapse Sidebar';
        });
      }
    }

    if (topbarEl) {
      const readNotifs = () => {
        try {
          const raw = global.sessionStorage.getItem('cricmate_notifications');
          const parsed = raw ? JSON.parse(raw) : [];
          return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
          return [];
        }
      };

      const writeNotifs = (list) => {
        try {
          global.sessionStorage.setItem('cricmate_notifications', JSON.stringify(list));
        } catch (_) {
          // Ignore storage error
        }
      };

      const getInitials = (name) => {
        const parts = String(name || 'CM').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return 'CM';
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      };

      const avatarSrc = String(user?.avatarUrl || user?.profileImage || user?.avatar || '').trim();
      const initials = getInitials(user?.fullName || (isAdminPortal ? 'Admin' : 'Player'));

      topbarEl.innerHTML = `
        <div class="topbar-left">
          <button type="button" id="mobile-menu-toggle" class="btn btn-outline btn-icon mobile-menu-btn" aria-label="Open menu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <h1 class="topbar-title">${escapeHtml(pageTitle)}</h1>
        </div>
        <div class="topbar-actions">
          <span id="api-health-pill" class="badge badge-slate topbar-health-pill">Checking API...</span>
          <div class="topbar-dropdown-wrap">
            <button type="button" id="topbar-notif-btn" class="topbar-icon-btn" aria-label="Notifications" aria-expanded="false" title="Notifications">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              <span id="topbar-notif-badge" class="topbar-notif-badge hidden">0</span>
            </button>
            <div id="topbar-notif-menu" class="topbar-popover hidden" role="menu" aria-label="Notifications">
              <div class="topbar-popover-header">
                <span>Notifications</span>
                <button type="button" id="topbar-mark-read-btn" class="topbar-link-btn">Mark all read</button>
              </div>
              <div id="topbar-notif-list" class="topbar-notif-list"></div>
              <div class="topbar-popover-footer">
                <a href="settings.html#notifications">View all notifications</a>
              </div>
            </div>
          </div>
          <div class="topbar-dropdown-wrap">
            <button type="button" id="topbar-profile-btn" class="topbar-avatar-btn" aria-label="Profile menu" aria-expanded="false" title="${escapeHtml(user?.fullName || 'Profile')}">
              ${
                avatarSrc
                  ? `<img src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(user?.fullName || 'Avatar')}" class="topbar-avatar-img" data-initials="${escapeHtml(initials)}">`
                  : `<span class="topbar-avatar-initials">${escapeHtml(initials)}</span>`
              }
            </button>
            <div id="topbar-profile-menu" class="topbar-popover topbar-profile-popover hidden" role="menu" aria-label="Profile Menu">
              <div class="topbar-profile-summary">
                <div class="topbar-profile-name">${escapeHtml(user?.fullName || 'User')}</div>
                <div class="topbar-profile-email">${escapeHtml(user?.email || '')}</div>
                <span class="badge badge-green" style="margin-top:6px">${escapeHtml(isAdminPortal ? 'Admin' : 'Player')}</span>
              </div>
              <a href="settings.html" class="topbar-menu-item">My Profile &amp; Settings</a>
              <a href="settings.html#notifications" class="topbar-menu-item">Notifications</a>
              <button type="button" id="topbar-logout-btn" class="topbar-menu-item topbar-menu-danger">Logout</button>
            </div>
          </div>
        </div>
      `;

      const avatarImg = topbarEl.querySelector('.topbar-avatar-img');
      if (avatarImg) {
        avatarImg.addEventListener('error', () => {
          const span = document.createElement('span');
          span.className = 'topbar-avatar-initials';
          span.textContent = avatarImg.dataset.initials || 'CM';
          avatarImg.replaceWith(span);
        });
      }

      const notifBtn = document.getElementById('topbar-notif-btn');
      const notifBadge = document.getElementById('topbar-notif-badge');
      const notifMenu = document.getElementById('topbar-notif-menu');
      const notifListEl = document.getElementById('topbar-notif-list');
      const markReadBtn = document.getElementById('topbar-mark-read-btn');
      const profileBtn = document.getElementById('topbar-profile-btn');
      const profileMenu = document.getElementById('topbar-profile-menu');
      const topbarLogoutBtn = document.getElementById('topbar-logout-btn');

      const refreshNotifUI = () => {
        const list = readNotifs();
        const unread = list.filter((n) => !n.isRead).length;
        if (notifBadge) {
          if (unread > 0) {
            notifBadge.textContent = unread > 99 ? '99+' : String(unread);
            notifBadge.classList.remove('hidden');
          } else {
            notifBadge.classList.add('hidden');
          }
        }
        if (notifListEl) {
          if (!list.length) {
            notifListEl.innerHTML = '<div class="topbar-notif-empty">No notifications yet.</div>';
          } else {
            notifListEl.innerHTML = list
              .slice(0, 5)
              .map(
                (n) => `
                <button type="button" class="topbar-notif-item ${n.isRead ? '' : 'unread'}" data-notif-id="${escapeHtml(n.id)}">
                  <div class="topbar-notif-title">${escapeHtml(n.title || 'Alert')}</div>
                  <div class="topbar-notif-msg">${escapeHtml(n.message || '')}</div>
                </button>`
              )
              .join('');
            notifListEl.querySelectorAll('[data-notif-id]').forEach((item) => {
              item.addEventListener('click', () => {
                const id = item.dataset.notifId;
                const updated = readNotifs().map((n) => (String(n.id) === String(id) ? { ...n, isRead: true } : n));
                writeNotifs(updated);
                refreshNotifUI();
              });
            });
          }
        }
      };

      const closePopovers = () => {
        if (notifMenu) notifMenu.classList.add('hidden');
        if (profileMenu) profileMenu.classList.add('hidden');
        if (notifBtn) notifBtn.setAttribute('aria-expanded', 'false');
        if (profileBtn) profileBtn.setAttribute('aria-expanded', 'false');
      };

      refreshNotifUI();

      if (notifBtn && notifMenu) {
        notifBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const willOpen = notifMenu.classList.contains('hidden');
          closePopovers();
          if (willOpen) {
            refreshNotifUI();
            notifMenu.classList.remove('hidden');
            notifBtn.setAttribute('aria-expanded', 'true');
          }
        });
      }

      if (markReadBtn) {
        markReadBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const updated = readNotifs().map((n) => ({ ...n, isRead: true }));
          writeNotifs(updated);
          refreshNotifUI();
        });
      }

      if (profileBtn && profileMenu) {
        profileBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const willOpen = profileMenu.classList.contains('hidden');
          closePopovers();
          if (willOpen) {
            profileMenu.classList.remove('hidden');
            profileBtn.setAttribute('aria-expanded', 'true');
          }
        });
      }

      if (topbarLogoutBtn) {
        topbarLogoutBtn.addEventListener('click', () => {
          if (onLogout) {
            onLogout();
          } else {
            try {
              global.sessionStorage.removeItem('cricmate_current_user');
              global.sessionStorage.removeItem('cricmate_portal_role');
            } catch (_) {
              // Ignore
            }
            global.location.replace('login.html');
          }
        });
      }

      if (!global.__cricmateTopbarBound) {
        global.__cricmateTopbarBound = true;
        document.addEventListener('click', (e) => {
          if (!e.target.closest('.topbar-dropdown-wrap')) {
            document.querySelectorAll('.topbar-popover').forEach((p) => p.classList.add('hidden'));
            document.querySelectorAll('#topbar-notif-btn, #topbar-profile-btn').forEach((b) => b.setAttribute('aria-expanded', 'false'));
          }
        });
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            document.querySelectorAll('.topbar-popover').forEach((p) => p.classList.add('hidden'));
            document.querySelectorAll('#topbar-notif-btn, #topbar-profile-btn').forEach((b) => b.setAttribute('aria-expanded', 'false'));
          }
        });
      }
    }

    if (bottomNavEl) {
      const BOTTOM_ICONS = {
        home: '<svg class="bottom-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
        team: '<svg class="bottom-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
        events: '<svg class="bottom-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
        live: '<svg class="bottom-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/></svg>',
        results: '<svg class="bottom-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><path d="M11 12 5.12 2.2"/><path d="m13 12 5.88-9.8"/><path d="M8 7h8"/><circle cx="12" cy="17" r="5"/><path d="M12 18v-2h-.5"/></svg>',
      };

      const quick = isAdminPortal
        ? [
            { href: 'admin-dashboard.html', key: 'dashboard', label: 'Home', icon: 'home' },
            { href: 'teams.html', key: 'teams', label: 'Teams', icon: 'team' },
            { href: 'tournaments.html', key: 'tournaments', label: 'Events', icon: 'events' },
            { href: 'live-scoring.html', key: 'scoring', label: 'Live', icon: 'live' },
            { href: 'results.html', key: 'results', label: 'Results', icon: 'results' },
          ]
        : [
            { href: 'player-dashboard.html', key: 'dashboard', label: 'Home', icon: 'home' },
            { href: 'teams.html', key: 'teams', label: 'My Team', icon: 'team' },
            { href: 'tournaments.html', key: 'tournaments', label: 'Events', icon: 'events' },
            { href: 'live-scoring.html', key: 'scoring', label: 'Live', icon: 'live' },
            { href: 'results.html', key: 'results', label: 'Results', icon: 'results' },
          ];
      bottomNavEl.setAttribute('aria-label', 'Mobile Bottom Navigation');
      bottomNavEl.innerHTML = quick
        .map(
          (item) =>
            `<a href="${item.href}" class="bottom-nav-item ${item.key === effectiveActiveKey ? 'active' : ''}" aria-label="${escapeHtml(item.label)}" title="${escapeHtml(item.label)}">${BOTTOM_ICONS[item.icon]}</a>`
        )
        .join('');
    }

    const overlay = document.getElementById('sidebar-overlay');
    const toggleBtn = document.getElementById('mobile-menu-toggle');
    const closeDrawer = () => {
      if (sidebarEl) sidebarEl.classList.remove('open');
      if (overlay) overlay.classList.remove('open');
      document.body.classList.remove('drawer-open');
    };
    if (toggleBtn && sidebarEl && overlay) {
      toggleBtn.addEventListener('click', () => {
        const opening = !sidebarEl.classList.contains('open');
        sidebarEl.classList.toggle('open', opening);
        overlay.classList.toggle('open', opening);
        document.body.classList.toggle('drawer-open', opening);
      });
      overlay.addEventListener('click', closeDrawer);
      sidebarEl.querySelectorAll('.nav-link').forEach((link) => {
        link.addEventListener('click', closeDrawer);
      });
    }

    const logoutBtn = document.getElementById('sidebar-logout-btn');
    if (logoutBtn && onLogout) {
      logoutBtn.addEventListener('click', onLogout);
    }
    const navLogoutBtn = document.getElementById('sidebar-nav-logout-btn');
    if (navLogoutBtn && onLogout) {
      navLogoutBtn.addEventListener('click', onLogout);
    }
  }

  // Global PWA manifest + Service Worker + beforeinstallprompt capture
  (function initPwaBootstrap() {
    try {
      if (!document.querySelector('link[rel="manifest"]')) {
        const link = document.createElement('link');
        link.rel = 'manifest';
        link.href = '/manifest.json';
        document.head.appendChild(link);
      }
      if (!document.querySelector('link[rel="apple-touch-icon"]')) {
        const apple = document.createElement('link');
        apple.rel = 'apple-touch-icon';
        apple.href = '/icons/icon-192.png';
        document.head.appendChild(apple);
      }
      if (!document.querySelector('meta[name="theme-color"]')) {
        const meta = document.createElement('meta');
        meta.name = 'theme-color';
        meta.content = '#008F50';
        document.head.appendChild(meta);
      }
    } catch (_) {
      // Ignore head injection errors
    }

    global.__cricmateDeferredInstallPrompt = global.__cricmateDeferredInstallPrompt || null;
    global.__cricmateAppInstalled = Boolean(
      (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
      global.navigator?.standalone === true
    );

    global.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      global.__cricmateDeferredInstallPrompt = e;
      global.dispatchEvent(new CustomEvent('cricmate:pwa-state-change'));
    });

    global.addEventListener('appinstalled', () => {
      global.__cricmateDeferredInstallPrompt = null;
      global.__cricmateAppInstalled = true;
      global.dispatchEvent(new CustomEvent('cricmate:pwa-state-change'));
    });

    if ('serviceWorker' in global.navigator) {
      global.addEventListener('load', () => {
        global.navigator.serviceWorker.register('/service-worker.js', { scope: '/' }).catch(() => {
          // Ignore SW registration failure in restricted contexts
        });
      });
    }
  })();

  global.CricMateUtils = {
    qs,
    qsa,
    escapeHtml,
    getParam,
    showToast,
    renderErrorBanner,
    renderLoading,
    renderEmpty,
    setButtonLoading,
    isValidEmail,
    formatDate,
    formatDateTime,
    formatOvers,
    roleLabels,
    hasAnyRole,
    getPortalRole,
    getPortalDashboard,
    statusBadge,
    renderAppShell,
  };
})(window);
