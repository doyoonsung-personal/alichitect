import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { call, makeCtx, makeEnv, ORIGIN, req, signIn } from './helpers.ts';
import { issueKey } from '../src/mcp-keys.ts';
import worker from '../src/index.ts';
import { changeDesign, getDesign } from '../src/mcp-designs.ts';
import { turnsToday } from '../src/db.ts';
import { createMemory } from '../../../packages/core/src/prompt.ts';
import { LANGS } from '../../../packages/core/src/languages.ts';
import { PROPOSAL_LIMITS } from '../../../packages/core/src/proposal.ts';

const rpc = (method: string, params = {}, token?: string, origin: string | null = null) => req('/mcp', {
  method: 'POST', origin, type: 'application/json', headers: { Accept: 'application/json, text/event-stream', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
});
const form = (path: string, cookie: string, values: Record<string, string>, origin?: string) =>
  req(path, { method: 'POST', cookie, body: new URLSearchParams(values).toString(), type: 'application/x-www-form-urlencoded', origin });

test('MCP writes the handoff from the saved design, charges once, and pins the private download', async t => {
  const assets = new URL('../../web/dist/', import.meta.url);
  let assetReads = 0;
  const env = makeEnv({ ASSETS: { fetch: async request => {
    assetReads++;
    return new Response(await readFile(new URL(new URL(request.url).pathname.slice(1), assets)));
  } } });
  const owner = await signIn(env, 'pdf@example.org', { status: 'approved' });
  const peer = await signIn(env, 'other@example.org', { status: 'approved', role: 'admin' });
  const writer = (await issueKey(env.DB, owner.user.id, 'writer', 'write', 30, Date.now()))!;
  const reader = (await issueKey(env.DB, owner.user.id, 'reader', 'read', 30, Date.now()))!;
  const peerKey = (await issueKey(env.DB, peer.user.id, 'peer', 'write', 30, Date.now()))!;
  const memory = createMemory();
  memory.graph.nodes.web = { id: 'web', product: 'ecs', label: 'Application', group: null };
  const designId = crypto.randomUUID();
  const snapshot = JSON.stringify({ title: 'Private intake marker HR-9482', titleVersion: 1, mode: 'cloud', memory, summary: 'Application tier' });
  const save = (revision: number) => env.DB.prepare("INSERT INTO mcp_revisions(user_id,request_id,fingerprint,design_id,revision,status,snapshot,created_at) VALUES (?,?,?,?,?,'done',?,?)")
    .bind(owner.user.id, 'test-pdf-' + revision, '', designId, revision, snapshot, Date.now()).run();
  await save(1);
  const input = { designId, revision: 1, lang: 'ko', title: '포털 설계', narrative: { exec: '고객 전용 포털을 구축합니다.',
    sections: [{ title: '접수 경로', text: '검증할 범위입니다.', points: [{ title: '확인할 연동', text: '담당자 배정 흐름을 확인합니다.' }] }] } };
  const authored = '지원팀이 먼저 고객 전용 포털에서 접수 절차를 검증하도록 제안합니다.';
  const decision = { ref: 'C1', title: '접수 화면을 독립적으로 시험',
    why: '포털을 별도 애플리케이션으로 두면 담당자 배정 방식을 바꾸기 전에 문의 접수 화면부터 시험할 수 있습니다.',
    tradeoff: '현재 설계에는 장애 시 대신 접수할 경로가 없습니다. 시험 환경에서 애플리케이션을 중지하고 고객에게 어떤 안내가 표시되는지 확인합니다.' };
  const sections = [
    { k: 'exec', text: authored },
    { k: 'outcome', title: '접수 확인', text: '문의가 접수되었는지 고객이 직접 확인하는 절차부터 검증합니다.' },
    { k: 'outcome', title: '연동 범위', text: '담당자 배정은 별도 시험을 거쳐 연동 범위를 결정합니다.' },
    { k: 'section', title: '접수 창구를 먼저 분리하는 이유', text: '첫 시험 범위는 고객이 포털에 문의를 남기고 접수 결과를 확인하는 과정입니다.', decisions: [decision] },
    { k: 'section', title: '담당자 배정 전에 확인할 사항', text: '시험용 문의 두 건을 등록합니다. 고객이 받은 접수 번호와 지원팀이 확인한 번호를 대조합니다. 담당자가 아직 정해지지 않은 문의도 빠짐없이 찾을 수 있는지 확인합니다.' },
    { k: 'next', text: '접수부터 담당자 확인까지 시험합니다.' },
  ];
  const upstream = t.mock.method(globalThis, 'fetch', async (_url: unknown, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    assert.equal(body.model, 'qwen4-max');
    assert.equal(body.enable_thinking, true);
    assert.equal(body.thinking_budget, PROPOSAL_LIMITS.thinkingBudget);
    assert.doesNotMatch(JSON.stringify(body.messages), /Private intake marker|HR-9482/);
    assert.ok(JSON.stringify(body.messages).includes(input.narrative.exec));
    assert.ok(JSON.stringify(body.messages).includes(input.narrative.sections[0].points[0].title));
    const delta = { choices: [{ delta: { content: sections.map(s => JSON.stringify(s)).join('\n') + '\n' }, finish_reason: 'stop' }] };
    return new Response('data: ' + JSON.stringify(delta) + '\n\ndata: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
  });
  const invoke = async (key: string, args: object) => (await (await call(env, rpc('tools/call', { name: 'export_proposal_pdf', arguments: args }, key))).json());
  const denied = await invoke(reader, input);
  assert.ok(denied.error || denied.result?.isError);
  assert.equal((await invoke(peerKey, input)).result.isError, true);
  const invalidPoints = { ...input, narrative: { ...input.narrative, sections: [{ title: 'Test', text: 'Scope',
    points: Array.from({ length: 5 }, () => ({ title: 'Choice', text: 'Details' })) }] } };
  const invalid = await invoke(writer, invalidPoints);
  assert.ok(invalid.error || invalid.result?.isError);
  const preparing = (await invoke(writer, { ...input, includeFile: true })).result.structuredContent;
  assert.equal(preparing.status, 'preparing');
  assert.equal((await invoke(writer, input)).result.structuredContent.url, preparing.url);
  const pendingPage = await call(env, req(new URL(preparing.url).pathname, { cookie: owner.cookie }));
  assert.equal(pendingPage.status, 202);
  assert.equal(pendingPage.headers.get('Refresh'), '15');
  assert.equal((await call(env, req(new URL(preparing.url).pathname, { cookie: peer.cookie }))).status, 404);
  const ctx = makeCtx();
  await Promise.all([worker.scheduled({}, env, ctx), worker.scheduled({}, env, ctx)]);
  await ctx.flush();
  const result = (await invoke(writer, { ...input, includeFile: true })).result;
  assert.ok(!result.isError, result.content[0].text);
  const info = result.structuredContent;
  assert.equal(info.status, 'ready');
  assert.equal(info.audience, 'client');
  assert.equal(info.revision, 1);
  assert.match(info.fileName, /^포털-설계.*\.pdf$/u);
  const attachment = result.content[1].resource;
  assert.equal(attachment.mimeType, 'application/pdf');
  assert.equal(attachment.uri, info.url);
  assert.equal(Buffer.from(attachment.blob, 'base64').subarray(0,5).toString(), '%PDF-');
  const beforePolling = assetReads;
  const again = (await invoke(writer, input)).result;
  assert.equal(assetReads, beforePolling, 'a ready metadata poll does not render the PDF');
  assert.equal(again.structuredContent.url, info.url);
  assert.equal(again.structuredContent.fileName, info.fileName);
  assert.equal(again.content.length, 1);
  await save(2);
  assert.equal((await invoke(writer, input)).result.structuredContent.url, info.url);
  assert.equal((await invoke(writer, { ...input, title: 'Different export' })).result.isError, true);
  const path = new URL(info.url).pathname;
  assert.equal((await call(env, req(path))).status, 302);
  assert.equal((await call(env, req(path, { cookie: peer.cookie }))).status, 404);
  const pdf = await call(env, req(path, { cookie: owner.cookie }));
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('Content-Type'), 'application/pdf');
  assert.match(pdf.headers.get('Content-Disposition')!, /filename\*=UTF-8''/);
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString(), '%PDF-');
  assert.equal((await env.DB.prepare('SELECT revision FROM mcp_pdf_exports').first<{revision:number}>())?.revision, 1);
  assert.equal(upstream.mock.callCount(), 1);
  const saved = await env.DB.prepare('SELECT options FROM mcp_pdf_exports').first<{options:string}>();
  const stored = JSON.parse(saved!.options).draft;
  assert.equal(stored.exec, authored);
  assert.deepEqual(stored.sections[0].points, [{ title: decision.title, text: decision.why + ' ' + decision.tradeoff }]);
  assert.ok(!Object.hasOwn(stored.sections[0], 'decisions'));
  assert.equal(await turnsToday(env.DB, owner.user.id, Date.now()), 1);
  env.TURNS_PER_DAY = '1';
  const second = { ...input, title: undefined, revision: 2 };
  const pending = (await invoke(writer, second)).result.structuredContent;
  await worker.scheduled({}, env, ctx);
  await ctx.flush();
  assert.equal((await invoke(writer, second)).result.isError, true);
  assert.equal((await call(env, req(new URL(pending.url).pathname, { cookie: owner.cookie }))).status, 503);
  assert.equal(upstream.mock.callCount(), 1);
  env.TURNS_PER_DAY = '3';
  assert.equal((await invoke(writer, { ...second, retryFailed: true })).result.structuredContent.status, 'preparing');
  await worker.scheduled({}, env, ctx);
  await ctx.flush();
  const untitled = (await invoke(writer, second)).result.structuredContent;
  assert.equal(untitled.status, 'ready');
  assert.match(untitled.fileName, /^아키텍처-제안서.*-client\.pdf$/u);
  assert.doesNotMatch(untitled.fileName, /Private|HR-9482/);
  const defaultPdf = await call(env, req(new URL(untitled.url).pathname, { cookie: owner.cookie }));
  assert.equal(defaultPdf.status, 200);
  const disposition = decodeURIComponent(defaultPdf.headers.get('Content-Disposition') ?? '');
  assert.ok(disposition.endsWith(untitled.fileName));
  assert.doesNotMatch(disposition, /Private|HR-9482/);
  assert.equal(Buffer.from(await defaultPdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  assert.equal(upstream.mock.callCount(), 2);
  const defaultInput = upstream.mock.calls[1].arguments[1];
  assert.match(String(defaultInput?.body), /아키텍처 제안서/u);
  const internal = { ...second, audience: 'alibaba' };
  const internalPending = (await invoke(writer, internal)).result.structuredContent;
  assert.equal(internalPending.status, 'preparing');
  assert.equal(internalPending.audience, 'alibaba');
  assert.notEqual(internalPending.url, pending.url, 'audiences never share cached drafts');
  await worker.scheduled({}, env, ctx);
  await ctx.flush();
  const internalReady = (await invoke(writer, internal)).result.structuredContent;
  assert.equal(internalReady.status, 'ready');
  assert.match(internalReady.fileName, /-alibaba\.pdf$/);
  assert.equal(upstream.mock.callCount(), 3);
  const savedInternal = await env.DB.prepare('SELECT options FROM mcp_pdf_exports WHERE id=?')
    .bind(new URL(internalReady.url).pathname.split('/').pop()!.replace('.pdf', '')).first<{ options: string }>();
  assert.equal(JSON.parse(savedInternal!.options).draft.audience, 'alibaba');
  assert.equal(await turnsToday(env.DB, owner.user.id, Date.now()), 3);
});

test('the key page explains remote setup in each language and gives valid client-specific examples', async () => {
  const env = makeEnv(), owner = await signIn(env, 'onboarding@example.org', { status: 'approved' });
  for (const [lang, title] of [['en', 'Connect an agentic IDE'], ['ko', '에이전트 IDE 연결하기'], ['zh', '连接智能体 IDE'], ['ja', 'エージェント対応 IDE を接続']]) {
    const page = await (await call(env, req('/account/keys', { cookie: owner.cookie, headers: { 'Accept-Language': lang } }))).text();
    assert.ok(page.includes(title));
    assert.match(page, /<textarea id="mcp-prompt"[^>]+>[^<]*design_solution[^<]*export_proposal_pdf/);
    assert.ok(page.includes('data-copy-from="mcp-prompt"'));
    assert.ok(page.includes('<code>Authorization: Bearer &lt;YOUR_API_KEY&gt;</code>'));
    for (const name of ['Streamable HTTP', 'get_design', 'design_solution', 'export_proposal_pdf', 'prepare_workshop']) assert.ok(page.includes(name));
    const examples = [...page.matchAll(/<details><summary>[^<]+<\/summary><pre class="mcp-config">([^<]+)<\/pre>/g)]
      .map(([, html]) => JSON.parse(html.replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>')));
    const servers = { alichitect: { type: 'http', url: ORIGIN + '/mcp', headers: { Authorization: 'Bearer <YOUR_API_KEY>' } } };
    assert.deepEqual(examples, [{ mcpServers: servers }, { servers }]);
  }
});

test('personal keys are shown once, scoped to MCP and rechecked for expiry, revocation and approval', async () => {
  const env = makeEnv();
  const owner = await signIn(env, 'dev@example.org', { status: 'approved' });
  const other = await signIn(env, 'peer@example.org', { status: 'approved' });
  const keyPage = await (await call(env, req('/account/keys', { cookie: owner.cookie }))).text();
  const issuance = keyPage.match(/name="issuance" value="([0-9a-f]+)"/)![1];
  const fields = { name: 'Qoder', days: '90', scope: 'write', issuance };
  const create = await call(env, form('/account/keys', owner.cookie, fields));
  assert.equal(create.status, 200);
  assert.equal(create.headers.get('Cache-Control'), 'no-store');
  const key = (await create.text()).match(/ali_mcp_[a-f0-9]{16}_[\w-]{43}/)?.[0];
  assert.ok(key);
  assert.equal((await call(env, form('/account/keys', owner.cookie, fields))).status, 303, 'resubmitting the form never mints another secret');
  assert.equal(env.DB.sqlite.prepare('SELECT count(*) AS n FROM mcp_keys').get()?.n, 1);
  assert.ok(!(await (await call(env, req('/account/keys', { cookie: owner.cookie }))).text()).includes(key));
  assert.ok(!JSON.stringify(env.DB.sqlite.prepare('SELECT * FROM mcp_keys').all()).includes(key));
  assert.equal((await call(env, form('/account/keys', owner.cookie, { name: 'x', scope: 'write', days: '30' }, 'https://other.example'))).status, 403);
  assert.equal((await call(env, rpc('tools/list'))).status, 401);
  assert.equal((await call(env, req('/mcp', { cookie: owner.cookie }))).status, 401);
  assert.equal((await call(env, req('/api/me', { headers: { Authorization: 'Bearer ' + key } }))).status, 401);
  assert.equal((await call(env, rpc('tools/list', {}, key, 'https://other.example'))).status, 403);
  const hello = await (await call(env, rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } }, key))).json();
  assert.equal(hello.result.serverInfo.name, 'alichitect');
  assert.doesNotMatch(hello.result.instructions, /estimate_solution/);
  assert.match(hello.result.instructions, /requestId/);
  assert.match(hello.result.instructions, /write the client report yourself/);
  const discovery = (await (await call(env, rpc('tools/list', {}, key))).json()).result.tools;
  const draft = discovery.find((tool: { name: string }) => tool.name === 'design_solution');
  const pdf = discovery.find((tool: { name: string }) => tool.name === 'export_proposal_pdf');
  const pointsSchema = pdf.inputSchema.properties.narrative.properties.sections.items.properties.points;
  assert.equal(pointsSchema.maxItems, 4);
  assert.equal(pointsSchema.items.properties.title.maxLength, 70);
  assert.equal(pointsSchema.items.properties.text.maxLength, 500);
  assert.match(draft.description, /first for a new solution brief/);
  assert.match(draft.inputSchema.properties.mode.description, /human approvals/);
  assert.equal(draft.annotations.destructiveHint, false);
  const list = async (k: string) => (await (await call(env, rpc('tools/list', {}, k))).json()).result.tools.map((v: { name: string }) => v.name).sort();
  assert.deepEqual(await list(key), ['design_solution', 'export_proposal_pdf', 'get_design', 'prepare_workshop']);
  const read = (await issueKey(env.DB, owner.user.id, 'reader', 'read', 30, Date.now()))!;
  assert.deepEqual(await list(read), ['get_design', 'prepare_workshop']);
  const readHello = await (await call(env, rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } }, read))).json();
  assert.match(readHello.result.instructions, /get_design/);
  assert.match(readHello.result.instructions, /prepare_workshop/);
  assert.doesNotMatch(readHello.result.instructions, /design_solution|estimate_solution/);
  const denied = await (await call(env, rpc('tools/call', { name: 'estimate_solution', arguments: {} }, read))).json();
  assert.ok(denied.error || denied.result?.isError);
  await call(env, form('/account/keys/revoke', other.cookie, { id: key.slice(8, 24) }));
  assert.deepEqual(await list(key), ['design_solution', 'export_proposal_pdf', 'get_design', 'prepare_workshop']);
  await call(env, form('/account/keys/revoke', owner.cookie, { id: key.slice(8, 24) }));
  assert.equal((await call(env, rpc('tools/list', {}, key))).status, 401);
  await env.DB.prepare('UPDATE users SET status=? WHERE id=?').bind('revoked', owner.user.id).run();
  assert.equal((await call(env, rpc('tools/list', {}, read))).status, 401);
  const expired = (await issueKey(env.DB, other.user.id, 'old', 'write', 30, Date.now() - 31 * 86400000))!;
  assert.equal((await call(env, rpc('tools/list', {}, expired))).status, 401);
});

