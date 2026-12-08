// Local SPA only: API calls are mocked and external requests are blocked.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { calculateSolutionEstimate, pricingDesignKey } from '@ali/core/solution-pricing.ts';
import type { SessionMemory } from '@ali/core/types.ts';

test('regional pricing controls recompute and show mixed-region provenance in the rendered SPA', async () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const output = fileURLToPath(new URL('../../../../tmp/pricing-ui/', import.meta.url));
  mkdirSync(output, { recursive: true });
  const server = await createServer({ root, configLoader: 'native', cacheDir: mkdtempSync(join(tmpdir(), 'regional-pricing-ui-')),
    server: { host: '127.0.0.1', port: 0 } });
  await server.listen();
  const url = server.resolvedUrls!.local[0];
  const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`, '/usr/bin/google-chrome'].find(p => p && existsSync(p));
  const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--no-sandbox'] }).catch(async error => {
    await server.close(); throw error;
  });
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (request.url().includes('/api/')) return void request.respond({ status: 200, contentType: 'application/json', body: '{}' });
      if (!request.url().startsWith(url) && !request.url().startsWith('data:')) return void request.abort();
      void request.continue();
    });
    await page.evaluateOnNewDocument(() => localStorage.setItem('ab.lang', 'en'));
    await page.setViewport({ width: 1440, height: 1000 });
    await page.goto(url);
    await page.waitForFunction('!!window.__ab');
    const memory: SessionMemory = { turns: [], requirements: [], tombstones: [],
      graph: { nodes: {}, edges: {}, groups: {}, recs: [] },
      workflow: { nodes: { ai: { id: 'ai', kind: 'ai', task: 'classify', ai: 'qwen4-max', label: 'Classify' } }, edges: {}, groups: {} },
      workflowSettings: { region: 'ap-southeast-1' },
      estimate: { runsPerMonth: 1000, scope: 'international', steps: { ai: { inTokens: 1000, outTokens: 100 } } },
    };
    await page.evaluate(memory => {
      const { store, controller } = (window as any).__ab;
      store.dispatch({ type: 'session/open', now: 1, record: { ...store.getState().session, mode: 'workflow', memory } });
      controller.setPanelOpen(true);
    }, memory);
    const regionSelect = '.workflow-settings > label:nth-of-type(1) select';
    const scopeSelect = '.workflow-settings > label:nth-of-type(2) select';
    await page.waitForSelector(regionSelect);
    assert.equal(await page.$$eval(regionSelect + ' option', options => options.length), 5);
    const monthly = () => page.$eval('.wf-cost > table tbody tr:first-child td:last-child', e => e.textContent);
    assert.equal(await monthly(), '$1.95');
    await page.select(scopeSelect, 'global');
    await page.waitForFunction(() => document.querySelector('.wf-cost > table tbody tr:first-child td:last-child')?.textContent === '$1.84');
    await page.select(scopeSelect, 'international');
    await page.select(regionSelect, 'ap-northeast-1');
    await page.waitForFunction(() => document.querySelector('.wf-cost')?.textContent?.includes('ap-northeast-1 · Global · 2026-12-08'));
    assert.equal(await monthly(), '$1.84');
    await page.select(regionSelect, 'us-east-1');
    await page.waitForFunction(() => document.querySelector('.wf-cost')?.textContent?.includes('us-east-1 · United States · 2026-12-08'));
    assert.equal(await monthly(), '$1.95');
    for (const lang of ['en', 'ko', 'zh']) for (const width of [1440, 390]) {
      await page.setViewport({ width, height: 1000 });
      await page.evaluate(lang => (window as any).__ab.controller.setLanguage(lang), lang);
      await page.$eval('.wf-cost', e => e.scrollIntoView());
      await page.screenshot({ path: join(output, `workflow-${lang}-${width}.png`) });
      const text = await page.$eval('.wf-cost', e => e.textContent ?? '');
      assert.ok(text.includes('2026-12-08')); assert.doesNotMatch(text, /workflow\.cost\.priceBasis|\?\?/);
    }
    memory.graph.groups = {
      sg: { id: 'sg', kind: 'region', label: 'Singapore', parent: null },
      kl: { id: 'kl', kind: 'region', label: 'Kuala Lumpur', parent: null },
    };
    const estimate = calculateSolutionEstimate({ assumptions: [], unknowns: [], items: [
      { label: 'Singapore server', basis: 'catalog', rateId: 'sg-g7-large-hour', period: 'monthly', quantity: 730 },
      { label: 'Kuala Lumpur server', basis: 'catalog', rateId: 'sg-g7-large-hour', period: 'monthly', quantity: 730 },
    ] });
    await page.evaluate(({ memory, pricing }) => {
      const { store } = (window as any).__ab;
      store.dispatch({ type: 'session/open', now: 2, record: { ...store.getState().session, memory, pricing, pricingOpen: true } });
    }, { memory, pricing: { messages: [], estimate, designKey: pricingDesignKey(memory) } });
    for (const lang of ['en', 'ko', 'zh']) for (const width of [1440, 390]) {
      await page.setViewport({ width, height: 1000 });
      await page.evaluate(lang => (window as any).__ab.controller.setLanguage(lang), lang);
      await page.$eval('.pricing-summary', e => e.scrollIntoView());
      const text = await page.$eval('.pricing-summary', e => e.textContent ?? '');
      assert.ok(text.includes('ap-southeast-1 · 2026-11-04; ap-southeast-3 · 2026-12-08'));
      await page.screenshot({ path: join(output, `solution-${lang}-${width}.png`) });
    }
    // A generic legacy line must also respect a node's region when reopened in the cost panel.
    memory.graph.nodes.web = { id: 'web', label: 'Web server', product: 'ecs', group: 'kl' };
    const legacy = calculateSolutionEstimate({ assumptions: [], unknowns: [], items: [
      { label: 'Web server', basis: 'catalog', rateId: 'sg-g7-large-hour', period: 'monthly', quantity: 730 },
    ] });
    await page.evaluate(({ memory, pricing }) => {
      const { store } = (window as any).__ab;
      store.dispatch({ type: 'session/open', now: 3, record: { ...store.getState().session, memory, pricing, pricingOpen: true } });
    }, { memory, pricing: { messages: [], estimate: legacy, designKey: pricingDesignKey(memory) } });
    await page.waitForFunction(() => document.querySelector('.pricing-totals')?.textContent?.includes('$59.79'));
    assert.ok(await page.$('.pricing-summary .pricing-warning'));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await server.close(); }
});
