
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectReplyLanguage, finalUserContent, createMemory } from '../src/prompt.ts';
import { workflowUserContent } from '../src/workflow-prompt.ts';
import { findRegionMentions, foldText, resolveRegion, resolveRegions, regionMentions, isOpenRegion } from '../src/regions.ts';
import { sayRegionFindings } from '../src/constraints.ts';
import { customerWords, RESIDENCY_ASK, estimateProposalTokens } from '../src/proposal-prompt.ts';
import { compactSessionTitle, draftSessionTitle } from '../src/session-title.ts';
import { validateOp } from '../src/validate.ts';
import { loadCatalog } from '../src/catalog-node.ts';
import { createCtx } from '../src/reducer.ts';
import { correctedBy, unsettled } from '../src/asks.ts';

test('Japanese detection: short, Latin product names, half-width kana, kana first; kanji-only remains Chinese', () => {
  for (const text of ['はい', 'を', 'WAFも', 'Alibaba Cloud ECS と OSS', 'ECS ALB ApsaraDB RDS に', 'ﾊﾞｯｸｱｯﾌﾟ', '東京で処理します']) {
    assert.equal(detectReplyLanguage(text), 'Japanese', text);
    assert.match(finalUserContent(createMemory(), text), /REPLY LANGUAGE: Japanese/);
    assert.match(workflowUserContent(createMemory(), text), /REPLY LANGUAGE: Japanese/);
  }
  assert.equal(detectReplyLanguage('東京保存'), 'Chinese');
  assert.equal(detectReplyLanguage('ECS ALB RDS'), null);
  assert.match(finalUserContent(createMemory(), '作成してください'), /です・ます体/);
  assert.match(workflowUserContent(createMemory(), '作成してください'), /米ドル/);
});

test('Japanese regions cover every existing location and country without changing ids', () => {
  const cases: Array<[string, string]> = [
    ['シンガポール','ap-southeast-1'], ['クアラルンプール','ap-southeast-3'], ['ジョホールバル','ap-southeast-8'],
    ['ジャカルタ','ap-southeast-5'], ['マニラ','ap-southeast-6'], ['バンコク','ap-southeast-7'],
    ['東京','ap-northeast-1'], ['大阪','ap-northeast-1'], ['ソウル','ap-northeast-2'], ['香港','cn-hongkong'],
    ['バージニア','us-east-1'], ['シリコンバレー','us-west-1'], ['メキシコ','na-south-1'], ['サンパウロ','sa-east-1'],
    ['フランクフルト','eu-central-1'], ['ロンドン','eu-west-1'], ['パリ','eu-west-2'], ['ドバイ','me-east-1'],
    ['シドニー','ap-southeast-2'], ['ムンバイ','ap-south-1'], ['アムステルダム','eu-west-3'], ['リヤド','me-central-1'],
    ['杭州','cn-hangzhou'], ['上海','cn-shanghai'], ['北京','cn-beijing'], ['深セン','cn-shenzhen'], ['張家口','cn-zhangjiakou'],
    ['台湾','x-taiwan'], ['ベトナム','x-vietnam'], ['カナダ','x-canada'], ['アイルランド','x-ireland'], ['スペイン','x-spain'],
    ['イタリア','x-italy'], ['スウェーデン','x-sweden'], ['ポーランド','x-poland'], ['スイス','x-switzerland'],
    ['ロシア','x-russia'], ['トルコ','x-turkey'], ['イスラエル','x-israel'], ['エジプト','x-egypt'],
    ['南アフリカ','x-south-africa'], ['アルゼンチン','x-argentina'], ['ニュージーランド','x-new-zealand'],
    ['パキスタン','x-pakistan'], ['バングラデシュ','x-bangladesh'], ['スリランカ','x-sri-lanka'],
    ['カタール','x-qatar'], ['カンボジア','x-cambodia'], ['モンゴル','x-mongolia'],
    ['韓国','ap-northeast-2'], ['ドイツ','eu-central-1'], ['英国','eu-west-1'], ['イギリス','eu-west-1'],
    ['インドネシア','ap-southeast-5'], ['フィリピン','ap-southeast-6'], ['タイ','ap-southeast-7'], ['オランダ','eu-west-3'],
    ['サウジアラビア','me-central-1']
  ];
  for (const [name,id] of cases) assert.equal(resolveRegion(name), id, name);
  for (const country of ['米国', 'アメリカ']) assert.deepEqual(resolveRegions(country), ['us-east-1','us-west-1']);
  assert.deepEqual(resolveRegions('マレーシア'), ['ap-southeast-3','ap-southeast-8']);
  for (const country of ['中国','中国本土']) assert.deepEqual(resolveRegions(country), ['cn-hangzhou','cn-shanghai','cn-beijing','cn-shenzhen','cn-zhangjiakou']);
  assert.equal(isOpenRegion('eu-west-3'), true, 'Amsterdam released 2026, two zones');
  assert.equal(isOpenRegion('me-central-1'), false, 'Riyadh remains a partner region');
  assert.equal(isOpenRegion('ap-southeast-2'), false);
});

