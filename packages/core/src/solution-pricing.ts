import type { SessionMemory } from './types.ts';
import { prefixKey } from './prefix-key.ts';
import { infrastructureRates, matchingRegionalRate, pricingPlacementRegions } from './infrastructure-rates.ts';
import { offeringRates } from './solution-offering-rates.ts';
import { regionMentions } from './regions.ts';
import { normalizeWorkflowEstimateSettings } from './workflow-estimate-settings.ts';

export const PRICING_ASK_LIMIT = 2000;
export const PRICING_HISTORY_LIMIT = 32;
export interface PricingMessage { role: 'user' | 'assistant'; text: string }
export interface PricingItem {
  label: string;
  period: 'monthly' | 'one-time';
  quantity: number;
  quantityNote?: string;
  unit: string;
  unitUsd: number;
  amountUsd: number;
  basis: 'catalog' | 'user' | 'assumption';
  rateId?: string;
  source: string;
  region?: string;
  asOf?: string;
  deploymentRegion?: string;
}
export interface SolutionEstimate {
  currency: 'USD';
  items: PricingItem[];
  monthlyUsd: number | null;
  oneTimeUsd: number | null;
  assumptions: string[];
  unknowns: string[];
}
export interface PricingSession {
  messages: PricingMessage[];
  estimate: SolutionEstimate;
  designKey: string;
  review?: { key: string; lang: PricingRequest['lang']; text: string };
}
export interface PricingRequest {
  sessionId: string;
  lang: 'en' | 'ko' | 'zh' | 'ja';
  memory: SessionMemory;
  ask: string;
  pricing?: PricingSession;
  intent?: 'review';
}

/** A review belongs to the exact facts and conversation that were reviewed, in the requested language. */
export function pricingReviewKey(pricing: PricingSession, lang: PricingRequest['lang']): string {
  return prefixKey('review1', JSON.stringify([pricing.designKey, pricing.estimate, pricing.messages, lang]));
}

/** Replaying a completed review should not reserve a model slot or spend a daily turn. */
export function cachedPricingReview(req: PricingRequest): PricingSession | undefined {
  const { pricing } = req;
  if (req.intent === 'review' && pricing?.review?.lang === req.lang && pricing.designKey === pricingDesignKey(req.memory) &&
      pricing.review.key === pricingReviewKey(pricing, req.lang) && !regionalItems(pricing.estimate.items, req.memory).changed) return pricing;
}

/** Only inputs to the estimate affect this key, independent of map insertion order or canvas layout. */
export function pricingDesignKey(memory: SessionMemory): string {
  let usage = memory.estimate;
  if (usage) {
    try { usage = normalizeWorkflowEstimateSettings(usage, memory.workflow); }
    catch { /* A malformed saved override still gets a distinct key; the API will reject the request. */ }
  }
  const design = {
    graph: memory.graph, workflow: memory.workflow, settings: memory.workflowSettings, usage,
    requirements: memory.requirements, constraints: memory.constraints, assumptions: memory.assumptions,
    originalAsk: memory.turns.find(t => t.role === 'user')?.text,
    latestAsks: memory.turns.filter(t => t.role === 'user').slice(-12).map(t => t.text),
  };
  const stable = JSON.stringify(design, (_key, value: unknown) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  });
  return prefixKey('price1', stable);
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid pricing record');
  return value as Record<string, unknown>;
}
function text(value: unknown, limit: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 2 * limit || Array.from(value).length > limit) {
    throw new Error('invalid pricing text');
  }
  return value.trim();
}
function list(value: unknown, limit: number): unknown[] {
  if (!Array.isArray(value) || value.length > limit) throw new Error('invalid pricing list');
  return value;
}
function number(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1e12) throw new Error('invalid pricing number');
  return value;
}
const notes = (x: unknown): string[] => list(x, 24).map(item => text(item, 500));
const cents = (usd: number): number => Math.round((usd + Number.EPSILON) * 100);
const ratesById = new Map([...infrastructureRates, ...offeringRates].map(rate => [rate.id, rate]));
const seatMinimums = new Map(offeringRates.map(rate => [rate.id, rate.minimumSeats]));

