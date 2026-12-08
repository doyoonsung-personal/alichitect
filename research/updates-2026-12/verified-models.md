# Model Studio facts verified on official pages, 2026-12-08

Read by the orchestrator from the official international help pages, not from a search summary. The pages were downloaded and their tables parsed to JSON (text only, nothing executed):

| Page | Parsed tables |
|---|---|
| https://www.alibabacloud.com/help/en/model-studio/model-pricing (updated 2026-12-08) | `data/ms-model-pricing.json` |
| https://www.alibabacloud.com/help/en/model-studio/model-depreciation | `data/ms-model-depreciation.json` |
| https://www.alibabacloud.com/help/en/model-studio/regions | `data/ms-regions.json` |
| https://www.alibabacloud.com/help/en/model-studio/web-search | `data/ms-web-search.json` |
| https://www.alibabacloud.com/help/en/model-studio/newly-released-models (updated 2026-12-08) | read as text |

Each JSON file is an array of `{h2, h3, h4, rows}`. `h4` is the region tab (Singapore, China (Beijing), Hong Kong (China), Germany (Frankfurt), United States (Virginia), Japan (Tokyo)). `rows[0]` is the header; row spans are already expanded. Ignore the China (Beijing) tab: it is the China site.

## 1. Regions and deployment scopes

- International regions with Model Studio: Singapore `ap-southeast-1`, Virginia `us-east-1`, Frankfurt `eu-central-1`, Tokyo `ap-northeast-1`, Hong Kong `cn-hongkong`. No other region.
- A price belongs to a **deployment scope**, shown per row:
  - `International`: Singapore only. This is what the catalog has today; every catalog price matches it.
  - `Global`: cheaper. Offered in Hong Kong, Frankfurt, Virginia and Tokyo for most models, and in Singapore for a few (qwen4-max, qwen3.8-omni-flash, qwen-image-3.0, wan3.0-video, wan3.0-video-prime).
  - In-region scopes `United States` (the page also writes `Virginia`), `European Union`, `Japan`, `Hong Kong (China)`: same price as International on every row read.
- Batch inference and fine-tuning: Singapore only. The free quota: Singapore only.
- Web search fee per 1,000 calls: `$10.00` in the International scope (Singapore); `$0.573411` in the Global scope (Singapore, Virginia, Hong Kong, Tokyo, Frankfurt).

## 2. Catalog models: official prices by scope (USD)

Token prices are input / output per million tokens. "Global in" lists the regions that offer the Global scope.

| Model | International (Singapore) | Global | Global in | In-region scopes at the International price |
|---|---|---|---|---|
| qwen4-max | 1.5 / 4.5 | 1.413 / 4.24 | Singapore, Hong Kong, Frankfurt, Virginia, Tokyo | Virginia |
| qwen3.8-max | 2 / 6 | 1.650 / 4.951 | Hong Kong, Frankfurt, Virginia, Tokyo | United States |
| qwen3.7-plus (to 256K; above) | 0.4 / 1.6; 1.2 / 4.8 | 0.276 / 1.101; 0.826 / 3.301 | Hong Kong, Frankfurt, Virginia, Tokyo | United States, Japan |
| qwen3.8-flash | 0.15 / 0.47 | 0.113 / 0.382 | Hong Kong, Frankfurt, Virginia, Tokyo | Hong Kong, European Union, United States |
| qwen3.8-omni-flash | 0.15 / 0.47, cache hit 0.016 | 0.113 / 0.382, cache hit 0.014 | Singapore, Hong Kong, Tokyo, Frankfurt, Virginia | none |
| qwen-vl-ocr | 0.07 / 0.16 | 0.043 / 0.072 | Frankfurt, Virginia | none |
| qwen-flash (retiring) | 0.05 / 0.4; 0.25 / 2 | three tiers, see JSON | Frankfurt, Virginia | United States |
| qwen3-coder-flash (retiring) | four tiers, unchanged | four tiers, see JSON | Frankfurt, Virginia | none |
| qwen3-vl-plus (retiring) | three tiers, unchanged | three tiers, see JSON | Frankfurt, Virginia | Hong Kong, European Union |
| text-embedding-v4 | 0.07 | none | none | Hong Kong |
| qwen3-rerank | 0.1 | none | none | none |
| qwen-image-2.0 / -pro | 0.035 / 0.075 per image | none | none | none |
| qwen-audio-3.1-realtime-flash, -asr-flash, -asr-flash-streaming, -tts-plus | unchanged | none | none | none |
| wan3.0-video (480P / 720P / 1080P per second) | 0.05 / 0.1 / 0.2 | 0.041256 / 0.082513 / 0.165025 | Singapore, Tokyo, Frankfurt, Virginia, Hong Kong | none |
| wan3.0-video-prime | 0.068 / 0.14 / 0.28 | 0.0636 / 0.127199 / 0.254399 | Singapore, Tokyo, Frankfurt, Virginia, Hong Kong | none |
| happyhorse-1.1-t2v, -i2v, -r2v | 0.07 / 0.14 / 0.18 | 0.0618845 / 0.123769 / 0.165026 | Frankfurt, Virginia, Tokyo | none |
| wan2.7-t2v (retiring), wan2.7-i2v | 720P 0.10, 1080P 0.15 | none | none | none |

`qwen3.8-omni-flash` has no price in the catalog today; the row above is the price to add.

## 3. Retirements (official "Planned offline models" table)

