import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog } from '../../../packages/core/src/catalog-node.ts';
import { createMemory } from '../../../packages/core/src/prompt.ts';
import { proposalEditorialMessages, proposalMessages } from '../../../packages/core/src/proposal-prompt.ts';
import { encodeSessionRequest } from '../../../packages/core/src/session-transport.ts';
import { checkProposalRequest, checkTurnRequest } from '../src/request.ts';

const value = {
  problem: 'Agents read each support ticket manually.',
  change: 'AI prepares a draft from approved articles.',
  owner: 'Support lead',
  metric: 'Compare median handling time with manual triage.',
  safeguard: 'Check rejected drafts before broadening access.',
};
const workflow = {
  nodes: { start: { id: 'start', kind: 'trigger' as const, label: 'Ticket' }, end: { id: 'end', kind: 'end' as const, label: 'Ready' } },
  edges: { path: { id: 'path', from: 'start', to: 'end' } }, groups: {},
};

test('both request parsers accept a valid workflow hypothesis only alongside a nonempty workflow', () => {
  for (const memory of [
    { ...createMemory(), workflowValue: value },
    { ...createMemory(), workflow: { nodes: {}, edges: {}, groups: {} }, workflowValue: value },
    { ...createMemory(), workflow, workflowValue: { ...value, owner: 5 } },
    { ...createMemory(), workflow, workflowValue: { ...value, metric: '30% less time' } },
    { ...createMemory(), workflow },
  ]) {
    const body = { sessionId: 'value', mode: 'workflow', lang: 'en', ask: 'Revise', memory };
    for (const result of [checkTurnRequest(body), checkProposalRequest(body)]) {
      assert.ok(result.ok);
      assert.equal(result.value.memory.workflowValue, undefined);
      assert.deepEqual(result.value.memory.workflow, memory.workflow);
    }
  }
});

test('both proposal passes see the same bounded hypothesis as unverified design evidence', () => {
  const catalog = loadCatalog();
  const memory = { ...createMemory(), workflow, workflowValue: { ...value, owner: ' Support   lead ', extra: 'excluded-field' } };
  const body = JSON.parse(encodeSessionRequest({ sessionId: 'value', mode: 'workflow', lang: 'en', ask: 'Revise', memory }));
  const turn = checkTurnRequest(body);
  const report = checkProposalRequest(body);
  assert.ok(turn.ok && report.ok);
  assert.deepEqual(turn.value.memory.workflowValue, value);
  assert.deepEqual(report.value.memory.workflowValue, value);
  const [system, draft] = proposalMessages(report.value, catalog, []);
  const [editor, facts] = proposalEditorialMessages(report.value, catalog, []);
  assert.ok(typeof system.content === 'string' && typeof editor.content === 'string');
  assert.ok(typeof draft.content === 'string' && typeof facts.content === 'string');
  assert.match(system.content, /proposedValue as an unverified hypothesis/);
  assert.match(editor.content, /proposedValue as an unverified hypothesis/);
  assert.match(draft.content, /Pilot hypothesis \(unverified/);
  assert.ok(draft.content.includes(JSON.stringify(value)));
  const evidence = JSON.parse(facts.content);
  assert.deepEqual(evidence.workflow.proposedValue, value);
  assert.deepEqual(evidence.requests, []);
  assert.doesNotMatch(draft.content + facts.content, /excluded-field/);
});
