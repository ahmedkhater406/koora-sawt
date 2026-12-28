CREATE TABLE IF NOT EXISTS comps (
  id TEXT PRIMARY KEY,
  kind TEXT,
  name TEXT,
  seed INTEGER,
  starts_at INTEGER,
  ends_at INTEGER,
  round INTEGER,
  total_rounds INTEGER,
  round_ms INTEGER,
  updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS fixtures (
  comp_id TEXT,
  round INTEGER,
  idx INTEGER,
  home TEXT,
  away TEXT,
  hs INTEGER,
  "as" INTEGER,
  by_player INTEGER DEFAULT 0,
  PRIMARY KEY (comp_id, round, idx)
);
CREATE TABLE IF NOT EXISTS careers (
  device TEXT PRIMARY KEY,
  updated_at INTEGER,
  state TEXT
);
