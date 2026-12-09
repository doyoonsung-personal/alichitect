// Deterministic SPA-only booth check. Uses mocked APIs; never contacts the booth Worker.
// Run after starting Vite on 5174: node scripts/e2e-booth.mjs [output-directory]
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import puppeteer from 'puppeteer-core';

const out = process.argv[2] ?? path.join(os.tmpdir(), 'alichitect-booth-review');
await mkdir(out, { recursive: true });
const fixture = JSON.parse(await readFile(new URL('../src/replay/fixtures/ha.json', import.meta.url), 'utf8'));
const events = fixture.turns[0].ev.map(([, event]) => event);
const workflowFixture = JSON.parse(await readFile(new URL('../src/replay/fixtures/stub-workflow.json', import.meta.url), 'utf8'));
let accountBody = { booth: true, turnsToday: 1, turnsPerDay: 200, expiresAt: Date.now() + 3600000 };
let adminSnapshot = null;
const health = { ok: true, keyConfigured: true, model: 'Qwen', endpoint: 'test', catalog: { version: 'test', entries: 1 },
  limits: { askChars: 20000, turns: 200, nodes: 150, requirements: 40, bodyBytes: 1000000 }, inFlight: 0, maxInFlight: 4, uptimeS: 1 };
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--no-sandbox', '--font-render-hinting=none'] });
const errors = [], requests = [], results = [];
const page = await browser.newPage();
page.on('pageerror', error => errors.push(error.message));
await page.setRequestInterception(true);
page.on('request', request => {
  const url = new URL(request.url());
  if (!url.pathname.startsWith('/api/') && !url.pathname.startsWith('/admin/api/')) return void request.continue();
  const respond = (body, status = 200) => request.respond({ status, contentType: 'application/json', body: JSON.stringify(body) });
  if (url.pathname === '/api/me') return void respond(accountBody);
  if (url.pathname.startsWith('/admin/api/booth-leads/')) return void respond({ id:'l_0123456789abcdef', contact:{email:'visitor@example.com',company:'Example Co'}, session:adminSnapshot });
  if (url.pathname === '/api/health') return void respond(health);
  if (url.pathname === '/api/session-title') return void respond({ title: 'Example architecture', titleVersion: 1 });
  if (url.pathname === '/api/turn') return void request.respond({ status: 200, contentType: 'application/x-ndjson', body: (JSON.parse(request.postData()).mode === 'workflow' ? workflowFixture.turns[0].ev.map(([,event]) => event) : events).map(e => JSON.stringify(e)).join('\n') + '\n' });
  if (url.pathname.startsWith('/api/booth/leads')) {
    requests.push({ path: url.pathname, body: JSON.parse(request.postData()) });
    return void respond(url.pathname === '/api/booth/leads' ? { id: 'l_0123456789abcdef', token: 'fixture-only-token', createdAt: Date.now() } : { ok: true, updatedAt: Date.now() }, url.pathname === '/api/booth/leads' ? 201 : 200);
  }
  return void respond({}, 404);
});
try {
  await page.setViewport({ width: 1366, height: 768 });
  await page.evaluateOnNewDocument(() => { localStorage.setItem('ab.sessions.v1', JSON.stringify({ v: 1, sessions: [] })); });
  await page.goto('http://127.0.0.1:5174/?booth=1', { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__ab?.store.getState().conn.mode === 'live');
  assert.equal(await page.$('.menu--account, .menu--sessions, [data-changelog-link]'), null);
  await page.type('.brief__input', 'Example architecture for visual testing');
  await page.click('.brief button[type=submit]');
  await page.waitForSelector('.booth-card');
  await page.waitForFunction(() => !window.__ab.store.getState().work);
  assert.equal(await page.$('.pricing-toggle, .xp, .menu--account, .menu--sessions, [data-changelog-link]'), null);
  const localBefore = await page.evaluate(() => localStorage.getItem('ab.sessions.v1'));
  for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 800], [768, 1024]]) {
    await page.setViewport({ width, height });
    for (const lang of ['en', 'ko', 'zh', 'ja']) for (const theme of ['light', 'dark']) {
      await page.evaluate(({ lang, theme }) => { window.__ab.controller.setLanguage(lang); document.documentElement.dataset.theme = theme; }, { lang, theme });
      await new Promise(resolve => setTimeout(resolve, 80));
      const geometry = await page.evaluate(() => {
        const box = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { x:r.x, y:r.y, right:r.right, bottom:r.bottom, height:r.height }; };
        return { lead: box('.booth-card'), composer: box('.cmp'), products: box('.pp'), stage: box('.stage'), header: box('.header'),
          overflow: document.documentElement.scrollWidth > innerWidth };
      });
      assert.ok(geometry.lead.x >= geometry.stage.x, JSON.stringify(geometry));
      assert.ok(geometry.lead.bottom <= geometry.products.y, JSON.stringify(geometry));
      assert.ok(geometry.lead.y >= geometry.header.bottom, JSON.stringify(geometry));
      assert.ok(geometry.lead.x >= geometry.composer.right || geometry.lead.bottom <= geometry.composer.y, JSON.stringify(geometry));
      assert.equal(geometry.overflow, false, JSON.stringify(geometry));
      await page.click('.booth-card .btn--primary');
      await page.waitForSelector('dialog[open]');
      assert.equal(await page.evaluate(() => document.activeElement.name), 'email');
      await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift');
      assert.equal(await page.evaluate(() => !!document.activeElement.closest('dialog')), true);
      const dialog = await page.evaluate(() => { const r = document.querySelector('dialog').getBoundingClientRect(); return { y:r.y, bottom:r.bottom, scroll:document.querySelector('dialog').scrollHeight, height:r.height }; });
      assert.ok(dialog.y >= 0 && dialog.bottom <= height, JSON.stringify(dialog));
      if ((width === 768 && theme === 'dark') || (width === 1366 && theme === 'light')) await page.screenshot({ path: path.join(out, 'form-' + lang + '-' + theme + '-' + width + '.png') });
      await page.keyboard.press('Escape'); await page.waitForSelector('dialog', { hidden:true });
      assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-booth-lead-trigger')), true);
      // Reset only the offer state for the next viewport; keep the same mocked architecture.
      await page.evaluate(() => { const { controller, store } = window.__ab; controller.lead.reset(); controller.lead.commit(store.getState().session); });
      results.push({ width, height, lang, theme });
    }
  }
  await page.setViewport({ width:1366, height:768 });
  await page.evaluate(() => { window.__ab.controller.setLanguage('en'); document.documentElement.dataset.theme='light'; });
  await page.screenshot({ path:path.join(out,'prompt-en-1366.png') });
  await page.click('.pp__handle');
  await new Promise(resolve => setTimeout(resolve, 300));
  await page.screenshot({ path:path.join(out,'prompt-products-open-en-1366.png') });
  const panelOverlap = await page.evaluate(() => document.querySelector('.booth-card').getBoundingClientRect().bottom > document.querySelector('.pp').getBoundingClientRect().top);
  assert.equal(panelOverlap, false);
  await page.click('.booth-card .btn--ghost');
  assert.equal(await page.$('.booth-card'), null);
  await page.click('[data-booth-lead-trigger]');
  await page.type('input[name=email]', 'visitor@example.com');
  await page.type('input[name=company]', 'Example Co');
  await page.click('input[name=consent]');
  await page.click('dialog button[type=submit]');
  await page.waitForFunction(() => window.__ab.controller.lead.getState().sent);
  assert.equal(requests.length, 1);
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('ab.sessions.v1')).sessions[0]);
  assert.deepEqual(requests[0].body.session, saved);
  await page.click('[data-booth-lead-trigger]');
  await page.click('input[name=email]');
  await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control');
  await page.type('input[name=email]', 'corrected@example.com');
  await page.click('dialog button[type=submit]');
  await page.waitForFunction(() => !window.__ab.controller.lead.getState().sending);
  assert.equal(requests[1]?.body.contact.email, 'corrected@example.com', JSON.stringify(await page.evaluate(() => ({state:window.__ab.controller.lead.getState(),value:document.querySelector('input[name=email]')?.value,consent:document.querySelector('input[name=consent]')?.checked}))));
  await page.type('.cmp textarea', 'Private draft');
  await page.evaluate(() => window.__ab.controller.newSession());
  await page.waitForSelector('.brief__input');
  assert.equal(await page.$$eval('.app--working', els => els.length), 0);
  assert.equal(await page.$eval('.brief__input', e => e.value), '');
  assert.equal(await page.evaluate(() => Object.keys(sessionStorage).filter(k => k.startsWith('ab.')).length), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem('ab.sessions.v1')), localBefore);
  // Workflow header, products panel and offer also fit at every requested size/language.
  await page.evaluate(() => window.__ab.controller.submit('Example workflow for visual testing', {mode:'workflow'}));
  await page.waitForSelector('.booth-card');
  for (const [width,height] of [[1920,1080],[1366,768],[1280,800],[768,1024]]) {
    await page.setViewport({width,height});
    for (const lang of ['en','ko','zh','ja']) {
      await page.evaluate(lang => { window.__ab.controller.setLanguage(lang); window.__ab.controller.setPanelOpen(true); }, lang);
      await new Promise(resolve => setTimeout(resolve,300));
      const bounds = await page.evaluate(() => {
        const card=document.querySelector('.booth-card').getBoundingClientRect(), panel=document.querySelector('.pp').getBoundingClientRect(), header=document.querySelector('.header').getBoundingClientRect();
        return {cardTop:card.top, cardBottom:card.bottom, panelTop:panel.top, headerBottom:header.bottom,overflow:document.documentElement.scrollWidth>innerWidth};
      });
      if (!(bounds.cardTop>=bounds.headerBottom && bounds.cardBottom<=bounds.panelTop)) { await page.screenshot({path:path.join(out,'workflow-failure.png')}); console.log(await page.evaluate(()=>({scrollY,html:document.documentElement.scrollHeight, nodes:[...document.querySelectorAll('.app,.header,.work,.stage,.stage__panel,.booth-lead,.pp')].map(e=>({cls:e.className,rect:JSON.stringify(e.getBoundingClientRect()),height:getComputedStyle(e).height,bottom:getComputedStyle(e).bottom,position:getComputedStyle(e).position,panel:getComputedStyle(e).getPropertyValue('--panel-open-h')}))}))); }
      assert.ok(bounds.cardTop>=bounds.headerBottom && bounds.cardBottom<=bounds.panelTop, JSON.stringify({width,height,lang,...bounds}));
      assert.equal(bounds.overflow,false);
      if(width===768 && lang==='ko') await page.screenshot({path:path.join(out,'workflow-ko-768.png')});
    }
  }
  // Virtualize only long timers for the idle monitor; no real five-minute wait.
  await page.evaluate(() => {
    const nativeNow=Date.now, nativeSet=window.setTimeout, nativeClear=window.clearTimeout;
    let now=nativeNow(), next=-1; const jobs=new Map();
    Date.now=()=>now;
    window.setTimeout=(fn,ms,...args)=>{if(ms<1000)return nativeSet(fn,ms,...args); const id=next--;jobs.set(id,{at:now+ms,fn:()=>fn(...args)});return id;};
    window.clearTimeout=id=>{if(id<0)jobs.delete(id);else nativeClear(id);};
    window.__boothClock={advance(ms){const end=now+ms;for(;;){const job=[...jobs].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!job)break;now=job[1].at;jobs.delete(job[0]);job[1].fn();}now=end;},restore(){Date.now=nativeNow;window.setTimeout=nativeSet;window.clearTimeout=nativeClear;}};
    window.__ab.controller.newSession();
  });
  await page.waitForSelector('.brief__input');
  await page.evaluate(() => window.__boothClock.advance(360000));
  assert.equal(await page.$('dialog[open]'),null);
  await page.click('.example');
  assert.ok(await page.$eval('.brief__input', e => e.value.length > 0));
  await page.evaluate(() => window.__boothClock.advance(300000));
  await page.waitForSelector('.booth-dialog--idle[open]');
  await page.screenshot({path:path.join(out,'idle-ko-768.png')});
  await page.click('.booth-dialog--idle button');
  await page.waitForSelector('dialog',{hidden:true});
  await page.evaluate(() => window.__boothClock.advance(329000));
  await page.waitForSelector('.booth-dialog--idle[open]');
  await page.evaluate(() => window.__boothClock.advance(1000));
  await page.waitForSelector('dialog',{hidden:true});
  assert.equal(await page.$eval('.brief__input',e=>e.value),'');
  await page.evaluate(() => window.__boothClock.restore());
  // The admin opener creates a fresh, persistent full-builder copy and removes the URL parameter.
  adminSnapshot=saved;
  accountBody={email:'admin@example.com',name:'Admin',role:'admin',turnsToday:0,turnsPerDay:null,links:{account:'/account',admin:'/admin',signOut:'/auth/logout'}};
  await page.goto('http://127.0.0.1:5174/?lead=l_0123456789abcdef', {waitUntil:'networkidle0'});
  await page.waitForSelector('.menu--account');
  assert.equal(new URL(page.url()).searchParams.has('lead'),false);
  const imported=await page.evaluate(()=>window.__ab.store.getState());
  assert.equal(imported.booth,false); assert.notEqual(imported.session.id,saved.id);
  assert.match(imported.session.title,/Example Co/);
  assert.ok(await page.$('.pricing-toggle'));
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('ab.sessions.v1')).sessions.some(s=>s.id===window.__ab.store.getState().session.id)));
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ checks:results.length, requests:requests.length, errors, screenshots:out, result:'passed' }, null, 2));
} finally { await browser.close(); }