- **2027-03-01 (UTC+8):** `qwen-flash`, `qwen3-coder-flash`, `qwen3-vl-plus`, `wan2.7-t2v` (also `wan2.7-r2v`, `wan2.7-videoedit`, `happyhorse-1.0-*`, `glm-5`, `fun-music-*`, which the catalog does not have). Policy on the same page: new purchases stop 30 days after the notice, service stops 3 months after it.
- `wan2.7-i2v` is **not** in the table. The research report said it retires; that is not confirmed.
- 2027-01-19: `qwen3.5-plus` and its snapshots, `qwen3.5-397b-a17b` (not in the catalog).
- 2026-12-14: `decision-model-preview`.
- Retired 2026-11-25: `qwen4-max-preview`; Token Plan requests with that id route to `qwen4-max`.

## 4. New since 2026-11-16 (release page, Singapore tab) with official prices

| Model | Released | Scope and regions | Price (USD) | What it is |
|---|---|---|---|---|
| `happywan` | 2026-12-07 | International: Singapore. Global: Tokyo, Frankfurt, Virginia, Hong Kong | per output second 480P / 720P / 1080P: 0.05 / 0.1 / 0.2 (Global 0.041256 / 0.082513 / 0.165025). Input video is billed per second at the same rate | All-in-one reference video generation: text-to-video, image-to-video (first frame, last frame, both), reference-to-video, video extension; up to 45 seconds |
| `happywan-prime` | 2026-12-07 | same | output 0.068 / 0.14 / 0.28, input 0.0408 / 0.084 / 0.168 (Global output 0.0636 / 0.127199 / 0.254399, input 0.03816 / 0.076319 / 0.152639) | The fast version of HappyWan, same capabilities |
| `qwen4-35b-a3b` | 2026-12-04 | International: Singapore. Global: Hong Kong, Frankfurt, Virginia, Tokyo | 0.06 / 0.36 per million tokens (Global 0.057 / 0.339); context cache discount | Open-weight Qwen4: text, thinking, visual understanding; 35B parameters, about 3B active; 1M context |
| `decision-model` | 2026-11-25 | Singapore, Virginia, Frankfurt, Tokyo, Hong Kong | 0.042 per million input tokens; output not charged | Structured decisions: classification, yes or no, scoring, with probabilities and confidence; for ticket routing, moderation, agent routing, result validation |
| `qwen-audio-3.1-live` | 2026-11-23 | Singapore | 0.000710 per second | Real-time voice conversation that keeps talking while a background model or tool works |
| `qwen-image-3.0` | Global scope added 2026-12-07 | International: Singapore. Global: Singapore, Hong Kong, Frankfurt, Virginia, Tokyo | per output image 0.03 (1K and 2K), input image 0.003 (Global 0.024754, input 0.002750) | Image generation and editing; prompts up to 4.5k tokens; text rendering in 12 languages |
| `qwen-image-3.0-pro` | on the price page | International: Singapore. Global: Hong Kong, Frankfurt, Virginia, Tokyo | per output image 0.04 (1K), 0.075 (2K), input image 0.003 (Global 0.034380 / 0.068761, input 0.002750) | The higher-quality version |
| `mindlab/macaron-v1-tall` | 2026-11-16 | International: Singapore | 0.45 / 2.60 | Third-party (MindLab), 256K context |
| `mindlab/macaron-v1.1-venti`, `-coding-venti` | 2026-11-16 | International: Singapore | 1.19 / 3.74 | Third-party, 1M context |
| `mindlab/macaron-v1.1-venti-pro` | 2026-11-20 | International: Singapore | 2 / 10 | Third-party, 1M context, image understanding |
| `glm-5.4` | 2026-12-04 | International | **not on the price page yet** (glm-5.3 is 1.4 / 4.4) | Third-party (Z.ai) |
| `happyoyster-1.0-adventure`, `-directing`, `-acting` | on the price page | International: Singapore. Global: Virginia | several billing items (world creation per call, world experience per second, instruction injection per call); see JSON | Interactive world models; `-acting` is invite-only |

## 5. Corrections to `report-models.md`

- `glm-5.4` is on the international release list (the report called it China-only), but it has no price row yet.
- `wan2.7-i2v` is not in the retirement table.
- The web search fee difference is real: $10.00 (International) against $0.573411 (Global) per 1,000 calls.
- Everything else in the report that this note does not repeat is unverified.

## 6. Capabilities of the new models (official model pages, read 2026-12-08)

Pages: `https://www.alibabacloud.com/help/en/model-studio/<slug>` with slugs `happywan`, `happywan-prime`, `qwen4-35b-a3b`, `decision-model-stable`, `qwen-audio-3-1-live`, `qwen-image-3-0`.

| Model | Input | Output | Function calling | Structured output | Web search | Cache | Batch | Other |
|---|---|---|---|---|---|---|---|---|
| `happywan`, `happywan-prime` | text, image, video, audio | video | no | no | no | no | no | first and last frames to video, omni-modal reference-to-video and video extension supported; prompt rewriting not supported; up to 45 seconds; 480P, 720P, 1080P |
| `qwen4-35b-a3b` | text, image, video | text | yes | yes | yes | explicit and implicit | Beijing only (so: no, on the international site) | thinking supported; context 1,000,000; max output 128K (non-thinking), 256K (thinking); cache hit 0.003 per million tokens; explicit cache creation 0.075 (5 minutes) and 0.12 (1 hour) in Singapore |
| `decision-model` | text, image | text (a structured decision result) | no | no | no | no | no | context and max input 268,288 tokens; output is not charged |
| `qwen-audio-3.1-live` | text, audio | text, audio | no | no | no built-in search | no | no | built for front-end real-time voice; complex reasoning is handed to a background model |
| `qwen-image-3.0`, `-pro` | text, image | image | not stated | not stated | not stated | not stated | not stated | prompts up to 4.5k tokens; 1K and 2K output |
