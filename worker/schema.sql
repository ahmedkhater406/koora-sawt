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

-- مفتاح الجهاز الطويل هو كلمة السر، والكود القصير للتنقّل بس
CREATE TABLE IF NOT EXISTS careers_v2 (
  device TEXT PRIMARY KEY,
  code TEXT UNIQUE,
  updated_at INTEGER,
  state TEXT
);
-- نسخة احتياطية من آخر كام حفظ، عشان لو صف ضاع
CREATE TABLE IF NOT EXISTS career_backups (
  device TEXT,
  updated_at INTEGER,
  state TEXT
);
-- عدّاد طلبات بسيط لكل IP ولكل جهاز
CREATE TABLE IF NOT EXISTS rate (
  k TEXT PRIMARY KEY,
  window_start INTEGER,
  count INTEGER
);

-- تحدي بين صاحبين: كود قصير لماتش واحد، ونتيجة كل واحد لوحده
CREATE TABLE IF NOT EXISTS challenges (
  code TEXT PRIMARY KEY,
  seed INTEGER,
  home TEXT,
  away TEXT,
  home_name TEXT,
  away_name TEXT,
  created_at INTEGER,
  expires_at INTEGER,
  a_hs INTEGER,
  a_as INTEGER,
  a_at INTEGER,
  b_hs INTEGER,
  b_as INTEGER,
  b_at INTEGER
);
