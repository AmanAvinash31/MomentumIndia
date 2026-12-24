-- Additive D1 migration for Funzone Top Fans Leaderboard (zero-login optional score saving).
CREATE TABLE IF NOT EXISTS funzone_scores (
  visitor_id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  state TEXT NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0,
  rank_label TEXT NOT NULL DEFAULT 'Rookie',
  streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_funzone_scores_xp ON funzone_scores(xp DESC, best_streak DESC, streak DESC, updated_at ASC);
