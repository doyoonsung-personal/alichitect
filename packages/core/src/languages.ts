/** Supported interface and document locales. Keep codes stable in saved sessions and API requests. */
export const LANGS = ['en', 'ko', 'zh', 'ja', 'hi', 'es', 'fr', 'bn', 'pt', 'id', 'ru', 'de', 'pcm', 'mr', 'vi', 'te'] as const;
export type Lang = typeof LANGS[number];
export type ClassicLang = 'en' | 'ko' | 'zh' | 'ja';

export const LANGUAGE_NAMES: Record<Lang, string> = {
  en: 'English', ko: 'Korean', zh: 'Simplified Chinese', ja: 'Japanese',
  hi: 'Hindi', es: 'Spanish', fr: 'French', bn: 'Bengali', pt: 'Portuguese', id: 'Indonesian',
  ru: 'Russian', de: 'German', pcm: 'Nigerian Pidgin', mr: 'Marathi', vi: 'Vietnamese', te: 'Telugu',
};
export const LANGUAGE_LABELS: Record<Lang, string> = {
  en: 'English', ko: '한국어', zh: '简体中文', ja: '日本語',
  hi: 'हिन्दी', es: 'Español', fr: 'Français', bn: 'বাংলা', pt: 'Português', id: 'Bahasa Indonesia',
  ru: 'Русский', de: 'Deutsch', pcm: 'Naijá', mr: 'मराठी', vi: 'Tiếng Việt', te: 'తెలుగు',
};

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && Object.hasOwn(LANGUAGE_NAMES, value);
}
export function localeFromTag(tag?: string | null): Lang | undefined {
  const code = tag?.trim().toLowerCase().split(/[-_]/)[0];
  return isLang(code) ? code : undefined;
}
/** For legacy content such as recordings only. */
export function classicLang(lang: Lang): ClassicLang {
  return lang === 'ko' || lang === 'zh' || lang === 'ja' ? lang : 'en';
}
