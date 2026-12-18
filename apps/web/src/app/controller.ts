import type { WorkflowSettings, TurnMode, TurnRequest } from '@ali/core/types.ts';
import { DEFAULT_MAX_ASK_CHARS } from '@ali/core/prompt.ts';
import { postTurn, probeHealth } from '../stream/ndjson-client.ts';
import { authHandoff, fetchIdentity, loginUrl } from '../stream/account.ts';
import { TOOLS } from './tools.ts';
import type { WireEvent } from '../stream/events.ts';
import { createPlayer, BATCH_MS } from '../replay/player.ts';
import type { Player } from '../replay/player.ts';
import type { Fixture } from '../replay/plan.ts';
import type { Store } from '../store/store.ts';
import type { Action } from '../store/reducer.ts';
import { summaryOf, type SaveIssue, type SessionStore } from '../store/sessions.ts';
import type { Highlight, ReplaySpeed, SessionRecord } from '../store/types.ts';
import { isLang, makeT } from '../i18n/t.ts';
import type { Lang } from '../i18n/t.ts';
import type { CanvasSize } from '../canvas/layout.ts';
import { compactSessionTitle, needsSessionTitle, SESSION_TITLE_VERSION } from '@ali/core/session-title.ts';

export interface PendingAsk {
  text: string;
  mode?: TurnMode;
}

export interface TabSessionCopy {
  record: SessionRecord;
  version: string | null;
  issue: SaveIssue;
}

export interface ControllerEnv {
  sessions(scope: string): SessionStore;
  fetchImpl?: typeof fetch;
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(h: unknown): void;
  newId(): string;
  loadFixture(id: string): Promise<Fixture | null>;
  /** URL query string, for ?replay=<id>&speed=<1x|4x|instant>&lang=<supported language code>. */
  search: string;
  /** Persists the chosen UI language and sets html[lang]; the browser implementation is in main.tsx. */
  setLanguage(lang: Lang): void;
  /** The id of the session this tab was showing before a refresh: boot reopens it (when it was saved) instead of the landing. */
  resume?(scope: string): string | null;
  rememberSession?(scope: string, id: string | null): void;
  readUnsaved?(scope: string): TabSessionCopy[];
  writeUnsaved?(scope: string, copies: TabSessionCopy[]): boolean;
  /**
   * Hosted Worker only. Sends the browser to another page of the site (a full navigation). Returns false when it
   * declined, so the caller leaves the error on screen: main.tsx allows one such trip in 15 s, which stops a sign-in
   * loop if the Worker ever disagrees with itself.
   */
  leave?(to: string): boolean;
  /** The page's path and query, for /login?next=. */
  path?(): string;
  /** Keeps the ask of a turn that the session's end cut off, for this tab, and hands it back on the next boot. */
  keepAsk?(scope: string, ask: PendingAsk): void;
  takeAsk?(scope: string): PendingAsk | null;
  /** POSTs to the Worker's sign-out address (a form post, so the browser follows its redirect to /login). */
  signOut?(url: string): void;
}

export type SubmitResult = 'started' | 'empty' | 'busy' | 'offline' | 'too-long' | 'read-only';

export interface Controller {
  boot(): Promise<void>;
  /** Checks /api/health again (the Try again button of the offline notice). */
  checkHealth(): Promise<void>;
  /** Reads GET /api/me (who is signed in, today's turns). Nothing happens where there is no such route. */
  loadAccount(): Promise<void>;
  revalidateAccount(): Promise<void>;
  /** Ends the hosted session. */
  signOut(): void;
  /** The landing box and the composer both call this. */
  submit(ask: string, options?: { exampleId?: string; mode?: TurnMode }): SubmitResult;
  stop(): void;
  /** Sends the failed revision's ask again, replacing the failed revision. */
  retry(): void;
  /** Puts the failed revision's ask back in the composer and removes the revision. */
  editAndResend(): void;
  newSession(): void;
  openSession(id: string): void;
  importSession(record: SessionRecord): Promise<boolean>;
  unsavedBackup(): SessionRecord | null;
  hasUnsavedChanges(): boolean;
  refreshSessions(): void;
  setMode(mode: TurnMode): void;
  drawDeployment(): void;
  setWorkflowSettings(next: WorkflowSettings): void;
  tidyWorkflowView(): void;
  setLanguage(lang: Lang): void;
  setCanvasSize(size: CanvasSize): void;
  unpin(text: string): void;
  undoUnpin(): void;
  setPanelOpen(open: boolean): void;
  setFocusDiagram(on: boolean): void;
  highlight(h: Highlight | null): void;
  panTo(ids: string[]): void;
  hoverCard(id: string | null): void;
  /** Highlights a revision's cards on the canvas and scrolls the record to it. */
  revealRevision(n: number): void;
  clearToast(): void;
  /** The composer or the landing box has taken the draft (Edit and resend, Undo, an ask kept across sign-in). */
  draftTaken(): void;
  endHandoff(): void;
  startReplay(id: string, o?: { speed?: ReplaySpeed }): Promise<boolean>;
  restartReplay(): void;
  exitReplay(): void;
  setReplaySpeed(speed: ReplaySpeed): void;
  /** Cancels timers and requests (unmount). */
  dispose(): void;
}

