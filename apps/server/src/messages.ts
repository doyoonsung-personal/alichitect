// User-facing copy for fatal codes and status lines, in English, Korean, Chinese and Japanese. The server picks the language of
// the user's message (detectReplyLanguage); the web app may localize by code instead. First drafts by Qwen
// (tools/qwen/ask.ts), reviewed and corrected by hand: content-filtered, network, first-byte-timeout, total-timeout (ko).
// Nothing here names a model vendor, a backup model or the content filter's second pass: the owner's decision is that
// a browser never learns who finished a turn.
import { detectReplyLanguage } from '../../../packages/core/src/prompt.ts';
import type { StatusCode } from '../../../packages/core/src/llm.ts';
import type { DraftProposalResult } from '../../../packages/core/src/proposal.ts';
import type { ProposalEvent } from '../../../packages/core/src/types.ts';

import { type Lang, type ClassicLang, LANGUAGE_NAMES, LANGS } from '../../../packages/core/src/languages.ts';
import localized from './locales.json' with { type: 'json' };
export type { Lang };
type Copy = Record<Lang, string>;

/** Preserve the wire codes. The locale files cover the same codes as the original four translations. */
function copies<K extends string>(base: Record<K, Record<ClassicLang, string>>,
  more: Record<Exclude<Lang, ClassicLang>, Record<K, string>>): Record<K, Copy> {
  const all = {} as Record<K, Copy>;
  for (const key of Object.keys(base) as K[]) {
    const row = { ...base[key] } as Copy;
    for (const lang of Object.keys(more) as (keyof typeof more)[]) row[lang] = more[lang][key];
    all[key] = row;
  }
  return all;
}

