import { routeChannels } from '../routing/channel.ts';
// Workflow semantics stay separate from the cloud router's geometry-only requests.
import type { WorkflowGraph, WorkflowEdge } from '@ali/core/types.ts';
import type { Rect } from '@ali/core/layout.ts';
import type { Pt, RouteRequest } from '../routing/types.ts';
import type { WorkflowScene } from './scene.ts';
import type { WorkflowRenderLayout } from './layout-adapter.ts';
export interface WorkflowRoutePlan {
  request: RouteRequest;
  semantics: Record<string, WorkflowEdge & { attached: boolean; loop: boolean }>;
  explicit: Record<string, Pt[]>;
  bounds: Rect;
  labels: Record<string, string>;
}
// Keep row constraints private so the shared canvas/PDF plan shape stays unchanged.
const labelRows = new WeakMap<WorkflowRoutePlan, {
  branchBands: Array<Pick<Rect, 'y' | 'h'>>;
  mainRowEdges: Set<string>;
}>();

// Each leg starts at a card. Stop where it first reaches the return lane:
// following it all the way to its routing waypoint can leave a tail past the bend.
function legToLane(points: Pt[], laneY: number): Pt[] {
  const entry = points.findIndex((p) => p.y >= laneY);
  if (entry < 1) return [];
  return [...points.slice(0, entry), { x: points[entry - 1].x, y: laneY }];
}

export function planWorkflowEdges(input: {
  workflow: WorkflowGraph; scene: WorkflowScene; layout: WorkflowRenderLayout;
}): WorkflowRoutePlan {
  const { workflow, scene, layout } = input;
  const request: RouteRequest = { edges: [], obstacles: [
    ...scene.cards.map((c) => ({ id: c.id, kind: 'card' as const, x: c.x, y: c.y, w: c.w, h: c.h })),
    ...scene.brackets.map((c) => ({ id: c.id, kind: 'label' as const, x: c.x, y: c.y, w: c.w, h: c.h })),
  ] };
  const semantics: WorkflowRoutePlan['semantics'] = {};
  const explicit: Record<string, Pt[]> = {};
  const bounds = { ...scene.bounds };
  let lane = 0;
  const links = [
    ...Object.values(workflow.edges).map((e) => ({ ...e, attached: false })),
    ...Object.values(workflow.nodes).filter((n) => n.on).map((n) =>
      ({ id: 'attached:' + n.id, from: n.on!, to: n.id, attached: true })),
  ].sort((a, b) => a.id.localeCompare(b.id));
  for (const e of links) {
    const a = scene.byId.get(e.from), b = scene.byId.get(e.to);
    if (!a || !b) continue;
    const loop = layout.source.workflow.routes[e.id]?.loop ?? false;
    semantics[e.id] = { ...e, loop };
    if (loop || e.attached) {
      const x1 = a.x + a.w + 16, x2 = b.x + b.w + 16;
      const y2 = b.y + b.h / 2;
      const y = loop ? scene.bounds.y + scene.bounds.h + 36 + lane++ * 32 : y2;
      const segment = (id: string, from: string, to: string, src: Rect, dst: Rect) => {
        const result = routeChannels({ obstacles: request.obstacles, edges: [
          { id, edges: [id], from, to, src, dst, fromFrame: false, toFrame: false, kind: 'data', path: false },
        ] });
        return result.failed.length ? [] : result.routes[id] ?? [];
      };
      if (loop) {
        const from = legToLane(segment(e.id + ':a', a.id, e.id + ':way-a', a, { x: x1, y, w: 1, h: 1 }), y);
        const to = legToLane(segment(e.id + ':b', b.id, e.id + ':way-b', b, { x: x2 + 8, y, w: 1, h: 1 }), y);
        const joinFrom = from.at(-1), joinTo = to.at(-1);
        explicit[e.id] = joinFrom && joinTo && joinFrom.x !== joinTo.x
          ? [...from, ...to.reverse()]
          : segment(e.id, a.id, b.id, a, b);
      } else {
        explicit[e.id] = segment(e.id, a.id, b.id, a, b);
      }
      bounds.w = Math.max(bounds.w, x1 + 32, x2 + 40);
      bounds.h = Math.max(bounds.h, y + 24);
    } else {
      request.edges.push({ id: e.id, edges: [e.id], from: a.id, to: b.id, src: a, dst: b,
        fromFrame: false, toFrame: false, kind: 'data', path: false });
    }
  }
  const plan = { request, semantics, explicit, bounds, labels: scene.edgeLabels };
  const cells = layout.source.workflow.cells;
  labelRows.set(plan, {
    branchBands: scene.cards.filter((c) => !c.node.on && cells[c.id]?.row > 0)
      .map((c) => ({ y: c.y, h: c.h })),
    mainRowEdges: new Set(Object.values(semantics).filter((e) => !e.attached && !e.loop
      && cells[e.from]?.row === 0 && cells[e.to]?.row === 0).map((e) => e.id)),
  });
  return plan;
}
export interface WorkflowEdgeDrawing {
  id: string; points: Pt[]; path: string; label: string; labelBox: Rect;
  attached: boolean; loop: boolean; warning: boolean; edge: WorkflowEdge;
}
/** Orthogonal routing represents each leg as a zero-width or zero-height rectangle. */
export function workflowSegments(points: readonly Pt[]): Rect[] {
  return points.slice(1).map((p, i) => ({
    x: Math.min(p.x, points[i].x), y: Math.min(p.y, points[i].y),
    w: Math.abs(p.x - points[i].x), h: Math.abs(p.y - points[i].y),
  })).filter(s => s.w || s.h);
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function separation(a: Rect, b: Rect): number {
  return Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w)
    + Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h);
}

