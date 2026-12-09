import type { StringKey } from './t.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keysOf, langFromTag, makeT, t, LANGS, isLang } from './t.ts';

test('fills placeholders and keeps unknown ones visible', () => {
  assert.equal(t('en', 'rec.revision', { n: 3 }), 'Revision 3');
  assert.equal(t('en', 'rec.revision'), 'Revision {n}');
});

test('plural forms follow vars.n', () => {
  assert.equal(t('en', 'panel.count', { n: 1 }), '1 product');
  assert.equal(t('en', 'panel.count', { n: 5 }), '5 products');
  assert.equal(t('en', 'panel.count', { n: 0 }), '0 products');
  assert.equal(t('en', 'rec.connections', { n: 1 }), '1 connection');
  assert.equal(t('en', 'rec.connections', { n: 2 }), '2 connections');
});

test('ko and zh use the other form for every count', () => {
  assert.equal(t('ko', 'rec.connections', { n: 1 }), '연결 1개');
  assert.equal(t('ko', 'rec.connections', { n: 4 }), '연결 4개');
  assert.equal(t('zh', 'panel.count', { n: 1 }), t('zh', 'panel.count', { n: 9 }).replace('9', '1'));
});

test('a key missing in a language falls back to English, not to the raw key', () => {
  const ko = makeT('ko');
  assert.notEqual(ko('app.name'), 'app.name');
  assert.equal(ko('app.name'), '아키텍처 빌더');
});

test('the four languages carry the same keys', () => {
  const en = new Set(keysOf('en'));
  for (const lang of ['ko', 'zh', 'ja'] as const) {
    const have = new Set(keysOf(lang));
    assert.deepEqual([...en].filter((k) => !have.has(k)), [], `${lang} is missing keys`);
    assert.deepEqual([...have].filter((k) => !en.has(k)), [], `${lang} has extra keys`);
  }
});

test('placeholders match across languages', () => {
  const names = (s: string): string => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  for (const key of keysOf('en')) {
    for (const lang of ['ko', 'zh', 'ja'] as const) {
      const a = t('en', key as never);
      const b = t(lang, key as never);
      assert.equal(names(b), names(a), `${lang} ${key}`);
    }
  }
});

test('langFromTag', () => {
  assert.equal(langFromTag('ko-KR'), 'ko');
  assert.equal(langFromTag('zh-Hans-CN'), 'zh');
  assert.equal(langFromTag('en-US'), 'en');
  assert.equal(langFromTag('ja'), 'ja');
  assert.equal(langFromTag('ja-JP'), 'ja');
  assert.equal(langFromTag('JA-jp'), 'ja');
  assert.equal(isLang('ja'), true);
  assert.deepEqual(LANGS, ['en', 'ko', 'zh', 'ja']);
  assert.equal(langFromTag(undefined), 'en');
});

test('workflow translations contain actual Korean and Chinese text', () => {
  for (const key of keysOf('en').filter((key) => /^(workflow|focus|landing.workflow)\./.test(key))) {
    const ko = t('ko', key as StringKey), zh = t('zh', key as StringKey);
    assert.ok(/[가-힣]/.test(ko), key);
    assert.ok(/[\u3400-\u9fff]/.test(zh), key);
    assert.ok(!ko.includes('??') && !zh.includes('??'), key);
  }
});

test('Japanese uses other and accepts kana-only translations', () => {
  for (const n of [0, 1, 4]) {
    assert.equal(t('ja', 'panel.count', { n }), t('ja', 'panel.count.other' as never, { n }));
  }
  const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
  assert.match('キャンセル', japanese);
  for (const key of keysOf('ja')) {
    const value = t('ja', key as StringKey);
    assert.ok(value.trim(), key);
    // Templates made entirely of placeholders and punctuation have no script to check.
    const prose = value.replace(/\{\w+\}/g, '').replace(/[\p{P}\p{S}\s]/gu, '');
    const latinNames = new Set(['app.name', 'example.tag.k8s', 'canvas.lane.saas', 'panel.group.saas', 'workflow.settings.international', 'workflow.settings.global']);
    if (prose && !latinNames.has(key)) assert.match(value, japanese, key);
    assert.ok(!value.includes('??'), key);
  }
});

test('the landing switch and working menu share all four languages', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../shell/controls.tsx', import.meta.url), 'utf8');
  assert.match(source, /import \{ LANGS, type Lang \}/);
  assert.equal((source.match(/LANGS\.map/g) ?? []).length, 2);
  assert.match(source, /ja: '日本語'/);
  assert.match(source, /ja: 'ja'/);
});

test('Japanese deliberately replays English recordings without synthetic provenance', async () => {
  const { defaultFixtureFor } = await import('../replay/plan.ts');
  for (const example of [undefined, 'residency', 'ha', 'need', 'k8s']) {
    assert.equal(defaultFixtureFor('ja', example), defaultFixtureFor('en', example));
  }
});
