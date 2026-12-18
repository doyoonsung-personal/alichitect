import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { AvoidLib } from 'libavoid-js';
import { layoutWorkflow, tidyWorkflow } from '@ali/core/workflow-layout.ts';
import { repairWorkflow } from '@ali/core/workflow-validate.ts';
import { emptyWorkflow } from '@ali/core/workflow.ts';
import type { WorkflowGraph, WorkflowOp } from '@ali/core/types.ts';
import { catalog, newStore } from '../test/fixtures.ts';
import { reviveSession } from '../store/sessions.ts';
import { createAvoidState, disposeAvoidState, routeWithAvoid } from '../routing/avoid.ts';
import { makeT } from '../i18n/t.ts';
import { buildWorkflowScene } from './scene.ts';
import { normalizeWorkflowLayout, type WorkflowLayout } from './layout-adapter.ts';
import { models } from './models.ts';
import { checkedWorkflowRoutes, drawWorkflowEdges, planWorkflowEdges, type WorkflowRoutePlan } from './edges.ts';
import { finishWorkflowLayout, scoreWorkflowDrawing } from './layout-quality.ts';

test('the layout score distinguishes crossings, shared trunks, obstructed labels and lost paths', () => {
  const plan: WorkflowRoutePlan = {
    semantics: {
      a: { id: 'a', from: 'in', to: 'out', attached: false, loop: false },
      b: { id: 'b', from: 'other', to: 'next', attached: false, loop: false },
    },
    bounds: { x: 0, y: 0, w: 400, h: 300 }, request: { edges: [], obstacles: [] },
    explicit: {}, labels: { a: 'Approved' },
  };
  const routes = {
    a: [{ x: 0, y: 100 }, { x: 400, y: 100 }],
    b: [{ x: 200, y: 50 }, { x: 200, y: 250 }],
  };
  const draw = () => drawWorkflowEdges({ plan, routes, measure: s => s.length * 6 });
  const edges = draw();
  const clean = scoreWorkflowDrawing(plan, edges);
  assert.equal(clean.crossings, 1);
  assert.equal(clean.covered, 0, 'slide Approved off the second connector');
  assert.equal(clean.detached, 0);
  const covered = scoreWorkflowDrawing(plan, edges.map(e => e.id === 'a'
    ? { ...e, labelBox: { ...e.labelBox, x: 173, y: 75 } } : e));
  assert.equal(covered.covered, 1);
  assert.ok(clean.cost < covered.cost);
  assert.equal(scoreWorkflowDrawing(plan, edges.slice(1)).cost, Infinity);
  routes.b = [{ x: 100, y: 100 }, { x: 300, y: 100 }];
  assert.equal(scoreWorkflowDrawing(plan, draw()).shared, 200);
  plan.semantics.b.from = 'in';
  assert.equal(scoreWorkflowDrawing(plan, draw()).shared, 0);
});

test('support-email escalation stays clear of vertical retry stems even with the full localized label', () => {
  const plan: WorkflowRoutePlan = {
    semantics: {
      escalate: { id: 'escalate', kind: 'escalate', from: 'gate', to: 'manual', loop: false, attached: false },
      retry: { id: 'retry', kind: 'loop', from: 'gate', to: 'draft', loop: true, attached: false },
    },
    request: { edges: [], obstacles: [
      { id: 'gate', kind: 'card', x: 200, y: 0, w: 168, h: 60 },
      { id: 'human', kind: 'card', x: 400, y: 0, w: 168, h: 98 },
      { id: 'manual', kind: 'card', x: 400, y: 142, w: 168, h: 78 },
    ] },
    bounds: { x: 0, y: 0, w: 800, h: 320 }, explicit: {}, labels: {},
  };
  const routes = {
    escalate: [{ x: 368, y: 30 }, { x: 384, y: 30 }, { x: 384, y: 181 }, { x: 400, y: 181 }],
    retry: [{ x: 284, y: 60 }, { x: 284, y: 288 }, { x: 0, y: 288 }],
  };
  for (const [label, w] of [['Budget spent · Limit reached · Escalate', 222],
    ['재시도 한도 도달 · 한도 도달 · 상위 담당자에게 전달', 258]] as const) {
    plan.labels.escalate = label;
    const edges = drawWorkflowEdges({ plan, routes, measure: () => w });
    const result = scoreWorkflowDrawing(plan, edges);
    assert.equal(result.covered, 0, label);
    assert.equal(result.collisions, 0, label);
    assert.equal(edges[0].label, label);
    assert.equal(result.height, plan.bounds.h);
  }
});

test('retain previously positioned steps and hidden attachment choices until manual Tidy', () => {
  const previous: WorkflowGraph = { nodes: {
    start: { id: 'start', kind: 'trigger', label: 'Start' },
    done: { id: 'done', kind: 'end', label: 'Done' },
  }, edges: {}, groups: {} };
  const workflow: WorkflowGraph = {
    ...previous,
    nodes: { ...previous.nodes, middle: { id: 'middle', label: 'Review', kind: 'human' } },
    edges: { a: { id: 'a', from: 'start', to: 'middle' }, b: { id: 'b', from: 'middle', to: 'done' } },
  };
  const streamed = layoutWorkflow(workflow, layoutWorkflow(previous));
  const finish = () => finishWorkflowLayout({ workflow, previous, streamed, lang: 'en', catalog });
  assert.deepEqual(finish().workflow.cells, streamed.workflow.cells);
  assert.notDeepEqual(finish().workflow.cells, tidyWorkflow(workflow).workflow.cells);

  const graph = emptyWorkflow();
  graph.nodes.agent = { id: 'agent', label: 'Agent', kind: 'agent' };
  let stage = layoutWorkflow(graph);
  for (const id of ['z', 'c', 'b', 'a']) {
    graph.nodes[id] = { id, label: id, kind: 'tool', on: 'agent' };
    stage = layoutWorkflow(graph, stage);
  }
  const chosen = finishWorkflowLayout({ workflow: graph, previous: emptyWorkflow(), streamed: stage, lang: 'ko', catalog });
  assert.ok(chosen.cards.z && !chosen.cards.a);
  assert.ok(tidyWorkflow(graph).cards.a);
});

