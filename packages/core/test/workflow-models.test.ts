import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog, loadModels } from '../src/catalog-node.ts';
import { createModelTable } from '../src/models.ts';
import type { WorkflowGraph, WorkflowNode } from '../src/types.ts';
import { checkWorkflow, repairWorkflow, validateWorkflowOp } from '../src/workflow-validate.ts';

const catalog = loadCatalog();
const models = loadModels();
function graph(ai: string, overrides: Partial<WorkflowNode> = {}): WorkflowGraph {
  return {
    nodes: {
      start: { id: 'start', kind: 'trigger', label: 'Receive claim' },
      draft: { id: 'draft', kind: 'ai', task: 'generate', label: 'Draft a response', ai, ...overrides },
      end: { id: 'end', kind: 'end', label: 'Ready for review' },
    },
    edges: { first: { id: 'first', from: 'start', to: 'draft' }, last: { id: 'last', from: 'draft', to: 'end' } },
    groups: {},
  };
}

test('model selection requires a compatible role even with the right serialized modality', () => {
  for (const ai of ['text-embedding-v4', 'qwen3-rerank', 'wan3.0-video', 'qwen-vl-ocr']) {
    const g = graph(ai);
    const result = repairWorkflow(g, catalog, models);
    assert.deepEqual(result.warnings.map(w => [w.code, w.severity, w.repaired]), [['wf-ai-mismatch', 'error', false]]);
    assert.match(result.warnings[0].msg, /generate.*Compatible choices: qwen3\.7-plus/);
    assert.equal(result.workflow.nodes.draft.ai, ai);
    assert.deepEqual(repairWorkflow(result.workflow, catalog, models), result);
  }
  assert.deepEqual(checkWorkflow(graph('qwen3.7-plus'), catalog, models), []);
});

test('model roles alone cannot override incompatible input or output modalities', () => {
  for (const [task, input, output] of [
    ['transcribe', 'text', 'text'], ['speak', 'text', 'text'], ['see', 'audio', 'text'],
    ['generate', 'text', 'video'], ['create', 'text', 'text'], ['extract', 'image', 'audio'],
  ] as const) {
    const table = createModelTable({ version: 'test', scope: 'international', tools: [],
      models: [{ ...models.models[0], in: [input], out: [output], tools: [], roles: [task] }] });
    const [warning] = checkWorkflow(graph(table.models[0].id, { task }), catalog, table);
    assert.equal(warning.severity, 'error');
    assert.match(warning.msg, /No verified match/);
  }
  assert.deepEqual(checkWorkflow(graph('qwen-vl-ocr', { task: 'extract' }), catalog, models), []);
});

test('tool and human work cannot hide a model call, and plain knowledge may use an existing store', () => {
  for (const kind of ['tool', 'act', 'decide', 'guard', 'human', 'knowledge', 'trigger', 'memory'] as const) {
    const g = graph('qwen3.7-plus', { kind });
    assert.ok(checkWorkflow(g, catalog, models).some(w => w.code === 'wf-ai-mismatch' && w.severity === 'error'), kind);
  }
  for (const ai of ['text-embedding-v4', undefined]) {
    assert.deepEqual(checkWorkflow(graph('', { kind: 'knowledge', ai, task: 'retrieve' }), catalog, models), []);
  }
  assert.equal(checkWorkflow(graph('qwen3-rerank', { kind: 'knowledge', task: 'retrieve' }), catalog, models)[0].severity, 'error');
  const invalidTask = validateWorkflowOp({ t: 'step', ...graph('wan3.0-video').nodes.draft, task: 'text-draft' }, catalog, models);
  assert.ok(invalidTask.warnings.some(w => w.code === 'wf-bad-op' && w.severity === 'error'));
  for (const invalid of [{ tool: 'invalid-tool' }, { ai: 'invalid-model' }]) {
    const result = validateWorkflowOp({ t: 'step', ...graph('qwen3.7-plus').nodes.draft, ...invalid }, catalog, models);
    assert.ok(result.warnings.some(w => w.code === 'wf-unknown-ref' && w.severity === 'error'));
  }
});

test('candidate suggestions respect the intersection of region, agent function calling and built-ins', () => {
  const g = graph('decision-model', { kind: 'agent', task: 'classify', turns: 4 });
  g.nodes.search = { id: 'search', label: 'Search', kind: 'tool', on: 'draft', tool: 'web_search' };
  const errors = checkWorkflow(g, catalog, models);
  assert.equal(errors.filter(w => w.severity === 'error').length, 2);
  assert.match(errors[0].msg, /Compatible choices: qwen4-35b-a3b\.$/);
  g.nodes.draft.ai = 'qwen4-35b-a3b';
  assert.deepEqual(checkWorkflow(g, catalog, models), []);
  const [conflict] = checkWorkflow(g, catalog, models, { region: 'ap-southeast-5' });
  assert.equal(conflict.code, 'wf-ai-region');
  assert.equal(conflict.severity, 'error');
  assert.match(conflict.msg, /No verified match/);
  g.nodes.draft.ai = 'qwen3.8-flash';
  assert.deepEqual(checkWorkflow(g, catalog, models).map(w => w.severity), ['info']);
});

test('a retiring model is readable on its original saved step and never suggested for a new one', () => {
  const saved = graph('wan2.7-t2v', { task: 'create', label: 'Generate video' });
  const g = structuredClone(saved);
  const [fresh] = checkWorkflow(g, catalog, models);
  assert.equal(fresh.severity, 'error');
  assert.match(fresh.msg, /retiring.*Compatible choices: wan3\.0-video/);
  assert.doesNotMatch(fresh.msg.split('Compatible choices:')[1], /image|wan2\.7-t2v/);
  g.nodes.draft.label = 'Rename existing video';
  const result = repairWorkflow(g, catalog, models, {}, saved);
  assert.deepEqual(result.warnings.map(w => w.severity), ['warn']);
  assert.equal(result.workflow.nodes.draft.ai, 'wan2.7-t2v');
  assert.deepEqual(saved.nodes.draft.label, 'Generate video');
  g.nodes.draft.task = 'generate';
  assert.ok(checkWorkflow(g, catalog, models, {}, saved).some(w => w.severity === 'error' && /retiring/.test(w.msg)));
});
