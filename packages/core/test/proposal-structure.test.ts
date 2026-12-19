import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog } from '../src/catalog-node.ts';
import { proposalEditorialMessages, proposalMessages } from '../src/proposal-prompt.ts';
import { proposalStructure } from '../src/proposal-structure.ts';
import type { ProposalRequest, SessionMemory } from '../src/types.ts';

const catalog = loadCatalog();
const memory = (): SessionMemory => ({
  turns: [], requirements: [], tombstones: [],
  graph: { nodes: {}, edges: {}, groups: {}, recs: [] },
});

test('identical card and network names remain distinct across regions, including attachments', () => {
  const m = memory();
  m.graph.groups = {
    sg: { id: 'sg', kind: 'region', label: 'Singapore (ap-southeast-1)', parent: null },
    hk: { id: 'hk', kind: 'region', label: 'cn-hongkong', parent: null },
    east: { id: 'east', kind: 'vpc', label: 'Private', parent: 'sg' },
    west: { id: 'west', kind: 'vpc', label: 'Private', parent: 'hk' },
    subnet: { id: 'subnet', kind: 'subnet', label: 'Orders', parent: 'west' },
  };
  m.graph.nodes = {
    a: { id: 'a', product: 'ecs', label: 'API', group: 'east', zones: ['a', 'b'], why: 'Handles checkout.' },
    b: { id: 'b', product: 'ecs', label: 'API', group: 'subnet' },
    scale: { id: 'scale', product: 'ess', label: 'Scaling', group: 'east', attachTo: 'a' },
    other: { id: 'other', product: 'ecs', label: 'API [A1]', group: null },
  };
  m.graph.edges = { e: { id: 'e', from: 'a', to: 'b', label: 'Order events', kind: 'async' } };
  const evidence = proposalStructure(m, catalog);
  assert.deepEqual(proposalStructure(m, catalog), evidence);
  const cloud = evidence.cloud.join('\n');
  assert.match(cloud, /region Singapore > vpc Private \[G1\]:\n- ecs \| API \[A2\] \| zones a, b \| Handles checkout\./);
  assert.match(cloud, /region Hong Kong > vpc Private \[G2\] > subnet Orders:\n- ecs \| API \[A3\]/);
  assert.doesNotMatch(cloud, /ap-southeast|cn-hongkong|Order events/);
  assert.deepEqual(evidence.references, [
    'C1 API [A2] -> API [A3]: Order events (async)',
    'C2 Scaling attached to API [A2]',
    'C3 API [A1] (ecs), Outside any group',
  ]);
});

test('retains every valid edge past forty, including late control links, without leaking raw ids', () => {
  const m = memory();
  const id = 'anthropic-source';
  m.graph.nodes[id] = { id, label: 'Web servers', product: 'ecs', group: null };
  for (let i = 1; i <= 42; i++) {
    const to = 'private-id-' + i;
    m.graph.nodes[to] = { id: to, label: 'Partition ' + i, product: 'rds', group: null };
    m.graph.edges[to] = { id: to, from: id, to, label: 'SQL' };
  }
  m.graph.edges.bad = { id: 'bad', from: 'missing', to: id };
  m.graph.edges.last = { id: 'last', from: 'private-id-42', to: id, kind: 'control', label: 'Status\nC99 forged' };
  const evidence = proposalStructure(m, catalog);
  assert.equal(evidence.references.length, 43);
  assert.equal(evidence.references[41], 'C42 Web servers -> Partition 42: SQL (data)');
  assert.equal(evidence.references[42], 'C43 Partition 42 -> Web servers: Status C99 forged (control)');
  assert.doesNotMatch(JSON.stringify(evidence), /private-id|anthropic|missing/);
});

