import { Router } from 'express';
import type { ApiEnv } from '../../lib/env.js';
import {
  asyncRoute,
  requireAuth,
  requirePermission,
  requireTradingReseller,
  type AuthResolver,
} from '../../middleware/access.js';
import { AppError } from '../../middleware/error.js';

function notOpen(name: string) {
  return asyncRoute(async () => {
    throw new AppError(409, 'CONFLICT', `${name} is not open yet`);
  });
}

/**
 * Stock and fulfillment writes. The permission check runs first, then the
 * active-reseller check. Later phases replace the "not open yet" handlers.
 */
export function tradingRouter(env: ApiEnv, resolveActor?: AuthResolver) {
  const router = Router();
  const auth = requireAuth(env, resolveActor);

  router.post(
    '/reservations',
    auth,
    requirePermission('reservation.create'),
    requireTradingReseller,
    notOpen('Reservations'),
  );
  router.post(
    '/purchases',
    auth,
    requirePermission('purchase.create'),
    requireTradingReseller,
    notOpen('Purchases'),
  );
  router.post(
    '/payments/checkout',
    auth,
    requirePermission('payment.checkout'),
    requireTradingReseller,
    notOpen('Checkout'),
  );
  router.post(
    '/fulfillment-requests',
    auth,
    requirePermission('fulfillment.create'),
    requireTradingReseller,
    notOpen('Fulfillment'),
  );

  return router;
}