test('Japanese region normalization preserves folded offsets, dakuten and longest matches; language names are not places', () => {
  const text = 'ＡＬＢ をｼﾞｮﾎｰﾙﾊﾞﾙとシンカ\u3099ポールへ配置';
  const folded = foldText(text);
  const mentions = findRegionMentions(text);
  assert.deepEqual(mentions.map(m => m.ids), [['ap-southeast-8'], ['ap-southeast-1']]);
  for (const m of mentions) assert.equal(folded.slice(m.start,m.end), m.text);
  for (const text of ['英語、韓国語、中国語、タイ語、ドイツ語、日本語', 'タイプとタイムアウトとタイトル', 'インドア', 'ジャカルタ EE', 'EU規制と欧州連合の法令', 'ローマ字とパリティ', '日本円とスイスフラン']) assert.deepEqual(regionMentions(text), [], text);
  assert.deepEqual(regionMentions('タイリージョン'), ['ap-southeast-7']);
  assert.deepEqual(regionMentions('インドネシアとインド'), ['ap-southeast-5','ap-south-1']);
  assert.equal(validateOp({t:'req',text:'データをアムステルダムに保存',regions:['アムステルダム']}, loadCatalog(), createCtx()).op?.t, 'req');
});

test('Japanese data actions: each affirmative foreign placement is blocked and its negated counterpart is allowed', () => {
  const err=(t:string)=>sayRegionFindings(t,['ap-southeast-1']).some(f=>f.severity==='error');
  for (const action of ['保存','保管','格納','複製','レプリケーション','バックアップ','同期','転送','移行','移転','デプロイ','配置','処理']) {
    assert.ok(err('東京でデータを'+action+'します。'), action);
    for(const tail of ['しない','しません','を行わない','を行いません','せず','は禁止','は不可','は対象外','は見送り','は取りやめ']) {
      assert.equal(err('東京でデータを'+action+tail+'。'),false, action+tail);
    }
    assert.equal(err('東京で禁止の'+action+'。'),false,action+' before');
  }
});

test('Japanese residency: contrast, same-region, people, ruled-out regions, questions and benign adverbs', () => {
  const err=(t:string)=>sayRegionFindings(t,['ap-southeast-1']).some(f=>f.severity==='error');
  for(const text of [
    '同一リージョンではなく別のリージョンで保存します。','同一リージョンと別のリージョンに保存します。','別のリージョンにバックアップします。','リージョン間で同期します。','国外に転送します。',
    'シンガポールに保存します。ただし、東京にバックアップします。','東京に保存しません。しかし、ソウルに転送します。',
    '東京に保存しませんが、ソウルに転送します。','東京に保存してソウルに転送しません。',
    '東京に保存すると処理は遅延しません。','遅延なしで東京に複製します。','停止せずに東京に移行します。','東京に保存しますか？はい、設定済みです。'
  ]) assert.ok(err(text),text);
  for(const text of [
    'リージョン間ではなく同一リージョン内で複製します。','同一リージョン内のゾーン間で複製します。','リージョン間で同期しません。','国外への転送は禁止です。',
    '東京のユーザーのデータをシンガポールに保存します。','顧客は東京にいます。シンガポールに保存します。',
    '東京ではなくシンガポールに保存します。','東京以外のシンガポールに保存します。',
    '東京に保存しますか？','東京にバックアップする案は見送りました。','東京に保存する案ですが、その計画は却下しました。',
    '日本語を処理します。'
  ]) assert.equal(err(text),false,text);
});

