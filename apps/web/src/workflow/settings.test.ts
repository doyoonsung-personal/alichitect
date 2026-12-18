import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approvalOverride } from './settings.ts';
test('approval choices remove both old overrides', () => {
  assert.deepEqual(approvalOverride({ approvalOn: ['send'], approvalOff: ['send', 'pay'] }, 'send', 'default'),
    { approvalOn: [], approvalOff: ['pay'] });
});
