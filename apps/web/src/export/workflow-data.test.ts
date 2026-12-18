import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../test/fixtures.ts';
import { createInitialState } from '../store/reducer.ts';
import { buildProposal } from './model.ts';
import { workflowPdfData, committedExportSnapshot } from './workflow-data.ts';
import { workflowFixture } from './workflow-fixtures.ts';
import { layoutWorkflow } from '@ali/core/workflow-layout.ts';
test('adapter retains the exact p7a data and hidden attachment mapping without calculating anything', () => {
  const state = createInitialState({ lang: 'en', id: 'wf', now: 0 });
  state.session.memory.workflow = workflowFixture();
  const model = buildProposal({ session: state.session, graph: state.session.memory.graph,
    layout: null, catalog, lang: 'en', now: new Date(0) });
  const data = workflowPdfData(model)!;
  assert.equal(data, model.workflow);
  assert.ok(data.mapping.some((r) => r.id === 'tool-3' && r.on === 'step-3'));
  assert.ok(data.openQuestions.length >= 3);
  assert.ok(!('cost' in data));
  const { workflow: omitted, ...cloud } = model;
  assert.ok(omitted);
  assert.equal(workflowPdfData(cloud), null);
});

test('export retains the committed panel layout order and isolates it from later display changes', () => {
  const state = createInitialState({ lang: 'en', id: 'order', now: 0 });
  const workflow = workflowFixture(10);
  state.session.memory.workflow = workflow;
  state.workflowDisplay.graph = workflow;
  state.workflowDisplay.layout = layoutWorkflow(workflow);
  const snapshot = committedExportSnapshot(state, catalog);
  assert.deepEqual(snapshot.workflowLayout!.workflow.cells, state.workflowDisplay.layout.workflow.cells);
  state.workflowDisplay.layout.workflow.cells['step-1'].column = 99;
  assert.notEqual(snapshot.workflowLayout!.workflow.cells['step-1'].column, 99);
});

test('export snapshot uses committed workflow and settings, isolated before asynchronous export work', () => {
  const state = createInitialState({ lang: 'en', id: 'snapshot', now: 0 });
  state.session.memory.workflow = workflowFixture(10);
  state.session.memory.workflowSettings = { approvalOff: ['send'] };
  state.workflowDisplay.graph = workflowFixture(25);
  const snapshot = committedExportSnapshot(state, catalog);
  assert.equal(Object.keys(snapshot.workflow!.nodes).length, 14);
  assert.equal(snapshot.workflow, snapshot.session.memory.workflow);
  state.session.memory.workflowSettings.approvalOff = [];
  assert.deepEqual(snapshot.session.memory.workflowSettings?.approvalOff, ['send']);
  assert.equal(snapshot.layout, state.display.layout);
});

test('malformed value is omitted and draft reasons override saved reasons only when present', () => {
  const { session } = createInitialState({ lang: 'en', id: 'support', now: 0 });
  const workflow = workflowFixture(6);
  session.memory.workflow = workflow;
  session.memory.workflowValue = {
    problem: 'Manual routing', change: 'Classify each request', owner: 'Support lead',
    metric: 'Guaranteed 90% reduction', safeguard: 'Require approval',
  };
  workflow.nodes['step-1'].why = 'Earlier explanation';
  workflow.nodes['step-2'].why = ' Require a human review. ';
  workflow.nodes['tool-0'].why = 'Hidden attachment';
  const model = buildProposal({ session, graph: session.memory.graph, layout: null, catalog, lang: 'en', now: new Date(0),
    draft: { lang: 'en', complete: true, exec: 'Review the response.', needs: [], outcomes: [], why: {}, tradeoffs: [],
      next: [], steps: { 'step-1': ' Revised explanation ', 'step-2': '   ' } } });
  const data = workflowPdfData(model)!;
  assert.equal(data.value, undefined);
  assert.equal(data.steps.find(s => s.id === 'step-1')?.text, 'Revised explanation');
  assert.equal(data.steps.find(s => s.id === 'step-2')?.text, 'Require a human review.');
  assert.ok(!data.steps.some(s => s.id === 'tool-0'));
});
