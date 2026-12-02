import type { Timers } from './scheduler.ts';

export const IDLE_MS = 5 * 60_000;
export const COUNTDOWN_MS = 30_000;

/** No DOM or intervals. Time is measured by the clock, so a throttled/background tab still expires correctly. */
export function createIdleReset(env: Timers & { now(): number; show(seconds: number | null): void; reset(): void }) {
  let timer: unknown = null;
  let enabled = false;
  let busy = false;
  let last = env.now();
  let warningAt: number | null = null;
  let disposed = false;
  const clear = () => { if (timer !== null) env.clearTimeout(timer); timer = null; };
  function tick() {
    clear();
    if (disposed || !enabled || busy) return;
    const now = env.now();
    if (warningAt === null && now - last >= IDLE_MS) warningAt = now;
    if (warningAt !== null) {
      const left = COUNTDOWN_MS - (now - warningAt);
      if (left <= 0) { enabled = false; warningAt = null; env.show(null); env.reset(); return; }
      env.show(Math.ceil(left / 1000));
      timer = env.setTimeout(tick, Math.min(1000, left));
    } else timer = env.setTimeout(tick, Math.max(1, IDLE_MS - (now - last)));
  }
  function activity() { last = env.now(); warningAt = null; env.show(null); tick(); }
  return {
    activity,
    context(next: { active: boolean; busy: boolean }) {
      if (enabled === next.active && busy === next.busy) return;
      enabled = next.active;
      busy = next.busy;
      // Streaming/sending pauses the clock and gives the visitor a full interval once it finishes.
      activity();
    },
    dispose() { disposed = true; clear(); },
  };
}
