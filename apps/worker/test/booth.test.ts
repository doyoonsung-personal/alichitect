import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { BOOTH_CONSENT_VERSION, LEAD_LIMITS, LEAD_UPDATE_WINDOW_MS, csvCell } from '../../../packages/core/src/booth.ts';
import { BOOTH_COOKIE, boothCookie, currentBoothDevice, nextBoothMidnight } from '../src/booth.ts';
import { boothLeadsPerDeviceDay, boothMode, boothPassword, boothTurnsPerDay, boothUtcOffsetMin } from '../src/env.ts';
import { sha256Hex, signJson } from '../src/crypto.ts';
import { createLead, updateLead } from '../src/booth-leads.ts';
import type { LeadRow } from '../src/booth-leads.ts';
import { sharedTurnState } from '../src/turn.ts';
import { mailResetCode } from '../src/mail.ts';
import { LOCK, RATE, throttleKey } from '../src/throttle.ts';
import { configProblems, parseWranglerJsonc } from '../scripts/preflight-checks.ts';
import { ADMIN, Browser, ORIGIN, SECRET, age, call, makeD1Without, makeEnv, req, signIn, where } from './helpers.ts';
import type { TestEnv } from './helpers.ts';

const PASSWORD = 'booth-test-password';
const envForBooth = (): TestEnv => makeEnv({ BOOTH_MODE: '1', BOOTH_PASSWORD: PASSWORD, TURNS_PER_DAY: '200' });
const session = (id = 'visit_1') => ({ id, title: 'Test diagram', memory: { graph: { nodes: { n1: { product: 'ecs' }, n2: { product: 'unknown-service' } } }, turns: [] }, revisions: [{ ask: 'A visitor use case', status: 'done' }] });
const payload = () => ({ contact: { email: ' Guest@Example.com ', name: 'Guest', company: 'Example', phone: '+82 10-1234-5678', jobTitle: 'Engineer', note: 'Call later' }, consent: { accepted: true, version: BOOTH_CONSENT_VERSION, marketing: true }, lang: 'ko', session: session() });
const post = (path: string, body: unknown, cookie?: string) => req(path, { method: 'POST', cookie, type: 'application/json', body: JSON.stringify(body) });
async function unlock(env: TestEnv, ip = '198.51.100.1'): Promise<Browser> {
  const b = new Browser(env, ip);
  assert.equal(where(await b.post('/booth', { password: PASSWORD })), '303 /');
  return b;
}
async function deviceId(env: TestEnv, browser: Browser): Promise<string> {
  const device = await currentBoothDevice(req('/', { cookie: browser.cookie }), env);
  assert.ok(device);
  return device.user.id;
}
async function lead(env: TestEnv, browser: Browser) {
  const r = await call(env, post('/api/booth/leads', payload(), browser.cookie));
  assert.equal(r.status, 201, await r.clone().text());
  return await r.json() as { id: string; token: string; createdAt: number };
}
async function row(env: TestEnv, id: string): Promise<LeadRow> {
  return (await env.DB.prepare('SELECT * FROM booth_leads WHERE id = ?').bind(id).first<LeadRow>())!;
}

describe('booth production isolation', () => {
  test('production config has no mode; booth routes and cookies retain the existing not-found/sign-in behavior without migration 0014', async () => {
    const booth = envForBooth(), b = await unlock(booth);
    const env = makeEnv({ DB: makeD1Without('0014'), BOOTH_PASSWORD: PASSWORD });
    for (const path of ['/booth', '/admin/leads', '/admin/leads.csv']) {
      const res = await call(env, req(path, { cookie: b.cookie }));
      assert.match(where(res), /^302 \/login/);
    }
    for (const path of ['/api/booth/leads', '/admin/api/booth-leads/l_0123456789abcdef/session']) {
      const res = await call(env, req(path, { cookie: b.cookie }));
      assert.equal(res.status, 401);
      assert.equal((await res.json() as { error: string }).error, 'signed-out');
    }
    const admin = await signIn(env, ADMIN);
    for (const path of ['/booth', '/api/booth/leads', '/admin/leads', '/admin/leads.csv', '/admin/api/booth-leads/l_0123456789abcdef/session']) {
      assert.equal((await call(env, req(path, { cookie: admin.cookie }))).status, 404, path);
    }
    const html = await call(env, req('/', { cookie: `${admin.cookie}; ${b.cookie}` }));
    assert.equal(html.headers.get('Cache-Control'), 'private, no-cache');
    assert.doesNotMatch(await html.text(), /name="alichitect-mode"/);
    assert.equal(await currentBoothDevice(req('/', { cookie: b.cookie }), env), null);
    assert.equal((await call(env, req('/mcp'))).status, 401);
  });
  test('production preserves conditional ASSETS requests and validators', async () => {
    let seen: Request | undefined;
    const env = makeEnv({ ASSETS: { async fetch(r) { seen = r; return new Response('<head></head>', { headers: { 'Content-Type': 'text/html', ETag: 'old', 'Last-Modified': 'yesterday' } }); } } });
    const { cookie } = await signIn(env, ADMIN);
    const r = await call(env, req('/', { cookie, headers: { 'If-None-Match': 'old', 'If-Modified-Since': 'yesterday' } }));
    assert.equal(seen?.headers.get('If-None-Match'), 'old');
    assert.equal(r.headers.get('ETag'), 'old');
    assert.equal(r.headers.get('Last-Modified'), 'yesterday');
    assert.equal(await r.text(), '<head></head>');
  });
});

