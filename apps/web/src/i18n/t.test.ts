import type { StringKey } from './t.ts';
import russianFew from './ru-few.json' with { type: 'json' };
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

test('all languages carry the same keys', () => {
  const en = new Set(keysOf('en'));
  for (const lang of LANGS) {
    const have = new Set(keysOf(lang));
    assert.deepEqual([...en].filter((k) => !have.has(k)), [], `${lang} is missing keys`);
    assert.deepEqual([...have].filter((k) => !en.has(k)), [], `${lang} has extra keys`);
  }
});

test('placeholders match across languages', () => {
  const names = (s: string): string => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  for (const key of keysOf('en')) {
    for (const lang of LANGS) {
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
  assert.equal(LANGS.length, 16);
  for (const code of LANGS) assert.equal(langFromTag(code + '-XX'), code);
  assert.equal(isLang('ar'), false);
  assert.equal(isLang('constructor'), false);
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

test('the shared language menu has unique endonyms for every supported language', async () => {
  const { LANGUAGE_LABELS } = await import('@ali/core/languages.ts');
  assert.equal(new Set(LANGS.map(l => LANGUAGE_LABELS[l])).size, LANGS.length);
});

test('Japanese deliberately replays English recordings without synthetic provenance', async () => {
  const { defaultFixtureFor } = await import('../replay/plan.ts');
  for (const example of [undefined, 'residency', 'ha', 'need', 'k8s']) {
    assert.equal(defaultFixtureFor('ja', example), defaultFixtureFor('en', example));
  }
});

test('plural labels never substitute a fixed 1 for the actual count', () => {
  for (const lang of LANGS) {
    for (const n of [0, 1, 2, 5, 11, 12, 21, 22, 101]) {
      for (const key of keysOf('en').filter(k => k.endsWith('.one') && k !== 'panel.zone.one')) {
        const text = t(lang, key.slice(0, -4) as StringKey, { n });
        assert.ok(text.includes(String(n)), lang + ' ' + key + ' ' + n + ' rendered as ' + text);
      }
    }
  }
  assert.equal(t('en', 'rec.more', { n: 1 }), '1 more change');
  assert.equal(t('en', 'workflow.card.attachments', { n: 1 }), '+1 linked step');
});

test('Russian counts use the correct inflection, including compound numbers', () => {
  assert.equal(t('ru', 'workflow.card.attachments', { n: 2 }), '+2 связанных шага');
  for (const [n, noun] of [[1, 'продукт'], [2, 'продукта'], [5, 'продуктов'], [11, 'продуктов'],
    [12, 'продуктов'], [21, 'продукт'], [22, 'продукта'], [111, 'продуктов']] as const) {
    assert.equal(t('ru', 'panel.count', { n }), n + ' ' + noun);
  }
});

test('Russian few forms cover the same counts and preserve the same variables', () => {
  const bases = keysOf('en').filter(k => k.endsWith('.one')).map(k => k.slice(0, -4));
  assert.deepEqual(Object.keys(russianFew).sort(), bases.sort());
  const vars = (value: string) => value.match(/\{\w+\}/g)?.sort();
  for (const [key, value] of Object.entries(russianFew)) {
    assert.deepEqual(vars(value), vars(t('en', (key + '.other') as StringKey)), key);
  }
});

test('the UI and reports describe the same requirement status in every language', async () => {
  const { xt } = await import('../export/strings.ts');
  for (const lang of LANGS) {
    assert.equal(t(lang, 'req.held'), xt(lang, 'req.held'));
    assert.equal(t(lang, 'req.repaired', { n: 3 }), xt(lang, 'req.heldByFix', { n: 3 }));
    assert.equal(t(lang, 'req.broken', { n: 3 }), xt(lang, 'req.notMet', { n: 3 }));
  }
});
