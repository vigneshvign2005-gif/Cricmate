const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const config = require('./config/env');
const db = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const teamPlayerRoutes = require('./routes/teamPlayerRoutes');
const tournamentRoutes = require('./routes/tournamentRoutes');
const matchScoringRoutes = require('./routes/matchScoringRoutes');

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const corsOptions = {
  origin(origin, callback) {
    const cleanOrigin = origin ? String(origin).trim().replace(/\/+$/, '') : '';
    if (!cleanOrigin || config.corsAllowedOrigins.includes(cleanOrigin)) {
      return callback(null, true);
    }
    if (config.nodeEnv !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleanOrigin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '4mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  const connected = db.isDatabaseConnected();
  res.status(200).json({
    success: true,
    message: 'CricMate API is running',
    status: 'UP',
    application: 'CricMate',
    database: connected ? 'connected' : 'disconnected',
  });
});

app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();
  if (!db.isDatabaseConnected()) {
    try {
      await db.connectDB();
    } catch (err) {
      return res.status(503).json({
        success: false,
        code: 'DATABASE_UNAVAILABLE',
        message:
          'MongoDB is not connected. Add your current IP to MongoDB Atlas Network Access (or start local MongoDB) and retry.',
      });
    }
  }
  return next();
});

app.use('/api/auth', authRoutes);
app.use('/api', teamPlayerRoutes);
app.use('/api/tournaments', tournamentRoutes);
app.use('/api', matchScoringRoutes);

// Clean page routes (extensionless aliases)
const frontendDir = path.join(__dirname, '..', 'frontend');
const pageAliases = {
  '/login': 'login.html',
  '/register': 'register.html',
  '/forgot-password': 'forgot-password.html',
  '/reset-password': 'reset-password.html',
  '/admin/dashboard': 'admin-dashboard.html',
  '/player/dashboard': 'player-dashboard.html',
  '/player/forgot-password': 'player-forgot-password.html',
  '/player/reset-password': 'player-reset-password.html',
};
Object.entries(pageAliases).forEach(([routePath, fileName]) => {
  app.get(routePath, (req, res) => {
    if (routePath.endsWith('reset-password')) {
      res.set('Referrer-Policy', 'no-referrer');
    }
    res.sendFile(path.join(frontendDir, fileName));
  });
});
app.get(['/player/login.html', '/admin/login.html'], (req, res) => {
  res.redirect('/login');
});

// Serve HTML5 frontend statically
app.use(express.static(frontendDir));

app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use(errorHandler);

module.exports = app;
