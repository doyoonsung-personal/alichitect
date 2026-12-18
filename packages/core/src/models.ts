// International-site Model Studio catalog. null means the research did not establish a fact.
import type { Lifecycle, WorkflowTask } from './types.ts';

export type Modality = 'text' | 'image' | 'video' | 'audio';
export type VideoResolution = 480 | 720 | 1080;
export interface PriceTier {
  upTo?: number; in?: number; out?: number; thinkingOut?: number; cacheHit?: number;
  cacheRead?: number; cacheWrite?: number; audioIn?: number; audioOut?: number; perUnit?: number;
  resolution?: VideoResolution;
  imageResolution?: '1K' | '2K'; inputPerUnit?: number;
}
export interface ModelPrice { unit: 'mtok' | 'image' | '10k-chars' | 'second'; tiers: PriceTier[] }
export type ModelPriceScope = 'international' | 'global' | 'local';
export interface ModelEntry {
  id: string; name: string; family: 'qwen' | 'wan' | 'happyhorse' | 'happywan'; tier: 'small' | 'mid' | 'large';
  in: Modality[]; out: Modality[]; roles: WorkflowTask[]; functions: boolean | null;
  tools: string[] | null; batch: boolean | null; regions: string[]; status: Lifecycle | 'retiring'; endOfService?: string;
  price?: ModelPrice;
  scopes?: { global?: { regions: string[]; price: ModelPrice }; local?: { regions: string[] } };
  video?: { minSeconds?: number; maxSeconds: number };
  use: string; note?: string; verified: string; source: string;
}
export interface ToolEntry {
  id: string; name: string; fee?: { usd: number; per: number; unit: 'call' | 'page' };
  globalFee?: { usd: number; per: number; unit: 'call' | 'page' };
  freeUntilNotice?: boolean; note?: string; verified: string; source: string;
}
export interface ModelFile { version: string; scope: 'international'; models: ModelEntry[]; tools: ToolEntry[] }
export interface ModelTable {
  version: string; models: ModelEntry[]; byId: Map<string, ModelEntry>; tools: Map<string, ToolEntry>;
  model(id: string): ModelEntry | undefined;
  tool(id: string): ToolEntry | undefined;
  promptRows(): string;
}
export const WORKFLOW_TASKS: readonly WorkflowTask[] = ['classify', 'extract', 'retrieve', 'rerank', 'generate', 'check', 'plan', 'summarise', 'translate', 'transcribe', 'speak', 'see', 'create', 'approve', 'review', 'takeover'];

export const MODEL_STUDIO_REGIONS = ['ap-southeast-1', 'us-east-1', 'eu-central-1', 'ap-northeast-1', 'cn-hongkong'] as const;

export function modelStudioScopes(region: string, models: ModelTable): Array<'international' | 'global'> {
  const options: Array<'international' | 'global'> = [];
  if (region === 'ap-southeast-1' || models.models.some(m => m.scopes?.local?.regions.includes(region))) options.push('international');
  if (models.models.some(m => m.scopes?.global?.regions.includes(region))) options.push('global');
  return options;
}

/** Scope names in the UI follow the published deployment scopes. */
export function modelScopeLabel(scope: ModelPriceScope, region: string): string {
  if (scope === 'international') return 'International';
  if (scope === 'global') return 'Global';
  return ({ 'us-east-1': 'United States', 'eu-central-1': 'European Union', 'ap-northeast-1': 'Japan', 'cn-hongkong': 'Hong Kong (China)' } as Record<string, string>)[region] ?? region;
}

