import { useMemo } from 'react';
import { needsApproval, waived } from '@ali/core/approval.ts';
import { unsettled } from '@ali/core/asks.ts';
import { VALUE_FIELDS } from '@ali/core/workflow-value.ts';
import type { SessionMemory } from '@ali/core/types.ts';
import { Icon } from '../shell/Icon.tsx';
import type { WorkflowViewProps } from './contracts.ts';
import { businessStages, dailyHours, decisionPaths, type Pilot } from './business.ts';
import { buildWorkflowPanelModel } from './panel-model.ts';
import { models } from './models.ts';
import './business.css';

type Comparison = { inputs: Pilot; setInputs: (next: Pilot) => void };

function TimeComparison({ t, lang, inputs, setInputs }: Pick<WorkflowViewProps, 't' | 'lang'> & Comparison) {
  const hours = dailyHours(inputs);
  return <section className="wf-pilot">
    <h2>{t('workflow.value.pilot')}</h2>
    <p>{t('workflow.value.hint')}</p>
    <div className="wf-pilot__fields">
      {(['volume', 'before', 'after'] as const).map(key =>
        <label key={key}>{t(`workflow.value.${key}`)}
          <input type="number" min="0" step={key === 'volume' ? 1 : 'any'} autoComplete="off"
            value={inputs[key]} onChange={e => setInputs({ ...inputs, [key]: e.target.value })} />
        </label>)}
    </div>
    <output aria-live="polite">
      {hours !== null && <>
        <strong>{Intl.NumberFormat(lang, { maximumSignificantDigits: 4 }).format(Math.abs(hours))}</strong>
        {t(hours < 0 ? 'workflow.value.added' : 'workflow.value.saved')}
      </>}
    </output>
  </section>;
}

type Props = Pick<WorkflowViewProps, 'workflow' | 'settings' | 'lang' | 'layout' | 'catalog' | 't'> & {
  memory: SessionMemory; comparison: Comparison; show: (id: string) => void;
};

export function BusinessView({ workflow, settings, layout, lang, catalog, t, memory, comparison, show }: Props) {
  const value = memory.workflowValue;
  const stages = useMemo(() => businessStages(buildWorkflowPanelModel({ workflow, layout, catalog, models, t }).rows),
    [workflow, layout, catalog, t]);
  const paths = decisionPaths(workflow, t);
  const unresolved = [...(memory.questions ?? []), ...unsettled(memory.assumptions ?? [], memory.requirements ?? [])];

  return <article className="wf-business">
    {value && <section className="wf-value">
      <h2>{t('workflow.value.title')}</h2>
      <dl>{VALUE_FIELDS.map(key => <div key={key} data-field={key}>
        <dt>{t(`workflow.value.${key}`)}</dt>
        <dd>{value[key]}</dd>
      </div>)}</dl>
    </section>}
    <section>
      <h2>{t('workflow.canvas.overview')}</h2>
      <ol className="wf-phases">{stages.map((group, i) => {
        const first = group[0];
        const important = group.filter((r, j) => j === 0 || (!r.host && ['human', 'decide'].includes(r.glyph)));
        return <li key={first.id}>
          <details>
            <summary>
              <span className="wf-phases__index" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <span className="wf-phases__title">{important.map(r => r.label).join(' · ')}
                <small>{[...new Set(important.map(r => r.kind)), t('workflow.panel.count', { n: group.length })].join(' · ')}</small>
              </span>
              <Icon name="chevronUp" />
            </summary>
            <ul>{group.map(row => {
              const node = workflow.nodes[row.id];
              const meta = [row.host ? t('workflow.pop.attachedTo', { step: row.host }) : '',
                row.repeat ? t('workflow.badge.repeat', { over: workflow.groups[row.repeat]?.over ?? row.repeat }) : '',
                needsApproval(node, settings) ? t('workflow.badge.approval') : waived(node, settings) ? t('workflow.badge.waived') : '',
                row.model && row.model + ' · ' + t('workflow.model.candidate'), row.runtime].filter(Boolean);
              return <li key={row.id}>
                <button onClick={() => show(row.id)} aria-label={t('workflow.show', { step: row.label })}>
                  {row.label}<Icon name="fit" />
                </button>
                {row.why && <p>{row.why}</p>}
                {!!meta.length && <small>{meta.join(' · ')}</small>}
              </li>;
            })}</ul>
          </details>
        </li>;
      })}</ol>
    </section>
    {!!paths.length && <section>
      <h2>{t('workflow.value.paths')}</h2>
      <ul className="wf-paths">{paths.map(path => <li key={path.id}>
        <span>{path.from}</span><strong>{path.condition}</strong><span>→ {path.to}</span>
      </li>)}</ul>
    </section>}
    {!!unresolved.length && <section>
      <h2>{t('workflow.value.confirm')}</h2>
      <ul className="wf-questions">{unresolved.map((q, i) => <li key={i}>{q.text}</li>)}</ul>
    </section>}
    <TimeComparison t={t} lang={lang} {...comparison} />
  </article>;
}
