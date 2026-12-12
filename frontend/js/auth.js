(function initAuthPage() {
  const { qs, qsa, isValidEmail, renderErrorBanner, setButtonLoading, showToast, getPortalDashboard } = window.CricMateUtils;
  const api = window.CricMateAPI;
  const cfg = window.CricMateConfig;

  const errorBanner = qs('#auth-error-banner');
  const successBanner = qs('#auth-success-banner');
  const loginForm = qs('#login-form');
  const registerForm = qs('#register-form');
  const forgotForm = qs('#forgot-form');
  const tabLogin = qs('#tab-login');
  const tabRegister = qs('#tab-register');
  const healthBadge = qs('#login-health-badge');
  const heroApiUrl = qs('#hero-api-url');
  const apiInput = qs('#api-url-input');

  if (heroApiUrl) heroApiUrl.textContent = cfg.API_BASE_URL;
  if (apiInput) apiInput.value = cfg.API_BASE_URL;

  function clearBanners() {
    errorBanner.innerHTML = '';
    errorBanner.classList.add('hidden');
    successBanner.innerHTML = '';
    successBanner.classList.add('hidden');
  }

  function showSuccess(msg) {
    successBanner.classList.remove('hidden');
    successBanner.innerHTML = `<div class="alert alert-success"><div>${window.CricMateUtils.escapeHtml(msg)}</div></div>`;
  }

  function switchMode(mode) {
    clearBanners();
    loginForm.classList.toggle('hidden', mode !== 'login');
    registerForm.classList.toggle('hidden', mode !== 'register');
    forgotForm.classList.toggle('hidden', mode !== 'forgot');
    tabLogin.classList.toggle('active', mode === 'login');
    tabRegister.classList.toggle('active', mode === 'register');
  }

  tabLogin.addEventListener('click', () => switchMode('login'));
  tabRegister.addEventListener('click', () => switchMode('register'));
  qs('#open-forgot-link').addEventListener('click', (e) => {
    e.preventDefault();
    switchMode('forgot');
  });
  qs('#back-to-login-btn').addEventListener('click', () => switchMode('login'));

  qsa('[data-toggle-pwd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.togglePwd);
      if (!input) return;
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      btn.textContent = hidden ? 'Hide' : 'Show';
    });
  });

  async function checkServerHealth() {
    if (!healthBadge) return;
    healthBadge.className = 'badge badge-slate';
    healthBadge.textContent = 'Checking server...';
    try {
      const data = await api.health();
      if (data?.status === 'UP') {
        healthBadge.className = 'badge badge-green';
        healthBadge.textContent = `SessionStorage Ready (${data.application || 'CricMate'})`;
      }
    } catch (err) {
      healthBadge.className = 'badge badge-red';
      healthBadge.textContent = err.code === 'TIMEOUT' ? 'Server Timeout' : 'Server Unreachable';
    }
  }

  qs('#recheck-health-btn')?.addEventListener('click', checkServerHealth);

  qs('#toggle-api-override')?.addEventListener('click', (e) => {
    e.preventDefault();
    qs('#api-override-box')?.classList.toggle('hidden');
  });

  qs('#save-api-url-btn')?.addEventListener('click', () => {
    if (!apiInput) return;
    const updated = cfg.setApiBaseUrl(apiInput.value);
    if (heroApiUrl) heroApiUrl.textContent = updated;
    showToast(`API endpoint updated to ${updated}`, 'info');
    checkServerHealth();
  });

  // Redirect automatically if valid authenticated session exists
  api.auth.me().then((meRes) => {
    const user = meRes?.data;
    const defaultDash = getPortalDashboard(user);
    const next = window.CricMateUtils.getParam('next') || defaultDash;
    window.location.replace(next);
  }).catch(() => {
    // Expected when not logged in
  });

  // Restore remembered email if previously opted in
  const rememberEl = qs('#login-remember');
  try {
    const savedEmail = window.localStorage.getItem('cricmate_remembered_email');
    if (savedEmail && qs('#login-email')) {
      qs('#login-email').value = savedEmail;
      if (rememberEl) rememberEl.checked = true;
    }
  } catch (_) {
    // Ignore storage error
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearBanners();
    const email = qs('#login-email').value.trim();
    const password = qs('#login-password').value;
    qs('#login-email-err').textContent = '';
    qs('#login-password-err').textContent = '';

    if (!isValidEmail(email)) {
      qs('#login-email-err').textContent = 'Enter a valid email address.';
      return;
    }
    if (!password) {
      qs('#login-password-err').textContent = 'Password cannot be empty.';
      return;
    }

    const submitBtn = qs('#login-submit-btn');
    setButtonLoading(submitBtn, true, 'Signing in...');
    try {
      const res = await api.auth.login({ email, password });
      try {
        if (rememberEl?.checked) {
          window.localStorage.setItem('cricmate_remembered_email', email);
        } else {
          window.localStorage.removeItem('cricmate_remembered_email');
        }
      } catch (_) {
        // Ignore storage error
      }
      const token = res?.data?.token || res?.data?.accessToken || '';
      if (token) api.setSocketToken(token);
      const user = res?.data?.user || res?.data;
      const defaultDash = getPortalDashboard(user);
      const next = window.CricMateUtils.getParam('next') || defaultDash;
      window.location.replace(next);
    } catch (err) {
      renderErrorBanner(errorBanner, err);
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearBanners();
    const fullName = qs('#reg-name').value.trim();
    const email = qs('#reg-email').value.trim();
    const phone = qs('#reg-phone').value.trim();
    const role = qs('#reg-role').value;
    const password = qs('#reg-password').value;
    const confirmPassword = qs('#reg-confirm-password')?.value;

    if (fullName.length < 2) {
      renderErrorBanner(errorBanner, 'Full name must be at least 2 characters.');
      return;
    }
    if (!isValidEmail(email)) {
      renderErrorBanner(errorBanner, 'Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      renderErrorBanner(errorBanner, 'Password must be at least 8 characters long.');
      return;
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      renderErrorBanner(errorBanner, 'Password and Confirm Password do not match.');
      return;
    }

    const submitBtn = qs('#register-submit-btn');
    setButtonLoading(submitBtn, true, 'Creating account...');
    try {
      const res = await api.auth.register({ fullName, email, phone: phone || undefined, role, password });
      const token = res?.data?.token || res?.data?.accessToken || '';
      if (token) api.setSocketToken(token);
      const user = res?.data?.user || res?.data;
      window.location.replace(getPortalDashboard(user));
    } catch (err) {
      renderErrorBanner(errorBanner, err);
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });

  qs('#request-reset-btn').addEventListener('click', async () => {
    clearBanners();
    const email = qs('#forgot-email').value.trim();
    if (!isValidEmail(email)) {
      renderErrorBanner(errorBanner, 'Enter the registered email address first.');
      return;
    }
    const btn = qs('#request-reset-btn');
    setButtonLoading(btn, true, 'Sending...');
    try {
      const res = await api.auth.forgotPassword({ email });
      const devToken = res?.data?.resetToken;
      if (devToken) {
        qs('#reset-token').value = devToken;
      }
      showSuccess(res?.data?.message || 'If that email exists, password reset instructions have been issued.');
    } catch (err) {
      renderErrorBanner(errorBanner, err);
    } finally {
      setButtonLoading(btn, false);
    }
  });

  forgotForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearBanners();
    const token = qs('#reset-token').value.trim();
    const newPassword = qs('#reset-new-password').value;
    if (!token || newPassword.length < 8) {
      renderErrorBanner(errorBanner, 'Provide the reset token and a new password (min 8 chars).');
      return;
    }
    const btn = qs('#confirm-reset-btn');
    setButtonLoading(btn, true, 'Resetting...');
    try {
      await api.auth.resetPassword({ token, newPassword });
      switchMode('login');
      showSuccess('Password reset completed. Sign in with your new password.');
    } catch (err) {
      renderErrorBanner(errorBanner, err);
    } finally {
      setButtonLoading(btn, false);
    }
  });

  checkServerHealth();
  if (document.body?.dataset?.defaultMode === 'register') {
    switchMode('register');
  }
})();
