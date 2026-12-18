import { failedRevision } from './reducer.ts';
import { readWorkflowValue } from '@ali/core/workflow-value.ts';
import type { SessionMemory } from '@ali/core/types.ts';
import { layoutWorkflow } from '@ali/core/workflow-layout.ts';
import type { WorkflowLayoutState } from '@ali/core/workflow-layout.ts';
import type { Revision, SessionRecord, SessionSummary } from './types.ts';

export const STORAGE_KEY = 'ab.sessions.v1';
/** The original unowned key is only read on the explicitly local server. */
export const sessionStorageKey = (scope: string): string =>
  scope === 'local' ? STORAGE_KEY : 'ab.sessions.v2.' + encodeURIComponent(scope);

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function savedWorkflowLayout(v: unknown, memory: SessionMemory): WorkflowLayoutState | undefined {
  if (!memory.workflow || !isObj(v) || v.mode !== 'workflow' || !isObj(v.workflow) || !isObj(v.cards)) return;
  if (!isObj(v.workflow.hostHeights)) return;
  try {
    const layout = v as unknown as WorkflowLayoutState;
    const rebuilt = layoutWorkflow(memory.workflow, layout);
    if (Object.values(rebuilt.workflow.cells).some((c) => !Number.isFinite(c.column) || !Number.isFinite(c.row))) return;
    if (![rebuilt.width, rebuilt.height, ...Object.values(rebuilt.cards).flatMap((c) => [c.x, c.y, c.w, c.h])]
      .every(Number.isFinite)) return;
    const occupied = new Set<string>();
    for (const [id, cell] of Object.entries(rebuilt.workflow.cells)) {
      if (rebuilt.workflow.roles[id] !== 'inline') continue;
      const key = `${cell.column}:${cell.row}`;
      if (occupied.has(key)) return;
      occupied.add(key);
    }
    return layout;
  } catch { return; }
}

function validMemory(m: unknown): m is SessionMemory {
  if (!isObj(m) || !Array.isArray(m.turns) || !Array.isArray(m.requirements) || !Array.isArray(m.tombstones)) return false;
  const wf = m.workflow;
  if (wf !== undefined && (!isObj(wf) || !isObj(wf.nodes) || !isObj(wf.edges) || !isObj(wf.groups))) return false;
  if (m.workflowTombstones !== undefined && !Array.isArray(m.workflowTombstones)) return false;
  if (m.workflowSettings !== undefined && !isObj(m.workflowSettings)) return false;
  const g = m.graph;
  return isObj(g) && isObj(g.groups) && isObj(g.nodes) && isObj(g.edges) && Array.isArray(g.recs);
}

function validRevision(r: unknown): r is Revision {
  return isObj(r) && typeof r.n === 'number' && typeof r.ask === 'string' && typeof r.status === 'string' && Array.isArray(r.changes) && isObj(r.fix) && Array.isArray(r.cards);
}

