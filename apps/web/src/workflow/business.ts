import type { WorkflowGraph, WorkflowNodeKind } from '@ali/core/types.ts';
import type { WorkflowPanelModel } from './panel-model.ts';
import type { TFn } from '../i18n/t.ts';
import { workflowEdgeText } from './scene.ts';

type Step = WorkflowPanelModel['rows'][number];

function boundary(a: WorkflowNodeKind, b: WorkflowNodeKind): number {
  if (a === b) return 0;
  if (b === 'human' || b === 'decide') return 6;
  if (a === 'human' || b === 'act' || b === 'agent') return 5;
  if (b === 'ai' || b === 'knowledge') return 4;
  if (b === 'end' || b === 'guard') return 1;
  return 2;
}

/** Group adjacent panel rows without changing execution order, inventing arrows or separating
 * attachments and repeat members. The routes below describe actual branching independently. */
export function businessStages(rows: Step[]) {
  const units: Step[][] = [];
  for (const row of rows) {
    const last = units.at(-1);
    if (last && (row.host || (row.repeat && row.repeat === last[0].repeat))) last.push(row);
    else units.push([row]);
  }
  const cuts = units.slice(1).map(([row], i) => ({
    at: i + 1, weight: boundary(units[i][0].glyph, row.glyph),
  }));
  const count = Math.min(7, Math.max(4, cuts.filter(c => c.weight >= 4).length + 1));
  // Prefer meaningful handoffs, breaking ties by splitting the longest remaining stretches.
  const starts = [0, units.length];
  const distance = (i: number) => Math.min(...starts.map(k => Math.abs(k - i)));
  while (starts.length <= count && cuts.length) {
    cuts.sort((a, b) => b.weight - a.weight || distance(b.at) - distance(a.at) || a.at - b.at);
    starts.push(cuts.shift()!.at);
  }
  starts.sort((a, b) => a - b);
  return starts.slice(1).map((end, i) => units.slice(starts[i], end).flat()).filter(group => group.length);
}

export function decisionPaths(graph: WorkflowGraph, t: TFn) {
  const edges = Object.values(graph.edges);
  const outgoing = new Map<string, number>();
  for (const e of edges) outgoing.set(e.from, (outgoing.get(e.from) ?? 0) + 1);
  return edges.flatMap(e => {
    const from = graph.nodes[e.from], to = graph.nodes[e.to];
    if (!from || !to || (!e.outcome && (!e.kind || e.kind === 'next') && outgoing.get(e.from) === 1)) return [];
    return [{ id: e.id, from: from.label, to: to.label,
      condition: workflowEdgeText(e, e.kind === 'loop', t) || t('workflow.edge.next') }];
  });
}

export type Pilot = { volume: string; before: string; after: string };
/** Positive means less handling time. Blank, fractional case counts and invalid inputs give no claim. */
export function dailyHours({ volume, before, after }: Pilot): number | null {
  const fields = [volume, before, after];
  if (fields.some(s => !s.trim() || !Number.isFinite(Number(s)) || Number(s) < 0)) return null;
  if (!Number.isSafeInteger(Number(volume))) return null;
  const hours = Number(volume) * (Number(before) - Number(after)) / 60;
  return Number.isFinite(hours) ? hours : null;
}
