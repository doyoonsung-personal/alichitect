export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const stopsLeadUpdates = (status: number): boolean => status === 403 || status === 409 || status === 410;

/** One request at a time, with the newest commit replacing pending work. A network failure gets one quiet retry. */
export function createUpdateScheduler<T>(env: Timers, send: (value: T, signal: AbortSignal) => Promise<number>, delay = 2000) {
  let timer: unknown = null;
  let active: AbortController | null = null;
  let pending: { value: T; retry: boolean } | null = null;
  let stopped = false;
  let generation = 0;
  const clear = () => { if (timer !== null) env.clearTimeout(timer); timer = null; };
  function arm() {
    clear();
    if (!stopped && pending && !active) timer = env.setTimeout(() => { timer = null; void flush(); }, delay);
  }
  async function flush() {
    if (stopped || active || !pending) return;
    const job = pending;
    pending = null;
    const mine = new AbortController();
    const run = generation;
    active = mine;
    try {
      const status = await send(job.value, mine.signal);
      if (run === generation && stopsLeadUpdates(status)) stop();
    } catch {
      if (run === generation && !stopped && !job.retry && !pending) pending = { value: job.value, retry: true };
    } finally {
      if (run === generation) { active = null; arm(); }
    }
  }
  function stop() {
    stopped = true;
    generation++;
    clear();
    active?.abort();
    active = null;
    pending = null;
  }
  return {
    schedule(value: T) { if (!stopped) { pending = { value, retry: false }; arm(); } },
    stop,
    reset() { stop(); stopped = false; },
    isStopped: () => stopped,
  };
}