test('a design revision is committed once, isolated by owner, and readable through the browser and MCP', async () => {
  const env = makeEnv(), ctx = makeCtx();
  const owner = await signIn(env, 'owner@example.org', { status: 'approved' }), peer = await signIn(env, 'peer@example.org', { status: 'approved' });
  const input = { ask: 'Design a Singapore web tier.', requestId: 'request_0001' };
  const memory = createMemory();
  memory.graph.nodes.web = { id: 'web', product: 'ecs', label: 'Linux servers', group: null };
  let runs = 0;
  const runners = {
    turn: async () => { runs++; return new Response(JSON.stringify({ type: 'commit', memory, changes: 'Added ECS' }) + '\n'); },
  };
  const one = await changeDesign(input, env, ctx, owner.user, runners);
  assert.equal(one.revision, 1);
  assert.deepEqual(await changeDesign(input, env, ctx, owner.user, runners), one);
  await assert.rejects(changeDesign({ ...input, ask: 'Changed' }, env, ctx, owner.user, runners), /different inputs/);
  assert.equal(runs, 1);
  const second = { ...input, designId: one.designId, revision: 1, requestId: 'request_0002' };
  const parallel = await Promise.allSettled([changeDesign(second, env, ctx, owner.user, runners),
  changeDesign({ ...second, requestId: 'request_0003' }, env, ctx, owner.user, runners)]);
  assert.equal(parallel.filter(p => p.status === 'fulfilled').length, 1);
  assert.equal(runs, 2);
  assert.deepEqual(await changeDesign(input, env, ctx, owner.user, runners), one, 'old receipt is stable after edits');
  assert.equal((await getDesign(env, owner.user, one.designId)).revision, 2);
  await assert.rejects(getDesign(env, peer.user, one.designId), /not found/);
  const path = '/api/agent-designs/' + one.designId;
  assert.equal((await call(env, req(path, { cookie: peer.cookie }))).status, 404);
  assert.deepEqual((await (await call(env, req(path, { cookie: owner.cookie }))).json()).memory, memory);
  const read = (await issueKey(env.DB, owner.user.id, 'reader', 'read', 30, Date.now()))!;
  const wire = await (await call(env, rpc('tools/call', { name: 'get_design', arguments: { designId: one.designId } }, read))).json();
  assert.equal(wire.result.structuredContent.revision, 2);
  assert.equal(wire.result.structuredContent.url, ORIGIN + '/?design=' + one.designId);
  assert.equal(await turnsToday(env.DB, owner.user.id, Date.now()), 0);
});

