// The conference booth edition's contract: shared by the booth Worker (apps/worker/src/booth*.ts) and the SPA's booth
// mode (apps/web/src/booth/). See docs/BOOTH.md. Pure functions only, no runtime dependencies, so both sides (and
// node:test) import it as is. The Worker never trusts the client: it re-validates every field with these checks.

/** The SPA reads <meta name=BOOTH_META_NAME content=BOOTH_META_VALUE> at start; the Worker injects it for booth devices. */
export const BOOTH_META_NAME = 'alichitect-mode';
export const BOOTH_META_VALUE = 'booth';

/** The unlock page. Pages without a booth cookie redirect here on a booth deployment. */
export const BOOTH_UNLOCK_PATH = '/booth';
/** POST: create a lead. POST `${BOOTH_LEADS_PATH}/<id>`: update it (same visit, with its token). */
export const BOOTH_LEADS_PATH = '/api/booth/leads';
/** The fatal / error code for a booth device whose unlock is missing or expired (401). The SPA leaves for BOOTH_UNLOCK_PATH. */
export const BOOTH_LOCKED_CODE = 'booth-locked';

/**
 * The version of the consent notice the visitor accepted. Bump it whenever the notice text changes (apps/web i18n keys
 * booth.consent.*); the Worker refuses any other version, so a stale kiosk tab cannot record consent to old wording.
 */
export const BOOTH_CONSENT_VERSION = '2026-12-02';

/** After this long from creation, a lead's snapshot can no longer be updated from the booth (the visit is over). */
export const LEAD_UPDATE_WINDOW_MS = 60 * 60_000;

export const LEAD_LIMITS = {
  email: 254,
  name: 100,
  company: 150,
  phone: 40,
  jobTitle: 100,
  note: 1000,
  /** The serialized session record. */
  sessionBytes: 900_000,
  /** The whole request body. */
  bodyBytes: 1_000_000,
  /** Revisions kept in a lead's session record. */
  revisions: 200,
  /** Characters of one ask. */
  askChars: 20_000,
} as const;

export type BoothLang = 'en' | 'ko' | 'zh' | 'ja';

export interface LeadContact {
  /** Required. Lowercased and trimmed by checkLeadContact. */
  email: string;
  name?: string;
  company?: string;
  phone?: string;
  jobTitle?: string;
  /** Free text: what they would like to discuss, a good time to call. */
  note?: string;
}

/** POST BOOTH_LEADS_PATH. `session` is the SessionRecord the SPA saves (apps/web/src/store/types.ts), as JSON. */
export interface LeadCreateRequest {
  contact: LeadContact;
  /**
   * `accepted`: the required consent to collect and use the details to contact them about the estimate or
   * consultation they asked for. `marketing`: the separate, optional consent to news about other products, services
   * and events (PIPA keeps promotional use apart from the requested service). Omitted means false.
   */
  consent: { accepted: true; version: string; marketing?: boolean };
  lang: BoothLang;
  session: unknown;
}
/** 201. `token` authorizes later updates of this lead from the same visit; the Worker stores only its hash. */
export interface LeadCreateResponse {
  id: string;
  token: string;
  createdAt: number;
}

/** POST `${BOOTH_LEADS_PATH}/<id>`. The session must keep the id of the session that created the lead. */
export interface LeadUpdateRequest {
  token: string;
  session: unknown;
  /** Optional corrected contact details (same rules as on create). */
  contact?: LeadContact;
}
/** 200. 403 `{ error: 'lead-token' }` for a wrong token or device; 409 `{ error: 'lead-session' }` for another session;
 * 410 `{ error: 'lead-closed' }` past LEAD_UPDATE_WINDOW_MS. The SPA stops updating on any of them. */
export interface LeadUpdateResponse {
  ok: true;
  updatedAt: number;
}

/** GET /admin/api/booth-leads/<id>/session (admins only): what the SPA opens for `/?lead=<id>`. */
export interface LeadSessionResponse {
  id: string;
  createdAt: number;
  updatedAt: number;
  contact: LeadContact;
  /** The stored SessionRecord JSON, untrusted: the SPA repairs it with reviveSession under a fresh id. */
  session: unknown;
}

/** GET /api/me for a booth device (instead of the account shape, which the SPA's parseAccount rejects). */
export interface BoothMe {
  booth: true;
  turnsToday: number;
  turnsPerDay: number | null;
  /** When this device's unlock expires (ms since epoch). */
  expiresAt: number;
}

export const isBoothMe = (v: unknown): v is BoothMe =>
  typeof v === 'object' && v !== null && (v as { booth?: unknown }).booth === true;

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
/** Control and format characters (bidi overrides included) are never stored. */
const clean = (s: string): string => s.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/[ \t]+/g, ' ').trim();
const cleanMultiline = (s: string): string =>
  s.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/[\p{Cf}]|[\u0000-\u0009\u000B-\u001F\u007F]/gu, ' ').replace(/\n{3,}/g, '\n\n').trim();