describe('booth unlock and routing', () => {
  test('parses defaults and bounds, exact mode only, and refuses short passwords', () => {
    const env = makeEnv();
    assert.equal(boothMode(env), false);
    assert.equal(boothMode({ ...env, BOOTH_MODE: 'true' }), false);
    assert.equal(boothTurnsPerDay(env), 1000);
    assert.equal(boothLeadsPerDeviceDay(env), 300);
    for (const value of ['no', '-1', '100001']) {
      assert.equal(boothTurnsPerDay({ ...env, BOOTH_TURNS_PER_DAY: value }), 1000);
      assert.equal(boothLeadsPerDeviceDay({ ...env, BOOTH_LEADS_PER_DEVICE_DAY: value }), 300);
    }
    assert.equal(boothUtcOffsetMin(env), 540);
    for (const v of ['-721', '841', 'x']) assert.equal(boothUtcOffsetMin({ ...env, BOOTH_UTC_OFFSET_MIN: v }), 540);
    assert.equal(boothUtcOffsetMin({ ...env, BOOTH_UTC_OFFSET_MIN: '-720' }), -720);
    assert.equal(boothUtcOffsetMin({ ...env, BOOTH_UTC_OFFSET_MIN: '840' }), 840);
    assert.equal(boothPassword({ ...env, BOOTH_PASSWORD: 'short' }), null);
  });
  test('unlock success creates one approved device and audit, no account session or mail, secure cookie and redirect', async () => {
    const env = envForBooth(), b = new Browser(env);
    const r = await b.post('/booth', { password: PASSWORD });
    assert.equal(where(r), '303 /');
    const set = r.headers.get('Set-Cookie')!;
    for (const attr of ['__Host-ab_booth=', 'Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax']) assert.ok(set.includes(attr));
    assert.ok(!set.includes('Domain='));
    const now = Date.now(), exp = nextBoothMidnight(env, now);
    assert.ok(Math.abs(Number(/Max-Age=(\d+)/.exec(set)![1]) - Math.floor((exp - now) / 1000)) <= 1);
    const d = (await currentBoothDevice(req('/', { cookie: b.cookie }), env))!;
    assert.match(d.user.id, /^u_[a-f0-9]{16}$/);
    assert.match(d.user.email, /^device-[a-f0-9]{16}@booth.invalid$/);
    assert.equal(d.user.role, 'user'); assert.equal(d.user.status, 'approved');
    assert.equal(d.expiresAt, exp);
    assert.equal(where(await b.fetch('/booth')), '302 /');
    assert.equal(env.DB.sqlite.prepare('SELECT count(*) AS n FROM audit WHERE what = ?').get('booth-unlock')?.n, 1);
    assert.equal(env.DB.sqlite.prepare('SELECT count(*) AS n FROM sessions').get()?.n, 0);
    await mailResetCode(env, d.user.email, '000000', 'en');
    assert.equal(env.mails.length, 0);
  });
  test('unconfigured booths never unlock; language uses the existing query/cookie flow', async () => {
    for (const password of [undefined, 'short']) {
      const env = makeEnv({ BOOTH_MODE: '1', BOOTH_PASSWORD: password });
      for (const r of [req('/booth'), req('/booth', { method: 'POST', body: 'password=short', type: 'application/x-www-form-urlencoded' })]) {
        const res = await call(env, r); assert.equal(res.status, 503); assert.match(await res.text(), /not configured/);
        assert.equal(res.headers.get('Set-Cookie'), null);
      }
    }
    const b = new Browser(envForBooth());
    assert.equal(where(await b.fetch('/booth?lang=ko')), '302 /booth');
    assert.match(await b.text('/booth'), /부스 비밀번호/);
    assert.match(await (await call(b.env, req('/booth', { headers: { 'Accept-Language': 'zh' } }))).text(), /展台密码/);
    assert.match(await (await call(b.env, req('/booth', { headers: { 'Accept-Language': 'ja' } }))).text(), /ブースのパスワード/);
  });
  test('wrong passwords progressively lock only their IP; global cap is a rate counter, with no global lock', async () => {
    const env = envForBooth(), b = new Browser(env);
    for (let i = 0; i < LOCK.boothIp.free; i++) assert.equal((await b.post('/booth', { password: 'wrong' })).status, 400);
    const locked = await b.post('/booth', { password: 'wrong' });
    assert.equal(locked.status, 429); assert.ok(Number(locked.headers.get('Retry-After')) > 0);
    assert.equal((await b.post('/booth', { password: PASSWORD })).status, 429);
    await unlock(env, '198.51.100.2');
    await age(env, LOCK.boothIp.baseMs + 10);
    const again = await b.post('/booth', { password: 'wrong' });
    assert.equal(again.status, 429); assert.ok(Number(again.headers.get('Retry-After')) >= 119);
    const k = await throttleKey(SECRET, 'boothGlobal', '*');
    await env.DB.prepare('UPDATE rate SET n = ? WHERE k = ?').bind(RATE.boothGlobal.limit, k).run();
    const other = new Browser(env, '198.51.100.3');
    assert.equal((await other.post('/booth', { password: PASSWORD })).status, 429);
    assert.equal(env.DB.sqlite.prepare('SELECT count(*) AS n FROM lockouts').get()?.n, 1);
    await age(env, RATE.boothGlobal.windowMs + 10);
    assert.equal((await other.post('/booth', { password: PASSWORD })).status, 303);
  });
  test('cookie expires at local midnight, password rotation/tampering/purpose changes and deleted/revoked devices invalidate it', async () => {
    const env = envForBooth(), b = await unlock(env), id = await deviceId(env, b);
    const now = Date.parse('2026-12-02T14:59:00Z'), exp = Date.parse('2026-12-02T15:00:00Z');
    const c = (await boothCookie(env, id, now)).split(';')[0];
    assert.equal(nextBoothMidnight(env, now), exp);
    assert.equal(nextBoothMidnight(env, exp), exp + 86_400_000);
    assert.ok(await currentBoothDevice(req('/', { cookie: c }), env, exp - 1));
    assert.equal(await currentBoothDevice(req('/', { cookie: c }), env, exp), null);
    assert.equal(await currentBoothDevice(req('/', { cookie: c }), { ...env, BOOTH_PASSWORD: PASSWORD + 'new' }, now), null);
    assert.equal(await currentBoothDevice(req('/', { cookie: c + 'x' }), env, now), null);
    const wrongPurpose = await signJson(SECRET, 'session-v1', { d: id, exp, pw: (await sha256Hex(PASSWORD)).slice(0, 16) });
    assert.equal(await currentBoothDevice(req('/', { cookie: `${BOOTH_COOKIE}=${wrongPurpose}` }), env, now), null);
    env.DB.sqlite.prepare("UPDATE users SET status='revoked' WHERE id=?").run(id);
    assert.equal(await currentBoothDevice(req('/', { cookie: c }), env, now), null);
    env.DB.sqlite.prepare('DELETE FROM users WHERE id=?').run(id);
    assert.equal(await currentBoothDevice(req('/', { cookie: c }), env, now), null);
  });
  test('locked pages redirect, stream APIs return fatal booth-locked and other APIs return JSON booth-locked', async () => {
    const env = envForBooth();
    assert.equal(where(await call(env, req('/'))), '302 /booth');
    for (const p of ['/api/turn', '/api/proposal', '/api/pricing']) {
      const r = await call(env, post(p, {})); assert.equal(r.status, 401);
      const b = await r.json() as { type: string; code: string; message: string };
      assert.equal(b.type, 'fatal'); assert.equal(b.code, 'booth-locked'); assert.match(b.message, /staff/);
    }
    for (const p of ['/api/me', '/api/booth/leads', '/admin/api/booth-leads/l_0123456789abcdef/session']) {
      const r = await call(env, req(p)); assert.equal(r.status, 401);
      assert.deepEqual(await r.json(), { error: 'booth-locked', unlock: '/booth' });
    }
    assert.equal((await call(env, req('/mcp'))).status, 404);
    assert.deepEqual(await (await call(env, req('/api/health'))).json(), { ok: true });
    for (const p of ['/login', '/signup', '/forgot', '/_auth/pages.css', '/brand/alibaba-cloud-logo-en.svg']) assert.equal((await call(env, req(p))).status, 200, p);
    assert.equal((await call(env, req('/auth/logout', { method: 'POST' }))).status, 303);
    assert.equal((await call(env, req('/booth', { method: 'POST', origin: 'https://attacker.invalid' }))).status, 403);
    assert.equal((await call(env, req('/booth', { method: 'POST', headers: { 'Sec-Fetch-Site': 'cross-site' } }))).status, 403);
  });
  test('devices get full health, BoothMe, SPA and turn/title validation but no account, pricing, PDFs or designs', async () => {
    const env = envForBooth(), b = await unlock(env), id = await deviceId(env, b);
    await env.DB.prepare('INSERT INTO usage(user_id,day,turns) VALUES(?,?,?)').bind(id, new Date().toISOString().slice(0,10), 7).run();
    const me = await (await b.fetch('/api/me')).json() as Record<string, unknown>;
    assert.deepEqual(Object.keys(me).sort(), ['booth', 'expiresAt', 'turnsPerDay', 'turnsToday']);
    assert.equal(me.booth, true); assert.equal(me.turnsToday, 7); assert.equal(me.turnsPerDay, 200);
    assert.ok((await (await b.fetch('/api/health')).json() as { model: string }).model);
    assert.equal((await b.fetch('/')).status, 200); assert.equal((await b.fetch('/assets/app.js')).status, 200); assert.equal((await b.fetch('/theme.js')).status, 200); assert.equal((await b.fetch('/updates/login-notice.css')).status, 200);
    for (const p of ['/api/turn', '/api/session-title']) assert.equal((await call(env, post(p, {}, b.cookie))).status, 400, p);
    for (const p of ['/api/pricing', '/api/proposal', '/api/agent-designs/x', '/api/release-notice', '/api/features/business-case', '/admin/api/users', '/api/unknown']) {
      assert.equal((await call(env, post(p, {}, b.cookie))).status, 404, p);
    }
    for (const p of ['/account', '/account/keys', '/changelog', '/admin', '/admin/leads', '/account/proposals/' + 'a'.repeat(64) + '.pdf', '/unknown']) assert.equal(where(await b.fetch(p)), '302 /', p);
  });
  test('account sessions take precedence, including pending accounts with a valid booth cookie', async () => {
    const env = envForBooth(), b = await unlock(env), a = await signIn(env, ADMIN);
    assert.equal((await call(env, req('/api/me', { cookie: `${b.cookie}; ${a.cookie}` }))).status, 200);
    const accountHtml = await (await call(env, req('/', { cookie: `${b.cookie}; ${a.cookie}` }))).text();
    assert.doesNotMatch(accountHtml, /name="alichitect-mode"/);
    const pending = await signIn(env, 'pending@example.com');
    assert.equal(where(await call(env, req('/', { cookie: `${b.cookie}; ${pending.cookie}` }))), '302 /pending');
    const r = await call(env, post('/api/turn', {}, `${b.cookie}; ${pending.cookie}`));
    assert.equal(r.status, 403); assert.equal((await r.json() as { code: string }).code, 'not-approved');
  });
  test('device HTML is tagged right after head and every client receives no-store HTML without validators', async () => {
    const env = envForBooth(), b = await unlock(env), a = await signIn(env, ADMIN);
    let seen: Request | undefined;
    env.ASSETS = { async fetch(r) { seen = r; return new Response('<html><head><title>Builder</title></head></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: 'old', 'Last-Modified': 'yesterday' } }); } };
    for (const cookie of [b.cookie, a.cookie]) {
      const r = await call(env, req('/', { cookie, headers: { 'If-None-Match': 'old', 'If-Modified-Since': 'yesterday' } }));
      assert.equal(seen?.headers.get('If-None-Match'), null); assert.equal(seen?.headers.get('If-Modified-Since'), null);
      assert.equal(r.headers.get('Cache-Control'), 'no-store'); assert.equal(r.headers.get('ETag'), null); assert.equal(r.headers.get('Last-Modified'), null);
      const text = await r.text();
      if (cookie === b.cookie) assert.match(text, /<head><meta name="alichitect-mode" content="booth">/);
      else assert.doesNotMatch(text, /alichitect-mode/);
    }
    env.ASSETS = { async fetch(r) { seen = r; return new Response('js', { headers: { 'Content-Type': 'text/javascript', ETag: 'hashed' } }); } };
    const r = await call(env, req('/assets/app.js', { cookie: b.cookie, headers: { 'If-None-Match': 'hashed' } }));
    assert.equal(seen?.headers.get('If-None-Match'), 'hashed'); assert.equal(r.headers.get('ETag'), 'hashed');
    assert.match(r.headers.get('Cache-Control')!, /immutable/);
  });
  test('cross-device UTC turn cap excludes ordinary accounts and previous days, and runs before turn validation', async () => {
    const env = envForBooth(), b = await unlock(env), b2 = await unlock(env), id2 = await deviceId(env, b2);
    const a = await signIn(env, ADMIN), today = new Date().toISOString().slice(0,10);
    await env.DB.prepare('INSERT INTO usage(user_id,day,turns) VALUES(?,?,?)').bind(a.user.id, today, 5000).run();
    await env.DB.prepare('INSERT INTO usage(user_id,day,turns) VALUES(?,?,?)').bind(id2, '2000-01-01', 5000).run();
    assert.equal((await call(env, post('/api/turn', {}, b.cookie))).status, 400);
    await env.DB.prepare('INSERT INTO usage(user_id,day,turns) VALUES(?,?,?)').bind(id2, today, 1000).run();
    const r = await call(env, post('/api/turn', {}, b.cookie)); assert.equal(r.status, 429);
    assert.equal((await r.json() as { code: string }).code, 'quota-exceeded');
    assert.equal((await call(env, post('/api/turn', {}, a.cookie))).status, 400);
  });
});

describe('booth lead collection', () => {
  test('create stores normalized contact, consent, catalog names, unknown ids and only a token hash', async () => {
    const env = envForBooth(), b = await unlock(env), result = await lead(env, b), saved = await row(env, result.id);
    assert.equal(saved.email, 'guest@example.com'); assert.equal(saved.marketing, 1);
    assert.equal(saved.consent_version, BOOTH_CONSENT_VERSION); assert.equal(saved.consent_at, result.createdAt);
    assert.equal(saved.token_hash, await sha256Hex(result.token)); assert.notEqual(saved.token_hash, result.token);
    assert.deepEqual(JSON.parse(saved.products), [sharedTurnState().catalog.byId.get('ecs')!.name, 'unknown-service']);
    assert.equal(saved.revisions, 1); assert.equal(saved.use_case, 'A visitor use case');
    assert.deepEqual(JSON.parse(saved.session_json), session());
    const p = payload(); delete (p.consent as { marketing?: boolean }).marketing;
    const r = await call(env, post('/api/booth/leads', p, b.cookie)); assert.equal(r.status, 201);
    assert.equal((await row(env, (await r.json() as { id: string }).id)).marketing, 0);
  });
  test('a Japanese lead is accepted and keeps its language', async () => {
    const env = envForBooth(), b = await unlock(env);
    const r = await call(env, post('/api/booth/leads', { ...payload(), lang: 'ja' }, b.cookie)); assert.equal(r.status, 201);
    assert.equal((await row(env, (await r.json() as { id: string }).id)).lang, 'ja');
  });
  test('every contact field, session structural field, consent version and language is validated', async t => {
    const env = envForBooth(), b = await unlock(env);
    const cases: Array<[string, (p: Record<string, any>) => void]> = [
      ['contact', p => p.contact = null], ['email', p => p.contact.email = 'bad'], ['name', p => p.contact.name = 'x'.repeat(101)],
      ['company', p => p.contact.company = 'x'.repeat(151)], ['phone', p => p.contact.phone = 'letters'],
      ['jobTitle', p => p.contact.jobTitle = 'x'.repeat(101)], ['note', p => p.contact.note = 'x'.repeat(1001)],
      ['consent', p => p.consent.accepted = false], ['consent', p => p.consent.version = 'old'],
      ['consent', p => p.consent.marketing = 'true'], ['lang', p => p.lang = 'fr'],
      ['session', p => p.session = null], ['session.id', p => p.session.id = '../bad'],
      ['session.title', p => p.session.title = 2], ['session.memory', p => p.session.memory = {}],
      ['session.revisions', p => p.session.revisions = []], ['session.revisions', p => p.session.revisions[0].ask = 'x'.repeat(20001)],
      ['session.revisions', p => p.session.revisions = Array(201).fill(p.session.revisions[0])],
    ];
    for (const [field, mutate] of cases) await t.test(field, async () => {
      const p = payload(); mutate(p); const r = await call(env, post('/api/booth/leads', p, b.cookie));
      assert.equal(r.status, 400); assert.deepEqual(await r.json(), { error: 'lead-invalid', field });
    });
    assert.equal(env.DB.sqlite.prepare('SELECT count(*) AS n FROM booth_leads').get()?.n, 0);
  });
  test('requires JSON and bounds actual body bytes and serialized session bytes, including multibyte text', async () => {
    const env = envForBooth(), b = await unlock(env);
    for (const r of [req('/api/booth/leads', { method: 'POST', cookie: b.cookie, type: 'text/plain', body: '{}' }),
      req('/api/booth/leads', { method: 'POST', cookie: b.cookie, type: 'application/json', body: '{' }),
      req('/api/booth/leads', { method: 'POST', cookie: b.cookie, type: 'application/json', body: ' '.repeat(LEAD_LIMITS.bodyBytes + 1) })]) {
      const res = await call(env, r); assert.equal(res.status, 400); assert.deepEqual(await res.json(), { error: 'lead-invalid', field: 'body' });
    }
    const p = { ...payload(), session: { ...session(), padding: '가'.repeat(300000) } };
    assert.ok(Buffer.byteLength(JSON.stringify(p)) < LEAD_LIMITS.bodyBytes);
    const res = await call(env, post('/api/booth/leads', p, b.cookie)); assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'lead-invalid', field: 'session' });
    p.session.padding = 'a'.repeat(LEAD_LIMITS.sessionBytes - Buffer.byteLength(JSON.stringify({ ...session(), padding: '' })));
    assert.equal((await call(env, post('/api/booth/leads', p, b.cookie))).status, 201);
  });
  test('per-device UTC daily cap is atomic; yesterday and other devices do not count', async () => {
    const env = envForBooth(), b = await unlock(env), id = await deviceId(env, b);
    env.BOOTH_LEADS_PER_DEVICE_DAY = '1';
    const results = await Promise.all([createLead(post('/', payload()), env, id), createLead(post('/', payload()), env, id)]);
    assert.deepEqual(results.map(r => r.status).sort(), [201,429]);
    assert.deepEqual(await results.find(r => r.status === 429)!.json(), { error: 'lead-limit' });
    const other = await unlock(env); await lead(env, other);
    env.DB.sqlite.prepare('UPDATE booth_leads SET created_at = created_at - 86400000 WHERE device_id=?').run(id);
    await lead(env, b);
  });
  test('update checks device, token, session id and the exact window boundary and replaces the snapshot/contact', async () => {
    const env = envForBooth(), b = await unlock(env), id = await deviceId(env, b), result = await lead(env, b), now = result.createdAt;
    const update = { token: result.token, session: session() };
    for (const [device, token] of [[id, 'wrong'], ['u_wrong', result.token]]) {
      const r = await updateLead(post('/', { ...update, token }), env, device, result.id, now);
      assert.equal(r.status, 403); assert.deepEqual(await r.json(), { error: 'lead-token' });
    }
    assert.equal((await updateLead(post('/', { ...update, session: session('another') }), env, id, result.id, now)).status, 409);
    assert.equal((await updateLead(post('/', update), env, id, result.id, now + LEAD_UPDATE_WINDOW_MS + 1)).status, 410);
    update.session.revisions.push({ ask: 'Add a database', status: 'done' });
    const r = await updateLead(post('/', { ...update, contact: { email: 'corrected@example.com', name: '' } }), env, id, result.id, now + LEAD_UPDATE_WINDOW_MS);
    assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true, updatedAt: now + LEAD_UPDATE_WINDOW_MS });
    const saved = await row(env, result.id);
    assert.equal(saved.email, 'corrected@example.com'); assert.equal(saved.name, null); assert.equal(saved.company, 'Example');
    assert.equal(saved.revisions, 2); assert.equal(saved.marketing, 1); assert.deepEqual(JSON.parse(saved.session_json), update.session);
    assert.equal((await updateLead(post('/', { ...update, contact: { email: 'bad' } }), env, id, result.id, now)).status, 400);
  });
});