// Try both sides of the long legs before nudging a label away from its own line.
// Keep every route clear, including those drawn after this label. Reserving space
// only for cards and earlier labels lets a later connector run through the text.
function placeLabel(legs: Rect[], width: number, bounds: Rect, occupied: Rect[],
  bands: Array<Pick<Rect, 'y' | 'h'>>, lines: Rect[]): Rect {
  const h = 20, crossingPenalty = 120;
  const sorted = [...legs].sort((a, b) => b.w - a.w || b.h - a.h);
  const main = sorted[0];
  const center = main.x + (main.w - width) / 2;
  const top = bounds.y;
  const free = (box: Rect) => box.y >= top && !occupied.some(r => overlaps(box, r))
    && !bands.some(r => box.y < r.y + r.h && r.y < box.y + h);
  let best: Rect | undefined;
  let cost = Infinity;
  const tryBox = (x: number, y: number, offset: number) => {
    const box = { x, y, w: width, h };
    if (offset >= cost || !free(box)) return;
    // Penalty in canvas pixels. Avoid covering a connector even if the next
    // clear slot is a few label heights farther away.
    const score = offset + (lines.some(line => overlaps(box, line)) ? crossingPenalty : 0);
    if (score < cost) { best = box; cost = score; }
  };
  // Bound the number of probes even on long paths. Prefer the midpoint and
  // allow sliding toward either end when another route bisects that midpoint.
  for (const leg of sorted.slice(0, 6)) {
    const mid = leg.x + leg.w / 2;
    const shift = Math.max(0, (leg.w - width) / 2 - 4);
    const penalty = leg === main ? 0 : 3;
    if (leg.w) {
      for (const dx of shift > 0 ? [0, shift / 2, -shift / 2, shift, -shift] : [0]) {
        const x = mid - width / 2 + dx;
        tryBox(x, leg.y - h - 4, penalty + (dx ? 2 : 0));
        tryBox(x, leg.y + 4, penalty + (dx ? 2 : 0));
      }
    } else {
      const y = leg.y + (leg.h - h) / 2;
      tryBox(mid + 4, y, penalty);
      tryBox(mid - width - 4, y, penalty);
    }
    if (!cost && best) return best;
  }
  // A short link between adjacent cards often has no room for the text.
  // Search a few nearby slots. If they are all taken, the first row beyond
  // the occupied rectangles is guaranteed to be available.
  // A 22px pitch puts the second candidate in the 24px gap between
  // consecutive 92px cards, leaving a 2px margin on each side.
  for (let dy = 22; dy <= 88 && dy < cost; dy += 22) {
    const shift = Math.min(160, width / 2 + 4);
    for (const dx of [0, shift / 2, -shift / 2, shift, -shift]) {
      const penalty = dy + Math.abs(dx) / 4;
      tryBox(center + dx, main.y - h - 4 - dy, penalty);
      tryBox(center + dx, main.y + 4 + dy, penalty);
    }
  }
  // A long escalation may turn vertically between cards. Its full text can
  // exceed the space between parallel stems on both sides. Try just beyond
  // the bend, still beside that stem, before accepting a crossed label.
  if (cost >= crossingPenalty) {
    const stem = sorted.find(s => s.h >= 2 * h);
    if (stem) {
      for (let dy = 4; dy <= 92 && dy < cost; dy += 22) {
        for (const y of [stem.y + stem.h + dy, stem.y - h - dy]) {
          if (y + h > bounds.y + bounds.h) continue;
          tryBox(stem.x + 4, y, dy);
          tryBox(stem.x - width - 4, y, dy);
        }
      }
    }
  }
  if (best) return best;
  const bottom = Math.max(top, ...bands.map(r => r.y + r.h),
    ...occupied.filter(r => center < r.x + r.w && r.x < center + width).map(r => r.y + r.h));
  return { x: center, y: bottom + 4, w: width, h };
}