function pricingItem(value: unknown): PricingItem {
  const row = record(value);
  const label = text(row.label, 180);
  const period = row.period;
  if (period !== 'monthly' && period !== 'one-time') throw new Error('invalid pricing period');
  let quantity = number(row.quantity);
  const basis = row.basis;
  if (basis !== 'catalog' && basis !== 'user' && basis !== 'assumption') throw new Error('invalid rate basis');
  let unitUsd: number, unit: string, source: string;
  let rateId: string | undefined;
  if (basis === 'catalog') {
    rateId = text(row.rateId, 100);
    const rate = ratesById.get(rateId);
    if (!rate) throw new Error('unknown catalog rate');
    unitUsd = rate.unitUsd;
    unit = rate.unit;
    source = `${rate.description} · ${rate.region} · ${rate.asOf} · ${rate.source}`;
    const minimum = seatMinimums.get(rateId);
    if (minimum && quantity > 0) quantity = Math.max(minimum, Math.ceil(quantity));
  } else {
    unitUsd = number(row.unitUsd);
    unit = text(row.unit, 100);
    source = text(row.source, 500);
  }
  const rounded = cents(quantity * unitUsd);
  if (!Number.isSafeInteger(rounded)) throw new Error('price exceeds supported range');
  const quantityNote = row.quantityNote == null || row.quantityNote === '' ? undefined : text(row.quantityNote, 300);
  const deploymentRegion = row.deploymentRegion == null ? undefined : text(row.deploymentRegion, 100);
  return { label, period, quantity, ...(quantityNote ? { quantityNote } : {}), unit, unitUsd, amountUsd: rounded / 100,
    basis, ...(rateId ? { rateId, region: ratesById.get(rateId)!.region, asOf: ratesById.get(rateId)!.asOf,
      ...(deploymentRegion ? { deploymentRegion } : {}) } : {}), source };
}

function lineRegions(item: PricingItem, memory?: SessionMemory): string[] {
  const named = item.deploymentRegion ? [item.deploymentRegion] : regionMentions(item.label);
  if (!memory) return named;
  const unresolved = Object.values(memory.graph.groups).filter(g => g.kind === 'region'
    && !regionMentions(g.id + ' ' + g.label).length).map(g => g.label);
  const placed = [...new Set([...pricingPlacementRegions(memory), ...unresolved])];
  const nodeRegions = Object.values(memory.graph.nodes).filter(n => n.label && item.label.toLowerCase().includes(n.label.toLowerCase()))
    .flatMap(n => {
      let group = n.group ? memory.graph.groups[n.group] : undefined;
      const seen = new Set<string>();
      while (group && !seen.has(group.id)) {
        seen.add(group.id);
        if (group.kind === 'region') {
          const regions = regionMentions(group.id + ' ' + group.label);
          return regions.length ? regions : [group.label];
        }
        group = group.parent ? memory.graph.groups[group.parent] : undefined;
      }
      return [];
    });
  if (nodeRegions.length) return [...new Set(nodeRegions)];
  if (placed.length === 1) return placed;
  if (!placed.length) return named;
  // Several deployment regions: a region the label names counts only when the design deploys there.
  const hit = named.filter(r => placed.includes(r));
  return hit.length ? hit : placed;
}

function regionNote(label: string, region: string, corrected: boolean, lang: PricingRequest['lang']): string {
  return ({
    en: corrected ? `${label}: corrected to the ${region} rate; confirm the deployment location.` : `${label}: unpriced; no matching rate for deployment ${region}.`,
    ko: corrected ? `${label}: ${region} 리전 요금으로 수정했습니다. 배포 위치를 확인해 주세요.` : `${label}: 배포 리전 ${region}에 맞는 요금이 없어 미산정입니다.`,
    zh: corrected ? `${label}：已改用 ${region} 的价格，请确认部署位置。` : `${label}：部署区域 ${region} 没有匹配价格，暂未计价。`,
    ja: corrected ? `${label}：${region} の料金に修正しました。デプロイ先を確認してください。` : `${label}：デプロイ先 ${region} に対応する料金がないため、未算定です。`,
  })[lang];
}

