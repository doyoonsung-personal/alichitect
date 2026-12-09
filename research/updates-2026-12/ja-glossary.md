# Japanese glossary for Alichitect

Binding for every Japanese string, together with `ja-style.md`. One English term, one Japanese term. The Korean and Chinese columns show how each term was understood in the existing translations.

## Screen parts

| English | Korean | Chinese | Japanese | Note |
|---|---|---|---|---|
| console | 콘솔 | 控制台 | コンソール | `header.focusDiagram`, `header.showConsole`. The chat/record column, not a cloud console. |
| revision record / revision history | 리비전 이력 | 修订历史 | リビジョン履歴 | Ruling. `console.label`, `rev.heading` "Revision history". |
| record (the list of revisions) | 이력 | 历史 | 履歴 | Ruling. `panel.rev` "show in the record". A "recorded session" stays 記録済みセッション (`offline.replay`). |
| record (design record, report section) | 설계 기록 | 设计记录 | 設計記録 | Second sense, now grounded: `record.heading` "Design record", `record.intro`. Not the revision list. |
| canvas | (not named; diagram area) | (not named) | キャンバス | `canvas.label`. キャンバス is the surface, 構成図 is what is on it. |
| panel | (not named; product table) | (not named) | パネル | `panel.title`, `workflow.panel.title`. Key names only. |
| menu | 메뉴 | 账号／主题 | メニュー | `header.languageMenu`, `theme.menu`, `account.menu`, `release.mcpHow` "account menu". |
| session list / sessions | 세션 목록 | 会话列表 | セッション一覧 | `header.sessions`. Both English forms → セッション一覧. |
| session | 세션 | 会话 | セッション | Counter 件. Also the sign-in sense: `login.reset`, `account.passwordIntro`, `mcp.intro`. |
| untitled session | 제목 없는 세션 | 未命名会话 | 無題のセッション | `header.untitled`. |
| message box / composer | 메시지 입력란 | 消息输入框 | メッセージ入力欄 | `skip.toComposer`, `composer.label`. |
| message | 메시지 | 消息 | メッセージ | `composer.label`, `pricing.answer`, `session-busy`. |
| revision | 리비전 | 修订 | リビジョン | Confirmed. `rec.revision`, `rev.revision`, `card.revTag`「リビジョン {n}」, `cover.revisions`. `.one`/`.other` identical. |
| summary | 요약 | 摘要 | 要約 | `rec.summaryHeading`, `rec.showSummary`, `summary.heading`. Distinct from エグゼクティブサマリー and 概要. |
| overview | 개요 | 概览 | 概要 | `diagram.overview` "Workflow overview"「ワークフロー概要」. Architecture overview → アーキテクチャ概要 (no exact key; pattern from `diagram.overview` + `diagram.heading`). |
| theme | 테마 | 主题 | テーマ | `theme.menu`, `theme.title`; light/dark/system = ライト／ダーク／システム (`theme.light`, `.dark`, `.system`). |
| language | 언어 | 语言 | 言語 | `header.language`, `lang.label`, `release.language`. |
| changelog | 업데이트 기록 | 更新日志 | 更新履歴 | `header.changelog`, `release.changelog`, `release.minimize`. |
| what's new | 업데이트 안내 | 新功能 | 新機能 | `release.title` "What's new in Alichitect", `release.preview`. |
| focus (design focus) | 설계 대상 | 设计重点 | 設計対象 | `focus.label`; `focus.cloud` クラウドアーキテクチャ, `focus.workflow` AI とエージェント. |
| guided discovery | 활용 사례 찾기 | 探索应用场景 | ユースケース探索 | Ruling. `discovery.name`. The button is 「ユースケースを探す」 (`landing.discovery.open`). |
| brief | 요청（내용） | 需求描述 | 依頼内容 | `canvas.reading`, `discovery.brief`, `mcp.workflowTitle` "client brief", `mcp.read` "workshop briefs", `mcp.workflowPrompt`. Never リクエスト. |
| lane | 레인 | 泳道 | レーン | Now grounded: `lane.storage` ストレージ, `lane.ai` AI, `lane.analytics` 分析, `lane.integration` 統合, `lane.compute` コンピューティング, `lane.ops` 運用, `lane.security` セキュリティ, `lane.network` ネットワーク. |
| card | 카드 | 卡片 | カード | `fix.containment`, `card.zones`, `card.caution`, `card.revTag`. Counter 個. |
| node | 카드 (card) | 卡片 (card) | カード | node / card → カード. Counter 個. |
| host | 호스트 | 宿主 | ホスト | `rec.on`, `pop.attachedTo`, `panel.onHost`, `badge.on`, `components.attachedTo`. |
| group / frame | 그룹／프레임 | 框 | グループ | Confirmed. `panel.group.*`, `fix.missingGroup`; frame names now grounded: `frame.region` リージョン, `frame.vpc` VPC, `frame.internet` インターネット, `frame.onprem` オンプレミス, `frame.global` グローバル, `frame.zone`「ゾーン {letter}」. |
| edge (connection) | 연결 | 连接 | 接続 | `rec.connections.other`, `conn.heading`, `panel.edge.*`, `diagram.connections`. Counter 個. |
| edge network | 엣지 네트워크 | 边缘网络 | エッジネットワーク | Confirmed. `panel.group.edge` — a different sense of "edge". |
| legend | 범례 | 图例 | 凡例 | `legend.path`, `diagram.legend.*` (request path リクエスト経路, data flow データフロー, asynchronous 非同期, DNS resolution DNS 解決). |
| region | 리전 | 地域 | リージョン | `workflow.settings.region`, `frame.region`, `pricing.askRegion`. |
| zone / availability zone | 가용 영역 | 可用区 | ゾーン | Ruling. `frame.zone`「ゾーン {letter}」, `card.zones`「ゾーン {list}」, `rec.zones`, `panel.zone.one`. Never アベイラビリティーゾーン. |
| zoom (value) | 배율 | 缩放 | ズーム | `zoom.value`「ズーム {value}」, `zoom.floor`「読みやすいサイズ未満」. |
| attachment (attached step) | 연결된 단계 | 附属步骤 | 付属ステップ | `workflow.attachments.title`, `.count.other`, `diagram.legend.attached`. |
| attach | 부착 | 附加于 | 付属する | `pop.attachedTo`「{host} に付属」, `components.attachedTo`, `badge.on`, `diagram.legend.badge`「配置先のプロダクトに付属」. Distinct from 接続. |
| product | 제품 | 产品 | プロダクト | Ruling: everywhere, including report prose. `panel.title`, `panel.col.product`, `components.intro`, `cover.products`, `needs.products`, `app.footer`. |
| service | 서비스 | 服务 | サービス | `workflow.col.services`, `mapping.services`, `references.heading`. |
| drawing service | 그리기 서비스 | 绘图服务 | 描画サービス | `offline.title`, `error.network`. |
| drafting service (proposal) | 제안서 작성 서비스 | 提案撰写服务 | 提案書作成サービス | `overlay.unavailable` "needs the drafting service". Distinct from 描画サービス. |
| builder | 빌더 | 构建器 | ビルダー | `admin.openApp`「ビルダーを開く」, `theme.intro`. The full name Architecture Builder stays in Latin script. |
| IDE | IDE | IDE | IDE | `release.mcp`, `mcp.connect`「エージェント対応 IDE を接続」, `mcp.setupServer`. Latin script. |
| prompt (starter prompt) | 시작 프롬프트 | 起始提示词 | プロンプト（開始プロンプト） | `mcp.copyPrompt`「開始プロンプトをコピー」, `release.mcpHow`. |
| workshop | 워크숍 | 研讨会 | ワークショップ | `mcp.workshopTitle`「お客様ワークショップを準備」, `mcp.read`, `mcp.workshopIntro`. |
| deck (slides) | 발표자료 | 演示文稿 | 発表資料 | `mcp.workshopIntro`, `mcp.workshopPrompt` "local standalone HTML deck"「ローカル HTML の発表資料」. |
| server URL / endpoint | 서버 URL／엔드포인트 | 服务器 URL／端点 | サーバー URL／エンドポイント | `mcp.setupServer`, `mcp.intro` "MCP endpoint", `release.keysAlt`. |
| request header / bearer header | 요청 헤더 | 请求头 | リクエストヘッダー／Bearer ヘッダー | `mcp.setupAuth`, `mcp.setupTrouble`. Authorization and Bearer stay in Latin script. |
| tool list | 도구 목록 | 工具列表 | ツール一覧 | `mcp.setupVerify`, `release.keysAlt`. |
| reference (C1, G1 marker) | 번호 | 编号 | 参照番号 | `diagram.reference`, `diagram.references`, `diagram.connectionGuide`. Different sense from references (参考資料). |

## Things a design has

