// The proposal and its export dialog share this catalog. English supplies the keys and the fallback text.
import raw from './strings.json' with { type: 'json' };
import localized from './locales.json' with { type: 'json' };
import type { Lang } from '../../../../packages/core/src/languages.ts';

export type ExportKey = keyof typeof raw.en;
export type ExportVars = Record<string, string | number>;
export type XT = (key: ExportKey, vars?: ExportVars) => string;

const tables: Record<Lang, Record<string, string>> = { ...localized, en: raw.en, ko: raw.ko, zh: raw.zh, ja: raw.ja };

export function xt(lang: Lang, key: ExportKey, vars?: ExportVars): string {
  const tpl = tables[lang][key] ?? tables.en[key] ?? key;
  return vars ? tpl.replace(/\{(\w+)\}/g, (m, k: string) => (Object.hasOwn(vars, k) ? String(vars[k]) : m)) : tpl;
}

/** Covers and filenames must never fall back to a saved session's prompt-derived title. */
export function proposalTitle(lang: Lang, explicitTitle?: string): string {
  return explicitTitle?.trim() || xt(lang, 'doc.type');
}

export function makeXT(lang: Lang): XT {
  return (key, vars) => xt(lang, key, vars);
}

export function exportKeys(lang: Lang): string[] {
  return Object.keys(tables[lang]);
}
