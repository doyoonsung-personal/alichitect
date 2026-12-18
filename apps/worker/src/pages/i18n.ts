// The page language: an explicit choice (?lang=, then the ab_lang cookie) or the browser's Accept-Language, English
// otherwise. The pages' script mirrors the choice into localStorage 'ab.lang', the key the SPA reads, so the builder
// opens in the same language.
import { EN, KO, ZH, JA } from './strings.ts';
import { parseCookies } from '../http.ts';

import { isLang, LANGS, LANGUAGE_LABELS, localeFromTag, type Lang } from '../../../../packages/core/src/languages.ts';
import localized from './locales.json' with { type: 'json' };
export { LANGS, isLang, type Lang };
export const LANG_COOKIE = 'ab_lang';
export const LANG_NAMES = LANGUAGE_LABELS;

export type StringKey = keyof typeof EN;
const TABLES: Record<Lang, Record<StringKey, string>> = { ...localized, en: EN, ko: KO, zh: ZH, ja: JA };


export function t(lang: Lang, key: StringKey, vars?: Record<string, string | number>): string {
  const tpl = TABLES[lang][key] ?? EN[key] ?? key;
  if (!vars) return tpl;
  return tpl.replace(/\{(\w+)\}/g, (m, name: string) => (Object.hasOwn(vars, name) ? String(vars[name]) : m));
}

/** The first supported language in an Accept-Language header, by q-value. */
export function langFromAcceptLanguage(header: string | null): Lang | null {
  if (!header) return null;
  const items = header
    .split(',')
    .map((part, i) => {
      const [tag, ...params] = part.trim().toLowerCase().split(';');
      const q = params.map((p) => /^\s*q=([0-9.]+)\s*$/.exec(p)).find(Boolean);
      return { tag, q: q ? Number(q[1]) : 1, i };
    })
    .filter((x) => x.tag && x.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i);
  for (const { tag } of items) {
    const lang = localeFromTag(tag);
    if (lang) return lang;
  }
  return null;
}

/** The language for a page, and whether the user chose it (?lang= or the cookie) rather than the browser. */
export function langOfRequest(request: Request, url: URL): { lang: Lang; chosen: Lang | null } {
  const q = url.searchParams.get('lang');
  if (isLang(q)) return { lang: q, chosen: q };
  const c = parseCookies(request.headers.get('Cookie')).get(LANG_COOKIE);
  if (isLang(c)) return { lang: c, chosen: c };
  return { lang: langFromAcceptLanguage(request.headers.get('Accept-Language')) ?? 'en', chosen: null };
}
