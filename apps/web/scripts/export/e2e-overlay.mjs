// The proposal overlay in the real app (headless Chrome): screenshots of the in-progress and failure states in light and
// dark, at 1440x900 and 1040x800, in English and Korean, plus the behaviour around them: the dialog is modal and the
// workspace inert, Escape does not stop the writing, Stop aborts and downloads nothing, a finished draft downloads a PDF
// with the business sections (twice in a row, long after the click), and session downloads never contact the writer.
// No server is needed: /api/health and /api/proposal are stubbed in the page (fetch is replaced before the app loads),
// and the drafted sections come from scripts/export/drafts/. Run against your own Vite dev server on 5185-5199:
//   npx vite --port 5186 --strictPort     (in apps/web)
//   node --import ./scripts/alias.mjs scripts/export/e2e-overlay.mjs [http://localhost:5186] [--behaviour-only]
// Output: screenshots/export/overlay/run-*/*.png. Set ALI_QA_OUTPUT for a different screenshots directory.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { inspectPdf } from './inspect.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const base = process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? 'http://localhost:5186';
const root = path.resolve(process.env.ALI_QA_OUTPUT ?? path.join(here, '../../screenshots'), 'export/overlay');
mkdirSync(root, { recursive: true });
const out = mkdtempSync(path.join(root, 'run-'));
const dl = path.join(out, 'downloads');
mkdirSync(dl, { recursive: true });
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`].find((p) => p && existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const draftOf = (id) => JSON.parse(readFileSync(path.join(here, 'drafts', `${id}.json`), 'utf8'));
const LANGS = {
  en: { fixture: 'residency', draft: draftOf('residency-en'), title: 'Customer portal', customer: 'Acme Pay Pte Ltd', quota: "You have used today's 30 turns, and writing a proposal counts as one. The limit resets at 00:00 UTC. You can still download the basic version." },
  ko: { fixture: 'korean', draft: draftOf('korean-ko'), title: '배달 앱 제안서', customer: '한빛푸드', quota: '오늘의 요청 30회를 모두 사용했습니다(제안서 작성도 1회로 계산됩니다). 제한은 00:00 UTC에 초기화됩니다. 기본 버전은 계속 다운로드할 수 있습니다.' },
};

/** The sections a draft streams, in the writer's order. */
function sectionsOf(d) {
  return [
    { k: 'exec', text: d.exec },
    ...d.needs.map((n) => ({ k: 'need', ...n })),
    ...d.outcomes.map((o) => ({ k: 'outcome', ...o })),
    ...(d.sections ?? []).map((s) => ({ k: 'section', ...s })),
    ...Object.entries(d.why).map(([product, text]) => ({ k: 'why', product, text })),
    ...d.tradeoffs.map((t) => ({ k: 'tradeoff', ...t })),
    ...d.next.map((text) => ({ k: 'next', text })),
  ].map((section) => ({ type: 'section', section }));
}

/**
 * Scenarios for the stubbed POST /api/proposal, as [delay ms, event] lists. 'hang' keeps the stream open after the
 * last event (the in-progress shots); a status event shows the quiet "taking longer" note.
 */
function scenario(kind, l) {
  // Stream authored chapters during progress. The older need/outcome steps are hidden in this overlay.
  const secs = sectionsOf(kind === 'done' ? l.draft : { ...l.draft, sections: l.draft.outcomes, needs: [], outcomes: [], why: {} });
  if (kind === 'progress') return { events: secs.slice(0, 1 + l.draft.outcomes.length).map((e) => [180, e]), hang: true };
  if (kind === 'slow') return { events: [...secs.slice(0, 3).map((e) => [150, e]), [100, { type: 'status', code: 'retry', text: '' }]], hang: true };
  // cut off before 'done': retryable, so all three ways forward show
  if (kind === 'failed') return { events: secs.slice(0, 4).map((e) => [150, e]), hang: false };
  // refused before writing (today's turns are used up): the Worker's proposal copy (fatal.proposal-quota-exceeded),
  // not retryable as apps/worker/src/proposal.ts sends it, so the server's own words and no Try again
  if (kind === 'quota') return { events: [[150, { type: 'fatal', code: 'quota-exceeded', message: l.quota, retryable: false }]], hang: false };
  if (kind === 'done') return { events: [...secs.map((e) => [40, e]), [6000, { type: 'done', draft: l.draft }]], hang: false };
  return { events: [], hang: true };
}

// The recording predates audience-specific proposals. Exercise both formats on consecutive requests.
const chapter = { title: 'Where portal records stay', text: 'Confirm the regional boundary before accepting the pilot.' };

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const problems = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) problems.push(what);
};

async function openApp({ lang, theme, width, height, kind, mode = 'live' }) {
  const l = LANGS[lang];
  const page = await browser.newPage();
  await page.setViewport({ width, height });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await page.evaluateOnNewDocument(
    (theme, sc, second) => {
      localStorage.clear();
      localStorage.setItem('ab.theme', theme);
      const real = window.fetch.bind(window);
      const enc = new TextEncoder();
      window.__proposalCalls = 0;
      window.fetch = async (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input, location.href).pathname;
        if (url === '/api/me') return Response.json({ local: true });
        if (url === '/api/health') return Response.json({
          ok: true, model: 'qwen4-max', endpoint: 'stub.invalid', catalog: { version: '2026-10-31', entries: 223 },
          limits: { askChars: 4000, turns: 40, nodes: 80, requirements: 12, bodyBytes: 200000 },
          keyConfigured: true, inFlight: 0, maxInFlight: 4, uptimeS: 60,
        });
        if (url.startsWith('/api/') && url !== '/api/proposal') return Response.json({}, { status: 404 });
        if (!url.endsWith('/api/proposal')) return real(input, init);
        window.__proposalCalls++;
        const response = window.__proposalCalls === 2 && second ? second : sc;
        const signal = init?.signal;
        const body = new ReadableStream({
          async start(ctl) {
            let dead = false;
            signal?.addEventListener('abort', () => {
              dead = true;
              try {
                ctl.error(new DOMException('The operation was aborted.', 'AbortError'));
              } catch {}
            });
            for (const [ms, ev] of response.events) {
              await new Promise((r) => setTimeout(r, ms));
              if (dead) return;
              ctl.enqueue(enc.encode(JSON.stringify(ev) + '\n'));
            }
            if (!response.hang && !dead) ctl.close();
          },
        });
        return new Response(body, { headers: { 'Content-Type': 'application/x-ndjson' } });
      };
    },
    theme,
    scenario(kind, l),
    kind === 'done' ? scenario(kind, { draft: { ...l.draft, audience: 'client', sections: [chapter], needs: [], why: {} } }) : null,
  );
  await page.goto(`${base}/?replay=${l.fixture}&speed=instant&lang=${lang}`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.cv-card', { timeout: 20000 });
  await sleep(600);
  // Leaving replay alone doesn't update conn.mode. Explicitly simulate the intended connection.
  if (mode !== 'replay') await page.evaluate(mode => {
    const { store } = window.__ab;
    store.dispatch({ type: 'replay/set', replay: null });
    store.dispatch({ type: 'conn/set', mode, health: mode === 'live' ? store.getState().conn.health : null, now: Date.now() });
  }, mode);
  await sleep(200);
  return { page, errors, l };
}

let exports = 0;
/** Opens the dialog and downloads, with a title of its own, so no download can overwrite (and hide) another. */
async function startExport(page, l, open = true, enter = false) {
  if (open) {
    await (await page.waitForSelector('.xp > button:not([disabled])')).click();
    await page.waitForSelector('.xp__panel');
  }
  const inputs = await page.$$('.xp__input');
  await inputs[0].click();
  await page.keyboard.down('Control');
  await page.keyboard.press('a');
  await page.keyboard.up('Control');
  await page.keyboard.type(`${l.title} ${++exports}`);
  if (open) await inputs[1].type(l.customer);
  if (enter) await inputs[0].press('Enter');
  else await page.click('.xp__generate');
  await page.waitForSelector('.dov__panel');
}

const pdfs = () => readdirSync(dl).filter((n) => n.endsWith('.pdf'));

// ---------- screenshots: in progress and failed, light and dark, two sizes, en and ko ----------
for (const lang of process.argv.includes('--behaviour-only') ? [] : ['en', 'ko']) {
  for (const theme of ['light', 'dark']) {
    for (const [width, height] of [[1440, 900], [1040, 800]]) {
      for (const kind of ['progress', 'failed']) {
        const { page, errors, l } = await openApp({ lang, theme, width, height, kind });
        await startExport(page, l);
        await sleep(kind === 'progress' ? 3600 : 1400);
        const name = `overlay-${kind}-${lang}-${theme}-${width}x${height}.png`;
        await page.screenshot({ path: path.join(out, name) });
        if (errors.length) check(false, `${name}: page errors ${errors.join('; ')}`);
        await page.close();
      }
    }
  }
}

// ---------- behaviour ----------
{
  // modal: role, focus inside, the workspace inert; Escape does nothing while writing; Stop aborts and downloads nothing
  const { page, l } = await openApp({ lang: 'en', theme: 'light', width: 1440, height: 900, kind: 'progress' });
  await startExport(page, l, true, true);
  await sleep(1500);
  check(await page.evaluate(() => window.__proposalCalls === 1), 'Enter in the title requests exactly one online proposal');
  const m = await page.evaluate(() => {
    const d = document.querySelector('.dov__panel');
    return { role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), focusInside: d.contains(document.activeElement), inert: document.getElementById('root').hasAttribute('inert'), steps: [...document.querySelectorAll('.dov__step')].map((s) => s.dataset.status[0]).join('') };
  });
  check(m.role === 'dialog' && m.modal === 'true', 'the overlay is a modal dialog');
  check(m.focusInside, 'focus moves into the overlay');
  check(m.inert, 'the workspace behind is inert');
  check(/^d+a/.test(m.steps), `steps advance with the sections (${m.steps})`);
  await page.keyboard.press('Escape');
  await sleep(300);
  check(!!(await page.$('.dov__panel')), 'Escape does not stop the writing');
  // Tab stays inside: the only control while writing is Stop
  await page.keyboard.press('Tab');
  check(await page.evaluate(() => document.activeElement?.closest('.dov__panel') !== null), 'Tab stays in the overlay');
  await page.screenshot({ path: path.join(out, 'behaviour-progress-en.png') });
  const before = pdfs().length;
  await page.click('.dov__actions .btn--secondary');
  await sleep(500);
  const after = await page.evaluate(() => ({ gone: !document.querySelector('.dov'), note: document.querySelector('.xp__note')?.textContent ?? '', inert: document.getElementById('root').hasAttribute('inert'), focus: document.activeElement?.matches('.xp__generate') }));
  check(after.gone && !after.inert, 'Stop closes the overlay and the workspace is usable again');
  check(after.note.includes('Stopped') && after.note.includes('Nothing was downloaded'), `the dialog says it stopped (${after.note})`);
  check(after.focus, 'focus returns to the AI proposal button');
  await sleep(1500);
  check(pdfs().length === before, 'nothing downloads after Stop');
  await page.screenshot({ path: path.join(out, 'behaviour-stopped-en.png'), clip: { x: 640, y: 0, width: 800, height: 900 } });
  await page.close();
}
for (const lang of ['en', 'ko']) {
  // a quota refusal shows the server's message and offers no Try again
  const { page, l } = await openApp({ lang, theme: 'light', width: 1440, height: 900, kind: 'quota' });
  const before = pdfs().length;
  await startExport(page, l);
  await sleep(900);
  const q = await page.evaluate(() => ({ text: document.querySelector('.dov__hint')?.textContent ?? '', buttons: document.querySelectorAll('.dov__actions button').length }));
  check(q.text === l.quota && q.buttons === 2, `${lang}: quota shows the server message, with Download basic version and Close only`);
  check(pdfs().length === before, `${lang}: a rejected draft never downloads a session PDF automatically`);
  await page.screenshot({ path: path.join(out, `overlay-quota-${lang}-light-1440x900.png`) });
  await page.close();
}
{
  // a slow draft shows only the quiet note
  const { page, l } = await openApp({ lang: 'en', theme: 'light', width: 1440, height: 900, kind: 'slow' });
  await startExport(page, l);
  await sleep(1500);
  const slow = await page.$eval('.dov__panel', (d) => d.textContent);
  check(slow.includes('Taking a little longer'), 'a status event shows "Taking a little longer"');
  await page.screenshot({ path: path.join(out, 'overlay-slow-en-light-1440x900.png') });
  await page.close();
}
{
  // a finished draft downloads a PDF with the business sections, about 6 s after the last section; then a second one
  const { page, l } = await openApp({ lang: 'en', theme: 'light', width: 1440, height: 900, kind: 'done' });
  for (const round of [1, 2]) {
    const before = new Set(pdfs());
    await startExport(page, l, round === 1);
    let file = null;
    for (let i = 0; i < 300 && !file; i++) {
      await sleep(100);
      if (round === 1 && i === 45) await page.screenshot({ path: path.join(out, 'behaviour-layout-en.png') });
      file = pdfs().find(name => !before.has(name)) ?? null;
    }
    check(!!file, `round ${round}: the PDF downloads after the draft is written (well after the click)`);
    if (round === 1) {
      await sleep(200);
      await page.screenshot({ path: path.join(out, 'behaviour-ready-en.png') });
    }
    await sleep(1500);
    const s = await page.evaluate(() => ({ gone: !document.querySelector('.dov'), note: document.querySelector('.xp__note')?.textContent ?? '' }));
    check(s.gone && s.note.startsWith('Downloaded'), `round ${round}: the overlay closes and the dialog notes the download (${s.note})`);
    if (file) {
      const info = await inspectPdf(new Uint8Array(readFileSync(path.join(dl, file))));
      const expected = round === 1 ? ['Executive summary', 'What you told us'] : [chapter.title, chapter.text];
      check(expected.every(text => info.text.replace(/\s+/g, ' ').includes(text)), `round ${round}: the downloaded PDF contains the drafted sections`);
    }
  }
  await page.close();
}
for (const mode of ['live', 'offline', 'replay']) {
  const { page, errors } = await openApp({ lang: 'en', theme: 'light', width: 1440, height: 900, kind: 'none', mode });
  await (await page.waitForSelector('.xp > button:enabled')).click();
  const actions = await page.$eval('.xp__panel', panel => {
    const ai = panel.querySelector('.xp__generate');
    const local = panel.querySelector('.xp__download');
    const primary = panel.querySelector('.btn--primary');
    const description = button => button.getAttribute('aria-describedby')?.split(/\s+/)
      .map(id => document.getElementById(id)?.innerText.trim()).join(' ').trim();
    const hints = [description(ai), description(local)];
    return {
      explained: hints.every(Boolean) && hints[0] !== hints[1],
      live: primary === ai && ai === panel.querySelector('button') && ai.matches(':enabled[type=submit]')
        && local.matches('.btn--secondary:enabled[type=button]'),
      unavailable: primary === local && local.matches(':enabled[type=submit]') && ai.disabled,
    };
  });
  check(actions.explained, `${mode}: each action has its own explanation`);
  check(mode === 'live' ? actions.live : actions.unavailable,
    `${mode}: ${mode === 'live' ? 'AI proposal is first and primary, session PDF secondary' : 'session PDF is primary and drafting disabled'}`);
  const before = new Set(pdfs());
  await page.type('.xp__input', ` ${mode}`); // distinct file names for each download
  if (mode === 'offline') await page.keyboard.press('Enter');
  else await page.click('.xp__download');
  await page.waitForSelector('.xp__note[data-phase="done"]', { timeout: 20000 });
  const files = pdfs().filter(name => !before.has(name));
  check(files.length === 1 && await page.evaluate(() => window.__proposalCalls === 0),
    `${mode}: ${mode === 'offline' ? 'Enter' : 'Download'} saves one session PDF with zero proposal requests`);
  if (errors.length) check(false, `${mode}: page errors ${errors.join('; ')}`);
  await page.close();
}

await browser.close();
console.log(problems.length ? `${problems.length} problem(s)` : 'all checks passed', '\noutput:', out);
process.exit(problems.length ? 1 : 0);
