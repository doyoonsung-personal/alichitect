import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importBoothLead } from './lead-opener.ts';
import { sampleRecord } from './test-helpers.ts';
import { newSessionRecord } from '../store/reducer.ts';

const id = 'l_0123456789abcdef';
test('lead opener validates the ID before fetching and rejects inaccessible or malformed snapshots', async () => {
  const fresh = newSessionRecord('fresh', 50);
  for (const bad of ['../account', 'L_0123456789abcdef', 'l_ABCDEF0123456789', 'l_123', id + '/session'])
    await assert.rejects(importBoothLead(bad, fresh, 'en', async () => assert.fail('must not fetch')), /Invalid lead ID/);
  await assert.rejects(importBoothLead(id, fresh, 'en', async () => new Response(null, { status: 403 })), /unavailable/);
  for (const session of [null, {}, { id: 'x', title: 'bad', memory: {} }])
    await assert.rejects(importBoothLead(id, fresh, 'en', async () => Response.json({ id, contact: { email: 'a@example.com' }, session })), /Invalid lead snapshot/);
});
test('lead opener revives an independent saved copy, preserving conversation and repairing unfinished revisions', async () => {
  const original = sampleRecord(); original.revisions[0].status = 'streaming';
  for (const [contact, title] of [
    [{ email: 'a@example.com', name: 'Visitor', company: 'Example Co' }, 'Example Co'],
    [{ email: 'a@example.com', name: 'Visitor' }, 'Visitor'], [{ email: 'a@example.com' }, 'a@example.com'],
  ] as const) {
    const fresh = newSessionRecord('fresh-id', 50);
    const result = await importBoothLead(id, fresh, 'en', async (url, init) => {
      assert.equal(url, '/admin/api/booth-leads/' + id + '/session'); assert.equal(init?.cache, 'no-store');
      return Response.json({ id, contact, session: original, createdAt: 10, updatedAt: 20 });
    });
    assert.equal(result.id, 'fresh-id'); assert.equal(result.createdAt, 50);
    assert.equal(result.title, title + ' · booth lead');
    assert.equal(result.revisions[0].status, 'stopped'); assert.deepEqual(result.memory, original.memory);
    assert.equal(original.revisions[0].status, 'streaming');
  }
});
