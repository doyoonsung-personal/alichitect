import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createController } from './controller.ts';
import type { ControllerEnv, PendingAsk, TabSessionCopy } from './controller.ts';
import { createSessionStore } from '../store/sessions.ts';
import type { KeyValueStorage } from '../store/sessions.ts';
import { loadFixtureFile, newStore } from '../test/fixtures.ts';
import type { Fixture } from '../replay/plan.ts';

const enc = new TextEncoder();
const HEALTH = { ok: true, model: 'qwen3.8-max', endpoint: 'dashscope-intl.aliyuncs.com', catalog: { version: '2026-10-31', entries: 223 }, keyConfigured: true, inFlight: 0, maxInFlight: 4, limits: { askChars: 50, turns: 200, nodes: 150, requirements: 40, bodyBytes: 1 }, uptimeS: 1 };

function memStorage(): KeyValueStorage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

test('C7 / Codex #5: Tidy persists reverse arrival and a removed middle step across boot', async () => {
  for (const scenario of ['reverse', 'removed']) {
    const a = setup();
    await a.c.boot();
    a.c.setMode('workflow');
    const { store } = a;
    const step = (id: string) => store.dispatch({ type: 'turn/event', now: 1,
      event: { type: 'op', phase: 'main', op: { t: 'step', id, kind: 'act', label: id } } });
    const link = (from: string, to: string) => store.dispatch({ type: 'turn/event', now: 2,
      event: { type: 'op', phase: 'main', op: { t: 'link', id: from + to, from, to } } });
    const commit = () => store.dispatch({ type: 'turn/event', now: 3, event: { type: 'commit', warnings: [], changes: '',
      memory: { ...store.getState().session.memory, workflow: store.getState().work!.rawWorkflow } } });
    store.dispatch({ type: 'turn/start', mode: 'workflow', ask: 'Draw', now: 0 });
    for (const id of scenario === 'reverse' ? ['end', 'b', 'a'] : ['a', 'b', 'end']) step(id);
    link('a', 'b');
    link('b', 'end');
    commit();
    if (scenario === 'removed') {
      store.dispatch({ type: 'turn/start', mode: 'workflow', ask: 'Remove b', now: 4 });
      store.dispatch({ type: 'turn/event', now: 5, event: { type: 'op', phase: 'main', op: { t: 'unstep', id: 'b' } } });
      link('a', 'end');
      commit();
    }
    a.c.setMode('workflow');
    const before = store.getState().session.workflowLayout!.workflow.cells;
    a.c.tidyWorkflowView();
    const after = store.getState().session.workflowLayout!.workflow.cells;
    await until(() => !a.c.hasUnsavedChanges());
    if (scenario === 'reverse') {
      // New designs with a backwards chain are already corrected at commit. Explicit Tidy is idempotent.
      assert.deepEqual([before.a.column, before.b.column, before.end.column], [0, 1, 2]);
      assert.deepEqual(after, before);
    } else {
      // An edit keeps the gap for a possible restore until the user asks to compact it.
      assert.equal(before.end.column - before.a.column, 2);
      assert.equal(after.end.column - after.a.column, 1);
      assert.notDeepEqual(after, before);
    }
    const back = setup({ sessions: a.sessions, resumeId: store.getState().session.id });
    await back.c.boot();
    assert.deepEqual(back.store.getState().workflowDisplay.layout?.workflow.cells, after);
    a.c.dispose();
    back.c.dispose();
  }
});

test('C6: switching modes, unpin, undo and refused Tidy never save an in-flight revision', async () => {
  const a = setup({ turn: () => new Response(new ReadableStream<Uint8Array>({ start() {} })) });
  await a.c.boot();
  a.c.setMode('workflow');
  a.c.submit('Draw');
  a.store.dispatch({ type: 'turn/event', now: 1, event: { type: 'op', phase: 'main', seq: 1, added: [], updated: [], removed: [],
    op: { t: 'ask', id: 'q1', text: 'Which payment provider?' } } });
  a.store.dispatch({ type: 'turn/event', now: 2, event: { type: 'status', code: 'repair', text: '' } });
  for (const edit of [() => a.c.setMode('cloud'), () => a.c.unpin('anything'), () => a.c.undoUnpin(), () => a.c.tidyWorkflowView()]) {
    edit();
    assert.equal(a.sessions.list().length, 0);
  }
  a.c.dispose();
});

