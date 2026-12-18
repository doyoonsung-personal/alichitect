import assert from 'node:assert/strict';
import test from 'node:test';
import { LANGS } from '../i18n/t.ts';
import { defaultFixtureFor } from '../replay/plan.ts';
import examples from './examples.json' with { type: 'json' };

test('landing example identifiers stay separate from localized briefs, including Indonesian (id)', () => {
  const all = [...examples.examples, ...examples.workflowExamples];
  const ids = new Set(all.map(ex => ex.exampleId));
  assert.equal(ids.size, all.length);
  for (const ex of all) {
    assert.match(ex.exampleId, /^[a-z0-9-]+$/);
    for (const lang of LANGS) {
      assert.ok(ex[lang].trim(), ex.tag + ' ' + lang);
      assert.ok(!ids.has(ex[lang]), ex.tag + ' ' + lang);
    }
  }
});

test('Indonesian examples still select the intended replay', () => {
  for (const [tag, fixture] of Object.entries({ residency: 'residency', ha: 'ha', need: 'ai-agent', k8s: 'ecommerce-k8s' })) {
    const example = examples.examples.find(ex => ex.tag === 'example.tag.' + tag)!;
    assert.equal(defaultFixtureFor('id', example.exampleId), fixture);
  }
});
