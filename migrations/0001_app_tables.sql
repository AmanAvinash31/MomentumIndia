-- Additive D1 migration for Momentum India operational tables.
-- Invariant: NEVER drop, truncate, or overwrite events_2026 rows.

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  interests TEXT NOT NULL DEFAULT '[]',
  lang TEXT NOT NULL DEFAULT 'en',
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS follows (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  kind TEXT NOT NULL,
  key TEXT NOT NULL,
  label TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT,
  UNIQUE(email, kind, key)
);

CREATE TABLE IF NOT EXISTS alert_prefs (
  email TEXT PRIMARY KEY,
  whatsapp TEXT,
  channels TEXT NOT NULL DEFAULT '["email"]'
);

CREATE TABLE IF NOT EXISTS listing_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  listing TEXT NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  fees TEXT,
  coaches TEXT,
  website TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS corrections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page TEXT NOT NULL,
  detail TEXT NOT NULL,
  source TEXT,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT,
  target_type TEXT,
  resolution TEXT,
  resolved_at TEXT,
  resolved_by TEXT
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS nation_pledges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL,
  actions TEXT NOT NULL,
  state TEXT,
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS nation_nominations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  athlete TEXT NOT NULL,
  sport TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  age_band TEXT NOT NULL,
  achievement TEXT NOT NULL,
  link TEXT,
  nominator TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS nation_competitions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  sport TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  date TEXT NOT NULL,
  ages TEXT NOT NULL,
  level TEXT NOT NULL,
  link TEXT,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS nation_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sport TEXT NOT NULL,
  state TEXT NOT NULL,
  age_band TEXT NOT NULL,
  level TEXT NOT NULL,
  need TEXT NOT NULL,
  amount INTEGER NOT NULL,
  story TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS nation_offers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  org TEXT NOT NULL,
  kind TEXT NOT NULL,
  budget TEXT NOT NULL,
  sports TEXT NOT NULL,
  states TEXT NOT NULL,
  request_id INTEGER,
  contact TEXT NOT NULL,
  email TEXT NOT NULL,
  csr INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS live_medals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  games TEXT NOT NULL DEFAULT 'apg2026',
  date TEXT NOT NULL,
  athlete TEXT NOT NULL,
  sport TEXT NOT NULL,
  event TEXT NOT NULL,
  medal TEXT NOT NULL CHECK (medal IN ('G','S','B')),
  state TEXT,
  link TEXT,
  ext_id TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'published',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT,
  source TEXT,
  source_url TEXT,
  fetched_at TEXT,
  ingested_at TEXT
);

CREATE TABLE IF NOT EXISTS fixtures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  league TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT,
  home TEXT NOT NULL,
  away TEXT NOT NULL,
  venue TEXT,
  home_score INTEGER,
  away_score INTEGER,
  status TEXT NOT NULL DEFAULT 'scheduled',
  ext_id TEXT UNIQUE,
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT,
  source TEXT,
  source_url TEXT,
  fetched_at TEXT,
  score_json TEXT,
  ingested_at TEXT
);

CREATE TABLE IF NOT EXISTS predictions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  options TEXT NOT NULL,
  closes_at TEXT NOT NULL,
  answer TEXT,
  points INTEGER NOT NULL DEFAULT 10,
  topic TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS picks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  qid INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  email TEXT NOT NULL,
  choice TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT,
  UNIQUE(qid, email)
);