describe('booth admin review', () => {
  test('admins only, escaped review page, session response, hidden device rows/counts and deletion audit', async () => {
    const env = envForBooth(), b = await unlock(env), result = await lead(env, b);
    const admin = await signIn(env, ADMIN), user = await signIn(env, 'user@example.com', { status: 'approved' });
    const path = `/admin/api/booth-leads/${result.id}/session`;
    assert.equal((await call(env, req(path, { cookie: user.cookie }))).status, 403);
    assert.equal(where(await call(env, req('/admin/leads', { cookie: user.cookie }))), '302 /');
    assert.equal((await call(env, req(path, { cookie: b.cookie }))).status, 404);
    assert.equal((await call(env, req(`/admin/leads/${result.id}/delete`, { method: 'POST', cookie: user.cookie }))).status, 403);
    const response = await (await call(env, req(path, { cookie: admin.cookie }))).json() as { session: unknown; contact: { email: string } };
    assert.deepEqual(response.session, session()); assert.equal(response.contact.email, 'guest@example.com');
    env.DB.sqlite.prepare('UPDATE booth_leads SET company=?, use_case=? WHERE id=?').run('<img src=x onerror=alert(1)>', '<script>attack</script>', result.id);
    const page = await call(env, req('/admin/leads', { cookie: admin.cookie })), text = await page.text();
    assert.match(text, /&lt;img/); assert.match(text, /&lt;script&gt;/); assert.doesNotMatch(text, /onsubmit=/);
    assert.match(text, /<details><summary>Delete/); assert.match(text, /KST/); assert.match(text, /500 leads/);
    assert.ok(text.includes(`/?lead=${result.id}`));
    const users = await (await call(env, req('/admin/api/users', { cookie: admin.cookie }))).json() as { users: unknown[] };
    assert.equal(users.users.length, 2); assert.doesNotMatch(JSON.stringify(users), /booth.invalid/);
    const adminPage = await (await call(env, req('/admin', { cookie: admin.cookie }))).text();
    assert.match(adminPage, /href="\/admin\/leads"/); assert.doesNotMatch(adminPage, /booth.invalid|Booth device/);
    const del = await call(env, req(`/admin/leads/${result.id}/delete`, { method: 'POST', cookie: admin.cookie }));
    assert.equal(where(del), '303 /admin/leads'); assert.equal(await row(env, result.id), null);
    assert.equal(env.DB.sqlite.prepare("SELECT target FROM audit WHERE what='booth-lead-delete'").get()?.target, result.id);
    assert.equal((await call(env, req(path, { cookie: admin.cookie }))).status, 404);
  });
  test('CSV has a UTF-8 BOM, every cell is escaped, formula prefixes are neutralized, and all asks are exported', async () => {
    const env = envForBooth(), b = await unlock(env), result = await lead(env, b), admin = await signIn(env, ADMIN);
    const s = session(); s.revisions.push({ ask: '=second ask', status: 'done' });
    env.DB.sqlite.prepare('UPDATE booth_leads SET company=?, note=?, use_case=?, session_json=? WHERE id=?')
      .run('=SUM(1,2)', 'line one\n"line two"', '@formula', JSON.stringify(s), result.id);
    const r = await call(env, req('/admin/leads.csv', { cookie: admin.cookie }));
    assert.equal(r.headers.get('Content-Type'), 'text/csv; charset=utf-8');
    assert.match(r.headers.get('Content-Disposition')!, /^attachment; filename=booth-leads-\d{4}-\d{2}-\d{2}\.csv$/);
    const raw = new Uint8Array(await r.arrayBuffer()); assert.deepEqual([...raw.slice(0,3)], [239,187,191]);
    const csv = new TextDecoder().decode(raw);
    assert.ok(csv.includes(csvCell('=SUM(1,2)'))); assert.ok(csv.includes(csvCell('line one\n"line two"')));
    assert.ok(csv.includes(csvCell('@formula'))); assert.ok(csv.includes(csvCell('A visitor use case | =second ask')));
    assert.ok(csv.includes(csvCell('+82 10-1234-5678'))); assert.ok(csv.includes('"Yes"'));
    assert.doesNotMatch(csv, /token_hash|booth.invalid/);
  });
});