export const FATAL_COPY: Record<string, Copy> = copies({
  'memory-budget': {
    en: 'Conversation memory is full. Shorten the documents or retry. Your diagram is unchanged.',
    ko: '대화 메모리가 가득 찼습니다. 문서를 줄이거나 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '对话记忆已满。请缩短文档或重试。您的架构图未更改。',
    ja: '会話メモリーが満杯です。ドキュメントを短くするか、再試行してください。構成図は変更されていません。',
  },
  'content-filtered': {
    en: "The model provider's content filter declined this request. Rephrase it and try again. Your diagram is unchanged.",
    ko: '모델 제공업체의 콘텐츠 필터가 이 요청을 거부했습니다. 표현을 바꿔 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '模型服务商的内容过滤拒绝了此请求。请换个说法重试。您的架构图未更改。',
    ja: 'モデルプロバイダーのコンテンツフィルターがこのリクエストを拒否しました。表現を変えてもう一度お試しください。構成図は変更されていません。',
  },
  // A turn the content filter stopped and the second pass could not finish. 'request-limit': a spending cap stopped the
  // second pass from starting. 'not-completed': it was not started (too little time left, or the cap check failed) or
  // it was asked and could not answer. The words say neither who the second pass is nor why it ran.
  'request-limit': {
    en: "This request couldn't be completed. Rephrase it and try again, or try again tomorrow. Your diagram is unchanged.",
    ko: '이 요청을 완료하지 못했습니다. 표현을 바꿔 다시 시도하거나 내일 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '无法完成此请求。请换个说法重试，或明天再试。您的架构图未更改。',
    ja: 'リクエストを完了できませんでした。表現を変えてもう一度お試しください。または、明日再試行してください。構成図は変更されていません。',
  },
  'not-completed': {
    en: "This request couldn't be completed. Rephrase it and try again. Your diagram is unchanged.",
    ko: '이 요청을 완료하지 못했습니다. 표현을 바꿔 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '无法完成此请求。请换个说法重试。您的架构图未更改。',
    ja: 'リクエストを完了できませんでした。表現を変えてもう一度お試しください。構成図は変更されていません。',
  },
  auth: {
    en: 'The server key was rejected. The person running the server must check it. Your diagram is unchanged.',
    ko: '서버 키가 거부되었습니다. 서버 관리자가 키를 확인해야 합니다. 다이어그램은 변경되지 않았습니다.',
    zh: '服务器密钥被拒绝。请服务器管理员检查密钥。您的架构图未更改。',
    ja: 'サーバーキーが拒否されました。サーバーの管理者がキーを確認する必要があります。構成図は変更されていません。',
  },
  'no-key': {
    en: 'No server key was set. The person running the server must add one and restart. Your diagram is unchanged.',
    ko: '서버 키가 설정되지 않았습니다. 서버 관리자가 키를 추가하고 다시 시작해야 합니다. 다이어그램은 변경되지 않았습니다.',
    zh: '未设置服务器密钥。请服务器管理员添加密钥并重启。您的架构图未更改。',
    ja: 'サーバーキーが設定されていません。サーバーの管理者がキーを追加して再起動する必要があります。構成図は変更されていません。',
  },
  'rate-limited': {
    en: 'Too many requests right now. Please try again in a moment. Your diagram is unchanged.',
    ko: '현재 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '当前请求过多。请稍后再试。您的架构图未更改。',
    ja: '現在リクエストが多すぎます。しばらくしてからもう一度お試しください。構成図は変更されていません。',
  },
  'server-error': {
    en: 'A temporary problem occurred. Please try again. Your diagram is unchanged.',
    ko: '일시적인 문제가 발생했습니다. 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '出现临时问题。请重试。您的架构图未更改。',
    ja: '一時的な問題が発生しました。もう一度お試しください。構成図は変更されていません。',
  },
  network: {
    en: 'The server could not reach the model provider. Check the network connection and try again. Your diagram is unchanged.',
    ko: '서버가 모델 제공업체에 연결할 수 없습니다. 네트워크 연결을 확인하고 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '服务器无法连接模型服务商。请检查网络连接后重试。您的架构图未更改。',
    ja: 'サーバーがモデルプロバイダーに接続できませんでした。ネットワーク接続を確認して、もう一度お試しください。構成図は変更されていません。',
  },
  'first-byte-timeout': {
    en: 'The model did not start answering in time, even after a second try. Please try again. Your diagram is unchanged.',
    ko: '다시 시도했지만 응답이 제때 시작되지 않았습니다. 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '模型未能及时开始响应，重试后仍是如此。请重试。您的架构图未更改。',
    ja: '再試行しても応答が時間内に始まりませんでした。もう一度お試しください。構成図は変更されていません。',
  },
  'idle-timeout': {
    en: 'The response stopped partway through. Please try again. Your diagram is unchanged.',
    ko: '응답이 중간에 중단되었습니다. 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '响应中途停止。请重试。您的架构图未更改。',
    ja: '応答が途中で停止しました。もう一度お試しください。構成図は変更されていません。',
  },
  'total-timeout': {
    en: 'The response took too long. Try a smaller request or try again. Your diagram is unchanged.',
    ko: '응답에 시간이 너무 오래 걸렸습니다. 더 작은 요청으로 시도하거나 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '响应时间过长。请尝试更简单的请求或重试。您的架构图未更改。',
    ja: '応答に時間がかかりすぎました。リクエストを小さくするか、もう一度お試しください。構成図は変更されていません。',
  },
  'turn-timeout': {
    en: 'This turn took too long and was stopped. Please try again. Your diagram is unchanged.',
    ko: '작업 시간이 초과되어 중단되었습니다. 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '本次操作超时已停止。请重试。您的架构图未更改。',
    ja: '処理に時間がかかりすぎたため停止しました。もう一度お試しください。構成図は変更されていません。',
  },
  'empty-reply': {
    en: 'The model returned no diagram changes. Please try again or rephrase your request. Your diagram is unchanged.',
    ko: '모델이 다이어그램 변경 사항을 반환하지 않았습니다. 다시 시도하거나 요청을 다른 표현으로 바꿔 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '模型没有返回任何图表更改。请重试或换个说法。您的架构图未更改。',
    ja: 'モデルから構成図の変更が返されませんでした。もう一度お試しいただくか、依頼の表現を変えてください。構成図は変更されていません。',
  },
  'unexpected-reasoning': {
    en: 'The response was not in the expected format. Please try again. Your diagram is unchanged.',
    ko: '응답 형식이 예상과 다릅니다. 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '响应格式不符合预期。请重试。您的架构图未更改。',
    ja: '応答の形式が想定と異なります。もう一度お試しください。構成図は変更されていません。',
  },
  'stream-error': {
    en: 'An error occurred while generating the response. Please try again. Your diagram is unchanged.',
    ko: '응답 중 오류가 발생했습니다. 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '响应时发生错误。请重试。您的架构图未更改。',
    ja: '応答中にエラーが発生しました。もう一度お試しください。構成図は変更されていません。',
  },
  'session-busy': {
    en: 'This session is still working on the previous message. Please wait for it to finish.',
    ko: '이전 메시지를 아직 처리 중입니다. 완료될 때까지 기다려 주세요.',
    zh: '仍在处理上一条消息。请等待完成。',
    ja: 'このチャットは前のメッセージをまだ処理中です。完了するまでお待ちください。',
  },
  'server-busy': {
    en: 'The server is handling too many requests. Please try again in a few seconds. Your diagram is unchanged.',
    ko: '서버가 너무 많은 요청을 처리 중입니다. 몇 초 후에 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '服务器正在处理过多请求。请几秒后重试。您的架构图未更改。',
    ja: 'サーバーが処理中のリクエストが多すぎます。数秒後にもう一度お試しください。構成図は変更されていません。',
  },
  internal: {
    en: 'Something went wrong on the server. Please try again. Your diagram is unchanged.',
    ko: '서버에 문제가 발생했습니다. 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '服务器出现问题。请重试。您的架构图未更改。',
    ja: 'サーバーで問題が発生しました。もう一度お試しください。構成図は変更されていません。',
  },
  unknown: {
    en: 'The request could not be completed. Please try again. Your diagram is unchanged.',
    ko: '요청을 완료할 수 없습니다. 다시 시도해 주세요. 다이어그램은 변경되지 않았습니다.',
    zh: '请求无法完成。请重试。您的架构图未更改。',
    ja: 'リクエストを完了できませんでした。もう一度お試しください。構成図は変更されていません。',
  },
}, localized.FATAL_COPY);

