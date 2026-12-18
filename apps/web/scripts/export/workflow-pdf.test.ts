import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../../src/store/reducer.ts';
import { fanoutWorkflowFixture, inventoryWorkflowFixture, workflowFixture } from '../../src/export/workflow-fixtures.ts';
import { channelRoute, generateFromState, playFixture } from './node-env.ts';
import { checkPdf } from './checks.ts';
import { pageOps } from './inspect.ts';
import { wt } from '../../src/export/workflow-strings.ts';
import type { ProposalDraft } from '@ali/core/types.ts';
import { xt } from '../../src/export/strings.ts';
import { makeT } from '../../src/i18n/t.ts';
import { deploymentSource } from '@ali/core/workflow-deployment.ts';

test('large fragmented fanout PDF keeps group references and every connection in its printed table', async () => {
  const state = createInitialState({ lang: 'en', id: 'fanout', now: 0 });
  state.session.mode = 'workflow';
  state.session.memory.workflow = fanoutWorkflowFixture(30, true);
  const draft: ProposalDraft = { lang: 'en', complete: true, exec: 'Fanout pagination verification.', needs: [], outcomes: [], why: {}, tradeoffs: [], next: [],
    sections: [{ title: 'Purpose', text: 'This synthetic example checks dense cross-page workflow connections.' }, { title: 'Validation', text: 'Each connector must remain readable and retain its complete source and destination.' }] };
  const result = await generateFromState(state, { draft, route: channelRoute });
  const check = await checkPdf(result.bytes, state, { draft });
  assert.deepEqual(check.problems, []);
  assert.ok(check.info.text.includes('G reference groups'));
  const table = check.info.text.slice(check.info.text.indexOf('A G reference groups'));
  assert.match(table, /C\d+\s*·\s*G\d+/u, 'connection rows map bounded G markers back to exact C references');
});

test('Korean handoff preserves the approval decision and omits legacy pricing', async () => {
  const state = createInitialState({ lang: 'ko', id: 'handoff', now: 0 });
  state.session.mode = 'workflow';
  const memory = state.session.memory;
  memory.workflow = workflowFixture(6, 'ko');
  memory.assumptions = [{ id: 'noise', text: '내부 설정 전체 목록', alt: '대체 설정' }];
  Object.assign(state.session, { pricing: { estimate: { unknowns: ['모델 사용료 미산정'] } } });
  const draft: ProposalDraft = { lang: 'ko', complete: true, exec: '승인 전 발송을 차단하도록 제안합니다.',
    needs: [], outcomes: [], why: {}, tradeoffs: [], next: ['승인 거부 시 발송되지 않는지 확인합니다.'] };
  const { bytes } = await generateFromState(state, { draft });
  const { info } = await checkPdf(bytes, state, { draft });
  const text = info.text.replace(/\s/g, '');
  for (const s of [draft.exec, draft.next[0]]) assert.ok(text.includes(s.replace(/\s/g, '')), s);
  for (const s of ['내부 설정 전체 목록', '내부 산정 메모', xt('ko','summary.requirementsNone'), 'USD 50.00', '모델 사용료 미산정', xt('ko','workflow.questions'), xt('ko','rev.heading')]) {
    assert.ok(!text.includes(s.replace(/\s/g, '')), s);
  }
  assert.ok(!info.pages.some(page => page.text.includes(xt('ko','conn.intro'))));
});

test('inventory workflow includes its technical details and omits cost tables', async () => {
  const state = createInitialState({ lang: 'ko', id: 'inventory-cost', now: 0 });
  state.session.mode = 'workflow';
  state.session.memory.workflow = inventoryWorkflowFixture();
  const draft: ProposalDraft = { lang: 'ko', complete: true, exec: '재고 분석 및 승인 흐름을 검토합니다.',
    needs: [], outcomes: [], why: {}, tradeoffs: [], next: [] };
  const { bytes } = await generateFromState(state, { draft });
  const check = await checkPdf(bytes, state, { draft });
  assert.deepEqual(check.problems, []);
  assert.doesNotMatch(check.info.text, /review:human|USD/);
});