describe('booth schema and deployment configuration', () => {
  test('0014 applies after 0001-0012; marketing is constrained, both indexes exist and device deletion preserves leads', () => {
    const db = new DatabaseSync(':memory:');
    const dir = new URL('../migrations/', import.meta.url);
    for (const file of readdirSync(dir).filter(n => /^00(0[1-9]|1[0-2])_/.test(n)).sort()) db.exec(readFileSync(new URL(file, dir), 'utf8'));
    db.exec(readFileSync(new URL('0014_booth_leads.sql', dir), 'utf8'));
    assert.deepEqual(db.prepare('PRAGMA foreign_key_list(booth_leads)').all(), []);
    const names = db.prepare("SELECT name FROM sqlite_master WHERE type='index'").all().map(r => r.name);
    assert.ok(names.includes('booth_leads_created')); assert.ok(names.includes('booth_leads_device'));
    db.exec("INSERT INTO booth_leads(id,device_id,token_hash,session_id,email,lang,consent_version,consent_at,use_case,session_json,created_at,updated_at) VALUES('l_test','deleted','hash','visit','guest@example.com','en','v',1,'ask','{}',1,1)");
    assert.equal(db.prepare('SELECT marketing FROM booth_leads').get()?.marketing, 0);
    assert.throws(() => db.exec('UPDATE booth_leads SET marketing=2'), /CHECK/); db.close();
  });
  test('booth deployment is isolated, cron-free, with explicit bindings and defaults; preflight fails closed', () => {
    const cfg = parseWranglerJsonc(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
    assert.equal(cfg.vars.BOOTH_MODE, undefined);
    const booth = cfg.env!.booth!;
    assert.equal(booth.name, 'alichitect-booth'); assert.deepEqual(booth.routes, [{ pattern: 'architect-booth.alikorea-demo.com', custom_domain: true }]);
    assert.deepEqual(booth.triggers, { crons: [] }); assert.equal(booth.workers_dev, false); assert.equal(booth.preview_urls, false);
    assert.equal(booth.vars!.ALLOWED_ORIGIN, 'https://architect-booth.alikorea-demo.com'); assert.equal(booth.vars!.BOOTH_MODE, '1');
    assert.equal(booth.vars!.TURNS_PER_DAY, '200'); assert.equal(booth.vars!.BOOTH_TURNS_PER_DAY, '1000');
    assert.equal(booth.vars!.BOOTH_LEADS_PER_DEVICE_DAY, '300'); assert.equal(booth.vars!.BOOTH_UTC_OFFSET_MIN, '540');
    assert.ok(!Object.keys(booth.vars!).some(k => /^(BD_|BUSINESS_CASE_)/.test(k)));
    assert.equal(booth.d1_databases![0].database_name, 'alichitect-booth'); assert.match(booth.d1_databases![0].database_id, /^[0-9a-f-]{36}$/); assert.notEqual(booth.d1_databases![0].database_id, cfg.d1_databases[0].database_id);
    assert.deepEqual(booth.send_email, [{ name: 'EMAIL', remote: true }]);
    assert.equal(booth.secrets, undefined, 'wrangler refuses to create a Worker whose required secrets are not set yet');
    assert.deepEqual(cfg.env!['booth-dev']!.secrets?.required, ['DASHSCOPE_API_KEY','SESSION_SECRET','BOOTH_PASSWORD']);
    assert.deepEqual(configProblems(cfg, { sdkInstalled: true }), []);
    assert.deepEqual(configProblems(cfg, { sdkInstalled: true, env: 'booth' }), []);
    const placeholder = structuredClone(cfg); placeholder.env!.booth!.d1_databases![0].database_id = '00000000-0000-0000-0000-000000000000';
    assert.ok(configProblems(placeholder, { sdkInstalled: true, env: 'booth' }).some(p => p.includes('placeholder')));
    assert.ok(configProblems({ ...cfg, vars: { ...cfg.vars, BOOTH_MODE: '0' } }, { sdkInstalled: true }).some(p => p.includes('BOOTH_MODE')));
    const valid = structuredClone(cfg); valid.env!.booth!.d1_databases![0].database_id = '12345678-1234-1234-1234-123456789abc';
    assert.deepEqual(configProblems(valid, { sdkInstalled: true, env: 'booth' }), []);
    valid.env!.booth!.vars!.BOOTH_MODE = '0'; valid.env!.booth!.vars!.ALLOWED_ORIGIN = ORIGIN;
    const failures = configProblems(valid, { sdkInstalled: true, env: 'booth' });
    assert.ok(failures.some(p => p.includes('BOOTH_MODE'))); assert.ok(failures.some(p => p.includes('ALLOWED_ORIGIN')));
    assert.equal(cfg.env!['booth-dev']!.vars!.ALLOWED_ORIGIN, 'http://localhost:8801');
    assert.equal(cfg.env!['booth-dev']!.vars!.MAIL_LOG, '1'); assert.deepEqual(cfg.env!['booth-dev']!.routes, []);
  });
});
