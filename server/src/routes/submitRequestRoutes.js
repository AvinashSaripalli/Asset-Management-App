import { Router } from 'express';
import { z } from 'zod';
import { protect } from '../middlewares/authMiddleware.js';
import { submitRequest } from '../services/submitRequestService.js';

const router = Router();

const submitSchema = z.object({
  assetId: z.string().trim().optional().nullable(),
  action: z.enum(['procure', 'return', 'repair', 'dispose']),
  amount: z.coerce.number().min(0).optional().nullable(),
  details: z.record(z.any()).optional().nullable(),
});

router.use(protect);

router.post('/', async (req, res, next) => {
  try {
    const parsed = submitSchema.parse(req.body);
    if (parsed.details && JSON.stringify(parsed.details).length > 4000) {
      return res.status(400).json({ message: 'Request details are too large' });
    }

    const { request } = await submitRequest({
      organizationId: req.organizationId,
      user: req.user,
      assetId: parsed.assetId || null,
      action: parsed.action,
      amount: parsed.amount ?? null,
      details: parsed.details || {},
      ipAddress: req.ip,
    });

    return res.status(202).json({
      requestId: request.id,
      status: request.status,
      request,
      message: `${request.subjectType} request submitted for approval.`,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
