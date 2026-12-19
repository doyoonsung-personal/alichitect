import { neutralIdentity } from './identity-matcher.ts';
import { regionInfo } from './regions.ts';
import type { Catalog, GraphNode, SessionMemory } from './types.ts';

export const regionName = (id: string): string => regionInfo(id)?.name ?? id;

/** Keep the place name on the drawing, including when it is written in the customer's language. */
export function regionWords(s: string): string {
  return s
    .replace(/\s*[(（]\s*((?:ap|cn|us|eu|me|na|sa)-[a-z]+-\d+|cn-hongkong)\s*[)）]/g,
      (match, id: string, offset: number) => offset ? '' : regionInfo(id)?.name ?? match)
    .replace(/\b(?:(?:ap|cn|us|eu|me|na|sa)-[a-z]+-\d+|cn-hongkong)\b/g, regionName);
}

/** Keep diagram annotations on a single line so they cannot introduce additional evidence rows. */
function text(value: string | undefined, limit = 60): string {
  const clean = neutralIdentity(regionWords(String(value ?? '').replace(/\s+/g, ' ').trim()));
  const chars = Array.from(clean);
  return chars.length <= limit ? clean : chars.slice(0, limit - 1).join('').trimEnd() + '…';
}

/** Compare display names after shortening. Never emit a raw graph id, even for duplicate or blank labels. */
function names<T extends { id: string }>(items: T[], prefix: string, label: (item: T) => string): Map<string, string> {
  const labels = items.map(label);
  const counts = new Map<string, number>();
  for (const name of labels) counts.set(name, (counts.get(name) ?? 0) + 1);
  const result = new Map<string, string>();
  let next = 1;
  for (const [i, item] of items.entries()) {
    let name = labels[i];
    if (counts.get(name)! > 1) {
      do { name = `${labels[i]} [${prefix}${next++}]`; } while (counts.has(name));
    }
    result.set(item.id, name);
  }
  return result;
}

/** Track the endpoints that actually occur in a link or attachment. A dangling link supplies no evidence. */
function referenceIndex(prefix: 'C' | 'W', labels: Map<string, string>) {
  const lines: string[] = [];
  const isolated = new Set(labels.keys());
  const add = (line: string) => lines.push(`${prefix}${lines.length + 1} ${line}`);
  function pair(from: string, to: string | undefined, relation: string, detail = '') {
    if (!to || !labels.has(from) || !labels.has(to)) return;
    isolated.delete(from);
    isolated.delete(to);
    add(`${labels.get(from)} ${relation} ${labels.get(to)}${detail}`);
  }
  function role(id: string, detail: string) {
    if (isolated.has(id)) add(`${labels.get(id)} ${detail}`);
  }
  return { lines, pair, role };
}

/** A shared legend and evidence index for the initial author and any continuation.
 * Links are printed only in the index. The legend supplies the placement and unverified rationale. */
export function proposalStructure(memory: SessionMemory, catalog: Catalog): { cloud: string[]; references: string[] } {
  const graph = memory.graph;
  const cards = Object.values(graph?.nodes ?? {});
  const groups = new Map(Object.entries(graph?.groups ?? {}));
  const groupNames = names([...groups.values()], 'G', g => `${text(g.kind)} ${text(g.label)}`.trim());
  const cardNames = names(cards, 'A', n => text(n.label) || text(catalog.byId.get(n.product)?.short ?? n.product) || 'Card');
  const placement = (group: string | null): string => {
    const seen = new Set<string>();
    const parts: string[] = [];
    while (group && groupNames.has(group) && !seen.has(group)) {
      seen.add(group);
      parts.push(groupNames.get(group)!);
      group = groups.get(group)?.parent ?? null;
    }
    return parts.reverse().join(' > ') || 'Outside any group';
  };

  const cloud = ["Diagram cards by group (product id | card label | the drawing's own note: proposed settings, not sized, not verified product facts):"];
  if (!cards.length) cloud.push('- (no infrastructure drawn)');
  const connections = referenceIndex('C', cardNames);
  for (const e of Object.values(graph?.edges ?? {})) {
    const label = e.label ? `: ${text(e.label)}` : '';
    connections.pair(e.from, e.to, '->', `${label} (${text(e.kind ?? 'data')})`);
  }
  const byGroup = new Map<string | null, GraphNode[]>();
  for (const n of cards) {
    connections.pair(n.id, n.attachTo, 'attached to');
    if (!byGroup.has(n.group)) byGroup.set(n.group, []);
    byGroup.get(n.group)!.push(n);
  }
  for (const [group, nodes] of byGroup) {
    const where = placement(group);
    cloud.push(where + ':');
    for (const n of nodes) {
      const product = text(n.product);
      const zones = n.zones?.length ? ` | zones ${text(n.zones.join(', '))}` : '';
      const why = n.why ? ` | ${text(n.why, 180)}` : '';
      cloud.push(`- ${product} | ${cardNames.get(n.id)}${zones}${why}`);
      connections.role(n.id, `(${product}), ${where}`);
    }
  }
  if (graph?.recs?.length) {
    cloud.push("Recommended offerings (product id | fit | the drawing's reason, not verified):");
    for (const r of graph.recs) cloud.push(`- ${text(r.product)} | ${text(r.fit)} | ${text(r.why, 180)}`);
  }

  const steps = Object.values(memory.workflow?.nodes ?? {});
  const handoffs = referenceIndex('W', names(steps, 'S', n => text(n.label) || text(n.kind)));
  for (const e of Object.values(memory.workflow?.edges ?? {})) {
    const facts = [text(e.kind), text(e.outcome), text(e.label)];
    if (e.kind === 'loop' && Number.isFinite(e.max)) facts.push(`max ${e.max}`);
    const detail = [...new Set(facts.filter(Boolean))].join(', ');
    handoffs.pair(e.from, e.to, '->', detail ? ` (${detail})` : '');
  }
  // "after" is a layout hint. Only saved links are transitions, and attachments never imply execution order.
  for (const n of steps) handoffs.pair(n.id, n.on, 'attached to');
  for (const n of steps) handoffs.role(n.id, `(${text(n.kind)})`);
  return { cloud, references: [...connections.lines, ...handoffs.lines] };
}