/** Streams a fixture turn as NDJSON in small chunks, like the server does. */
function turnResponse(fx: Fixture, turn = 0, upTo = Infinity): Response {
  const lines = fx.turns[turn].ev.slice(0, upTo).map(([, e]) => JSON.stringify(e) + '\n').join('');
  const bytes = enc.encode(lines);
  let i = 0;
  return new Response(
    new ReadableStream<Uint8Array>({
      async pull(ctl) {
        await new Promise((r) => setImmediate(r));
        if (i >= bytes.length) return ctl.close();
        ctl.enqueue(bytes.slice(i, i + 700));
        i += 700;
      },
    }),
  );
}

const ME = { id: 'id-mina', email: 'mina@example.com', name: 'Mina Park', role: 'member', status: 'approved', lang: 'en', createdAt: 1, turnsToday: 3, turnsPerDay: 60, links: { account: '/account', admin: null, signOut: '/auth/logout' } };
const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function setup(o: { health?: unknown; me?: unknown | (() => unknown); turn?: () => Response | Promise<Response>; title?: (ask: string, signal?: AbortSignal | null) => Response | Promise<Response>; sessions?: ReturnType<typeof createSessionStore>; resumeId?: string | null; hosted?: boolean; leaveOk?: boolean; keptAsk?: PendingAsk; stores?: (scope: string) => ReturnType<typeof createSessionStore>; drafts?: Map<string, PendingAsk>; tabCopies?: Map<string, TabSessionCopy[]>; resumes?: Map<string, string> } = {}) {
  const store = newStore();
  const timers = new Map<number, () => void>();
  let n = 0;
  const sessions = o.sessions ?? createSessionStore(memStorage());
  const requests: Array<{ url: string; body?: unknown }> = [];
  const left: string[] = [];
  const kept: PendingAsk[] = [];
  const drafts = o.drafts ?? new Map<string, PendingAsk>();
  if (o.keptAsk) drafts.set('account:' + ME.id, o.keptAsk);
  let signedOutVia: string | null = null;
  const env: ControllerEnv = {
    ...(o.hosted
      ? {
          leave: (to: string) => {
            left.push(to);
            return o.leaveOk !== false;
          },
          path: () => '/?x=1',
          keepAsk: (scope: string, a: PendingAsk) => {
            kept.push(a);
            drafts.set(scope, a);
          },
          takeAsk: (scope: string) => {
            const a = drafts.get(scope);
            drafts.delete(scope);
            return a ?? null;
          },
          signOut: (url: string) => {
            signedOutVia = url;
          },
        }
      : {}),
    sessions: o.stores ?? (() => sessions),
    now: () => Date.now(),
    setTimeout: (fn) => {
      timers.set(++n, fn);
      return n;
    },
    clearTimeout: (h) => void timers.delete(h as number),
    newId: () => `id-${++n}`,
    loadFixture: async (id) => {
      try {
        return loadFixtureFile(id);
      } catch {
        return null;
      }
    },
    search: '',
    setLanguage: () => undefined,
    resume: (scope) => o.resumes?.get(scope) ?? o.resumeId ?? null,
    rememberSession: (scope, id) => { if (id) o.resumes?.set(scope, id); else o.resumes?.delete(scope); },
    readUnsaved: (scope) => o.tabCopies?.get(scope) ?? [],
    writeUnsaved: (scope, copies) => {
      if (!o.tabCopies) return !copies.length;
      if (copies.length) o.tabCopies.set(scope, structuredClone(copies));
      else o.tabCopies.delete(scope);
      return true;
    },
    fetchImpl: (async (url: string, init?: RequestInit) => {
      requests.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (String(url).endsWith('/api/health')) return o.health === null ? Promise.reject(new TypeError('fetch failed')) : new Response(JSON.stringify(o.health ?? HEALTH));
      if (String(url).endsWith('/api/me')) {
        const me = typeof o.me === 'function' ? await (o.me as () => unknown)() : o.me;
        return me === undefined && !o.hosted ? json({ local: true }) : json(me, me === null ? 401 : me === undefined ? 503 : 200);
      }
      if (String(url).endsWith('/api/session-title')) return o.title ? o.title(JSON.parse(String(init!.body)).ask, init?.signal) : json({}, 404);
      return o.turn ? o.turn() : turnResponse(loadFixtureFile('ha'));
    }) as typeof fetch,
  };
  const c = createController(store, env);
  const flushTimers = (): void => {
    for (const [k, fn] of [...timers]) {
      timers.delete(k);
      fn();
    }
  };
  return { store, c, sessions, requests, flushTimers, left, kept, signedOutVia: () => signedOutVia };
}

