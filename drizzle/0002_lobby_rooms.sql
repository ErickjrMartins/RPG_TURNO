CREATE TABLE IF NOT EXISTS lobby_rooms (
  code TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  members TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS lobby_rooms_expiry ON lobby_rooms (expires_at);
