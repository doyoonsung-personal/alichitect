import assert from 'node:assert/strict';
import { test } from 'node:test';
import old from '../catalog/ecs-budget-rates.json' with { type: 'json' };
import snapshot from '../catalog/ecs-budget-rates-20261208.json' with { type: 'json' };
import { infrastructureRates, infrastructureRatesForContext, matchingRegionalRate } from '../src/infrastructure-rates.ts';
import { calculateSolutionEstimate, pricingDesignKey, solutionPriceBasis, validatePricingSession } from '../src/solution-pricing.ts';
import type { SessionMemory } from '../src/types.ts';

const design = (region: string): SessionMemory => ({
  graph: { nodes: { web: { id: 'web', label: 'Web server', product: 'ecs', group: 'vpc' } },
    groups: { region: { id: 'region', kind: 'region', label: region, parent: null },
      vpc: { id: 'vpc', kind: 'vpc', label: 'VPC', parent: 'region' } }, edges: {}, recs: [] },
  turns: [{ role: 'user', text: 'We used to run in Singapore. ecs.g7.large' }], requirements: [], tombstones: [],
});
const rate = (id: string) => infrastructureRates.find(r => r.id === id)!;
const line = (rateId = 'sg-g7-large-hour', label = 'Web server', quantity = 730) => ({
  label, rateId, basis: 'catalog', period: 'monthly', quantity,
});
const estimate = (items: unknown[]) => ({ items, assumptions: [], unknowns: [] });

test('new snapshot covers 18 open international regions and preserves the legacy 36-type shape plus generation 9', () => {
  assert.equal(Object.keys(snapshot.regions).length, 18);
  assert.ok(snapshot.regions['eu-west-3']);
  assert.ok(!Object.hasOwn(snapshot.regions, 'me-central-1'));
  assert.ok(!Object.hasOwn(snapshot.regions, 'us-southeast-1'));
  assert.equal(new Set(Object.values(snapshot.regions).flatMap(r => Object.keys(r.linux))).size, 48);
  let identical = 0, missing = 0;
  for (const [region, table] of Object.entries(old.regions)) {
    if (region === 'cn-hangzhou') continue; // Historical China-site coverage is retained, not refreshed.
    const fresh = snapshot.regions[region as keyof typeof snapshot.regions];
    assert.deepEqual(fresh.essd100GiBHourly, table.essd100GiBHourly);
    for (const [sku, prices] of Object.entries(table.linux)) {
      if (region === 'cn-hongkong' && sku === 'ecs.c8i.xlarge') { missing++; continue; }
      assert.deepEqual((fresh.linux as Record<string, number[]>)[sku], prices); identical++;
    }
  }
  assert.equal(identical, 251); assert.equal(missing, 1);
});

test('old IDs remain offered for unchanged rows; the removed Hong Kong SKU stays readable only', () => {
  assert.equal(matchingRegionalRate(rate('sg-g7-large-hour'), 'ap-southeast-1')?.id, 'sg-g7-large-hour');
  const retired = 'cn-hongkong-ecs.c8i.xlarge-hour';
  assert.ok(rate(retired));
  assert.ok(!infrastructureRatesForContext('Hong Kong ecs.c8i.xlarge').some(r => r.id === retired));
  assert.equal(calculateSolutionEstimate(estimate([line(retired, 'Hong Kong server')])).items[0].rateId, retired);
});

test('thin regions get ninth-generation references, including Amsterdam and Silicon Valley r9i', () => {
  for (const region of ['eu-west-1', 'me-east-1', 'na-south-1', 'ap-southeast-8', 'sa-east-1', 'eu-west-2', 'eu-west-3']) {
    const rows = infrastructureRatesForContext('', design(region)).filter(r => r.unit === 'instance-hour');
    assert.equal(rows.length, 9, region);
    assert.ok(rows.every(r => /ecs\.[cgr]9i\./.test(r.description)), region);
  }
  assert.ok(infrastructureRatesForContext('Silicon Valley').some(r => r.description.includes('ecs.r9i.large')));
});

test('placed graph, constraints and workflow settings override stale conversation locations', () => {
  const memory = design('ap-southeast-3');
  assert.ok(infrastructureRatesForContext('Singapore ecs.g7.large', memory).every(r => ['all', 'ap-southeast-3'].includes(r.region)));
  memory.graph.groups = {};
  memory.workflowSettings = { region: 'eu-central-1' };
  assert.ok(infrastructureRatesForContext('Singapore', memory).every(r => ['all', 'eu-central-1'].includes(r.region)));
  memory.workflowSettings = undefined;
  memory.constraints = [{ id: 'pin', kind: 'region', regions: ['ap-southeast-3'] } as NonNullable<SessionMemory['constraints']>[number]];
  assert.ok(infrastructureRatesForContext('Singapore', memory).every(r => ['all', 'ap-southeast-3'].includes(r.region)));
});

