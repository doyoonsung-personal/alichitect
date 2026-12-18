import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ADMIN, call, makeD1Without, makeEnv, req, signIn } from './helpers.ts';
import type { TestEnv } from './helpers.ts';
import { LANGS, t } from '../src/pages/i18n.ts';
import { escapeHtml } from '../src/http.ts';

const formType = 'application/x-www-form-urlencoded';
const get = (env: TestEnv, cookie: string, path: string) => call(env, req(path, { cookie }));
const post = (env: TestEnv, cookie: string, data: Record<string, string>, path = '/feedback') =>
  call(env, req(path, { cookie, method: 'POST', type: formType, body: new URLSearchParams(data).toString() }));
const fields = (body: string) => {
  const id = body.match(/name="id" value="([a-f0-9]{32})"/)?.[1];
  const account = body.match(/name="account" value="([^"]+)"/)?.[1];
  assert.ok(id && account);
  return { id, account };
};

test('feedback is private, linked to the signed-in account and safely rendered to admins', async () => {
  const env = makeEnv();
  const member = await signIn(env, 'writer@example.org', { status: 'approved', name: 'A <B>' });
  const admin = await signIn(env, ADMIN, { status: 'approved', role: 'admin' });
  const report = 'Clicking Save\n<script>test()</script></textarea>';
  const first = await get(env, member.cookie, '/feedback');
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('Cache-Control'), 'no-store');
  const data = { ...fields(await first.text()), kind: 'bug', message: '  ' + report + '  ', email: 'wrong@example.org' };
  const saved = await post(env, member.cookie, data);
  assert.equal(saved.status, 303);
  assert.equal(saved.headers.get('Location'), '/feedback?sent=1');
  const confirmation = await (await get(env, member.cookie, '/feedback?sent=1')).text();
  assert.ok(confirmation.includes(escapeHtml(t('en', 'feedback.sent'))));
  assert.ok(!confirmation.includes('Clicking Save'));
  assert.equal((await post(env, member.cookie, data)).status, 303);
  const inbox = await (await get(env, admin.cookie, '/admin')).text();
  assert.ok(inbox.includes('A &lt;B&gt;'));
  assert.equal(inbox.split(escapeHtml(report)).length, 2);
  assert.ok(!inbox.includes('<script>test()') && !inbox.includes('wrong@example.org'));
  assert.match(inbox, /New · 1/);
  const action = '/admin/feedback/' + data.id + '/review';
  assert.ok(inbox.includes('action="' + action + '"'));
  assert.equal((await get(env, member.cookie, '/admin')).status, 302);
  assert.equal((await post(env, member.cookie, {}, action)).status, 403);
  assert.equal((await call(env, req(action, { cookie: admin.cookie, method: 'POST', origin: null }))).status, 403);
  assert.equal((await get(env, admin.cookie, action)).status, 404);
  const reviewed = await post(env, admin.cookie, {}, action);
  assert.equal(reviewed.headers.get('Location'), '/admin#feedback');
  const after = await (await get(env, admin.cookie, '/admin')).text();
  assert.match(after, /New · 0/);
  assert.ok(after.includes(escapeHtml(report)));
  assert.ok(after.includes('Reopen'));
  assert.equal((await post(env, admin.cookie, {}, action.replace(/review$/, 'reopen'))).status, 303);
  assert.match(await (await get(env, admin.cookie, '/admin')).text(), /New · 1/);
});

