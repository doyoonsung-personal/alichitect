// Daily kiosk credentials are independent of account sessions and never create a mail flow.
import type { Env } from './env.ts';
import { boothMode, boothPassword, boothUtcOffsetMin, sessionSecret } from './env.ts';
import { randomHex, randomToken, sha256Hex, signJson, timingSafeEqual, verifyJson } from './crypto.ts';
import { cookie, html, parseCookies, readForm, redirect } from './http.ts';
import * as db from './db.ts';
import type { UserRow } from './db.ts';
import { LOCK, RATE, clear, fail, hit, ipOf, lockedFor, throttleKey } from './throttle.ts';
import { boothPage } from './pages/booth.ts';
import type { PageCtx } from './pages/layout.ts';

export const BOOTH_COOKIE = '__Host-ab_booth';
const PURPOSE = 'booth-device-v1';
interface Payload { d: string; exp: number; pw: string }
export interface BoothDevice { user: UserRow; expiresAt: number }

export function nextBoothMidnight(env: Env, now: number): number {
  const offset = boothUtcOffsetMin(env) * 60_000;
  return (Math.floor((now + offset) / 86_400_000) + 1) * 86_400_000 - offset;
}

export async function boothCookie(env: Env, deviceId: string, now: number): Promise<string> {
  const secret = sessionSecret(env), password = boothPassword(env);
  if (!boothMode(env) || !secret || !password) throw new Error('Booth not configured');
  const exp = nextBoothMidnight(env, now);
  const payload: Payload = { d: deviceId, exp, pw: (await sha256Hex(password)).slice(0, 16) };
  return cookie(BOOTH_COOKIE, await signJson(secret, PURPOSE, payload), { maxAge: (exp - now) / 1000 });
}

export async function currentBoothDevice(request: Request, env: Env, now = Date.now()): Promise<BoothDevice | null> {
  if (!boothMode(env)) return null;
  const secret = sessionSecret(env), password = boothPassword(env);
  if (!secret || !password) return null;
  const raw = parseCookies(request.headers.get('Cookie')).get(BOOTH_COOKIE);
  const p = await verifyJson<Payload>(secret, PURPOSE, raw);
  if (!p || typeof p.d !== 'string' || !/^u_[a-f0-9]{16}$/.test(p.d) || !Number.isFinite(p.exp) || p.exp <= now ||
      typeof p.pw !== 'string' || !timingSafeEqual(p.pw, (await sha256Hex(password)).slice(0, 16))) return null;
  const user = await db.userById(env.DB, p.d);
  return user?.status === 'approved' && user.role === 'user' && user.email.endsWith('@booth.invalid') ? { user, expiresAt: p.exp } : null;
}

export async function unlockBooth(request: Request, env: Env, page: PageCtx, now = Date.now()): Promise<Response> {
  const secret = sessionSecret(env), password = boothPassword(env);
  if (!secret || !password) return html(503, boothPage(page, 'unconfigured'));
  if (request.method !== 'POST') return (await currentBoothDevice(request, env, now)) ? redirect('/') : html(200, boothPage(page));
  const ipKey = await throttleKey(secret, 'boothIp', ipOf(request));
  const wait = (ms: number): Response => html(429, boothPage(page, 'wait'), [['Retry-After', String(Math.max(1, Math.ceil(ms / 1000)))]]);
  const locked = await lockedFor(env.DB, [ipKey], now);
  if (locked) return wait(locked);
  const rate = await hit(env.DB, [{ name: 'boothGlobal', key: await throttleKey(secret, 'boothGlobal', '*'), rule: RATE.boothGlobal }], now);
  if (!rate.ok) return wait(rate.retryAfterMs);
  const form = await readForm(request, 8192);
  const supplied = form?.get('password') ?? '';
  if (!timingSafeEqual(await sha256Hex(supplied), await sha256Hex(password))) {
    const ms = await fail(env.DB, [{ key: ipKey, rule: LOCK.boothIp }], now);
    return ms ? wait(ms) : html(400, boothPage(page, 'wrong'));
  }
  const hex = randomHex(8), id = `u_${hex}`;
  // Random, non-password material and version 0 cannot be verified by password.ts.
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO users (id, email, name, pw_hash, pw_salt, pw_version, pw_changed_at, status, role, lang, created_at, last_seen_at)
      VALUES (?, ?, 'Booth device', ?, ?, 0, ?, 'approved', 'user', ?, ?, ?)`)
      .bind(id, `device-${hex}@booth.invalid`, randomToken(32), randomToken(16), now, page.lang, now, now),
    env.DB.prepare('INSERT INTO audit (at, who, what, target, detail) VALUES (?, ?, ?, ?, ?)')
      .bind(now, id, 'booth-unlock', id, null),
  ]);
  await clear(env.DB, [ipKey]);
  return redirect('/', 303, [['Set-Cookie', await boothCookie(env, id, now)]]);
}

/** The cap uses the same completed-turn accounting as the existing per-device limit, on the UTC day. */
export async function boothTurnsToday(env: Env, now: number): Promise<number> {
  const row = await env.DB.prepare(`SELECT COALESCE(SUM(usage.turns), 0) AS n FROM usage JOIN users ON users.id = usage.user_id
    WHERE usage.day = ? AND users.email LIKE '%@booth.invalid'`).bind(db.utcDay(now)).first<{ n: number }>();
  return row?.n ?? 0;
}
