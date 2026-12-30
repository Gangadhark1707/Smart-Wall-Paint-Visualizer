const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const fs = require('fs');

function notFoundHandler(req, res, next) {
  next(new ApiError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred';
  let details = err.details;

  if (req.file?.path) {
    try {
      fs.unlinkSync(req.file.path);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.error('[UploadCleanup] Failed to remove temporary file:', error.message);
      }
    }
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 400;
    code = 'FILE_TOO_LARGE';
    message = 'Room image must be 10 MB or smaller';
  } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    statusCode = 400;
    code = 'INVALID_UPLOAD_FIELD';
    message = 'Expected one room image upload';
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    code = 'UPLOAD_ERROR';
    message = 'The room image upload could not be processed';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Database validation failed';
    details = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message
    }));
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid identifier for field '${err.path}'`;
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_RESOURCE';
    const fields = Object.keys(err.keyPattern || {});
    message = fields.length > 0
      ? `A record with this ${fields.join(', ')} already exists`
      : 'Duplicate resource conflict';
  }

  if (statusCode >= 500 && env.NODE_ENV === 'production') {
    message = 'Internal server error';
    details = undefined;
  }
if (statusCode >= 500) {
  console.error('[ServerError]', {
    name: err.name,
    message: err.message,
    stack: err.stack
  });
}
  const payload = {
    success: false,
    error: {
      code,
      message
    }
  };

  if (details !== undefined) {
    payload.error.details = details;
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler
};
