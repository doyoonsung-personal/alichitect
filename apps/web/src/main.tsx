import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/motion.css';
import './styles/base.css';
import './styles/shell.css';
import './styles/landing.css';
import { App } from './app/App.tsx';
import { createController, type PendingAsk, type TabSessionCopy } from './app/controller.ts';
import { catalog } from './catalog/catalog.ts';
import { langFromTag, isLang, t } from './i18n/t.ts';
import { accountPage } from './stream/account.ts';
import { importAgentDesign } from './app/agent-design.ts';
import type { Lang } from './i18n/t.ts';
import { loadFixture } from './replay/registry.ts';
import { TOOLS } from './app/tools.ts';
import { createInitialState } from './store/reducer.ts';
import { AppProvider } from './store/react.tsx';
import { createSessionStore, reviveSession, sessionStorageKey } from './store/sessions.ts';
import { createStore } from './store/store.ts';

const LANG_KEY = 'ab.lang';

function storedLang(): Lang {
  try {
    const v = localStorage.getItem(LANG_KEY);
    if (isLang(v)) return v;
  } catch {
    /* storage unavailable: use the browser language */
  }
  return langFromTag(navigator.language);
}

function setLanguage(lang: Lang): void {
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
    const address = new URL(location.href);
    if (address.searchParams.has('lang') && address.searchParams.get('lang') !== lang) {
      address.searchParams.set('lang', lang);
      history.replaceState(history.state, '', address);
    }
  } catch {
    /* the choice just does not persist */
  }
}

const designId = new URLSearchParams(location.search).get('design');
const tabKey = (scope: string) => 'ab.tab.session.' + encodeURIComponent(scope);
const askKey = (scope: string) => 'ab.pending.ask.' + encodeURIComponent(scope);

function tabSession(scope: string): string | null {
  if (designId !== null) return null;
  try {
    return sessionStorage.getItem(tabKey(scope));
  } catch {
    return null;
  }
}

function rememberSession(scope: string, id: string | null): void {
  try {
    if (id === null) sessionStorage.removeItem(tabKey(scope));
    else sessionStorage.setItem(tabKey(scope), id);
  } catch {
    /* The session remains in history when tab storage is unavailable. */
  }
}

function keepAsk(scope: string, ask: PendingAsk): void {
  try {
    sessionStorage.setItem(askKey(scope), JSON.stringify({ text: Array.from(ask.text).slice(0, 20000).join(''), mode: ask.mode }));
  } catch {
    /* An interrupted draft cannot survive navigation without tab storage. */
  }
}

function takeAsk(scope: string): PendingAsk | null {
  try {
    const raw = sessionStorage.getItem(askKey(scope));
    if (!raw) return null;
    sessionStorage.removeItem(askKey(scope));
    const { text, mode } = JSON.parse(raw) ?? {};
    return typeof text === 'string' && text ? { text, mode: mode === 'workflow' || mode === 'cloud' ? mode : undefined } : null;
  } catch {
    return null;
  }
}

const unsavedKey = (scope: string) => 'ab.tab.unsaved.' + encodeURIComponent(scope);

function readUnsaved(scope: string): TabSessionCopy[] {
  try {
    const items: unknown = JSON.parse(sessionStorage.getItem(unsavedKey(scope)) ?? '[]');
    if (!Array.isArray(items)) return [];
    return items.flatMap(item => {
      const record = item && reviveSession(item.record);
      if (!record || item.version !== null && typeof item.version !== 'string' ||
          item.issue !== 'conflict' && item.issue !== 'unavailable') return [];
      return [{ record, version: item.version, issue: item.issue }];
    });
  } catch {
    return [];
  }
}

function writeUnsaved(scope: string, copies: TabSessionCopy[]): boolean {
  try {
    if (copies.length) sessionStorage.setItem(unsavedKey(scope), JSON.stringify(copies));
    else sessionStorage.removeItem(unsavedKey(scope));
    return true;
  } catch {
    return !copies.length;
  }
}

let backedUpAuthNavigation = false;

// One trip to the same Worker page in 15 s. If the Worker sent the page straight back (it should never), the error
// stays on screen instead of the page looping between /login and the app.
const LEAVE_KEY = 'ab.auth.left';
function leave(to: string): boolean {
  try {
    const [at, where] = (sessionStorage.getItem(LEAVE_KEY) ?? '').split(' ');
    if (where === to && Date.now() - Number(at) < 15000) return false;
    sessionStorage.setItem(LEAVE_KEY, `${Date.now()} ${to}`);
  } catch {
    /* no storage: no guard either */
  }
  backedUpAuthNavigation = true;
  location.assign(accountPage(to, store.getState().lang));
  return true;
}

// Sign out is a same-origin form POST (the Worker checks Origin), so the browser follows its redirect to /login.
function signOut(url: string): void {
  const f = document.createElement('form');
  f.method = 'post';
  f.action = accountPage(url, store.getState().lang);
  f.hidden = true;
  document.body.appendChild(f);
  backedUpAuthNavigation = true;
  f.submit();
}

const lang = storedLang();
document.documentElement.lang = lang;

const store = createStore(catalog, createInitialState({ lang, sessions: [], id: crypto.randomUUID(), now: Date.now() }));
const controller = createController(store, {
  sessions: (scope) => createSessionStore(undefined, sessionStorageKey(scope)),
  now: () => Date.now(),
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (h) => window.clearTimeout(h as number),
  newId: () => crypto.randomUUID(),
  loadFixture,
  search: location.search,
  setLanguage,
  resume: tabSession,
  rememberSession,
  readUnsaved,
  writeUnsaved,
  leave,
  path: () => location.pathname + location.search,
  keepAsk,
  takeAsk,
  signOut,
});

window.addEventListener('storage', (event) => {
  if (event.key === null || event.key === sessionStorageKey('local') || event.key.startsWith('ab.sessions.v2.')) {
    controller.refreshSessions();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void controller.revalidateAccount();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    backedUpAuthNavigation = false;
    void controller.revalidateAccount();
  }
});
window.addEventListener('beforeunload', (event) => {
  if (!backedUpAuthNavigation && controller.hasUnsavedChanges()) event.preventDefault();
});

// handles for headless checks and the builders' screenshots: window.__ab.store.getState(), window.__ab.controller.startReplay('ha').
// Not in the production build (src/app/tools.ts).
if (TOOLS) (window as unknown as { __ab: unknown }).__ab = { store, controller };

async function start(): Promise<void> {
  const root = createRoot(document.getElementById('root')!);
  if (designId !== null) {
    try {
      await controller.boot();
      const { account, session, lang } = store.getState();
      if (!account) throw new Error('Account unavailable');
      const record = await importAgentDesign(designId, session, lang, fetch, account.id);
      const current = store.getState();
      if (current.session.id !== session.id) throw new Error('Account changed');
      // Continue in a fresh browser session. Opening the original link always fetches the owner's latest design.
      if (await controller.importSession(record)) {
        const url = new URL(location.href);
        url.searchParams.delete('design');
        history.replaceState(null, '', url);
      }
    } catch {
      root.render(<main role="alert"><p>{t(lang, 'account.agentDesignError')}</p><a href="/">Alichitect</a></main>);
      return;
    }
  }
  root.render(
    <StrictMode>
      <AppProvider store={store} controller={controller} catalog={catalog}>
        <App />
      </AppProvider>
    </StrictMode>,
  );
  if (designId === null) await controller.boot();
}

void start();
