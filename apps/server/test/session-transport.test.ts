import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemory } from '../../../packages/core/src/prompt.ts';
import { encodeSessionRequest, SESSION_REQUEST_BYTES } from '../../../packages/core/src/session-transport.ts';
import { checkProposalRequest, checkTurnRequest } from '../src/request.ts';

test('large restored cloud sessions fit both request routes in UTF-8 without changing saved memory', () => {
  const memory = createMemory();
  const long = '\ud55c\uae00\u{1f680}'.repeat(1600);
  memory.turns = Array.from({ length: 70 }, (_, i) => ({
    role: i % 2 ? 'assistant' : 'user', text: i % 2 ? long : `Correction ${i}: use Seoul.`,
    changes: i % 2 ? '\u4e2d\u6587'.repeat(500) : undefined,
  }));
  memory.graph.nodes.app = { id: 'app', label: 'App', group: null, product: 'ecs' };
  memory.requirements = ['Keep data in Seoul.'];
  memory.summary = 'Earlier conversation';
  const prior = structuredClone(memory);
  const turn = { sessionId: 'transport', memory, mode: 'cloud' as const, ask: long, lang: 'ko' as const };
  const proposal = { sessionId: 'transport', memory, lang: 'te' as const, title: 'Design', customer: '' };
  const encoder = new TextEncoder();
  for (const [body, check] of [[turn, checkTurnRequest], [proposal, checkProposalRequest]] as const) {
    assert.ok(encoder.encode(JSON.stringify(body)).length > SESSION_REQUEST_BYTES);
    const encoded = encodeSessionRequest(body);
    assert.ok(encoder.encode(encoded).length <= SESSION_REQUEST_BYTES);
    const admitted = check(JSON.parse(encoded));
    assert.ok(admitted.ok);
    assert.deepEqual(admitted.value.memory.graph, prior.graph);
    assert.deepEqual(admitted.value.memory.requirements, prior.requirements);
    assert.equal(admitted.value.memory.summary, prior.summary);
    assert.deepEqual(admitted.value.memory.turns.filter(turn => turn.role === 'user'),
      prior.turns.filter(turn => turn.role === 'user').map(({ changes: _changes, ...turn }) => turn));
    assert.equal(admitted.value.memory.turns.at(-1)?.text, long);
  }
  assert.deepEqual(memory, prior);
});
