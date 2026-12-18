import type { WorkflowValue } from './types.ts';

/** Ordered both in the business view and in the PDF. Numbers belong to the user's pilot, never the generated summary. */
export const VALUE_FIELDS = ['problem', 'change', 'owner', 'metric', 'safeguard'] as const;

/** A malformed optional summary cannot invalidate an otherwise usable workflow or carry arbitrary fields into prompts. */
export function readWorkflowValue(raw: unknown): WorkflowValue | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
  const row = raw as Record<string, unknown>;
  const out = {} as WorkflowValue;
  for (const key of VALUE_FIELDS) {
    const v = row[key];
    if (!Object.hasOwn(row, key) || typeof v !== 'string' || v.length > 480) return;
    const clean = v.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean || Array.from(clean).length > 240 || /[\p{N}\p{Sc}%％]/u.test(clean)) return;
    out[key] = clean;
  }
  return out;
}