const SPEEDS: readonly ReplaySpeed[] = ['1x', '4x', 'instant'];

export function createController(store: Store, env: ControllerEnv): Controller {
  let ac: AbortController | null = null;
  let flushTimer: unknown = null;
  let player: Player | null = null;
  let healthAc: AbortController | null = null;
  let accountAc: AbortController | null = null;
  let accountRead: Promise<void> | null = null;
  let titlesAc: AbortController | null = null;
  let lastAsk = '';
  let disposed = false;
  let booted = false;

  const d = (a: Action): void => store.dispatch(a);
  const st = () => store.getState();

  interface EditingSession {
    id: string;
    version: string | null;
    queued: Promise<boolean>;
    last: SessionRecord | null;
    issue?: SaveIssue;
  }
  const edit = (id: string, version: string | null = null, last: SessionRecord | null = null): EditingSession =>
    ({ id, version, last, queued: Promise.resolve(true) });

  let owner: string | null = null;
  let sessions: SessionStore | null = null;
  let editing = edit(st().session.id);
  let unsaved = new Map<string, EditingSession>();
  const copiesByOwner = new Map<string, Map<string, EditingSession>>();

  function stash(scope: string | null, copies: Map<string, EditingSession>): boolean {
    if (!scope) return !copies.size;
    const records = [...copies.values()].flatMap(copy => copy.last
      ? [{ record: copy.last, version: copy.version, issue: copy.issue ?? 'unavailable' as const }]
      : []);
    return env.writeUnsaved?.(scope, records) ?? !records.length;
  }

  function unsavedBy(scope: string | null): Map<string, EditingSession> {
    if (!scope) return new Map();
    const known = copiesByOwner.get(scope);
    if (known) return known;
    const records = new Map((env.readUnsaved?.(scope) ?? []).map(copy => [
      copy.record.id, { ...edit(copy.record.id, copy.version, copy.record), issue: copy.issue },
    ]));
    copiesByOwner.set(scope, records);
    return records;
  }

  const failedSave = () => editing.issue ? editing : [...unsaved.values()].find(item => item.issue);

  const refreshSessions = (): void => {
    const visible = new Map((sessions?.list() ?? []).map(item => [item.id, item]));
    for (const { last } of unsaved.values()) {
      if (last) visible.set(last.id, summaryOf(last));
    }
    d({ type: 'sessions/list', persistenceEnabled: !!owner, sessions: [...visible.values()].sort((a, b) => b.updatedAt - a.updatedAt) });
    d({ type: 'sessions/issue', issue: failedSave()?.issue ?? null });
  };

  const saveSession = (): Promise<boolean> => {
    const record = st().session;
    if (record.replayOf || !record.revisions.length || !record.revisions.some(revision => revision.status === 'done')) {
      return Promise.resolve(false);
    }
    if (editing.id !== record.id) editing = edit(record.id);
    const current = editing;
    if (current.last === record && !current.issue) return current.queued;
    current.last = record;
    unsaved.set(record.id, current);
    const destination = sessions, scope = owner, drafts = unsaved;
    if (scope) env.rememberSession?.(scope, record.id);
    current.queued = current.queued.then(async () => {
      const result = destination
        ? await destination.save(record, current.version)
        : { ok: false as const, issue: 'unavailable' as const };
      if (result.ok) current.version = result.version;
      current.issue = result.ok ? undefined : result.issue;
      if (drafts.get(record.id) !== current) return result.ok;
      if (result.ok && current.last === record) drafts.delete(record.id);
      stash(scope, drafts);
      if (sessions === destination) {
        refreshSessions();
      }
      return result.ok;
    });
    return current.queued;
  };

  function restore(record: SessionRecord, track: EditingSession): void {
    editing = track;
    d({ type: 'session/open', record, now: env.now() });
    if (owner && (track.version !== null || track.issue)) env.rememberSession?.(owner, record.id);
    d({ type: 'sessions/issue', issue: failedSave()?.issue ?? null });
  }

  /** Title migration reads just brief/title metadata and updates it without replacing a saved design. */
  async function migrateTitles(): Promise<void> {
    const active = sessions;
    if (!active || titlesAc || disposed || st().identityGuard || st().replay || st().conn.mode !== 'live') return;
    const mine = new AbortController();
    titlesAc = mine;
    const account = st().account?.id;
    try {
      for (const item of active.titleCandidates()) {
        if (disposed || mine.signal.aborted || st().replay) break;
        const { id, brief, title: previousTitle, titleVersion, titleRetryAt } = item;
        if ((titleRetryAt ?? 0) > env.now() || !needsSessionTitle(previousTitle, brief, titleVersion)) continue;
        const retryAt = env.now() + 86_400_000;
        const reserved = { title: previousTitle, titleVersion, titleRetryAt: retryAt };
        if (!await active.setTitle(id, item, reserved) || mine.signal.aborted) continue;
        d({ type: 'session/title', id, previousTitle, title: previousTitle, titleRetryAt: retryAt });
        try {
          const response = await (env.fetchImpl ?? fetch)('/api/session-title', { method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(account ? { 'X-Alichitect-Account': account } : {}) },
            body: JSON.stringify({ ask: Array.from(brief).slice(0, 6000).join('') }), signal: mine.signal });
          if (!response.ok) continue;
          const result = await response.json() as { title?: unknown; titleVersion?: unknown };
          if (disposed || mine.signal.aborted || typeof result.title !== 'string' || !result.title.trim() || result.titleVersion !== SESSION_TITLE_VERSION) continue;
          const title = compactSessionTitle(result.title);
          if (!await active.setTitle(id, reserved, { title, titleVersion: SESSION_TITLE_VERSION, titleRetryAt: undefined }) || mine.signal.aborted) continue;
          d({ type: 'session/title', id, previousTitle, title, titleVersion: SESSION_TITLE_VERSION });
          refreshSessions();
        } catch { /* the original title and all history remain usable; retry after the persisted cooldown */ }
      }
    } finally {
      if (titlesAc === mine) titlesAc = null;
    }
  }

  const clearFlush = (): void => {
    if (flushTimer !== null) env.clearTimeout(flushTimer);
    flushTimer = null;
  };
  const scheduleFlush = (): void => {
    if (flushTimer !== null) return;
    flushTimer = env.setTimeout(() => {
      flushTimer = null;
      d({ type: 'turn/flush', now: env.now() });
    }, BATCH_MS);
  };

  const onWire = (ev: WireEvent): void => {
    d({ type: 'turn/event', event: ev, now: env.now() });
    if (ev.type === 'op') scheduleFlush();
    if (ev.type === 'commit' || ev.type === 'fatal') clearFlush();
    const redirect = ev.type === 'fatal' ? authHandoff(ev.code) : null;
    if (redirect) leaveForAuth(redirect, lastAsk);
    else if (ev.type === 'commit' || ev.type === 'summary' || ev.type === 'fatal') void saveSession();
    if (ev.type === 'commit' || ev.type === 'fatal') void refreshAccount();
  };

  /**
   * The hosted Worker ended or refused the session (401 signed-out, or not-approved): send the person to sign in again,
   * to come back to this page, or to the waiting page. The ask goes with the tab so the next boot can put it back.
   */
  function leaveForAuth(to: 'login' | 'pending', ask: string): void {
    if (!env.leave) return;
    const target = to === 'login' ? loginUrl(env.path?.() ?? '/') : '/pending';
    if (owner?.startsWith('account:') && ask.trim()) env.keepAsk?.(owner, { text: ask, mode: st().session.revisions.at(-1)?.mode });
    // If both storage areas are full, keep the remaining copy available in this tab.
    // The owner can verify again after signing in in a different tab.
    if (!stash(owner, unsaved)) return;
    env.leave(target);
  }

  async function verifyIdentity(): Promise<void> {
    const mine = new AbortController();
    accountAc = mine;
    const identity = await fetchIdentity({ fetchImpl: env.fetchImpl, signal: mine.signal });
    if (disposed || accountAc !== mine) return;
    if (identity.kind === 'unavailable') {
      if (owner?.startsWith('account:')) d({ type: 'identity/guard', value: 'unavailable' });
      return;
    }
    const account = identity.kind === 'account' ? identity.account : null;
    const next = account ? 'account:' + (account.id ?? 'email:' + account.email.trim().toLowerCase())
      : identity.kind === 'local' ? 'local' : null;
    if (next !== owner) {
      if (owner !== null || st().session.revisions.length) {
        // A cookie changed in another tab. The previous owner's copies stay private to that owner.
        const draft = st().session.revisions.at(-1);
        const ask = st().work ? draft?.ask : !next ? lastFailedAsk() : null;
        if (ask && owner?.startsWith('account:')) env.keepAsk?.(owner, { text: ask, mode: draft?.mode });
        titlesAc?.abort();
        cancelTurn();
        player?.stop();
        stash(owner, unsaved);
        d({ type: 'session/new', id: env.newId(), now: env.now() });
        editing = edit(st().session.id);
      }
      owner = next;
      sessions = next ? env.sessions(next) : null;
      unsaved = unsavedBy(next);
      refreshSessions();
      if (booted && next) restoreTab(next);
    }
    d({ type: 'account/set', account });
    if (!next) d({ type: 'conn/set', mode: 'offline', health: null, now: env.now() });
    d({ type: 'identity/guard', value: undefined });
  }

  function loadAccount(): Promise<void> {
    if (accountRead) return accountRead;
    const read = verifyIdentity();
    accountRead = read;
    return read.finally(() => { if (accountRead === read) accountRead = null; });
  }

  function revalidateAccount(): Promise<void> {
    if (owner?.startsWith('account:')) d({ type: 'identity/guard', value: 'checking' });
    return loadAccount();
  }

  function restoreTab(scope: string): void {
    const id = env.resume?.(scope);
    const copy = id ? unsaved.get(id) : null;
    const found = id && !copy ? sessions?.open(id) : null;
    if (copy?.last) restore(copy.last, copy);
    else if (found?.record.revisions.length) restore(found.record, edit(found.record.id, found.version, found.record));
    const kept = env.takeAsk?.(scope);
    if (kept) {
      if (kept.mode) d({ type: 'session/mode', mode: kept.mode });
      d({ type: 'ui/draft', text: kept.text });
    }
  }

  const refreshAccount = async (): Promise<void> => {
    if (st().account) await loadAccount();
  };

  async function checkHealth(): Promise<void> {
    healthAc?.abort();
    const mine = new AbortController();
    healthAc = mine;
    d({ type: 'conn/set', mode: 'checking', health: null, now: env.now() });
    const { health: h, anonymous } = await probeHealth({ fetchImpl: env.fetchImpl, signal: mine.signal });
    if (disposed || healthAc !== mine) return;
    // the Worker is up but no longer knows this browser: the session ended while the page was open
    if (anonymous) leaveForAuth('login', lastFailedAsk() ?? '');
    const live = !!h?.keyConfigured && owner !== null;
    d({ type: 'conn/set', mode: live ? 'live' : 'offline', health: h, now: env.now() });
    if (live) void migrateTitles();
  }

  function start(ask: string, replaceLast: boolean, mode: TurnMode = st().session.mode ?? 'cloud', intent?: 'deployment'): void {
    if (!owner || st().identityGuard) return;
    const text = ask.trim();
    lastAsk = text;
    ac?.abort();
    const mine = new AbortController();
    ac = mine;
    const sessionId = st().session.id;
    const memory = st().session.memory;
    d({ type: 'turn/start', ask: text, now: env.now(), replaceLast, mode, intent });
    const req: TurnRequest = { sessionId, ask: text, memory, mode, intent, lang: st().lang,
      ...(st().session.revisions.length === 1 && !memory.turns.length ? { generateTitle: true } : {}) };
    void postTurn(req, {
      signal: mine.signal, fetchImpl: env.fetchImpl, accountId: st().account?.id,
      onEvent: (event) => { if (ac === mine && !disposed) onWire(event); },
    }).then((end) => {
      if (disposed || ac !== mine) return;
      ac = null;
      d({ type: 'turn/settled' });
      if (end.kind === 'network') {
        clearFlush();
        d({ type: 'turn/fail', code: 'network', message: '', retryable: true, now: env.now() });
        void saveSession();
        void checkHealth();
      }
      // commit and fatal were dispatched as events; aborted was dispatched by stop()
    });
  }

  const askLimit = (): number => st().conn.health?.limits.askChars ?? DEFAULT_MAX_ASK_CHARS;

  function submit(ask: string, options?: { mode?: TurnMode }): SubmitResult {
    const s = st();
    const text = ask.trim();
    if (s.replay) return 'read-only';
    if (s.work) return 'busy';
    if (!text) return 'empty';
    if (Array.from(text).length > askLimit()) return 'too-long';
    // On the landing, an unreachable service keeps the text and shows the offline notice. In the working view the
    // request is tried anyway: a drop then becomes the recoverable W11 state with Try again.
    if (!owner || s.identityGuard || (s.view === 'landing' && s.conn.mode === 'offline')) return 'offline';
    if (s.view === 'landing') d({ type: 'ui/handoff', on: true });
    start(text, false, options?.mode);
    return 'started';
  }

  function cancelTurn(): void {
    ac?.abort();
    ac = null;
    clearFlush();
  }

  function stop(): void {
    if (!st().work) return;
    cancelTurn();
    d({ type: 'turn/stop', now: env.now() });
    void saveSession();
  }

  function lastFailedAsk(): string | null {
    const revs = st().session.revisions;
    const last = revs[revs.length - 1];
    return last && (last.status === 'failed' || last.status === 'stopped') ? last.ask : null;
  }

  async function startReplay(id: string, o: { speed?: ReplaySpeed } = {}): Promise<boolean> {
    const fx = await env.loadFixture(id);
    if (!fx || disposed) return false;
    titlesAc?.abort();
    stop();
    cancelTurn();
    player?.stop();
    d({ type: 'session/new', id: `replay-${fx.id}`, now: env.now() });
    d({ type: 'replay/set', replay: { fixtureId: fx.id, speed: o.speed ?? st().replay?.speed ?? '1x', turn: 0, playing: true, recordedAt: fx.recordedAt, synthetic: fx.synthetic } });
    player = createPlayer(
      { dispatch: d, setTimeout: (fn, ms) => env.setTimeout(fn, ms), clearTimeout: (h) => env.clearTimeout(h), now: env.now },
      {
        fixture: fx,
        speed: () => st().replay?.speed ?? '1x',
        onTurn: (turn) => {
          const r = st().replay;
          if (r) d({ type: 'replay/set', replay: { ...r, turn, playing: true } });
        },
        onDone: () => {
          const r = st().replay;
          if (r) d({ type: 'replay/set', replay: { ...r, playing: false } });
        },
      },
    );
    player.start(0);
    return true;
  }

  const ctl: Controller = {
    async boot() {
      const q = new URLSearchParams(env.search);
      const lang = q.get('lang');
      if (isLang(lang)) {
        env.setLanguage(lang);
        d({ type: 'lang/set', lang });
      }
      await loadAccount();
      // ?replay= and ?speed= are test and demo switches: the production build has no recordings to play.
      const replay = TOOLS ? q.get('replay') : null;
      if (!replay && owner && sessions) restoreTab(owner);
      booted = true;
      const speed = q.get('speed');
      const sp = SPEEDS.find((x) => x === speed);
      if (replay) {
        // health is still checked, so the header can tell Replay from Offline when the replay is left
        void checkHealth().then(() => undefined);
        await startReplay(replay, { speed: sp });
        return;
      }
      await checkHealth();
    },
    async checkHealth() {
      await loadAccount();
      await checkHealth();
    },
    loadAccount,
    revalidateAccount,
    signOut() {
      const url = st().account?.links.signOut;
      if (url && !st().identityGuard && stash(owner, unsaved)) env.signOut?.(url);
    },
    submit,
    drawDeployment() {
      const s = st();
      if (s.work || s.replay || !Object.keys(s.session.memory.workflow?.nodes ?? {}).length) return;
      start(makeT(s.lang)('deployment.ask'), false, 'cloud', 'deployment');
    },
    stop,
    retry() {
      const ask = lastFailedAsk();
      const revision = st().session.revisions.at(-1);
      if (ask && !st().work) start(ask, true, revision?.mode ?? 'cloud', revision?.intent);
    },
    editAndResend() {
      const ask = lastFailedAsk();
      if (!ask) return;
      d({ type: 'session/mode', mode: st().session.revisions.at(-1)?.mode ?? 'cloud' });
      d({ type: 'rev/discardFailed' });
      d({ type: 'ui/draft', text: ask });
    },
    newSession() {
      stop();
      cancelTurn();
      player?.stop();
      if (owner) env.rememberSession?.(owner, null);
      d({ type: 'replay/set', replay: null });
      d({ type: 'session/new', id: env.newId(), now: env.now() });
      editing = edit(st().session.id);
      refreshSessions();
      const h = st().conn.health;
      d({ type: 'conn/set', mode: h?.keyConfigured && owner ? 'live' : st().conn.mode === 'checking' ? 'checking' : 'offline', health: h, now: env.now() });
    },
    openSession(id) {
      if (id === st().session.id || st().identityGuard) return;
      const pending = unsaved.get(id);
      const persisted = pending ? null : sessions?.open(id);
      const record = pending?.last ?? persisted?.record;
      if (!record) return;
      stop();
      cancelTurn();
      player?.stop();
      restore(record, pending ?? edit(id, persisted!.version, record));
    },
    importSession(record) {
      if (!owner || st().identityGuard || st().work) return Promise.resolve(false);
      cancelTurn();
      player?.stop();
      restore(record, edit(record.id));
      return saveSession();
    },
    unsavedBackup: () => st().identityGuard ? null : failedSave()?.last ?? null,
    hasUnsavedChanges: () => [...copiesByOwner.values(), unsaved].some(copies => copies.size > 0),
    refreshSessions,
    setWorkflowSettings(next) {
      if (st().work || st().replay) return;
      d({ type: 'workflow/settings', next, now: env.now() });
      saveSession();
    },
    tidyWorkflowView() {
      if (st().work || st().replay) return;
      d({ type: 'workflow/tidy' });
      saveSession();
    },
    setMode(mode) {
      d({ type: 'session/mode', mode });
      if (!st().work && !st().replay) saveSession();
    },
    setLanguage(lang) {
      env.setLanguage(lang);
      d({ type: 'lang/set', lang });
    },
    setCanvasSize: (size) => d({ type: 'canvas/size', size }),
    unpin(text) {
      d({ type: 'req/unpin', text, now: env.now() });
      if (!st().work && !st().replay) saveSession();
    },
    undoUnpin() {
      d({ type: 'req/undo' });
      if (!st().work && !st().replay) saveSession();
    },
    setPanelOpen: (open) => d({ type: 'ui/panel', open }),
    setFocusDiagram: (on) => d({ type: 'ui/focusDiagram', on }),
    highlight: (h) => d({ type: 'ui/highlight', highlight: h }),
    panTo: (ids) => d({ type: 'ui/panTo', ids }),
    hoverCard: (id) => d({ type: 'ui/hoverCard', id }),
    revealRevision: (n) => d({ type: 'ui/reveal', revision: n }),
    clearToast: () => d({ type: 'ui/toastClear' }),
    draftTaken: () => d({ type: 'ui/draftTaken' }),
    endHandoff: () => d({ type: 'ui/handoff', on: false }),
    startReplay,
    restartReplay() {
      const r = st().replay;
      if (r) void startReplay(r.fixtureId, { speed: r.speed });
    },
    exitReplay() {
      player?.stop();
      player = null;
      d({ type: 'replay/set', replay: null });
      d({ type: 'session/new', id: env.newId(), now: env.now() });
      const h = st().conn.health;
      d({ type: 'conn/set', mode: h && h.keyConfigured ? 'live' : 'offline', health: h, now: env.now() });
    },
    setReplaySpeed: (speed) => d({ type: 'replay/speed', speed }),
    dispose() {
      disposed = true;
      ac?.abort();
      healthAc?.abort();
      accountAc?.abort();
      titlesAc?.abort();
      clearFlush();
      player?.stop();
    },
  };
  return ctl;
}
