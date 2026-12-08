// Usage: node tools/pricing/build-ecs-rates.ts <download-directory> <out.json> [--source-version X.Y.Z --as-of YYYY-MM-DD]
// Official 2.0.431 calculator files are data, never executable JavaScript.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import previous from '../../packages/core/catalog/ecs-budget-rates.json' with { type: 'json' };

export const REGIONS = ['ap-southeast-1', 'ap-southeast-3', 'ap-southeast-8', 'ap-southeast-5',
  'ap-southeast-6', 'ap-southeast-7', 'ap-northeast-1', 'ap-northeast-2', 'cn-hongkong',
  'us-east-1', 'us-west-1', 'na-south-1', 'sa-east-1', 'eu-central-1', 'eu-west-1', 'eu-west-2', 'eu-west-3', 'me-east-1'];

export function parsePriceFile(text: string): any {
  // Require the complete assignment wrapper; JSON.parse rejects expressions within it.
  const match = /^\s*var\s+\w+\s*=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(text);
  if (!match) throw new Error('Expected a var assignment containing JSON only');
  return JSON.parse(match[1]);
}

export function buildEcsRates(dir: string, metadata: { sourceVersion?: string; asOf?: string } = {}) {
  const sourceVersion = metadata.sourceVersion ?? '2.0.431', asOf = metadata.asOf ?? '2026-12-08';
  if (!/^\d+\.\d+\.\d+$/.test(sourceVersion)) throw new Error('Expected a numeric source version X.Y.Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || !Number.isFinite(Date.parse(asOf))
    || new Date(asOf).toISOString().slice(0, 10) !== asOf) throw new Error('Expected a valid verification date YYYY-MM-DD');
  const read = (name: string) => parsePriceFile(readFileSync(join(dir, name), 'utf8'));
  const instances = read('instanceTypePrice_2.js'), disks = read('diskPrice.js'), traffic = read('bandWidthPrice.js');
  const types = new Set(Object.values(previous.regions).flatMap(r => Object.keys(r.linux)));
  for (const family of ['c9i', 'g9i', 'r9i']) for (const size of ['large', 'xlarge', '2xlarge', '4xlarge']) types.add(`ecs.${family}.${size}`);
  const positive = (value: unknown): number => {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) throw new Error('Missing or invalid standard price');
    return n;
  };
  const regions: Record<string, { linux: Record<string, number[]>; essd100GiBHourly: Record<string, number>;
    essd100GiBMonthly: Record<string, number>; internetTrafficPerGB: number }> = {};
  for (const region of REGIONS) {
    const linux: Record<string, number[]> = {};
    for (const group of Object.values(instances.linux[region] ?? {}) as any[]) {
      for (const row of group?.vpc?.true ?? []) {
        if (!types.has(row[0])) continue;
        const value = [row[4], row[5], row[8]?.[0], row[8]?.[1]].map(positive);
        if (linux[row[0]] && JSON.stringify(linux[row[0]]) !== JSON.stringify(value)) throw new Error(`Conflicting rows for ${region} ${row[0]}`);
        linux[row[0]] = value;
      }
    }
    if (!Object.keys(linux).length) throw new Error(`No instance rows for ${region}`);
    const essd100GiBHourly: Record<string, number> = {}, essd100GiBMonthly: Record<string, number> = {};
    for (const level of ['PL0', 'PL1']) {
      const row = disks[region]?.data100G?.find((r: any[]) => r[3] === 'cloud_essd' && r[5] === level);
      essd100GiBHourly[level] = positive(row?.[4]?.[1]);
      essd100GiBMonthly[level] = positive(row?.[4]?.[0]);
    }
    const internetTrafficPerGB = positive(traffic[region]?.bandWidthValue?.find((r: any[]) => r[2] === 'GB')?.[3]);
    regions[region] = { linux: Object.fromEntries(Object.entries(linux).sort(([a], [b]) => a.localeCompare(b, 'en'))),
      essd100GiBHourly, essd100GiBMonthly, internetTrafficPerGB };
  }
  return { sourceVersion, asOf,
    source: 'https://www.alibabacloud.com/en/product/ecs-pricing-list/en',
    assets: ['filter_price/instanceTypePrice_2.js', 'disk_price/diskPrice.js', 'bandwidth_price/bandWidthPrice.js']
      .map(path => `https://g.alicdn.com/aliyun/ecs-price-info-intl/${sourceVersion}/price/js_price/` + path), regions };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    'source-version': { type: 'string' }, 'as-of': { type: 'string' },
  } });
  const [dir, out] = positionals;
  if (!dir || !out || positionals.length !== 2) throw new Error('Usage: node tools/pricing/build-ecs-rates.ts <directory> <out.json> [--source-version X.Y.Z --as-of YYYY-MM-DD]');
  writeFileSync(out, JSON.stringify(buildEcsRates(dir, { sourceVersion: values['source-version'], asOf: values['as-of'] }), null, 2) + '\n');
}
