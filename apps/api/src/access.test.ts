import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { createApp } from './app.js';
import type { Actor } from './middleware/access.js';
import type { ApiEnv } from './lib/env.js';

const env: ApiEnv = {
  nodeEnv: 'test',
  port: 0,
  corsOrigins: ['http://localhost:5173'],
  supabaseUrl: null,
  supabaseServiceRoleKey: null,
  databaseUrl: null,
  stripeSecretKey: null,
  stripeWebhookSecret: null,
};

const resellerPermissions = [
  'catalog.read',
  'reservation.create',
  'reservation.read',
  'purchase.create',
  'purchase.read',
  'allocation.read',
  'fulfillment.create',
  'fulfillment.read',
  'pricing.quote',
  'payment.checkout',
  'payment.read',
  'invoice.read',
];

function reseller(status: Actor['reseller'] extends infer T ? (T extends { status: infer S } ? S : never) : never): Actor {
  return {
    profileId: '11111111-1111-4111-8111-111111111111',
    email: 'reseller@example.com',
    fullName: 'Ada Reseller',
    phone: null,
    profileStatus: 'active',
    roles: ['reseller'],
    permissions: resellerPermissions,
    reseller: {
      id: '22222222-2222-4222-8222-222222222222',
      status,
      businessName: 'Ada Goods',
      contactName: 'Ada Reseller',
      phone: null,
      brandName: null,
      brandingDetails: null,
    },
  };
}

const staff: Actor = {
  profileId: '33333333-3333-4333-8333-333333333333',
  email: 'warehouse@example.com',
  fullName: 'Warehouse',
  phone: null,
  profileStatus: 'active',
  roles: ['warehouse_staff'],
  permissions: ['warehouse.access', 'catalog.read', 'inventory.read', 'inventory.write'],
  reseller: null,
};

const actors = new Map<string, Actor>([
  ['pending', reseller('pending')],
  ['active', reseller('active')],
  ['staff', staff],
]);

const app = createApp(env, {
  resolveActor: async (token) => actors.get(token) ?? null,
});

async function withServer(run: (base: string) => Promise<void>) {
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}

async function get(base: string, path: string, token?: string) {
  return fetch(`${base}/api/v1${path}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

async function post(base: string, path: string, token?: string) {
  return fetch(`${base}/api/v1${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: '{}',
  });
}

test('a pending reseller cannot reserve stock', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/reservations', 'pending');
    const body = await response.json();
    assert.equal(response.status, 403);
    assert.equal(body.error.code, 'FORBIDDEN');
  });
});

test('an active reseller passes the trading check and must send a reservation', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/reservations', 'active');
    const body = await response.json();
    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });
});

test('a pending reseller cannot request fulfillment', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/fulfillment-requests', 'pending');
    const body = await response.json();
    assert.equal(response.status, 403);
    assert.equal(body.error.code, 'FORBIDDEN');
  });
});

test('an active reseller must send a fulfillment request', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/fulfillment-requests', 'active');
    const body = await response.json();
    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });
});

test('a reseller cannot save a delivery price', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/admin/charge-rules', 'active');
    const body = await response.json();
    assert.equal(response.status, 403);
    assert.equal(body.error.code, 'FORBIDDEN');
  });
});

test('warehouse staff cannot save a delivery price', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/admin/charge-rules', 'staff');
    assert.equal(response.status, 403);
  });
});

test('a reseller cannot move a fulfillment status', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/fulfillment-requests/00000000-0000-4000-8000-000000000001/transition', 'active');
    assert.equal(response.status, 403);
  });
});

test('a reseller cannot record a tracking number', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/fulfillment-requests/00000000-0000-4000-8000-000000000001/shipment', 'active');
    assert.equal(response.status, 403);
  });
});

test('warehouse staff cannot create a fulfillment request', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/fulfillment-requests', 'staff');
    assert.equal(response.status, 403);
  });
});

test('a provider event cannot allocate while payment is not configured', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/payments/provider-events');
    const body = await response.json();
    assert.equal(response.status, 409);
    assert.equal(body.error.code, 'NOT_CONFIGURED');
  });
});

test('a reseller cannot record a staff adjustment', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/admin/adjustments', 'active');
    assert.equal(response.status, 403);
  });
});

test('checkout stays closed until a payment provider is configured', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/payments/checkout', 'active');
    const body = await response.json();
    assert.equal(response.status, 409);
    assert.equal(body.error.code, 'NOT_CONFIGURED');
  });
});

test('a reseller token is rejected by the staff invitation route', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/admin/staff', 'active');
    const body = await response.json();
    assert.equal(response.status, 403);
    assert.equal(body.error.code, 'FORBIDDEN');
  });
});

test('a warehouse token is rejected by the staff invitation route', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/admin/staff', 'staff');
    assert.equal(response.status, 403);
  });
});

test('a stock adjustment without a reason is rejected', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/inventory/adjustments', 'staff');
    const body = await response.json();
    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });
});

test('a reseller cannot read the admin or warehouse reports', async () => {
  await withServer(async (base) => {
    const admin = await get(base, '/admin/reports/overview', 'active');
    const warehouse = await get(base, '/warehouse/reports/overview', 'active');
    const activity = await get(base, '/admin/activity', 'active');
    assert.equal(admin.status, 403);
    assert.equal(warehouse.status, 403);
    assert.equal(activity.status, 403);
  });
});

test('notices require a sign-in', async () => {
  await withServer(async (base) => {
    const response = await get(base, '/notifications');
    const body = await response.json();
    assert.equal(response.status, 401);
    assert.equal(body.error.code, 'UNAUTHENTICATED');
  });
});

test('a missing token is unauthenticated', async () => {
  await withServer(async (base) => {
    const response = await post(base, '/reservations');
    const body = await response.json();
    assert.equal(response.status, 401);
    assert.equal(body.error.code, 'UNAUTHENTICATED');
  });
});
