import { emptyRevision, newSessionRecord } from '../store/reducer.ts';

export function fakeClock() {
  let now = 0, seq = 0;
  const jobs = new Map<number, { at: number; fn(): void }>();
  return {
    now: () => now,
    setTimeout(fn: () => void, ms: number) { jobs.set(++seq, { at: now + ms, fn }); return seq; },
    clearTimeout(h: unknown) { jobs.delete(h as number); },
    count: () => jobs.size,
    async advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const next = [...jobs].filter(([, job]) => job.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        now = next[1].at; jobs.delete(next[0]); next[1].fn();
        await settle();
      }
      now = end;
      await settle();
    },
  };
}
export const settle = () => new Promise<void>(resolve => setImmediate(resolve));
export function sampleRecord(id = 'visit-1') {
  const record = newSessionRecord(id, 10);
  record.title = 'Example portal';
  record.titleVersion = 1;
  record.memory.graph.nodes.web = { id: 'web', product: 'ecs', label: 'Web', group: null };
  record.memory.turns = [{ role: 'user', text: 'Build a portal' }, { role: 'assistant', text: 'A web tier' }];
  const revision = emptyRevision(1, 'Build a portal', 10);
  revision.status = 'done';
  record.revisions = [revision];
  return record;
}
export function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return { get length() { return data.size; }, getItem: k => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); }, key: i => [...data.keys()][i] ?? null,
    removeItem: k => { data.delete(k); }, clear: () => data.clear() };
}
