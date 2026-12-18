// Run against a local Vite development server with a deterministic, mocked account and turn API.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const origin = process.argv[2] ?? 'http://127.0.0.1:5174';
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => p && existsSync(p));
const fixture = JSON.parse(readFileSync(new URL('../src/replay/fixtures/ha.json', import.meta.url), 'utf8'));
const ndjson = fixture.turns[0].ev.map(([, event]) => JSON.stringify(event)).join('\n') + '\n';
const health = { ok: true, model: 'test', endpoint: 'test.local', catalog: { version: 'test', entries: 223 },
  keyConfigured: true, inFlight: 0, maxInFlight: 1, uptimeS: 1,
  limits: { askChars: 6000, turns: 200, nodes: 150, requirements: 40, bodyBytes: 524288 } };
const requests = [];
let accountId = 'first';
let failNextTurn = false;
let accountUnavailable = false;
const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
const directory = mkdtempSync(join(tmpdir(), 'alichitect-archive-test-'));
const archivePath = join(directory, 'archive.json');

async function newPage() {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = new URL(request.url());
    const json = (data, status = 200) => request.respond({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.origin !== origin && url.protocol !== 'data:') return request.abort();
    if (url.pathname === '/api/me' && accountUnavailable) return json({}, 503);
    if (url.pathname === '/api/me') return json({ id: accountId, email: `${accountId}@test.local`, turnsToday: 0,
      turnsPerDay: 60, links: { account: '/account', admin: null, signOut: '/auth/logout' } });
    if (url.pathname === '/api/health') return json(health);
    if (url.pathname === '/api/turn') {
      requests.push(request.headers()['x-alichitect-account']);
      if (failNextTurn) {
        failNextTurn = false;
        return json({ type: 'fatal', code: 'signed-out', message: 'Sign in again', retryable: false }, 401);
      }
      return request.respond({ status: 200, contentType: 'application/x-ndjson', body: ndjson });
    }
    if (url.pathname.startsWith('/api/')) return json({}, 404);
    if (url.pathname === '/login') return request.respond({ status: 200, contentType: 'text/html', body: '<h1>Sign in</h1>' });
    return request.continue();
  });
  await page.goto(origin + '/?lang=en');
  await page.waitForFunction(() => window.__ab?.store.getState().conn.mode === 'live');
  return page;
}

try {
  const first = await newPage();
  await first.evaluate(() => window.__ab.controller.submit('The original account’s architecture'));
  await first.waitForFunction(() => !window.__ab.controller.hasUnsavedChanges() && window.__ab.store.getState().sessions.length === 1);
  const { id, raw } = await first.evaluate(() => ({ id: window.__ab.store.getState().session.id,
    raw: localStorage.getItem('ab.sessions.v2.account%3Afirst') }));
  assert.equal(requests[0], 'first');
  await first.evaluate(raw => localStorage.setItem('ab.sessions.v1', raw), raw);
  writeFileSync(archivePath, raw);

  const stale = await newPage();
  await stale.evaluate(id => window.__ab.controller.openSession(id), id);
  await first.evaluate(() => window.__ab.controller.setWorkflowSettings({ region: 'ap-southeast-1' }));
  await first.waitForFunction(() => !window.__ab.controller.hasUnsavedChanges());
  await stale.evaluate(() => window.__ab.controller.setWorkflowSettings({ region: 'ap-northeast-1' }));
  await stale.waitForFunction(() => window.__ab.store.getState().storageIssue === 'conflict');
  await stale.waitForSelector('.session-storage-warning button');
  assert.equal(await first.evaluate(() => JSON.parse(localStorage.getItem('ab.sessions.v2.account%3Afirst')).sessions[0].memory.workflowSettings.region), 'ap-southeast-1');
  accountUnavailable = true;
  await stale.evaluate(() => window.__ab.controller.revalidateAccount());
  await stale.waitForSelector('.session-access button');
  assert.equal(await stale.$eval('#session-content', node => node.hidden && node.inert), true);
  assert.equal(await stale.evaluate(() => window.__ab.controller.submit('Blocked during identity check')), 'offline');
  accountUnavailable = false;
  accountId = 'second';
  await stale.click('.session-access button');
  await stale.waitForFunction(() => window.__ab.store.getState().account?.id === 'second');
  assert.deepEqual(await stale.evaluate(() => window.__ab.store.getState().sessions), []);
  accountId = 'first';
  await stale.evaluate(() => window.__ab.controller.revalidateAccount());
  await stale.waitForSelector('.session-storage-warning button');
  assert.equal(await stale.evaluate(() => window.__ab.store.getState().session.memory.workflowSettings.region), 'ap-northeast-1');
  await stale.close();

  await first.bringToFront();
  await first.evaluate(() => window.__ab.controller.revalidateAccount());
  await first.waitForFunction(() => !window.__ab.store.getState().identityGuard);
  failNextTurn = true;
  const login = first.waitForNavigation();
  assert.equal(await first.evaluate(() => window.__ab.controller.submit('Private interrupted request')), 'started');
  await login;
  accountId = 'second';
  await first.goto(origin + '/?lang=en');
  await first.waitForFunction(() => window.__ab?.store.getState().conn.mode === 'live');
  assert.deepEqual(await first.evaluate(() => {
    const { sessions, view, ui } = window.__ab.store.getState();
    return { sessions, view, draft: ui.composerDraft };
  }), { sessions: [], view: 'landing', draft: null });
  assert.ok(!(await first.evaluate(() => Array.from(document.querySelectorAll('textarea'), x => x.value))).includes('Private interrupted request'));

  await first.click('.menu--sessions > button');
  await first.locator('::-p-text(Import session)').click();
  const file = await first.waitForSelector('.session-archive[open] input[type=file]');
  await file.uploadFile(archivePath);
  await first.waitForFunction(() => !document.querySelector('.session-archive button[type=submit]')?.disabled);
  await first.click('.session-archive button[type=submit]');
  await first.waitForFunction(() => !window.__ab.controller.hasUnsavedChanges() && window.__ab.store.getState().sessions.length === 1);
  assert.notEqual(await first.evaluate(() => window.__ab.store.getState().session.id), id);
  assert.equal(await first.evaluate(() => JSON.parse(localStorage.getItem('ab.sessions.v2.account%3Asecond')).sessions.length), 1);
  assert.equal(await first.evaluate(() => JSON.parse(sessionStorage.getItem('ab.pending.ask.account%3Afirst'))?.text), 'Private interrupted request');
  accountId = 'first';
  await first.goto(origin + '/?lang=en');
  await first.waitForFunction(() => [...document.querySelectorAll('textarea')].some(input => input.value === 'Private interrupted request'), { timeout: 5000 }).catch(async error => {
    const state = await first.evaluate(() => ({ account: window.__ab?.store.getState().account?.id,
      view: window.__ab?.store.getState().view, draft: window.__ab?.store.getState().ui.composerDraft,
      inputs: Array.from(document.querySelectorAll('textarea'), input => input.value) }));
    throw new Error('The original tab did not restore its own draft. ' + JSON.stringify(state), { cause: error });
  });
  console.log('Passed browser checks for version conflicts, private authentication handoffs, account verification retry and explicit archive import.');
} finally {
  await browser.close();
  if (existsSync(archivePath)) unlinkSync(archivePath);
  rmdirSync(directory);
}
