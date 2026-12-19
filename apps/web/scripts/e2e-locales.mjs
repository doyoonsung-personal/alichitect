// Run after npm run build with node --import ./scripts/alias.mjs scripts/e2e-locales.mjs.
// Chrome only visits the local preview. Account and health are fixtures, and no model is called.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import { LANGS } from '../../../packages/core/src/languages.ts';
import { proposalTitle, xt } from '../src/export/strings.ts';
import { playFixture } from './export/node-env.ts';

const account = { id: 'fixture', email: 'tester@example.org', name: 'Sample', role: 'member', turnsToday: 0,
  turnsPerDay: 20, links: { account: '/account', admin: null, signOut: '/auth/logout', keys: '/account/keys' } };
const record = { ...playFixture('korean', 'ko').getState().session, replayOf: null, titleVersion: 1 };
const health = { ok: true, keyConfigured: true, endpoint: 'test.local', maxInFlight: 1, inFlight: 0, catalog: { version: 'test', entries: 223 }, model: 'test', limits: { askChars: 6000 } };
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(p => p && existsSync(p));
const server = await preview({ preview: { host: '127.0.0.1', port: 5197, strictPort: true, open: false } });
const url = 'http://127.0.0.1:5197';
const errors = [];
let browser;
try {
  browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.setRequestInterception(true);
  page.on('request', req => {
    const { origin, pathname } = new URL(req.url());
    if (origin !== url && !req.url().startsWith('data:')) return req.abort();
    if (pathname === '/api/release-notice') return req.respond({ status: 204 });
    if (!pathname.startsWith('/api/')) return req.continue();
    const value = pathname === '/api/me' ? account : pathname === '/api/health' ? health : undefined;
    if (!value) errors.push('Unexpected API call ' + pathname);
    return req.respond({ status: value ? 200 : 404, contentType: 'application/json', body: JSON.stringify(value ?? {}) });
  });
  page.on('pageerror', e => errors.push(e.stack));
  await page.goto(url + '/?lang=ja', { waitUntil: 'networkidle0' });
  for (const mode of ['landing', 'session']) {
    if (mode === 'session') {
      await page.evaluate(session => {
        const scope = encodeURIComponent('account:fixture');
        localStorage.setItem('ab.sessions.v2.' + scope, JSON.stringify({ v: 1, sessions: [session] }));
        sessionStorage.setItem('ab.tab.session.' + scope, session.id);
      }, record);
      await page.reload({ waitUntil: 'networkidle0' });
      await page.waitForSelector('.xp > button', { timeout: 5000 });
    }
    for (const lang of LANGS) {
      await page.setViewport({ width: 1440, height: 900 });
      await page.click('.menu--lang > button');
      const selector = '.menu--lang [role="menuitemradio"][lang="' + lang + '"]';
      await page.waitForSelector(selector, { timeout: 1800 });
      assert.equal(await page.$$eval('.menu--lang [role=menuitemradio]', items => items.length), LANGS.length);
      assert.equal(await page.$eval('.menu--lang [aria-checked=true] .menu__check', el => getComputedStyle(el).visibility), 'visible');
      await page.click(selector);
      await page.waitForFunction(l => document.documentElement.lang === l && !document.querySelector('.menu--lang [role=menu]'), {}, lang);
      assert.equal(new URL(page.url()).searchParams.get('lang'), lang);
      if (mode === 'session') {
        await page.click('.xp > button');
        await page.waitForSelector('.xp__input');
        assert.equal(await page.$eval('.xp__input', node => node.value), proposalTitle(lang));
        assert.deepEqual(await page.$$eval('.xp__option button', buttons => buttons.map(b => [
          b.type, b.classList.contains('btn--primary'), document.getElementById(b.getAttribute('aria-describedby'))?.textContent.trim(),
        ])), [
          ['submit', true, xt(lang, 'dialog.hint') + ' ' + xt(lang, 'dialog.usage')],
          ['button', false, xt(lang, 'dialog.sessionHint')],
        ], lang + ' online export choices');
      }
      for (const width of [1440, 1024, 768, 390]) {
        await page.setViewport({ width, height: 844 });
        const issues = await page.evaluate(async mode => {
          await document.fonts.ready;
          await new Promise(requestAnimationFrame);
          const problems = [];
          if (document.body.scrollWidth > innerWidth + 1) problems.push('page width ' + document.body.scrollWidth);
          for (const selector of mode === 'session'
            ? ['.header__right', '.xp__panel', '.xp__actions button', '.menu--lang > button']
            : ['.landing__util', '.landing__stack', '.discovery-entry .btn', '.menu--lang > button']) {
            const nodes = document.querySelectorAll(selector);
            if (!nodes.length) problems.push('missing ' + selector);
            for (const el of nodes) {
              const box = el.getBoundingClientRect();
              if (box.left < -1 || box.right > innerWidth + 1 || box.width === 0) {
                problems.push(selector + ' ' + Math.round(box.left) + ' to ' + Math.round(box.right));
              }
            }
          }
          return problems;
        }, mode);
        if (issues.length) errors.push([mode, lang, width, ...issues]);
        if (process.env.SHOTS && ['en','ko','fr','te','bn'].includes(lang) && [390, 1440].includes(width))
          await page.screenshot({ path: process.env.SHOTS + '/' + mode + lang + width + '.png' });
      }
      if (mode === 'session') await page.keyboard.press('Escape');
    }
    await page.click('.menu--account > button');
    await page.waitForSelector('.menu--account a');
    assert.ok(await page.$eval('.menu--account a', el => new URL(el.href).searchParams.get('lang') === document.documentElement.lang));
    await page.keyboard.press('Escape');
    console.log(mode, LANGS.length, 'languages tested');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
