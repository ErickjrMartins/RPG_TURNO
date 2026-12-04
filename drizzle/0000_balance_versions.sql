CREATE TABLE balance_versions (
  version INTEGER PRIMARY KEY,
  label TEXT NOT NULL,
  author TEXT NOT NULL,
  created_at TEXT NOT NULL,
  restored_from INTEGER,
  config TEXT NOT NULL
);
