import { ZodError } from 'zod';
import { isProduction } from '../config/env.js';

function uniqueFieldMessage(target) {
  const raw = Array.isArray(target) ? target.join(',') : String(target || '');
  const lower = raw.toLowerCase();

  if (lower.includes('tagnumber')) return 'Tag number is already in use in this organization.';
  if (lower.includes('serialnumber')) return 'Serial number is already registered in this organization.';
  if (lower.includes('assetcode')) return 'Asset code already exists in this organization.';
  if (lower.includes('email')) return 'An account with this email already exists.';
  if (lower.includes('organizationid,name')) return 'An approval policy with this name already exists.';
  if (lower.includes('code')) return 'A record with this code already exists in this organization.';

  return 'A record with these details already exists.';
}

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
    return res.status(409).json({ message: uniqueFieldMessage(err.meta?.target) });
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
