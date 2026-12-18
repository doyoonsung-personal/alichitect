import { MODEL_STUDIO_REGIONS } from '@ali/core/models.ts';
import type { Effect } from '@ali/core/types.ts';
import { APPROVAL_POLICY } from '@ali/core/approval.ts';
import { approvalOverride } from '../workflow/settings.ts';
import type { WorkflowSettingsProps } from '../workflow/contracts.ts';
export function WorkflowSettings(p: WorkflowSettingsProps) {
  const { t, settings, actions } = p;
  const region = settings.region ?? 'ap-southeast-1';
  return <fieldset className="workflow-settings" disabled={p.disabled}>
    <legend className="visually-hidden">{t('workflow.settings.title')}</legend>
    <label>{t('workflow.settings.region')}
      <select value={region} onChange={(e) => actions.setWorkflowSettings({ ...settings, region: e.target.value })}>
        {[...new Set([...MODEL_STUDIO_REGIONS, region])].map((region) => <option key={region} value={region}>{region}</option>)}
      </select>
    </label>
    <details><summary>{t('workflow.settings.approvals')}</summary><div className="workflow-approvals">
      {(Object.keys(APPROVAL_POLICY) as Effect[]).map((effect) => <label key={effect}>
        {t('workflow.effect.' + effect as 'workflow.effect.read')}
        <select value={settings.approvalOn?.includes(effect) ? 'require' : settings.approvalOff?.includes(effect) ? 'waive' : 'default'}
          onChange={(e) => actions.setWorkflowSettings(approvalOverride(settings, effect, e.target.value as 'default' | 'require' | 'waive'))}>
          {(['default', 'require', 'waive'] as const).map((v) =>
            <option key={v} value={v}>{t('workflow.settings.' + v as 'workflow.settings.default')}</option>)}
        </select>
      </label>)}
    </div></details>
    <small>{t('workflow.settings.nextTurn')}</small>
  </fieldset>;
}
