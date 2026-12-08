import { models } from '../workflow/models.ts';
import { MODEL_STUDIO_REGIONS, modelStudioScopes } from '@ali/core/models.ts';
import type { Effect } from '@ali/core/types.ts';
import { APPROVAL_POLICY } from '@ali/core/approval.ts';
import { approvalOverride } from '../workflow/settings.ts';
import type { WorkflowSettingsProps } from '../workflow/contracts.ts';
export function WorkflowSettings(p: WorkflowSettingsProps) {
  const { t, settings, actions } = p;
  const region = settings.region ?? 'ap-southeast-1';
  // A saved region outside the Model Studio regions has no scope of its own: the estimate falls back to International.
  const available = modelStudioScopes(region, models);
  const scopes: Array<'international' | 'global'> = available.length ? available : ['international'];
  return <fieldset className="workflow-settings" disabled={p.disabled}>
    <legend className="visually-hidden">{t('workflow.settings.title')}</legend>
    <label>{t('workflow.settings.region')}
      <select value={region} onChange={(e) => {
        const region = e.target.value, available = modelStudioScopes(region, models);
        actions.setWorkflowSettings({ ...settings, region });
        if (!available.includes(p.estimateSettings.scope ?? 'international')) {
          actions.setWorkflowEstimate({ ...p.estimateSettings, scope: available[0] ?? 'international' });
        }
      }}>
        {[...new Set([...MODEL_STUDIO_REGIONS, region])].map((region) => <option key={region} value={region}>{region}</option>)}
      </select>
    </label>
    <label>{t('workflow.settings.scope')}
      <select value={p.estimateSettings.scope ?? 'international'} onChange={(e) =>
        actions.setWorkflowEstimate({ ...p.estimateSettings, scope: e.target.value as 'international' | 'global' })}>
        {scopes.map(scope => <option key={scope} value={scope}>{t(scope === 'global' ? 'workflow.settings.global'
          : region === 'ap-southeast-1' ? 'workflow.settings.international' : 'workflow.settings.local')}</option>)}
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