| English | Korean | Chinese | Japanese | Note |
|---|---|---|---|---|
| requirement | 요구 사항 | 需求 | 要件 | `req.heading`, `summary.requirements`, `mcp.workflowPrompt` "confirmed requirements". |
| assumption | 가정 | 假设 | 前提 | `pricing.assumptions`, `asm.label`, `summary.assumptions`, `cost.assumptions`, `workflow.confirm`. |
| sizing assumptions | 규모 산정 가정 | 规模估算假设 | 規模算定の前提 | `price.assumptions`. A named report heading; still 前提, not 仮定. |
| planning assumption | 계획용 가정 | 规划假设 | 計画用の前提 | `price.assumption`. |
| constraint | 제약 조건 | 约束条件 | 制約 | Ruling: heading 「制約条件」. `summary.constraints`, `summary.constraintsNone`, `mcp.workflowPrompt`. Separate from 要件. |
| pinned requirement | 고정된 요구 사항 | 已固定的需求 | 固定された要件 | `rec.summaryNote`, `live.reqPinned`, `summary.requirements`, `summary.pinnedIn`. |
| held / met | 충족 | 满足 | 充足 | `req.held`, `rec.reqHeld`, `req.heldByFix`. |
| not met | 충족하지 못함 | 未满足 | 未充足 | `req.notMet`, `req.broken`, `live.reqBroken`. |
| at risk | 위반 가능 | 有风险 | 違反のおそれ | `req.risk`, `req.atRisk`. |
| not yet checked | 아직 확인되지 않음 | 尚未检查 | 未確認 | `req.checking` "Not yet checked". Distinct from 確認中 (in progress). |
| ruled out | 제외됨 | 已排除 | 除外 | `req.ruledOut`, `summary.ruledOut`「除外：{products}」. |
| exclusions | 제외 항목 | 未计入的费用 | 除外項目 | `price.open` "Open questions and exclusions", `mcp.workflowPrompt`. |
| not covered | 포함되지 않음 | 未覆盖 | 未対応 | `rec.gap`, `recs.gaps`. |
| alternative | 대안 | 替代方案 | 代替案 | Ruling. `summary.alternative`「代替案：{alt}」. |
| open questions | 미결 질문 | 待决问题 | 未解決の質問 | Ruling. `summary.questions`, `workflow.questions`, `questions.heading`, `price.open`. |
| still to confirm | 확인이 필요한 사항 | 待确认事项 | 確認が必要な事項 | Ruling. `pricing.unknowns`. |
| added / removed / replaced / changed | 추가됨／제거됨／교체됨／변경됨 | 已添加／已移除／已替换／已更改 | 追加／削除／置換／変更 | `rec.added`〜`rec.changed`, `card.building`「このリビジョンで追加」. |
| connection | 연결 | 连接 | 接続 | Same term as graph "edge". `conn.heading`, `conn.from` 接続元, `conn.to` 接続先, `conn.label` 伝送内容, `conn.kind` タイプ. |
| placement fix | 배치 수정 | 位置修正 | 配置の修正 | `rec.autoFixes.other`, `fix.generic`. |
| recommendation | 추천 | 推荐 | 推奨 | `rec.recommended`, `panel.recs.other`, `recs.heading`, `components.fit.primary` "Recommended". |
| primary / complement | 주 추천／보조 추천 | 首选／补充 | 第一候補／補完 | Ruling. `canvas.primary`, `canvas.complement`. |
| fit | 적합도 | 适配度 | 適合度 | `recs.fit`, `recs.why`「適合する理由」. |
| optional | 선택 | 可选 | 任意 | `rec.optional`, `components.fit.complement` "Optional". |
| planned | 계획됨 | 计划中 | 計画中 | `rec.planned`, `rec.plan`. |
| lifecycle flag | 판매 종료／신규 구매 불가／신청 필요 | 已停售／停止新购／需申请 | 販売終了／新規購入不可／申請が必要 | Rulings: retired 販売終了, legacy レガシー. `panel.flag.*`, `pop.lifecycle.retired`「販売終了です。」, `.legacy`「レガシープロダクトです。」, `.noNew`, `.restricted`, `.preview` プレビュー, `.chinaOnly` 中国サイト限定, `.announced` 発表済み・未提供. |
| lifecycle note | 수명 주기 안내 | 生命周期说明 | ライフサイクルに関する注意 | `card.caution`, `components.notes`「ライフサイクルと提供状況」. |
| components | 구성 요소 | 组件 | 構成要素 | `components.heading`, `components.role`「この設計での役割」, `components.what`「機能」, `components.why`「採用理由」, `overlay.step.why`. |
| official documentation | 공식 문서 | 官方文档 | 公式ドキュメント | `components.docs`, `components.noDocs`「ドキュメントのリンクはまだありません」. |
| customer priorities | 고객 우선순위 | 客户优先事项 | お客様の優先事項 | `overlay.step.needs`, `needs.heading`, `needs.intro`. |
| business outcomes | 비즈니스 성과 | 业务成果 | 事業成果 | `overlay.step.outcomes`, `exec.outcomes`「この設計が実現すること」. |
| success criteria | 성공 기준 | 成功标准 | 成功基準 | `mcp.workflowPrompt`. |
| business problem | 비즈니스 문제 | 业务问题 | ビジネス課題 | `mcp.workflowPrompt`. |
| migration scope | 마이그레이션 범위 | 迁移范围 | 移行範囲 | `next.pricing`, `release.pricingAlt`. |
| data residency | 데이터 레지던시 | 数据驻留 | データレジデンシー | `example.tag.residency`. |
| high availability | 고가용성 | 高可用 | 高可用性 | `example.tag.ha`. |

## Actions

| English | Korean | Chinese | Japanese | Note |
|---|---|---|---|---|
| new session | 새 세션 | 新建会话 | 新規セッション | `header.newSession`. |
| open | 열다 | 打开 | 開く | `account.agentDesignError`, `release.openGuide`, `admin.openApp`, `canvas.keys`. |
| retry / try again | 다시 시도 | 重试 | 再試行 | `rec.retry`, `offline.retry`, `overlay.retry`, `mcp.invalid`. Both English forms → 再試行. |
| edit and resend | 수정 후 재전송 | 编辑并重发 | 編集して再送信 | `rec.editResend`. |
| send | 전송 | 发送 | 送信 | `composer.send`, `asm.send`. |
| stop | 중지 | 停止 | 停止 | `rec.stop`, `overlay.stop`. |
| undo | 실행 취소 | 撤销 | 元に戻す | Confirmed. `req.undo`. |
| pin | 고정 | 固定 | 固定 | `live.reqPinned`, `summary.pinnedIn`. |
| unpin | 고정 해제 | 取消固定 | 固定解除 | `req.unpin`, `req.unpinLabel`. |
| export | 내보내기 | 导出 | 書き出し（名詞）／書き出す（動詞） | Now grounded: `dialog.open`/`dialog.title`「提案書を書き出す」, `mcp.write`, `release.mcpHow`. Not エクスポート. Tool name `export_proposal_pdf` stays. |
| download | 다운로드 | 下载 | ダウンロード | Now grounded: `dialog.download`「PDF をダウンロード」, `overlay.basic`「基本版をダウンロード」, `dialog.done`. |
| copy | 복사 | 复制 | コピー | Now grounded as a verb: `mcp.copy`「キーをコピー」, `mcp.copied`「コピー済み」, `mcp.copyPrompt`. Noun `account.agentCopy`「ローカルコピー」 uses the same word. |
| sign in | 로그인 | 登录 | ログイン | Confirmed. `login.title`, `login.submit`, `mail.approved.button`, `forgot.back`. |
| sign out | 로그아웃 | 退出登录 | ログアウト | Confirmed. `signOut`, `account.signOutIntro`, `login.signedOut`. |
| sign up | 가입 | 注册 | 新規登録 | Confirmed. `audit.sign-up`, `signup.again`. The page and button say "Create an account" → next row. |
| create account | 계정 만들기 | 创建账号 | アカウントを作成 | `login.createAccount`, `signup.title`, `signup.submit`. |
| approve | 승인 | 批准 | 承認 | `workflow.task.approve`, `admin.approve`, `pending.stepApproval`, `audit.approve`. |
| reject | 거부됨 | 已拒绝 | 却下 | `workflow.outcome.reject`. |
| decline (an access request) | 거절 | 拒绝 | 却下 | `admin.deny`, `admin.confirmDeny`, `admin.statusDenied`, `pending.statusDenied`, `pending.titleDenied`, `admin.purge`. Same word as reject; different keys. |
| revoke (an API key) | 폐기 | 撤销 | 無効化 | Ruling. Button `mcp.revoke`「無効化」, state `mcp.revoked`「無効化済み」, `mcp.confirmRevoke`, `mcp.historyHint`. |
| remove access (an account) | 액세스 제거 | 移除访问权限 | アクセス権限を削除 | `admin.revoke`, `pending.statusRevoked`「アクセス権限を削除済み」, `admin.doneRevoke`, `audit.revoke`. Not 無効化, which is for keys. |
| suspend / reactivate | 일시 중지／재활성화 | 暂停／恢复 | (absent) | No key in the new strings: an admin only approves, declines or removes access (`admin.approve`, `.deny`, `.revoke`). Proposed 一時停止／再開 if the feature appears. |
| make admin / remove admin | 관리자로 지정／해제 | 设为管理员／移除管理员 | 管理者に指定／管理者を解除 | `admin.promote`, `admin.demote`, `admin.confirmDemote`, `audit.promote`, `.demote`. |
| make verified / restore turn limit | 인증 사용자로 지정／제한 복원 | 设为已认证用户／恢复限制 | 認証済みユーザーに指定／1 日の上限を戻す | `admin.verify`, `admin.unverify`, `audit.verify`, `.unverify`. |
| check again | 다시 확인 | 再次检查 | 再確認 | `pending.checkAgain`. |
| update note | 메모 업데이트 | 更新备注 | メモを更新 | `pending.update`, `pending.updated`. |
| send a new code | 새 코드 보내기 | 发送新验证码 | 新しいコードを送信 | `verify.resend`, `forgot.submit`「コードを送信」, `verify.spam`. |
| confirm email | 이메일 인증 | 确认邮箱 | メールアドレスを確認 | `verify.submit`, `verify.title`「メールを確認してください」. |
| reset password | 비밀번호 재설정 | 重置密码 | パスワードを再設定 | `forgot.title`, `mail.changed.button`, `mail.reset.title`, `audit.password-reset`. |
| change password | 비밀번호 변경 | 更改密码 | パスワードを変更 | `account.passwordTitle`, `account.passwordSubmit`, `audit.password-change`. |
| set new password | 새 비밀번호 설정 | 设置新密码 | 新しいパスワードを設定 | `reset.title`, `reset.submit`. |
| create key | 키 발급 | 创建密钥 | キーを作成 | `mcp.create`, `release.mcpHow`. |
| draw (architecture / workflow) | 다이어그램 그리기 | 绘制架构图 | 構成図を作成／ワークフローを作成 | `landing.submit`, `landing.workflow.submit`, `dialog.disabledEmpty`「先に構成図を作成してください」. Progress 描画中. |
| update estimate | 견적 갱신 | 更新估算 | 見積もりを更新 | `pricing.refresh`, `release.pricingHow`. |
| review estimate | 견적 검토 | 复核估算 | 見積もりをレビュー | `release.pricingHow` "Review estimate". Examining a thing → レビュー (ruling). |
| show / hide | 표시／숨기기 | 显示／隐藏 | 表示／非表示 | `panel.expand`/`collapse`, `rec.showSummary`/`hideSummary`, `password.show`/`password.hide`. |
| show more / show fewer | 더 보기／간략히 보기 | 还有…／收起 | 残り {n} 件を表示／表示を減らす | `req.more`, `req.less`, `rec.more`, `rec.fewer`. |
| fit to view | 화면에 맞추기 | 适应视图 | 画面に合わせる | `canvas.fit`, `canvas.keys`. |
| zoom in / zoom out | 확대／축소 | 放大／缩小 | 拡大／縮小 | `canvas.zoomIn`, `canvas.zoomOut`. |
| tidy | 정렬 | 整理 | 整列 | `workflow.canvas.tidy`. |
| follow / resume following | 따라가기／재개 | 跟随／恢复跟随 | 追従／追従を再開 | `workflow.canvas.follow`, `.resume`. |
| apply | 적용 | 应用 | 適用 | `workflow.cost.apply`. |
| use default | 기본값 사용 | 使用默认值 | 既定値を使用 | `workflow.settings.default`, `workflow.cost.reset`. |
| cancel | 취소 | 取消 | キャンセル | `asm.editorHint`. |
| close | 닫기 | 关闭 | 閉じる | `workflow.pop.close`, `dialog.close`, `overlay.close`. |
| skip to | 건너뛰기 | 跳至 | 〜へ移動 | `skip.toComposer`, `skip.toDiagram`, `pricing.skip`. |
| exit / leave | 종료 | 退出 | 終了 | `replay.exit`, `discovery.exit`. |
| jump to latest | 최신으로 이동 | 跳转到最新 | 最新へ移動 | `rec.jumpLatest`. |
| change (an assumption) | 변경 | 更改 | 変更 | `asm.change`. |
| keep this | 그대로 두기 | 保持不变 | このまま使う | `asm.keep`. |
| escalate | 상위 담당자에게 전달 | 升级处理 | エスカレーション | `workflow.edge.escalate`, `diagram.legend.escalate`. |
| take over | 사람이 인계 | 人工接管 | 引き継ぎ | `workflow.task.takeover`. |
| minimize | 최소화 | 最小化 | 最小化 | `release.minimize`「更新履歴に最小化」. |
| refresh (tool list) | 새로 고침 | 刷新 | 更新 | `mcp.setupVerify`「サーバーのツール一覧を更新してください」. |

