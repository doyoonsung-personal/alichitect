import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLang, localeFromTag, LANGS, LANGUAGE_LABELS, LANGUAGE_NAMES } from '../src/languages.ts';
import { buildMessages, createMemory, detectReplyLanguage } from '../src/prompt.ts';

test('the selected reply language is carried into both architecture and workflow turns', () => {
  assert.equal(new Set(LANGS).size, 16);
  for (const lang of LANGS) {
    assert.ok(LANGUAGE_LABELS[lang].trim());
    assert.ok(isLang(lang));
    assert.equal(localeFromTag(lang.toUpperCase() + '-US'), lang);
    for (const mode of ['cloud', 'workflow'] as const) {
      const messages = buildMessages(createMemory(), '기존 구성 유지', { system: 'test', lang, mode });
      const text = String(messages.at(-1)?.content);
      assert.equal(text.split('REPLY LANGUAGE: ').length, 2);
      assert.ok(text.includes('REPLY LANGUAGE: ' + LANGUAGE_NAMES[lang] + '\n'), lang + ' ' + mode);
    }
  }
});

test('no selection uses script clues, and only registered locale codes can be selected', () => {
  assert.equal(detectReplyLanguage('বাংলা ভাষা'), 'Bengali');
  assert.equal(detectReplyLanguage('తెలుగు భాష'), 'Telugu');
  for (const tag of ['ar', 'ur', 'he', 'constructor', '__proto__', '']) assert.equal(localeFromTag(tag), undefined);
});