test('a Korean business brief produces a workflow explanation and questions', async () => {
  const env = makeEnv(), { user } = await signIn(env, 'discovery@example.org', { status: 'approved' });
  const brief = 'IT 지원 요청을 분류하고 테스트한 뒤 관리자 승인을 받아 재고를 확인해 주세요.';
  const explanation = '요청을 분류하고 테스트 환경에서 검증한 뒤 관리자 승인을 거쳐 재고를 조회합니다.';
  const question = '월간 지원 요청은 몇 건인가요?';
  const memory = createMemory();
  memory.turns = [{ role: 'user', text: brief }, { role: 'assistant', text: explanation }];
  memory.questions = [{ id: 'volume', text: question }];
  const runners = {
    turn: async (req: Request) => {
      const input = await req.json();
      assert.equal(input.mode, 'workflow');
      assert.equal(input.ask, brief);
      return Response.json({ type: 'commit', memory, changes: '+triage +approval' });
    },
  };
  const design = await changeDesign({ ask: brief, requestId: 'business_brief' }, env, makeCtx(), user, runners);
  assert.equal(design.mode, 'workflow');
  assert.equal(design.summary, explanation);
  assert.equal(design.questions?.[0].text, question);

});

test('explicit mode and existing design mode take precedence, and the model’s done summary survives an empty narration', async () => {
  const env = makeEnv(), { user } = await signIn(env, 'topology@example.org', { status: 'approved' });
  const modes: string[] = [];
  const runners = {
    turn: async (req: Request) => {
      const input = await req.json();
      modes.push(input.mode);
      return new Response([
        { type: 'done', phase: 'main', summary: 'The compute tier connects to an external database.' },
        { type: 'commit', memory: createMemory(), changes: '+ecs' },
      ].map(e => JSON.stringify(e)).join('\n'));
    },
  };
  const create = (ask: string, requestId: string, mode?: 'cloud' | 'workflow') =>
    changeDesign({ ask, requestId, mode }, env, makeCtx(), user, runners);
  const first = await create('Design a cloud architecture for a ticket approval workflow.', 'cloud_topology');
  assert.equal(first.summary, 'The compute tier connects to an external database.');
  const chosen = await create('Classify tickets and require approval.', 'explicit_cloud', 'cloud');
  await changeDesign({ ask: 'Add a workflow.', requestId: 'retain_mode',
    designId: chosen.designId, revision: chosen.revision }, env, makeCtx(), user, runners);
  await create('Price an ECS instance.', 'ambiguous_default');
  assert.deepEqual(modes, ['cloud', 'cloud', 'cloud', 'cloud']);
});

