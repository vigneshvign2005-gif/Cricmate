const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config/env');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: config.corsAllowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (token) {
      try {
        socket.user = jwt.verify(token, config.jwt.secret);
      } catch {
        // Allow read-only match viewing or flag invalid token gracefully
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    socket.on('join-match', (matchId) => {
      if (matchId) socket.join(`match:${matchId}`);
    });
    socket.on('leave-match', (matchId) => {
      if (matchId) socket.leave(`match:${matchId}`);
    });
  });

  return io;
}

function emitLiveScorecard(matchId, scorecard) {
  if (io) {
    io.to(`match:${matchId}`).emit('scorecard:update', scorecard);
  }
}

module.exports = { initSocket, emitLiveScorecard };