export function isLeadEmail(v: string): boolean {
  return v.length <= LEAD_LIMITS.email && EMAIL_RE.test(v);
}

export type LeadField = keyof LeadContact;
export type LeadCheck<T> = { ok: true; value: T } | { ok: false; code: 'lead-invalid'; field: string };

/** Validates and normalizes contact details: email required, the rest optional, all bounded. */
export function checkLeadContact(v: unknown): LeadCheck<LeadContact> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ok: false, code: 'lead-invalid', field: 'contact' };
  const o = v as Record<string, unknown>;
  if (typeof o.email !== 'string') return { ok: false, code: 'lead-invalid', field: 'email' };
  const email = clean(o.email).toLowerCase();
  if (!isLeadEmail(email)) return { ok: false, code: 'lead-invalid', field: 'email' };
  const out: LeadContact = { email };
  const optional: Array<[Exclude<LeadField, 'email'>, number, boolean]> = [
    ['name', LEAD_LIMITS.name, false],
    ['company', LEAD_LIMITS.company, false],
    ['phone', LEAD_LIMITS.phone, false],
    ['jobTitle', LEAD_LIMITS.jobTitle, false],
    ['note', LEAD_LIMITS.note, true],
  ];
  for (const [key, max, multiline] of optional) {
    const raw = o[key];
    if (raw === undefined || raw === null || raw === '') continue;
    if (typeof raw !== 'string') return { ok: false, code: 'lead-invalid', field: key };
    const s = multiline ? cleanMultiline(raw) : clean(raw);
    if ([...s].length > max) return { ok: false, code: 'lead-invalid', field: key };
    if (key === 'phone' && s && !/^[0-9+()\-. ]{3,40}$/.test(s)) return { ok: false, code: 'lead-invalid', field: key };
    if (s) out[key] = s;
  }
  return { ok: true, value: out };
}

/** What the Worker keeps from a session record besides the record itself: for lists, CSV and the update check. */
export interface LeadSessionSummary {
  sessionId: string;
  /** The first ask: the visitor's own description of the use case or problem. */
  useCase: string;
  /** Every ask, oldest first. */
  asks: string[];
  /** Catalog product ids on the cloud diagram and on workflow nodes, de-duplicated, in first-seen order. */
  productIds: string[];
  /** Revisions with status 'done'. */
  revisions: number;
  mode: 'cloud' | 'workflow';
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * A structural check of an untrusted session record (the full repair is the SPA's reviveSession when an admin opens
 * it). Accepts only the shape the SPA saves: id, title, memory.graph, revisions with string asks.
 */
export function checkLeadSession(v: unknown): LeadCheck<LeadSessionSummary> {
  const bad = (field: string): LeadCheck<LeadSessionSummary> => ({ ok: false, code: 'lead-invalid', field });
  if (!isObj(v)) return bad('session');
  if (typeof v.id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(v.id)) return bad('session.id');
  if (typeof v.title !== 'string' || v.title.length > 500) return bad('session.title');
  const m = v.memory;
  if (!isObj(m) || !isObj(m.graph) || !isObj(m.graph.nodes) || !Array.isArray(m.turns)) return bad('session.memory');
  if (!Array.isArray(v.revisions) || v.revisions.length === 0 || v.revisions.length > LEAD_LIMITS.revisions) return bad('session.revisions');
  const asks: string[] = [];
  let done = 0;
  for (const r of v.revisions) {
    if (!isObj(r) || typeof r.ask !== 'string' || typeof r.status !== 'string' || [...r.ask].length > LEAD_LIMITS.askChars) return bad('session.revisions');
    if (r.ask.trim()) asks.push(r.ask.trim());
    if (r.status === 'done') done++;
  }
  const productIds: string[] = [];
  const seen = new Set<string>();
  const add = (p: unknown): void => {
    if (typeof p === 'string' && p && p.length <= 100 && !seen.has(p)) {
      seen.add(p);
      productIds.push(p);
    }
  };
  for (const n of Object.values(m.graph.nodes)) if (isObj(n)) add(n.product);
  if (isObj(m.workflow) && isObj(m.workflow.nodes)) for (const n of Object.values(m.workflow.nodes)) if (isObj(n)) add(n.product);
  return {
    ok: true,
    value: { sessionId: v.id, useCase: asks[0] ?? '', asks, productIds, revisions: done, mode: v.mode === 'workflow' ? 'workflow' : 'cloud' },
  };
}

/** A CSV cell that Excel and Sheets will never read as a formula (=, +, -, @, tab, CR lead), quoted. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
