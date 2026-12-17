const nodemailer = require('nodemailer');
const config = require('../config/env');

let cachedTransporter = null;

function isSmtpConfigured() {
  return Boolean(config.smtp.host && config.smtp.user && config.smtp.pass);
}

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
    });
  }
  return cachedTransporter;
}

async function sendPasswordResetEmail({ to, resetUrl }) {
  const subject = 'CricMate – Password Reset Request';
  const text = [
    'Hello,',
    '',
    'We received a request to reset your CricMate account password.',
    '',
    `Reset My Password: ${resetUrl}`,
    '',
    'This link is valid for 15 minutes and can only be used once.',
    '',
    'If you did not request this password reset, you can safely ignore this email.',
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
          <p>Click the button below to securely reset your password.</p>
          <div style="margin:24px 0;text-align:center">
            <a href="${resetUrl}" style="display:inline-block;background:#008F50;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:10px">
              Reset My Password
            </a>
          </div>
          <p style="font-size:13.5px;color:#475569">This link is valid for <strong>15 minutes</strong> and can only be used once.</p>
          <p style="font-size:13.5px;color:#475569">If you did not request this password reset, you can safely ignore this email.</p>
          <p style="margin-bottom:0">Regards,<br><strong>CricMate Team</strong></p>
        </div>
      </div>
    </div>
  `;

  const transporter = getTransporter();
  if (!transporter) {
    if (config.nodeEnv !== 'production') {
      console.warn(`[CricMate Email] SMTP not configured. Dev reset link for ${to}: ${resetUrl}`);
    } else {
      console.warn('[CricMate Email] SMTP not configured in production; password reset email was not sent.');
    }
    return { delivered: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  await transporter.sendMail({
    from: `"CricMate Team" <${config.smtp.from}>`,
    to,
    subject,
    text,
    html,
  });

  return { delivered: true };
}

module.exports = {
  isSmtpConfigured,
  sendPasswordResetEmail,
};
