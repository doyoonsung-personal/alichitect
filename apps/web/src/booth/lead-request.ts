import { BOOTH_CONSENT_VERSION, checkLeadContact, isLeadEmail, LEAD_LIMITS } from '@ali/core/booth.ts';
import type { LeadContact, LeadCreateRequest, LeadUpdateRequest } from '@ali/core/booth.ts';
import type { Lang } from '../i18n/t.ts';
import type { SessionRecord } from '../store/types.ts';

export function contactError(contact: LeadContact, accepted: boolean): string | null {
  if (!isLeadEmail(contact.email.trim())) return 'email';
  const checked = checkLeadContact(contact);
  if (!checked.ok) return checked.field;
  return accepted ? null : 'consent';
}

/** `session` is the controller's saved record, not a second projection of memory or the diagram. */
export function createLeadRequest(session: SessionRecord, contact: LeadContact, lang: Lang, marketing: boolean): LeadCreateRequest {
  return { session, contact, lang, consent: { accepted: true, version: BOOTH_CONSENT_VERSION, marketing } };
}

export function updateLeadRequest(session: SessionRecord, token: string, contact?: LeadContact): LeadUpdateRequest {
  return { token, session, ...(contact ? { contact } : {}) };
}

export function requestSizeError(body: LeadCreateRequest | LeadUpdateRequest): string | null {
  const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
  return bytes(body.session) > LEAD_LIMITS.sessionBytes || bytes(body) > LEAD_LIMITS.bodyBytes ? 'session' : null;
}