export function drawWorkflowEdges(input: {
  plan: WorkflowRoutePlan; routes: Record<string, Pt[]>; measure: (text: string) => number;
}): WorkflowEdgeDrawing[] {
  const { plan } = input;
  const occupied: Rect[] = [...plan.request.obstacles];
  const rows = labelRows.get(plan);
  const paths = Object.values(plan.semantics).flatMap(edge => {
    const points = plan.explicit[edge.id] ?? input.routes[edge.id];
    return points?.length ? [{ edge, points, legs: workflowSegments(points) }] : [];
  });
  const lines = paths.flatMap(p => p.legs);
  const alternatives = new Map<string, Rect[]>();
  return paths.map(({ edge, points, legs }) => {
    const label = plan.labels[edge.id] ?? '';
    // Coincident approve/reject paths need distinct rows to identify the outcomes.
    const key = JSON.stringify([edge.from, edge.to]);
    const siblings = alternatives.get(key) ?? [];
    const bands = rows?.mainRowEdges.has(edge.id) ? [...rows.branchBands, ...siblings] : siblings;
    const labelBox = label && legs.length
      ? placeLabel(legs, input.measure(label) + 12, plan.bounds, occupied, bands, lines)
      : { ...points[0], w: 0, h: 0 };
    if (label) {
      occupied.push(labelBox);
      siblings.push(labelBox);
      alternatives.set(key, siblings);
    }
    return { id: edge.id, points, path: points.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' '),
      label, labelBox, attached: edge.attached, loop: edge.loop, warning: edge.kind === 'escalate', edge };
  });
}

export function workflowDrawingBounds(plan: WorkflowRoutePlan, drawings: readonly WorkflowEdgeDrawing[]): Rect {
  const rects = [plan.bounds, ...drawings.filter((d) => d.label).map((d) => d.labelBox),
    ...drawings.flatMap((d) => d.points.map((p) => ({ ...p, w: 0, h: 0 })))];
  const x = Math.min(...rects.map((r) => r.x)), y = Math.min(...rects.map((r) => r.y));
  return { x, y, w: Math.max(...rects.map((r) => r.x + r.w)) - x, h: Math.max(...rects.map((r) => r.y + r.h)) - y };
}

/** libavoid can return a route through a label without marking it failed. Validate before accepting it. */
export function checkedWorkflowRoutes(plan: WorkflowRoutePlan, routes: Record<string, Pt[]>, failed: readonly string[] = []): Record<string, Pt[]> {
  const clear = (id: string, points: Pt[] | undefined): boolean => {
    if (!points || points.length < 2 || failed.includes(id)) return false;
    const edge = plan.semantics[id];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (a.x !== b.x && a.y !== b.y) return false;
      for (const r of plan.request.obstacles) {
        if (r.id === edge.from || r.id === edge.to) continue;
        const hit = a.x === b.x ? a.x > r.x + .01 && a.x < r.x + r.w - .01
          && Math.max(a.y, b.y) > r.y + .01 && Math.min(a.y, b.y) < r.y + r.h - .01
          : a.y > r.y + .01 && a.y < r.y + r.h - .01
          && Math.max(a.x, b.x) > r.x + .01 && Math.min(a.x, b.x) < r.x + r.w - .01;
        if (hit) return false;
      }
    }
    return true;
  };
  const bad = plan.request.edges.filter((e) => !clear(e.id, routes[e.id]));
  const fallback = bad.length ? routeChannels({ ...plan.request, edges: bad }) : null;
  const result: Record<string, Pt[]> = {};
  for (const e of plan.request.edges) {
    if (clear(e.id, routes[e.id])) result[e.id] = routes[e.id];
    else if (!fallback?.failed.includes(e.id) && fallback?.routes[e.id]) result[e.id] = fallback.routes[e.id];
  }
  return result;
}
