// Workflow presentation adapters. The header's settings have no dependency on canvas layout or streaming ops.
import { useMemo } from 'react';
import { useAppState, useController, useCatalog, useT } from '../store/react.tsx';
import { taggedRevision } from '../store/selectors.ts';
import { layoutWorkflow } from '@ali/core/workflow-layout.ts';
import type { AppState } from '../store/types.ts';
import type { WorkflowSettingsProps, WorkflowViewProps } from './contracts.ts';

const EMPTY_SETTINGS = {};
const EMPTY_CARDS: string[] = [];
const selectTagged = (s: AppState) => s.session.mode === 'workflow' ? taggedRevision(s) : null;
const equalTagged = (a: ReturnType<typeof selectTagged>, b: ReturnType<typeof selectTagged>) =>
  a === b || (!!a && !!b && a.n === b.n && a.cards === b.cards && a.view === b.view);

export function useWorkflowSettingsProps(): WorkflowSettingsProps {
  const workflow = useAppState((s) => s.workflowDisplay.graph);
  const settings = useAppState((s) => s.session.memory.workflowSettings ?? EMPTY_SETTINGS);
  const disabled = useAppState((s) => !!s.work || !!s.replay);
  const { t } = useT();
  const actions = useController();
  const catalog = useCatalog();
  return { workflow, settings, disabled, t, actions, catalog };
}

export function useWorkflowProps(): WorkflowViewProps {
  const display = useAppState((s) => s.workflowDisplay);
  const settings = useAppState((s) => s.session.memory.workflowSettings ?? EMPTY_SETTINGS);
  const streaming = useAppState((s) => !!s.work);
  const replay = useAppState((s) => !!s.replay);
  const open = useAppState((s) => s.ui.panelOpen);
  const highlight = useAppState((s) => s.ui.highlight?.view === 'workflow' ? s.ui.highlight : null);
  const panTo = useAppState((s) => (s.ui.panTo?.view ?? 'cloud') === 'workflow' ? s.ui.panTo : null);
  const tagged = useAppState(selectTagged, equalTagged);
  const building = useAppState((s) => s.work?.mode === 'workflow' ? s.work.built : EMPTY_CARDS);
  const { lang, t } = useT();
  const actions = useController();
  const catalog = useCatalog();
  const layout = useMemo(() => display.layout ?? layoutWorkflow(display.graph), [display.layout, display.graph]);
  return { view: 'workflow', lang, t, catalog, workflow: display.graph, layout, version: display.version,
    settings, disabled: streaming || replay, streaming, open, highlight, tagged, building, panTo, actions };
}
