import { BOOTH_CONSENT_VERSION, LEAD_LIMITS, LEAD_UPDATE_WINDOW_MS, checkLeadContact, checkLeadSession } from '../../../packages/core/src/booth.ts';
import type { LeadContact, LeadCreateResponse, LeadSessionResponse, LeadSessionSummary, LeadUpdateResponse } from '../../../packages/core/src/booth.ts';
import type { Env } from './env.ts';
import { boothLeadsPerDeviceDay } from './env.ts';
import { randomHex, randomToken, sha256Hex, timingSafeEqual } from './crypto.ts';
import { json, readBodyLimited } from './http.ts';
import { sharedTurnState } from './turn.ts';

export interface LeadRow {
  id: string; device_id: string; token_hash: string; session_id: string;
  email: string; name: string | null; company: string | null; phone: string | null; job_title: string | null; note: string | null;
  lang: string; consent_version: string; consent_at: number; marketing: number;
  use_case: string; products: string; revisions: number; session_json: string; created_at: number; updated_at: number;
}

const invalid = (field: string): Response => json(400, { error: 'lead-invalid', field });
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const log = (id: string | null, device: string, outcome: string): void => { console.log(JSON.stringify({ evt: 'booth-lead', id, device, outcome })); };

async function bodyOf(request: Request): Promise<Record<string, unknown> | Response> {
  if (!/^application\/json\s*(;.*)?$/i.test(request.headers.get('content-type') ?? '')) return invalid('body');
  const raw = await readBodyLimited(request, LEAD_LIMITS.bodyBytes);
  if (!raw) return invalid('body');
  try {
    const body: unknown = JSON.parse(new TextDecoder().decode(raw));
    return isObj(body) ? body : invalid('body');
  } catch { return invalid('body'); }
}

function sessionOf(value: unknown): { summary: LeadSessionSummary; serialized: string; products: string } | Response {
  const result = checkLeadSession(value);
  if (!result.ok) return invalid(result.field);
  const serialized = JSON.stringify(value);
  if (new TextEncoder().encode(serialized).byteLength > LEAD_LIMITS.sessionBytes) return invalid('session');
  const catalog = sharedTurnState().catalog;
  return { summary: result.value, serialized, products: JSON.stringify(result.value.productIds.map(id => catalog.byId.get(id)?.name ?? id)) };
}

export function leadContact(row: LeadRow): LeadContact {
  return { email: row.email, ...(row.name ? { name: row.name } : {}), ...(row.company ? { company: row.company } : {}),
    ...(row.phone ? { phone: row.phone } : {}), ...(row.job_title ? { jobTitle: row.job_title } : {}), ...(row.note ? { note: row.note } : {}) };
}

export async function createLead(request: Request, env: Env, deviceId: string, now = Date.now()): Promise<Response> {
  const body = await bodyOf(request);
  if (body instanceof Response) return body;
  const contact = checkLeadContact(body.contact);
  if (!contact.ok) return invalid(contact.field);
  const consent = body.consent;
  if (!isObj(consent) || consent.accepted !== true || consent.version !== BOOTH_CONSENT_VERSION ||
      (consent.marketing !== undefined && typeof consent.marketing !== 'boolean')) return invalid('consent');
  if (body.lang !== 'en' && body.lang !== 'ko' && body.lang !== 'zh' && body.lang !== 'ja') return invalid('lang');
  const session = sessionOf(body.session);
  if (session instanceof Response) return session;
  const c = contact.value, id = `l_${randomHex(8)}`, token = randomToken(32);
  const dayStart = Math.floor(now / 86_400_000) * 86_400_000;
  // The count and insert share one statement: simultaneous submissions cannot pass the same last slot.
  const r = await env.DB.prepare(`INSERT INTO booth_leads
    (id, device_id, token_hash, session_id, email, name, company, phone, job_title, note, lang, consent_version, consent_at,
     marketing, use_case, products, revisions, session_json, created_at, updated_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE (SELECT COUNT(*) FROM booth_leads WHERE device_id = ? AND created_at >= ? AND created_at < ?) < ?`)
    .bind(id, deviceId, await sha256Hex(token), session.summary.sessionId, c.email, c.name ?? null, c.company ?? null,
      c.phone ?? null, c.jobTitle ?? null, c.note ?? null, body.lang, BOOTH_CONSENT_VERSION, now, consent.marketing === true ? 1 : 0,
      session.summary.useCase, session.products, session.summary.revisions, session.serialized, now, now,
      deviceId, dayStart, dayStart + 86_400_000, boothLeadsPerDeviceDay(env)).run();
  if (!r.meta.changes) { log(null, deviceId, 'limit'); return json(429, { error: 'lead-limit' }); }
  log(id, deviceId, 'created');
  return json(201, { id, token, createdAt: now } satisfies LeadCreateResponse);
}

export async function updateLead(request: Request, env: Env, deviceId: string, id: string, now = Date.now()): Promise<Response> {
  const body = await bodyOf(request);
  if (body instanceof Response) return body;
  const row = await env.DB.prepare('SELECT * FROM booth_leads WHERE id = ?').bind(id).first<LeadRow>();
  if (!row || row.device_id !== deviceId || typeof body.token !== 'string' || body.token.length > 256 ||
      !timingSafeEqual(row.token_hash, await sha256Hex(body.token))) {
    log(id, deviceId, 'token'); return json(403, { error: 'lead-token' });
  }
  const session = sessionOf(body.session);
  if (session instanceof Response) return session;
  if (session.summary.sessionId !== row.session_id) { log(id, deviceId, 'session'); return json(409, { error: 'lead-session' }); }
  if (now > row.created_at + LEAD_UPDATE_WINDOW_MS) { log(id, deviceId, 'closed'); return json(410, { error: 'lead-closed' }); }
  let c = leadContact(row);
  if (body.contact !== undefined) {
    const contact = checkLeadContact(body.contact);
    if (!contact.ok) return invalid(contact.field);
    // Optional contact keys are corrections; omitted keys keep their stored value.
    c = { ...c, ...contact.value };
    for (const key of ['name', 'company', 'phone', 'jobTitle', 'note'] as const) {
      if (Object.hasOwn(body.contact as object, key) && !contact.value[key]) delete c[key];
    }
  }
  const r = await env.DB.prepare(`UPDATE booth_leads SET session_json = ?, use_case = ?, products = ?, revisions = ?, updated_at = ?,
    email = ?, name = ?, company = ?, phone = ?, job_title = ?, note = ? WHERE id = ? AND device_id = ? AND token_hash = ? AND session_id = ? AND created_at >= ?`)
    .bind(session.serialized, session.summary.useCase, session.products, session.summary.revisions, now,
      c.email, c.name ?? null, c.company ?? null, c.phone ?? null, c.jobTitle ?? null, c.note ?? null,
      id, deviceId, row.token_hash, row.session_id, now - LEAD_UPDATE_WINDOW_MS).run();
  if (!r.meta.changes) return json(403, { error: 'lead-token' }); // deleted during the update; never recreate it
  log(id, deviceId, 'updated');
  return json(200, { ok: true, updatedAt: now } satisfies LeadUpdateResponse);
}

export async function leadSession(env: Env, id: string): Promise<Response> {
  const row = await env.DB.prepare('SELECT * FROM booth_leads WHERE id = ?').bind(id).first<LeadRow>();
  return row ? json(200, { id, createdAt: row.created_at, updatedAt: row.updated_at, contact: leadContact(row), session: JSON.parse(row.session_json) } satisfies LeadSessionResponse)
    : json(404, { error: 'not-found' });
}
