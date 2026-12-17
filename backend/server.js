const http = require('http');
const config = require('./config/env');
const db = require('./config/db');
const app = require('./app');
const { initSocket } = require('./sockets/liveSocket');
const { validateEmailConfig } = require('./utils/emailService');

const server = http.createServer(app);
initSocket(server);

async function start() {
  const emailCheck = validateEmailConfig();
  if (!emailCheck.configured) {
    console.warn(emailCheck.message);
  } else {
    console.log(emailCheck.message);
  }

  try {
    await db.connectDB();
    console.log(`[CricMate] Connected to MongoDB: "${config.mongoUri}"`);
  } catch (err) {
    console.error('[CricMate] MongoDB startup warning:', err.message);
    console.error('[CricMate] Ensure MongoDB is running and MONGODB_URI is set in backend/.env');
  }

  server.listen(config.port, () => {
    console.log(`[CricMate] Express API + Socket.IO + Frontend listening on http://localhost:${config.port}`);
  });

  server.on('error', (err) => {
    console.error('[CricMate] Server startup error:', err.message);
    process.exit(1);
  });
}

start();
