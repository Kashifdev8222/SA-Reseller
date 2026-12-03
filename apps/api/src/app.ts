import cors from 'cors';
import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ApiEnv } from './lib/env.js';
import { errorMiddleware } from './middleware/error.js';
import { healthRouter } from './modules/health/routes.js';

const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');

export function createApp(env: ApiEnv) {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    cors({
      origin: env.corsOrigins,
      allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'],
    }),
  );
  app.use(express.json());
  app.use('/api/v1', healthRouter(env));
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
