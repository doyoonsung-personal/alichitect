import type { Env, ExecutionContextLike } from './env.ts';
import { proposalDeadlineMs } from './env.ts';
import { userById, type UserRow } from './db.ts';
import { encodeSessionRequest } from '../../../packages/core/src/session-transport.ts';
import { isLang, type Lang } from '../../../packages/core/src/languages.ts';
import { proposalFileName } from '../../web/src/export/filename.ts';
import { proposalTitle } from '../../web/src/export/strings.ts';
import type { ProposalEvent } from '../../../packages/core/src/types.ts';
import { handleProposal } from './proposal.ts';
import type { PdfDesign, PdfOptions } from './mcp-pdf-types.ts';
import { DesignError, latestDesign, openedDesign } from './mcp-designs.ts';
import { sha256Hex } from './crypto.ts';
import { escapeHtml, html, json } from './http.ts';

const PDF_STATUS: Record<Lang, readonly [string, string, string]> = {
  ja: ['提案書を作成中', 'このページで進捗を自動確認し、完成すると PDF をダウンロードします。', '提案書を完成できませんでした。エージェントに再試行を依頼してください。'],
  en: ['Preparing your proposal', 'This page checks automatically and downloads the PDF when it is ready.', 'The proposal could not be completed. Ask your agent to retry.'],
  ko: ['제안서를 작성하고 있습니다', '이 페이지에서 진행 상태를 확인하고 완성된 PDF를 자동으로 다운로드합니다.', '제안서를 완성하지 못했습니다. 에이전트에 다시 요청해 주세요.'],
  zh: ['正在撰写提案', '本页会自动检查进度，完成后下载 PDF。', '提案未能完成。请让智能体重试。'],
  hi: ['प्रस्ताव तैयार हो रहा है', 'यह पेज अपने आप स्थिति जाँचता है और तैयार होने पर PDF डाउनलोड करता है।', 'प्रस्ताव तैयार नहीं हो सका। अपने एजेंट से फिर कोशिश करने को कहें।'],
  es: ['Preparando tu propuesta', 'Esta página comprueba el estado y descarga el PDF cuando está listo.', 'No se pudo completar la propuesta. Pídele a tu agente que lo intente de nuevo.'],
  fr: ['Préparation de la proposition', 'Cette page vérifie automatiquement l’état et télécharge le PDF dès qu’il est prêt.', 'La proposition n’a pas pu être finalisée. Demandez à votre agent de réessayer.'],
  bn: ['প্রস্তাব তৈরি হচ্ছে', 'এই পৃষ্ঠা নিজে থেকেই অগ্রগতি দেখে এবং PDF প্রস্তুত হলে ডাউনলোড করে।', 'প্রস্তাবটি তৈরি করা যায়নি। আপনার এজেন্টকে আবার চেষ্টা করতে বলুন।'],
  pt: ['Preparando a proposta', 'Esta página verifica o progresso automaticamente e baixa o PDF quando ele estiver pronto.', 'Não foi possível concluir a proposta. Peça ao seu agente para tentar novamente.'],
  id: ['Menyiapkan proposal', 'Halaman ini memeriksa status secara otomatis dan mengunduh PDF saat siap.', 'Proposal belum dapat diselesaikan. Minta agen Anda untuk mencoba lagi.'],
  ru: ['Подготовка предложения', 'Страница автоматически проверяет статус и скачивает PDF, когда он готов.', 'Не удалось подготовить предложение. Попросите агента повторить попытку.'],
  de: ['Vorschlag wird vorbereitet', 'Diese Seite prüft den Status und lädt die PDF-Datei automatisch herunter, sobald sie fertig ist.', 'Der Vorschlag konnte nicht abgeschlossen werden. Bitten Sie Ihren Agenten, es erneut zu versuchen.'],
  pcm: ['We dey prepare your proposal', 'Dis page go check di progress by itself and download di PDF when e ready.', 'We no fit complete di proposal. Ask your agent make e try again.'],
  mr: ['प्रस्ताव तयार होत आहे', 'हे पृष्ठ प्रगती आपोआप तपासते आणि PDF तयार झाल्यावर डाउनलोड करते.', 'प्रस्ताव पूर्ण होऊ शकला नाही. एजंटला पुन्हा प्रयत्न करण्यास सांगा.'],
  vi: ['Đang chuẩn bị đề xuất', 'Trang này tự động kiểm tra tiến độ và tải PDF xuống khi tệp sẵn sàng.', 'Không thể hoàn thành đề xuất. Hãy yêu cầu trợ lý của bạn thử lại.'],
  te: ['ప్రతిపాదన సిద్ధమవుతోంది', 'ఈ పేజీ పురోగతిని స్వయంచాలకంగా తనిఖీ చేసి సిద్ధమైనప్పుడు PDFను డౌన్‌లోడ్ చేస్తుంది.', 'ప్రతిపాదనను పూర్తి చేయలేకపోయాం. మళ్లీ ప్రయత్నించమని మీ ఏజెంట్‌ను అడగండి.'],
};

