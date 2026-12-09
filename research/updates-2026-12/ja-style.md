# Japanese style guide for Alichitect

These rules apply to every Japanese string in the product: the app UI, the sign-in and account pages, mail, messages the server sends, PDF report labels, and the instructions that tell the model how to write Japanese. The reader is a solutions architect, a sales engineer or their customer in Japan.

## Voice

- Write polite, plain business Japanese: です・ます体 for sentences. No 尊敬語 or 謙譲語 beyond ordinary polite forms (no 「〜させていただきます」, no 「〜でございます」).
- Do not address the reader with a pronoun. Leave the subject out instead of writing あなた. Use お客様 only where the English says "the customer" or "the client" and means the end customer of the proposal.
- Buttons, menu items, tabs and column headings are short noun phrases or plain verbs without です・ます: 「保存」「キャンセル」「再試行」「PDF を書き出す」. No full stop on them.
- Sentences in notices, help text and errors end with 「。」. An error says what happened and then what to do: 「セッションを開けませんでした。接続を確認してから、もう一度お試しください。」
- Requests use 「〜してください」. Do not use 「〜して下さい」 or 「〜願います」.
- Keep it as short as the English. Do not add softeners (「恐れ入りますが」「お手数ですが」) or thanks that the English does not have.

## Words

- Product, service, model, company and region-id names stay in Latin script exactly as in English: Alibaba Cloud, Model Studio, Qwen, ECS, OSS, VPC, ApsaraDB RDS, `ap-northeast-1`. Never transliterate them into katakana and never translate them.
- City and country names in running text are Japanese: シンガポール, 東京, ソウル, 香港, ジャカルタ, フランクフルト. A region label that the code builds, such as "Tokyo (ap-northeast-1)", is not a translated string and stays as the code makes it.
- Loanwords take the long-vowel mark: サーバー, ユーザー, ブラウザー, コンピューター, フォルダー, メンバー.
- Prefer the common Japanese word to a katakana loan when both are normal: 見積もり (not エスティメート), 要件 (requirement), 依頼 (a person's request or brief for a design), 構成図 (an architecture diagram; a workflow's step graph is ワークフロー図), 前提 (assumption), 提案書 (proposal), 承認 (approval), 却下 (rejection), 料金 (price, pricing), 費用 (cost). Use the katakana word where Japanese engineers do: アーキテクチャ, セッション, ワークフロー, リージョン, ゾーン, インスタンス, ストレージ, データベース, ネットワーク, セキュリティ, モデル, トークン, キャッシュ, リクエスト (an API or model request), プロダクト (a cloud product, as Alibaba Cloud's own Japanese pages write it).
- "Export" is 書き出し (noun) and 書き出す (verb), not エクスポート. "Download" is ダウンロード.
- One English term, one Japanese term, everywhere. The glossary in `ja-glossary.md` is binding.
- Write verbs and common words in the usual modern mix of kanji and kana: できます (not 出来ます), ください (not 下さい), すべて (not 全て), など (not 等), とき (not 時, for "when"), ため, こと, もの in kana.

## Characters and spacing

- Japanese punctuation is full width: 、。「」・ Use 「」 for quoted UI labels and quoted words. Do not use straight or curly English quotes around Japanese text.
- Letters, digits and symbols are half width: A–Z, 0–9, %, $, +, /, #, &. Never full-width digits or letters.
- Put one half-width space between a Latin word or a number and the Japanese text beside it: 「VPC を作成」「3 件のセッション」「PDF を書き出す」「約 5 分」. No space next to Japanese punctuation or brackets, and none between a number and %, or between $ and its amount.
- Parentheses are full width （ ） when they sit in a Japanese sentence, and half width when they belong to a name or an id written in Latin script, such as "Tokyo (ap-northeast-1)".
- A colon after a label is full width 「：」 when the label is Japanese. Ranges use 「〜」 (1〜3 件). The ellipsis is 「…」 (読み込み中…). Do not use the wave dash 〜 for decoration.
- Placeholders such as `{n}`, `{date}` and `{name}` stay exactly as written, with the same half-width space rule around them: 「{n} 件のセッション」.
- Japanese has no plural. A key with `.one` and `.other` forms gets the same Japanese text in both.

## Numbers, money, dates

- Amounts stay in US dollars as the other languages show them: `$1,234.56`, with a comma as the thousands separator. Where a string names the currency, write 米ドル. Do not convert to yen and do not write 円.
- Counters: 件 for sessions, requests, items and results; 個 for keys, nodes and objects; 人 for people; 回 for times and turns; 文字 for characters; ページ for pages. Always with the half-width space before the counter.
- Dates in sentences: 2026年12月8日. Times: 24-hour, 14:30. Durations: 5 分, 2 時間, 30 秒.
- Per-unit prices: 「1 時間あたり」「月額」「100 万トークンあたり」.

## What the model is told

When the app instructs the model to write for a Japanese reader, the instruction asks for the same voice: です・ます体, product and model names in Latin script, no pronoun for the reader, half-width digits, amounts in US dollars. Customer-facing report prose may use お客様; internal account-team reports use plain 「顧客」.
