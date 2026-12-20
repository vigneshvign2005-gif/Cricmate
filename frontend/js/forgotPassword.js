(function initForgotPasswordPage() {
  const { qs, escapeHtml, isValidEmail, renderErrorBanner, setButtonLoading } = window.CricMateUtils;
  const api = window.CricMateAPI;

  const form = qs('#forgot-password-form');
  const emailInput = qs('#forgot-email');
  const emailErr = qs('#forgot-email-err');
  const errorBanner = qs('#forgot-error-banner');
  const successBanner = qs('#forgot-success-banner');
  const submitBtn = qs('#send-reset-btn');

  function clearMessages() {
    emailErr.textContent = '';
    errorBanner.innerHTML = '';
    errorBanner.classList.add('hidden');
    successBanner.innerHTML = '';
    successBanner.classList.add('hidden');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearMessages();

    const email = String(emailInput.value || '').trim();
    if (!email || !isValidEmail(email)) {
      emailErr.textContent = 'Please enter a valid registered email address.';
      return;
    }

    setButtonLoading(submitBtn, true, 'Sending Reset Link...');
    try {
      const resetPath = form.dataset.resetPath || '/reset-password';
      const res = await api.auth.forgotPassword({ email, resetPath });
      const msg =
        res?.message ||
        res?.data?.message ||
        'If an account with that email exists, we have sent a password reset link.';
      successBanner.classList.remove('hidden');
      successBanner.innerHTML = `<div class="alert alert-success"><div>${escapeHtml(msg)}</div></div>`;
      form.reset();
    } catch (err) {
      renderErrorBanner(errorBanner, err);
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
})();
