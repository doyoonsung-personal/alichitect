import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog } from '@ali/core/catalog-node.ts';
import type { WorkflowGraph } from '@ali/core/types.ts';
import { LANGS, makeT } from '../i18n/t.ts';
import { createInitialState } from '../store/reducer.ts';
import { reviveSession } from '../store/sessions.ts';
import { buildWorkflowPanelModel } from './panel-model.ts';
import { models } from './models.ts';
import { businessStages, dailyHours, decisionPaths } from './business.ts';

const workflow: WorkflowGraph = {
  nodes: {
    start: { id: 'start', kind: 'trigger', label: 'Receive' },
    draft: { id: 'draft', kind: 'agent', label: 'Draft', after: 'start' },
    tool: { id: 'tool', kind: 'tool', label: 'Lookup', on: 'draft' },
    review: { id: 'review', kind: 'human', label: 'Review', after: 'draft' },
    send: { id: 'send', kind: 'act', label: 'Send', after: 'review' },
    stop: { id: 'stop', kind: 'end', label: 'Cancelled', after: 'review' },
  },
  edges: {
    a: { id: 'a', from: 'start', to: 'draft' },
    b: { id: 'b', from: 'draft', to: 'review' },
    ok: { id: 'ok', from: 'review', to: 'send', outcome: 'approve' },
    retry: { id: 'retry', from: 'review', to: 'draft', outcome: 'edit', kind: 'loop', max: 2 },
    end: { id: 'end', from: 'review', to: 'stop', outcome: 'reject' },
  }, groups: {},
};

test('stage breakdown preserves attachments, every step and bounded approval outcomes', () => {
  const { rows } = buildWorkflowPanelModel({ workflow, catalog: loadCatalog(), models, t: makeT('en') });
  const groups = businessStages(rows);
  assert.equal(groups.length, 4);
  assert.deepEqual(groups.flat(), rows);
  assert.ok(groups.some(g => g.some(r => r.id === 'tool') && g.some(r => r.id === 'draft')));
  assert.deepEqual(businessStages([]), []);
  assert.equal(businessStages(rows.slice(0, 1)).length, 1);
  for (const lang of LANGS) {
    const paths = decisionPaths(workflow, makeT(lang));
    assert.deepEqual(paths.map(p => p.to), ['Send', 'Draft', 'Cancelled']);
    assert.match(paths[1].condition, /2/);
    assert.ok(paths.every(p => p.condition && !p.condition.includes('workflow.')));
  }
});

test('comparison requires the supplied volume and both timings, including slower or zero results', () => {
  const input = { volume: '120', before: '4.5', after: '3' };
  assert.equal(dailyHours(input), 3);
  assert.equal(dailyHours({ ...input, after: '5' }), -1);
  assert.equal(dailyHours({ ...input, after: '4.5' }), 0);
  assert.equal(dailyHours({ ...input, after: '0' }), 9);
  for (const invalid of ['', '  ', 'abc', '-1', '1e400']) {
    for (const key of Object.keys(input)) assert.equal(dailyHours({ ...input, [key]: invalid }), null);
  }
  assert.equal(dailyHours({ ...input, volume: '1.2' }), null);
  assert.equal(dailyHours({ ...input, before: '1e308' }), null);
});

test('old sessions survive, and only a valid value proposal tied to a workflow is restored', () => {
  const { session } = createInitialState({ lang: 'en', canvas: { w: 1200, h: 800 }, id: 'demo', now: 1 });
  const value = { problem: 'Queue', change: 'Draft', owner: 'Agent', metric: 'Time per case', safeguard: 'Reopens' };
  const restore = (workflowValue: unknown, graph: WorkflowGraph | undefined) => reviveSession({
    ...session, mode: 'workflow', memory: { ...session.memory, workflow: graph, workflowValue },
  })!.memory.workflowValue;
  assert.equal(restore(undefined, workflow), undefined);
  assert.deepEqual(restore(value, workflow), value);
  assert.equal(restore(value, undefined), undefined);
  assert.equal(restore({ ...value, metric: 'Save 40%' }, workflow), undefined);
});
