import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog, loadModels } from '../src/catalog-node.ts';
import { MODEL_STUDIO_REGIONS, modelStudioScopes, resolveModelPrice } from '../src/models.ts';
import { estimateWorkflow } from '../src/workflow-estimate.ts';
import { checkWorkflow } from '../src/workflow-validate.ts';
import type { WorkflowGraph } from '../src/types.ts';

const models = loadModels(), catalog = loadCatalog();
const graph = (ai = 'qwen4-max'): WorkflowGraph => ({ nodes: {
  ai: { id: 'ai', kind: 'ai', ai, task: 'classify', label: 'Classify' },
}, edges: {}, groups: {} });
const settings = { runsPerMonth: 1000, steps: { ai: { inTokens: 1000, outTokens: 100 } } };
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);

test('one workflow uses real Singapore International, Singapore Global and Tokyo prices', () => {
  const wf = graph();
  const international = estimateWorkflow(wf, models, catalog, { ...settings, scope: 'international' }, { region: 'ap-southeast-1' });
  const global = estimateWorkflow(wf, models, catalog, { ...settings, scope: 'global' }, { region: 'ap-southeast-1' });
  const tokyo = estimateWorkflow(wf, models, catalog, settings, { region: 'ap-northeast-1' });
  close(international.typical.monthlyUsd, 1.95);
  close(global.typical.monthlyUsd, 1.837);
  close(tokyo.typical.monthlyUsd, 1.837);
  assert.deepEqual(tokyo.priceBasis, [{ region: 'ap-northeast-1', scope: 'global', asOf: '2026-12-08' }]);
  assert.ok(tokyo.assumptions.some(a => a.key === 'ai:price-scope'));
  assert.ok(!JSON.stringify(global).includes('usually lower'));
});

test('scope resolver follows explicit Global, Singapore International, local, Global switch, and Singapore fallback in order', () => {
  const max = models.model('qwen4-max')!;
  assert.equal(resolveModelPrice(max, 'us-east-1', 'global').scope, 'global');
  assert.equal(resolveModelPrice(max, 'ap-southeast-1').scope, 'international');
  assert.equal(resolveModelPrice(max, 'us-east-1').scope, 'local');
  assert.equal(resolveModelPrice(max, 'ap-northeast-1').scope, 'global');
  assert.equal(resolveModelPrice(max, 'ap-southeast-3').fallback, true);
  assert.equal(resolveModelPrice(max, 'ap-southeast-3').region, 'ap-southeast-1');
  const flash = models.model('qwen3.8-flash')!;
  assert.equal(resolveModelPrice(flash, 'eu-central-1').scope, 'local');
  assert.equal(resolveModelPrice(flash, 'ap-southeast-1', 'global').switched, true);
  const fallback = estimateWorkflow(graph(), models, catalog, settings, { region: 'ap-southeast-3' });
  close(fallback.typical.monthlyUsd, 1.95);
  assert.ok(fallback.assumptions.some(a => a.key === 'ai:price-region'));
  assert.ok(checkWorkflow(graph(), catalog, models, { region: 'ap-southeast-3' }).some(w => w.code === 'wf-ai-region'));
  assert.ok(!checkWorkflow(graph(), catalog, models, { region: 'ap-northeast-1' }).some(w => w.code === 'wf-ai-region'));
});

test('web search follows its host resolved scope, including a switch and an unavailable-region fallback', () => {
  const wf = graph();
  wf.nodes.search = { id: 'search', kind: 'tool', label: 'Search', tool: 'web_search', on: 'ai' };
  for (const [region, scope, fee] of [['ap-southeast-1', 'international', .01], ['ap-southeast-1', 'global', .000573411],
    ['ap-northeast-1', 'international', .000573411], ['ap-southeast-3', 'global', .01]] as const) {
    const result = estimateWorkflow(wf, models, catalog, { ...settings, scope }, { region });
    close(result.lines.find(l => l.id === 'search:tool')!.typical, fee);
  }
});

test('Global video and context tiers use their own rates; local batch is not assumed outside Singapore', () => {
  const wf = graph('happywan'); wf.nodes.ai.task = 'create';
  const video = estimateWorkflow(wf, models, catalog, { scope: 'global' }, { region: 'ap-northeast-1' });
  close(video.typical.perRunUsd, 15 * .082513); close(video.upper.perRunUsd, 45 * .165025);
  const plus = graph('qwen3.7-plus');
  const e = estimateWorkflow(plus, models, catalog, { scope: 'global', steps: { ai: { inTokens: 300000, outTokens: 100, offline: true } } }, { region: 'ap-northeast-1' });
  close(e.typical.perRunUsd, .3 * .826 + .0001 * 3.301);
  assert.ok(e.assumptions.some(a => a.key === 'ai:batch-unavailable'));
});

test('catalog refresh preserves input-only decisions, audio seconds, image tiers, unknown capabilities and retirements', () => {
  assert.equal(models.models.length, 31);
  for (const id of ['happywan', 'happywan-prime']) assert.equal(models.model(id)?.video?.maxSeconds, 45);
  assert.equal(models.model('qwen4-35b-a3b')?.tier, 'small');
  assert.deepEqual(models.model('decision-model')?.price?.tiers, [{ in: .042 }]);
  const decision = estimateWorkflow(graph('decision-model'), models, catalog, settings, { region: 'ap-northeast-1' });
  close(decision.typical.monthlyUsd, .042);
  assert.deepEqual(models.model('qwen-audio-3.1-live')?.price, { unit: 'second', tiers: [{ perUnit: .000710 }] });
  assert.deepEqual(models.model('qwen-image-3.0-pro')?.price?.tiers.map(t => [t.imageResolution, t.perUnit]), [['1K', .04], ['2K', .075]]);
  assert.equal(models.model('qwen-image-3.0')?.functions, null);
  assert.equal(models.model('qwen3.8-omni-flash')?.price?.tiers[0].cacheHit, .016);
  for (const id of ['qwen-flash', 'qwen3-coder-flash', 'qwen3-vl-plus', 'wan2.7-t2v']) {
    assert.equal(models.model(id)?.status, 'retiring'); assert.equal(models.model(id)?.endOfService, '2027-03-01');
    assert.ok(!models.promptRows().split('\n').some(row => row.startsWith(id + ' |')));
  }
  assert.equal(models.model('wan2.7-i2v')?.status, 'ga');
  for (const region of MODEL_STUDIO_REGIONS) assert.deepEqual(modelStudioScopes(region, models), ['international', 'global']);
});

test('platform reference fees stay constant when the model price scope changes', () => {
  const wf = graph(); wf.nodes.ai.runs = 'cloudflow';
  const intl = estimateWorkflow(wf, models, catalog, settings);
  const global = estimateWorkflow(wf, models, catalog, { ...settings, scope: 'global' });
  assert.deepEqual(intl.lines.filter(l => l.kind === 'platform'), global.lines.filter(l => l.kind === 'platform'));
  assert.ok(global.assumptions.some(a => a.key === 'platform:reference-prices'));
});