## States and notices

| English | Korean | Chinese | Japanese | Note |
|---|---|---|---|---|
| live | 라이브 | 实时 | ライブ | `header.live`; badge paired with リプレイ. |
| drawing / building | 그리는 중 | 绘制中 | 描画中 | `rec.drawing`, `canvas.building`. |
| stopped | 중지됨 | 已停止 | 停止済み | `rec.stoppedShort`, `dialog.stopped`. |
| failed | 실패 | 失败 | 失敗 | `live.failed`, `rec.failedTitle`, `dialog.failed`. |
| restored | 복원 | 已恢复 | 復元 | `session.restored`. |
| saved | 저장됨 | 保存 | 保存済み | `rec.fixRegion`, `header.noSessions`, `release.pricingHow` "saved design". |
| offline | 오프라인 | 离线 | オフライン | `header.offline`, `landing.offline`, `overlay.unavailable`. |
| replay | 리플레이 | 回放 | リプレイ | Confirmed. `header.replay`, `replay.speed`, `offline.replay`, `overlay.unavailable`. |
| read-only | 읽기 전용 | 只读 | 読み取り専用 | `composer.replayReadOnly`, `mcp.scopeRead` "Read only", `mcp.workshopIntro`. |
| read/write | 읽기·쓰기 | 读写 | 読み取り・書き込み | `mcp.scopeWrite`, `mcp.setupKey`. |
| loading | (not in strings) | (not in strings) | 読み込み中 | 「読み込み中…」. |
| checking | 확인 중 | 检查中 | 確認中 | `header.checking`, `req.checking` (state), `offline.checking`. |
| waiting | 대기 중 | 等待 | 待機中 | `rec.waiting`「Qwen を待機中」. |
| finishing | 마무리하는 중 | 正在完成 | 仕上げ中 | `rec.finishing`, `live.finishing`, `STATUS_COPY.finish`. |
| fixing | 수정하는 중 | 正在修复 | 修正中 | `rec.fixing`, `STATUS_COPY.repair`. |
| summarizing | 요약하는 중 | 正在总结 | 要約中 | `rec.summarizing`, `STATUS_COPY.summary`. |
| paused (following) | 따라가기 일시 중지 | 已暂停跟随 | 追従を一時停止 | `workflow.canvas.paused`, `workflow.live.paused`. |
| pending (access request) | 승인 대기 중 | 等待批准 | 承認待ち | Ruling. `pending.title`, `pending.statusRequested`, `pending.stepApproval`, `admin.emptyRequests`. |
| approved | 승인됨 | 已批准 | 承認済み | `account.statusApproved`, `admin.approved`, `workflow.outcome.approve`, `mail.approved.title`. |
| active (key) | 활성 | 有效 | 有効 | `mcp.active`「有効なキー」, `mcp.activeCount`, `mcp.none`. |
| expired | 만료됨 | 已过期 | 期限切れ | `mcp.expired`, `mcp.historyHint`, `signup.again`, `forgot.again`, `verify.error.code`. |
| invalid | 올바르지 않음 | 不正确 | 無効 | `mcp.invalid` (form), `signup.error.email`「有効なメールアドレスを入力してください。」. Wrong credentials use 正しくありません (`login.error.credentials`). |
| too many attempts | 시도 횟수 초과 | 尝试次数过多 | 試行回数が上限に達しました | `limit.wait`, `limit.locked`, `login.hot`. |
| daily limit | 일일 한도 | 每日上限 | 1 日の上限 | `account.limitReached`, `admin.quota`, `admin.unverify`. |
| turns today | 오늘 사용한 요청 | 今日请求 | 本日の利用回数 | `account.turnsToday`, `admin.colToday`; counter 回. |
| unlimited | 제한 없음 | 无限制 | 上限なし | `account.turnsUnlimited`, `admin.doneVerify`, `admin.quota`. |
| resets | 초기화 | 重置 | リセット | `account.resets`, `fatal.quota-exceeded`. |
| limit reached | 한도 도달 | 已达上限 | 上限に到達 | `workflow.outcome.exhausted`, `account.limitReached`, `mcp.limit`. |
| timed out | 시간 초과 | 已超时 | タイムアウト | `workflow.outcome.timeout`. |
| not applied | 적용되지 않았습니다 | 未应用 | 未適用 | `rec.failedTitle`, `rev.notApplied`. |
| cut off | 응답이 잘렸습니다 | 回答被截断 | 回答が中断されました | `rec.cut`. |
| enabled / disabled | 사용／사용 안 함 | 启用／禁用 | 有効／無効 | `workflow.cost.enabled`, `.disabled`. Key state 無効化済み is separate. |
| not specified | 미지정 | 未指定 | 未指定 | `workflow.unspecified`. |
| nothing downloaded | 다운로드된 파일 없음 | 未下载任何文件 | ダウンロードされたファイルはありません | `dialog.stopped`, `dialog.closed`, `overlay.error.network`, `.incomplete`, `.generic`. |
| diagram unchanged | 다이어그램 변경 없음 | 图表未更改 | 構成図は変更されていません | Every `FATAL_COPY` entry and `fatal.*`. Fixed sentence. |
| basic version | 기본 버전 | 基础版 | 基本版 | `overlay.basicOffer`, `overlay.basic`, `dialog.doneBasic`, `fatal.proposal-*`. |
| preview / legacy | 미리보기／레거시 | 预览／旧版 | プレビュー／レガシー | Ruling: legacy = レガシー. `panel.flag.preview`, `.legacy`, `pop.lifecycle.legacy`. |

## Cost words

