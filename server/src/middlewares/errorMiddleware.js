import { ZodError } from 'zod';
import { isProduction } from '../config/env.js';

export const errorHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  if (err?.code === 'P2002') {
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'field';
    return res.status(409).json({
      message: `Duplicate value for unique ${target}`,
    });
  }

  if (err?.code === 'P2025') {
    return res.status(404).json({ message: 'Requested record not found' });
  }

  const statusCode = err.statusCode || 500;

  if (statusCode >= 500) {
    console.error(`[${req.id || 'no-request-id'}]`, err);
  }

  const message = statusCode >= 500
    ? 'Internal server error'
    : err.message || 'Request failed';

  res.status(statusCode).json({
    message,
    ...(req.id ? { requestId: req.id } : {}),
  });
};