export const STATUS_COPY: Record<StatusCode, Copy> = copies({
  fallback: { en: 'Taking longer than usual. Trying another way…', ko: '평소보다 오래 걸려 다른 방법으로 시도하는 중…', zh: '耗时比平时长，正在换一种方式重试…', ja: '通常より時間がかかっているため、別の方法で試行中…' },
  retry: { en: 'Trying again…', ko: '다시 시도하는 중…', zh: '正在重试…', ja: '再試行中…' },
  continue: { en: 'Continuing the answer…', ko: '응답을 이어가는 중…', zh: '正在继续回答…', ja: '回答を続けています…' },
  repair: { en: 'Fixing the diagram…', ko: '다이어그램을 수정하는 중…', zh: '正在修复图表…', ja: '構成図を修正中…' },
  summary: { en: 'Summarizing older messages…', ko: '이전 메시지를 요약하는 중…', zh: '正在总结旧消息…', ja: '古いメッセージを要約中…' },
  // The second pass that completes an answer the content filter stopped: one calm line for all of it.
  finish: { en: 'Finishing the diagram…', ko: '다이어그램을 마무리하는 중…', zh: '正在完成图表…', ja: '構成図を仕上げ中…' },
}, localized.STATUS_COPY);

/** A chosen UI language takes precedence. Older clients may supply only their message. */
export function langOf(text: string, preferred?: Lang): Lang {
  if (preferred) return preferred;
  const found = detectReplyLanguage(text);
  if (found === 'Chinese') return 'zh';
  return LANGS.find(code => LANGUAGE_NAMES[code] === found) ?? 'en';
}

/** The fatal message for a code (http-4xx and other unlisted codes fall back to 'unknown'). */
export function fatalMessage(code: string, lang: Lang): string {
  return (FATAL_COPY[code] ?? FATAL_COPY.unknown)[lang];
}

/** The status line for a code. */
export function statusMessage(code: StatusCode, lang: Lang): string {
  return STATUS_COPY[code][lang];
}

/* ---------- POST /api/proposal ---------- */

