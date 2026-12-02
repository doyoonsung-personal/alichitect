import { useEffect, useId, useRef, useState } from 'react';
import { useController, useStore, useT } from '../store/react.tsx';
import { createIdleReset } from './idle.ts';
import { BoothDialog } from './Dialog.tsx';
import './booth.css';

export function BoothIdle() {
  const store = useStore();
  const controller = useController();
  const { t } = useT();
  const [seconds, setSeconds] = useState<number | null>(null);
  const monitor = useRef<ReturnType<typeof createIdleReset> | null>(null);
  const id = useId();
  useEffect(() => {
    const idle = createIdleReset({ now: Date.now, setTimeout: (fn, ms) => window.setTimeout(fn, ms),
      clearTimeout: h => window.clearTimeout(h as number), show: setSeconds, reset: controller.newSession });
    monitor.current = idle;
    const context = () => {
      const s = store.getState();
      const draft = [...document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('.landing textarea, .landing input[type="text"]')].some(el => !!el.value.trim());
      idle.context({ active: s.view === 'working' || draft || !!s.ui.composerDraft?.text.trim(), busy: !!s.work || controller.lead.getState().sending });
    };
    let mounted = true;
    const activity = () => {
      context(); idle.activity();
      // Example/discovery buttons fill local React drafts after the input event finishes.
      queueMicrotask(() => { if (mounted) context(); });
    };
    const events = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel', 'input', 'click', 'change'] as const;
    for (const event of events) document.addEventListener(event, activity, { passive: true });
    const offStore = store.subscribe(context);
    const offLead = controller.lead.subscribe(context);
    context();
    return () => {
      mounted = false;
      idle.dispose();
      offStore(); offLead();
      for (const event of events) document.removeEventListener(event, activity);
      monitor.current = null;
    };
  }, [store, controller]);
  if (seconds === null) return null;
  return <BoothDialog titleId={id} className="booth-dialog--idle" close={() => monitor.current?.activity()}>
    <h2 id={id}>{t('booth.idleTitle')}</h2>
    <p>{t('booth.idleBody', { n: seconds })}</p>
    <button type="button" data-initial-focus className="btn btn--primary" onClick={() => monitor.current?.activity()}>{t('booth.stillHere')}</button>
  </BoothDialog>;
}