/** Shared by new edits and saved estimates. A line keeps a rate that belongs to one of its deployment regions. */
function regionalItems(items: PricingItem[], memory?: SessionMemory, lang: PricingRequest['lang'] = 'en') {
  const assumptions: string[] = [], unknowns: string[] = [];
  let changed = false;
  const rows = items.flatMap(item => {
    if (item.basis !== 'catalog') return [item];
    const rate = ratesById.get(item.rateId!)!;
    if (rate.region === 'all' || rate.region === 'International') return [item];
    const regions = lineRegions(item, memory);
    if (!regions.length) return [item];
    if (regions.includes(rate.region)) return [regions.length === 1 ? { ...item, deploymentRegion: rate.region } : item];
    changed = true;
    const replacement = regions.length === 1 ? matchingRegionalRate(rate, regions[0]) : undefined;
    const note = regionNote(item.label, regions.join(', '), !!replacement, lang);
    if (!replacement) { unknowns.push(note); return []; }
    assumptions.push(note);
    return [pricingItem({ ...item, rateId: replacement.id, deploymentRegion: regions[0] })];
  });
  return { items: rows, assumptions, unknowns, changed };
}

export function solutionPriceBasis(estimate?: SolutionEstimate): Array<{ region: string; asOf: string }> {
  const pairs = new Map<string, { region: string; asOf: string }>();
  for (const item of estimate?.items ?? []) {
    const rate = item.rateId ? ratesById.get(item.rateId) : undefined;
    if (rate) pairs.set(rate.region + ':' + rate.asOf, { region: rate.region, asOf: rate.asOf });
  }
  return [...pairs.values()].sort((a, b) => a.region.localeCompare(b.region) || a.asOf.localeCompare(b.asOf));
}

/** Never trust line amounts, supplied catalog rates or period subtotals from a model, saved session or HTTP client. */
export function calculateSolutionEstimate(value: unknown, memory?: SessionMemory, lang: PricingRequest['lang'] = 'en'): SolutionEstimate {
  const raw = record(value);
  if (raw.currency !== undefined && raw.currency !== 'USD') throw new Error('unsupported estimate currency');
  const regional = regionalItems(list(raw.items, 40).map(pricingItem), memory, lang);
  const items = regional.items;
  function subtotal(period: PricingItem['period']): number | null {
    const selected = items.filter(item => item.period === period);
    if (!selected.length) return null;
    const total = selected.reduce((sum, item) => sum + cents(item.amountUsd), 0);
    if (!Number.isSafeInteger(total)) throw new Error('subtotal exceeds supported range');
    return total / 100;
  }
  return { currency: 'USD', items, monthlyUsd: subtotal('monthly'), oneTimeUsd: subtotal('one-time'),
    assumptions: [...new Set([...regional.assumptions, ...notes(raw.assumptions)])].slice(0, 24),
    unknowns: [...new Set([...regional.unknowns, ...notes(raw.unknowns)])].slice(0, 24) };
}

export function validatePricingSession(value: unknown, memory?: SessionMemory, lang: PricingRequest['lang'] = 'en'): PricingSession {
  const raw = record(value);
  const designKey = text(raw.designKey, 40);
  if (!/^price1:[0-9a-f]{1,8}:\d{1,9}$/.test(designKey)) throw new Error('invalid pricing design key');
  const messages = list(raw.messages, PRICING_HISTORY_LIMIT).map((item): PricingMessage => {
    const { role, text: message } = record(item);
    if (role !== 'assistant' && role !== 'user') throw new Error('invalid pricing speaker');
    return { role, text: text(message, role === 'user' ? PRICING_ASK_LIMIT : 4000) };
  });
  const before = record(raw.estimate);
  const mismatch = regionalItems(list(before.items, 40).map(pricingItem), memory).changed;
  const session: PricingSession = { messages, estimate: calculateSolutionEstimate(raw.estimate, memory, lang),
    designKey: mismatch ? 'price1:0:0' : designKey };
  if (raw.review != null) {
    const review = record(raw.review);
    if ((review.lang === 'en' || review.lang === 'ko' || review.lang === 'zh' || review.lang === 'ja') && review.key === pricingReviewKey(session, review.lang)) {
      session.review = { lang: review.lang, key: review.key, text: text(review.text, 4000) };
    }
  }
  return session;
}
