// Buying a plan by UPI, over HTTP: Super Admin sets the UPI ID, customer uploads a screenshot, Super Admin approves.
// Uses a throw-away JSON store in a temp folder - never the real database.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'upi-'));
process.env.MONGO_URI = '';
process.env.DATA_DIR = dir;

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
let server; let base; let closeDb; let db; let pro; let sa; let user; let other;

const call = async (token, method, url, body) => {
  const res = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
};
const request = (b) => call(user, 'POST', '/account/subscription/request', { planId: pro._id, ...b });

before(async () => {
  const dbm = await import('../src/db/index.js');
  ({ closeDb, db } = dbm);
  await dbm.initDb();
  const { signToken } = await import('../src/auth/crypto.js');
  const { seedPlans } = await import('../src/billing/plans.js');
  const express = (await import('express')).default;
  await seedPlans();
  pro = await db.plans.findOne({ code: 'pro' });
  const add = async (email, role, scope) => signToken({ sub: (await db.users.insert({ email, role, status: 'active', tokenVersion: 0 }))._id, v: 0, scope }, 3600);
  sa = await add('boss', 'superadmin', 'superadmin');
  user = await add('customer', 'user');
  other = await add('other', 'user');
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use((await import('../src/routes/superadmin.js')).default);
  app.use((await import('../src/routes/auth.js')).default);
  await new Promise((ok) => { server = app.listen(0, '127.0.0.1', ok); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.closeAllConnections();
  server.close();
  await closeDb();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('Without UPI details a plan can still be requested the old way', async () => {
  assert.equal((await call(user, 'GET', `/account/subscription/payment/${pro._id}`)).body.required, false);
  assert.equal((await request()).status, 200);
  await call(user, 'DELETE', '/account/subscription/request');
});

test('Only the Super Admin can set UPI details, and they are validated', async () => {
  assert.notEqual((await call(user, 'PUT', '/superadmin/upi', { upiId: 'thief@bank' })).status, 200);
  assert.equal((await call(sa, 'PUT', '/superadmin/upi', { upiId: 'not a upi' })).status, 400);
  assert.equal((await call(sa, 'PUT', '/superadmin/upi', { qrImage: 'data:image/svg+xml;base64,AAAA' })).status, 400);
  assert.equal((await call(sa, 'PUT', '/superadmin/upi', { upiId: 'shop@okaxis', payeeName: 'Shop', qrImage: PNG })).status, 200);
  const info = (await call(user, 'GET', `/account/subscription/payment/${pro._id}`)).body;
  assert.deepEqual([info.required, info.amount, info.upiId, info.qrImage], [true, 999, 'shop@okaxis', PNG]);
});

test('A real image is required, and withdrawing deletes it', async () => {
  assert.equal((await request()).status, 400);
  assert.equal((await request({ screenshot: `data:image/png;base64,${Buffer.from('<script>').toString('base64')}` })).status, 400);
  assert.equal((await request({ screenshot: PNG })).status, 200);
  assert.equal((await request({ screenshot: PNG })).status, 400); // one pending request at a time
  await call(user, 'DELETE', '/account/subscription/request');
  assert.equal(await db.paymentProofs.count({}), 0);
});

test('Super Admin sees the screenshot; the plan starts only after approval', async () => {
  const sub = (await request({ screenshot: PNG, utr: '4123 4567 8901' })).body;
  const row = (await call(sa, 'GET', '/superadmin/subscriptions?status=pending')).body[0];
  assert.equal(row.utr, '412345678901');
  assert.equal(row.image, undefined);
  assert.equal((await call(sa, 'GET', `/superadmin/subscriptions/${sub._id}/screenshot`)).body.image, PNG);
  assert.notEqual((await call(other, 'GET', `/superadmin/subscriptions/${sub._id}/screenshot`)).status, 200);
  assert.equal((await call(user, 'GET', '/account/subscription')).body.plan.code, 'free');
  assert.notEqual((await call(user, 'POST', `/superadmin/subscriptions/${sub._id}/approve`)).status, 200);
  assert.equal((await call(sa, 'POST', `/superadmin/subscriptions/${sub._id}/approve`, { amount: 999 })).status, 200);
  assert.equal((await call(user, 'GET', '/account/subscription')).body.plan.code, 'pro');
  const pay = await db.payments.findOne({});
  assert.deepEqual([pay.amount, pay.method, pay.note], [999, 'upi', 'Txn ID 412345678901']);
});
