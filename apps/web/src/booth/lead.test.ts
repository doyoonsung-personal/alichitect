import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOTH_CONSENT_VERSION, BOOTH_LEADS_PATH, checkLeadSession, LEAD_LIMITS } from '@ali/core/booth.ts';
import { createSessionStore, STORAGE_KEY } from '../store/sessions.ts';
import { leadTransition, hasLeadDiagram } from './lead-state.ts';
import { createUpdateScheduler } from './scheduler.ts';
import { contactError, createLeadRequest, requestSizeError, updateLeadRequest } from './lead-request.ts';
import { createLeadClient } from './lead-client.ts';
import { fakeClock, memoryStorage, sampleRecord, settle } from './test-helpers.ts';

test('lead prompt waits for committed cloud/workflow content and appears only once per visit', () => {
  const record = sampleRecord();
  assert.equal(hasLeadDiagram({ ...record, revisions: [] }), false);
  assert.equal(hasLeadDiagram(record), true);
  const workflow = { ...record, memory: { ...record.memory, graph: { ...record.memory.graph, nodes: {} },
    workflow: { nodes: { task: { id: 'task', kind: 'act' as const, label: 'Task' } }, edges: {}, groups: {} } } };
  assert.equal(hasLeadDiagram(workflow), true);
  assert.equal(hasLeadDiagram({ ...workflow, memory: { ...workflow.memory, workflow: undefined } }), false);
  assert.equal(leadTransition('hidden', 'diagram'), 'prompt');
  assert.equal(leadTransition('prompt', 'close'), 'minimized');
  assert.equal(leadTransition('minimized', 'diagram'), 'minimized');
  assert.equal(leadTransition('minimized', 'open'), 'form');
  assert.equal(leadTransition('form', 'send'), 'sending');
  assert.equal(leadTransition('sending', 'failure'), 'form');
  assert.equal(leadTransition('sending', 'success'), 'sent');
  assert.equal(leadTransition('sent', 'open', true), 'form');
  assert.equal(leadTransition('form', 'close', true), 'sent');
  assert.equal(leadTransition('sent', 'reset', true), 'hidden');
});

test('lead requests carry exactly the saved SessionRecord, language and consent version', () => {
  const storage = memoryStorage();
  const sessions = createSessionStore(storage);
  const record = sampleRecord();
  sessions.save(record);
  const body = createLeadRequest(record, { email: 'visitor@example.com' }, 'ko', true);
  assert.equal(body.session, record);
  assert.deepEqual(JSON.parse(JSON.stringify(body.session)), JSON.parse(storage.getItem(STORAGE_KEY)!).sessions[0]);
  assert.equal(checkLeadSession(body.session).ok, true);
  assert.deepEqual(body.consent, { accepted: true, version: BOOTH_CONSENT_VERSION, marketing: true });
  assert.equal(body.lang, 'ko');
  assert.deepEqual(updateLeadRequest(record, 'fixture-token', body.contact), { token: 'fixture-token', session: record, contact: body.contact });
  assert.equal(requestSizeError(body), null);
  assert.equal(requestSizeError(createLeadRequest({ ...record, title: 'x'.repeat(LEAD_LIMITS.sessionBytes) }, body.contact, 'en', false)), 'session');
});

test('contact validation bounds email and optional fields and requires explicit service consent', () => {
  assert.equal(contactError({ email: 'bad' }, true), 'email');
  assert.equal(contactError({ email: ' a@example.com ' }, true), null);
  assert.equal(contactError({ email: 'a@example.com', phone: 'letters' }, true), 'phone');
  assert.equal(contactError({ email: 'a@example.com', name: 'x'.repeat(101) }, true), 'name');
  assert.equal(contactError({ email: 'a@example.com' }, false), 'consent');
});

test('updates debounce to the newest commit, serialize requests, and retry network failures once', async () => {
  const clock = fakeClock(), sent: number[] = [];
  let attempts = 0;
  const scheduler = createUpdateScheduler(clock, async (value: number) => {
    sent.push(value); if (++attempts <= 2) throw new TypeError('offline'); return 200;
  });
  scheduler.schedule(1); await clock.advance(1500); scheduler.schedule(2);
  await clock.advance(1999); assert.deepEqual(sent, []);
  await clock.advance(1); assert.deepEqual(sent, [2]);
  await clock.advance(2000); assert.deepEqual(sent, [2, 2]);
  await clock.advance(10000); assert.deepEqual(sent, [2, 2]);
  scheduler.schedule(3); await clock.advance(2000); assert.deepEqual(sent, [2, 2, 3]);
});

for (const code of [403, 409, 410]) test('updates stop permanently on ' + code + ' until a visit reset', async () => {
  const clock = fakeClock(); let calls = 0;
  const scheduler = createUpdateScheduler(clock, async (_value: number) => { calls++; return code; });
  scheduler.schedule(1); await clock.advance(2000);
  scheduler.schedule(2); await clock.advance(6000);
  assert.equal(calls, 1); assert.equal(scheduler.isStopped(), true);
  scheduler.reset(); scheduler.schedule(3); await clock.advance(2000); assert.equal(calls, 2);
});

