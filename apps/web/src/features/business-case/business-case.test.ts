import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSessionRecord } from '../../store/reducer.ts';
import { calculateBusinessCase, defaultInputs, validateDocument } from '../../../../../packages/business-case/src/engine.ts';
import type { BusinessCaseDocument } from '../../../../../packages/business-case/src/types.ts';
import { captureSource, refreshSource, sourceChanged } from './source.ts';
import { BusinessCaseError, deleteVersion, explainCase, listAllVersions, listVersions, parseRecord, parseRecords, parseVersionSummaries, saveVersion } from './api.ts';
import { businessCaseBodyHtml, businessCaseHtml } from './print.ts';
import { en, makeText } from './strings.ts';
import translations from './translations.json' with { type: 'json' };

const fixture = () => {
  const session = newSessionRecord('business-case-test', 100);
  session.title = 'Inventory planning';
  session.memory.turns = [{ role: 'user', text: 'Help our retail team reduce manual inventory work.' }];
  return session;
};
const documentFixture = async (): Promise<BusinessCaseDocument> => ({ schemaVersion: 1, source: await captureSource(fixture(), 1234), inputs: defaultInputs() });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('capture ignores legacy pricing and does not mutate the original session', async () => {
  const session = Object.assign(fixture(), { pricing: { estimate: { monthlyUsd: 400 } } });
  const before = structuredClone(session);
  const result = await captureSource(session, 1234);
  assert.equal(result.estimateStatus, 'missing');
  assert.equal(result.monthlyUsd, null);
  assert.equal(result.oneTimeUsd, null);
  assert.deepEqual(result.caveats, []);
  assert.deepEqual(session, before);
});

test('a design refresh preserves customer inputs and overrides', async () => {
  const session = fixture();
  const document = await documentFixture();
  document.inputs.monthlyCostOverrideUsd = 350;
  document.inputs.costOverrideReason = 'Customer supplied a contracted rate.';
  document.inputs.manualHoursMonthly = 200;
  assert.equal(sourceChanged(document.source, await captureSource(session)), false);
  session.memory.requirements.push('Use a second region');
  const latest = await captureSource(session, 1235);
  assert.equal(sourceChanged(document.source, latest), true);
  const refreshed = refreshSource(document, latest);
  assert.deepEqual(refreshed.inputs, document.inputs);
  assert.notEqual(refreshed.inputs, document.inputs);
  assert.equal(document.source.monthlyUsd, null);
  assert.equal(refreshed.source.monthlyUsd, null);
  assert.throws(() => refreshSource(document, { ...latest, sessionId: 'another-session' }), /session-mismatch/);
  assert.equal(validateDocument(refreshed).ok, true);
});

test('snapshot clipping preserves Unicode and fits boundary limits', async () => {
  const session = fixture();
  session.title = '😀'.repeat(500);
  session.memory.turns[0].text = '😀'.repeat(5000);
  const source = await captureSource(session, 1234);
  assert.equal(source.title.length, 180);
  assert.equal(source.context.length, 4000);
  assert.equal(validateDocument({ schemaVersion: 1, source, inputs: defaultInputs() }).ok, true);
});

test('record readers reject malformed/cross-session responses instead of loading another worksheet', async () => {
  const document = await documentFixture();
  const record = { id: 'bc_one', createdAt: 1234, document };
  assert.deepEqual(parseRecord(record, document.source.sessionId), record);
  assert.equal(parseRecord(record, 'another-session'), null);
  assert.equal(parseRecord({ ...record, id: '../escape' }, document.source.sessionId), null);
  assert.equal(parseRecord({ ...record, createdAt: Infinity }, document.source.sessionId), null);
  assert.equal(parseRecord({ ...record, createdAt: Number.MAX_SAFE_INTEGER }, document.source.sessionId), null);
  assert.equal(parseRecords({ records: [record, { ...record, document: {} }] }, document.source.sessionId), null);
  assert.equal(parseRecords({ records: Array(21).fill(record) }, document.source.sessionId), null);
});

test('API client uses scoped routes and same-origin credentials, validates saves and generated prose', async () => {
  const document = await documentFixture();
  const record = { id: 'bc_one', createdAt: 1234, document };
  const requests: Array<{ url: string; options?: RequestInit }> = [];
  const fetchImpl = (async (url: string | URL | Request, options?: RequestInit) => {
    requests.push({ url: String(url), options });
    if (options?.method === 'DELETE') return new Response(null, { status: 204 });
    if (String(url).endsWith('/explain')) return json({ explanation: { summary: 'Validate the operating baseline together.', questions: ['Which costs can actually be retired?'], validationSteps: ['Measure representative tasks before and after the trial.'] } });
    return json(options?.method === 'GET' ? { records: [record] } : { record });
  }) as typeof fetch;
  assert.equal((await listVersions(document.source.sessionId, { fetchImpl }))[0].id, 'bc_one');
  assert.equal((await saveVersion(document, { fetchImpl })).id, 'bc_one');
  assert.match((await explainCase(document, 'ko', { fetchImpl })).summary, /Validate/);
  await deleteVersion(record.id, { fetchImpl });
  assert.ok(requests.every(item => item.url.startsWith('/api/features/business-case') && item.options?.credentials === 'same-origin'));
  assert.deepEqual(JSON.parse(requests[2].options!.body as string), { document, lang: 'ko' });
  await assert.rejects(() => saveVersion(document, { fetchImpl: (async () => json({ error: 'limited' }, 429)) as typeof fetch }), error => error instanceof BusinessCaseError && error.status === 429);
  await assert.rejects(() => explainCase(document, 'en', { fetchImpl: (async () => json({ explanation: { summary: 'Save $900', questions: ['Question'], validationSteps: ['Measure'] } })) as typeof fetch }), /invalid-response/);
  await assert.rejects(() => deleteVersion('../no', { fetchImpl }), /invalid-id/);
});