test('retired MCP pricing cannot create a revision or book model usage', async (t) => {
  const env = makeEnv(), owner = await signIn(env, 'estimator@example.org', { status: 'approved' });
  const key = (await issueKey(env.DB, owner.user.id, 'Qoder', 'write', 30, Date.now()))!;
  const upstream = t.mock.method(globalThis, 'fetch', async () => assert.fail('a retired tool cannot call the model'));
  const packet = await (await call(env, rpc('tools/call', { name: 'estimate_solution', arguments: {} }, key))).json();
  assert.ok(packet.error || packet.result?.isError);
  assert.equal(upstream.mock.callCount(), 0);
  assert.equal(await turnsToday(env.DB, owner.user.id, Date.now()), 0);
});

test('MCP calls use the ordinary account quota and retries of a rejected call never spend another turn', async () => {
  const env = makeEnv({ TURNS_PER_DAY: '0' }), owner = await signIn(env, 'limited@example.org', { status: 'approved' });
  const key = (await issueKey(env.DB, owner.user.id, 'Qoder', 'write', 30, Date.now()))!;
  const params = { name: 'design_solution', arguments: { ask: 'Design an ECS tier.', requestId: 'unique_00001' } };
  for (let i = 0; i < 2; i++) {
    const body = await (await call(env, rpc('tools/call', params, key))).json();
    assert.equal(body.result.isError, true);
    assert.match(body.result.content[0].text, /quota-exceeded/);
  }
  assert.equal(await turnsToday(env.DB, owner.user.id, Date.now()), 0);
});