test('reset clears debounce and aborts in-flight updates without retrying stale work', async () => {
  const clock = fakeClock(); let calls = 0; let signal: AbortSignal | undefined; let reject!: (e: Error) => void;
  const scheduler = createUpdateScheduler(clock, async (_value: number, s) => {
    calls++; signal = s; return new Promise<number>((_resolve, rej) => { reject = rej; });
  });
  scheduler.schedule(1); scheduler.reset(); await clock.advance(2000); assert.equal(calls, 0);
  scheduler.schedule(2); await clock.advance(2000); scheduler.reset();
  assert.equal(signal?.aborted, true); reject(new Error('old failure')); await settle();
  await clock.advance(2000); assert.equal(calls, 1); assert.equal(clock.count(), 0);
});

function clientSetup(response: (url: string, body: any, signal: AbortSignal) => Response | Promise<Response>) {
  const clock = fakeClock(); let record = sampleRecord(); let locked = 0;
  const client = createLeadClient({ ...clock, session: () => record, lang: () => 'zh', locked: () => { locked++; },
    fetchImpl: (async (url, init) => response(String(url), JSON.parse(String(init?.body)), init!.signal as AbortSignal)) as typeof fetch });
  client.commit(record); client.open();
  return { clock, client, locked: () => locked, next: () => { record = { ...record, updatedAt: record.updatedAt + 1 }; client.commit(record); } };
}
const created = () => Response.json({ id: 'l_0123456789abcdef', token: 'fixture-only-token', createdAt: 1 }, { status: 201 });

test('create, subsequent commits and contact corrections reuse the lead ID/token and saved record', async () => {
  const requests: any[] = [];
  const a = clientSetup((url, body) => { requests.push({ url, body }); return url === BOOTH_LEADS_PATH ? created() : Response.json({ ok: true }); });
  await a.client.submit({ email: 'a@example.com' }, true, false);
  assert.equal(a.client.getState().phase, 'sent');
  assert.equal(requests[0].body.lang, 'zh');
  a.next(); a.next(); await a.clock.advance(2000);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].url, BOOTH_LEADS_PATH + '/l_0123456789abcdef');
  assert.equal(requests[1].body.token, 'fixture-only-token');
  assert.equal(requests[1].body.session.updatedAt, 12);
  a.client.open(); await a.client.submit({ email: 'corrected@example.com' }, true, false);
  assert.equal(requests[2].body.contact.email, 'corrected@example.com');
  assert.equal(requests[2].body.session.id, requests[0].body.session.id);
  a.client.reset(); a.next(); await a.clock.advance(2000); assert.equal(requests.length, 3);
});

test('lead reset ignores late successful creates and clears busy state', async () => {
  let resolve!: (r: Response) => void; let signal!: AbortSignal;
  const a = clientSetup((_url, _body, s) => { signal = s; return new Promise(r => { resolve = r; }); });
  const sent = a.client.submit({ email: 'a@example.com' }, true, false);
  assert.equal(a.client.getState().sending, true); a.client.reset();
  assert.equal(signal.aborted, true); resolve(created()); await sent;
  assert.deepEqual(a.client.getState(), { phase: 'hidden', sending: false, sent: false, stopped: false, error: null });
});

for (const status of [400, 429, 500, 401, 403, 409, 410]) test('lead handles HTTP ' + status + ' without losing the visit', async () => {
  const a = clientSetup(() => Response.json({ error: status === 401 ? 'booth-locked' : 'lead-invalid', field: 'phone' }, { status }));
  await a.client.submit({ email: 'a@example.com' }, true, false);
  assert.equal(a.client.getState().sending, false);
  assert.equal(a.client.getState().phase, 'form');
  assert.equal(a.client.getState().error?.kind, status === 400 ? 'field' : status === 401 ? 'locked' : [403, 409, 410].includes(status) ? 'closed' : 'retry');
  assert.equal(a.locked(), status === 401 ? 1 : 0);
});


test('only one snapshot update is in flight and new commits coalesce while it runs', async () => {
  const clock = fakeClock(), sent: number[] = []; let resolve!: (status: number) => void;
  const scheduler = createUpdateScheduler(clock, async (value: number) => { sent.push(value); return new Promise<number>(r => { resolve = r; }); });
  scheduler.schedule(1); await clock.advance(2000);
  scheduler.schedule(2); scheduler.schedule(3); await clock.advance(6000); assert.deepEqual(sent, [1]);
  resolve(200); await settle(); await clock.advance(2000); assert.deepEqual(sent, [1, 3]);
  resolve(200); await settle(); scheduler.stop();
});
test('a late error body from the previous visitor cannot navigate or change the next visit', async () => {
  let finish!: (data: unknown) => void;
  const response = new Response(null, { status: 401 });
  response.json = () => new Promise(resolve => { finish = resolve; });
  const a = clientSetup(() => response);
  const submit = a.client.submit({ email:'a@example.com' }, true, false);
  await settle(); a.client.reset(); finish({ error: 'booth-locked' }); await submit;
  assert.equal(a.locked(), 0); assert.equal(a.client.getState().phase, 'hidden');
});
test('background update failure leaves actionable retry feedback and a terminal error blocks corrections', async () => {
  let code = 429;
  const a = clientSetup(url => url === BOOTH_LEADS_PATH ? created() : Response.json({ error:'test' }, {status:code}));
  await a.client.submit({ email:'a@example.com' }, true, false); a.next(); await a.clock.advance(2000);
  assert.equal(a.client.getState().error?.kind, 'retry');
  code = 410; a.next(); await a.clock.advance(2000);
  assert.equal(a.client.getState().stopped, true); assert.equal(a.client.getState().error?.kind, 'closed');
  a.client.open(); await a.client.submit({ email:'b@example.com' }, true, false);
  assert.equal(a.client.getState().error?.kind, 'closed');
});