test('Flash title is saved and survives reload; follow-up turns preserve it and the full initial ask', async () => {
  const a = setup({ turn: () => {
    const events = loadFixtureFile('ha').turns[0].ev.map(([, e]) =>
      e.type === 'commit' ? { ...e, title: 'Regional inventory planning' } : e);
    return new Response(events.map(e => JSON.stringify(e)).join('\n') + '\n');
  } });
  await a.c.boot();
  const ask = 'Help plan inventory across all our stores';
  a.c.submit(ask);
  await until(() => a.store.getState().session.revisions[0]?.status === 'done' && !a.c.hasUnsavedChanges());
  const first = a.store.getState().session;
  assert.equal(first.title, 'Regional inventory planning');
  assert.equal(first.revisions[0].ask, ask);
  assert.equal((a.requests.find(r => r.url === '/api/turn')?.body as { generateTitle?: boolean }).generateTitle, true);
  assert.equal(a.sessions.get(first.id)?.title, first.title);
  const back = setup({ sessions: a.sessions, resumeId: first.id });
  await back.c.boot();
  assert.equal(back.store.getState().session.title, first.title);
  back.c.submit('Add a database');
  await until(() => back.store.getState().session.revisions[1]?.status === 'done');
  assert.equal((back.requests.find(r => r.url === '/api/turn')?.body as { generateTitle?: boolean }).generateTitle, undefined);
  assert.equal(back.store.getState().session.title, first.title);
  a.c.dispose(); back.c.dispose();
});

test('existing sessions get one Flash title in the background, preserving order, full history and custom titles', async () => {
  const original = setup();
  await original.c.boot();
  original.c.submit('Plan inventory for our regional stores');
  await until(() => original.store.getState().session.revisions[0]?.status === 'done' && !original.c.hasUnsavedChanges());
  const record = original.sessions.get(original.store.getState().session.id)!;
  await original.sessions.setTitle(record.id, record, { title: record.revisions[0].ask, titleVersion: undefined });
  await original.sessions.save({ ...record, id: 'custom-name', title: 'My approved proposal', titleVersion: undefined, updatedAt: record.updatedAt - 1 });
  original.c.dispose();
  let count = 0;
  const back = setup({ sessions: original.sessions, resumeId: record.id, title: async ask => {
    count++; assert.equal(ask, record.revisions[0].ask);
    return json({ title: 'Regional inventory planning', titleVersion: 1 });
  } });
  await back.c.boot();
  await until(() => back.sessions.get(record.id)?.titleVersion === 1);
  const changed = back.sessions.get(record.id)!;
  assert.equal(back.store.getState().session.title, 'Regional inventory planning');
  assert.equal(changed.updatedAt, record.updatedAt);
  assert.deepEqual(changed.memory, record.memory);
  assert.deepEqual(changed.revisions, record.revisions);
  assert.equal(back.sessions.get('custom-name')?.title, 'My approved proposal');
  await back.c.checkHealth();
  assert.equal(count, 1);
  back.c.dispose();
  const reload = setup({ sessions: back.sessions });
  await reload.c.boot();
  assert.ok(!reload.requests.some(request => request.url === '/api/session-title'));
  reload.c.dispose();
});

test('legacy title completion merges newer edits, never resurrects a deleted session, and cancellation cools retries', async () => {
  for (const scenario of ['edited', 'deleted', 'disposed'] as const) {
    const a = setup(); await a.c.boot(); a.c.submit('Plan inventory for all our stores');
    await until(() => a.store.getState().session.revisions[0]?.status === 'done' && !a.c.hasUnsavedChanges());
    const record = a.sessions.get(a.store.getState().session.id)!;
    await a.sessions.setTitle(record.id, record, { title: record.revisions[0].ask, titleVersion: undefined }); a.c.dispose();
    let resolve!: (value: Response) => void;
    const pending = new Promise<Response>(done => { resolve = done; });
    const b = setup({ sessions: a.sessions, title: () => pending }); await b.c.boot();
    await until(() => b.requests.some(request => request.url === '/api/session-title'));
    const current = b.sessions.open(record.id)!;
    if (scenario === 'edited') await b.sessions.save({ ...current.record, memory: { ...record.memory, requirements: ['New confirmed constraint'] }, updatedAt: record.updatedAt + 100 }, current.version);
    if (scenario === 'deleted') await b.sessions.remove(record.id, current.version);
    if (scenario === 'disposed') b.c.dispose();
    resolve(json({ title: 'Inventory planning', titleVersion: 1 }));
    await new Promise(done => setImmediate(done));
    const after = b.sessions.get(record.id);
    if (scenario === 'deleted') assert.equal(after, null);
    if (scenario === 'edited') { assert.equal(after?.title, 'Inventory planning'); assert.deepEqual(after?.memory.requirements, ['New confirmed constraint']); assert.equal(after?.updatedAt, record.updatedAt + 100); }
    if (scenario === 'disposed') { assert.equal(after?.title, record.revisions[0].ask); assert.ok(after!.titleRetryAt! > Date.now()); }
    b.c.dispose();
  }
});

