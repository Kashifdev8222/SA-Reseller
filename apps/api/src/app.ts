import cors from 'cors';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ApiEnv } from './lib/env.js';
import type { AuthResolver } from './middleware/access.js';
import { errorMiddleware } from './middleware/error.js';
import { catalogRouter } from './modules/catalog/routes.js';
import { handleStripeEvent } from './modules/finance/stripe.js';
import { financeRouter } from './modules/finance/routes.js';
import { fulfillmentRouter } from './modules/fulfillment/routes.js';
import { healthRouter } from './modules/health/routes.js';
import { identityRouter } from './modules/identity/routes.js';
import { inventoryRouter } from './modules/inventory/routes.js';
import { platformRouter } from './modules/platform/routes.js';
import { shippingRouter } from './modules/shipping/routes.js';
import { tradingRouter } from './modules/trading/routes.js';

export type AppOptions = {
  resolveActor?: AuthResolver;
};

const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');

export function createApp(env: ApiEnv, options: AppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const requestId = randomUUID();
    res.setHeader('X-Request-Id', requestId);
    const started = Date.now();
    res.on('finish', () => {
      console.log(
        JSON.stringify({
          requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          ms: Date.now() - started,
        }),
      );
    });
    next();
  });
  app.use(
    cors({
      origin(origin, callback) {
        const local = Boolean(origin && /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin));
        callback(null, !origin || local || env.corsOrigins.includes(origin));
      },
      allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'],
    }),
  );
  app.post('/api/v1/payments/provider-events', express.raw({ type: 'application/json' }), (req, res, next) => {
    handleStripeEvent(env, req, res).catch(next);
  });
  app.use(express.json());
  app.use('/api/v1', healthRouter(env));
  app.use('/api/v1', identityRouter(env, options.resolveActor));
  app.use('/api/v1', catalogRouter(env, options.resolveActor));
  app.use('/api/v1', inventoryRouter(env, options.resolveActor));
  app.use('/api/v1', tradingRouter(env, options.resolveActor));
  app.use('/api/v1', fulfillmentRouter(env, options.resolveActor));
  app.use('/api/v1', shippingRouter(env, options.resolveActor));
  app.use('/api/v1', financeRouter(env, options.resolveActor));
  app.use('/api/v1', platformRouter(env, options.resolveActor));
  app.use(errorMiddleware);

  if (existsSync(webDist)) {
    app.use(express.static(webDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  return app;
}