test('account-wide cleanup reads bounded metadata, drops documents, and uses a dedicated read route', async () => {
  const summary = { id: 'bc-old', sessionId: 'removed-session', title: 'Earlier customer conversation', createdAt: 1234 };
  assert.deepEqual(parseVersionSummaries({ versions: [{ ...summary, document: { private: 'Do not import' } }] }), [summary]);
  assert.equal(parseVersionSummaries({ versions: [summary, summary] }), null);
  assert.equal(parseVersionSummaries({ versions: [{ ...summary, sessionId: '../another' }] }), null);
  assert.equal(parseVersionSummaries({ versions: [{ ...summary, createdAt: Number.MAX_SAFE_INTEGER }] }), null);
  assert.equal(parseVersionSummaries({ versions: [{ ...summary, title: 'x'.repeat(241) }] }), null);
  assert.equal(parseVersionSummaries({ versions: Array.from({ length: 201 }, (_, index) => ({ ...summary, id: `bc-${index}` })) }), null);
  let requestedPath = '';
  const versions = await listAllVersions({ fetchImpl: (async (path, options) => {
    requestedPath = String(path);
    assert.equal(options?.method, 'GET');
    assert.equal(options?.credentials, 'same-origin');
    return json({ versions: [summary] });
  }) as typeof fetch });
  assert.equal(requestedPath, '/api/features/business-case/versions');
  assert.deepEqual(versions, [summary]);
});

test('own print document escapes untrusted evidence, labels stale snapshots, and retains explicit assumptions', async () => {
  const document = await documentFixture();
  document.source.caveats = ['Migration effort is unpriced.'];
  document.source.title = '<script>steal()</script>';
  document.source.context = '<img src=x onerror=evil()>';
  document.inputs.evidence = 'Customer says <b>measure it</b>.';
  const html = businessCaseHtml(document, calculateBusinessCase(document), null, 'en', true);
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;script&gt;steal()&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;measure it&lt;/b&gt;'));
  assert.ok(html.includes(en.changed));
  assert.ok(html.includes(en.cashHint));
  assert.ok(html.includes('Migration effort is unpriced.'));
  assert.ok(!html.includes(en.questions));
  const body = businessCaseBodyHtml(document, calculateBusinessCase(document), null, 'en', true);
  assert.ok(!/<(?:style|head|script|iframe)\b/i.test(body), 'runtime print parsing must never see the standalone style/head');
  assert.ok(body.includes('&lt;script&gt;steal()&lt;/script&gt;'));
  assert.ok(body.includes('Migration effort is unpriced.'));
});

test('every visible business-case string has Korean, Chinese and Japanese copy', () => {
  for (const lang of ['ko', 'zh', 'ja'] as const) {
    assert.deepEqual(Object.keys(translations[lang]).sort(), Object.keys(en).sort());
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      assert.equal(typeof (translations[lang] as Record<string, unknown>)[key], 'string', `${lang}.${key}`);
      const value = makeText(lang)(key);
      assert.ok(value.trim());
      assert.deepEqual(value.match(/\{\w+\}/g), en[key].match(/\{\w+\}/g), `${lang}.${key}`);
      if (lang === 'ja') assert.match(value, /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, key);
    }
  }
});

test('Japanese standalone print uses Japanese language, labels and glyphs', async () => {
  const document = await documentFixture();
  const html = businessCaseHtml(document, calculateBusinessCase(document), null, 'ja');
  assert.match(html, /<html lang="ja">/);
  assert.match(html, /シナリオ/);
  assert.match(html, /Noto Sans JP/);
  assert.match(html, /line-break:strict/);
});

test('Japanese discussion requests preserve the selected language', async () => {
  const document = await documentFixture();
  let sent: unknown;
  const fetchImpl = (async (_url: unknown, init?: RequestInit) => {
    sent = JSON.parse(String(init?.body));
    return json({ explanation: { summary: '前提を確認してください。', questions: ['どの業務を改善しますか？'], validationSteps: ['現在の作業時間を測定してください。'] } });
  }) as typeof fetch;
  await explainCase(document, 'ja', { fetchImpl });
  assert.deepEqual(sent, { document, lang: 'ja' });
});