| English | Korean | Chinese | Japanese | Note |
|---|---|---|---|---|
| cost | 비용 | 费用 | 費用 | `pricing.breakdown`, `workflow.cost.*`, `admin.costToday`. |
| estimate (noun) | 견적 | 估算 | 見積もり | `pricing.review`, `workflow.live.estimate`, `price.caveat`, `release.pricing`. |
| estimate costs (button) | 비용 추산 | 估算费用 | 費用を見積もる | `pricing.open`, `pricing.stage`, `release.pricingHow`. |
| planning estimate | 계획용 추정치 | 初步规划估算 | 計画用の見積もり | `price.caveat` "Planning estimate in USD"「米ドル建ての計画用の見積もりです。」. |
| quote (formal quotation) | 정식 견적 | 正式报价 | 正式な見積もり | `price.caveat` "before requesting a quote". Distinct from 見積もり (the app's estimate). |
| price / pricing | 가격／요금 | 价格 | 料金 | `panel.col.price`, `components.price`, `workflow.cost.source`, `price.heading`. |
| rate / unit price | 단가 | 单价 | 単価 | `pricing.rates`, `price.calculation`, `price.basis`, `next.pricing`. Not 率, except hit rate (`workflow.assumption.cache` 命中率). |
| published rate | 공개 단가 | 公开单价 | 公開単価 | `price.catalog`, `recs.intro`. |
| catalog rate | 카탈로그 단가 | 目录单价 | カタログ単価 | `pricing.catalog`; catalog = カタログ (`cover.catalog`, `page.catalog`, `app.footer`). |
| customer-provided rate | 고객 제공 단가 | 客户提供的单价 | お客様提供の単価 | `price.user`. `pricing.customerRate`（入力された単価）is the keyed-in value. |
| list price | 정가 | 标价 | 定価 | `workflow.cost.assumption.videoList`, `workflow.assumption.batch`. |
| monthly | 월 비용 | 每月费用 | 月額 | `pricing.monthly`, `price.monthly`, `cost.perMonth`. |
| one-time costs | 일회성 비용 | 一次性费用 | 一時費用 | `pricing.once`, `price.once`, `release.pricingAlt`. |
| pay-as-you-go | 종량제 | 按量付费 | 従量課金 | Still absent from every attached file; kept as the standard Alibaba Cloud Japanese billing term. |
| subscription | 구독 | 包年包月 | サブスクリプション | Still absent. `pricing.askSeats` "plan"（プラン）is a different thing; do not merge. |
| quantity | 수량 | 用量 | 数量 | Ruling. `price.calculation`「数量 × 単価」, `release.pricingHow` "quantities such as instance hours". |
| usage | 사용량 | 用量 | 使用量 | Ruling. `workflow.cost.reason.compute`, `cost.heading`, `price.workflow`, `pricing.ratesHint`. Separate row from quantity. |
| unit | 단위 | 单位 | 単位 | `workflow.cost.unit`, `cost.unit`; 「100 万トークンあたり」「1 回あたり」「1 ページあたり」. |
| amount | 금액 | 金额 | 金額 | `price.amount`. |
| item | 항목 | 项目 | 項目 | `price.item`, `cost.item`. |
| subtotal | 소계 | 小计 | 小計 | `pricing.ratesHint`, `price.monthly`, `workflow.cost`「算定済みの使用量小計（米ドル）」. |
| total | 합계 | 合计 | 合計 | No "total" label; `page.of` uses `{total}` as a page count only. Kept to pair with 小計. |
| cost breakdown | 비용 내역 | 费用明细 | 費用内訳 | `pricing.breakdown`. |
| price breakdown | 비용 내역 | 费用明细 | 料金内訳 | `price.heading`「ソリューション料金内訳」, `price.stale`, `next.pricing`. |
| stale estimate | 이전 설계 기준 내역 | 基于较早设计的明细 | 古い見積もり | Confirmed. `pricing.stale`, `deployment.stale`, `price.stale`, `mcp.workshopPrompt` "do not present a stale estimate". |
| priced items | 산정済み 항목 | 已估价项目 | 算定済みの項目 | Ruling. `pricing.items`, `cost.heading`. |
| not priced / not estimated yet | 미산정 | 未定价 | 未算定 | `pricing.unpriced`, `workflow.cost.unpriced`, `cost.unpriced`, `price.noRows`. |
| typical / upper | 일반／상한 | 典型／上限 | 標準シナリオ／上限シナリオ | `workflow.cost.typical`, `.upper`, `cost.typical`, `.upper`, `.upperMonthly`. |
| per run / per month | 실행당／월간 | 每次运行／每月 | 1 回の実行あたり／月額 | `workflow.cost.perRun`, `.perMonth`, `cost.perRun`, `.perMonth`. |
| runs per month | 월간 실행 횟수 | 每月运行次数 | 月間実行回数 | `workflow.cost.runs`; counter 回. |
| cost drivers | 비용 산정 입력값 | 费用参数 | 算定条件 | Ruling. `workflow.cost.drivers`「費用の算定条件を編集」. |
| fixed monthly items | 월 고정 항목 | 每月固定费用 | 月額固定費 | Ruling. `workflow.cost.fixed`, `cost.fixed`. |
| coverage (of a subtotal) | 포함 범위 | 涵盖范围 | 対象範囲 | `cost.coverage`「この小計の対象範囲」, `price.workflow`. |
| share of runs | 실행 비율 | 运行占比 | 実行比率 | `workflow.cost.share`, `workflow.cost.invalidShares`. |
| input / output tokens | 입력／출력 토큰 | 输入／输出 token | 入力トークン／出力トークン | `workflow.cost.inTokens`, `.outTokens`. |
| thinking | 추론 | 思考 | 思考 | Confirmed. `workflow.cost.thinking`, `workflow.assumption.thinking`, `pricing.thinking`. |
| batch | 배치 | 批处理 | バッチ | `workflow.assumption.batch`, `.offline`. |
| prefix cache | 접두사 캐시 | 前缀缓存 | プレフィックスキャッシュ | `workflow.assumption.cache`, `.prefix`. |
| free quota | 무료 할당량 | 免费额度 | 無料枠 | `workflow.assumption.reference`, `.videoList`. |
| allowance (turns / proposals) | 한도 | 额度 | 利用枠 | `mcp.intro` "turn allowance", `mcp.setupVerify` "proposal-writing allowance". |
| International / Global (pricing scope) | 국제／글로벌 | 国际／全球 | International／Global | `workflow.settings.international`, `.global`, `workflow.cost.globalNote`. Stay in Latin script; `frame.global`（グローバル）is the diagram frame, a different sense. |

## Workflow words

| English | Korean | Chinese | Japanese | Note |
|---|---|---|---|---|
| workflow | 워크플로 | 工作流 | ワークフロー | `workflow.canvas.label`, `diagram.heading`「ワークフロー図」, `overlay.step.workflow`. |
| step | 단계 | 步骤 | ステップ | `workflow.col.step`, `mapping.step`, `steps.heading`「ステップと理由」. Counter 個. |
| approval | 승인 | 审批 | 承認 | `workflow.badge.approval`「承認が必要」. |
| rejection | 거부됨 | 已拒绝 | 却下 | `workflow.outcome.reject`「却下済み」. |
| approval override | 승인 정책 재설정 | 审批策略覆盖 | 承認ポリシーの上書き | `workflow.settings.approvals`. |
| require / waive approval | 승인 필요／면제 | 需要审批／免除审批 | 承認を必須にする／承認を免除する | `workflow.settings.require`, `.waive`. |
| loop / repeat | 반복 | 循环 | ループ | `workflow.edge.loop.other`, `workflow.cost.loops`, `diagram.legend.loop`「回数制限のある繰り返し」. `.one`/`.other` identical. |
| extra pass | 추가 반복 | 额外循环 | 追加実行 | `workflow.assumption.loopMeaning`. |
| branch | 분기 | 分支 | 分岐 | `workflow.edge.branch`. |
| trigger | 트리거 | 触发器 | トリガー | `workflow.kind.trigger`, `workflow.cost.oneRun`. |
| model | 모델 | 模型 | モデル | `workflow.col.model`; model names stay in Latin script. |
| model request | 모델 요청 | 模型请求 | モデルリクエスト | `workflow.cost.requests`, `workflow.badge.turns.other`. |
| tool | 도구 | 工具 | ツール | `workflow.kind.tool`, `mcp.setupVerify`. |
| human review | 사람의 검토 | 人工审核 | 人によるレビュー | Confirmed. `workflow.kind.human`, `workflow.cost.unitName.reviewer`. |
| human wait | 사람의 응답 대기 | 人工等待 | 人による対応待ち | `workflow.badge.wait`, `workflow.cost.waits`. |
| deployment | 배포 구성도 | 部署架构图 | デプロイ | `deployment.title`; the diagram is デプロイ構成図 (`deployment.redraw`). |
| runtime | 실행 환경 | 运行环境 | 実行環境 | `workflow.col.runtime`, `mapping.runtime`, `mapping.heading`「各ステップの実行場所」. |
| customer environment | 고객 환경 | 客户环境 | お客様の環境 | `workflow.customerRuntime`, `workflow.fields`. |
| agent / sub-agent | 에이전트／하위 에이전트 | 智能体／子智能体 | エージェント／サブエージェント | `workflow.kind.agent`, `mcp.workflowIntro`, `mcp.connect`. |
| AI step | AI 단계 | AI 步骤 | AI ステップ | `workflow.kind.ai`. |
| decision (step kind) | 판단 | 判断 | 判断 | `workflow.kind.decide`. |
| next decision | 미결 사항 | 待决定事项 | 次の意思決定 | Ruling. `mcp.workflowPrompt` "open decisions", `mcp.workshopPrompt` "unresolved decisions". |
| guard | 보호 검사 | 防护检查 | ガードレール | Ruling. `workflow.kind.guard`; the service name AI Guardrails stays in Latin script. |
| knowledge / memory | 지식／메모리 | 知识／记忆 | ナレッジ／メモリー | `workflow.kind.knowledge`, `.memory`, `workflow.retention`. |
| action / end | 작업 실행／종료 | 操作／结束 | アクション／終了 | `workflow.kind.act`, `.end`. |
| effect | 작업 영향 | 操作影响 | 影響 | `workflow.pop.effect`; 読み取り／書き込み／会話で返信／通知／外部送信／公開／支払いまたは資金の確約／削除／管理／重大な決定. |
| task | 수행 작업 | 执行内容 | タスク | `workflow.col.task`; 分類／抽出／検索／再ランク付け／生成／チェック／計画／要約／翻訳／文字起こし／音声出力／画像解析／作成／承認／レビュー／引き継ぎ. |
| run | 실행 | 运行 | 実行 | `workflow.cost.perRun`; counter 回. |
| session settings | 세션 설정 | 会话设置 | セッション設定 | `workflow.settings.title`. |
| candidate model | 후보 모델 | 候选模型 | 候補モデル | `workflow.model.candidate`. |
| repair (workflow) | 자동 수정 | 自动修复 | 自動修正 | `workflow.fix.heading.other`, `workflow.fix.generic`. |
| control plane | 제어 영역 | 控制平面 | コントロールプレーン | `workflow.assumption.fixed`, `workflow.cost.unitName.control`. |
| detection type | 탐지 유형 | 检测类型 | 検出タイプ | `workflow.cost.guardTypes`, `workflow.assumption.guard-types`. |
| indexing and ingestion | 색인 및 수집 | 索引和数据导入 | インデックス作成とデータ取り込み | `workflow.cost.indexing`. |
| data store | 데이터 저장소 | 数据存储 | データストア | `workflow.identity`. |
| identity | 계정／ID | 身份 | ID | `workflow.identity`「各データストアを読み取る ID と、必要なアクセス権限」. Not アカウント (a sign-in account). |
| retention | 보관 기간 | 保留 | 保持期間 | `workflow.retention`. |

## Report words

| English | Korean | Chinese | Japanese | Note |
|---|---|---|---|---|
| proposal | 제안서 | 提案 | 提案書 | `dialog.title`, `overlay.title`, `doc.type`, `fatal.proposal-*`, `export_proposal_pdf` (tool name stays). |
| architecture proposal | 아키텍처 제안서 | 架构提案 | アーキテクチャ提案書 | `doc.type`. |
| client proposal | 고객 제안서 | 客户提案 | お客様向け提案書 | `doc.client`; audience value 「お客様向け」 (`dialog.audience.client`). |
| internal brief | 내부 검토서 | 内部解决方案简报 | 社内ソリューションブリーフ | `doc.alibaba`「Alibaba Cloud · 社内ソリューションブリーフ」; audience value 「Alibaba Cloud 社内向け」. |
| PDF | PDF | PDF | PDF | `dialog.download`, `workflow.assumption.pages`; counter ページ. |
| cover | 표지 | 封面 | 表紙 | `cover.date`, `cover.revisions`, `cover.products`, `cover.catalog`. |
| prepared for (cover line) | 작성 대상 | 为…准备 | 作成先 | `doc.preparedFor`「{customer} 向けに作成」. |
| prepared for (audience field) | 제안서 대상 | 提案读者 | 対象読者 | Ruling: audience = 対象読者. `dialog.audience`, `dialog.hint`. |
| prepared by / prepared with | 작성 도구 | 使用…生成 | 作成 | `doc.preparedWith`「Architecture Builder で作成」. No "Prepared by" key exists; a named author would be 作成者. |
| date | 날짜 | 日期 | 日付 | `cover.date`, `page.catalog`, `components.priceAsOf`. |
| contents | 목차 | 目录 | 目次 | No contents/TOC key in `export/strings.json`; proposed. |
| confidential | 기밀 | 机密 | 機密 | No confidential marking key in `export/strings.json`; proposed. |
| page | 페이지 | 页 | ページ | `page.of`「{total} ページ中 {n} ページ」, `diagram.pages`, `diagram.continued`「{page} ページに続く」, `table.continued`「続き」. |
| architecture overview | 아키텍처 개요 | 架构概览 | アーキテクチャ概要 | Pattern grounded in `diagram.overview`（ワークフロー概要）+ `diagram.heading`（構成図）; no exact key. |
| architecture diagram | 아키텍처 다이어그램 | 架构图 | 構成図 | `diagram.heading`, `diagram.empty`. |
| components | 구성 요소 | 组件 | 構成要素 | `components.heading`, `components.intro`. |
| connections | 연결 | 连接 | 接続 | `conn.heading`, `conn.intro`, `conn.none`. |
| price breakdown | 비용 내역 | 费用明细 | 料金内訳 | `price.heading`, `price.caveat`, `price.stale`. |
| sizing assumptions | 규모 산정 가정 | 规模估算假设 | 規模算定の前提 | `price.assumptions`. |
| considerations | 고려 사항 | 考量因素 | 検討事項 | `next.heading`「検討事項と次のステップ」. |
| trade-off | 트레이드오프 | 权衡取舍 | トレードオフ | Ruling. `next.tradeoffs`「トレードオフと対応方法」, `overlay.step.close`. |
| mitigation | 대응 방안 | 应对措施 | 対応方法 | `next.mitigation` "How it is handled". |
| sources | 출처 | 来源 | 出典 | `price.basis`「単価の根拠と出典」, `workflow.cost.source`, `mcp.workflowPrompt` "rate sources". |
| references | 참고 자료 | 参考资料 | 参考資料 | `references.heading`「主要サービスの参考資料」. |
| executive summary | 핵심 요약 | 执行摘要 | エグゼクティブサマリー | Ruling. `exec.heading`, `overlay.step.exec`. |
| key takeaways | 핵심 판단 포인트 | 决策要点 | 要点 | Ruling. `exec.takeaways`. |
| next steps | 다음 단계 | 后续步骤 | 次のステップ | Ruling. `next.steps`, `workflow.edge.next`, `mcp.workflowPrompt`. |
| what we propose next | 다음 단계 제안 | 建议的后续步骤 | 次のご提案 | Ruling. `exec.next`. |
| next decision | 미결 사항 | 待决定事项 | 次の意思決定 | Ruling. The decision the reader must take; `mcp.workflowPrompt`. |
| audience | 대상 | 读者 | 対象読者 | Ruling. Values 「お客様向け」／「Alibaba Cloud 社内向け」 (`dialog.audience.client`, `.alibaba`). |
| client / customer | 고객 | 客户 | お客様 | `doc.preparedFor`, `workflow.customerRuntime`, `dialog.fieldCustomer`. Internal account-team prose uses 顧客. |
| account team | 어카운트 팀 | 客户团队 | アカウントチーム | `dialog.audience.alibaba.hint` "account next steps"; no string names the team itself. |
| solutions architect | 솔루션 아키텍트 | 解决方案架构师 | ソリューションアーキテクト | `panel.aiNotice`, `doc.aiNotice`. |
| architect's first notes | 설계자 초기 메모 | 架构师初始说明 | アーキテクトの初期メモ | `record.firstNotes`, `record.intro`. |
| review (examining a thing) | 검토 | 复核 | レビュー | Ruling. `pricing.review`, `workflow.task.review`, `release.pricingHow`, `mail.request.button`. |
| review (checking with a person) | 확인 | 复核 | 確認 | Ruling. `panel.aiNotice`, `doc.aiNotice`「構築前にソリューションアーキテクトに確認してください。」. |
| AI-generated notice | AI가 생성 | 由 AI 生成 | AI が生成 | `panel.aiNotice`, `landing.footer`, `app.footer`, `doc.aiNotice`. |
| proposal title | 제안서 제목 | 提案标题 | 提案書のタイトル | `dialog.fieldTitle`. |
| customer name | 고객 이름 | 客户名称 | お客様名 | `dialog.fieldCustomer`「お客様名（任意）」. |
| elapsed time | 경과 시간 | 已用时 | 経過時間 | `overlay.elapsed`, `overlay.count`「{n} 件中 {k} 件」, `overlay.latest`「最新」. |
| untitled architecture | 제목 없는 아키텍처 | 未命名架构 | 無題のアーキテクチャ | `doc.untitled`. |

## Account words

| English | Korean | Chinese | Japanese | Note |
|---|---|---|---|---|
| account | 계정 | 账号 | アカウント | `account.menu`, `account.title`, `admin.colAccount`, `signup.title`. |
| account settings | 계정 설정 | 账号设置 | アカウント設定 | `account.settings`, `pending.account`. |
| profile | 프로필 | 个人资料 | プロフィール | `account.profile`. |
| account request / request access | 액세스 요청 | 访问申请 | アクセス申請 | Ruling. `mail.request.subject`/`.title`, `admin.requests`, `admin.title`「アカウントとアクセス」, `account.adminMeta`. |
| note (for the administrator) | 메모 | 备注 | メモ | `signup.noteLabel`, `pending.noteLabel`, `admin.colNote`, `mail.request.note`. |
| pending | 승인 대기 중 | 等待批准 | 承認待ち | Ruling. `pending.title`, `pending.statusRequested`, `admin.emptyRequests`. |
| approved | 승인됨 | 已批准 | 承認済み | `account.statusApproved`, `admin.approved`, `admin.emptyApproved`. |
| declined | 거절됨 | 已拒绝 | 却下済み | `admin.statusDenied`, `pending.statusDenied`, `admin.closed`. |
| access removed | 액세스 제거됨 | 已移除 | アクセス権限を削除済み | `pending.statusRevoked`, `admin.statusRevoked`, `audit.revoke`. |
| admin | 관리자 | 管理员 | 管理者 | `account.admin`, `admin.label`, `admin.roleAdmin`, `login.step3`. `workflow.effect.admin`（管理）is an action. |
| administrator (in mail and help text) | 관리자 | 管理员 | 管理者 | Same term; `signup.intro`, `pending.stepApproval`, `mail.changed.notYou`. |
| user | 사용자 | 用户 | ユーザー | `admin.roleUser`, `admin.quota`. |
| verified user | 인증 사용자 | 已认证用户 | 認証済みユーザー | `admin.roleVerified`, `admin.doneVerify`, `admin.quota`. |
| role | 역할 | 角色 | 役割 | `account.role`, `admin.colRole`. |
| status | 상태 | 状态 | ステータス | `account.status`, `admin.colStatus`. |
| member since | 가입일 | 注册时间 | 登録日 | `account.since`. |
| email address | 이메일 주소 | 电子邮件地址 | メールアドレス | `field.email`, `signup.error.email`, `login.error.credentials`, `pending.stepEmail`, `verify.restart`. Field label 「メール」 (`field.email`, `mail.request.email`). |
| display name / name | 이름 | 姓名 | 名前 | `field.name`, `signup.error.name`, `account.settingsMeta`, `mail.request.name`. No separate "display name" key. |
| organization / team | 소속 팀 | 团队 | 所属チーム | `signup.notePlaceholder` "Your team". No "organization" key exists. |
| person (admin column) | 사용자 | 人员 | ユーザー | `admin.colPerson`. |
| shared account | 공유 계정 | 共享账号 | 共有アカウント | `account.sharedPassword`「共有デモアカウントです。」, `release.shared`, `isSharedAccount`. |
| personal account / personal key | 개인 계정／개인 키 | 个人账号／个人密钥 | 個人アカウント／個人キー | `release.shared`, `mcp.intro`, `release.mcpHow`. |
| password | 비밀번호 | 密码 | パスワード | `field.password`, `password.hint`, `account.passwordTitle`. |
| current password / new password | 현재／새 비밀번호 | 当前／新密码 | 現在のパスワード／新しいパスワード | `field.currentPassword`, `field.newPassword`, `account.error.current`. |
| verification code | 인증 코드 | 验证码 | 確認コード | Confirmed and now grounded: `field.code`「6 桁のコード」, `mail.verify.subject`, `verify.sent`, `verify.error.code`, `login.step2`. |
| reset password | 비밀번호 재설정 | 重置密码 | パスワードの再設定 | `forgot.title`, `mail.reset.title`, `mail.changed.button`, `audit.password-reset`. |
| API key | API 키 | API 密钥 | API キー | Confirmed. `mcp.keys`「MCP API キー」, `account.keys`. Counter 個. |
| key name | 키 이름 | 密钥名称 | キー名 | `mcp.name`. |
| secret (shown once) | 키 값 | 密钥 | シークレット | `mcp.secret`「新しい API キー」, `mcp.once`「新しいシークレットを今コピーしてください。ここでのみ表示されます。」, `mcp.setupAuth` "secret store"「シークレットストア」. |
| scope / access (of a key) | 권한 | 权限 | 権限 | `mcp.scope` "Access", `mcp.read`, `mcp.write`, `mcp.invalid`. |
| read-only | 읽기 전용 | 只读 | 読み取り専用 | `mcp.scopeRead`, `composer.replayReadOnly`. |
| created | 발급일 | 创建时间 | 作成日 | `mcp.created`. |
| expires / expiration | 만료 | 到期 | 有効期限 | `mcp.expires`, `mcp.invalid`, `mcp.days`「{days} 日」. |
| never (last used / last seen) | 사용 이력 없음／기록 없음 | 从未使用／从未 | なし | `mcp.never`, `admin.never`. One word for both columns: 「最終使用：なし」「最終アクセス：なし」. A column value, so no です・ます and no full stop. |
| revoked (key state) | 폐기됨 | 已撤销 | 無効化済み | Ruling. `mcp.revoked`, `mcp.historyHint`. Keys only; an account is アクセス権限を削除済み. |
| history (of keys) | 이력 | 历史记录 | 履歴 | `mcp.history`「履歴（{count} 個）」. Same word as the revision 履歴; the count is 個 for keys. |
| active key limit | 활성 키 한도 | 有效密钥上限 | 有効なキーの上限 | `mcp.limit`, `mcp.overLimit`, `mcp.activeCount`「有効なキー {count} 個（上限 {max} 個）」. |
| key lifetime (in days) | 만료 기간 | 有效期 | 有効期間 | `mcp.days`「{days} 日」, `mcp.invalid`. The end date itself is 有効期限 (`mcp.expires`). |
| secret store (of the IDE) | 비밀 저장소 | 密钥存储 | シークレットストア | `mcp.setupAuth`. Part of シークレット, not a separate loanword. |
| connection help | 연결 문제 해결 | 连接帮助 | 接続ヘルプ | `mcp.setupHelp`. |
| turn (one model call) | 턴 | 轮次 | 利用回数 | Counter 回. `mcp.intro`, `mcp.setupVerify`, `admin.quota`, `fatal.quota-exceeded`. Pairs with 本日の利用回数 and 利用枠. Never ターン. |
| signed out (state) | 로그아웃됨 | 已退出登录 | ログアウト済み | `login.signedOut`, `fatal.signed-out`, `account.changed`. The action stays ログアウト. |
| attempts / wrong attempts | 시도／잘못된 시도 | 尝试／错误尝试 | 試行／誤った試行 | Counter 回. `limit.wait`, `limit.locked`, `login.hot`. The limit sentence is 試行回数が上限に達しました。 |
| expired code / invalid code | 만료된 코드／잘못된 코드 | 已过期／不正确验证码 | 期限切れのコード／正しくないコード | `verify.error.code`. A code is 正しくない, a form value is 無効, credentials are 正しくありません. |
| expired sign-up / reset request | 만료된 가입／재설정 요청 | 已过期注册／重置 | 期限切れの新規登録／再設定の手続き | `signup.again`, `forgot.again`. Same 期限切れ as a key. |
| password requirements | 비밀번호 조건 | 密码要求 | パスワードの条件 | `password.hint`, `password.error.short`〜`.weak`. Characters are 文字. |
| characters left | 남은 글자 수 | 剩余字符 | 残り {n} 文字 | `pending.charsLeft`; the cap is 「最大 {n} 文字」 (`signup.noteHint`, `pending.noteHint`). |
| requested (admin column) | 요청일 | 申请时间 | 申請日 | `admin.colRequested`, `pending.requestedOn`. アクセス申請, not リクエスト. |
| decided (admin column) | 결정일 | 决定时间 | 決定日 | `admin.colDecided`. |
| last seen | 마지막 접속 | 最后在线 | 最終アクセス | `admin.colLastSeen`. Pairs with 最終使用 (`mcp.used`). |
| actions (admin column) | 작업 | 操作 | 操作 | `admin.colActions`, `admin.colWhat`. A workflow アクション is a different sense. |
| when / by (audit columns) | 시간／수행자 | 时间／操作人 | 日時／実行者 | `admin.colWhen`, `admin.colWho`. No pronoun for the reader. |
| you (marker in the admin list) | 본인 | 您 | 本人 | `admin.you`. The one place a person word is needed; never あなた. |
| accounts and access | 계정 및 액세스 | 账号与访问权限 | アカウントとアクセス | `admin.title`. |
| declined and removed (tab) | 거절 및 제거됨 | 已拒绝和移除 | 却下済み・削除済み | `admin.closed`, `admin.emptyClosed`. アクセス権限を削除済み in full sentences. |
| removed (admin status value) | 제거됨 | 已移除 | 削除済み | `admin.statusRevoked`. Short value of アクセス権限を削除済み. |
| recent activity / audit log | 최근 활동 | 近期活动 | 最近のアクティビティ | `admin.activity`, `admin.activityEmpty`「まだ記録がありません。」. The `audit.*` entries are its rows. |
| standard user | 일반 사용자 | 普通用户 | 標準ユーザー | `admin.quota`. The role value itself is ユーザー (`admin.roleUser`). |
| own account | 자기 계정 | 自己的账号 | 自分のアカウント | `admin.errorSelf`. |
| last admin | 마지막 관리자 | 最后一位管理员 | 最後の管理者 | `admin.lastAdminHint`, `admin.errorLastAdmin`. |
| bulk decline (old requests) | 일괄 거절 | 批量拒绝 | 一括却下 | `admin.purge`, `admin.confirmPurge`, `audit.bulk-deny`. Requests are 件. |
| sign-in not set up | 로그인 미설정 | 未设置登录 | ログイン未設定 | `login.error.config`. The administrator here is the person running the server. |
| UTC day | UTC 기준 하루 | 按 UTC 计算的一天 | UTC 基準の 1 日 | `admin.quota`, `fatal.quota-exceeded`「00:00 UTC にリセットされます。」. UTC stays in Latin script. |

## Mail words

| English | Korean | Chinese | Japanese | Note |
|---|---|---|---|---|
| subject prefix | [아키텍처 빌더] | [架构构建器] | [Architecture Builder] | Half-width brackets, product name in Latin script, one half-width space before the Japanese text. |
| new access request (subject, title) | 새 액세스 요청 | 新的访问申请 | 新しいアクセス申請 | `mail.request.subject`/`.title`. Ruling: アクセス申請. |
| you have access (subject, title) | 액세스가 승인되었습니다 | 访问权限已开通 | アクセスが承認されました | `mail.approved.subject`/`.title`. 承認済み for the state. |
| verification code (subject) | 인증 코드 | 验证码 | 確認コード | `mail.verify.subject`「[Architecture Builder] 確認コード {code}」. |
| password reset code (subject) | 비밀번호 재설정 코드 | 密码重置验证码 | パスワード再設定コード | `mail.reset.subject`. |
| you already have an account | 이미 계정이 있습니다 | 您已有账号 | すでにアカウントをお持ちです | `mail.exists.subject`/`.title`. Ordinary polite form, no 尊敬語. |
| your password was changed | 비밀번호가 변경되었습니다 | 您的密码已更改 | パスワードが変更されました | `mail.changed.subject`/`.title`. |
| greeting ({name}, …) | {name}님, | {name}，您好！ | {name} 様 | `mail.approved.body`. Only a name, no pronoun and no added greeting sentence; one half-width space before 様. |
| sign-off | (none) | (none) | （なし） | No mail in `strings.ts` has a sign-off or a signature. Do not add 「よろしくお願いいたします」 or a thanks the English does not have. |
| this code expires in {n} minutes | 코드는 {n}분 동안 유효합니다 | {n} 分钟内有效 | このコードは {n} 分間有効です。 | No `{n}` key exists: every mail hard-codes 15 → 「このコードは 15 分間有効です。」 (`mail.verify.body`, `mail.reset.body`, `verify.sent`, `reset.sent`). |
| if you did not ask for this, ignore this mail | 직접 요청하지 않았다면 이 메일은 무시하셔도 됩니다 | 如果这不是您本人的操作，请忽略此邮件 | この操作に心当たりがない場合は、このメールを無視してください。 | `mail.ignore`, `mail.exists.ignore`. No pronoun; 心当たり covers "not you" without あなた. |
| review on the admin page (button) | 관리자 페이지에서 검토 | 前往管理页面审核 | 管理者ページで確認 | `mail.request.button`. Examining a thing → レビュー (ruling). |
| sign in (button) | 로그인 | 登录 | ログイン | `mail.approved.button`, `mail.exists.button`. |
| reset password (button) | 비밀번호 재설정 | 重置密码 | パスワードを再設定 | `mail.changed.button`. Same as the page action; the heading noun is パスワードの再設定. |
| forgot your password? Reset it here: {url} | 비밀번호를 잊으셨나요? 여기서 재설정하세요 | 忘记密码？在此处重置 | パスワードを忘れた場合は、こちらから再設定してください：{url} | `mail.exists.forgot`. Full-width colon after a Japanese label. |
| release notice entry title | 비용 추산과 IDE 연결 | 费用估算与 IDE 连接 | 費用の見積もりと IDE 接続 | `release.entry`. |
| what's new in Alichitect | Alichitect 업데이트 | Alichitect 新功能 | Alichitect の新機能 | `release.title`. |
| estimate the cost of your design | 설계 비용 추산하기 | 估算设计费用 | 設計の費用を見積もる | `release.pricing`. Heading, so a plain verb. |
| use Alichitect from your IDE | IDE에서 Alichitect 사용하기 | 在 IDE 中使用 Alichitect | IDE で Alichitect を使う | `release.mcp`. |
| show screenshot | 화면 예시 보기 | 查看界面示例 | スクリーンショットを表示 | `release.example`. |
| open MCP setup guide | MCP 연결 가이드 열기 | 打开 MCP 连接指南 | MCP セットアップガイドを開く | `release.openGuide`. |
| minimize to changelog | 업데이트 기록으로 최소화 | 最小化到更新日志 | 更新履歴に最小化 | `release.minimize`, also the aria-label. |
| update language | 업데이트 언어 | 更新语言 | 言語を更新 | `release.language`. The control's group label. |
| preview what's new | 업데이트 안내 다시 보기 | 预览新功能介绍 | 新機能をプレビュー | `release.preview`. |
| language names in the release notice | English／한국어／中文 | same | English／한국어／中文 | `release-notice.ts` `names`. Each language stays in its own script; 日本語 is added when the Japanese notice ships. |

## Server messages

| English | Korean | Chinese | Japanese | Note |
|---|---|---|---|---|
| busy (this chat) | 처리 중 | 正在处理 | 処理中 | `session-busy`. 「このチャットは前のメッセージをまだ処理中です。」 |
| busy (the server) | 서버가 많은 요청을 처리 중 | 服务器正在处理过多请求 | サーバーが混み合っています | `server-busy`. Distinct from 処理中 (one chat) and 一時的に利用できません (mail sending stopped). |
| rate limit | 요청이 너무 많음 | 请求过多 | リクエストが多すぎます | `rate-limited`. An API リクエスト; 「しばらくしてからもう一度お試しください。」 |
| daily limit | 일일 요청 제한 | 每日次数限制 | 1 日の上限 | `fatal.quota-exceeded`, `fatal.proposal-quota-exceeded`. 「制限は 00:00 UTC にリセットされます。」 |
| timeout | 시간 초과 | 超时 | タイムアウト | `pricing-timeout`, `first-byte-timeout`, `idle-timeout`, `total-timeout`, `turn-timeout`, `draft-timeout`. In sentences: 「時間がかかりすぎたため停止しました。」 |
| upstream error / model provider | 모델 제공업체 | 模型服务商 | モデルプロバイダー | `network`, `content-filtered`. No vendor, backup model or second pass is ever named. |
| content filter | 콘텐츠 필터 | 内容过滤 | コンテンツフィルター | `content-filtered`. 「モデルプロバイダーのコンテンツフィルターがこのリクエストを拒否しました。」 |
| cancelled / stopped | 중단되었습니다 | 已停止 | 停止しました | `turn-timeout`, `draft-timeout`, `dialog.stopped`. State 停止済み; the button 停止. No キャンセル for a stopped job. |
| too long (form, memory) | 너무 큼／가득 참 | 过大／已满 | 大きすぎます／満杯です | `form.tooLarge`, `memory-budget`. 「会話が保持できる上限に達しました。」 is not used; keep 会話メモリー. |
| unsupported / older server version | 이전 버전의 서버 | 服务器版本较旧 | サーバーのバージョンが古い | `overlay.unavailable`. No "unsupported" code exists; the reason is stated, not a flag. |
| not found | 더 이상 존재하지 않음 | 不再存在 | 見つかりません | `admin.errorNotFound`「そのアカウントはすでに存在しません。」. `http-4xx` falls back to `unknown`. |
| temporary problem | 일시적인 문제 | 临时问题 | 一時的な問題 | `server-error`, `internal`. 「一時的な問題が発生しました。」 |
| rephrase and try again | 표현을 바꿔 다시 시도 | 换个说法重试 | 表現を変えてもう一度お試しください | `content-filtered`, `request-limit`, `not-completed`, `empty-reply`. |
| try again in a moment / in a few seconds | 잠시 후／몇 초 후 | 稍后／几秒后 | しばらくしてから／数秒後に | `rate-limited`, `server-busy`. Durations 「{n} 分後」 for `limit.wait`. |
| server key | 서버 키 | 服务器密钥 | サーバーキー | `auth`, `no-key`. Not an API キー and not a シークレット. |
| the person running the server | 서버 관리자 | 服务器管理员 | サーバーの管理者 | `auth`, `no-key`, `login.error.config`. Same 管理者 as the account admin. |
| the request could not be completed | 요청을 완료할 수 없습니다 | 请求无法完成 | リクエストを完了できませんでした | `unknown`, `not-completed`, `request-limit`. |
| no diagram changes | 변경 사항을 반환하지 않음 | 没有返回任何更改 | 構成図の変更が返されませんでした | `empty-reply`. |
| unexpected format | 응답 형식이 예상과 다름 | 响应格式不符合预期 | 応答の形式が想定と異なります | `unexpected-reasoning`. |
| error while responding | 응답 중 오류 | 响应时发生错误 | 応答中にエラーが発生しました | `stream-error`. |
| taking longer than usual | 평소보다 오래 걸림 | 耗时比平时长 | 通常より時間がかかっています | `STATUS_COPY.fallback`, `PROPOSAL_STATUS_COPY.retry`, `overlay.slow`. Ends 「…」. |
| trying again / continuing | 다시 시도하는 중／이어가는 중 | 正在重试／继续回答 | 再試行中…／回答を続けています… | `STATUS_COPY.retry`, `.continue`. |
| fixing / summarizing / finishing | 수정／요약／마무리하는 중 | 修复／总结／完成 | 修正中…／要約中…／仕上げ中… | `STATUS_COPY.repair`, `.summary`, `.finish`. Objects: 「構成図を修正中…」「古いメッセージを要約中…」「構成図を仕上げ中…」. |
| still writing the proposal | 제안서를 계속 작성하는 중 | 仍在撰写提案 | 提案書を引き続き作成中… | `PROPOSAL_STATUS_COPY.finish`. |
| the proposal could not be written | 제안서를 작성하지 못했습니다 | 未能撰写提案 | 提案書を作成できませんでした | `PROPOSAL_FATAL_COPY`, `overlay.failedTitle`. Always followed by 「基本版は引き続きダウンロードできます。」 |
| the PDF could not be made | PDF를 생성할 수 없습니다 | 无法生成 PDF | PDF を作成できませんでした | `dialog.failed`, `overlay.error.layout`. |
| your diagram is unchanged | 다이어그램은 변경되지 않았습니다 | 您的图表未更改 | 構成図は変更されていません。 | Every `FATAL_COPY` entry. Fixed sentence, no pronoun. |
| you can still download the basic version | 기본 버전은 계속 다운로드할 수 있습니다 | 您仍可下载基础版 | 基本版は引き続きダウンロードできます。 | All proposal fatals. |

## Do not translate

| Kind | Stays as written | Note |
|---|---|---|
| Product and app names | Alichitect, Architecture Builder, Alibaba Cloud, Model Studio, Qwen, Qoder | `app.name` stays Architecture Builder even though ビルダー is the common noun. Never アリババクラウド or アーキテクチャビルダー. |
| Service and product names | ECS, OSS, VPC, ApsaraDB RDS, AI Guardrails | Latin script in UI, mail and report prose. |
| Protocols, headers, codes | MCP, IDE, HTTP, Streamable HTTP, Authorization, Bearer, DNS, PDF, HTML, UTC, USD, API, C1, G1, 401 | `mcp.setupServer`, `mcp.setupAuth`, `mcp.setupTrouble`, `diagram.connectionGuide`. Keep the space after Bearer. |
| Server name to type in the IDE | alichitect | Lower case, exactly as `mcp.setupServer` shows it. |
| Tool names | `get_design`, `prepare_workshop`, `design_solution`, `estimate_solution`, `export_proposal_pdf` | Never translated, never spaced inside the name. |
| Configuration names | ADMIN_EMAILS | `audit.seed-admin`「ADMIN_EMAILS で管理者に指定」. |
| Region ids and built region labels | `ap-northeast-1`, Tokyo (ap-northeast-1) | Half-width parentheses inside a Latin name. City names in running text are Japanese. |
| Audience argument in a prompt | client | `mcp.workshopPrompt` "audience client" is a tool argument; the report label is お客様向け. |
| Language names | English, 한국어, 中文, 日本語 | `release-notice.ts` `names`; each in its own script. |
| Amounts and times | `$1,234.56`, `${n}`, 00:00 UTC, 14:30 | US dollars only; no 円, no full-width digits. |
| Placeholders | `{n}`, `{k}`, `{s}`, `{max}`, `{count}`, `{days}`, `{total}`, `{page}`, `{pages}`, `{date}`, `{name}`, `{email}`, `{code}`, `{url}`, `{file}`, `{customer}`, `{products}`, `{connections}`, `{revisions}`, `{regions}`, `{alt}`, `{quote}`, `{host}`, `{label}`, `{summary}`, `{text}`, `{letter}`, `{list}`, `{value}`, `{letter}` | Exactly as written, half-width braces, one half-width space between the placeholder and Japanese text: 「{n} 回」「{email} に送信」「{date} に確認」. No space next to 、。「」（ ）. |

## Fixed phrases

| English | Japanese |
|---|---|
| Too many attempts. Try again in {n} min. | 試行回数が上限に達しました。{n} 分後にもう一度お試しください。 |
| Too many wrong attempts. Try again in {n} min. | 誤った試行が上限に達しました。{n} 分後にもう一度お試しください。 |
| This is temporarily unavailable because we cannot send more email right now. Please try again later. | 現在メールを送信できないため、一時的に利用できません。後でもう一度お試しください。 |
| The email address or password is not right. | メールアドレスまたはパスワードが正しくありません。 |
| Enter a valid email address. | 有効なメールアドレスを入力してください。 |
| Enter your name. | 名前を入力してください。 |
| That code is wrong or has expired. Check the latest email, or send a new code. | コードが正しくないか、期限切れです。最新のメールを確認するか、新しいコードを送信してください。 |
| We sent a 6-digit code to {email}. It is valid for 15 minutes. | {email} に 6 桁のコードを送信しました。このコードは 15 分間有効です。 |
| No email after a few minutes? Check your spam folder, or send a new code. | 数分たってもメールが届かない場合は、迷惑メールフォルダーを確認するか、新しいコードを送信してください。 |
| A new code is on its way. | 新しいコードを送信しました。 |
| A code was sent a moment ago. You can ask for another in {n} min. | 直前にコードを送信しました。{n} 分後に再度リクエストできます。 |
| If an account uses {email}, we sent a 6-digit code to it. It is valid for 15 minutes. | {email} のアカウントがある場合は、6 桁のコードを送信しました。このコードは 15 分間有効です。 |
| A new password signs you out everywhere. | 新しいパスワードを設定すると、すべての端末からログアウトされます。 |
| Your password is changed, and every session was signed out. Sign in with the new password. | パスワードを変更し、すべてのセッションからログアウトしました。新しいパスワードでログインしてください。 |
| Password changed. Your other sessions were signed out. | パスワードを変更しました。他のセッションはログアウトされました。 |
| The current password is not right. | 現在のパスワードが正しくありません。 |
| Do not use your email address as the password. | メールアドレスをパスワードに使用しないでください。 |
| Choose a password different from the current one. | 現在のパスワードとは異なるパスワードを指定してください。 |
| Use at least {n} characters. | {n} 文字以上で入力してください。 |
| Use at most {n} characters. | {n} 文字以内で入力してください。 |
| The form was too large to send. Shorten the note and try again. | フォームが大きすぎて送信できませんでした。メモを短くして、もう一度お試しください。 |
| An administrator approves each account before it can use Architecture Builder. | 各アカウントは、管理者が承認すると Architecture Builder を利用できます。 |
| An administrator declined this request. | 管理者がこの申請を却下しました。 |
| An administrator removed this account's access. | 管理者がこのアカウントのアクセス権限を削除しました。 |
| Note updated. | メモを更新しました。 |
| Email confirmed. The administrators have been notified. | メールアドレスを確認しました。管理者に通知しました。 |
| Requested on {date}. We will email {email} when an administrator decides. | {date} に申請しました。管理者が決定すると、{email} にメールでお知らせします。 |
| This is a shared demo account. Its password is managed by the administrator and cannot be changed here. | 共有デモアカウントです。パスワードは管理者が管理しているため、ここでは変更できません。 |
| The last admin cannot be removed. | 最後の管理者は解除できません。 |
| {email} is the last admin. Make someone else an admin first. | {email} は最後の管理者です。先に別のユーザーを管理者に指定してください。 |
| You cannot do this to your own account. | 自分のアカウントにはこの操作を実行できません。 |
| That account no longer exists. | そのアカウントはすでに存在しません。 |
| Remove access for {email}? They are signed out at once. | {email} のアクセス権限を削除しますか？すぐにログアウトされます。 |
| Decline all {n} requests that have waited more than 7 days? | 7 日を超えて承認待ちの申請 {n} 件をすべて却下しますか？ |
| Standard users get {n} turns per UTC day. Verified users and admins have unlimited turns. | 標準ユーザーは UTC 基準の 1 日あたり {n} 回まで利用できます。認証済みユーザーと管理者は上限なしです。 |
| {count} of {max} active keys | 有効なキー {count} 個（上限 {max} 個） |
| You have reached the limit of {max} active keys. Revoke a key before creating another. | 有効なキーの上限 {max} 個に達しました。新しいキーを作成する前に、キーを無効化してください。 |
| Revoke this key immediately? | このキーを今すぐ無効化しますか？ |
| Copy your new secret now. It is shown only here. | 新しいシークレットを今コピーしてください。ここでのみ表示されます。 |
| No active keys. | 有効なキーはありません。 |
| Provide a name, access level and expiration, then try again. | キー名、権限、有効期限を指定してから、もう一度お試しください。 |
| You are signed out. Sign in again to continue. Your diagram is unchanged. | ログアウトしています。続行するには再度ログインしてください。構成図は変更されていません。 |
| This account is not approved yet. Your diagram is unchanged. | このアカウントはまだ承認されていません。構成図は変更されていません。 |
| You have used today's {n} turns. The limit resets at 00:00 UTC. Your diagram is unchanged. | 本日の利用回数 {n} 回をすべて使用しました。制限は 00:00 UTC にリセットされます。構成図は変更されていません。 |
| Another of your turns is still running, maybe in another tab. Wait for it to finish. Your diagram is unchanged. | 別の利用がまだ実行中です（別のタブの可能性があります）。完了するまでお待ちください。構成図は変更されていません。 |
| This chat is still working on the previous message. Please wait for it to finish. | このチャットは前のメッセージをまだ処理中です。完了するまでお待ちください。 |
| The server is handling too many requests. Please try again in a few seconds. Your diagram is unchanged. | サーバーが処理中のリクエストが多すぎます。数秒後にもう一度お試しください。構成図は変更されていません。 |
| Too many requests right now. Please try again in a moment. Your diagram is unchanged. | 現在リクエストが多すぎます。しばらくしてからもう一度お試しください。構成図は変更されていません。 |
| A temporary problem occurred. Please try again. Your diagram is unchanged. | 一時的な問題が発生しました。もう一度お試しください。構成図は変更されていません。 |
| The server could not reach the model provider. Check the network connection and try again. Your diagram is unchanged. | サーバーがモデルプロバイダーに接続できませんでした。ネットワーク接続を確認して、もう一度お試しください。構成図は変更されていません。 |
| The response stopped partway through. Please try again. Your diagram is unchanged. | 応答が途中で停止しました。もう一度お試しください。構成図は変更されていません。 |
| The response took too long. Try a smaller request or try again. Your diagram is unchanged. | 応答に時間がかかりすぎました。リクエストを小さくするか、もう一度お試しください。構成図は変更されていません。 |
| The model returned no diagram changes. Please try again or rephrase your request. Your diagram is unchanged. | モデルから構成図の変更が返されませんでした。もう一度お試しいただくか、依頼の表現を変えてください。構成図は変更されていません。 |
| Conversation memory is full. Shorten the documents or retry. Your diagram is unchanged. | 会話メモリーが満杯です。ドキュメントを短くするか、再試行してください。構成図は変更されていません。 |
| The server key was rejected. The person running the server must check it. Your diagram is unchanged. | サーバーキーが拒否されました。サーバーの管理者がキーを確認する必要があります。構成図は変更されていません。 |
| Taking longer than usual, trying another way… | 通常より時間がかかっているため、別の方法で試行中… |
| Finishing the diagram… | 構成図を仕上げ中… |
| Writing the proposal took too long and was stopped. Try again, or download the basic version. | 提案書の作成に時間がかかりすぎたため停止しました。再試行するか、基本版をダウンロードしてください。 |
| This proposal could not be written automatically. You can still download the basic version. | この提案書は自動で作成できませんでした。基本版は引き続きダウンロードできます。 |
| AI-generated. Review with a solutions architect before you build. | AI が生成しました。構築前にソリューションアーキテクトに確認してください。 |
| Diagrams are AI-generated. Products, prices and availability come from a catalog checked on {date}. | 構成図は AI が生成します。プロダクト、料金、提供状況は {date} に確認したカタログに基づきます。 |
| Planning estimate in USD. The subtotals cover only the items priced here. Confirm the rates and outstanding quantities before requesting a quote. | 米ドル建ての計画用の見積もりです。小計には、ここで算定した項目のみが含まれます。正式な見積もりを依頼する前に、単価と未確定の数量を確認してください。 |
| The design changed after pricing. Revisit the price breakdown to update the estimate for this design. | 算定後に設計が変更されました。料金内訳を再度確認し、この設計の見積もりを更新してください。 |
| Page {n} of {total} | {n} / {total} ページ |
| Download PDF | PDF をダウンロード |
| Draw an architecture first | 先に構成図を作成してください |
| Stopped. Nothing was downloaded. | 停止しました。ダウンロードされたファイルはありません。 |
| Your session ended. Sign in again to write the proposal. | セッションが終了しました。提案書を作成するには再度ログインしてください。 |
| {name}, your access to Architecture Builder is approved. Sign in with your email address and password to start. | {name} 様、Architecture Builder へのアクセスが承認されました。メールアドレスとパスワードでログインして開始してください。 |
| If you did not ask for this, you can ignore this email. | この操作に心当たりがない場合は、このメールを無視してください。 |
| If you did not do this, reset your password now and tell an administrator. | この操作に心当たりがない場合は、今すぐパスワードを再設定して管理者に連絡してください。 |
| Enter this 6-digit code on the sign-up page. It is valid for 15 minutes. | この 6 桁のコードを新規登録ページで入力してください。このコードは 15 分間有効です。 |
| Someone confirmed their email address and is waiting for your approval. | メールアドレスを確認し、承認を待っているユーザーがいます。 |
| Review on the admin page | 管理者ページで確認 |

## Resolved questions

1. The approval mail addresses the reader as 「{name} 様」.
2. The mails keep the literal 15 minutes, as the other languages do: 「このコードは 15 分間有効です。」
3. `admin.costToday` is 「本日 約 ${n}」: the half-width $ sits directly against the amount.
4. A count in a Japanese label takes full-width parentheses and its counter: 「履歴（{count} 個）」.
5. 「本日の利用回数」 covers every kind of turn, proposal writing included.
6. The release notice ships in Japanese with the rest; its language button reads 日本語.
7. Tool arguments in prompts stay in English (`audience client`); the sentence around them is Japanese.
8. Reviewing an access request is 確認 (「管理者ページで確認」), because the admin checks a person, not an artifact. レビュー stays for estimates, designs and workflow review steps.
9. Page numbers read 「{n} / {total} ページ」.

## Corrections after the string review (2026-12-08)

These override anything above that disagrees.

| English | Japanese | Note |
|---|---|---|
| older than 7 days, more than 7 days | 7 日を超えて | not 「7 日以上」, which includes day seven |
| hypothesis | 仮説 | distinct from assumption 前提 |
| business case (the feature and its document) | 事業価値分析 | not ビジネスケース |
| brief (the generated meeting document) | ブリーフ | 依頼内容 is only the input a person typed |
| loop (workflow edge) | ループ | 「ループ（最大 {n} 回の追加実行）」 |
| device (theme setting) | 端末 | |
| cash savings, cash realization | 実際の支出削減 | not 「現金に転換」 |
| loaded cost | 諸経費込みの人件費 | |
| counts of products and steps | プロダクト {n} 個, {n} 個のステップ | revisions take 件 |

Short status labels and toasts whose English source has no full stop (「バージョンを保存しました」) stay without 「。」. Sentences in notices, help text and errors end with 「。」.
