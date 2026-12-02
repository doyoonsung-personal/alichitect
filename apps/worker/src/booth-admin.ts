import { checkLeadSession, csvCell } from '../../../packages/core/src/booth.ts';
import type { Env } from './env.ts';
import { boothMode } from './env.ts';
import type { UserRow } from './db.ts';
import { audit, utcDay } from './db.ts';
import { escapeHtml as e, html, json, redirect } from './http.ts';
import { leadSession } from './booth-leads.ts';
import type { LeadRow } from './booth-leads.ts';
import { footer, langSwitch, lockup, shell } from './pages/layout.ts';
import type { PageCtx } from './pages/layout.ts';
import { boothCopy } from './pages/booth.ts';

const kst = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Seoul' });
const kstTime = (ms: number): string => `${kst.format(new Date(ms))} KST`;
// No snapshots or tokens on the listing: 500 full sessions could exceed a Worker's memory budget.
const LIST_COLS = 'id, created_at, email, name, company, phone, job_title, note, marketing, use_case, products, revisions';
type ListRow = Pick<LeadRow, 'id' | 'created_at' | 'email' | 'name' | 'company' | 'phone' | 'job_title' | 'note' | 'marketing' | 'use_case' | 'products' | 'revisions'>;

async function leadsPage(env: Env, pc: PageCtx): Promise<Response> {
  const rows = (await env.DB.prepare(`SELECT ${LIST_COLS} FROM booth_leads ORDER BY created_at DESC, id DESC LIMIT 500`).all<ListRow>()).results;
  const title = boothCopy(pc.lang, 'leads');
  const cells = (row: ListRow): string => [kstTime(row.created_at), row.email, row.name, row.company, row.phone, row.job_title,
    row.note, row.marketing ? 'Yes' : 'No'].map(v => `<td>${e(v)}</td>`).join('');
  const body = rows.map(row => `<tr>${cells(row)}<td><details><summary>${e([...row.use_case].slice(0, 100).join(''))}${[...row.use_case].length > 100 ? '…' : ''}</summary><p>${e(row.use_case)}</p></details></td>
<td>${e((JSON.parse(row.products) as string[]).join(', '))}</td><td>${e(row.revisions)}</td>
<td><a href="/?lead=${e(row.id)}">Open diagram</a><details><summary>Delete</summary><p>Permanently delete this lead?</p>
<form method="post" action="/admin/leads/${e(row.id)}/delete"><button class="btn btn--sm btn--danger" type="submit">Delete permanently</button></form></details></td></tr>`).join('');
  return html(200, shell(pc, { title, bodyClass: 'page page--admin', body: `<div class="util">${langSwitch(pc)}</div>
<main class="admin" id="main">${lockup(pc, 'header', { href: '/' })}<h1 class="title">${e(title)}</h1>
<nav class="jump"><a href="/admin">Admin</a><a href="/admin/leads.csv">Export CSV</a></nav>
<p class="hint">Newest first. Showing up to 500 leads; CSV includes all leads. Times are Korea Standard Time (KST).</p>
<div class="table-wrap"><table class="table"><thead><tr>${['Time (KST)', 'Email', 'Name', 'Company', 'Phone', 'Job title', 'Note', 'Marketing consent', 'Use case', 'Products', 'Revisions', 'Actions'].map(v => `<th scope="col">${e(v)}</th>`).join('')}</tr></thead>
<tbody>${body}</tbody></table></div>${rows.length ? '' : '<p class="empty">No leads yet.</p>'}</main>${footer(pc)}` }));
}

function leadsCsv(env: Env, now: number): Response {
  const enc = new TextEncoder();
  const columns = ['Created (ISO)', 'Created (KST)', 'Email', 'Name', 'Company', 'Phone', 'Job title', 'Note', 'Marketing', 'Language', 'Use case', 'All asks', 'Products', 'Revisions', 'Lead id'];
  let cursor: { at: number; id: string } | null = null, header = true, done = false;
  // Keyset pages keep exports bounded in memory, including when there are more than 500 leads.
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (header) { controller.enqueue(enc.encode('\uFEFF' + columns.map(csvCell).join(',') + '\r\n')); header = false; return; }
      if (done) { controller.close(); return; }
      const page = cursor
        ? env.DB.prepare('SELECT * FROM booth_leads WHERE created_at < ? OR (created_at = ? AND id < ?) ORDER BY created_at DESC, id DESC LIMIT 20').bind(cursor.at, cursor.at, cursor.id)
        : env.DB.prepare('SELECT * FROM booth_leads ORDER BY created_at DESC, id DESC LIMIT 20');
      const rows = (await page.all<LeadRow>()).results;
      for (const r of rows) {
        const summary = checkLeadSession(JSON.parse(r.session_json));
        const values = [new Date(r.created_at).toISOString(), kstTime(r.created_at), r.email, r.name, r.company, r.phone, r.job_title, r.note,
          r.marketing ? 'Yes' : 'No', r.lang, r.use_case, summary.ok ? summary.value.asks.join(' | ') : '',
          (JSON.parse(r.products) as string[]).join(', '), r.revisions, r.id];
        controller.enqueue(enc.encode(values.map(csvCell).join(',') + '\r\n'));
      }
      const last = rows.at(-1);
      if (last) cursor = { at: last.created_at, id: last.id };
      done = rows.length < 20;
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store',
    'Content-Disposition': `attachment; filename=booth-leads-${utcDay(now)}.csv` } });
}

/** Called behind the existing account/approval/admin gate; returns null for unrelated admin paths. */
export async function boothAdmin(request: Request, env: Env, me: UserRow, pc: PageCtx, now: number): Promise<Response | null> {
  if (!boothMode(env)) return null;
  const path = new URL(request.url).pathname;
  const session = /^\/admin\/api\/booth-leads\/(l_[a-f0-9]{16})\/session$/.exec(path);
  const deletion = /^\/admin\/leads\/(l_[a-f0-9]{16})\/delete$/.exec(path);
  if (path !== '/admin/leads' && path !== '/admin/leads.csv' && !session && !deletion) return null;
  if (me.status !== 'approved' || me.role !== 'admin') return json(403, { error: 'admins-only', message: 'Admins only' });
  if (deletion) {
    if (request.method !== 'POST') return json(405, { error: 'method-not-allowed' }, { Allow: 'POST' });
    const r = await env.DB.prepare(`DELETE FROM booth_leads WHERE id = ? AND EXISTS (SELECT 1 FROM users WHERE id = ? AND role = 'admin' AND status = 'approved')`)
      .bind(deletion[1], me.id).run();
    if (r.meta.changes) await audit(env.DB, me.id, 'booth-lead-delete', deletion[1], null, now);
    return redirect('/admin/leads', 303);
  }
  if (request.method !== 'GET') return json(405, { error: 'method-not-allowed' }, { Allow: 'GET' });
  if (session) return leadSession(env, session[1]);
  return path === '/admin/leads.csv' ? leadsCsv(env, now) : leadsPage(env, pc);
}