/** A stored record, repaired to the current shape, or null when it cannot be used. */
export function reviveSession(v: unknown): SessionRecord | null {
  if (!isObj(v) || typeof v.id !== 'string' || !v.id || typeof v.title !== 'string') return null;
  if (!validMemory(v.memory) || !Array.isArray(v.revisions)) return null;
  // a revision that was streaming when the tab closed never finished: it is a failed one, with no changes
  const revisions: Revision[] = [];
  for (const r of v.revisions) {
    if (!validRevision(r)) return null;
    revisions.push(r.status === 'waiting' || r.status === 'streaming' ? failedRevision(r, 'stopped', null) : r);
  }
  const workflowLayout = savedWorkflowLayout(v.workflowLayout, v.memory);
  // Estimates belong to the retired pricing features. A broken legacy estimate cannot invalidate a design.
  const memory = { ...v.memory };
  delete memory.estimate;
  const value = readWorkflowValue(memory.workflowValue);
  if (value && memory.workflow && Object.keys(memory.workflow.nodes).length) memory.workflowValue = value;
  else delete memory.workflowValue;
  return {
    id: v.id,
    mode: v.mode === 'workflow' ? 'workflow' : 'cloud',
    ...(workflowLayout ? { workflowLayout } : {}),
    ...(isObj(v.workflowProvenance) ? { workflowProvenance: v.workflowProvenance as SessionRecord['provenance'] } : {}),
    createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0,
    updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : 0,
    title: v.title,
    ...(v.titleVersion === 1 ? { titleVersion: 1 } : {}),
    ...(typeof v.titleRetryAt === 'number' && Number.isFinite(v.titleRetryAt) ? { titleRetryAt: v.titleRetryAt } : {}),
    memory,
    revisions,
    reqPinnedIn: isObj(v.reqPinnedIn) ? (v.reqPinnedIn as Record<string, number>) : {},
    provenance: isObj(v.provenance) ? (v.provenance as SessionRecord['provenance']) : {},
    summarizedThrough: typeof v.summarizedThrough === 'number' ? v.summarizedThrough : 0,
    summarizing: false,
    replayOf: null,
  };
}

/** Parses the stored text; unusable records are dropped, the rest kept. Never throws. */
export function parseStored(text: string | null): SessionRecord[] {
  if (!text) return [];
  try {
    const v: unknown = JSON.parse(text);
    if (!isObj(v) || !Array.isArray(v.sessions)) return [];
    const out: SessionRecord[] = [];
    for (const s of v.sessions) {
      const r = reviveSession(s);
      if (r) out.push(r);
    }
    return out;
  } catch {
    return [];
  }
}

export function summaryOf(s: SessionRecord): SessionSummary {
  return { id: s.id, title: s.title, updatedAt: s.updatedAt, revisions: s.revisions.length };
}

function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export type SaveIssue = 'unavailable' | 'conflict';
export type SaveResult = { ok: true; version: string } | { ok: false; issue: SaveIssue };

type Stored = Record<string, unknown> & SessionSummaryFields;
interface SessionSummaryFields {
  id: string;
  title: string;
  revisions: Revision[];
  updatedAt?: number;
}
interface Collection {
  entries: unknown[];
  records: Map<string, Stored>;
}
interface TitleFields {
  title: string;
  titleVersion?: number;
  titleRetryAt?: number;
}
export interface SessionStore {
  list(): SessionSummary[];
  get(id: string): SessionRecord | null;
  open(id: string): { record: SessionRecord; version: string } | null;
  titleCandidates(): Array<TitleFields & { id: string; brief: string }>;
  /** Use the version from open or the preceding save. Null allows creating a new record. */
  save(s: SessionRecord, expectedVersion?: string | null): Promise<SaveResult>;
  /** Title migration updates metadata only, even if another tab has committed more revisions. */
  setTitle(id: string, expected: TitleFields, next: TitleFields): Promise<boolean>;
  remove(id: string, expectedVersion: string): Promise<boolean>;
}

function usable(v: unknown): v is Stored {
  return isObj(v) && typeof v.id === 'string' && !!v.id && typeof v.title === 'string' &&
    validMemory(v.memory) && Array.isArray(v.revisions) && v.revisions.every(validRevision);
}
function versionOf(entry: Stored): string {
  if (typeof entry.storageVersion === 'string') return entry.storageVersion;
  const snapshot = { ...entry };
  delete snapshot.titleVersion;
  delete snapshot.titleRetryAt;
  return 'legacy:' + JSON.stringify({ ...snapshot, title: '' });
}

/**
 * Coordinated writes compare the version the editing tab opened. Browser Web Locks protect the read/compare/write
 * cycle across tabs. The collection is parsed once per change and layout validation runs only when opening a design.
 * Quota or write errors leave the original collection intact.
 */
