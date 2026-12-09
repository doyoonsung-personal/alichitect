import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildEcsRates, parsePriceFile, REGIONS } from '../../../tools/pricing/build-ecs-rates.ts';

test('calculator generator reads JSON text and chooses standard index 8 rather than discounted index 6', () => {
  const dir = mkdtempSync(join(tmpdir(), 'alichitect-pricing-generator-'));
  try {
    // Synthetic wrapper fixtures repeat the verified Singapore sample to exercise each region path.
    const instances = { linux: Object.fromEntries(REGIONS.map(region => [region, { group: { vpc: { true: [
      ['ecs.g7.large', 'linux', region, 'true', 2, 8, ['0.01', '1'], 'vpc', ['0.108', '63.5']],
      ['ecs.unsupported.large', 'linux', region, 'true', 2, 8, ['0.01', '1'], 'vpc', ['0.108', '63.5']],
    ] } } }])) };
    const disks = Object.fromEntries(REGIONS.map(region => [region, { data100G: [
      [region, 'data', '100', 'cloud_essd', ['7.596', '.01266'], 'PL0'],
      [region, 'data', '100', 'cloud_essd', ['15.192', '.02532'], 'PL1'],
    ] }]));
    const traffic = Object.fromEntries(REGIONS.map(region => [region, { bandWidthValue: [[region, '1', 'GB', '.081']] }]));
    for (const [name, data] of [['instanceTypePrice_2.js', instances], ['diskPrice.js', disks], ['bandWidthPrice.js', traffic]] as const) {
      writeFileSync(join(dir, name), 'var data = ' + JSON.stringify(data) + ';');
    }
    const result = buildEcsRates(dir);
    assert.equal(Object.keys(result.regions).length, 18);
    assert.deepEqual(result.regions['ap-southeast-1'].linux, { 'ecs.g7.large': [2, 8, .108, 63.5] });
    assert.equal(result.regions['eu-west-3'].internetTrafficPerGB, .081);
    assert.deepEqual(result.regions['eu-west-3'].essd100GiBHourly, { PL0: .01266, PL1: .02532 });
    const refresh = buildEcsRates(dir, { sourceVersion: '2.0.432', asOf: '2026-12-09' });
    assert.equal(refresh.sourceVersion, '2.0.432');
    assert.equal(refresh.asOf, '2026-12-09');
    assert.ok(refresh.assets.every(url => url.includes('/2.0.432/')));
    assert.deepEqual(refresh.regions, result.regions, 'provenance overrides never alter the parsed prices');
    assert.throws(() => buildEcsRates(dir, { asOf: '2026-02-30' }), /verification date/);
    assert.throws(() => buildEcsRates(dir, { sourceVersion: '../invalid' }), /source version/);
  } finally {
    assert.ok(dir.startsWith(join(tmpdir(), 'alichitect-pricing-generator-')));
    rmSync(dir, { recursive: true });
  }
});

test('calculator parsing refuses executable expressions and trailing script', () => {
  assert.deepEqual(parsePriceFile('var prices = {"a":1};'), { a: 1 });
  assert.throws(() => parsePriceFile('var prices = {"a":(function(){throw 1})()};'));
  assert.throws(() => parsePriceFile('var prices = {}; process.exit(0);'));
});
