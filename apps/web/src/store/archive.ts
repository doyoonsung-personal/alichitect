import { checkTurnRequest } from '../../../server/src/request.ts';
import { emptyRevision } from './reducer.ts';
import type { Revision, SessionRecord } from './types.ts';

export const MAX_ARCHIVE_BYTES = 12 * 1024 * 1024;
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const epoch = (n: unknown): number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 8.64e15 ? n : 0;

function archiveRevision(raw: unknown, index: number): Revision | null {
  if (!obj(raw) || typeof raw.ask !== 'string' || raw.ask.length > 40000 || !raw.ask.trim()) return null;
  const revision = emptyRevision(index + 1, raw.ask, epoch(raw.startedAt));
  if (raw.mode === 'workflow' || raw.mode === 'cloud') revision.mode = raw.mode;
  revision.status = raw.status === 'done' || raw.status === 'failed' ? raw.status : 'stopped';
  if (revision.status === 'done' && typeof raw.note === 'string') revision.note = raw.note.slice(0, 40000);
  if (raw.intent === 'deployment') revision.intent = raw.intent;
  return revision;
}

/** Validates committed documents with the same rules as a follow-up turn, and rebuilds imported console history. */
export function readSessionArchive(text: string): SessionRecord[] {
  if (text.length > MAX_ARCHIVE_BYTES) return [];
  try {
    const data: unknown = JSON.parse(text);
    if (!obj(data) || data.v !== 1 || !Array.isArray(data.sessions) || data.sessions.length > 500) return [];
    return data.sessions.flatMap((raw: unknown, index: number) => {
      if (!obj(raw) || typeof raw.title !== 'string' || raw.title.length > 1000 ||
          !Array.isArray(raw.revisions) || raw.replayOf) return [];
      const revisions = raw.revisions.map(archiveRevision);
      if (revisions.some(revision => !revision) || !revisions.some(revision => revision?.status === 'done')) return [];
      const id = 'archive-' + (index + 1);
      const checked = checkTurnRequest({ sessionId: id, ask: 'Import session', mode: raw.mode, memory: raw.memory });
      if (!checked.ok) return [];
      return [{ id, mode: checked.value.mode ?? 'cloud', memory: checked.value.memory,
        title: raw.title, titleVersion: 1, createdAt: epoch(raw.createdAt), updatedAt: epoch(raw.updatedAt),
        revisions: revisions.filter((revision): revision is Revision => revision !== null),
        reqPinnedIn: {}, provenance: {}, summarizedThrough: 0, summarizing: false, replayOf: null }];
    });
  } catch {
    return [];
  }
}
