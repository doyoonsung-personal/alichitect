// Render the real Worker pages with in-memory test data, no model calls, email or deployment.
// node scripts/booth-pages-check.mjs (screenshots under .wrangler/booth-checks/pages)
import http from 'node:http';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import worker from '../src/index.ts';
import { ADMIN, Browser, makeCtx, makeEnv, signIn, req } from '../test/helpers.ts';
import { createLead } from '../src/booth-leads.ts';
import { currentBoothDevice } from '../src/booth.ts';
import { BOOTH_CONSENT_VERSION } from '../../../packages/core/src/booth.ts';

const serveOnly = process.argv.includes('--serve');
const out = fileURLToPath(new URL('../.wrangler/booth-checks/pages/', import.meta.url));
mkdirSync(out, { recursive: true });
const executablePath = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(existsSync);
if (!executablePath) throw Error('Chrome not installed');
const env = makeEnv({ BOOTH_MODE: '1', BOOTH_PASSWORD: 'example-booth-password', DASHSCOPE_API_KEY: undefined });
const kiosk = new Browser(env);
await kiosk.post('/booth', { password: 'example-booth-password' });
const device = await currentBoothDevice(req('/', { cookie: kiosk.cookie }), env);
const fixture = { contact: { email: 'example@example.com', name: 'Example visitor', company: 'Example company', phone: '+82 10-0000-0000', jobTitle: 'Example architect', note: 'Example data only' },
  consent: { accepted: true, version: BOOTH_CONSENT_VERSION, marketing: true }, lang: 'en',
  session: { id: 'example_visit', title: 'Example diagram', memory: { graph: { nodes: { ecs: { product: 'ecs' } } }, turns: [] }, revisions: [{ ask: 'Example: design an application with a managed database and secure public access.', status: 'done' }] } };
await createLead(new Request('https://example.invalid/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fixture) }), env, device.user.id);
const admin = await signIn(env, ADMIN);
let accountCookie = '';
const server = http.createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, env.ALLOWED_ORIGIN);
    if (/^\/brand\/[\w.-]+\.svg$/.test(url.pathname)) {
      outgoing.writeHead(200, { 'Content-Type': 'image/svg+xml' });
      outgoing.end(readFileSync(new URL('../../web/public' + url.pathname, import.meta.url))); return;
    }
    const headers = new Headers();
    for (const [key, value] of Object.entries(incoming.headers)) if (typeof value === 'string') headers.set(key, value);
    headers.set('Cookie', [incoming.headers.cookie, serveOnly && url.pathname.startsWith('/admin') ? admin.cookie : accountCookie].filter(Boolean).join('; '));
    headers.set('CF-Connecting-IP', '198.51.100.21');
    const chunks = [];
    for await (const chunk of incoming) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const ctx = makeCtx();
    const response = await worker.fetch(new Request(url, { method: incoming.method, headers, body: body.length ? body : undefined }), env, ctx);
    await ctx.flush();
    const h = Object.fromEntries(response.headers);
    if (response.headers.getSetCookie().length) h['set-cookie'] = response.headers.getSetCookie();
    outgoing.writeHead(response.status, h); outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (e) { outgoing.writeHead(500); outgoing.end('Fixture server failed'); console.error(e); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
env.ALLOWED_ORIGIN = origin;
const childEnv = { ...process.env };
for (const key of Object.keys(childEnv)) if (/^(CLOUDFLARE_|DASHSCOPE_API_KEY|ANTHROPIC_API_KEY|BOOTH_PASSWORD|SESSION_SECRET)/i.test(key)) delete childEnv[key];
let browser;
if (serveOnly) {
  console.log(`Example pages only: ${origin}/booth and ${origin}/admin/leads`);
} else try {
  browser = await puppeteer.launch({ executablePath, headless: true, pipe: true, env: childEnv, userDataDir: out + 'chrome-profile', args: ['--no-first-run', '--no-default-browser-check'] });
  console.log("Test browser launched");
  const errors = [];
  let checks = 0;
  for (const lang of ['en', 'ko', 'zh', 'ja']) {
    for (const width of [1440, 390]) {
      console.log(`Rendering ${lang} at ${width}px`);
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error' && /Content Security Policy|Refused to/.test(m.text())) errors.push(m.text()); });
      await page.setViewport({ width, height: 900 });
      await page.setExtraHTTPHeaders({ 'Accept-Language': lang });
      accountCookie = '';
      await page.goto(origin + '/booth', { waitUntil: 'networkidle0' });
      assert.equal(await page.$eval('html', el => el.lang), lang);
      assert.equal(await page.$$eval('input', els => els.length), 1);
      assert.ok(await page.$('a[href="/login"]'));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: out + `unlock-${lang}-${width}.png` }); checks++;
      if (width === 1440) {
        await page.type('#password', 'wrong-password');
        await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('button[type="submit"]')]);
        assert.ok(await page.$('[role="alert"]'));
        await page.screenshot({ path: out + `unlock-error-${lang}.png` }); checks++;
      }
      accountCookie = admin.cookie;
      await page.goto(origin + '/admin/leads', { waitUntil: 'networkidle0' });
      assert.equal(await page.$$eval('tbody tr', els => els.length), 1);
      await page.screenshot({ path: out + `leads-${lang}-${width}.png` }); checks++;
      assert.ok(await page.$('a[href^="/?lead="]'));
      await page.$$eval('td:last-child details', els => els.forEach(el => { el.open = true; }));
      assert.ok(await page.$('form[action$="/delete"] button'));
      await context.close();
    }
  }
  assert.deepEqual(errors, []);
  console.log(`Rendered ${checks} page states (EN/KO/ZH/JA, 1440 and 390 px); no page errors or CSP violations.`);
  console.log('Screenshots: ' + out);
} finally { if (browser) await browser.close(); await new Promise(resolve => server.close(resolve)); env.DB.sqlite.close(); }
