-- Production already has this table. Mirror it on fresh D1 databases before adding local fixtures.
CREATE TABLE IF NOT EXISTS events_2026 (
  event_id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  official_event_name TEXT,
  sport TEXT NOT NULL,
  discipline TEXT,
  sport_category TEXT NOT NULL,
  event_type TEXT,
  competition_level TEXT NOT NULL,
  gender_category TEXT,
  age_category TEXT,
  para_sport INTEGER NOT NULL DEFAULT 0,
  international_or_domestic TEXT NOT NULL DEFAULT 'Domestic',
  start_date TEXT,
  end_date TEXT,
  date_precision TEXT NOT NULL DEFAULT 'EXACT',
  date_status TEXT NOT NULL DEFAULT 'CONFIRMED',
  country TEXT NOT NULL DEFAULT 'India',
  state_or_union_territory TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT,
  venue TEXT,
  venue_address TEXT,
  latitude REAL,
  longitude REAL,
  organizer TEXT,
  governing_federation TEXT,
  event_description TEXT,
  competition_format TEXT,
  registration_url TEXT,
  official_event_url TEXT,
  source_urls TEXT NOT NULL DEFAULT '[]',
  verification_status TEXT NOT NULL DEFAULT 'CONFIRMED',
  last_verified_at TEXT NOT NULL,
  event_status TEXT NOT NULL DEFAULT 'UPCOMING',
  price_or_registration_fee TEXT,
  registration_deadline TEXT,
  recurring_event INTEGER NOT NULL DEFAULT 1,
  expected_participants INTEGER,
  national_or_international_significance TEXT,
  data_completeness REAL NOT NULL DEFAULT 1.0,
  last_updated_at TEXT NOT NULL,
  follow_or_participate TEXT,
  coordinate_source TEXT,
  how_to_reach_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_events_city_date ON events_2026(city COLLATE NOCASE, start_date);

-- Source review on 16 December 2026. Use stable keys so repeated imports cannot
-- replace an editor's corrections or detach follows. New verified listings can
-- also be added through the existing event desk in /admin.
-- City map approximations are in india-map.ts. No venue coordinates were published.
WITH lnmu(sources) AS (
  SELECT json_array(
    'https://www.jagran.com/bihar/darbhanga-bihar-top-news-lnmu-releases-annual-sports-calendar-2026-27-full-schedule-40371909.html',
    'https://deshajtimes.com/news/bihar/darbhanga/lnmu-sports-calendar-2026-27-released-student-opportunities/310840/'
  )
),
calendar(id, title, sport, event_type, first_day, last_day, city, venue, description) AS (
  VALUES
    ('darbhanga-chess-2026', 'LNMU Inter-College Chess 2026', 'Chess', 'Inter-college competition',
     '2026-12-22', '2026-12-24', 'Darbhanga', 'C.M. College',
     'The university calendar lists three days of chess for men and women at C.M. College in Darbhanga. Check with the college sports office for round times and visitor access.'),
    ('begusarai-rugby-2027', 'LNMU Inter-College Rugby 2027', 'Rugby', 'Inter-college competition',
     '2027-01-05', '2027-01-06', 'Begusarai', 'Old Boys Hostel, Bagha Gumti',
     'G.D. College hosts the men’s and women’s rugby competition. The calendar lists the central ground at Bagha Gumti in Begusarai. Confirm the fixture with the college before travelling.'),
    ('darbhanga-yoga-2027', 'LNMU Inter-College Yoga 2027', 'Yoga', 'Inter-college competition',
     '2027-02-02', '2027-02-03', 'Darbhanga', 'Directorate of Sports and Physical Education, LNMU',
     'Lalit Narayan Mithila University lists men’s and women’s yoga competitions in Darbhanga. Participating students can confirm reporting times through their college sports office.'),
    ('begusarai-wrestling-2027', 'LNMU Inter-College Wrestling 2027', 'Wrestling', 'Inter-college competition',
     '2027-02-02', '2027-02-03', 'Begusarai', 'Old Boys Hostel, Bagha Gumti',
     'S.K. Mahila College hosts the university wrestling competition for men and women in Begusarai. Confirm weigh-in times and the competition ground with the host.'),
    ('madhubani-rowing-2027', 'LNMU Rowing Selection Trials 2027', 'Rowing', 'Selection trials',
     '2027-02-19', '2027-02-20', 'Madhubani', 'R.K. College',
     'The university lists R.K. College in Madhubani for men’s and women’s rowing trials. Check eligibility, the reporting point and water venue with the college.')
)
INSERT OR IGNORE INTO events_2026 (
  event_id, event_name, sport, sport_category, event_type, competition_level, gender_category,
  start_date, end_date, state_or_union_territory, city, venue, organizer, event_description,
  source_urls, verification_status, last_verified_at, last_updated_at, follow_or_participate, recurring_event
)
SELECT 'v-local-' || id, title, sport, 'School and university competitions', event_type, 'Regional', 'Mixed',
       first_day, last_day, 'Bihar', city, venue, 'Lalit Narayan Mithila University', description,
       sources, 'CROSS-VERIFIED', '2026-12-16T16:28:00Z', '2026-12-16T16:28:00Z', 'follow', 0
FROM calendar CROSS JOIN lnmu;

-- Dates from the state association, the competition scoring platform,
-- the race ticketing page and FIH respectively. A league date span does
-- not mean a match or a broadcast is scheduled on each day.
INSERT OR IGNORE INTO events_2026 (
  event_id, event_name, sport, sport_category, event_type, competition_level, gender_category,
  age_category, international_or_domestic, start_date, end_date, event_status, state_or_union_territory, city, venue, organizer, event_description,
  source_urls, official_event_url, registration_url, price_or_registration_fee,
  verification_status, last_verified_at, last_updated_at, follow_or_participate, recurring_event
) VALUES
  ('v-local-darbhanga-kabaddi-2026', 'Bihar State U18 Girls’ Kabaddi Championship 2026',
   'Kabaddi', 'Traditional Indian sports', 'State championship', 'State', 'Girls',
   'U18', 'Domestic', '2026-11-27', '2026-11-29', 'COMPLETED', 'Bihar', 'Darbhanga', NULL, 'Bihar State Kabaddi Association',
   'The state association calendar listed Darbhanga as host of the second Bihar U18 girls’ kabaddi championship.',
   json_array('https://www.biharkabaddi.com/events.php'), 'https://www.biharkabaddi.com/events.php', NULL, NULL,
   'CONFIRMED', '2026-12-16T16:28:00Z', '2026-12-16T16:28:00Z', 'follow', 0),
  ('v-local-darbhanga-corporate-cricket-2026', 'Darbhanga Corporate Cricket League 2026',
   'Cricket', 'Cricket', 'Local league', 'Regional', NULL,
   NULL, 'Domestic', '2026-11-30', '2026-12-25', 'ONGOING', 'Bihar', 'Darbhanga', NULL, NULL,
   'CricHeroes lists this local league in Darbhanga. Dates cover the tournament window. Check the scoring platform for individual matches and grounds before making plans.',
   json_array('https://cricheroes.com/tournaments/767/Darbhanga'), NULL, NULL, NULL,
   'CONFIRMED', '2026-12-16T16:28:00Z', '2026-12-16T16:28:00Z', 'follow', 0),
  ('v-local-patna-mera-run-2027', 'Mera Run Patna 2027',
   'Running', 'Marathons and road races', 'Road race', 'Regional', NULL,
   NULL, 'Domestic', '2027-01-31', '2027-01-31', 'UPCOMING', 'Bihar', 'Patna', 'Shaheed Veer Kunwar Singh Azadi Park', 'News18 Bihar Jharkhand',
   'The published start time is 7 am IST. Choose from 2 km, 3 km, 5 km and 10 km runs. The listed price is a starting rate. Check the ticket page for category fees and eligibility.',
   json_array('https://www.district.in/events/mera-run-patna-jan31-2027-buy-tickets'), NULL,
   'https://www.district.in/events/mera-run-patna-jan31-2027-buy-tickets', '₹199 onwards',
   'CONFIRMED', '2026-12-16T16:28:00Z', '2026-12-16T16:28:00Z', 'both', 0),
  ('v-local-rajgir-hockey-2027', 'FIH Men’s Hockey Pro League Rajgir 2027',
   'Hockey', 'Olympic sports', 'International league', 'International', 'Men',
   NULL, 'International', '2027-02-13', '2027-02-18', 'UPCOMING', 'Bihar', 'Rajgir', 'Rajgir Hockey Stadium', 'International Hockey Federation',
   'India face Germany on 13 and 16 February and Argentina on 15 and 18 February. Argentina and Germany meet on 14 and 17 February. Check the FIH schedule for start times.',
   json_array('https://www.fih.hockey/events/fih-pro-league/schedule-fixtures-results',
              'https://www.fih.hockey/events/fih-pro-league/where-to-watch'),
   'https://www.fih.hockey/events/fih-pro-league/schedule-fixtures-results', NULL, NULL,
   'CONFIRMED', '2026-12-16T16:28:00Z', '2026-12-16T16:28:00Z', 'follow', 0);
