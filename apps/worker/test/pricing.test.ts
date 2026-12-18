import assert from 'node:assert/strict';
import { test } from 'node:test';
import { turnsToday } from '../src/db.ts';
import { call, makeEnv, req, signIn } from './helpers.ts';

test('the hosted pricing endpoint is retired and spends no allowance', async t => {
  const env = makeEnv();
  const { user, cookie } = await signIn(env, 'approved@example.com', { status: 'approved' });
  const fetch = t.mock.method(globalThis, 'fetch', async () => assert.fail('the retired route cannot call the model'));
  const response = await call(env, req('/api/pricing', { method: 'POST', cookie, type: 'application/json', body: '{}' }));
  assert.equal(response.status, 404);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(await turnsToday(env.DB, user.id, Date.now()), 0);
});
