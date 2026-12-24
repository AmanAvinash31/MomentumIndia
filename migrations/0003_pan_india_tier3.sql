-- Pan-India Tier-2 & Tier-3 schema expansion + community event submissions queue

ALTER TABLE events_2026 ADD COLUMN city_tier TEXT;
ALTER TABLE events_2026 ADD COLUMN prize_pool TEXT;
ALTER TABLE events_2026 ADD COLUMN watch_url TEXT;
ALTER TABLE events_2026 ADD COLUMN eligibility TEXT;

CREATE INDEX IF NOT EXISTS idx_events_state_tier ON events_2026(country, state_or_union_territory, city_tier);
CREATE INDEX IF NOT EXISTS idx_events_district ON events_2026(district);

CREATE TABLE IF NOT EXISTS event_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_name TEXT NOT NULL,
  sport TEXT NOT NULL,
  discipline TEXT,
  sport_category TEXT NOT NULL DEFAULT 'Regional & Local Sports',
  competition_level TEXT NOT NULL DEFAULT 'District',
  gender_category TEXT,
  age_category TEXT,
  start_date TEXT,
  end_date TEXT,
  country TEXT NOT NULL DEFAULT 'India',
  state_or_union_territory TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT,
  city_tier TEXT NOT NULL DEFAULT 'tier_3',
  venue TEXT,
  venue_address TEXT,
  organizer TEXT NOT NULL,
  organizer_contact TEXT,
  watch_url TEXT,
  registration_url TEXT,
  official_event_url TEXT,
  prize_pool TEXT,
  price_or_registration_fee TEXT,
  registration_deadline TEXT,
  eligibility TEXT,
  event_description TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewer_notes TEXT,
  approved_event_id TEXT,
  submitted_at TEXT NOT NULL,
  reviewed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_event_submissions_status ON event_submissions(status, submitted_at DESC);
