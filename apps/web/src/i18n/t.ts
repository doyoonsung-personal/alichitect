// Typed UI strings with {placeholders} and plural forms (key.one / key.other and separate Russian few forms). English is the source: a key missing
// in a translation falls back to English, never to the raw key. Server fatal and status copy arrives localized in the
// stream (apps/server/src/messages.ts) and is not repeated here.
import raw from './strings.json' with { type: 'json' };

import { localeFromTag, type Lang } from '@ali/core/languages.ts';
export { LANGS, isLang, type Lang } from '@ali/core/languages.ts';
import localized from './locales.json' with { type: 'json' };
import russianFew from './ru-few.json' with { type: 'json' };

const tables: Record<Lang, Record<string, string>> = { ...localized, en: raw.en, ko: raw.ko, zh: raw.zh, ja: raw.ja };

type EnKey = keyof typeof raw.en;
type StripPlural<K extends string> = K extends `${infer B}.one` ? B : K extends `${infer B}.other` ? B : K;
/** Every string key, with the .one/.other plural pair collapsed to its base key. */
export type StringKey = StripPlural<EnKey>;
export type Vars = Record<string, string | number>;
export type TFn = (key: StringKey, vars?: Vars) => string;

// Russian counts such as 2, 3 and 22 have a separate form. Other integer plurals use .other.
const fewForms: Partial<Record<Lang, Partial<Record<StringKey, string>>>> = { ru: russianFew };
const rules = new Map<Lang, Intl.PluralRules>();
function pluralRule(lang: Lang): Intl.PluralRules {
  let r = rules.get(lang);
  if (!r) {
    r = new Intl.PluralRules(lang);
    rules.set(lang, r);
  }
  return r;
}

function fill(template: string, vars: Vars | undefined): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (Object.hasOwn(vars, name) ? String(vars[name]) : m));
}

function lookup(lang: Lang, key: string): string | undefined {
  const own = tables[lang];
  if (Object.hasOwn(own, key)) return own[key];
  return undefined;
}

/**
 * Looks up `key` for `lang`. A key with plural forms is chosen by vars.n (Intl.PluralRules: ko, zh and ja use "other").
 * Unknown placeholders stay as written, so a missing variable is visible in review rather than silently blank.
 */
export function t(lang: Lang, key: StringKey, vars?: Vars): string {
  const k: string = key;
  let tpl = lookup(lang, k);
  if (tpl === undefined) {
    const n = vars && typeof vars.n === 'number' ? vars.n : undefined;
    if (n !== undefined) {
      const form = pluralRule(lang).select(n);
      if (form === 'few') tpl = fewForms[lang]?.[key];
      if (form === 'one') tpl = lookup(lang, k + '.one');
      tpl ??= lookup(lang, k + '.other');
      if (tpl === undefined && lang !== 'en') {
        const enForm = pluralRule('en').select(n) === 'one' ? 'one' : 'other';
        tpl = lookup('en', `${k}.${enForm}`);
      }
    }
  }
  if (tpl === undefined && lang !== 'en') tpl = lookup('en', k);
  if (tpl === undefined) tpl = lookup('en', `${k}.other`);
  return fill(tpl ?? k, vars);
}

export function makeT(lang: Lang): TFn {
  return (key, vars) => t(lang, key, vars);
}

/** The UI language from a navigator.language-style tag; English when unknown. */
export function langFromTag(tag: string | undefined | null): Lang {
  return localeFromTag(tag) ?? 'en';
}

/** All string keys of a language table, for tests that compare all languages. */
export function keysOf(lang: Lang): string[] {
  return Object.keys(tables[lang]);
}
