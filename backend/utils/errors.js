class AppError extends Error {
  constructor(statusCode, message, code = 'APP_ERROR', details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

const badRequest = (msg, details = null) => new AppError(400, msg, 'BAD_REQUEST', details);
const unauthorized = (msg = 'Authentication required') => new AppError(401, msg, 'UNAUTHORIZED');
const forbidden = (msg = 'Access denied: insufficient permissions') =>
  new AppError(403, msg, 'FORBIDDEN');
const notFound = (msg = 'Resource not found') => new AppError(404, msg, 'NOT_FOUND');
const conflict = (msg = 'Conflict with existing record') => new AppError(409, msg, 'CONFLICT');

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict };
