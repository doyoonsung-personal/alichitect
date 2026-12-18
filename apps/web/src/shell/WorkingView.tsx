import { StorageWarning } from '../app/StorageWarning.tsx';
import { useWorkflowProps } from '../workflow/props.ts';
import { WorkflowPanel } from '../panel/WorkflowPanel.tsx';
// The working view: header, console on the left, the stage on the right (canvas, with the products bar and panel under
// it). The builders' components get their props from the store through the hooks in app/props.ts.
import { useEffect, useState } from 'react';
import { BusinessView } from '../workflow/BusinessView.tsx';
import type { Pilot } from '../workflow/business.ts';
import type { ReactElement } from 'react';
import { Header } from './Header.tsx';
import { Console } from '../console/index.tsx';
import { Canvas } from '../canvas/index.tsx';
import { Panel } from '../panel/index.tsx';
import { useCanvasProps, useConsoleProps, usePanelProps } from '../app/props.ts';
import { useAppState, useController, useT } from '../store/react.tsx';
import { playHandoff } from './handoff.ts';
import type { AppState } from '../store/types.ts';

const selFocus = (s: AppState) => s.ui.focusDiagram;
const selHandoff = (s: AppState) => s.ui.handoff;
const selOpen = (s: AppState) => s.ui.panelOpen;
const selLive = (s: AppState) => s.ui.live;

export function WorkingView(): ReactElement {
  const { t } = useT();
  const c = useController();
  const focus = useAppState(selFocus);
  const handoff = useAppState(selHandoff);
  const open = useAppState(selOpen);
  const live = useAppState(selLive);
  const warning = useAppState((s) => !!s.storageIssue);
  const consoleProps = useConsoleProps();
  const mode = useAppState((s) => s.session.mode ?? 'cloud');
  const sessionId = useAppState((s) => s.session.id);

  // the landing box travels to the composer once the console has mounted
  useEffect(() => {
    if (!handoff) return;
    const played = playHandoff(() => c.endHandoff());
    if (!played) c.endHandoff();
  }, [handoff, c]);

  // After the handoff, focus lands in the composer.
  useEffect(() => {
    if (handoff) return;
    const composer = document.querySelector<HTMLElement>('.console [data-flip="composer"] textarea');
    if (composer && document.activeElement === document.body) composer.focus();
  }, [handoff]);

  return (
    <div className="app app--working" data-view={mode} data-focus={focus || undefined} data-panel-open={open || undefined} data-storage-warning={warning || undefined}>
      <a className="skip" href="#composer" onClick={(e) => { e.preventDefault(); document.querySelector<HTMLElement>('.console [data-flip="composer"] textarea')?.focus(); }}>
        {t('skip.toComposer')}
      </a>
      <a className="skip" href="#diagram" onClick={(e) => { e.preventDefault(); document.getElementById('diagram')?.focus(); }}>
        {t('skip.toDiagram')}
      </a>
      <Header />
      <StorageWarning />
      <div className="work">
        <div className="work__console" hidden={focus}>
          <Console {...consoleProps} />
        </div>
        <div key={sessionId} className="stage" data-enter={handoff || undefined}>
          {mode === 'workflow' ? <WorkflowStage /> : <CloudStage />}
        </div>
      </div>
      <p className="visually-hidden" role="status" aria-live="polite">
        <span key={live?.seq}>{live?.text}</span>
      </p>
    </div>
  );
}

function CloudStage(): ReactElement {
  const canvas = useCanvasProps();
  const panel = usePanelProps();
  return <>
    <main id="diagram" className="stage__canvas" tabIndex={-1} aria-label={canvas.t('canvas.label')}>
      <Canvas {...canvas} />
    </main>
    <div className="stage__panel"><Panel {...panel} /></div>
  </>;
}

function WorkflowStage(): ReactElement {
  const props = useWorkflowProps();
  const memory = useAppState(s => s.session.memory);
  const { workflow, disabled, panTo, actions, t } = props;
  // The comparison is local to this committed revision. Aborting an edit keeps the inputs.
  const revision = useAppState(s => s.session.revisions.findLast(r => r.status === 'done')?.n);
  const [pilot, setPilot] = useState<{ revision: number | undefined; inputs: Pilot }>();
  const comparison = {
    inputs: pilot && pilot.revision === revision ? pilot.inputs : { volume: '', before: '', after: '' },
    setInputs: (inputs: Pilot) => setPilot({ revision, inputs }),
  };
  const [choice, setChoice] = useState<{ business: boolean; pan?: number }>();
  // Keep streaming and replay on the actual graph. A new "show step" request from the
  // console must also bring its canvas back into view.
  const ready = !disabled && Object.keys(workflow.nodes).length > 0;
  const business = ready && (choice?.business ?? !!memory.workflowValue) && (!panTo || panTo.seq === choice?.pan);
  const select = (business: boolean) => {
    actions.setPanelOpen(false);
    setChoice({ business, pan: panTo?.seq });
  };
  const show = (id: string) => {
    select(false);
    actions.panTo([id]);
    actions.highlight({ view: 'workflow', source: 'panel', cards: [id], ghosts: [] });
    document.getElementById('diagram')?.focus();
  };
  return <>
    <main id="diagram" className="stage__canvas wf-views" data-business={business || undefined} tabIndex={-1}
      aria-label={t(business ? 'workflow.value.business' : 'workflow.canvas.label')}>
      {ready && <div className="wf-views__switch" role="group" aria-label={t('workflow.canvas.overview')}>
        <button aria-pressed={business} onClick={() => select(true)}>{t('workflow.value.business')}</button>
        <button aria-pressed={!business} onClick={() => select(false)}>{t('workflow.value.technical')}</button>
      </div>}
      {ready && <div className="wf-views__scroll" hidden={!business}>
        <BusinessView {...props} memory={memory} comparison={comparison} show={show} />
      </div>}
      {!business && <div className="wf-views__canvas"><Canvas {...props} /></div>}
    </main>
    {!business && <div className="stage__panel"><WorkflowPanel {...props} /></div>}
  </>;
}
