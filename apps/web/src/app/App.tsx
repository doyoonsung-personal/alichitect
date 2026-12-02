import type { ReactElement } from 'react';
import { BoothIdle } from '../booth/BoothIdle.tsx';
import { Landing } from '../landing/Landing.tsx';
import { WorkingView } from '../shell/WorkingView.tsx';
import { useAppState } from '../store/react.tsx';
import type { AppState } from '../store/types.ts';

const selView = (s: AppState) => s.view;

export function App(): ReactElement {
  const view = useAppState(selView);
  const id = useAppState(s => s.session.id);
  const booth = useAppState(s => s.booth);
  return <>
    {view === 'landing' ? <Landing key={booth ? id : 'normal'} /> : <WorkingView key={booth ? id : 'normal'} />}
    {booth && <BoothIdle key={'idle-' + id} />}
  </>;
}