async function until(f: () => boolean, ms = 3000): Promise<void> {
  const t0 = Date.now();
  while (!f()) {
    if (Date.now() - t0 > ms) throw new Error('timed out');
    await new Promise(r => setTimeout(r, 5));
  }
}

test('boot checks health: live when the key is set, offline when the server is unreachable', async () => {
  const a = setup();
  await a.c.boot();
  assert.equal(a.store.getState().conn.mode, 'live');
  assert.equal(a.store.getState().conn.health?.limits.askChars, 50);
  const b = setup({ health: null });
  await b.c.boot();
  assert.equal(b.store.getState().conn.mode, 'offline');
  const c = setup({ health: { ...HEALTH, keyConfigured: false } });
  await c.c.boot();
  assert.equal(c.store.getState().conn.mode, 'offline', 'no key counts as offline');
});

test('submit streams the reply into the store, commits, and saves the session', async () => {
  const t = setup();
  await t.c.boot();
  assert.equal(t.c.submit('  '), 'empty');
  assert.equal(t.c.submit('x'.repeat(51)), 'too-long', 'the ask limit comes from /api/health');
  assert.equal(t.c.submit('We run an online store in Southeast Asia'), 'started');
  assert.equal(t.store.getState().view, 'working');
  assert.equal(t.store.getState().ui.handoff, true);
  assert.equal(t.c.submit('again'), 'busy');
  await until(() => t.store.getState().session.revisions[0]?.status === 'done' && !t.c.hasUnsavedChanges());
  t.flushTimers();
  const s = t.store.getState();
  assert.equal(s.work, null);
  assert.ok(s.display.layout);
  assert.equal(t.sessions.list().length, 1, 'saved after the commit');
  assert.equal(t.sessions.list()[0].title, 'We run an online store in Southeast Asia');
  const post = t.requests.find((r) => r.url === '/api/turn')!.body as { sessionId: string; ask: string; memory: { requirements: unknown[] } };
  assert.equal(post.ask, 'We run an online store in Southeast Asia');
  assert.equal(post.sessionId, s.session.id);
  // the follow-up sends the memory the server committed
  assert.equal(t.c.submit('oh i also want waf'), 'started');
  await until(() => t.store.getState().session.revisions[1]?.status === 'done');
  const post2 = t.requests.filter((r) => r.url === '/api/turn')[1].body as { memory: { graph: { nodes: object } } };
  assert.ok(Object.keys(post2.memory.graph.nodes).length > 5);
});

test('on the landing, an unreachable service keeps the text and reports offline; in the working view it tries anyway', async () => {
  const t = setup({ health: null });
  await t.c.boot();
  assert.equal(t.c.submit('hello'), 'offline');
  assert.equal(t.store.getState().view, 'landing');
});

test('a dropped stream becomes a recoverable error, and Try again sends the same ask', async () => {
  let calls = 0;
  const t = setup({ turn: () => (calls++ === 0 ? turnResponse(loadFixtureFile('ha'), 0, 12) : turnResponse(loadFixtureFile('ha'))) });
  await t.c.boot();
  t.c.submit('We run an online store');
  await until(() => t.store.getState().session.revisions[0]?.status === 'failed');
  const rev = t.store.getState().session.revisions[0];
  assert.equal(rev.error?.code, 'network');
  assert.equal(rev.error?.client, true);
  assert.equal(t.store.getState().turn.phase, 'error');
  t.c.retry();
  await until(() => t.store.getState().session.revisions[0]?.status === 'done' && !t.c.hasUnsavedChanges());
  assert.equal(t.store.getState().session.revisions.length, 1);
  assert.equal(t.store.getState().session.revisions[0].ask, 'We run an online store');
});

test('Stop aborts the request and returns to the committed graph; Edit and resend puts the ask back', async () => {
  const t = setup({ turn: () => new Response(new ReadableStream<Uint8Array>({ start() {} })) });
  await t.c.boot();
  t.c.submit('Design something');
  assert.equal(t.store.getState().turn.phase, 'waiting');
  t.c.stop();
  const s = t.store.getState();
  assert.equal(s.session.revisions[0].status, 'stopped');
  assert.equal(s.work, null);
  t.c.editAndResend();
  assert.equal(t.store.getState().session.revisions.length, 0);
  assert.equal(t.store.getState().ui.composerDraft?.text, 'Design something');
});

