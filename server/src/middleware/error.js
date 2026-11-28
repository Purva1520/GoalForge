import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export function notFoundHandler(req, res) {
  res
    .status(404)
    .json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` } });
}

export function errorHandler(err, req, res, _next) {
  let status = 500;
  let body = { code: 'INTERNAL', message: 'Something went wrong. Please try again.' };

  if (err instanceof AppError) {
    status = err.status;
    body = { code: err.code ?? 'ERROR', message: err.message, details: err.details };
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    body = { code: 'BAD_JSON', message: 'Request body is not valid JSON.' };
  } else if (err?.type === 'entity.too.large') {
    status = 413;
    body = { code: 'TOO_LARGE', message: 'Request body is too large.' };
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    body = {
      code: 'VALIDATION_ERROR',
      message: Object.values(err.errors)[0]?.message ?? 'Invalid data',
    };
  } else if (err instanceof mongoose.Error.CastError) {
    status = 404;
    body = { code: 'NOT_FOUND', message: 'Resource not found' };
  } else if (err?.code === 11000) {
    status = 409;
    body = { code: 'DUPLICATE', message: 'That record already exists.' };
  }

  if (status >= 500 && !env.isTest) {
    // Log the error without request bodies (which may contain passwords).
    console.error(`[error] ${req.method} ${req.path}:`, err?.stack ?? err);
  }
  res.status(status).json({ error: body });
}
