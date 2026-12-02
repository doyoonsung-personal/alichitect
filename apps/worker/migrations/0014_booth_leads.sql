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
