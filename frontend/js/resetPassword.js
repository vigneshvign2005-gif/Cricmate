(function initResetPasswordPage() {
  const { qs, qsa, getParam, renderErrorBanner, setButtonLoading } = window.CricMateUtils;
  const api = window.CricMateAPI;

  const token = String(getParam('token') || '').trim();
  const loadingBox = qs('#reset-loading-box');
  const errorBanner = qs('#reset-error-banner');
  const form = qs('#reset-password-form');
  const successBox = qs('#reset-success-box');
  const footerLinks = qs('#reset-footer-links');
  const newPwdInput = qs('#new-password');
  const confirmPwdInput = qs('#confirm-password');
  const newPwdErr = qs('#new-password-err');
  const confirmPwdErr = qs('#confirm-password-err');
  const submitBtn = qs('#update-password-btn');

  qsa('[data-toggle-pwd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.togglePwd);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      btn.textContent = isHidden ? 'Hide' : 'Show';
    });
  });

  function clearErrors() {
    newPwdErr.textContent = '';
    confirmPwdErr.textContent = '';
    errorBanner.innerHTML = '';
    errorBanner.classList.add('hidden');
  }

  async function verifyTokenOnLoad() {
    if (!token) {
      loadingBox.classList.add('hidden');
      renderErrorBanner(errorBanner, 'Invalid reset link.');
      return;
    }

    try {
      await api.auth.validateResetToken(token);
      loadingBox.classList.add('hidden');
      form.classList.remove('hidden');
    } catch (err) {
      loadingBox.classList.add('hidden');
      renderErrorBanner(errorBanner, err?.userMessage || err?.message || 'Invalid reset link.');
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();

    const newPassword = newPwdInput.value || '';
    const confirmPassword = confirmPwdInput.value || '';

    if (!newPassword) {
      newPwdErr.textContent = 'New password cannot be empty.';
      return;
    }
    if (!confirmPassword) {
      confirmPwdErr.textContent = 'Confirm password cannot be empty.';
      return;
    }
    if (newPassword !== confirmPassword) {
      confirmPwdErr.textContent = 'New password and confirm password do not match.';
      return;
    }
    if (newPassword.length < 8) {
      newPwdErr.textContent = 'Password must be at least 8 characters long.';
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword)) {
      newPwdErr.textContent = 'Password must include at least one letter and one number or symbol.';
      return;
    }

    setButtonLoading(submitBtn, true, 'Updating Password...');
    try {
      await api.auth.resetPassword({ token, newPassword, confirmPassword });
      form.classList.add('hidden');
      footerLinks.classList.add('hidden');
      successBox.classList.remove('hidden');
    } catch (err) {
      renderErrorBanner(errorBanner, err?.userMessage || err?.message || 'Password update failed. Please try again.');
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });

  verifyTokenOnLoad();
})();
