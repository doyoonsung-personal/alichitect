import { LANGS } from '@ali/core/languages.ts';
import additional from './locales.json' with { type: 'json' };
import additionalWorkflow from './workflow-locales.json' with { type: 'json' };
import { test } from 'node:test';
import assert from 'node:assert/strict';
import copy from './strings.json' with { type: 'json' };
import workflow from './workflow-strings.json' with { type: 'json' };
import { createFontSet } from './fonts.ts';
import { nodeFontSource } from './fonts-node.ts';

const placeholders = (s: string) => [...s.matchAll(/\{\w+\}/g)].map(m => m[0]).sort();
for (const [name, tables] of [['export', { ...copy, ...additional }], ['workflow', { ...workflow, ...additionalWorkflow }]] as const) {
  for (const lang of LANGS) {
    test(`${name} ${lang}: keys and placeholder occurrences match English`, () => {
      assert.deepEqual(Object.keys(tables[lang]).sort(), Object.keys(tables.en).sort());
      for (const [key, source] of Object.entries(tables.en)) {
        const translated = (tables[lang] as Record<string, string>)[key];
        assert.ok(translated.trim(), key);
        assert.deepEqual(placeholders(translated), placeholders(source), key);
      }
    });
  }
}

test('all proposal and workflow labels have printable glyphs in the bundled PDF fonts', async () => {
  const proposals = { ...copy, ...additional };
  const workflows = { ...workflow, ...additionalWorkflow };
  for (const lang of LANGS) {
    const fonts = createFontSet(nodeFontSource(), lang);
    const labels = [...Object.values(proposals[lang]), ...Object.values(workflows[lang])];
    for (const text of labels) fonts.runs(text, 400);
    await fonts.load();
    for (const text of labels) {
      const runs = fonts.runs(text, 400);
      assert.equal(runs.map(r => r.text).join(''), text.normalize('NFC'), lang + ' ' + text);
      assert.ok(runs.every(r => r.face && Number.isFinite(r.width)), lang + ' ' + text);
    }
  }
});