CREATE TABLE IF NOT EXISTS clubs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  sport TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  ages TEXT,
  fees TEXT,
  timings TEXT,
  girls_only INTEGER NOT NULL DEFAULT 0,
  about TEXT,
  contact_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  website TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS grounds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  place TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  sport TEXT NOT NULL,
  need TEXT NOT NULL,
  budget INTEGER NOT NULL,
  story TEXT NOT NULL,
  users TEXT,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS adoptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ground_id INTEGER NOT NULL,
  org TEXT NOT NULL,
  kind TEXT NOT NULL,
  amount TEXT NOT NULL,
  contact TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS gear (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item TEXT NOT NULL,
  sport TEXT NOT NULL,
  size TEXT,
  condition TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  donor TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS gear_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gear_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS successes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  athlete TEXT NOT NULL,
  sport TEXT NOT NULL,
  state TEXT NOT NULL,
  backed_year INTEGER NOT NULL,
  via TEXT NOT NULL,
  result TEXT NOT NULL,
  link TEXT,
  status TEXT NOT NULL DEFAULT 'published',
  created TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS feed_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  medals INTEGER NOT NULL,
  fixtures INTEGER NOT NULL,
  error TEXT,
  created TEXT NOT NULL DEFAULT (datetime('now')),
  ingested_at TEXT
);

CREATE TABLE IF NOT EXISTS agent_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event TEXT NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  ingested_at TEXT
);

CREATE TABLE IF NOT EXISTS results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sport TEXT NOT NULL,
  date_ist TEXT NOT NULL,
  headline TEXT NOT NULL,
  score_text TEXT,
  source TEXT NOT NULL,
  url TEXT NOT NULL,
  published_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  normalized_headline TEXT,
  source_url TEXT,
  fetched_at TEXT,
  ingested_at TEXT
);

CREATE TABLE IF NOT EXISTS agent_news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sport TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  source TEXT NOT NULL,
  url TEXT,
  image_url TEXT,
  published_at TEXT NOT NULL DEFAULT (datetime('now')),
  sentiment TEXT NOT NULL DEFAULT 'neutral',
  key_points TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  normalized_title TEXT,
  source_url TEXT,
  fetched_at TEXT,
  ingested_at TEXT
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id INTEGER,
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  g TEXT NOT NULL DEFAULT 'asian',
  title TEXT NOT NULL,
  dek TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  paras TEXT NOT NULL DEFAULT '[]',
  author TEXT NOT NULL DEFAULT 'Momentum India',
  lead INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
  published_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT,
  image TEXT,
  ingested_at TEXT,
  standfirst TEXT,
  sport TEXT,
  reporting_mode TEXT,
  sources TEXT,
  image_type TEXT,
  image_credit TEXT,
  correction_state TEXT
);