test('same compute, disk, storage and traffic quantities produce verified Singapore, Kuala Lumpur and Frankfurt totals', () => {
  const template = [line(), line('ap-southeast-1-essd-PL1', 'Data disk', 73000), line('sg-oss-lrs', 'Bucket storage', 100),
    line('ap-southeast-1-internet-traffic-20261208', 'Server traffic', 100), line('ap-southeast-1-oss-egress-20261208', 'Bucket traffic', 100)];
  for (const [region, total] of [['ap-southeast-1', 115.12], ['ap-southeast-3', 93.33], ['eu-central-1', 109.96]] as const) {
    const result = calculateSolutionEstimate(estimate(template), design(region));
    assert.equal(result.monthlyUsd, total, region);
    assert.ok(result.items.every(r => r.region === region));
  }
});

test('saved mismatches are corrected and marked stale; unknown rate IDs still reject', () => {
  const key = pricingDesignKey(design('ap-southeast-3'));
  const stored = { messages: [], designKey: key, estimate: estimate([line('sg-g7-large-hour', 'Kuala Lumpur server')]) };
  const restored = validatePricingSession(stored);
  assert.equal(restored.estimate.monthlyUsd, 59.79);
  assert.equal(restored.estimate.items[0].region, 'ap-southeast-3');
  assert.notEqual(restored.designKey, key);
  assert.match(restored.estimate.assumptions.join(' '), /corrected/);
  assert.deepEqual(validatePricingSession(JSON.parse(JSON.stringify(restored))), restored);
  assert.throws(() => validatePricingSession({ ...stored, estimate: estimate([line('unknown')]) }), /unknown catalog rate/);
  const labelled = calculateSolutionEstimate(estimate([line('sg-g7-large-hour', 'Singapore server')]), design('ap-southeast-3'));
  assert.equal(calculateSolutionEstimate(labelled).items[0].region, 'ap-southeast-3', 'resolved placement survives decoding an obsolete label');
});

test('an unavailable regional equivalent stays unpriced and never borrows Singapore', () => {
  const absent = calculateSolutionEstimate(estimate([line()]), design('ap-south-1'));
  assert.equal(absent.monthlyUsd, null); assert.equal(absent.items.length, 0);
  assert.match(absent.unknowns.join(' '), /ap-south-1/);
  assert.ok(infrastructureRatesForContext('Mumbai ecs.g7.large').every(r => r.region === 'all'));
  assert.equal(matchingRegionalRate(rate('sg-oss-zrs'), 'ap-southeast-6'), undefined);
  assert.equal(matchingRegionalRate(rate('sg-oss-lrs'), 'sa-east-1'), undefined);
  const unresolved = calculateSolutionEstimate(estimate([line()]), design('Deployment location undecided'));
  assert.equal(unresolved.monthlyUsd, null);
  assert.match(unresolved.unknowns.join(' '), /Deployment location undecided/);
});

test('two-region estimates preserve both region/date pairs; a line keeps a rate from one of its regions', () => {
  const result = calculateSolutionEstimate(estimate([line('sg-g7-large-hour', 'Singapore server'),
    line('sg-g7-large-hour', 'Kuala Lumpur server')]));
  assert.deepEqual(solutionPriceBasis(result), [{ region: 'ap-southeast-1', asOf: '2026-11-04' }, { region: 'ap-southeast-3', asOf: '2026-12-08' }]);
  const memory = design('ap-southeast-1');
  memory.graph.nodes = {};
  memory.graph.groups.kl = { id: 'kl', kind: 'region', label: 'ap-southeast-3', parent: null };
  // Singapore and Kuala Lumpur: an unlabelled line priced at a Singapore rate stays priced, as it was before regional rates.
  const kept = calculateSolutionEstimate(estimate([line()]), memory);
  assert.equal(kept.items[0].rateId, 'sg-g7-large-hour'); assert.equal(kept.unknowns.length, 0);
  // A label naming a region the design does not deploy in does not move the line there.
  const elsewhere = calculateSolutionEstimate(estimate([line('sg-g7-large-hour', 'Servers for Jakarta users')]), memory);
  assert.equal(elsewhere.items[0].rateId, 'sg-g7-large-hour');
  // A label naming the other deployment region moves the line to that region's rate.
  const moved = calculateSolutionEstimate(estimate([line('sg-g7-large-hour', 'Kuala Lumpur standby server')]), memory);
  assert.equal(moved.items[0].region, 'ap-southeast-3');
  // Neither deployment region has the line's rate: the line cannot be assigned and stays unpriced.
  memory.graph.groups.region.label = 'ap-southeast-5';
  const ambiguous = calculateSolutionEstimate(estimate([line()]), memory);
  assert.equal(ambiguous.monthlyUsd, null); assert.equal(ambiguous.unknowns.length, 1);
});
