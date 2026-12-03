import { Router } from 'express';
import { healthResponseSchema } from '@sa/contracts';
import { checkDatabase } from '../../lib/database-status.js';
import type { ApiEnv } from '../../lib/env.js';

export function healthRouter(env: ApiEnv) {
  const router = Router();
  router.get('/health', async (_req, res, next) => {
    try {
      const body = healthResponseSchema.parse({
        data: {
          status: 'ok',
          service: 'sa-reseller-api',
          database: await checkDatabase(env),
        },
      });
      res.json(body);
    } catch (error) {
      next(error);
    }
  });
  return router;
}
