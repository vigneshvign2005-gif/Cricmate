const { AppError } = require('../utils/errors');

function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      details: err.details || undefined,
    });
  }

  // MongoDB / Mongoose connection errors
  if (
    err.name === 'MongooseServerSelectionError' ||
    err.name === 'MongoServerSelectionError' ||
    err.name === 'MongoNetworkError' ||
    err.code === 'ECONNREFUSED'
  ) {
    console.error('[DB ERROR]', err.name, err.message);
    return res.status(503).json({
      success: false,
      code: 'DATABASE_UNAVAILABLE',
      message: 'MongoDB connection unavailable. Ensure MongoDB is running and MONGODB_URI is configured.',
    });
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      code: 'CONFLICT',
      message: 'Duplicate record conflicts with existing data.',
    });
  }

  // Mongoose validation or invalid ObjectId cast
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      code: 'BAD_REQUEST',
      message: err.name === 'CastError' ? `Invalid identifier: ${err.value}` : err.message,
    });
  }

  console.error('[UNHANDLED ERROR]', err);
  return res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
}

module.exports = errorHandler;
