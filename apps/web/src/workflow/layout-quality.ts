import type { Catalog, WorkflowGraph, WorkflowSettings } from '@ali/core/types.ts';
import { layoutWorkflow, tidyWorkflow } from '@ali/core/workflow-layout.ts';
import { makeT, type Lang } from '../i18n/t.ts';
import { models } from './models.ts';
import { normalizeWorkflowLayout, type WorkflowLayout } from './layout-adapter.ts';
import { buildWorkflowScene } from './scene.ts';
import {
  checkedWorkflowRoutes, drawWorkflowEdges, overlaps, planWorkflowEdges, separation,
  workflowDrawingBounds, workflowSegments, type WorkflowEdgeDrawing, type WorkflowRoutePlan,
} from './edges.ts';

/** Measure the drawn paths, including return lanes and linked steps. Only a
 * perpendicular intersection inside both legs counts as a crossing. A shared
 * trunk at a fork or join is intentional, an unrelated shared track is not. */
export function scoreWorkflowDrawing(plan: WorkflowRoutePlan, edges: WorkflowEdgeDrawing[]) {
  const legs = edges.flatMap(e => workflowSegments(e.points).map(s => ({ ...s, edge: e.edge })));
  let crossings = 0, shared = 0, collisions = 0, backwards = 0, covered = 0, detached = 0;
  for (let i = 0; i < legs.length; i++) {
    const a = legs[i];
    for (let j = i + 1; j < legs.length; j++) {
      const b = legs[j];
      if (a.edge === b.edge) continue;
      if (overlaps(a, b)) crossings++;
      else if (a.edge.from !== b.edge.from && a.edge.to !== b.edge.to) {
        if (a.w && b.w && a.y === b.y) shared += Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
        if (a.h && b.h && a.x === b.x) shared += Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      }
    }
  }
  for (const e of plan.request.edges) if (e.src.x >= e.dst.x) backwards++;
  const boxes = [...plan.request.obstacles];
  for (const e of edges) if (e.label) {
    const box = e.labelBox;
    if (legs.some(s => overlaps(s, box))) covered++;
    if (!legs.some(s => s.edge === e.edge && separation(s, box) <= 32)) detached++;
    boxes.push({ ...box, kind: 'label', id: e.id });
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = 0; j < i; j++) if (overlaps(boxes[i], boxes[j])) collisions++;
  }
  const { w: width, h: height } = workflowDrawingBounds(plan, edges);
  const missing = Object.keys(plan.semantics).length - edges.length;
  // About two extra columns cost one crossing. Readable, unobstructed labels
  // matter more than a few bends. Never trade away a link or overlap cards.
  const cost = missing || collisions ? Infinity
    : crossings * 4 + shared / 25 + covered * 6 + detached * 2 + backwards * 3
      + (legs.length - edges.length) / 4 + width / 100 + height / 180;
  return { cost, missing, collisions, crossings, shared, covered, detached, backwards, width, height };
}

// The reducer runs without a DOM or font downloads. Use deterministic advances
// for scoring only. The canvas and PDF remeasure labels with their actual fonts.
function estimate(s: string, px: number): number {
  let width = 0;
  for (const c of s) width += /[ᄀ-ᇿ぀-ヿ㐀-䶿一-鿿가-힯＀-￯]/u.test(c) ? px : px * 0.56;
  return width;
}

interface LayoutInput {
  workflow: WorkflowGraph;
  previous: WorkflowGraph;
  streamed?: WorkflowLayout;
  catalog: Catalog;
  lang: Lang;
  settings?: WorkflowSettings;
}

function score(input: LayoutInput, candidate: WorkflowLayout) {
  const { workflow, lang, catalog, settings = {} } = input;
  const layout = normalizeWorkflowLayout(workflow, candidate, { measure: estimate });
  const scene = buildWorkflowScene({ workflow, layout, catalog, models, settings,
    t: makeT(lang), lang, measure: { title: estimate, body: estimate } });
  const plan = planWorkflowEdges({ workflow, layout, scene });
  // The same synchronous channel router as the canvas's initial drawing.
  const routes = checkedWorkflowRoutes(plan, {});
  return scoreWorkflowDrawing(plan, drawWorkflowEdges({ plan, routes, measure: s => estimate(s, 12) }));
}

/** Only at commit, compare the stable streamed layout with a topological
 * rebuild. Streaming, opening a saved session and manual Tidy stay independent. */
export function finishWorkflowLayout(input: LayoutInput): WorkflowLayout {
  const { workflow, previous, streamed } = input;
  const stable = layoutWorkflow(workflow, streamed);
  const ids = Object.keys(stable.cards);
  // Bound the two extra routing passes. A deletion reserves its slot until
  // explicit Tidy, so a later splice or restore keeps its anchor.
  if (!streamed || ids.length < 3 || Object.keys(workflow.nodes).length > 48
    || Object.keys(workflow.edges).length > 72 || !ids.some(id => !previous.nodes[id])
    || Object.keys(stable.workflow.cells).some(id => !workflow.nodes[id])) return stable;
  const tidy = tidyWorkflow(workflow);
  if (Object.keys(tidy.cards).length !== ids.length) return stable;
  let changed = false;
  for (const id of ids) {
    const a = stable.cards[id], b = tidy.cards[id];
    if (!b) return stable; // Never change which linked steps are folded.
    if (a.x !== b.x || a.y !== b.y) {
      if (previous.nodes[id]) return stable; // Preserve anchors from previous revisions.
      changed = true;
    }
  }
  if (!changed) return stable;
  const a = score(input, stable), b = score(input, tidy);
  // Keep the familiar arrangement on ties and tiny improvements.
  return b.cost + 1 < a.cost ? tidy : stable;
}
