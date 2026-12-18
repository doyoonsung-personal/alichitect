// Validated, immutable updates. Reset removes an override instead of freezing a default.
import type { Effect, WorkflowSettings } from '@ali/core/types.ts';

export function approvalOverride(current: WorkflowSettings, effect: Effect, choice: 'default' | 'require' | 'waive'): WorkflowSettings {
  const next = { ...current, approvalOn: (current.approvalOn ?? []).filter((e) => e !== effect),
    approvalOff: (current.approvalOff ?? []).filter((e) => e !== effect) };
  if (choice === 'require') next.approvalOn.push(effect);
  if (choice === 'waive') next.approvalOff.push(effect);
  return next;
}
