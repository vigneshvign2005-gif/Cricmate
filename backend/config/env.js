const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const defaultOrigins = [
  'https://cricmate-0tdp.onrender.com',
  'https://cricmate-frontend-pi.vercel.app',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:8081',
  'http://localhost:3000',
];

const envOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

[process.env.CLIENT_URL, process.env.FRONTEND_URL, process.env.APP_BASE_URL].forEach((val) => {
  const clean = String(val || '').trim().replace(/\/+$/, '');
  if (clean && !envOrigins.includes(clean)) {
    envOrigins.push(clean);
  }
});

const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cricmate',
  jwt: {
    secret: process.env.JWT_SECRET || 'cricmate_dev_fallback_secret_change_in_env_at_least_32_chars',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  corsAllowedOrigins: envOrigins.length > 0 ? [...new Set([...defaultOrigins, ...envOrigins])] : defaultOrigins,
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  appBaseUrl: (
    process.env.FRONTEND_URL ||
    process.env.APP_BASE_URL ||
    process.env.CLIENT_URL ||
    `http://localhost:${Number(process.env.PORT) || 5000}`
  ).replace(/\/+$/, ''),
  resetTokenExpiryMinutes: Math.max(1, Number(process.env.RESET_TOKEN_EXPIRY_MINUTES) || 15),
  smtp: {
    host: process.env.SMTP_HOST || (process.env.EMAIL_USER ? 'smtp.gmail.com' : ''),
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.EMAIL_USER || process.env.SMTP_USER || '',
    pass: process.env.EMAIL_PASS || process.env.SMTP_PASS || '',
    from:
      process.env.EMAIL_FROM ||
      process.env.SMTP_FROM ||
      process.env.EMAIL_USER ||
      process.env.SMTP_USER ||
      'no-reply@cricmate.app',
  },
};

module.exports = config;
