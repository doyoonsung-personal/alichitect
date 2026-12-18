// The few words the canvas prints that strings.json does not carry (frame names the layout writes in English, the
// legend, the zoom value, accessible names). Reviewed against the glossary in strings.json; first drafted by Qwen
// (qwen3.8-flash) and corrected by hand: revision = 리비전/修订, zones = 가용 영역/可用区, region = 리전/地域.
// Kept local so the canvas track does not edit the shared strings file; the inspection pass may merge these keys there.
import translations from './locales.json' with { type: 'json' };
import type { Lang, Vars } from '../i18n/t.ts';

const T = {
  'lane.storage': { en: 'Storage', ko: '스토리지', zh: '存储', ja: 'ストレージ' },
  'lane.ai': { en: 'AI', ko: 'AI', zh: 'AI', ja: 'AI' },
  'lane.analytics': { en: 'Analytics', ko: '분석', zh: '分析', ja: '分析' },
  'lane.integration': { en: 'Integration', ko: '통합', zh: '集成', ja: '統合' },
  'lane.compute': { en: 'Compute', ko: '컴퓨팅', zh: '计算', ja: 'コンピューティング' },
  'lane.ops': { en: 'Operations', ko: '운영', zh: '运维', ja: '運用' },
  'lane.security': { en: 'Security', ko: '보안', zh: '安全', ja: 'セキュリティ' },
  'lane.network': { en: 'Network', ko: '네트워크', zh: '网络', ja: 'ネットワーク' },
  'frame.region': { en: 'Region', ko: '리전', zh: '地域', ja: 'リージョン' },
  'frame.vpc': { en: 'VPC', ko: 'VPC', zh: 'VPC', ja: 'VPC' },
  'frame.internet': { en: 'Internet', ko: '인터넷', zh: '互联网', ja: 'インターネット' },
  'frame.onprem': { en: 'On-premises', ko: '온프레미스', zh: '本地', ja: 'オンプレミス' },
  'frame.global': { en: 'Global', ko: '글로벌', zh: '全球', ja: 'グローバル' },
  'frame.zone': { en: 'Zone {letter}', ko: '가용 영역 {letter}', zh: '可用区 {letter}', ja: 'ゾーン {letter}' },
  'legend.path': { en: 'Request path', ko: '요청 경로', zh: '请求路径', ja: 'リクエスト経路' },
  'conn.heading': { en: 'Connections', ko: '연결', zh: '连接', ja: '接続' },
  'zoom.value': { en: 'Zoom {value}', ko: '배율 {value}', zh: '缩放 {value}', ja: 'ズーム {value}' },
  'zoom.floor': { en: 'Below the readable size', ko: '읽을 수 있는 크기 이하', zh: '低于可读大小', ja: '読みやすいサイズ未満' },
  'badge.on': { en: '{badge} on {host}', ko: '{host}에 적용된 {badge}', zh: '{badge}（附加于 {host}）', ja: '{host} に付属する {badge}' },
  'card.zones': { en: 'zones {list}', ko: '가용 영역 {list}', zh: '可用区 {list}', ja: 'ゾーン {list}' },
  'card.caution': { en: 'Lifecycle note', ko: '수명 주기 안내', zh: '生命周期说明', ja: 'ライフサイクルに関する注意' },
  'card.revTag': { en: 'Revision {n}', ko: '리비전 {n}', zh: '修订 {n}', ja: 'リビジョン {n}' },
  'card.building': { en: 'Added in this revision', ko: '이 리비전에서 추가됨', zh: '本次修订新增', ja: 'このリビジョンで追加' },
  'canvas.keys': { en: 'Arrow keys move between products. Enter opens details. F fits the diagram.', ko: '방향키로 제품 사이를 이동하고, Enter로 상세 정보를 엽니다. F로 다이어그램을 화면에 맞춥니다.', zh: '用方向键在产品间移动，按 Enter 打开详情，按 F 适应视图。', ja: '矢印キーでプロダクト間を移動します。Enter キーで詳細を開きます。F キーで構成図を画面に合わせます。' },
  'pop.lifecycle.preview': { en: 'In preview.', ko: '미리보기 단계입니다.', zh: '预览阶段。', ja: 'プレビュー段階です。' },
  'pop.lifecycle.legacy': { en: 'Legacy product.', ko: '레거시 제품입니다.', zh: '旧版产品。', ja: 'レガシープロダクトです。' },
  'pop.lifecycle.noNew': { en: 'No longer sold to new customers.', ko: '신규 고객에게는 판매하지 않습니다.', zh: '不再向新客户销售。', ja: '新規のお客様への販売は終了しています。' },
  'pop.lifecycle.retired': { en: 'Retired.', ko: '판매가 종료되었습니다.', zh: '已停售。', ja: '販売終了です。' },
  'pop.lifecycle.chinaOnly': { en: 'Sold only on the China site.', ko: '중국 사이트에서만 판매합니다.', zh: '仅在中国站销售。', ja: '中国サイトでのみ販売しています。' },
  'pop.lifecycle.restricted': { en: 'Available after an application is approved.', ko: '신청 승인 후 사용할 수 있습니다.', zh: '需申请并通过审批后使用。', ja: '申請が承認されると利用できます。' },
  'pop.lifecycle.announced': { en: 'Announced, not yet sold.', ko: '발표되었으며 아직 판매 전입니다.', zh: '已发布，暂未销售。', ja: '発表済みですが、まだ販売されていません。' },
} as const;

export type LabelKey = keyof typeof T;

export function label(lang: Lang, key: LabelKey, vars?: Vars): string {
  const row = T[key];
  const tpl: string = lang === 'en' || lang === 'ko' || lang === 'zh' || lang === 'ja' ? row[lang] : translations[lang][key];
  return vars ? tpl.replace(/\{(\w+)\}/g, (m, k: string) => (Object.hasOwn(vars, k) ? String(vars[k]) : m)) : tpl;
}

/** The shelf lane label for a layout lane id ('storage', 'ops' ...), or undefined when the lane has no local name. */
export function laneLabelKey(lane: string): LabelKey | undefined {
  const k = `lane.${lane}`;
  return Object.hasOwn(T, k) ? (k as LabelKey) : undefined;
}
