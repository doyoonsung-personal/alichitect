import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Native modal semantics keep the background inert and trap focus, including a long, scrollable form. The dialog is
 * portalled to <body> and focus never scrolls: inside the stage (an overflow:hidden box taller than its view, with the
 * products panel below), focusing a field scrolled the whole diagram column out of place.
 */
export function BoothDialog(p: { titleId: string; children: ReactNode; close(): void; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const origin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = ref.current!;
    dialog.showModal();
    (dialog.querySelector<HTMLElement>('[data-initial-focus]') ?? dialog).focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (origin?.isConnected && origin !== document.body) origin.focus({ preventScroll: true });
      else document.querySelector<HTMLElement>('[data-booth-lead-trigger]')?.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(<dialog ref={ref} className={'booth-dialog ' + (p.className ?? '')} aria-labelledby={p.titleId}
    onCancel={e => { e.preventDefault(); p.close(); }}>{p.children}</dialog>, document.body);
}
