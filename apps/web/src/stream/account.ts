// GET /api/me: who is signed in and how much of today's quota is used. Only the hosted Worker (apps/worker) has this
// route; the local turn server (apps/server) does not, so every failure here resolves to null and the header shows no
// account control at all.

import { BOOTH_LOCKED_CODE, BOOTH_UNLOCK_PATH, isBoothMe } from '@ali/core/booth.ts';
import type { BoothMe } from '@ali/core/booth.ts';

/** The shape of GET /api/me (apps/worker/src/index.ts). */
export interface Account {
  email: string;
  name: string;
  role: 'admin' | 'verified' | 'member';
  /** UTC-day turn count so far. */
  turnsToday: number;
  /** The daily limit, or null for admins and verified users. */
  turnsPerDay: number | null;
  links: { account: string; admin: string | null; signOut: string; keys?: string };
  /** Optional capabilities: old servers and malformed values fail closed per feature. */
  features?: { businessCase?: boolean; bdBrief?: boolean };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Same-origin paths only: a link in this response never leaves the site. */
const isPath = (v: unknown): v is string => typeof v === 'string' && /^\/(?![/\\])[\w\-./?=&%]*$/.test(v);

/** Validates a /api/me body. Anything else (a 404 page, another server's JSON) is null. */
export function parseAccount(v: unknown): Account | null {
  if (isBoothMe(v) || !isObj(v) || typeof v.email !== 'string' || !v.email || typeof v.turnsToday !== 'number' || !Number.isFinite(v.turnsToday)) return null;
  const l = v.links;
  if (!isObj(l) || !isPath(l.account) || !isPath(l.signOut) || !(l.admin === null || isPath(l.admin))) return null;
  const limit = v.turnsPerDay;
  if (!(limit === null || (typeof limit === 'number' && Number.isFinite(limit) && limit >= 0))) return null;
  const features = {
    ...(isObj(v.features) && v.features.businessCase === true ? { businessCase: true } : {}),
    ...(isObj(v.features) && v.features.bdBrief === true ? { bdBrief: true } : {}),
  };
  return {
    email: v.email,
    name: typeof v.name === 'string' ? v.name.trim() : '',
    role: v.role === 'admin' || v.role === 'verified' ? v.role : 'member',
    turnsToday: Math.max(0, Math.floor(v.turnsToday)),
    turnsPerDay: limit,
    ...(Object.keys(features).length ? { features } : {}),
    links: { account: l.account, admin: l.admin, signOut: l.signOut, ...(isPath(l.keys) ? { keys: l.keys } : {}) },
  };
}

export async function fetchAccount(o: { url?: string; fetchImpl?: typeof fetch; signal?: AbortSignal; timeoutMs?: number; onBooth?(body: BoothMe): void; onUnauthorized?(code: string): void } = {}): Promise<Account | null> {
  const f = o.fetchImpl ?? fetch;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), o.timeoutMs ?? 4000);
  const onAbort = (): void => ac.abort();
  o.signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const res = await f(o.url ?? '/api/me', { signal: ac.signal, cache: 'no-store', headers: { Accept: 'application/json' } });
    if (res.status === 401) {
      const body = await res.json().catch(() => ({}));
      o.onUnauthorized?.(body.error === BOOTH_LOCKED_CODE ? BOOTH_LOCKED_CODE : 'http-401');
      return null;
    }
    if (!res.ok || !/json/i.test(res.headers.get('content-type') ?? '')) return null;
    const body: unknown = await res.json();
    if (isBoothMe(body)) { o.onBooth?.(body); return null; }
    return parseAccount(body);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    o.signal?.removeEventListener('abort', onAbort);
  }
}

/** What the account menu says about the quota. */
export type Quota = { kind: 'unlimited'; used: number } | { kind: 'limited'; used: number; limit: number; left: number };

export function quotaOf(a: Pick<Account, 'turnsToday' | 'turnsPerDay'>): Quota {
  if (a.turnsPerDay === null) return { kind: 'unlimited', used: a.turnsToday };
  return { kind: 'limited', used: a.turnsToday, limit: a.turnsPerDay, left: Math.max(0, a.turnsPerDay - a.turnsToday) };
}

/** The next UTC midnight, when the daily count starts again (the Worker counts UTC days). */
export function nextResetMs(now: number): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}

/** The name the header shows: the person's name, else the part of the address before the @. */
export function shortName(a: Pick<Account, 'name' | 'email'>): string {
  return a.name || a.email.split('@')[0] || a.email;
}

/** Where the SPA sends a person whose session ended: sign in, and come back to this page. */
export function loginUrl(path: string): string {
  const next = /^\/(?![/\\])/.test(path) ? path : '/';
  return next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`;
}

/** Fatal codes from the Worker that mean the person must sign in again, or is not approved. */
export type AuthTarget = 'login' | 'pending' | 'booth';
export function authHandoff(code: string, booth = false): AuthTarget | null {
  if (code === BOOTH_LOCKED_CODE) return 'booth';
  if (code === 'signed-out' || code === 'http-401') return booth ? 'booth' : 'login';
  if (code === 'not-approved') return 'pending';
  return null;
}

export function authLeaveUrl(to: AuthTarget, path: string, booth = false): string {
  if (to === 'booth' || (booth && to === 'login')) return BOOTH_UNLOCK_PATH;
  return to === 'login' ? loginUrl(path) : '/pending';
}
