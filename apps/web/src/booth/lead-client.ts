import { BOOTH_LEADS_PATH } from '@ali/core/booth.ts';
import type { LeadContact, LeadCreateResponse } from '@ali/core/booth.ts';
import type { Lang } from '../i18n/t.ts';
import type { SessionRecord } from '../store/types.ts';
import { contactError, createLeadRequest, requestSizeError, updateLeadRequest } from './lead-request.ts';
import { hasLeadDiagram, leadTransition, type LeadEvent, type LeadPhase } from './lead-state.ts';
import { createUpdateScheduler, stopsLeadUpdates, type Timers } from './scheduler.ts';

export interface LeadState {
  phase: LeadPhase;
  sending: boolean;
  sent: boolean;
  stopped: boolean;
  error: { kind: 'field'; field: string } | { kind: 'retry' | 'closed' | 'locked' } | null;
}

/** Visit-owned credentials stay in memory. Reset aborts requests and invalidates every late response. */
export function createLeadClient(env: Timers & {
  session(): SessionRecord;
  lang(): Lang;
  fetchImpl?: typeof fetch;
  locked(): void;
}) {
  const initial = (): LeadState => ({ phase: 'hidden', sending: false, sent: false, stopped: false, error: null });
  let state = initial();
  const listeners = new Set<() => void>();
  let credentials: LeadCreateResponse | null = null;
  let request: AbortController | null = null;
  let generation = 0;
  const set = (patch: Partial<LeadState>) => { state = { ...state, ...patch }; listeners.forEach(fn => fn()); };
  const event = (event: LeadEvent) => set({ phase: leadTransition(state.phase, event, state.sent) });
  const post = (url: string, body: unknown, signal: AbortSignal) => (env.fetchImpl ?? fetch)(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal,
  });
  async function errorFrom(response: Response): Promise<LeadState['error']> {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) return { kind: 'locked' };
    if (stopsLeadUpdates(response.status)) return { kind: 'closed' };
    if (response.status === 400) return { kind: 'field', field: typeof data.field === 'string' ? data.field.replace(/^contact\./, '').replace(/^consent\..*/, 'consent') : 'contact' };
    return { kind: 'retry' };
  }
  const scheduler = createUpdateScheduler<SessionRecord>(env, async (session, signal) => {
    if (!credentials) return 410;
    const run = generation;
    const response = await post(BOOTH_LEADS_PATH + '/' + credentials.id, updateLeadRequest(session, credentials.token), signal);
    if (run !== generation || signal.aborted) return response.status;
    if (!response.ok) {
      const error = await errorFrom(response);
      if (run !== generation || signal.aborted) return response.status;
      if (stopsLeadUpdates(response.status)) set({ stopped: true, error });
      if (response.status === 401) { scheduler.stop(); set({ stopped: true, error }); env.locked(); }
      set({ error });
    } else if (state.error?.kind === 'retry') set({ error: null });
    return response.status;
  });
  return {
    getState: () => state,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    commit(session: SessionRecord) {
      if (hasLeadDiagram(session)) event('diagram');
      if (credentials && !state.sending) scheduler.schedule(session);
    },
    open() { event('open'); },
    close() { event('close'); },
    async submit(contact: LeadContact, accepted: boolean, marketing: boolean): Promise<void> {
      if (state.sending) return;
      if (state.stopped) { set({ error: { kind: 'closed' } }); return; }
      const field = contactError(contact, accepted);
      if (field) { set({ error: { kind: 'field', field } }); return; }
      const session = env.session();
      const body = credentials ? updateLeadRequest(session, credentials.token, contact) : createLeadRequest(session, contact, env.lang(), marketing);
      const size = requestSizeError(body);
      if (size) { set({ error: { kind: 'field', field: size } }); return; }
      // A correction supersedes pending snapshots and aborts the old request before sending the new details.
      scheduler.stop();
      const mine = new AbortController();
      const run = generation;
      request = mine;
      set({ phase: 'sending', sending: true, error: null });
      try {
        const response = await post(credentials ? BOOTH_LEADS_PATH + '/' + credentials.id : BOOTH_LEADS_PATH, body, mine.signal);
        if (run !== generation) return;
        if (!response.ok) {
          const error = await errorFrom(response);
          if (run !== generation) return;
          set({ error, stopped: stopsLeadUpdates(response.status) || response.status === 401 });
          if (response.status === 401) env.locked();
          event('failure');
          return;
        }
        if (!credentials) {
          const result = await response.json();
          if (run !== generation) return;
          if (!/^l_[a-f0-9]{16}$/.test(result.id) || typeof result.token !== 'string' || !result.token) throw new Error('Invalid lead response');
          credentials = result;
        }
        set({ sent: true, error: null });
        event('success');
      } catch {
        if (run !== generation) return;
        set({ error: { kind: 'retry' } });
        event('failure');
      } finally {
        if (run === generation) {
          request = null;
          set({ sending: false });
          if (!state.stopped) {
            scheduler.reset();
            if (credentials && env.session() !== session) scheduler.schedule(env.session());
          }
        }
      }
    },
    reset() {
      generation++;
      request?.abort();
      request = null;
      scheduler.reset();
      credentials = null;
      state = initial();
      listeners.forEach(fn => fn());
    },
    dispose() { generation++; request?.abort(); scheduler.stop(); listeners.clear(); },
  };
}
export type LeadClient = ReturnType<typeof createLeadClient>;