test('skip the extra routing passes for large graphs and keep the stable cells', () => {
  const workflow = emptyWorkflow();
  for (let k = 0; k < 49; k++) {
    const id = 'n' + k;
    workflow.nodes[id] = { id, label: id, kind: k ? 'ai' : 'trigger' };
  }
  const streamed = layoutWorkflow(workflow);
  for (let k = 1; k < 49; k++) {
    const id = 'e' + k;
    workflow.edges[id] = { id, from: 'n' + (k - 1), to: 'n' + k };
  }
  const chosen = finishWorkflowLayout({ workflow, previous: emptyWorkflow(), streamed, lang: 'en', catalog });
  assert.deepEqual(chosen.workflow.cells, streamed.workflow.cells);
  assert.notDeepEqual(chosen.workflow.cells, tidyWorkflow(workflow).workflow.cells);
});

const measure = { title: (s: string, px: number) => s.length * px / 2, body: (s: string) => s.length * 6 };
function inspect(workflow: WorkflowGraph, raw: WorkflowLayout, useAvoid: boolean) {
  const layout = normalizeWorkflowLayout(workflow, raw, { measure: measure.title });
  const scene = buildWorkflowScene({ workflow, layout, catalog, models,
    settings: {}, lang: 'en', t: makeT('en'), measure });
  const plan = planWorkflowEdges({ workflow, layout, scene });
  const avoid = useAvoid ? createAvoidState(AvoidLib.getInstance()) : undefined;
  try {
    const result = avoid ? routeWithAvoid(avoid, plan.request) : undefined;
    const routes = checkedWorkflowRoutes(plan, result?.routes ?? {}, result?.failed);
    const edges = drawWorkflowEdges({ plan, routes, measure: measure.body });
    return { n: edges.length, ...scoreWorkflowDrawing(plan, edges) };
  } finally {
    if (avoid) disposeAvoidState(avoid);
  }
}

test('commit improves the 32 streamed fixtures without losing links, changing the graph or moving saved sessions', async t => {
  await AvoidLib.load();
  const dir = new URL('../../../../packages/core/test/fixtures/workflows/', import.meta.url);
  const files = readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  const summary = [false, true].map(useAvoid => ({ useAvoid, links: 0, before: 0, after: 0, covered: 0 }));
  let changed = 0;
  for (const file of files) {
    const { ops, settings } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    const store = newStore();
    store.dispatch({ type: 'turn/start', mode: 'workflow', ask: 'Design a workflow', now: 1 });
    for (const op of ops as WorkflowOp[]) {
      store.dispatch({ type: 'turn/event', event: { type: 'op', phase: 'main', op }, now: 2 });
    }
    store.dispatch({ type: 'turn/flush', now: 3 });
    const live = store.getState().workflowDisplay;
    const workflow = repairWorkflow(live.graph, catalog, models, settings).workflow;
    const expected = structuredClone(workflow);
    const initial = layoutWorkflow(workflow, live.layout);
    const memory = { ...store.getState().session.memory, workflow, workflowSettings: settings };
    store.dispatch({ type: 'turn/event', now: 4, event: { type: 'commit', memory, changes: '', warnings: [] } });
    const { session, workflowDisplay } = store.getState();
    assert.deepEqual(session.memory.workflow, expected, file);
    assert.deepEqual(workflowDisplay.graph, expected, file);
    const final = workflowDisplay.layout!;
    assert.equal(session.workflowLayout, final, file);
    assert.deepEqual(Object.keys(final.cards), Object.keys(initial.cards), file);
    if (JSON.stringify(final.workflow.cells) !== JSON.stringify(initial.workflow.cells)) changed++;
    const restored = reviveSession(JSON.parse(JSON.stringify(session)))!;
    assert.deepEqual(restored.workflowLayout?.workflow.cells, final.workflow.cells, file);
    for (const summaryRow of summary) {
      const before = inspect(workflow, initial, summaryRow.useAvoid);
      const after = inspect(workflow, final, summaryRow.useAvoid);
      assert.equal(after.n, before.n, file);
      assert.equal(after.missing, 0, file);
      assert.equal(after.collisions, 0, file);
      summaryRow.links += after.n;
      summaryRow.before += before.crossings;
      summaryRow.after += after.crossings;
      summaryRow.covered += after.covered;
    }
    store.dispatch({ type: 'workflow/tidy' });
    assert.deepEqual(store.getState().workflowDisplay.layout, tidyWorkflow(workflow), file);
  }
  assert.equal(files.length, 32);
  t.diagnostic(`Changed ${changed}/${files.length} fixture layouts. ${JSON.stringify(summary)}`);
  for (const row of summary) {
    assert.ok(row.after * 2 < row.before, 'at least halve crossings on both routers');
    assert.ok(row.links > 600);
    assert.ok(row.covered < 45, 'keep at least four fifths of the 223 label boxes free of connectors');
  }
});