async function render(env: Env, design: PdfDesign, options: PdfOptions) {
  const { renderProposal } = await import('../build/pdf/renderer.js');
  return renderProposal(design, { ...options, title: proposalTitle(options.lang, options.title) }, async path => {
    const response = await env.ASSETS.fetch(new Request(env.ALLOWED_ORIGIN + path));
    if (!response.ok) throw Error('PDF asset unavailable');
    return response;
  });
}

async function writeHandoff(env: Env, ctx: ExecutionContextLike, user: UserRow, design: PdfDesign, options: PdfOptions) {
  const request = new Request(env.ALLOWED_ORIGIN + '/api/proposal', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: encodeSessionRequest({ sessionId: design.designId, lang: options.lang, title: Array.from(proposalTitle(options.lang, options.title)).slice(0, 160).join(''),
      customer: Array.from(options.customer || '').slice(0, 80).join(''), audience: options.audience ?? 'client', memory: design.memory,
      editorialNotes: options.draft ? Array.from(JSON.stringify(options.draft)).slice(0, 12000).join('') : undefined }) });
  const response = await handleProposal(request, env, ctx, user);
  for (const line of (await response.text()).trim().split('\n')) {
    const event = JSON.parse(line) as ProposalEvent;
    if (event.type === 'fatal') {
      if (event.code === 'user-busy') return null;
      throw new DesignError(event.message);
    }
    if (event.type === 'done') return { ...options, draft: event.draft };
  }
  throw new DesignError('The proposal writer did not finish. Retry this export.');
}

export async function exportPdf(env: Env, user: UserRow, designId: string, revision: number, options: PdfOptions, includeFile: boolean, retryFailed: boolean) {
  const owner = user.id;
  // Audience and writing version are part of the identity: an internal brief must never reuse a client PDF.
  options = { ...options, audience: options.audience ?? 'client' };
  const id = await sha256Hex(JSON.stringify(['audience-proposal-v5-design-rationale', owner, designId, revision, options]));
  let row = await latestDesign(env.DB, owner, designId);
  if (!row) throw new DesignError('Design not found for this account.');
  if (row.revision !== revision) {
    // An existing export can finish and be collected even if the customer has since refined the design.
    row = await env.DB.prepare(`SELECT r.* FROM mcp_pdf_exports p JOIN mcp_revisions r
      ON r.user_id=p.user_id AND r.design_id=p.design_id AND r.revision=p.revision AND r.status='done'
      WHERE p.id=? AND p.user_id=?`).bind(id, owner).first<typeof row>();
    if (!row) throw new DesignError('The design revision changed. Use get_design before starting a new export.');
  }
  const design = openedDesign(row);
  const url = env.ALLOWED_ORIGIN + '/account/proposals/' + id + '.pdf';
  await env.DB.prepare(`INSERT INTO mcp_pdf_exports(id,user_id,design_id,revision,options,writing_since)
    VALUES (?,?,?,?,?,0) ON CONFLICT DO NOTHING`).bind(id, owner, designId, revision, JSON.stringify(options)).run();
  if (retryFailed) await env.DB.prepare(`UPDATE OR IGNORE mcp_pdf_exports SET writing_since=0,write_error=NULL
    WHERE id=? AND user_id=? AND write_error IS NOT NULL`).bind(id, owner).run();
  const job = await env.DB.prepare('SELECT options,writing_since,write_error FROM mcp_pdf_exports WHERE id=? AND user_id=?')
    .bind(id, owner).first<{ options: string; writing_since: number | null; write_error: string | null }>();
  if (!job) throw new DesignError('Another proposal is being prepared for this account. Retry after it finishes.');
  if (job.write_error) throw new DesignError(job.write_error + ' Set retryFailed=true to request a new writing pass.');
  if (job.writing_since !== null) {
    const pending = { designId, revision, audience: options.audience, url, status: 'preparing', retryAfterSeconds: 60 };
    return { content: [{ type: 'text' as const, text: JSON.stringify(pending) }], structuredContent: pending };
  }
  const rendered = includeFile ? await render(env, design, JSON.parse(job.options)) : null;
  const title = proposalTitle(options.lang, options.title);
  const date = new Date(design.updatedAt).toISOString().slice(0, 10);
  const fileName = rendered?.fileName ?? proposalFileName(title, date).replace(/\.pdf$/, `-${options.audience}.pdf`);
  const metadata = { designId, revision, audience: options.audience, url, status: 'ready', fileName, mimeType: 'application/pdf' };
  const text = { type: 'text' as const, text: JSON.stringify(metadata) };
  if (!rendered) return { content: [text], structuredContent: metadata };
  const { bytes } = rendered;
  // Encode in bounded chunks to avoid exceeding the JavaScript argument limit.
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { content: [text, { type: 'resource' as const, resource: { uri: url, mimeType: 'application/pdf', blob: btoa(binary) } }], structuredContent: metadata };
}

