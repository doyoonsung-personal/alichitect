import type { D1Database } from './env.ts';
import type { UserRow } from './db.ts';
import { randomHex } from './crypto.ts';
import { escapeHtml as e, html, json, readForm, redirect } from './http.ts';
import { t } from './pages/i18n.ts';
import type { StringKey } from './pages/i18n.ts';
import { notice, shell } from './pages/layout.ts';
import type { PageCtx } from './pages/layout.ts';
import { appbar } from './pages/views.ts';

const MESSAGE_MAX = 3000;
const PER_HOUR = 10;
const PAGE_SIZE = 20;
type Kind = 'idea' | 'bug';
interface Report {
  id: string;
  kind: Kind;
  name: string;
  email: string;
  message: string;
  created_at: number;
  reviewed_at: number | null;
}
export interface Inbox {
  reports: Report[];
  unread: number;
  page: number;
  hasOlder: boolean;
}

export async function feedbackForm(request: Request, db: D1Database, me: UserRow, c: PageCtx, now: number): Promise<Response> {
  const post = request.method === 'POST';
  if (!post && request.method !== 'GET' && request.method !== 'HEAD') {
    return json(405, { error: 'method-not-allowed' }, { Allow: 'GET, HEAD, POST' });
  }
  // Allow percent-encoded UTF-8, including three-byte scripts and CRLF from textareas.
  const form = post ? await readForm(request, 32 * 1024) : null;
  if (form?.has('account') && form.get('account') !== me.id) return redirect('/feedback?failed=1', 303);
  const message = (form?.get('message') ?? '').replace(/\r\n?/g, '\n').trim();
  const kind = form?.get('kind');
  const id = form?.get('id') ?? '';
  const validId = /^[0-9a-f]{32}$/.test(id);
  const L = (k: StringKey, n?: number) => e(t(c.lang, k, n === undefined ? undefined : { n }));
  const page = (status: number, error?: StringKey) => {
    const flash = error ? notice('error', t(c.lang, error, { n: MESSAGE_MAX }))
      : new URL(request.url).searchParams.get('sent') === '1' ? notice('ok', t(c.lang, 'feedback.sent')) : '';
    return html(status, shell(c, {
      title: t(c.lang, 'feedback.title'), bodyClass: 'page page--admin',
      body: `${appbar(c, me, 'feedback.title')}
<main class="account" id="main">
  <h1 class="title">${L('feedback.title')}</h1>
  <div class="status">${flash}</div>
  <form class="form feedback-form" method="post" action="/feedback">
    <input type="hidden" name="account" value="${e(me.id)}">
    <input type="hidden" name="id" value="${validId && status !== 409 ? id : randomHex(16)}">
    <fieldset>
      <legend class="label">${L('feedback.kind')}</legend>
      <div class="feedback-types">
        <label><input type="radio" name="kind" value="idea" required${kind !== 'bug' ? ' checked' : ''}> ${L('feedback.idea')}</label>
        <label><input type="radio" name="kind" value="bug"${kind === 'bug' ? ' checked' : ''}> ${L('feedback.bug')}</label>
      </div>
    </fieldset>
    <div class="field">
      <label class="label" for="feedback-message">${L('feedback.message')}</label>
      <p class="intro" id="feedback-hint">${L('feedback.hint')}</p>
      <textarea class="textarea" id="feedback-message" name="message" rows="7" maxlength="${MESSAGE_MAX}" required
        data-counter="feedback-left" aria-describedby="feedback-hint feedback-left feedback-privacy">${e(message)}</textarea>
      <p class="hint" id="feedback-left" data-template="${L('pending.charsLeft')}">${L('pending.charsLeft', MESSAGE_MAX - message.length)}</p>
    </div>
    <p class="intro" id="feedback-privacy">${L('feedback.privacy')}</p>
    <div><button type="submit" class="btn btn--primary">${L('feedback.send')}</button></div>
  </form>
</main>`,
    }));
  };
  if (!post) return page(200, new URL(request.url).searchParams.has('failed') ? 'feedback.failed' : undefined);
  if (!validId || form?.get('account') !== me.id || (kind !== 'idea' && kind !== 'bug') ||
      !message || message.length > MESSAGE_MAX || message.includes('\0')) return page(form ? 400 : 413, 'feedback.invalid');
  try {
    // Keep the limit atomic across tabs and treat a retry of the same form as one submission.
    const result = await db.prepare(`INSERT INTO feedback (id, user_id, kind, message, created_at)
      SELECT ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM feedback WHERE user_id = ? AND created_at > ?) < ?
      ON CONFLICT(id) DO NOTHING`).bind(id, me.id, kind, message, now, me.id, now - 3600000, PER_HOUR).run();
    if (!result.meta.changes) {
      const prior = await db.prepare('SELECT kind, message FROM feedback WHERE id = ? AND user_id = ?')
        .bind(id, me.id).first<Pick<Report, 'kind' | 'message'>>();
      if (!prior) return page(429, 'feedback.limit');
      if (prior.kind !== kind || prior.message !== message) {
        // The browser restored a submitted form. Give the new message a fresh submission ID.
        return page(409, 'feedback.failed');
      }
    }
    return redirect('/feedback?sent=1', 303);
  } catch {
    return page(503, 'feedback.failed');
  }
}

function pageNumber(url: URL): number {
  const value = url.searchParams.get('feedbackPage') ?? '';
  return /^\d{1,6}$/.test(value) ? Number(value) : 0;
}

export async function feedbackInbox(db: D1Database, url: URL): Promise<Inbox> {
  const page = pageNumber(url);
  const [count, list] = await Promise.all([
    db.prepare('SELECT COUNT(*) AS n FROM feedback WHERE reviewed_at IS NULL').first<{ n: number }>(),
    db.prepare(`SELECT f.id, f.kind, f.message, f.created_at, f.reviewed_at, u.name, u.email
      FROM feedback f JOIN users u ON u.id = f.user_id
      ORDER BY f.created_at DESC, f.id DESC LIMIT ? OFFSET ?`).bind(PAGE_SIZE + 1, page * PAGE_SIZE).all<Report>(),
  ]);
  return { reports: list.results.slice(0, PAGE_SIZE), unread: count?.n ?? 0, page, hasOlder: list.results.length > PAGE_SIZE };
}

export async function reviewFeedback(db: D1Database, url: URL, id: string, reviewed: boolean, now: number): Promise<Response> {
  const result = await db.prepare('UPDATE feedback SET reviewed_at = ? WHERE id = ?').bind(reviewed ? now : null, id).run();
  if (!result.meta.changes) return json(404, { error: 'not-found' });
  const page = pageNumber(url);
  return redirect('/admin' + (page ? '?feedbackPage=' + page : '') + '#feedback', 303);
}
