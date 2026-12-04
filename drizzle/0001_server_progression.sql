CREATE TABLE online_campaigns (
  player_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL CHECK (revision > 0),
  state TEXT NOT NULL CHECK (json_valid(state)),
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE online_command_receipts (
  player_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  outcome TEXT NOT NULL CHECK (json_valid(outcome)),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, request_id),
  UNIQUE (player_id, revision)
);
