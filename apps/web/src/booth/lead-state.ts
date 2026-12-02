import type { SessionRecord } from '../store/types.ts';

export type LeadPhase = 'hidden' | 'prompt' | 'minimized' | 'form' | 'sending' | 'sent';
export type LeadEvent = 'diagram' | 'open' | 'close' | 'send' | 'success' | 'failure' | 'reset';

export function leadTransition(phase: LeadPhase, event: LeadEvent, hasLead = false): LeadPhase {
  if (event === 'reset') return 'hidden';
  if (event === 'diagram') return phase === 'hidden' ? 'prompt' : phase;
  if (event === 'open' && phase !== 'hidden' && phase !== 'sending') return 'form';
  if (event === 'close') return hasLead ? 'sent' : phase === 'hidden' ? 'hidden' : 'minimized';
  if (event === 'send' && phase === 'form') return 'sending';
  if (event === 'success') return 'sent';
  if (event === 'failure' && phase === 'sending') return 'form';
  return phase;
}

export function hasLeadDiagram(session: SessionRecord): boolean {
  return session.revisions.some(r => r.status === 'done') &&
    (Object.keys(session.memory.graph.nodes).length > 0 || Object.keys(session.memory.workflow?.nodes ?? {}).length > 0);
}