CREATE TABLE IF NOT EXISTS web_vitals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  value REAL NOT NULL,
  rating TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cron_locks (
  job_name TEXT PRIMARY KEY,
  last_run_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS medal_tables (
  games_id TEXT PRIMARY KEY,
  games_name TEXT NOT NULL,
  source TEXT NOT NULL,
  source_url TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  is_live INTEGER NOT NULL DEFAULT 0,
  india_rank INTEGER,
  india_gold INTEGER,
  india_silver INTEGER,
  india_bronze INTEGER,
  india_total INTEGER,
  table_data TEXT NOT NULL,
  warnings TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS event_calendar (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  location TEXT NOT NULL,
  venue TEXT,
  wikidata_id TEXT,
  wikipedia_title TEXT,
  source TEXT NOT NULL,
  source_url TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  featured INTEGER NOT NULL DEFAULT 0,
  raw_data TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS athletes (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sport TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT '',
  tagline TEXT,
  games TEXT NOT NULL DEFAULT '[]',
  career_json TEXT NOT NULL DEFAULT '[]',
  honours_json TEXT NOT NULL DEFAULT '[]',
  is_team INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0,
  img_url TEXT,
  bio TEXT,
  medals_g INTEGER NOT NULL DEFAULT 0,
  medals_s INTEGER NOT NULL DEFAULT 0,
  medals_b INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'Momentum India Verified Database',
  source_url TEXT NOT NULL DEFAULT 'https://olympics.com',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS hall_of_fame (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  athlete_slug TEXT NOT NULL,
  name TEXT NOT NULL,
  sport TEXT NOT NULL,
  era TEXT NOT NULL,
  milestone TEXT NOT NULL,
  medals_text TEXT NOT NULL,
  img_url TEXT,
  source TEXT NOT NULL DEFAULT 'Indian Sports Archives & MYAS',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS broadcast_schedule (
  id TEXT PRIMARY KEY,
  event_title TEXT NOT NULL,
  sport TEXT NOT NULL,
  tournament TEXT NOT NULL,
  channel TEXT NOT NULL,
  stream_app TEXT NOT NULL,
  stream_url TEXT,
  start_time_ist TEXT NOT NULL,
  end_time_ist TEXT,
  is_live INTEGER NOT NULL DEFAULT 0,
  badge TEXT,
  source TEXT NOT NULL DEFAULT 'Official Broadcaster Schedules (Sony, Star, JioHotstar)',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fan_quizzes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sport TEXT NOT NULL,
  question TEXT NOT NULL,
  options_json TEXT NOT NULL,
  answer_index INTEGER NOT NULL,
  explanation TEXT,
  difficulty TEXT NOT NULL DEFAULT 'medium',
  category TEXT NOT NULL DEFAULT 'Olympics',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fan_polls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  options_json TEXT NOT NULL,
  votes_json TEXT NOT NULL DEFAULT '{}',
  closes_at TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS poll_votes (
  poll_id INTEGER NOT NULL,
  ip_hash TEXT NOT NULL,
  option_index INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (poll_id, ip_hash)
);

CREATE TABLE IF NOT EXISTS paralympic_telemetry (
  id TEXT PRIMARY KEY,
  games_name TEXT NOT NULL,
  year INTEGER NOT NULL,
  host TEXT NOT NULL,
  dates TEXT NOT NULL,
  india_rank INTEGER,
  gold INTEGER NOT NULL DEFAULT 0,
  silver INTEGER NOT NULL DEFAULT 0,
  bronze INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  sports_count INTEGER NOT NULL DEFAULT 0,
  top_athletes_json TEXT NOT NULL DEFAULT '[]',
  table_json TEXT NOT NULL DEFAULT '[]',
  source TEXT NOT NULL DEFAULT 'International Paralympic Committee (IPC) & Wikipedia CC BY-SA',
  source_url TEXT NOT NULL DEFAULT 'https://www.paralympic.org',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS medal_editions (
  id TEXT PRIMARY KEY,
  games_type TEXT NOT NULL,
  year INTEGER NOT NULL,
  host TEXT NOT NULL,
  gold INTEGER NOT NULL DEFAULT 0,
  silver INTEGER NOT NULL DEFAULT 0,
  bronze INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  athletes_count INTEGER,
  rank TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'concluded',
  source TEXT NOT NULL DEFAULT 'Official Games Archives & Wikipedia CC BY-SA',
  source_url TEXT NOT NULL DEFAULT 'https://en.wikipedia.org',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events_sync_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  discovered_count INTEGER NOT NULL DEFAULT 0,
  inserted_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  error_message TEXT,
  executed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fan_identities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  favourite_sport TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fan_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  identity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  points INTEGER NOT NULL,
  week_start TEXT NOT NULL,
  ref TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(identity_id, action, week_start, ref)
);

CREATE TABLE IF NOT EXISTS fan_predictions (
  identity_id TEXT NOT NULL,
  fixture_id TEXT NOT NULL,
  choice TEXT NOT NULL,
  week_start TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (identity_id, fixture_id)
);

CREATE TABLE IF NOT EXISTS fan_fantasy_entries (
  identity_id TEXT NOT NULL,
  week_start TEXT NOT NULL,
  athletes_json TEXT NOT NULL,
  sports_json TEXT NOT NULL,
  captain TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (identity_id, week_start)
);

CREATE TABLE IF NOT EXISTS fan_predict_times (
  identity_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  predicted_seconds REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'awaiting_verified_result',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (identity_id, event_id)
);

CREATE TABLE IF NOT EXISTS fan_leagues (
  code TEXT PRIMARY KEY,
  name TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fan_league_members (
  code TEXT NOT NULL,
  identity_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (code, identity_id)
);

CREATE TABLE IF NOT EXISTS fan_attendance (
  identity_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (identity_id, event_id)
);

CREATE TABLE IF NOT EXISTS fan_weekly_archive (
  week_start TEXT PRIMARY KEY,
  selections_json TEXT NOT NULL,
  totals_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS event_change_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT,
  alert_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  confidence TEXT NOT NULL DEFAULT 'medium',
  evidence_status TEXT,
  corroborating_source_url TEXT,
  confirmed_on_refetch_at TEXT,
  group_key TEXT,
  field_name TEXT,
  old_value TEXT,
  new_value TEXT,
  changes_json TEXT NOT NULL DEFAULT '[]',
  proposed_record TEXT,
  source_url TEXT,
  evidence TEXT,
  source_checked_at TEXT,
  run_id TEXT,
  run_number INTEGER NOT NULL DEFAULT 0,
  reviewed_by TEXT,
  reviewed_at TEXT,
  review_note TEXT,
  audit_log_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT
);

CREATE TABLE IF NOT EXISTS event_unconfirmed_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT,
  field_name TEXT,
  proposed_value TEXT,
  source_url TEXT,
  evidence TEXT,
  first_seen_run INTEGER NOT NULL DEFAULT 0,
  last_seen_run INTEGER NOT NULL DEFAULT 0,
  check_count INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS event_source_health (
  source_url TEXT PRIMARY KEY,
  last_success_at TEXT,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'ok',
  last_checked_at TEXT,
  last_error TEXT
);

CREATE TABLE IF NOT EXISTS events_watcher_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL,
  run_number INTEGER NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  sources_checked INTEGER NOT NULL DEFAULT 0,
  sources_unchecked INTEGER NOT NULL DEFAULT 0,
  degraded_sources TEXT NOT NULL DEFAULT '[]',
  alerts_created INTEGER NOT NULL DEFAULT 0,
  alerts_updated INTEGER NOT NULL DEFAULT 0,
  alerts_held_over_cap INTEGER NOT NULL DEFAULT 0,
  signals_created INTEGER NOT NULL DEFAULT 0,
  signals_promoted INTEGER NOT NULL DEFAULT 0,
  signals_expired INTEGER NOT NULL DEFAULT 0,
  alerts_expired INTEGER NOT NULL DEFAULT 0,
  queue_checked INTEGER NOT NULL DEFAULT 0,
  queue_verifiable INTEGER NOT NULL DEFAULT 0,
  discoveries INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  summary_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS event_follows (
  event_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (event_id, visitor_id)
);

CREATE TABLE IF NOT EXISTS event_going (
  event_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (event_id, visitor_id)
);

CREATE TABLE IF NOT EXISTS event_registration_overrides (
  event_id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('open', 'closed', 'not_announced')),
  reason TEXT NOT NULL,
  source TEXT,
  deadline TEXT,
  verified_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS qa_sets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  week_of TEXT NOT NULL,
  week_label TEXT NOT NULL,
  next_refresh TEXT NOT NULL,
  per_page INTEGER NOT NULL DEFAULT 10,
  questions TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS feed_quarantine (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  rule TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_results_sport ON results(sport);
CREATE INDEX IF NOT EXISTS idx_results_date ON results(date_ist);
CREATE INDEX IF NOT EXISTS idx_results_pub ON results(published_at);
CREATE INDEX IF NOT EXISTS idx_results_norm_headline ON results(normalized_headline);
CREATE INDEX IF NOT EXISTS idx_agent_news_pub_desc ON agent_news(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_news_sport_pub ON agent_news(sport, published_at);
CREATE INDEX IF NOT EXISTS idx_agent_news_url ON agent_news(url);
CREATE INDEX IF NOT EXISTS idx_agent_news_norm_title ON agent_news(normalized_title);
CREATE INDEX IF NOT EXISTS idx_audit_log_target ON audit_log(target_table, target_id);
CREATE INDEX IF NOT EXISTS idx_articles_slug ON articles(slug);
CREATE INDEX IF NOT EXISTS idx_articles_status_pub ON articles(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_web_vitals_name ON web_vitals(name, created_at);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON event_change_alerts(status);
CREATE INDEX IF NOT EXISTS idx_alerts_event ON event_change_alerts(event_id, status);
CREATE INDEX IF NOT EXISTS idx_signals_status ON event_unconfirmed_signals(status);
CREATE INDEX IF NOT EXISTS idx_follows_event ON event_follows(event_id);
CREATE INDEX IF NOT EXISTS idx_going_event ON event_going(event_id);
CREATE INDEX IF NOT EXISTS idx_feed_quarantine_status ON feed_quarantine(status);

-- Seed researched registration overrides without overwriting admin edits
INSERT OR IGNORE INTO event_registration_overrides (event_id, status, reason, source, deadline, verified_at) VALUES
  ('v-252', 'closed', 'Registration was requested by 30 Oct 2026 (Goalpara district letter); grassroots competitions under way 7-20 Nov 2026.', 'Dashboard enrichment research e-030 (Goalpara district letter), verified 7 Nov 2026', NULL, '2026-11-09'),
  ('v-253', 'closed', 'Registration closed 2 Nov 2026.', 'https://monduro.in/', NULL, '2026-11-09'),
  ('v-265', 'closed', 'Registration was open till 5 Nov 2026; now Registration Closed for all four distances.', 'https://mysamay.in/public/event/info/e3e02f08-0651-493f-b7eb-953a359bf17f', NULL, '2026-11-09'),
  ('v-266', 'closed', 'Registration closed 12 Oct 2026, 6 PM; draws announced 6 Nov 2026.', 'https://www.facebook.com/indiasquash/posts/pfbid021W8ti8NWDGT893ccUzTmVGijUk5KYKYfVY1a9Vc8UGrjKpmdXGmM6BePkQWms86zl', NULL, '2026-11-09'),
  ('v-270', 'closed', 'Registration Closed for all four distances (42.2K, 21.1K, 10K, 5K Fun Run) on the organiser''s own site, checked 9 Nov 2026.', 'https://kaveritrailmarathon.com/', NULL, '2026-11-09'),
  ('v-277', 'closed', 'State-team entry only: the AKFI circular directs affiliated units to select state players only; no public registration.', 'https://www.indiankabaddi.org/documents_2026/Circular_52nd_Junior_National_Kabaddi_Championship_2026-Girls.pdf', NULL, '2026-11-09'),
  ('v-281', 'closed', 'State-selection only: state associations already selected their teams via trials. No public registration.', 'https://www.dailyexcelsior.com/24-fencers-selected-for-senior-national-cship/', NULL, '2026-11-09'),
  ('v-302', 'closed', 'Nomination only: athletes are nominated by state/UT associations and national federations; no public entry.', 'Dashboard enrichment research (Khelo India Youth Games), verified 7 Nov 2026', NULL, '2026-11-09'),
  ('v-322', 'closed', 'Khelo India event — entries by nomination/selection only, no public registration; dates TBA (Dec 2026-Jan 2027 window).', 'Dashboard enrichment research (Khelo India Para Games), verified 7 Nov 2026', NULL, '2026-11-09'),
  ('v-288', 'open', 'Entries open via state associations for AICF-registered players; early entry deadline 15 Nov, hard cutoff 22 Nov 2026, 5 PM.', 'https://odishachess.com/2025/06/11/', '2026-11-22', '2026-11-09'),
  ('v-289', 'open', 'Entries open via state associations; hard cutoff 22 Nov 2026, 5 PM.', 'https://odishachess.com/2025/06/11/', '2026-11-22', '2026-11-09');