export function createSessionStore(storage: KeyValueStorage | null = browserStorage(), key = STORAGE_KEY): SessionStore {
  let raw: string | null | undefined;
  let cached: Collection | null;
  const read = (): Collection | null => {
    if (!storage) return null;
    try {
      const incoming = storage.getItem(key);
      if (incoming === raw) return cached;
      raw = incoming;
      cached = null;
      const v: unknown = incoming === null ? { sessions: [] } : JSON.parse(incoming);
      if (isObj(v) && Array.isArray(v.sessions)) {
        cached = { entries: v.sessions, records: new Map(v.sessions.filter(usable).map(entry => [entry.id, entry])) };
      }
      return cached;
    } catch {
      return null;
    }
  };
  const write = (entries: unknown[]): boolean => {
    try {
      storage!.setItem(key, JSON.stringify({ v: 1, sessions: entries }));
      return true;
    } catch {
      return false;
    }
  };
  const underLock = async <T>(fn: () => T, failure: T): Promise<T> => {
    try {
      return typeof navigator === 'undefined' || !navigator.locks ? fn() : await navigator.locks.request(key, fn);
    } catch {
      return failure;
    }
  };
  const unavailable: SaveResult = { ok: false, issue: 'unavailable' };
  const open = (id: string) => {
    const entry = read()?.records.get(id);
    const record = entry && reviveSession(entry);
    return record ? { record, version: versionOf(entry!) } : null;
  };
  return {
    list: () => [...(read()?.records.values() ?? [])].map(entry => ({
      id: entry.id, title: entry.title, updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : 0,
      revisions: entry.revisions.length,
    })).sort((a, b) => b.updatedAt - a.updatedAt),
    get: (id) => open(id)?.record ?? null,
    open,
    titleCandidates: () => [...(read()?.records.values() ?? [])].map(entry => ({
      id: entry.id, title: entry.title,
      titleVersion: typeof entry.titleVersion === 'number' ? entry.titleVersion : undefined,
      titleRetryAt: typeof entry.titleRetryAt === 'number' ? entry.titleRetryAt : undefined,
      brief: entry.revisions[0]?.ask || (entry.memory as SessionMemory).turns.find(turn => turn?.role === 'user')?.text || '',
    })),
    save: (s, expectedVersion = null) => underLock<SaveResult>(() => {
      if (s.replayOf || !s.revisions.length) return unavailable;
      const collection = read();
      if (!collection) return unavailable;
      const old = collection.records.get(s.id);
      if ((old ? versionOf(old) : null) !== expectedVersion) return { ok: false, issue: 'conflict' };
      const version = crypto.randomUUID();
      const persisted = { ...s, storageVersion: version };
      if (old?.titleVersion === 1 && s.titleVersion !== 1) {
        persisted.title = old.title;
        persisted.titleVersion = 1;
      }
      if (typeof old?.titleRetryAt === 'number' && old.title === persisted.title && !persisted.titleVersion) {
        persisted.titleRetryAt = old.titleRetryAt;
      }
      if (persisted.titleVersion === 1) delete persisted.titleRetryAt;
      const entries = old ? collection.entries.map(entry => entry === old ? persisted : entry) : [...collection.entries, persisted];
      return write(entries) ? { ok: true, version } : unavailable;
    }, unavailable),
    setTitle: (id, expected, next) => underLock(() => {
      const collection = read(), old = collection?.records.get(id);
      if (!collection || !old || old.title !== expected.title || old.titleVersion !== expected.titleVersion ||
          old.titleRetryAt !== expected.titleRetryAt) return false;
      const updated = { ...old, ...next };
      return write(collection.entries.map(entry => entry === old ? updated : entry));
    }, false),
    remove: (id, expectedVersion) => underLock(() => {
      const collection = read(), old = collection?.records.get(id);
      return !!collection && !!old && versionOf(old) === expectedVersion &&
        write(collection.entries.filter(entry => entry !== old));
    }, false),
  };
}
