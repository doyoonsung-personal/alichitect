import snapshot from '../catalog/ecs-budget-rates.json' with { type: 'json' };
import current from '../catalog/ecs-budget-rates-20261208.json' with { type: 'json' };
import ossSnapshot from '../catalog/oss-budget-rates-20261208.json' with { type: 'json' };
import { regionInfo, regionMentions } from './regions.ts';
import type { SessionMemory } from './types.ts';

/** Published reference rates for rough estimates. The unit, region and configuration are part of each rate. */
export interface InfrastructureRate {
  id: string;
  description: string;
  unit: string;
  unitUsd: number;
  source: string;
  asOf: string;
  region: string;
  retired?: true;
}

const checked = '2026-11-04';
const ecs = 'https://www.alibabacloud.com/en/product/ecs/pricing';
const oss = 'https://www.alibabacloud.com/en/product/oss/pricing?_p_lc=1';

// International ECS calculator snapshot, version 2.0.421. For Linux, I/O-optimized VPC instances the source
// instanceTypePrice_2.js fields [4], [5], [8][0], [8][1] are vCPUs, RAM, standard hour and standard month.
// diskPrice.js lists the hourly price for a 100 GiB ESSD data disk. Exclude discounts, images and egress.
const ecsRates: InfrastructureRate[] = [];
for (const [region, table] of Object.entries(snapshot.regions)) {
  const location = regionInfo(region)?.name ?? region;
  for (const [sku, [cpu, ram, hourly, monthly]] of Object.entries(table.linux)) {
    const key = region === 'ap-southeast-1' && sku === 'ecs.g7.large' ? 'sg-g7-large' : region + '-' + sku;
    const name = location + ' ' + sku + ' Linux (' + cpu + ' vCPU, ' + ram + ' GiB); compute only';
    ecsRates.push(
      { id: key + '-hour', region, description: name + ', standard pay-as-you-go.', unit: 'instance-hour', unitUsd: hourly, source: ecs, asOf: checked },
      { id: key + '-subscription', region, description: name + ', one-month subscription.', unit: 'instance-month', unitUsd: monthly, source: ecs, asOf: checked },
    );
  }
  for (const [level, hourly] of Object.entries(table.essd100GiBHourly)) {
    ecsRates.push({ id: region + '-essd-' + level, region, description: location + ' ESSD ' + level + ' data-disk capacity only, pay as you go (100 GiB reference).',
      unit: 'GiB-hour', unitUsd: hourly / 100, source: ecs, asOf: checked });
  }
}

// IDs are permanent snapshots because saved estimates reference them. To change a rate, retire the old
// row and add a new ID; decoding an old report must still yield the rate used when it was prepared.
const legacyRates: readonly InfrastructureRate[] = [
  ...ecsRates,
  { id: 'sg-oss-lrs', region: 'ap-southeast-1', description: 'Singapore OSS Standard LRS storage in the paid tier above 5 GB. Use billable GB only; exclude requests and transfer.',
    unit: 'GB-month', unitUsd: 0.017, source: oss, asOf: checked },
  { id: 'sg-oss-zrs', region: 'ap-southeast-1', description: 'Singapore OSS Standard ZRS storage, all capacity. Requests and transfer billed separately.',
    unit: 'GB-month', unitUsd: 0.02, source: oss, asOf: checked },
  { id: 'seoul-oss-lrs', region: 'ap-northeast-2', description: 'Seoul OSS Standard LRS storage in the paid tier above 5 GB. Use billable GB only; exclude requests and transfer.',
    unit: 'GB-month', unitUsd: 0.016, source: oss, asOf: checked },
  { id: 'smc-tool', region: 'all', description: 'Server Migration Center service fee only. Source egress, intermediate instances, disks, snapshots and labor are separate.',
    unit: 'migration', unitUsd: 0, source: 'https://www.alibabacloud.com/help/en/smc/product-overview/pricing', asOf: checked },
];

