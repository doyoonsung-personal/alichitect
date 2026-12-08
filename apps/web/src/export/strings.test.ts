import { test } from 'node:test';
import assert from 'node:assert/strict';
import copy from './strings.json' with { type: 'json' };
import workflow from './workflow-strings.json' with { type: 'json' };

const placeholders = (s: string) => [...s.matchAll(/\{\w+\}/g)].map(m => m[0]).sort();
for (const [name, tables] of [['export', copy], ['workflow', workflow]] as const) {
  for (const lang of ['en', 'ko', 'zh', 'ja'] as const) {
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