export type ProposalFatal = 'content-filtered' | 'draft-timeout' | 'draft-failed' | 'internal';

export const PROPOSAL_FATAL_COPY: Record<ProposalFatal, Copy> = copies({
  // the content filter stopped the draft and the second pass could not finish it; the words say neither
  'content-filtered': {
    en: 'This proposal could not be written automatically. You can still download the basic version.',
    ko: '이 제안서는 자동으로 작성하지 못했습니다. 기본 버전은 계속 다운로드할 수 있습니다.',
    zh: '无法自动撰写此提案。您仍可下载基础版。',
    ja: 'この提案書は自動で作成できませんでした。基本版は引き続きダウンロードできます。',
  },
  'draft-timeout': {
    en: 'Writing the proposal took too long and was stopped. Try again, or download the basic version.',
    ko: '제안서 작성 시간이 초과되어 중단되었습니다. 다시 시도하거나 기본 버전을 다운로드해 주세요.',
    zh: '撰写提案耗时过长，已停止。请重试或下载基础版。',
    ja: '提案書の作成に時間がかかりすぎたため停止しました。再試行するか、基本版をダウンロードしてください。',
  },
  'draft-failed': {
    en: 'The proposal could not be written this time. Try again, or download the basic version.',
    ko: '이번에는 제안서를 작성하지 못했습니다. 다시 시도하거나 기본 버전을 다운로드해 주세요.',
    zh: '本次未能撰写提案。请重试或下载基础版。',
    ja: '今回は提案書を作成できませんでした。再試行するか、基本版をダウンロードしてください。',
  },
  internal: {
    en: 'Something went wrong while writing the proposal. Try again, or download the basic version.',
    ko: '제안서 작성 중 문제가 발생했습니다. 다시 시도하거나 기본 버전을 다운로드해 주세요.',
    zh: '撰写提案时出现问题。请重试或下载基础版。',
    ja: '提案書の作成中に問題が発生しました。再試行するか、基本版をダウンロードしてください。',
  },
}, localized.PROPOSAL_FATAL_COPY);

/** 'finish' also covers the second pass after the content filter: one calm line, as for turns. */
export const PROPOSAL_STATUS_COPY: Record<'retry' | 'finish', Copy> = copies({
  retry: { en: 'Taking longer than usual. Trying again…', ko: '평소보다 오래 걸려 다시 시도하는 중…', zh: '耗时比平时长，正在重试…', ja: '通常より時間がかかっているため、再試行中…' },
  finish: { en: 'Still writing the proposal…', ko: '제안서를 계속 작성하는 중…', zh: '仍在撰写提案…', ja: '提案書を引き続き作成中…' },
}, localized.PROPOSAL_STATUS_COPY);

export function proposalStatusEvent(code: 'retry' | 'finish', lang: Lang): ProposalEvent {
  return { type: 'status', code, text: PROPOSAL_STATUS_COPY[code][lang] };
}

export function proposalFatalEvent(code: ProposalFatal, lang: Lang): ProposalEvent {
  return { type: 'fatal', code, message: PROPOSAL_FATAL_COPY[code][lang], retryable: code !== 'content-filtered' };
}

/**
 * The last line of a draft's stream: 'done' with the draft, or the fatal for how it failed. An abort is a timeout when
 * the deadline fired and nothing when the browser left (no one reads the line). The draft's own error text is never
 * sent: it stays in the logs.
 */
export function proposalEndEvent(r: Pick<DraftProposalResult, 'outcome' | 'draft' | 'error'>, x: { deadlineHit: boolean; clientGone: boolean }, lang: Lang): ProposalEvent | null {
  if (r.outcome === 'done' && r.draft) return { type: 'done', draft: r.draft };
  if (r.outcome === 'aborted' || (r.outcome === 'done' && !r.draft)) return x.deadlineHit && !x.clientGone ? proposalFatalEvent('draft-timeout', lang) : x.clientGone ? null : proposalFatalEvent('draft-failed', lang);
  const code = r.error?.code;
  return proposalFatalEvent(code === 'content-filtered' ? 'content-filtered' : code === 'timeout' ? 'draft-timeout' : 'draft-failed', lang);
}
