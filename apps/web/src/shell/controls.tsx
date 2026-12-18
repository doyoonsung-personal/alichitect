// Shared controls on the landing screen and in saved sessions.
import type { ReactElement } from 'react';
import { Menu } from './Menu.tsx';
import { useSessionArchive } from './SessionArchive.tsx';
import { Icon } from './Icon.tsx';
import type { UiIconName } from './Icon.tsx';
import { THEME_CHOICES, setTheme, useTheme } from './theme.ts';
import type { ThemeChoice } from './theme.ts';
import { useAppState, useController, useT } from '../store/react.tsx';
import { headerMode } from '../store/selectors.ts';
import { LANGS, type Lang } from '../i18n/t.ts';
import type { AppState } from '../store/types.ts';

import { LANGUAGE_LABELS } from '@ali/core/languages.ts';

export function ChangelogLink(): ReactElement | null {
  const { lang, t } = useT();
  const account = useAppState((s) => s.account);
  const working = useAppState((s) => s.view === 'working');
  if (!account) return null;
  return <a className="btn btn--ghost" data-changelog-link href={'/changelog?fallbackLang=' + lang}
    target={working ? '_blank' : undefined} rel={working ? 'noopener' : undefined}>{t('header.changelog')}</a>;
}

export const LanguageSwitch = LanguageMenu;

export function LanguageMenu(): ReactElement {
  const { lang, t } = useT();
  const c = useController();
  return (
    <Menu
      className="menu--lang"
      triggerLabel={t('header.languageMenu')}
      trigger={
        <>
          <Icon name="globe" />
          <span lang={lang}>{lang.toUpperCase()}</span>
        </>
      }
      items={LANGS.map((l) => ({
        key: l, lang: l, checked: l === lang, onSelect: () => c.setLanguage(l),
        label: <>{LANGUAGE_LABELS[l]}<Icon name="check" className="menu__check" /></>,
      }))}
    />
  );
}

const THEME_ICON: Record<ThemeChoice, UiIconName> = { light: 'sun', dark: 'moon', system: 'system' };

/** Light, Dark or System, in the header's menu grammar: an icon trigger showing the choice in force, three radio items. */
export function ThemeMenu(): ReactElement {
  const { t } = useT();
  const theme = useTheme();
  const name: Record<ThemeChoice, string> = { light: t('theme.light'), dark: t('theme.dark'), system: t('theme.system') };
  const label = `${t('theme.menu')}: ${name[theme]}`;
  return (
    <Menu
      className="menu--theme"
      triggerClassName="btn btn--ghost btn--icon"
      triggerLabel={label}
      triggerTitle={label}
      menuLabel={t('theme.menu')}
      trigger={<Icon name={THEME_ICON[theme]} />}
      items={THEME_CHOICES.map((c) => ({
        key: c,
        label: (
          <>
            <Icon name={THEME_ICON[c]} />
            <span>{name[c]}</span>
            <Icon name="check" className="menu__check" />
          </>
        ),
        text: name[c],
        meta: c === 'system' ? t('theme.systemMeta') : undefined,
        checked: c === theme,
        onSelect: () => setTheme(c),
      }))}
    />
  );
}

export function formatDate(ms: number, lang: Lang): string {
  try {
    return new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}

const selSessions = (s: AppState) => s.sessions;
const selCurrent = (s: AppState) => s.session.id;

export function SessionsMenu(p: { withNew?: boolean }): ReactElement {
  const { lang, t } = useT();
  const c = useController();
  const sessions = useAppState(selSessions);
  const current = useAppState(selCurrent);
  const canImport = useAppState(s => !!s.persistenceEnabled && !s.work && !s.replay);
  const archive = useSessionArchive();
  const disabled = sessions.length === 0 && !p.withNew && !canImport;
  return (
    <>
    <Menu
      className="menu--sessions"
      triggerLabel={t('header.sessions')}
      trigger={
        <>
          <Icon name="history" />
          <span>{t('header.sessions')}</span>
        </>
      }
      disabled={disabled}
      disabledTitle={t('header.noSessions')}
      empty={t('header.noSessions')}
      items={[...sessions.map((s) => ({
        key: s.id,
        label: <span className="menu__title" title={s.title || undefined}>{s.title || t('header.untitled')}</span>,
        text: s.title,
        meta: (
          <>
            <span>{formatDate(s.updatedAt, lang)}</span>
            <span aria-hidden="true"> · </span>
            <span>{t('sessions.revisions', { n: s.revisions })}</span>
          </>
        ),
        current: s.id === current,
        onSelect: () => c.openSession(s.id),
      })), ...(canImport && p.withNew ? [{ key: 'new', label: t('header.newSession'), onSelect: () => c.newSession() }] : [])]}
      footer={canImport ? { key: 'import', label: t('sessionStorage.import'), onSelect: archive.open }
        : p.withNew ? { key: 'new', label: t('header.newSession'), onSelect: () => c.newSession() } : undefined}
    />
    {archive.dialog}
    </>
  );
}

export function ModeState(): ReactElement {
  const { t } = useT();
  const mode = useAppState(headerMode);
  const health = useAppState((s: AppState) => s.conn.health);
  const label = mode === 'live' ? t('header.live') : mode === 'replay' ? t('header.replay') : mode === 'offline' ? t('header.offline') : t('header.checking');
  const title = mode === 'live' && health ? t('header.modelTooltip', { model: health.model, endpoint: health.endpoint.replace(/^dashscope-intl\..*$/, 'Singapore endpoint') }) : undefined;
  return (
    <span className={`mode mode--${mode}`} title={title}>
      <span className="mode__dot" aria-hidden="true" />
      <span className="mode__label">{label}</span>
    </span>
  );
}