test('Japanese MCP input enums, pending and failed PDF pages and cache language identity', async () => {
  const env = makeEnv();
  const owner = await signIn(env, 'ja-mcp@example.org', { status: 'approved', lang: 'ja' });
  const peer = await signIn(env, 'ja-peer@example.org', { status: 'approved' });
  const token = (await issueKey(env.DB, owner.user.id, 'Japanese', 'write', 30, Date.now()))!;
  const tools = (await (await call(env, rpc('tools/list', {}, token))).json()).result.tools;
  for (const name of ['prepare_workshop', 'export_proposal_pdf', 'design_solution']) {
    const tool = tools.find((tool: {name: string}) => tool.name === name);
    assert.deepEqual(tool.inputSchema.properties.lang.enum, LANGS);
  }
  const designId = crypto.randomUUID();
  const snapshot = JSON.stringify({ title: '顧客ポータル', mode: 'cloud', memory: createMemory(), summary: '構成案です。' });
  await env.DB.prepare("INSERT INTO mcp_revisions(user_id,request_id,fingerprint,design_id,revision,status,snapshot,created_at) VALUES (?,?,?,?,1,'done',?,?)")
    .bind(owner.user.id, 'ja-pdf', '', designId, snapshot, Date.now()).run();
  const invoke = async (lang: string) => (await (await call(env, rpc('tools/call', { name: 'export_proposal_pdf', arguments: { designId, revision: 1, lang } }, token))).json()).result;
  const japanese = (await invoke('ja')).structuredContent;
  assert.equal(japanese.status, 'preparing');
  assert.equal((await invoke('ja')).structuredContent.url, japanese.url);
  const path = new URL(japanese.url).pathname;
  const page = await call(env, req(path, { cookie: owner.cookie }));
  assert.equal(page.status, 202);
  assert.equal(page.headers.get('Refresh'), '15');
  assert.match(await page.text(), /<html lang="ja"[\s\S]*提案書を作成中/);
  assert.equal((await call(env, req(path, { cookie: peer.cookie }))).status, 404);
  await env.DB.prepare("UPDATE mcp_pdf_exports SET writing_since=NULL,write_error='The writing pass was interrupted.' WHERE user_id=?").bind(owner.user.id).run();
  const failed = await call(env, req(path, { cookie: owner.cookie }));
  assert.equal(failed.status, 503);
  const failedHtml = await failed.text();
  assert.match(failedHtml, /<h1>提案書を完成できませんでした。エージェントに再試行を依頼してください。<\/h1><p>The writing pass was interrupted\.<\/p>/,
    'as in the other languages, the stored reason follows the localized heading');
  const english = (await invoke('en')).structuredContent;
  assert.notEqual(english.url, japanese.url, 'different language gets a different report cache key');
  await env.DB.prepare('UPDATE mcp_pdf_exports SET writing_since=NULL WHERE user_id=?').bind(owner.user.id).run();
  const spanish = (await invoke('es')).structuredContent;
  const spanishPage = await call(env, req(new URL(spanish.url).pathname, { cookie: owner.cookie }));
  assert.match(await spanishPage.text(), /<html lang="es"[\s\S]*Preparando tu propuesta/);
  assert.equal(await turnsToday(env.DB, owner.user.id, Date.now()), 0, 'queuing does not spend a writing turn');
});

test('Japanese workflow words select workflow mode, and cloud instructions take precedence', async () => {
  const env = makeEnv(), { user } = await signIn(env, 'ja-design@example.org', { status: 'approved', lang: 'ja' });
  const memory = createMemory();
  memory.turns = [{ role: 'user', text: '在庫を確認してください。' }, { role: 'assistant', text: '月の処理件数を教えてください。' }];
  const modes: string[] = [];
  const runners = {
    turn: async (request: Request) => {
      modes.push((await request.json()).mode);
      return Response.json({ type: 'commit', memory, changes: '+review' });
    },
  };
  let design;
  for (const [i, ask] of ['ワークフローを作成', '業務フローを作成', '自動化を検討', '購入には承認が必要', 'クラウドアーキテクチャで承認ワークフローを構成'].entries()) {
    design = await changeDesign({ ask, requestId: 'ja-mode-' + i }, env, makeCtx(), user, runners);
  }
  // "Automation" alone stays the cloud default, as it does in English, Korean and Chinese.
  assert.deepEqual(modes, ['workflow', 'workflow', 'cloud', 'workflow', 'cloud']);
  assert.ok(design);
});
