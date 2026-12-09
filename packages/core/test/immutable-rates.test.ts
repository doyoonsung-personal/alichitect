import assert from 'node:assert/strict';
import { test } from 'node:test';
import manifest from './fixtures/immutable-rates-20261104.json' with { type: 'json' };
import { infrastructureRates } from '../src/infrastructure-rates.ts';
import { offeringRates } from '../src/solution-offering-rates.ts';

test('every rate at base commit 0aed573 keeps its value, unit, region and provenance', () => {
  const rates = [...infrastructureRates, ...offeringRates];
  assert.equal(new Set(rates.map(r => r.id)).size, rates.length, 'rate IDs are unique');
  assert.equal(manifest.length, 602);
  const byId = new Map(rates.map(r => [r.id, r]));
  for (const before of manifest) assert.deepEqual(byId.get(before.id), before, before.id);
});
