CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  finished_at INTEGER NOT NULL,
  result TEXT NOT NULL,
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1))
);
CREATE INDEX IF NOT EXISTS matches_public ON matches (visible, finished_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS matches_recent ON matches (finished_at DESC, id DESC);
CREATE TABLE IF NOT EXISTS admin_credentials (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS request_limits (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