for (const lang of ['en', 'ko', 'zh', 'ja'] as const) for (const mixed of [false, true]) {
  test(`${lang}: ${mixed ? 'mixed drafted' : 'workflow-only basic'} PDF includes generated sections and readable vector tiles`, async () => {
    const state = mixed ? playFixture('ha', lang).getState() : createInitialState({ lang, id: 'workflow', now: 0 });
    state.session.mode = 'workflow';
    state.session.memory.workflow = workflowFixture(25, lang);
    if (mixed) {
      state.session.memory.deploymentSource = deploymentSource(state.session.memory);
      if (lang === 'ko') state.session.memory.workflow.nodes['step-0'].label += ' (수정됨)';
    }
    const draft: ProposalDraft | null = mixed ? { lang, complete: true, exec: lang === 'ja' ? '担当者の承認を経て回答を送信する構成です。' : 'Workflow executive summary.', outcomes: [], needs: [], why: {},
      tradeoffs: [], next: [], steps: { 'step-1': lang === 'ja' ? '最初のモデル処理で依頼を確認します。' : 'Explain the first model step.' } } : null;
    const result = await generateFromState(state, { draft });
    const check = await checkPdf(result.bytes, state, { draft });
    assert.deepEqual(check.problems, []);
    const allDiagrams = result.report.diagramPages;
    const diagrams = allDiagrams.filter(d => d.id === 'workflow');
    assert.equal(allDiagrams.length, diagrams.length + Number(mixed));
    if (mixed) {
      const deployment = allDiagrams.at(-1)!;
      assert.equal(deployment.id, 'cloud');
      assert.ok(deployment.page > diagrams.at(-1)!.page);
      const title = makeT(lang)(lang === 'ko' ? 'deployment.outdatedTitle' : 'deployment.title');
      assert.ok(check.info.pages[deployment.page - 1].text.includes(title));
    }
    assert.ok(diagrams[0].overview);
    assert.ok(diagrams.length > 2);
    assert.ok(diagrams.slice(1).every((d) => d.scale * 14 >= 11));
    for (const [index, diagram] of diagrams.entries()) {
      const page = check.info.pages[diagram.page - 1];
      assert.ok(page.text.includes(wt(lang, 'diagram.continued', { page: diagrams[index + 1]?.page ?? 0 }))
        === (index + 1 < diagrams.length));
      if (index + 1 === diagrams.length) {
        assert.ok(!page.text.includes(wt(lang, 'diagram.continued', { page: diagram.page - 1 })));
      } else assert.ok(diagrams[index + 1].page > diagram.page);
      if (!diagram.overview) assert.match(page.text, /step-\d+/);
    }
    assert.equal(result.report.pages, check.info.pages.length);
    for (const page of check.info.pages) assert.ok(page.text.includes(xt(lang, 'page.of', { n: page.n, total: check.info.pages.length })));
    const texts = check.info.text.replace(/\s/g, '');
    if (!check.model.summary.requirements.length) assert.ok(!texts.includes(xt(lang, 'summary.requirementsNone').replace(/\s/g, '')));
    assert.ok(texts.includes(wt(lang, 'diagram.connections').replace(/\s/g, '')));
    assert.equal(texts.includes(wt(lang, 'steps.heading').replace(/\s/g, '')), mixed);
    assert.ok(texts.includes(lang === 'ja' ? '付属ツール3' : 'Attachedtool3'));
    assert.doesNotMatch(texts, /\$438/);
    assert.equal((await pageOps(result.bytes, diagrams[1].page)).images, 0);
  });
}

test('very long runtime cells and questions paginate and repeat headers without footer overflow', async () => {
  const state = createInitialState({ lang: 'en', id: 'long', now: 0 });
  state.session.memory.workflow = workflowFixture(10);
  state.session.memory.workflow.nodes['tool-3'].runs = 'Long runtime detail '.repeat(450);
  state.session.memory.questions = [{ id: 'long-question', text: 'Long payloadquestion text '.repeat(500), options: [] }];
  const result = await generateFromState(state);
  const check = await checkPdf(result.bytes, state);
  assert.deepEqual(check.problems, []);
  assert.ok(check.info.pages.filter((p) => p.text.includes('Runtime')).length >= 4);
  assert.ok(check.info.text.includes('Continued'));
  const text = check.info.text.replace(/\s/g, '');
  assert.equal(text.match(/runtime/g)?.length, 450);
  assert.equal(text.match(/payloadquestion/g)?.length, 500);
});

for (const lang of ['en', 'ko'] as const) test(`${lang}: direct support-email PDF prints the saved value and step reasons without a draft`, async () => {
  const state = createInitialState({ lang, id: 'support', now: 0 });
  state.session.mode = 'workflow';
  const memory = state.session.memory;
  const ko = lang === 'ko';
  const rationale = ko ? '담당자가 발송할 답변을 직접 확인합니다.' : 'A specialist checks the exact text before sending.';
  memory.workflow = {
    nodes: {
      inbox: { id: 'inbox', kind: 'trigger', label: ko ? '문의 메일 수신' : 'Receive support email' },
      draft: { id: 'draft', kind: 'ai', label: ko ? '답변 초안 작성' : 'Draft reply', task: 'generate', ai: 'qwen3.8-flash' },
      review: { id: 'review', kind: 'human', label: ko ? '답변 승인' : 'Review reply', why: rationale },
      done: { id: 'done', kind: 'end', label: ko ? '처리 완료' : 'Done' },
    },
    edges: {
      read: { id: 'read', from: 'inbox', to: 'draft' },
      check: { id: 'check', from: 'draft', to: 'review' },
      approved: { id: 'approved', from: 'review', to: 'done', outcome: 'approve' },
      rejected: { id: 'rejected', from: 'review', to: 'done', outcome: 'reject' },
    },
    groups: {},
  };
  memory.workflowValue = ko ? {
    problem: '상담원이 문의 메일을 분류하는 데 시간이 오래 걸립니다.',
    change: 'AI가 문의를 분류하고 답변 초안을 작성합니다.',
    owner: '고객 지원팀장',
    metric: '시범 운영 전후의 첫 답변 소요 시간을 비교합니다.',
    safeguard: '답변은 담당자의 승인 후에만 발송합니다.',
  } : {
    problem: 'Support staff spend time sorting incoming email.',
    change: 'AI classifies each email and drafts a reply.',
    owner: 'Customer support lead',
    metric: 'Compare the median time to first reply before and during the pilot.',
    safeguard: 'Send replies only after human approval.',
  };
  const result = await generateFromState(state, { route: channelRoute });
  const { info, problems } = await checkPdf(result.bytes, state);
  assert.deepEqual(problems, []);
  const squash = (s: string) => s.replace(/\s+/gu, '');
  const t = makeT(lang);
  const summary = squash(info.pages[1].text);
  assert.ok(summary.includes(squash(t('workflow.value.title'))));
  for (const key of ['problem', 'change', 'owner', 'metric', 'safeguard'] as const) {
    assert.ok(summary.includes(squash(t(`workflow.value.${key}`) + memory.workflowValue[key])), key);
  }
  const steps = info.pages.find(p => squash(p.text).includes(squash(wt(lang, 'steps.heading'))));
  assert.ok(steps && squash(steps.text).includes(squash(rationale)));
  assert.ok(!squash(info.text).includes(squash(t('workflow.value.saved'))), 'exclude private pilot calculations');
});
