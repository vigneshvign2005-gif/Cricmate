const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const defaultOrigins = [
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:8081',
  'http://localhost:3000',
];

const envOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (process.env.CLIENT_URL && !envOrigins.includes(process.env.CLIENT_URL.trim())) {
  envOrigins.push(process.env.CLIENT_URL.trim());
}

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
};

module.exports = config;