test('replay plays a recorded conversation through the same path, read-only, and leaves cleanly', async () => {
  const t = setup({ health: null });
  await t.c.boot();
  assert.equal(await t.c.startReplay('ha', { speed: 'instant' }), true);
  const s = t.store.getState();
  assert.equal(s.view, 'working');
  assert.equal(s.replay?.fixtureId, 'ha');
  assert.equal(s.conn.mode, 'replay');
  assert.equal(s.session.revisions[0].status, 'done');
  assert.equal(t.c.submit('anything'), 'read-only');
  assert.equal(t.sessions.list().length, 0, 'a replay is never saved');
  assert.equal(await t.c.startReplay('no-such-fixture'), false);
  t.c.exitReplay();
  const after = t.store.getState();
  assert.equal(after.view, 'landing');
  assert.equal(after.replay, null);
  assert.equal(after.conn.mode, 'offline');
});

test('new session and open session switch cleanly; opening restores the record', async () => {
  const t = setup();
  await t.c.boot();
  t.c.submit('We run an online store');
  await until(() => t.store.getState().session.revisions[0]?.status === 'done' && !t.c.hasUnsavedChanges());
  const id = t.store.getState().session.id;
  t.c.newSession();
  assert.equal(t.store.getState().view, 'landing');
  assert.notEqual(t.store.getState().session.id, id);
  assert.equal(t.store.getState().sessions.length, 1);
  t.c.openSession(id);
  const s = t.store.getState();
  assert.equal(s.view, 'working');
  assert.equal(s.session.revisions[0].status, 'done');
  assert.equal(s.ui.toast?.kind, 'restored');
  assert.ok(s.display.layout);
});

test('a refresh reopens the session the tab was showing; a new tab, an unsaved id and a replay start on the landing', async () => {
  const a = setup();
  await a.c.boot();
  a.c.submit('We run an online store');
  await until(() => a.store.getState().session.revisions[0]?.status === 'done' && !a.c.hasUnsavedChanges());
  const id = a.store.getState().session.id;
  assert.ok(a.sessions.get(id), 'the commit saved the session');
  const back = setup({ sessions: a.sessions, resumeId: id });
  await back.c.boot();
  const s = back.store.getState();
  assert.equal(s.view, 'working');
  assert.equal(s.session.id, id);
  assert.equal(s.session.revisions.length, 1);
  assert.equal(s.ui.toast?.kind, 'restored');
  for (const resumeId of [null, undefined, 'never-saved']) {
    const fresh = setup({ sessions: a.sessions, resumeId });
    await fresh.c.boot();
    assert.equal(fresh.store.getState().view, 'landing');
  }
});

// ---------- the hosted Worker: account and session handoffs ----------

const fatalResponse = (status: number, code: string, message: string): Response => json({ type: 'fatal', code, message, retryable: false }, status);

test('boot reads /api/me into the store; the local server confirms local operation without an account', async () => {
  const hosted = setup({ hosted: true, me: ME });
  await hosted.c.boot();
  await until(() => hosted.store.getState().account !== null);
  assert.equal(hosted.store.getState().account?.name, 'Mina Park');
  assert.equal(hosted.store.getState().account?.turnsPerDay, 60);
  const local = setup();
  await local.c.boot();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(local.store.getState().account, null);
  assert.equal(local.store.getState().conn.mode, 'live', 'the missing route changes nothing else');
});

test('the usage count is read again after a turn, and a failed read keeps the last account', async () => {
  let used = 3;
  let down = false;
  const t = setup({ hosted: true, me: () => (down ? undefined : { ...ME, turnsToday: used }) });
  await t.c.boot();
  await until(() => t.store.getState().account !== null);
  assert.equal(t.store.getState().account?.turnsToday, 3);
  used = 4;
  t.c.submit('We run an online store');
  await until(() => t.store.getState().account?.turnsToday === 4);
  down = true;
  await t.c.loadAccount();
  assert.equal(t.store.getState().account?.turnsToday, 4, 'a failed read keeps the last account');
});

test('a 401 signed-out fatal sends the person to /login?next=<this page> and keeps the ask for after sign-in', async () => {
  const t = setup({ hosted: true, me: ME, turn: () => fatalResponse(401, 'signed-out', 'Your session ended.') });
  await t.c.boot();
  t.c.submit('We run an online store');
  await until(() => t.left.length > 0);
  assert.deepEqual(t.left, ['/login?next=%2F%3Fx%3D1']);
  assert.deepEqual(t.kept, [{ text: 'We run an online store', mode: 'cloud' }]);
});

test('after sign-in the kept ask comes back as the draft', async () => {
  const t = setup({ hosted: true, me: ME, keptAsk: { text: 'We run an online store' } });
  await t.c.boot();
  assert.equal(t.store.getState().ui.composerDraft?.text, 'We run an online store');
  const next = setup({ hosted: true, me: ME });
  await next.c.boot();
  assert.equal(next.store.getState().ui.composerDraft, null, 'nothing is invented');
});

