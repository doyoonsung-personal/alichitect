import type { ReactElement } from 'react';
import { useEffect, useRef } from 'react';
import { StorageWarning } from './StorageWarning.tsx';
import { Landing } from '../landing/Landing.tsx';
import { WorkingView } from '../shell/WorkingView.tsx';
import { useAppState, useController, useT } from '../store/react.tsx';
import type { AppState } from '../store/types.ts';

const selView = (s: AppState) => s.view;

export function App(): ReactElement {
  const view = useAppState(selView);
  const id = useAppState((s) => s.session.id);
  const guard = useAppState((s) => s.identityGuard);
  const { t } = useT();
  const controller = useController();
  const privateApp = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (guard) privateApp.current?.querySelectorAll('dialog[open]').forEach(dialog => (dialog as HTMLDialogElement).close());
  }, [guard]);
  return <>
    {guard && <main className="session-access">
      <p role="status">{t(guard === 'checking' ? 'header.checking' : 'header.offline')}</p>
      {guard === 'unavailable' && <button type="button" className="btn btn--secondary" onClick={() => void controller.revalidateAccount()}>
        {t('offline.retry')}
      </button>}
    </main>}
    <div id="session-content" className="session-app" ref={privateApp} hidden={!!guard} inert={!!guard}>
      {view === 'landing' ? <><StorageWarning /><Landing key={id} /></> : <WorkingView key={id} />}
    </div>
  </>;
}