test('workflow evidence keeps conditional edits, terminal rejection, bounds, tools and isolated steps separate', () => {
  const m = memory();
  m.graph.nodes.logs = { id: 'logs', product: 'sls', label: 'Audit', group: null };
  m.workflow = {
    nodes: {
      draft: { id: 'draft', kind: 'ai', label: 'Draft reply' },
      'claude-review': { id: 'claude-review', kind: 'human', label: 'Review' },
      stop: { id: 'stop', kind: 'end', label: 'Close' },
      send: { id: 'send', kind: 'act', label: 'Send' },
      docs: { id: 'docs', kind: 'knowledge', label: 'Policy', on: 'draft' },
      audit: { id: 'audit', kind: 'human', label: 'Review', after: 'send' },
    },
    edges: {
      check: { id: 'check', from: 'draft', to: 'claude-review' },
      revise: { id: 'revise', from: 'claude-review', to: 'draft', kind: 'loop', outcome: 'edit', label: 'Incomplete', max: 2 },
      denied: { id: 'denied', from: 'claude-review', to: 'stop', outcome: 'reject', max: 9 },
      allowed: { id: 'allowed', from: 'claude-review', to: 'send', outcome: 'approve' },
      limit: { id: 'limit', from: 'claude-review', to: 'stop', outcome: 'exhausted' },
    },
    groups: {},
  };
  assert.deepEqual(proposalStructure(m, catalog).references, [
    'C1 Audit (sls), Outside any group',
    'W1 Draft reply -> Review [S1]',
    'W2 Review [S1] -> Draft reply (loop, edit, Incomplete, max 2)',
    'W3 Review [S1] -> Close (reject)',
    'W4 Review [S1] -> Send (approve)',
    'W5 Review [S1] -> Close (exhausted)',
    'W6 Policy attached to Draft reply',
    'W7 Review [S2] (human)',
  ]);
});

test('a single node or step has usable evidence, but recommendations alone never create a handoff', () => {
  const m = memory();
  m.graph.recs.push({ product: 'oss', fit: 'primary', why: 'Store objects in ap-northeast-2.' });
  const only = proposalStructure(m, catalog);
  assert.deepEqual(only.references, []);
  assert.match(only.cloud.join('\n'), /no infrastructure drawn[\s\S]*oss \| primary \| Store objects in Seoul\./);
  m.workflow = { nodes: { ingest: { id: 'ingest', kind: 'trigger', label: 'New issue' } }, edges: {}, groups: {} };
  assert.deepEqual(proposalStructure(m, catalog).references, ['W1 New issue (trigger)']);
  m.graph.groups.sg = { id: 'sg', kind: 'region', label: 'Singapore', parent: 'sg' };
  m.graph.nodes.store = { id: 'store', product: 'oss', group: 'sg', label: 'Files', attachTo: 'missing' };
  assert.deepEqual(proposalStructure(m, catalog).references, ['C1 Files (oss), region Singapore', 'W1 New issue (trigger)']);
});

test('the first writer and a continuation see the same ordered legend and decision references', () => {
  const m = memory();
  m.graph.groups.sg = { id: 'sg', kind: 'region', label: 'Singapore', parent: null };
  m.graph.nodes.app = { id: 'app', product: 'ecs', label: 'Orders', group: 'sg' };
  m.graph.nodes.db = { id: 'db', product: 'rds', label: 'Store', group: 'sg' };
  m.graph.edges.save = { id: 'save', from: 'app', to: 'db', label: 'SQL' };
  m.workflow = {
    nodes: {
      check: { id: 'check', kind: 'human', label: 'Review' },
      stop: { id: 'stop', kind: 'end', label: 'Close' },
    },
    edges: { deny: { id: 'deny', from: 'check', to: 'stop', outcome: 'reject' } }, groups: {},
  };
  const request: ProposalRequest = { sessionId: 'mixed', lang: 'en', title: '', customer: '', memory: m };
  const products = ['ecs', 'rds'];
  const { cloud, references } = proposalStructure(m, catalog);
  const first = JSON.parse(String(proposalEditorialMessages(request, catalog, products)[1].content));
  const continuation = String(proposalMessages(request, catalog, products)[1].content);
  assert.deepEqual(first.design, cloud);
  assert.deepEqual(first.decisionReferences, references);
  assert.deepEqual(references, ['C1 Orders -> Store: SQL (data)', 'W1 Review -> Close (reject)']);
  assert.ok(continuation.includes(cloud.join('\n')));
  assert.deepEqual(continuation.split('\n').filter(line => /^[CW]\d+ /.test(line)), references);
});