test('Japanese corrections strip the app wrapper but preserve the actual answer and ordinary quotations', () => {
  assert.equal(customerWords('前提「東京に保存が必須」について：シンガポールを使ってください。'), 'シンガポールを使ってください。');
  assert.equal(customerWords('前提「東京に保存」について：実際には ソウル です。'), '実際には ソウル です。');
  assert.equal(customerWords('「東京に保存」は要件です。'), '「東京に保存」は要件です。');
  assert.equal(RESIDENCY_ASK.test(customerWords('前提「国外への転送」について：承認は必要です。')), false);
  for(const text of ['国内保存','海外への転送は禁止','日本国内で保存','データ所在地','データの保管場所']) assert.ok(RESIDENCY_ASK.test(text),text);
  for(const text of ['日本語で説明してください','国外の顧客向けです','保存ボタンの色']) assert.equal(RESIDENCY_ASK.test(text),false,text);
  assert.equal(estimateProposalTokens('ﾊﾞｯｸｱｯﾌﾟ'), Array.from('ﾊﾞｯｸｱｯﾌﾟ').length);
  for (const text of ['チーム', 'ﾁｰﾑ']) assert.equal(estimateProposalTokens(text), text.length);
  assert.equal(estimateProposalTokens('𠮷'), 2); // one Han code point plus the existing UTF-16 overhead: conservative
});

test('Japanese titles use a 24-character prompt and retain a code-point-safe fallback', async () => {
  const brief='日本の店舗在庫を管理します。📦'.repeat(10);
  const fallback=compactSessionTitle(brief);
  assert.equal(Array.from(fallback).length,60);
  assert.equal(fallback.isWellFormed(),true);
  const result=await draftSessionTitle(brief,{apiKey:'fake',fetchImpl:async(_url,init)=>{
    assert.match(String(init?.body),/Japanese.*24 characters/);
    return new Response('data: '+JSON.stringify({choices:[{delta:{content:'{"title":"店舗在庫の管理"}'},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n');
  }});
  assert.equal(result.title,'店舗在庫の管理');
});

test('Japanese assumption quotes and full-width text keep the existing correction semantics', () => {
  assert.equal(correctedBy('前提「ＥＣＳ を使用」について：変更します。', {text:'ECS を使用'}), true);
  assert.equal(correctedBy('「無関係な前提」について説明します。', {text:'ECS を使用'}), false);
  assert.deepEqual(unsettled([{id:'a',text:'東京に保存します'}],['東京に保存します']), []);
});

test('Japanese rules do not change Chinese say lines, and katakana loanwords are not places', () => {
  const sg = ['ap-southeast-1'];
  const errors = (text: string) => sayRegionFindings(text, sg).filter((f) => f.severity === 'error').map((f) => f.verb);
  // 配置 means "configure" and 同期 "the same period" in Chinese: neither places data.
  assert.deepEqual(errors('可以在东京配置加速。'), []);
  assert.deepEqual(errors('与去年同期相比，东京的流量更高。'), []);
  // 不可 after a data word is part of 不可或缺 here, not a Japanese refusal.
  assert.deepEqual(errors('东京的备份不可或缺。'), ['备份']);
  // 一方面 is not the Japanese conjunction: the Chinese clause stays whole.
  assert.deepEqual(errors('另一方面数据备份到东京。'), ['备份']);
  // Beside hiragana the same two words place data, and a Japanese refusal still clears it.
  assert.deepEqual(errors('データベースを東京に配置します。'), ['配置']);
  assert.deepEqual(errors('データを東京と同期します。'), ['同期']);
  assert.deepEqual(errors('東京へのバックアップは禁止します。'), []);
  assert.deepEqual(errors('一方でバックアップは東京に保存します。'), ['バックアップ']);
  for (const text of ['バックアップのアドバイスを保存します。', 'スタイルを保存します。', 'リアルタイムで同期します。', 'データをデリートします。',
    'バックアップウインドウを設定します。', 'タイトなスケジュールで移行します。', 'タイポを修正します。']) {
    assert.deepEqual(regionMentions(text), [], text);
  }
  assert.deepEqual(regionMentions('タイとインドとドバイとデリーに配置します。'), ['ap-southeast-7', 'ap-south-1', 'me-east-1']);
  assert.deepEqual(regionMentions('アリババクラウドシンガポールリージョン'), ['ap-southeast-1']);
  assert.deepEqual(regionMentions('タイリージョン'), ['ap-southeast-7']);
});