export function resolveModelPrice(model: ModelEntry, region = 'ap-southeast-1', requested: 'international' | 'global' = 'international') {
  const global = model.scopes?.global;
  const hasGlobal = global?.regions.includes(region);
  let scope: ModelPriceScope, priceRegion = region;
  if (requested === 'global' && hasGlobal) scope = 'global';
  else if (region === 'ap-southeast-1') scope = 'international';
  else if (model.scopes?.local?.regions.includes(region)) scope = 'local';
  else if (hasGlobal) scope = 'global';
  else { scope = 'international'; priceRegion = 'ap-southeast-1'; }
  return { price: scope === 'global' ? global!.price : model.price, scope, region: priceRegion,
    asOf: model.verified, source: model.source, fallback: priceRegion !== region,
    switched: priceRegion === region && (scope === 'global') !== (requested === 'global') };
}

export function selectableModel(model: ModelEntry): boolean {
  return model.status === 'ga' || model.status === 'preview';
}

export function createModelTable(file: ModelFile): ModelTable {
  const models = structuredClone(file.models);
  const byId = new Map<string, ModelEntry>();
  const tools = new Map<string, ToolEntry>();
  const ids = new Set<string>();
  for (const entry of [...models, ...file.tools]) {
    if (ids.has(entry.id)) throw new Error(`Duplicate model or tool id: ${entry.id}`);
    ids.add(entry.id);
  }
  for (const tool of file.tools) tools.set(tool.id, structuredClone(tool));
  for (const model of models) {
    if (!['small', 'mid', 'large'].includes(model.tier)) throw new Error(`Unknown tier for ${model.id}`);
    if ([...model.in, ...model.out].some((x) => !['text', 'image', 'video', 'audio'].includes(x))) throw new Error(`Unknown modality for ${model.id}`);
    if (model.roles.some((x) => !WORKFLOW_TASKS.includes(x))) throw new Error(`Unknown role for ${model.id}`);
    if (model.tools?.some((x) => !tools.has(x))) throw new Error(`Unknown tool for ${model.id}`);
    if (model.video && (!model.out.includes('video') || !Number.isFinite(model.video.maxSeconds) || model.video.maxSeconds <= 0
      || (model.video.minSeconds !== undefined && (!Number.isFinite(model.video.minSeconds)
        || model.video.minSeconds <= 0 || model.video.minSeconds > model.video.maxSeconds)))) {
      throw new Error(`Invalid video limits for ${model.id}`);
    }
    if (model.scopes && [...(model.scopes.global?.regions ?? []), ...(model.scopes.local?.regions ?? [])].some(r => !model.regions.includes(r))) {
      throw new Error(`Scope region missing from model regions for ${model.id}`);
    }
    for (const price of [model.price, model.scopes?.global?.price]) {
      if (price?.unit !== 'second') continue;
      const tiers = price.tiers;
      if (model.out.includes('video')) {
        if (!model.video || !model.roles.includes('create') || !tiers.length
          || tiers.some((t) => ![480, 720, 1080].includes(t.resolution ?? 0) || !Number.isFinite(t.perUnit) || t.perUnit! <= 0)
          || new Set(tiers.map((t) => t.resolution)).size !== tiers.length) throw new Error(`Invalid video prices for ${model.id}`);
      } else if (!model.out.includes('audio') || tiers.length !== 1 || !Number.isFinite(tiers[0].perUnit) || tiers[0].perUnit! <= 0) {
        throw new Error(`Invalid audio prices for ${model.id}`);
      }
    }
    byId.set(model.id, model);
  }
  return {
    version: file.version, models, byId, tools,
    model: (id) => byId.get(id), tool: (id) => tools.get(id),
    promptRows: () => {
      const unavailable = models.filter(m => !selectableModel(m));
      const rows = models.filter(selectableModel)
        .map((m) => `${m.id} | ${m.tier} | ${m.in.join(',')}>${m.out.join(',')} | ${m.roles.join(',')} | ${m.note ?? ''}`);
      if (unavailable.length) rows.push('Do not select these models for new workflows; saved workflows may retain them: '
        + unavailable.map(m => `${m.id} (${m.status}${m.endOfService ? ', end of service ' + m.endOfService : ''}; ${m.note ?? ''})`).join('; '));
      return rows.join('\n');
    },
  };
}