// The legacy rows above are immutable, including their provenance and descriptions.
const previousRegions = snapshot.regions as Record<string, { linux: Record<string, number[]>; essd100GiBHourly: Record<string, number> }>;
const currentRegions = current.regions as Record<string, { linux: Record<string, number[]> }>;
const added: InfrastructureRate[] = [];
for (const [region, table] of Object.entries(current.regions)) {
  const location = regionInfo(region)?.name ?? region;
  for (const [sku, [cpu, ram, hourly, monthly]] of Object.entries(table.linux)) {
    if (previousRegions[region]?.linux[sku]) continue;
    const key = `${region}-${sku}-20261208`;
    const name = `${location} ${sku} Linux (${cpu} vCPU, ${ram} GiB); compute only`;
    added.push(
      { id: key + '-hour', region, description: name + ', standard pay-as-you-go.', unit: 'instance-hour', unitUsd: hourly, source: current.source, asOf: current.asOf },
      { id: key + '-subscription', region, description: name + ', one-month subscription.', unit: 'instance-month', unitUsd: monthly, source: current.source, asOf: current.asOf },
    );
  }
  for (const [level, hourly] of Object.entries(table.essd100GiBHourly)) {
    if (previousRegions[region]?.essd100GiBHourly[level] !== undefined) continue;
    added.push({ id: `${region}-essd-${level}-20261208`, region, unit: 'GiB-hour', unitUsd: hourly / 100,
      description: `${location} ESSD ${level} data-disk capacity only, pay as you go (100 GiB reference).`, source: current.source, asOf: current.asOf });
  }
  added.push({ id: `${region}-internet-traffic-20261208`, region, unit: 'GB', unitUsd: table.internetTrafficPerGB,
    description: `${location} ECS internet outbound traffic, pay by traffic per billable GB; excludes bandwidth subscriptions.`, source: current.source, asOf: current.asOf });
}
for (const [region, table] of Object.entries(ossSnapshot.regions)) {
  const location = regionInfo(region)?.name ?? region;
  for (const level of ['lrs', 'zrs', 'egress'] as const) {
    const value = table[level];
    if (value === null || (region === 'ap-southeast-1' && level !== 'egress') || (region === 'ap-northeast-2' && level === 'lrs')) continue;
    added.push({ id: `${region}-oss-${level}-20261208`, region, unit: level === 'egress' ? 'GB' : 'GB-month', unitUsd: value,
      description: level === 'egress' ? `${location} OSS outbound internet traffic, first paid tier above the free 100 GB/month; use billable GB only.`
        : `${location} OSS Standard ${level.toUpperCase()} storage${level === 'lrs' ? ' in the paid tier above 5 GB' : ', all capacity'}. Requests and transfer billed separately.`,
      source: ossSnapshot.source, asOf: ossSnapshot.asOf });
  }
}
export const infrastructureRates: readonly InfrastructureRate[] = [...legacyRates, ...added];

/** An old rate remains readable even when its SKU is no longer on sale. */
export function isOfferedInfrastructureRate(rate: InfrastructureRate): boolean {
  if (rate.retired) return false;
  const sku = rate.description.match(/\becs\.[\w.]+/)?.[0];
  return !sku || !currentRegions[rate.region] || !!currentRegions[rate.region].linux[sku];
}

/** Placement wins over conversational mentions (including superseded locations). */
export function pricingPlacementRegions(memory: Pick<SessionMemory, 'graph' | 'constraints' | 'workflowSettings'>): string[] {
  const ids = [
    ...Object.values(memory.graph.groups).filter(g => g.kind === 'region').flatMap(g => regionMentions(g.id + ' ' + g.label)),
    ...(memory.constraints ?? []).flatMap(c => c.regions ?? []),
    ...(memory.workflowSettings?.region ? [memory.workflowSettings.region] : []),
  ];
  return [...new Set(ids)];
}

export function matchingRegionalRate(rate: InfrastructureRate, region: string): InfrastructureRate | undefined {
  const key = (r: InfrastructureRate) => {
    const sku = r.description.match(/\becs\.[\w.]+/)?.[0];
    if (sku) return 'ecs:' + sku;
    if (/ESSD (PL[01])/.test(r.description)) return r.description.match(/ESSD PL[01]/)![0];
    if (/OSS Standard (LRS|ZRS)/.test(r.description)) return r.description.match(/OSS Standard (LRS|ZRS)/)![0];
    if (/OSS outbound internet/.test(r.description)) return 'oss-egress';
    if (/ECS internet outbound/.test(r.description)) return 'ecs-egress';
    return r.id;
  };
  return infrastructureRates.find(r => r.region === region && r.unit === rate.unit && key(r) === key(rate) && isOfferedInfrastructureRate(r));
}

/** Limit each model prompt to relevant region/SKU combinations. The full snapshot remains available for validation. */
export function infrastructureRatesForContext(text: string, placement?: Pick<SessionMemory, 'graph' | 'constraints' | 'workflowSettings'>): InfrastructureRate[] {
  const lower = text.toLowerCase();
  const placed = placement ? pricingPlacementRegions(placement) : [];
  const hasPlacement = !!placement && (Object.values(placement.graph.groups).some(g => g.kind === 'region') || placed.length > 0);
  const regionIds = new Set(hasPlacement ? placed : regionMentions(text));
  const skus = new Set(Array.from(lower.matchAll(/\b(?:ecs\.)?([cgr]\d+[a-z]*\.(?:\d+xlarge|xlarge|large))\b/g), m => 'ecs.' + m[1]));
  return infrastructureRates.filter(rate => {
    if (!isOfferedInfrastructureRate(rate)) return false;
    if (rate.region !== 'all' && !regionIds.has(rate.region)) return false;
    const sku = rate.description.match(/\becs\.[\w.]+/)?.[0];
    if (!sku) return true; // disks in the candidate regions
    if (skus.size) return skus.has(sku);
    const match = /^ecs\.([cgr])(7|9i)\.(large|xlarge|2xlarge)$/.exec(sku);
    if (!match) return false;
    const hasSeventh = !!currentRegions[rate.region]?.linux[`ecs.${match[1]}7.${match[3]}`] || !!previousRegions[rate.region]?.linux[`ecs.${match[1]}7.${match[3]}`];
    return match[2] === (hasSeventh ? '7' : '9i');
  });
}
