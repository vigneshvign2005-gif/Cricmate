const nodemailer = require('nodemailer');
const config = require('../config/env');

let cachedTransporter = null;

function isPlaceholderValue(val) {
  const s = String(val || '').trim().toLowerCase();
  return !s || s === 'yourgmail@gmail.com' || s === 'your_gmail@gmail.com' || s === 'your_google_app_password' || s === 'your_16_char_google_app_password';
}

function validateEmailConfig() {
  const user = config.smtp.user;
  const pass = config.smtp.pass;
  const missing = [];
  if (isPlaceholderValue(user)) missing.push('EMAIL_USER');
  if (isPlaceholderValue(pass)) missing.push('EMAIL_PASS');

  if (missing.length) {
    return {
      configured: false,
      missing,
      message: `[CricMate Email] Missing or placeholder Gmail SMTP config (${missing.join(', ')}) in backend/.env. Automatic password reset emails will fail until configured.`,
    };
  }
  return { configured: true, missing: [], message: '[CricMate Email] Gmail SMTP configured.' };
}

function isSmtpConfigured() {
  return validateEmailConfig().configured;
}

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (!cachedTransporter) {
    const isGmail = !config.smtp.host || config.smtp.host === 'smtp.gmail.com';
    cachedTransporter = nodemailer.createTransport(
      isGmail
        ? {
            service: 'gmail',
            auth: {
              user: config.smtp.user,
              pass: config.smtp.pass,
            },
          }
        : {
            host: config.smtp.host,
            port: config.smtp.port,
            secure: config.smtp.secure,
            auth: {
              user: config.smtp.user,
              pass: config.smtp.pass,
            },
          }
    );
  }
  return cachedTransporter;
}

function formatFromAddress() {
  const from = String(config.smtp.from || '').trim();
  const user = String(config.smtp.user || '').trim();
  if (!from) return `"CricMate Support" <${user}>`;
  if (from.includes('@') && from.includes('<')) return from;
  if (from.includes('@')) return `"CricMate Support" <${from}>`;
  return `"${from.replace(/"/g, '')}" <${user}>`;
}

async function sendPasswordResetEmail(recipientEmailOrOpts, maybeResetLink) {
  const recipientEmail =
    typeof recipientEmailOrOpts === 'object' && recipientEmailOrOpts !== null
      ? recipientEmailOrOpts.to
      : recipientEmailOrOpts;
  const resetLink =
    typeof recipientEmailOrOpts === 'object' && recipientEmailOrOpts !== null
      ? recipientEmailOrOpts.resetUrl || recipientEmailOrOpts.resetLink
      : maybeResetLink;

  const status = validateEmailConfig();
  if (!status.configured) {
    console.error(status.message);
    return { delivered: false, code: 'SMTP_NOT_CONFIGURED', message: status.message };
  }

  const subject = 'CricMate – Password Reset Request';
  const text = [
    'Hello,',
    '',
    'We received a request to reset your CricMate account password.',
    '',
    'Click the link below to create a new password:',
    resetLink,
    '',
    'This link expires in 15 minutes and can only be used once.',
    '',
    'If you did not request this password reset, please ignore this email.',
    '',
    'Regards,',
    'CricMate Team',
  ].join('\n');

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;background:#f8fafc;padding:24px;color:#172b3a">
      <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden">
        <div style="background:#008F50;padding:18px 24px;color:#ffffff;font-size:20px;font-weight:800">
          CricMate
        </div>
        <div style="padding:24px;line-height:1.6;font-size:15px">
          <p style="margin-top:0">Hello,</p>
          <p>We received a request to reset your CricMate account password.</p>
          <p>Click the button below to create a new password.</p>
          <div style="margin:24px 0;text-align:center">
            <a href="${resetLink}" style="display:inline-block;background:#008F50;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:10px">
              Reset My Password
            </a>
          </div>
          <p style="font-size:13.5px;color:#475569">This link expires in <strong>15 minutes</strong> and can only be used once.</p>
          <p style="font-size:13.5px;color:#475569">If you did not request this password reset, please ignore this email.</p>
          <p style="margin-bottom:0">Regards,<br><strong>CricMate Team</strong></p>
        </div>
      </div>
    </div>
  `;

  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: formatFromAddress(),
      to: recipientEmail,
      subject,
      text,
      html,
    });
    return {
      delivered: true,
      messageId: info.messageId,
      accepted: info.accepted,
    };
  } catch (err) {
    console.error('[CricMate Email] Failed to send password reset email:', err.message);
    return {
      delivered: false,
      code: 'SMTP_SEND_FAILED',
      message: err.message,
    };
  }
}

module.exports = {
  validateEmailConfig,
  isSmtpConfigured,
  sendPasswordResetEmail,
};
