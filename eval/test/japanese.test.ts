
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkCases } from '../lib.ts';
import { checkDraft } from '../proposal/checks.ts';
import { loadCatalog } from '../../packages/core/src/catalog-node.ts';
import { createMemory } from '../../packages/core/src/prompt.ts';
import type { ProposalDraft } from '../../packages/core/src/types.ts';

test('the authored Japanese case validates against its English sibling without changing recorded results', () => {
  const japanese=JSON.parse(readFileSync(new URL('../cases/13-japanese.json',import.meta.url),'utf8'));
  assert.equal(japanese.length,1);
  assert.equal(japanese[0].lang,'ja');
  const english={id:japanese[0].of,category:'pattern',title:'English sibling',reference:'Authored validation stub',turns:[{ask:'Design a web store.'}]};
  assert.deepEqual(checkCases([english,...japanese],loadCatalog()),[]);
});

test('Japanese proposal eval checks homework, counterfactuals, full-width/kanji quantities and stated-need overlap', () => {
  const memory=createMemory();
  memory.turns=[{role:'user',text:'毎月 30 件の注文を確認します。費用は三万円です。'}];
  const draft:ProposalDraft={
    lang:'ja',exec:'毎月３０件です。費用は三万円です。',needs:[],outcomes:[],why:{ecs:'導入しない場合は手動処理が残ります。'},tradeoffs:[],next:['処理件数を確認してください。'],complete:false
  };
  let result=checkDraft('ja-authored',{lang:'ja',draft},memory);
  assert.equal(result.nextHomework,true);
  assert.equal(result.whyCounterfactual.n,1);
  assert.deepEqual(result.unsourcedNumbers,[]);
  draft.exec='費用は五万円です。';
  draft.why={ecs:'手動作業を減らすために使用します。'};
  draft.next=['次回は検証の範囲を合意します。'];
  draft.needs=[{id:'n',need:'注文を確認',answer:'処理を検証します。',source:'stated',quote:'毎月 30 件の注文を確認します。',products:[]}];
  result=checkDraft('ja-authored',{lang:'ja',draft},memory);
  assert.equal(result.nextHomework,false);
  assert.equal(result.whyCounterfactual.n,0);
  assert.deepEqual(result.unsourcedNumbers,['五万']);
  assert.deepEqual(result.statedNoOverlap,[]);
  draft.needs[0].need='海外店舗の広告収益を拡大';
  assert.equal(checkDraft('ja-authored',{lang:'ja',draft},memory).statedNoOverlap.length,1);
});
