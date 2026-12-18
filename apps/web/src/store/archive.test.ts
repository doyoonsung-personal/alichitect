import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSessionArchive } from './archive.ts';
import { loadFixtureFile, newStore, play } from '../test/fixtures.ts';

test('archive recovery preserves committed design and text, bounds each candidate, and ignores retired metadata', () => {
  const store = newStore();
  play(store, loadFixtureFile('ha'), { flushEvery: 6 });
  const session = store.getState().session;
  const input = { ...session, replayOf: null, pricingOpen: true,
    memory: { ...session.memory, estimate: { runsPerMonth: 500 } } };
  const invalid = { ...input, memory: { ...input.memory, graph: { ...input.memory.graph, groups: { invalid: null } } } };
  const imported = readSessionArchive(JSON.stringify({ v: 1, sessions: [input, invalid, null] }));
  assert.equal(imported.length, 1);
  assert.notEqual(imported[0].id, session.id);
  assert.deepEqual(imported[0].memory.graph, input.memory.graph);
  assert.equal(imported[0].revisions[0].ask, session.revisions[0].ask);
  assert.equal(imported[0].memory.estimate, undefined);
  assert.deepEqual(readSessionArchive('not json'), []);
});

test('a backup can restore more than 200 revisions', () => {
  const store = newStore();
  play(store, loadFixtureFile('ha'), { flushEvery: 6 });
  const session = store.getState().session;
  const revisions = Array.from({ length: 231 }, (_, index) =>
    ({ ...session.revisions[0], n: index + 1, ask: 'Request ' + (index + 1) }));
  const [restored] = readSessionArchive(JSON.stringify({ v: 1, sessions: [{ ...session, revisions }] }));
  assert.equal(restored.revisions.length, revisions.length);
  assert.equal(restored.revisions.at(-1)?.ask, 'Request 231');
});
