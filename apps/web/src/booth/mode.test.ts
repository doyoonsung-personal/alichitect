import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOTH_LOCKED_CODE, BOOTH_META_NAME, BOOTH_META_VALUE, isBoothMe } from '@ali/core/booth.ts';
import { authHandoff, authLeaveUrl, fetchAccount, parseAccount } from '../stream/account.ts';
import { createInitialState } from '../store/reducer.ts';
import { createStore } from '../store/store.ts';
import { createSessionStore, STORAGE_KEY } from '../store/sessions.ts';
import { createController } from '../app/controller.ts';
import { catalog } from '../test/fixtures.ts';
import { boothFromMeta, clearBoothStorage } from './mode.ts';
import { fakeClock, memoryStorage, sampleRecord, settle } from './test-helpers.ts';

const me = { booth: true, turnsToday: 2, turnsPerDay: 200, expiresAt: 123 };
const account = { email: 'admin@example.com', name: 'Admin', role: 'admin', turnsToday: 0, turnsPerDay: null,
  links: { account: '/account', admin: '/admin', signOut: '/auth/logout' } };
const health = { ok: true, keyConfigured: true, model: 'Qwen', endpoint: 'test', catalog: { version: 'test', entries: 1 },
  limits: { askChars: 20000, turns: 200, nodes: 150, requirements: 40, bodyBytes: 1 }, inFlight: 0, maxInFlight: 4, uptimeS: 1 };

test('mode detection requires the exact injected meta tag before first render', () => {
  for (const content of [BOOTH_META_VALUE, 'normal', null]) {
    const doc = { querySelector(selector: string) {
      assert.equal(selector, 'meta[name="' + BOOTH_META_NAME + '"]');
      return content === null ? null : { getAttribute: () => content };
    } } as unknown as Pick<Document, 'querySelector'>;
    assert.equal(boothFromMeta(doc), content === BOOTH_META_VALUE);
  }
});
test('BoothMe is recognized but never becomes an Account', async () => {
  assert.equal(isBoothMe(me), true); assert.equal(parseAccount(me), null);
  assert.equal(parseAccount({ ...account, ...me }), null);
  let detected = false;
  assert.equal(await fetchAccount({ fetchImpl: async () => Response.json(me), onBooth: value => { detected = isBoothMe(value); } }), null);
  assert.equal(detected, true);
});
test('booth auth codes and leave targets use only /booth, with no next', () => {
  assert.equal(authHandoff(BOOTH_LOCKED_CODE), 'booth');
  for (const code of ['http-401', 'signed-out']) {
    assert.equal(authHandoff(code, true), 'booth'); assert.equal(authHandoff(code), 'login');
  }
  assert.equal(authLeaveUrl('booth', '/?lead=x'), '/booth');
  assert.equal(authLeaveUrl('login', '/?lang=ko', true), '/booth');
  assert.equal(authLeaveUrl('login', '/?lang=ko'), '/login?next=%2F%3Flang%3Dko');
});

function setup(initialBooth = false, fatal?: string) {
  const local = memoryStorage(), tab = memoryStorage(), clock = fakeClock();
  const normalSessions = createSessionStore(local), boothSessions = createSessionStore(tab);
  normalSessions.save(sampleRecord('personal-history'));
  const store = createStore(catalog, createInitialState({ lang: 'en', booth: initialBooth, id: 'visit-1' }));
  let body: unknown = me, kept = 0, taken = 0, id = 0;
  const leaves: string[] = [];
  const controller = createController(store, { ...clock, sessions: initialBooth ? boothSessions : normalSessions, boothSessions,
    clearBoothStorage: () => clearBoothStorage(tab), newId: () => 'fresh-' + ++id, resumeId: 'personal-history', search: '',
    loadFixture: async () => null, setLanguage() {}, keepAsk() { kept++; }, takeAsk() { taken++; return { text: 'private draft' }; },
    leave: url => { leaves.push(url); return false; }, path: () => '/?lang=ko',
    fetchImpl: async (url) => {
      if (url === '/api/me') return Response.json(body);
      if (url === '/api/health') return Response.json(health);
      if (url === '/api/session-title') return Response.json({}, { status: 404 });
      if (url === '/api/turn') return new Response(JSON.stringify(fatal ? { type: 'fatal', code: fatal, message: '', retryable: false } :
        { type: 'commit', memory: sampleRecord().memory, warnings: [], changes: '', title: 'Example portal' }) + '\n');
      return Response.json({ id: 'l_0123456789abcdef', token: 'fixture-only-token', createdAt: 1 }, { status: 201 });
    },
  });
  return { controller, store, normalSessions, boothSessions, local, tab, leaves, kept: () => kept, taken: () => taken, setMe: (value: unknown) => { body = value; } };
}

test('account detection enables booth permanently, isolates history, and clears any pending ask', async () => {
  const a = setup(); await a.controller.boot(); await settle(); await settle();
  assert.equal(a.store.getState().booth, true); assert.equal(a.store.getState().account, null);
  assert.equal(a.store.getState().view, 'landing'); assert.deepEqual(a.store.getState().sessions, []);
  assert.equal(a.store.getState().ui.composerDraft, null); assert.equal(a.normalSessions.list().length, 1);
  a.setMe(account); await a.controller.loadAccount();
  assert.equal(a.store.getState().booth, true); assert.equal(a.store.getState().account, null);
  a.controller.dispose();
});
test('New visitor clears saved tab session, draft, lead state and all app tab keys, preserving local history', async () => {
  const a = setup(true); await a.controller.boot();
  const before = a.local.getItem(STORAGE_KEY);
  a.controller.submit('Build a portal'); await settle(); await settle();
  assert.equal(a.boothSessions.list().length, 1);
  assert.equal(a.controller.lead.getState().phase, 'prompt');
  a.store.dispatch({ type: 'ui/draft', text: 'previous visitor draft' });
  for (const key of ['ab.tab.session', 'ab.pending.ask', 'ab.pending.ask.mode', 'ab.auth.left', 'ab.future-key']) a.tab.setItem(key, 'private');
  a.tab.setItem('another-app', 'keep');
  a.controller.newSession();
  assert.equal(a.store.getState().booth, true); assert.equal(a.store.getState().view, 'landing');
  assert.equal(a.store.getState().session.revisions.length, 0); assert.equal(a.store.getState().ui.composerDraft, null);
  assert.equal(a.controller.lead.getState().phase, 'hidden'); assert.equal(a.boothSessions.list().length, 0);
  assert.equal(a.tab.length, 1); assert.equal(a.tab.getItem('another-app'), 'keep'); assert.equal(a.local.getItem(STORAGE_KEY), before);
  a.controller.dispose();
});
for (const code of [BOOTH_LOCKED_CODE, 'signed-out', 'http-401']) test('controller handles booth fatal ' + code + ' without login or pending-ask storage', async () => {
  const a = setup(true, code); await a.controller.boot(); a.controller.submit('Build'); await settle(); await settle();
  assert.deepEqual(a.leaves, ['/booth']); assert.equal(a.kept(), 0);
  assert.equal(a.store.getState().session.revisions.at(-1)?.error?.code, BOOTH_LOCKED_CODE);
  a.controller.dispose();
});
