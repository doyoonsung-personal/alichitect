# Conference booth edition

The booth edition is the architecture builder for a conference stand. Visitors type a use case or business problem
and watch Qwen draw the diagram, with no account. After the first diagram they are offered a detailed estimate or
consultation and can leave their contact details. Staff unlock each kiosk once a day with the booth password, and
review the leads (contact details, conversation and diagram) afterwards.

Contract: [packages/core/src/booth.ts](../packages/core/src/booth.ts). Deployment: [DEPLOY.md](DEPLOY.md#the-booth-edition).

## Shape

The same Worker code is deployed a second time as `alichitect-booth` at `https://architect-booth.alikorea-demo.com`
(wrangler env `booth`), with `BOOTH_MODE=1`, its own D1 database `alichitect-booth` and its own `SESSION_SECRET`.
Production (`alichitect` at `architect.alikorea-demo.com`, D1 `alichitect`) shares no table, secret or route with it.

Without `BOOTH_MODE=1` (production) none of this exists: `/booth` and `/api/booth/*` answer 404, a booth cookie is
ignored, and the SPA's HTML is never rewritten.

## Who gets what on the booth host

Each request is classified once, in this order:

1. A valid account session: the normal app, exactly as in production. Staff sign up on the booth host with the
   usual flow (ADMIN_EMAILS are approved admins after their email code); others wait for an admin's approval.
2. Else a valid booth device cookie: a **booth device**.
3. Else: pages redirect to `/booth`; the API answers 401 with code `booth-locked` (the streaming endpoints as a
   fatal event, the rest as JSON `{ error: 'booth-locked', unlock: '/booth' }`).

| Client | Routes |
|---|---|
| Anyone | `GET`/`POST /booth` (unlock page), the sign-in pages (for staff), `/_auth/*`, logos, `GET /api/health` (`{ ok: true }`) |
| Booth device | the SPA (HTML with the booth meta tag), `GET /api/me` (`BoothMe`), `GET /api/health` (full health), `POST /api/turn`, `POST /api/session-title`, `POST /api/booth/leads`, `POST /api/booth/leads/:id`. Everything else 404 (API) or redirect to `/` (pages). |
| Signed-in admin | everything production gives admins, plus `GET /admin/leads`, `GET /admin/leads.csv`, `GET /admin/api/booth-leads/:id/session`, `POST /admin/leads/:id/delete` |

`/mcp` answers 404 in booth mode, and the booth env has no cron trigger.

## Unlocking a kiosk

- Staff open `/booth` on the kiosk and enter the booth password, the Worker secret `BOOTH_PASSWORD`.
- The password is checked with a constant-time compare. Wrong passwords lock the IP progressively, and a high
  global rate cap applies. There is no global lockout, so someone guessing cannot keep staff out in the morning.
- A success creates a device row in `users` so that turn slots, usage and the Claude-backup caps work unchanged:
  - id `u_` + 16 hex, email `device-<hex>@booth.invalid`, name `Booth device`
  - role `user`, status `approved`, an unusable random password hash
  - no mail; one audit row `booth-unlock`
  - admin user lists hide `@booth.invalid` rows
- The cookie `__Host-ab_booth` (HttpOnly, Secure, SameSite=Lax, Path=/) carries a signed `{ d: deviceId, exp, pw }`.
  - `exp` is the next local midnight (`BOOTH_UTC_OFFSET_MIN`, default 540 = KST).
  - `pw` is a short hash of the current password, so changing `BOOTH_PASSWORD` locks every kiosk at once.
- A kiosk that was already unlocked today and opens `/booth` goes straight to `/`.

## Limits (env vars)

| Var | Default | Meaning |
|---|---|---|
| `TURNS_PER_DAY` | 200 in the booth env | per device and per ordinary user, UTC day |
| `BOOTH_TURNS_PER_DAY` | 1000 | all booth devices together, UTC day; past it turns answer 429 `quota-exceeded` with booth copy |
| `BOOTH_LEADS_PER_DEVICE_DAY` | 300 | lead creations per device per UTC day |
| `BOOTH_UTC_OFFSET_MIN` | 540 | the local day for the unlock's expiry |

The lead body is at most 1 MB and the session record at most 900 KB (`LEAD_LIMITS`).

## The kiosk SPA

- **Mode.** The Worker injects `<meta name="alichitect-mode" content="booth">` into the SPA HTML for booth devices. On
  a booth deployment, HTML always goes out `no-store`, without `ETag`/`Last-Modified`, and the asset fetch drops the
  request's conditional headers, so a cached variant can never be reused. The SPA reads the meta tag before the first
  render. `GET /api/me` returning `BoothMe` also switches booth mode on (never off).
- **Hidden:** the export/PDF button, the pricing toggle, changelog, sessions menu, account menu, release notices and
  first-run walkthroughs.
- **Kept:** the landing (cloud and AI-workflow discovery), console, canvas, products panel, the mode select,
  deployment drawing, focus, language and theme.
- **New visitor.** "New session" becomes "New visitor". It clears the session, the lead state and any saved session,
  so the next visitor sees nothing of the last one. Booth sessions live in `sessionStorage`, one tab only, never in the
  localStorage history.
- **Inactivity reset.** After 5 minutes without input, and never while a turn streams, an overlay counts down 30 seconds
  ("Still there?"). It then resets as New visitor.
- **Expired unlock.** A `booth-locked` fatal or 401 sends the kiosk to `/booth`, with copy asking staff to unlock it,
  never to sign in.

### The lead prompt

1. After the first committed revision of a visit that has a diagram (cloud nodes or workflow nodes), a non-modal card
   in the stage offers a detailed estimate and consultation. It has two actions: "Yes, contact me" and "Later".
2. "Later" minimizes the card to a floating button that stays for the rest of the visit.
3. The form asks for:
   - email (required, validated)
   - name, company, phone, job title and a note (optional)
   - a required consent checkbox with the notice (version `BOOTH_CONSENT_VERSION`): the purpose (contacting them by
     email or phone about the estimate or consultation they asked for); the items collected; the retention period; and
     the right to refuse and its effect
   - a separate, optional checkbox for news about other Alibaba Cloud products, services and events (`marketing`).
     Korean privacy law keeps promotional use apart from the requested service. The wording is a draft for the
     owner's review.
4. Submit sends `LeadCreateRequest`. The `session` is the current SessionRecord, the same JSON the app saves.
5. While the visit lasts, each later commit re-sends the session to `POST /api/booth/leads/:id` with the token,
   debounced. The stored diagram is therefore the visitor's latest.
6. Updates stop at New visitor, at the inactivity reset, or on 403, 409 or 410.

The kiosk, the lead prompt, the consent notice and the unlock page exist in English, Korean, Chinese and Japanese
(`BoothLang`). A lead stores `lang` next to `consent_version`, so the two together name the exact notice the visitor
agreed to. Adding a language leaves the version alone; changing the wording of any language bumps it. The Japanese
notice (added 2026-12-09) is a draft for the owner's review, like the other three.

## Reviewing leads

- **`/admin/leads`.** Leads are listed newest first, with:
  - time (KST), email, name, company, phone, job title and note
  - the use case (first ask) and the products
  - "Open diagram", "Delete"
- **"Open diagram".** It goes to `/?lead=<id>`. The SPA:
  - fetches `/admin/api/booth-leads/:id/session`
  - repairs the record with `reviveSession` under a fresh session id
  - opens it in the full builder, where pricing and the proposal PDF work
- **`/admin/leads.csv`.** UTF-8 with a BOM for Excel; every cell goes through `csvCell`, which defuses formulas.
- **Admin page link.** The admin page links to the leads page in booth mode.
- **Delete.** Removes the row for good, for deletion requests.

Leads live only in the booth database. To see them, sign up once on the booth host with the admin email.

## Storage

Migration `0014_booth_leads.sql`. Number 0013 is reserved by the session-sync work. The booth database also takes
`0015_japanese_language.sql` (the BD brief language check), like production: `npm run d1:migrate:booth` applies it.

```sql
CREATE TABLE booth_leads (
  id TEXT PRIMARY KEY,            -- 'l_' + 16 hex
  device_id TEXT NOT NULL,        -- users.id of the kiosk (no FK: leads outlive device rows)
  token_hash TEXT NOT NULL,       -- sha256 hex of the update token
  session_id TEXT NOT NULL,       -- the SessionRecord id that created the lead
  email TEXT NOT NULL, name TEXT, company TEXT, phone TEXT, job_title TEXT, note TEXT,
  lang TEXT NOT NULL,
  consent_version TEXT NOT NULL, consent_at INTEGER NOT NULL,
  marketing INTEGER NOT NULL DEFAULT 0 CHECK (marketing IN (0, 1)),
  use_case TEXT NOT NULL, products TEXT NOT NULL DEFAULT '[]', revisions INTEGER NOT NULL DEFAULT 0,
  session_json TEXT NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX booth_leads_created ON booth_leads (created_at DESC);
CREATE INDEX booth_leads_device ON booth_leads (device_id, created_at);
```

Logs carry lead ids and outcomes, never contact details or asks.
