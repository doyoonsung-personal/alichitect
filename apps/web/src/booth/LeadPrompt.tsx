import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { LEAD_LIMITS } from '@ali/core/booth.ts';
import type { LeadContact, LeadField } from '@ali/core/booth.ts';
import { useController, useT } from '../store/react.tsx';
import { BoothDialog } from './Dialog.tsx';
import './booth.css';

const fields = ['email', 'name', 'company', 'phone', 'jobTitle', 'note'] as const;

export function LeadPrompt() {
  const { t } = useT();
  const { lead } = useController();
  const state = useSyncExternalStore(lead.subscribe, lead.getState, lead.getState);
  const [contact, setContact] = useState<LeadContact>({ email: '' });
  const [accepted, setAccepted] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const error = state.error;
  const fieldError = error?.kind === 'field' ? error.field : null;
  const open = state.phase === 'form' || state.phase === 'sending';
  useEffect(() => {
    if (state.phase !== 'prompt') return;
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) lead.close(); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [state.phase, lead]);
  useEffect(() => {
    if (!error || !open) return;
    const target = fieldError ? form.current?.elements.namedItem(fieldError) : null;
    if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    else form.current?.querySelector<HTMLElement>('[role="alert"]')?.focus({ preventScroll: true });
  }, [error, open, fieldError]);
  const errorText = (field: string) => t(field === 'email' ? 'booth.error.email' : field === 'consent' ? 'booth.error.consent' : 'booth.error.field');
  return <>
    <aside className="booth-lead" aria-label={t('booth.promptTitle')}>
      {state.phase === 'prompt' ? <section className="booth-card">
        <h2>{t('booth.promptTitle')}</h2>
        <p>{t('booth.promptBody')}</p>
        <div className="booth-actions">
          <button className="btn btn--primary" type="button" data-booth-lead-trigger onClick={lead.open}>{t('booth.yes')}</button>
          <button className="btn btn--ghost" type="button" onClick={lead.close}>{t('booth.later')}</button>
        </div>
      </section> : state.phase !== 'hidden' && <button className={'btn booth-pill ' + (state.sent ? 'btn--secondary' : 'btn--primary')} type="button"
        data-booth-lead-trigger disabled={state.sending} onClick={lead.open}>
        {t(state.sending ? 'booth.sending' : state.sent && state.error?.kind === 'retry' ? 'booth.updateRetry' : state.sent ? 'booth.sent' : 'booth.pill')}
      </button>}
    </aside>
    <p className="visually-hidden" role="status" aria-live="polite">{state.sent ? t('booth.sent') : ''}</p>
    {open && <BoothDialog titleId={id + '-title'} close={lead.close}>
      <div className="booth-dialog__head">
        <h2 id={id + '-title'}>{t(state.sent ? 'booth.correctTitle' : 'booth.formTitle')}</h2>
        <button type="button" className="btn btn--ghost" onClick={lead.close}>{t('booth.close')}</button>
      </div>
      <p className="booth-dialog__intro">{t('booth.formIntro')}</p>
      <form ref={form} noValidate autoComplete="off" onSubmit={e => {
        e.preventDefault(); void lead.submit(contact, accepted, marketing);
      }}>
        <div className="booth-fields">
          {fields.map((field: LeadField) => {
            const inputId = id + '-' + field;
            const invalid = fieldError === field;
            const shared = { id: inputId, name: field, autoComplete: 'off', value: contact[field] ?? '',
              maxLength: LEAD_LIMITS[field], required: field === 'email', disabled: state.sending,
              'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? inputId + '-error' : undefined,
              onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setContact(c => ({ ...c, [field]: e.target.value })) };
            return <div className={'booth-field' + (field === 'note' || field === 'email' ? ' booth-field--wide' : '')} key={field}>
              <label htmlFor={inputId}>{t(`booth.field.${field}`)} <span>{t(field === 'email' ? 'booth.required' : 'booth.optional')}</span></label>
              {field === 'note' ? <textarea {...shared} rows={2} /> : <input {...shared} type={field === 'email' ? 'email' : field === 'phone' ? 'tel' : 'text'}
                data-initial-focus={field === 'email' ? '' : undefined} spellCheck={false} autoCapitalize="none" />}
              {invalid && <p className="booth-error" id={inputId + '-error'}>{errorText(field)}</p>}
            </div>;
          })}
        </div>
        <section className="booth-consent" aria-labelledby={id + '-consent-title'} tabIndex={0}>
          <h3 id={id + '-consent-title'}>{t('booth.consent.heading')}</h3>
          <dl>{(['purpose', 'items', 'retention', 'refusal'] as const).map(key => <div key={key}>
            <dt>{t(`booth.consent.${key}Label`)}</dt>
            <dd>{t(`booth.consent.${key}`)}</dd>
          </div>)}</dl>
        </section>
        <label className="booth-check">
          <input name="consent" type="checkbox" required checked={accepted} disabled={state.sending || state.sent}
            aria-invalid={fieldError === 'consent' || undefined} aria-describedby={fieldError === 'consent' ? id + '-consent-error' : undefined}
            onChange={e => setAccepted(e.target.checked)} />
          <span>{t('booth.consent.required')}</span>
        </label>
        {fieldError === 'consent' && <p id={id + '-consent-error'} className="booth-error">{errorText('consent')}</p>}
        <label className="booth-check">
          <input name="marketing" type="checkbox" checked={marketing} disabled={state.sending || state.sent} onChange={e => setMarketing(e.target.checked)} />
          <span>{t('booth.consent.marketing')}</span>
        </label>
        {state.sent && <p className="booth-muted">{t('booth.consent.recorded')}</p>}
        {/* Field and consent errors already show beside their control; this line is for everything else. */}
        {error && !(error.kind === 'field' && (fieldError === 'consent' || (fields as readonly string[]).includes(fieldError ?? ''))) &&
          <p className="booth-error" role="alert" tabIndex={-1}>
          {error.kind === 'field' ? (fieldError?.startsWith('session') ? t('booth.error.session') : errorText(fieldError ?? 'contact')) :
            t(error.kind === 'locked' ? 'booth.locked' : error.kind === 'closed' ? 'booth.error.closed' : 'booth.error.retry')}
        </p>}
        <div className="booth-actions booth-actions--end">
          <button type="button" className="btn btn--ghost" onClick={lead.close}>{t('booth.later')}</button>
          <button type="submit" className="btn btn--primary" disabled={state.sending || state.stopped}>
            {t(state.sending ? 'booth.sending' : state.sent ? 'booth.update' : 'booth.submit')}
          </button>
        </div>
      </form>
    </BoothDialog>}
  </>;
}