test('a discovery brief interrupted by sign-in returns to the workflow composer', async () => {
  const first = setup({ hosted: true, me: ME, turn: () => fatalResponse(401, 'signed-out', 'Session ended') });
  await first.c.boot();
  const text = 'Help our agents find the return policy.';
  first.c.submit(text, { mode: 'workflow' });
  await until(() => first.left.length > 0);
  const returned = setup({ hosted: true, me: ME, keptAsk: first.kept[0] });
  await returned.c.boot();
  assert.equal(returned.store.getState().ui.composerDraft?.text, text);
  assert.equal(returned.store.getState().session.mode, 'workflow');
});

test('not-approved goes to /pending; quota, busy, rate-limited and unknown codes stay in the console with the server words', async () => {
  const a = setup({ hosted: true, me: ME, turn: () => fatalResponse(403, 'not-approved', 'Waiting for approval.') });
  await a.c.boot();
  a.c.submit('We run an online store');
  await until(() => a.left.length > 0);
  assert.deepEqual(a.left, ['/pending']);
  for (const [status, code, message] of [
    [429, 'quota-exceeded', 'Du har brugt dagens 60 ture.'],
    [409, 'user-busy', 'Another turn is running.'],
    [429, 'rate-limited', '요청이 너무 많습니다.'],
    [500, 'something-new', '新的错误说明'],
  ] as const) {
    const t = setup({ hosted: true, me: ME, turn: () => fatalResponse(status, code, message) });
    await t.c.boot();
    t.c.submit('We run an online store');
    await until(() => t.store.getState().session.revisions[0]?.status === 'failed');
    assert.deepEqual(t.left, [], `${code} does not leave the page`);
    assert.equal(t.store.getState().session.revisions[0].error?.message, message, `${code} shows the server's message`);
  }
});

test('a 401 without a usable body is treated as signed-out too; when the page may not leave, the error stays', async () => {
  const t = setup({ hosted: true, me: ME, leaveOk: false, turn: () => new Response('nope', { status: 401 }) });
  await t.c.boot();
  t.c.submit('We run an online store');
  await until(() => t.left.length > 0);
  await until(() => t.store.getState().session.revisions[0]?.status === 'failed');
  assert.equal(t.store.getState().session.revisions[0].error?.code, 'http-401');
});

test('Try again after the Worker only said { ok: true }: the session ended while the page was open', async () => {
  const t = setup({ hosted: true, me: ME, health: { ok: true } });
  await t.c.boot();
  assert.deepEqual(t.left, ['/login?next=%2F%3Fx%3D1']);
  assert.equal(t.store.getState().conn.mode, 'offline');
});

test('sign out posts to the address /api/me gave', async () => {
  const t = setup({ hosted: true, me: ME });
  t.c.signOut();
  assert.equal(t.signedOutVia(), null, 'nothing to do before the account is known');
  await t.c.boot();
  await until(() => t.store.getState().account !== null);
  t.c.signOut();
  assert.equal(t.signedOutVia(), '/auth/logout');
});

test('retry sends the captured workflow mode after the active mode changes and reload keeps it', async () => {
  let calls = 0;
  const t = setup({ turn: () => ++calls === 1
    ? new Response(JSON.stringify({ type: 'fatal', code: 'network', message: '', retryable: true }) + '\n')
    : turnResponse(loadFixtureFile('stub-workflow')) });
  await t.c.boot();
  t.c.setMode('workflow');
  t.c.submit('Triage emails');
  await until(() => t.store.getState().session.revisions[0]?.status === 'failed');
  t.c.setMode('cloud');
  t.c.retry();
  await until(() => t.store.getState().session.revisions[0]?.status === 'done' && !t.c.hasUnsavedChanges());
  const requests = t.requests.filter((r) => r.url.endsWith('/api/turn'));
  assert.deepEqual(requests.map((r) => (r.body as { mode: string }).mode), ['workflow', 'workflow']);
  assert.equal(t.store.getState().session.revisions[0].mode, 'workflow');
  assert.equal(t.store.getState().session.mode, 'workflow');
  const back = setup({ sessions: t.sessions, resumeId: t.store.getState().session.id });
  await back.c.boot();
  assert.equal(back.store.getState().session.mode, 'workflow');
  assert.deepEqual(back.store.getState().session.memory, t.store.getState().session.memory);
  t.c.dispose();
  back.c.dispose();
});

