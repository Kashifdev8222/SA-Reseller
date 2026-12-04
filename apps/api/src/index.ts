import { config } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { loadEnv } from './lib/env.js';
import { releaseExpiredPaymentHolds, releaseExpiredReservations } from './lib/jobs.js';

const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
config({ path: path.resolve(packageDir, '../../.env') });
config({ path: path.join(packageDir, '.env'), override: true });

const env = loadEnv();
const app = createApp(env);

app.listen(env.port, () => {
  console.log(`SA Reseller API listening on ${env.port}`);
});

const releaseTimer = setInterval(() => {
  releaseExpiredReservations(env).catch((error) => {
    console.error('Reservation release failed', error);
  });
  releaseExpiredPaymentHolds(env).catch((error) => {
    console.error('Checkout hold release failed', error);
  });
}, 60_000);
releaseTimer.unref();
releaseExpiredReservations(env).catch(() => {});
releaseExpiredPaymentHolds(env).catch(() => {});
