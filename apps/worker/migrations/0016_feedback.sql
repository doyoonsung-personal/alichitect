-- Only explicit submissions. Join users for the current name and email when an admin opens the inbox.
CREATE TABLE feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('idea', 'bug')),
  message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 3000),
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER
);
CREATE INDEX feedback_by_user ON feedback(user_id, created_at);
CREATE INDEX feedback_newest ON feedback(created_at DESC, id DESC);
CREATE INDEX feedback_unread ON feedback(reviewed_at) WHERE reviewed_at IS NULL;
