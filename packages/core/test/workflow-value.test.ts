import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCatalog, loadModels } from '../src/catalog-node.ts';
import { readWorkflowValue } from '../src/workflow-value.ts';
import { validateWorkflowOp } from '../src/workflow-validate.ts';

const value = {
  problem: 'Agents read each support ticket manually.',
  change: 'AI prepares a draft from approved articles.',
  owner: 'Support lead',
  metric: 'Compare median handling time with manual triage.',
  safeguard: 'Check rejected drafts before broadening access.',
};

test('workflow value retains only five own fields and normalizes invisible controls and whitespace', () => {
  const dirty = { ...value, owner: '  Support\u202e \n  lead  ', extra: 'untrusted field' };
  assert.deepEqual(readWorkflowValue(dirty), value);
  assert.equal(dirty.extra, 'untrusted field');
  assert.equal(readWorkflowValue(Object.create(value)), undefined);
  for (const key of Object.keys(value)) {
    for (const replacement of [undefined, 1, null, [], {}, '   ', '\u2066\u2069', '약 10분', '４분', '৩분', '％', '€']) {
      assert.equal(readWorkflowValue({ ...value, [key]: replacement }), undefined, key);
    }
  }
  for (const input of [null, undefined, [], 'suggestion', true, {}]) assert.equal(readWorkflowValue(input), undefined);
});

test('value limits count Unicode code points without splitting supplementary characters', () => {
  const valid = { ...value, problem: '📧'.repeat(240) };
  assert.deepEqual(readWorkflowValue(valid), valid);
  assert.equal(readWorkflowValue({ ...value, problem: '가'.repeat(241) }), undefined);
  assert.equal(readWorkflowValue({ ...value, problem: '📧'.repeat(241) }), undefined);
});

test('invalid value leaves a valid done op intact and valid value cannot bypass normal op validation', () => {
  const catalog = loadCatalog(), models = loadModels();
  const done = { t: 'done', summary: 'Workflow drafted.' };
  const read = (raw: unknown) => validateWorkflowOp(raw, catalog, models);
  const legacy = read(done);
  assert.deepEqual(legacy.op, done);
  assert.deepEqual(read({ ...done, value: { ...value, metric: '30% gain' } }), legacy);
  assert.deepEqual(read({ ...done, value: { ...value, hidden: 'remove me' } }).op, { ...done, value });
  assert.deepEqual(read({ t: 'wrong', value }), read({ t: 'wrong' }));
});