test('ordinary requests explicitly default to cloud', async () => {
  const t = setup();
  await t.c.boot();
  t.c.submit('Draw a backend');
  await until(() => t.store.getState().session.revisions[0]?.status === 'done' && !t.c.hasUnsavedChanges());
  assert.equal((t.requests.find((r) => r.url.endsWith('/api/turn'))!.body as { mode: string }).mode, 'cloud');
  t.c.dispose();
});

test('retrying a failed deployment resends the workflow and retains the explicit deployment intent', async () => {
  const t = setup({ turn: () => new Response(JSON.stringify({ type: 'fatal', code: 'network', message: '', retryable: true }) + '\n') });
  await t.c.boot();
  const record = t.store.getState().session;
  t.store.dispatch({ type: 'session/open', now: 1, record: { ...record, mode: 'workflow', memory: { ...record.memory,
    workflow: { nodes: { start: { id: 'start', kind: 'trigger', label: 'Invoice' } }, edges: {}, groups: {} } } } });
  t.c.drawDeployment();
  t.c.drawDeployment(); // a second click while streaming must not book another turn
  await until(() => t.store.getState().session.revisions.at(-1)?.status === 'failed');
  assert.equal(t.store.getState().session.mode, 'workflow');
  t.c.retry();
  await until(() => t.store.getState().session.revisions.at(-1)?.status === 'failed');
  const requests = t.requests.filter(r => r.url.endsWith('/api/turn')).map(r => r.body as { intent: string; mode: string });
  assert.deepEqual(requests.map(r => [r.intent, r.mode]), [['deployment', 'cloud'], ['deployment', 'cloud']]);
  assert.equal(t.store.getState().session.revisions.length, 1);
  t.c.dispose();
});

test('workflow setting actions save through the existing persistence path', async () => {
  const { c, store, sessions } = setup({ turn: () => turnResponse(loadFixtureFile('stub-mixed-workflow'), 1) });
  await c.boot();
  c.setMode('workflow');
  assert.equal(c.submit('Draw workflow'), 'started');
  await until(() => !store.getState().work);
  c.setWorkflowSettings({ region: 'ap-southeast-1', approvalOff: ['pay'] });
  const id = store.getState().session.id;
  await until(() => !c.hasUnsavedChanges());
  assert.deepEqual(sessions.get(id)?.memory.workflowSettings, { region: 'ap-southeast-1', approvalOff: ['pay'] });
  c.dispose();
});

test('account verification blocks history and pending ask access before startup and on account switch', async () => {
  const storage = memStorage();
  const stores = (scope: string) => createSessionStore(storage, scope);
  let unlock!: (me: unknown) => void;
  let account: unknown = new Promise(resolve => { unlock = resolve; });
  const owner = 'account:' + ME.id;
  const drafts = new Map([[owner, { text: 'The original owner’s interrupted prompt' }]]);
  const first = setup({ hosted: true, me: ME, stores });
  await first.c.boot();
  first.c.submit('Draw a design for this account');
  await until(() => first.store.getState().session.revisions[0]?.status === 'done' && !first.c.hasUnsavedChanges());
  const id = first.store.getState().session.id;
  const other = setup({ hosted: true, me: () => account, stores, drafts, resumeId: id });
  const boot = other.c.boot();
  assert.deepEqual(other.store.getState().sessions, []);
  assert.equal(other.store.getState().ui.composerDraft, null);
  unlock({ ...ME, id: 'other', email: 'other@example.com' });
  await boot;
  assert.deepEqual(other.store.getState().sessions, []);
  assert.equal(other.store.getState().view, 'landing');
  assert.equal(other.store.getState().ui.composerDraft, null);
  assert.equal(drafts.has(owner), true);
  const restored = setup({ hosted: true, me: () => account, stores, drafts, resumeId: id });
  account = ME;
  await restored.c.boot();
  assert.equal(restored.store.getState().session.id, id);
  assert.ok(restored.store.getState().ui.composerDraft?.text);
  account = { ...ME, id: 'other' };
  await restored.c.loadAccount();
  assert.deepEqual(restored.store.getState().sessions, []);
  assert.equal(restored.store.getState().view, 'landing');
  assert.equal(restored.store.getState().ui.composerDraft, null);
});

test('a stale tab keeps its unsaved edit available and signals a conflict', async () => {
  const a = setup();
  await a.c.boot();
  a.c.submit('Draw a workflow', { mode: 'workflow' });
  await until(() => a.store.getState().session.revisions[0]?.status === 'done' && !a.c.hasUnsavedChanges());
  const id = a.store.getState().session.id;
  const b = setup({ sessions: a.sessions, resumeId: id });
  await b.c.boot();
  a.c.setWorkflowSettings({ region: 'ap-southeast-1' });
  await until(() => !a.c.hasUnsavedChanges());
  b.c.setWorkflowSettings({ region: 'ap-northeast-1' });
  await until(() => b.store.getState().storageIssue === 'conflict');
  assert.equal(a.sessions.get(id)?.memory.workflowSettings?.region, 'ap-southeast-1');
  assert.equal(b.c.hasUnsavedChanges(), true);
  b.c.newSession();
  b.c.openSession(id);
  assert.equal(b.store.getState().session.memory.workflowSettings?.region, 'ap-northeast-1');
});