test('feedback requires approval, matching account, valid bounded text and same-origin POST', async () => {
  const env = makeEnv();
  const pending = await signIn(env, 'pending@example.org', { status: 'pending' });
  const { cookie } = await signIn(env, 'author@example.org', { status: 'approved' });
  const data = { ...fields(await (await get(env, cookie, '/feedback')).text()), kind: 'idea', message: '새 제안' };
  assert.equal((await get(env, '', '/feedback')).status, 302);
  assert.equal((await post(env, pending.cookie, data)).status, 403);
  assert.equal((await get(env, pending.cookie, '/feedback')).headers.get('Location'), '/pending');
  const crossSite = req('/feedback', { method: 'POST', cookie, type: formType,
    body: new URLSearchParams(data).toString(), origin: 'https://elsewhere.example' });
  assert.equal((await call(env, crossSite)).status, 403);
  for (const invalid of [{ message: '   ' }, { kind: 'other' }, { message: 'x'.repeat(3001) }, { id: 'x' }]) {
    assert.equal((await post(env, cookie, { ...data, ...invalid })).status, 400);
  }
  assert.equal((await post(env, cookie, { ...data, message: 'x'.repeat(40000) })).status, 413);
  const other = await signIn(env, 'other@example.org', { status: 'approved' });
  const switched = await post(env, other.cookie, data);
  assert.equal(switched.headers.get('Location'), '/feedback?failed=1');
  assert.ok((await (await get(env, other.cookie, '/feedback?failed=1')).text()).includes(escapeHtml(t('en', 'feedback.failed'))));
  assert.ok(!(await switched.text()).includes(data.message));
  assert.equal(env.DB.sqlite.prepare('SELECT count(*) AS n FROM feedback').get()?.n, 0);
  assert.equal((await post(env, cookie, { ...data, message: '한'.repeat(3000) })).status, 303);
  const retry = await post(env, cookie, data);
  assert.equal(retry.status, 409);
  const fresh = fields(await retry.text());
  assert.notEqual(fresh.id, data.id);
  assert.equal((await post(env, cookie, { ...data, ...fresh })).status, 303);
});

test('feedback is rate-limited per account and older reports remain reachable', async () => {
  const env = makeEnv();
  const { user, cookie } = await signIn(env, 'reporter@example.org', { status: 'approved' });
  const admin = await signIn(env, ADMIN, { status: 'approved', role: 'admin' });
  const data = { ...fields(await (await get(env, cookie, '/feedback')).text()), kind: 'bug', message: 'Example' };
  const insert = env.DB.sqlite.prepare('INSERT INTO feedback(id,user_id,kind,message,created_at) VALUES(?,?,?,?,?)');
  const now = Date.now();
  for (let i = 0; i < 21; i++) {
    insert.run(i.toString(16).padStart(32, '0'), user.id, 'bug', 'Fixture #' + i + '!', now - i);
  }
  assert.equal((await post(env, cookie, data)).status, 429);
  const front = await (await get(env, admin.cookie, '/admin')).text();
  assert.ok(front.includes('Fixture #0!') && !front.includes('Fixture #20!'));
  assert.ok(front.includes('/admin?feedbackPage=1#feedback'));
  const second = await (await get(env, admin.cookie, '/admin?feedbackPage=1')).text();
  assert.ok(second.includes('Fixture #20!') && !second.includes('Fixture #0!'));
  const path = second.match(/action="(\/admin\/feedback\/[^"]+)"/)?.[1];
  assert.ok(path);
  assert.equal((await post(env, admin.cookie, {}, path)).headers.get('Location'), '/admin?feedbackPage=1#feedback');
  env.DB.sqlite.exec('UPDATE feedback SET created_at = created_at - 3600001');
  assert.equal((await post(env, cookie, data)).status, 303);
});

test('a failed write retains escaped text and never shows a success notice', async () => {
  const env = makeEnv({ DB: makeD1Without('0016_') });
  const admin = await signIn(env, ADMIN, { role: 'admin', status: 'approved' });
  const dashboard = await get(env, admin.cookie, '/admin');
  assert.equal(dashboard.status, 200);
  assert.ok((await dashboard.text()).includes(escapeHtml(t('en', 'feedback.unavailable'))));
  const { cookie } = await signIn(env, 'author@example.org', { status: 'approved' });
  const data = fields(await (await get(env, cookie, '/feedback')).text());
  const res = await post(env, cookie, { ...data, kind: 'bug', message: 'Something <changed>' });
  assert.equal(res.status, 503);
  const body = await res.text();
  assert.ok(body.includes('Something &lt;changed&gt;') && body.includes(escapeHtml(t('en', 'feedback.failed'))));
});

test('all supported languages reach the feedback form through the account page', async () => {
  const env = makeEnv();
  const { cookie } = await signIn(env, 'writer@example.org', { status: 'approved' });
  for (const lang of LANGS) {
    const localized = cookie + '; ab_lang=' + lang;
    const account = await (await get(env, localized, '/account')).text();
    assert.ok(account.includes('href="/feedback">' + escapeHtml(t(lang, 'feedback.title'))));
    const body = await (await get(env, localized, '/feedback')).text();
    for (const key of ['feedback.title', 'feedback.idea', 'feedback.bug', 'feedback.send', 'feedback.privacy'] as const) {
      assert.ok(body.includes(escapeHtml(t(lang, key))), lang + ' ' + key);
    }
  }
});
