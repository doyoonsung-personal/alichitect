import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIdleReset, IDLE_MS, COUNTDOWN_MS } from './idle.ts';
import { fakeClock } from './test-helpers.ts';

function setup() {
  const clock = fakeClock(); let seconds: number | null = null; let resets = 0;
  const idle = createIdleReset({ ...clock, show: n => { seconds = n; }, reset: () => { resets++; } });
  return { clock, idle, seconds: () => seconds, resets: () => resets };
}
test('untouched empty landing never arms an inactivity countdown', async () => {
  const a = setup(); a.idle.context({ active: false, busy: false }); a.idle.activity();
  await a.clock.advance(2 * IDLE_MS); assert.equal(a.seconds(), null); assert.equal(a.resets(), 0); assert.equal(a.clock.count(), 0);
});
test('a draft or working visit warns at five minutes and resets after thirty seconds', async () => {
  const a = setup(); a.idle.context({ active: true, busy: false });
  await a.clock.advance(IDLE_MS - 1); assert.equal(a.seconds(), null);
  await a.clock.advance(1); assert.equal(a.seconds(), 30);
  await a.clock.advance(29_000); assert.equal(a.seconds(), 1); assert.equal(a.resets(), 0);
  await a.clock.advance(1000); assert.equal(a.resets(), 1); assert.equal(a.seconds(), null);
});
test('input or Still here dismisses the warning and restarts the five minutes', async () => {
  const a = setup(); a.idle.context({ active: true, busy: false });
  await a.clock.advance(IDLE_MS + 20_000); a.idle.activity(); assert.equal(a.seconds(), null);
  await a.clock.advance(IDLE_MS - 1); assert.equal(a.resets(), 0); assert.equal(a.seconds(), null);
  await a.clock.advance(1); assert.equal(a.seconds(), 30);
});
test('streaming or lead sending suspends a warning and resumes with a full idle period', async () => {
  const a = setup(); a.idle.context({ active: true, busy: false }); await a.clock.advance(IDLE_MS);
  a.idle.context({ active: true, busy: true }); assert.equal(a.seconds(), null);
  await a.clock.advance(IDLE_MS + COUNTDOWN_MS); assert.equal(a.resets(), 0);
  a.idle.context({ active: true, busy: false }); await a.clock.advance(IDLE_MS - 1); assert.equal(a.seconds(), null);
  await a.clock.advance(1); assert.equal(a.seconds(), 30);
});
test('visitor reset/dispose clears every old timer', async () => {
  const a = setup(); a.idle.context({ active: true, busy: false }); await a.clock.advance(IDLE_MS);
  a.idle.dispose(); await a.clock.advance(IDLE_MS); assert.equal(a.resets(), 0); assert.equal(a.clock.count(), 0);
});