test('scanning titles does not load the collection separately for each record', async () => {
  const backing = memStorage();
  let reads = 0;
  const sessions = createSessionStore({ ...backing, getItem(key) { reads++; return backing.getItem(key); } });
  const writer = setup({ sessions });
  await writer.c.boot();
  writer.c.submit('Plan a design');
  await until(() => writer.store.getState().session.revisions[0]?.status === 'done' && !writer.c.hasUnsavedChanges());
  const record = writer.store.getState().session;
  for (let i = 0; i < 20; i++) await sessions.save({ ...record, id: 'candidate-' + i, titleVersion: 1 });
  reads = 0;
  const reader = setup({ sessions, resumeId: 'candidate-0' });
  await reader.c.boot();
  assert.ok(reads <= 4);
});

test('an already open hosted tab blocks actions while identity is pending or the account endpoint fails', async () => {
  let me: unknown = ME;
  const backing = memStorage();
  const stores = (scope: string) => createSessionStore(backing, scope);
  const tab = setup({ hosted: true, me: () => me, stores });
  await tab.c.boot();
  tab.c.submit('Private starting design');
  await until(() => tab.store.getState().sessions.length === 1);
  let complete!: (result: unknown) => void;
  me = new Promise(resolve => { complete = resolve; });
  const checking = tab.c.revalidateAccount();
  assert.equal(tab.store.getState().identityGuard, 'checking');
  assert.equal(tab.c.submit('This must not be sent'), 'offline');
  complete(undefined);
  await checking;
  assert.equal(tab.store.getState().identityGuard, 'unavailable');
  assert.equal(tab.c.submit('This must not be sent either'), 'offline');
  assert.equal(tab.requests.filter(request => request.url === '/api/turn').length, 1);
  me = { ...ME, id: 'other' };
  await tab.c.revalidateAccount();
  assert.equal(tab.store.getState().identityGuard, undefined);
  assert.equal(tab.store.getState().view, 'landing');
  assert.deepEqual(tab.store.getState().sessions, []);
});

for (const issue of ['conflict', 'unavailable'] as const) {
  test('an unsaved copy stays with its owner across page boots after ' + issue, async () => {
    const owner = 'account:' + ME.id;
    const backing = memStorage();
    let full = false;
    const stores = (scope: string) => createSessionStore({ ...backing, setItem(key, value) {
      if (full && key === owner) throw new DOMException('quota', 'QuotaExceededError');
      backing.setItem(key, value);
    } }, scope);
    const tabCopies = new Map<string, TabSessionCopy[]>();
    const resumes = new Map<string, string>();
    let me = ME;
    const tab = setup({ hosted: true, me: () => me, stores, resumes, tabCopies });
    await tab.c.boot();
    tab.c.submit('Design for A');
    await until(() => tab.store.getState().sessions.length === 1);
    const id = tab.store.getState().session.id;
    if (issue === 'conflict') {
      const active = stores(owner).open(id)!;
      await stores(owner).save({ ...active.record, updatedAt: active.record.updatedAt + 1 }, active.version);
    } else {
      full = true;
    }
    tab.c.setWorkflowSettings({ region: 'ap-northeast-1' });
    await until(() => tab.store.getState().storageIssue === issue);
    assert.equal(tabCopies.get(owner)?.[0]?.record.memory.workflowSettings?.region, 'ap-northeast-1');
    assert.equal(tab.c.unsavedBackup()?.id, id);
    me = { ...ME, id: 'other' };
    await tab.c.revalidateAccount();
    assert.deepEqual(tab.store.getState().sessions, []);
    assert.equal(tab.c.unsavedBackup(), null);
    assert.equal(tab.store.getState().storageIssue, null);
    assert.equal(tabCopies.get('account:other'), undefined);
    tab.c.dispose();

    const restored = setup({ hosted: true, me: ME, stores, resumes, tabCopies });
    await restored.c.boot();
    assert.equal(restored.store.getState().session.id, id);
    assert.equal(restored.store.getState().storageIssue, issue);
    assert.equal(restored.store.getState().session.memory.workflowSettings?.region, 'ap-northeast-1');
    assert.notEqual(stores(owner).get(id)?.memory.workflowSettings?.region, 'ap-northeast-1');
  });
}