/** Cron owns the long model call even if the IDE has disconnected. Only the winner of the D1 claim spends a turn. */
export async function processPdfQueue(env: Env, ctx: ExecutionContextLike) {
  const now = Date.now();
  await env.DB.prepare(`UPDATE mcp_pdf_exports SET writing_since=NULL,write_error='The writing pass was interrupted.'
    WHERE writing_since>0 AND writing_since<?`).bind(now - proposalDeadlineMs(env) - 60_000).run();
  const jobs = await env.DB.prepare(`SELECT p.id,p.user_id,p.options,r.* FROM mcp_pdf_exports p JOIN mcp_revisions r
    ON r.user_id=p.user_id AND r.design_id=p.design_id AND r.revision=p.revision AND r.status='done'
    WHERE p.writing_since=0 ORDER BY p.rowid LIMIT 4`).all<NonNullable<Awaited<ReturnType<typeof latestDesign>>> & { id: string; user_id: string; options: string }>();
  await Promise.all(jobs.results.map(async job => {
    const lease = await env.DB.prepare('UPDATE mcp_pdf_exports SET writing_since=? WHERE id=? AND writing_since=0').bind(now, job.id).run();
    if (!lease.meta.changes) return;
    try {
      const user = await userById(env.DB, job.user_id);
      if (user?.status !== 'approved') throw new DesignError('Account access is no longer approved.');
      const options = await writeHandoff(env, ctx, user, openedDesign(job), JSON.parse(job.options));
      if (!options) {
        await env.DB.prepare('UPDATE mcp_pdf_exports SET writing_since=0 WHERE id=? AND writing_since=?').bind(job.id, now).run();
        return;
      }
      await env.DB.prepare('UPDATE mcp_pdf_exports SET options=?,writing_since=NULL WHERE id=? AND writing_since=?')
        .bind(JSON.stringify(options), job.id, now).run();
    } catch (error) {
      const message = error instanceof DesignError ? error.message : 'The proposal writer could not finish.';
      await env.DB.prepare('UPDATE mcp_pdf_exports SET writing_since=NULL,write_error=? WHERE id=? AND writing_since=?')
        .bind(message, job.id, now).run();
    }
  }));
}

export async function downloadPdf(env: Env, owner: string, id: string): Promise<Response> {
  // Later design edits must never silently replace the revision that was exported.
  const row = await env.DB.prepare(`SELECT r.*, p.options,p.writing_since,p.write_error FROM mcp_pdf_exports p JOIN mcp_revisions r
    ON r.user_id=p.user_id AND r.design_id=p.design_id AND r.revision=p.revision AND r.status='done'
    WHERE p.id=? AND p.user_id=?`).bind(id, owner).first<NonNullable<Awaited<ReturnType<typeof latestDesign>>> & { options: string; writing_since: number | null; write_error: string | null }>();
  if (!row) return json(404, { error: 'pdf-not-found' });
  const options = JSON.parse(row.options) as PdfOptions;
  if (row.writing_since !== null || row.write_error) {
    const lang = isLang(options.lang) ? options.lang : 'en';
    const status = PDF_STATUS[lang];
    const title = row.write_error ? status[2] : status[0];
    return html(row.write_error ? 503 : 202, `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>${escapeHtml(title)}</title><link rel="stylesheet" href="/_auth/pages.css"></head>
      <body class="page page--centre"><main class="centre"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(row.write_error || status[1])}</p></main></body></html>`,
      row.write_error ? [] : [['Refresh','15'], ['Retry-After','15']]);
  }
  const { bytes, fileName } = await render(env, openedDesign(row), options);
  const encoded = encodeURIComponent(fileName).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16));
  return new Response(new Blob([bytes as BlobPart]), { headers: {
    'Content-Type': 'application/pdf', 'Content-Disposition': "attachment; filename=\"proposal.pdf\"; filename*=UTF-8''" + encoded,
    'Cache-Control': 'private, no-store',
  } });
}
