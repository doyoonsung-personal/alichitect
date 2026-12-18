import type { ProposalAudience, ProposalDraft, SessionMemory, TurnMode } from '../../../packages/core/src/types.ts';

export interface PdfDesign {
  designId: string; revision: number; updatedAt: number; summary: string;
  mode: TurnMode; memory: SessionMemory;
}
export interface PdfOptions {
  title?: string; customer?: string; lang: ProposalDraft['lang']; draft?: ProposalDraft;
  audience?: ProposalAudience;
}
export type RenderProposal = (design: PdfDesign, options: PdfOptions, asset: (path: string) => Promise<Response>)
  => Promise<{ bytes: Uint8Array; fileName: string }>;
