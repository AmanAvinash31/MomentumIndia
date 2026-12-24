-- 8th Khelo India Youth Games 2026 (Telangana, 11-22 Dec 2026) official medal tally tables
CREATE TABLE IF NOT EXISTS khelo_india_sync_meta (
  edition_key TEXT PRIMARY KEY,
  edition_name TEXT NOT NULL,
  host_state TEXT NOT NULL,
  dates_label TEXT NOT NULL,
  total_sports INTEGER NOT NULL,
  total_states INTEGER NOT NULL,
  total_gold INTEGER NOT NULL,
  total_silver INTEGER NOT NULL,
  total_bronze INTEGER NOT NULL,
  total_medals INTEGER NOT NULL,
  latest_medal_date TEXT,
  source_url TEXT NOT NULL,
  last_synced_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS khelo_india_states (
  state_id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  rank INTEGER NOT NULL,
  sports_won INTEGER NOT NULL,
  gold INTEGER NOT NULL,
  silver INTEGER NOT NULL,
  bronze INTEGER NOT NULL,
  total INTEGER NOT NULL,
  is_host INTEGER NOT NULL DEFAULT 0,
  flag_url TEXT
);

CREATE INDEX IF NOT EXISTS idx_kiyg_states_rank ON khelo_india_states(rank, name);

CREATE TABLE IF NOT EXISTS khelo_india_sports (
  sport_id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  gold INTEGER NOT NULL,
  silver INTEGER NOT NULL,
  bronze INTEGER NOT NULL,
  total INTEGER NOT NULL,
  event_count INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kiyg_sports_total ON khelo_india_sports(total DESC, gold DESC, name);

CREATE TABLE IF NOT EXISTS khelo_india_state_sport (
  state_id INTEGER NOT NULL,
  sport_id INTEGER NOT NULL,
  state_slug TEXT NOT NULL,
  sport_slug TEXT NOT NULL,
  gold INTEGER NOT NULL,
  silver INTEGER NOT NULL,
  bronze INTEGER NOT NULL,
  total INTEGER NOT NULL,
  PRIMARY KEY (state_id, sport_id)
);

CREATE INDEX IF NOT EXISTS idx_kiyg_ss_state ON khelo_india_state_sport(state_slug);
CREATE INDEX IF NOT EXISTS idx_kiyg_ss_sport ON khelo_india_state_sport(sport_slug);

CREATE TABLE IF NOT EXISTS khelo_india_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  sport_id INTEGER NOT NULL,
  sport_slug TEXT NOT NULL,
  sport_name TEXT NOT NULL,
  state_id INTEGER NOT NULL,
  state_slug TEXT NOT NULL,
  state_name TEXT NOT NULL,
  event_name TEXT NOT NULL,
  gender TEXT,
  medal TEXT NOT NULL,
  game_type TEXT,
  athlete_name TEXT NOT NULL,
  medal_date TEXT,
  date_label TEXT
);

CREATE INDEX IF NOT EXISTS idx_kiyg_events_sport ON khelo_india_events(sport_slug, event_id);
CREATE INDEX IF NOT EXISTS idx_kiyg_events_state ON khelo_india_events(state_slug, sport_slug);

CREATE TABLE IF NOT EXISTS khelo_india_athletes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  athlete_name TEXT NOT NULL,
  state_name TEXT NOT NULL,
  state_slug TEXT NOT NULL,
  primary_sport TEXT NOT NULL,
  primary_sport_slug TEXT NOT NULL,
  sports_json TEXT NOT NULL,
  gold INTEGER NOT NULL,
  silver INTEGER NOT NULL,
  bronze INTEGER NOT NULL,
  total INTEGER NOT NULL,
  rank INTEGER NOT NULL,
  events_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kiyg_athletes_rank ON khelo_india_athletes(rank, total DESC, athlete_name);
CREATE INDEX IF NOT EXISTS idx_kiyg_athletes_state ON khelo_india_athletes(state_slug);
