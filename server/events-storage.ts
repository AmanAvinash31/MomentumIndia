import { sqlite } from "./storage";
import { eventCanonicalSlug, eventHowToReach, type HowToReach } from "../shared/events-directory";
import {
  REGISTRATION_OVERRIDE_SEED,
  isGoingAllowedForEvent,
  todayIst,
  type RegistrationOverride,
} from "./registration-overrides";

export interface Event2026Record {
  event_id: string;
  event_name: string;
  official_event_name: string | null;
  sport: string;
  discipline: string | null;
  sport_category: string;
  event_type: string | null;
  competition_level: "International" | "National" | "State" | "Zonal" | "Mass-Participation";
  gender_category: "Open" | "Men" | "Women" | "Mixed" | null;
  age_category: "Senior" | "Junior" | "Youth" | "Sub-Junior" | "Masters" | "Open" | null;
  para_sport: number;
  international_or_domestic: "International" | "Domestic";
  // v1.4.161: nullable — a TBA record with no published dates at all
  // (v-322) stores NULL, never a placeholder window dressed as dates.
  start_date: string | null;
  end_date: string | null;
  date_precision: "EXACT" | "APPROXIMATE" | "MONTH" | "TBA";
  date_status: "CONFIRMED" | "TENTATIVE" | "TBA";
  country: string;
  state_or_union_territory: string;
  city: string;
  district: string | null;
  venue: string | null;
  venue_address: string | null;
  /* v1.4.189 (#16): NULL = no coordinates published (see the
     events_2026 CREATE TABLE note). A (0, 0) pair read from an
     old row is normalised to NULL before it leaves storage. */
  latitude: number | null;
  longitude: number | null;
  /**
   * Where the coordinates came from (v1.4.141): "venue" = the event's
   * own published venue coordinates (verified); "city" = the city
   * centre from CITY_COORDS (city-level approximate); null = no
   * coordinates. The map's tier-1 "venue" pin requires "venue" — a
   * "city" row plots at the city tier, never as a verified venue pin.
   * Optional so seed rows (which predate it) still type-check.
   */
  coordinate_source?: "venue" | "city" | null;
  organizer: string | null;
  governing_federation: string | null;
  event_description: string | null;
  competition_format: string | null;
  registration_url: string | null;
  official_event_url: string | null;
  source_urls: string; // JSON array string
  verification_status: "CONFIRMED" | "CROSS-VERIFIED" | "PARTIALLY VERIFIED" | "UNCONFIRMED";
  last_verified_at: string;
  event_status: "UPCOMING" | "ONGOING" | "COMPLETED" | "POSTPONED" | "CANCELLED";
  price_or_registration_fee: string | null;
  registration_deadline: string | null;
  /** follow / participate / both — from the verified dataset; null for seed rows that predate it. */
  follow_or_participate?: "follow" | "participate" | "both" | null;
  recurring_event: number;
  expected_participants: number | null;
  national_or_international_significance: string | null;
  data_completeness: number;
  last_updated_at: string;
  how_to_reach_json?: string | null;
  how_to_reach?: HowToReach | null;
}

export interface AlertChange {
  field_name: string;
  alert_type: string;
  old_value: string | null;
  new_value: string | null;
}

export interface EventChangeAlert {
  id: number;
  event_id: string | null;
  alert_type: string;
  status: "pending" | "approved" | "dismissed" | "expired";
  confidence: "high" | "medium" | "low";
  evidence_status: "CROSS-VERIFIED" | "CONFIRMED" | null;
  corroborating_source_url: string | null;
  confirmed_on_refetch_at: string | null;
  group_key: string | null;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  /** Full grouped change list (JSON array of AlertChange). */
  changes_json: string;
  proposed_record: string | null;
  source_url: string | null;
  evidence: string | null;
  source_checked_at: string | null;
  run_id: string | null;
  run_number: number;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  audit_log_id: number | null;
  created_at: string;
  expires_at: string | null;
  /** Joined at read time for display; not a column. */
  event_name?: string | null;
}

export interface UnconfirmedSignal {
  id: number;
  event_id: string | null;
  field_name: string | null;
  proposed_value: string | null;
  source_url: string | null;
  evidence: string | null;
  first_seen_run: number;
  last_seen_run: number;
  check_count: number;
  status: "open" | "promoted" | "expired";
  created_at: string;
  event_name?: string | null;
}

export interface SourceHealth {
  source_url: string;
  last_success_at: string | null;
  consecutive_failures: number;
  state: "ok" | "degraded";
  last_checked_at: string | null;
  last_error: string | null;
}

export interface WatcherRunRecord {
  id: number;
  run_id: string;
  run_number: number;
  started_at: string;
  finished_at: string | null;
  sources_checked: number;
  sources_unchecked: number;
  degraded_sources: string;
  alerts_created: number;
  alerts_updated: number;
  alerts_held_over_cap: number;
  signals_created: number;
  signals_promoted: number;
  signals_expired: number;
  alerts_expired: number;
  queue_checked: number;
  queue_verifiable: number;
  discoveries: number;
  error: string | null;
  summary_json: string;
}

export interface EventsKPIs {
  totalUnique: number;
  confirmed: number;
  crossVerified: number;
  partiallyVerified: number;
  unconfirmed: number;
  upcoming: number;
  ongoing: number;
  completed: number;
  postponed: number;
  cancelled: number;
  international: number;
  national: number;
  stateLevel: number;
  massParticipation: number;
  marathonEndurance: number;
  ultraTrail: number;
  ironmanTriathlon: number;
  hyroxFitness: number;
  chessMindSports: number;
  olympicSports: number;
  commonwealthSports: number;
  asianGamesSports: number;
  paraSports: number;
  indigenousSports: number;
  awaitingVerification: number;
  statesRepresented: number;
  citiesRepresented: number;
  lastUpdatedAt: string;
}

// Initialize tables in SQLite
sqlite.exec(`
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
  -- v1.4.161: nullable — a TBA record with no published dates at all
  -- (v-322) stores NULL, never a placeholder window dressed as dates.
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
  /* v1.4.189 (dataset validation #16): nullable — 300 of 634
     events have no published coordinates, and the old NOT NULL
     columns forced them to (0, 0), a point in the Gulf of Guinea
     that no Indian event sits at. NULL means "no coordinates
     published"; no coordinates are ever invented. The boot
     migration in ensureEventsSchema() below converts stored
     (0, 0) rows to NULL on existing databases. */
  latitude REAL,
  longitude REAL,
  coordinate_source TEXT,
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
  follow_or_participate TEXT,
  recurring_event INTEGER NOT NULL DEFAULT 1,
  expected_participants INTEGER,
  national_or_international_significance TEXT,
  data_completeness REAL NOT NULL DEFAULT 1.0,
  last_updated_at TEXT NOT NULL,
  how_to_reach_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_events_dates ON events_2026 (start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_events_verif_start ON events_2026 (verification_status, start_date, event_id);
CREATE INDEX IF NOT EXISTS idx_events_state ON events_2026 (state_or_union_territory);
CREATE INDEX IF NOT EXISTS idx_events_sport ON events_2026 (sport);
CREATE INDEX IF NOT EXISTS idx_events_category ON events_2026 (sport_category);
CREATE INDEX IF NOT EXISTS idx_events_status ON events_2026 (event_status);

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

CREATE TABLE IF NOT EXISTS geocoding_cache (
  query TEXT PRIMARY KEY,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  display_name TEXT,
  cached_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Events Watcher (v1.3.44): approval alerts, unconfirmed signals, source
-- health and per-run summaries. Alerts NEVER write event records on their
-- own; only an admin approval (see server/event-alerts.ts) applies a change.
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
CREATE INDEX IF NOT EXISTS idx_alerts_status ON event_change_alerts (status);
CREATE INDEX IF NOT EXISTS idx_alerts_event ON event_change_alerts (event_id, status);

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
CREATE INDEX IF NOT EXISTS idx_signals_status ON event_unconfirmed_signals (status);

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

-- People counts (v1.3.45): one row per visitor per event. No login, no
-- personal data — visitor_id is a random UUID the browser generates and
-- keeps in localStorage. The PRIMARY KEY is the dedupe: one browser counts
-- once per event. Counts start at 0; nothing is ever seeded.
CREATE TABLE IF NOT EXISTS event_follows (
  event_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (event_id, visitor_id)
);
CREATE INDEX IF NOT EXISTS idx_follows_event ON event_follows (event_id);

CREATE TABLE IF NOT EXISTS event_going (
  event_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (event_id, visitor_id)
);
CREATE INDEX IF NOT EXISTS idx_going_event ON event_going (event_id);

-- Researched registration overrides (v1.3.45): the field rule alone cannot
-- express a closed-without-a-deadline event or a state-team / nomination-only
-- event, so these rows correct it. Seeded once on boot (INSERT OR IGNORE);
-- see server/registration-overrides.ts for the verified sources.
CREATE TABLE IF NOT EXISTS event_registration_overrides (
  event_id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('open', 'closed', 'not_announced')),
  reason TEXT NOT NULL,
  source TEXT,
  deadline TEXT,
  verified_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

/**
 * Bring a database created by an older build up to the v1.3.45 schema, then
 * seed the researched registration overrides. Idempotent — safe to call on
 * every boot and from the one-time import script (which runs before the
 * server has ever booted with this code). CREATE TABLE IF NOT EXISTS above
 * cannot add a column to an existing events_2026 table, hence the ALTER.
 */
export function ensureEventsSchema(): void {
  const cols = sqlite.prepare("PRAGMA table_info(events_2026)").all() as { name: string }[];
  if (!cols.some((c) => c.name === "follow_or_participate")) {
    sqlite.exec("ALTER TABLE events_2026 ADD COLUMN follow_or_participate TEXT");
  }
  // v1.4.141: coordinate provenance (venue vs city-enriched vs none).
  if (!cols.some((c) => c.name === "coordinate_source")) {
    sqlite.exec("ALTER TABLE events_2026 ADD COLUMN coordinate_source TEXT");
  }
  if (!cols.some((c) => c.name === "how_to_reach_json")) {
    sqlite.exec("ALTER TABLE events_2026 ADD COLUMN how_to_reach_json TEXT");
  }
  // v1.4.189 (#16): latitude/longitude nullable, (0, 0) → NULL.
  migrateCoordinatesNullable();
  sqlite.exec("CREATE INDEX IF NOT EXISTS idx_events_name_date ON events_2026 (LOWER(event_name), start_date)");
  seedRegistrationOverrides();
}

/**
 * v1.4.189 (dataset validation #16). SQLite cannot change a
 * column's NOT NULL-ness in place, so the table is rebuilt: the
 * stored DDL is re-created with only the two nullability changes,
 * rows are copied with (0, 0) converted to NULL, the old table is
 * dropped and its five indexes are re-created — one transaction.
 * No coordinates are invented: a row that had none still has
 * none, now honestly NULL instead of (0, 0). Idempotent: a table
 * whose latitude is already nullable is left alone (fresh DBs
 * are created nullable by the CREATE TABLE above). No foreign
 * keys reference this table (verified by grep: no REFERENCES to
 * events_2026 anywhere in the tree), so no pragma juggling.
 */
function migrateCoordinatesNullable(): void {
  const info = sqlite.prepare("PRAGMA table_info(events_2026)").all() as { name: string; notnull: number }[];
  const lat = info.find((c) => c.name === "latitude");
  if (!lat || lat.notnull !== 1) return;
  const orig = sqlite.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'events_2026'").get() as { sql: string } | undefined;
  if (!orig?.sql || !orig.sql.includes("latitude REAL NOT NULL") || !orig.sql.includes("longitude REAL NOT NULL")) return;
  const newSql = orig.sql
    .replace("latitude REAL NOT NULL", "latitude REAL")
    .replace("longitude REAL NOT NULL", "longitude REAL");
  const names = info.map((c) => c.name);
  const selectList = names
    .map((n) =>
      n === "latitude"
        ? "CASE WHEN latitude = 0 AND longitude = 0 THEN NULL ELSE latitude END AS latitude"
        : n === "longitude"
          ? "CASE WHEN latitude = 0 AND longitude = 0 THEN NULL ELSE longitude END AS longitude"
          : `"${n}"`,
    )
    .join(", ");
  sqlite.transaction(() => {
    sqlite.exec("ALTER TABLE events_2026 RENAME TO events_2026_legacy");
    sqlite.exec(newSql);
    sqlite.exec(`INSERT INTO events_2026 (${names.map((n) => `"${n}"`).join(", ")}) SELECT ${selectList} FROM events_2026_legacy`);
    sqlite.exec("DROP TABLE events_2026_legacy");
    sqlite.exec(`CREATE INDEX IF NOT EXISTS idx_events_dates ON events_2026 (start_date, end_date);
      CREATE INDEX IF NOT EXISTS idx_events_verif_start ON events_2026 (verification_status, start_date, event_id);
      CREATE INDEX IF NOT EXISTS idx_events_state ON events_2026 (state_or_union_territory);
      CREATE INDEX IF NOT EXISTS idx_events_sport ON events_2026 (sport);
      CREATE INDEX IF NOT EXISTS idx_events_category ON events_2026 (sport_category);
      CREATE INDEX IF NOT EXISTS idx_events_status ON events_2026 (event_status);`);
  })();
}

/**
 * v1.4.189 (#16): a (0, 0) pair read from a row is "no
 * coordinates published", never a real location — normalise it
 * to NULL before the row leaves storage, so no API (directory,
 * map markers, exports) can ever serve 0, 0 again. Belt and
 * braces beside the migration: any row written before the
 * migration ran, or imported with 0, 0 afterwards, is caught
 * here too.
 */
export function normaliseEventRow<T extends Event2026Record>(ev: T): T {
  if (!ev) return ev;
  let next: T = ev;
  if (ev.latitude === 0 && ev.longitude === 0) {
    next = { ...next, latitude: null, longitude: null };
  }
  if (!next.how_to_reach && typeof next.how_to_reach_json === "string" && next.how_to_reach_json.trim()) {
    try {
      const parsed = JSON.parse(next.how_to_reach_json) as HowToReach;
      if (parsed && typeof parsed === "object") {
        next = { ...next, how_to_reach: parsed };
      }
    } catch {}
  }
  if (!next.how_to_reach) {
    const fallback = eventHowToReach(next as never);
    if (fallback) next = { ...next, how_to_reach: fallback };
  }
  return next;
}

/** INSERT OR IGNORE: the seed never overwrites a row an admin has changed. */
function seedRegistrationOverrides(): void {
  const stmt = sqlite.prepare(`
    INSERT OR IGNORE INTO event_registration_overrides
      (event_id, status, reason, source, deadline, verified_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const o of REGISTRATION_OVERRIDE_SEED) {
    stmt.run(o.event_id, o.status, o.reason, o.source ?? null, o.deadline ?? null, o.verified_at);
  }
}

// Run on import (server boot): the CREATE TABLEs above only create missing tables.
ensureEventsSchema();

export const eventsStorage = {
  upsert(ev: Event2026Record): void {
    const stmt = sqlite.prepare(`
      INSERT INTO events_2026 (
        event_id, event_name, official_event_name, sport, discipline, sport_category,
        event_type, competition_level, gender_category, age_category, para_sport,
        international_or_domestic, start_date, end_date, date_precision, date_status,
        country, state_or_union_territory, city, district, venue, venue_address,
        latitude, longitude, coordinate_source, organizer, governing_federation, event_description,
        competition_format, registration_url, official_event_url, source_urls,
        verification_status, last_verified_at, event_status, price_or_registration_fee,
        registration_deadline, follow_or_participate, recurring_event, expected_participants,
        national_or_international_significance, data_completeness, last_updated_at, how_to_reach_json
      ) VALUES (
        @event_id, @event_name, @official_event_name, @sport, @discipline, @sport_category,
        @event_type, @competition_level, @gender_category, @age_category, @para_sport,
        @international_or_domestic, @start_date, @end_date, @date_precision, @date_status,
        @country, @state_or_union_territory, @city, @district, @venue, @venue_address,
        @latitude, @longitude, @coordinate_source, @organizer, @governing_federation, @event_description,
        @competition_format, @registration_url, @official_event_url, @source_urls,
        @verification_status, @last_verified_at, @event_status, @price_or_registration_fee,
        @registration_deadline, @follow_or_participate, @recurring_event, @expected_participants,
        @national_or_international_significance, @data_completeness, @last_updated_at, @how_to_reach_json
      )
      ON CONFLICT(event_id) DO UPDATE SET
        event_name = excluded.event_name,
        official_event_name = COALESCE(excluded.official_event_name, events_2026.official_event_name),
        sport = excluded.sport,
        discipline = COALESCE(excluded.discipline, events_2026.discipline),
        sport_category = excluded.sport_category,
        event_type = COALESCE(excluded.event_type, events_2026.event_type),
        competition_level = excluded.competition_level,
        gender_category = COALESCE(excluded.gender_category, events_2026.gender_category),
        age_category = COALESCE(excluded.age_category, events_2026.age_category),
        para_sport = excluded.para_sport,
        international_or_domestic = excluded.international_or_domestic,
        start_date = excluded.start_date,
        end_date = excluded.end_date,
        date_precision = excluded.date_precision,
        date_status = excluded.date_status,
        state_or_union_territory = excluded.state_or_union_territory,
        city = excluded.city,
        district = COALESCE(excluded.district, events_2026.district),
        venue = COALESCE(excluded.venue, events_2026.venue),
        venue_address = COALESCE(excluded.venue_address, events_2026.venue_address),
        latitude = excluded.latitude,
        longitude = excluded.longitude,
        coordinate_source = excluded.coordinate_source,
        organizer = COALESCE(excluded.organizer, events_2026.organizer),
        governing_federation = COALESCE(excluded.governing_federation, events_2026.governing_federation),
        event_description = COALESCE(excluded.event_description, events_2026.event_description),
        competition_format = COALESCE(excluded.competition_format, events_2026.competition_format),
        registration_url = COALESCE(excluded.registration_url, events_2026.registration_url),
        official_event_url = COALESCE(excluded.official_event_url, events_2026.official_event_url),
        source_urls = excluded.source_urls,
        verification_status = CASE
          WHEN events_2026.verification_status = 'CONFIRMED' THEN 'CONFIRMED'
          ELSE excluded.verification_status
        END,
        last_verified_at = excluded.last_verified_at,
        event_status = excluded.event_status,
        price_or_registration_fee = COALESCE(excluded.price_or_registration_fee, events_2026.price_or_registration_fee),
        registration_deadline = COALESCE(excluded.registration_deadline, events_2026.registration_deadline),
        follow_or_participate = COALESCE(excluded.follow_or_participate, events_2026.follow_or_participate),
        recurring_event = excluded.recurring_event,
        expected_participants = COALESCE(excluded.expected_participants, events_2026.expected_participants),
        national_or_international_significance = COALESCE(excluded.national_or_international_significance, events_2026.national_or_international_significance),
        data_completeness = excluded.data_completeness,
        last_updated_at = excluded.last_updated_at,
        how_to_reach_json = COALESCE(excluded.how_to_reach_json, events_2026.how_to_reach_json)
    `);
    // Seed rows predate follow_or_participate and coordinate_source:
    // bind both explicitly as NULL rather than leaving the named
    // parameters unbound. v1.4.189 (#16): a (0, 0) pair written
    // here is "no coordinates", stored as NULL, never as 0, 0.
    const noCoords = ev.latitude === 0 && ev.longitude === 0;
    stmt.run({
      ...ev,
      latitude: noCoords ? null : (ev.latitude ?? null),
      longitude: noCoords ? null : (ev.longitude ?? null),
      follow_or_participate: ev.follow_or_participate ?? null,
      coordinate_source: ev.coordinate_source ?? null,
      how_to_reach_json: ev.how_to_reach_json ?? (ev.how_to_reach ? JSON.stringify(ev.how_to_reach) : null),
    });
  },

  bulkUpsert(records: Event2026Record[]): number {
    let count = 0;
    const tx = sqlite.transaction(() => {
      for (const r of records) {
        this.upsert(r);
        count++;
      }
    });
    tx();
    return count;
  },

  getById(eventIdOrSlug: string): Event2026Record | undefined {
    const key = String(eventIdOrSlug || "").trim();
    if (!key) return undefined;
    if (/^v-\d+$/i.test(key)) {
      const row = sqlite.prepare("SELECT * FROM events_2026 WHERE event_id = ?").get(key) as Event2026Record | undefined;
      return row ? normaliseEventRow(row) : undefined;
    }
    // Prefer the canonical verified v-* record when a slug matches one
    // (e.g. /events/khelo-india-para-games-2026 resolves to v-322 rather
    // than the stale seed row with placeholder dates).
    const vRows = sqlite
      .prepare("SELECT * FROM events_2026 WHERE event_id LIKE 'v-%'")
      .all() as Event2026Record[];
    const slugMatch = vRows.find((r) => eventCanonicalSlug(r.event_name) === key);
    if (slugMatch) return normaliseEventRow(slugMatch);
    const row = sqlite.prepare("SELECT * FROM events_2026 WHERE event_id = ?").get(key) as Event2026Record | undefined;
    return row ? normaliseEventRow(row) : undefined;
  },

  list(params: {
    category?: string;
    sport?: string;
    state?: string;
    city?: string;
    level?: string;
    verification?: string;
    status?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    month?: number; // 1-12
    /** Year for the month filter (v1.4.20): a 2027 month returns 2027
     * rows. Defaults to 2026 when a month is given without a year,
     * preserving the pre-2027 callers. */
    year?: number;
    limit?: number;
    offset?: number;
  } = {}): { items: Event2026Record[]; total: number } {
    const conditions: string[] = [];
    const args: any[] = [];

    if (params.category && params.category !== "All") {
      conditions.push("(sport_category = ? OR sport_category LIKE ?)");
      args.push(params.category, `%${params.category}%`);
    }

    if (params.sport && params.sport !== "All") {
      conditions.push("sport = ?");
      args.push(params.sport);
    }

    if (params.state && params.state !== "All") {
      conditions.push("state_or_union_territory = ?");
      args.push(params.state);
    }

    if (params.city && params.city !== "All") {
      conditions.push("city = ?");
      args.push(params.city);
    }

    if (params.level && params.level !== "All") {
      conditions.push("competition_level = ?");
      args.push(params.level);
    }

    if (params.verification && params.verification !== "All") {
      conditions.push("verification_status = ?");
      args.push(params.verification);
    }

    if (params.status && params.status !== "All") {
      conditions.push("event_status = ?");
      args.push(params.status);
    }

    if (params.startDate) {
      conditions.push("end_date >= ?");
      args.push(params.startDate);
    }

    if (params.endDate) {
      conditions.push("start_date <= ?");
      args.push(params.endDate);
    }

    if (params.month) {
      const monthStr = String(params.month).padStart(2, "0");
      const yearStr = String(params.year ?? 2026);
      conditions.push("(start_date LIKE ? OR end_date LIKE ?)");
      args.push(`${yearStr}-${monthStr}%`, `${yearStr}-${monthStr}%`);
    }

    if (params.search && params.search.trim()) {
      const term = `%${params.search.trim()}%`;
      conditions.push(`(
        event_name LIKE ? OR
        sport LIKE ? OR
        city LIKE ? OR
        state_or_union_territory LIKE ? OR
        venue LIKE ? OR
        organizer LIKE ? OR
        sport_category LIKE ?
      )`);
      args.push(term, term, term, term, term, term, term);
    }

    const whereClause = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";

    const countRow = sqlite.prepare(`SELECT COUNT(*) as n FROM events_2026 ${whereClause}`).get(...args) as { n: number };
    const total = countRow?.n || 0;

    const limit = Math.min(params.limit || 500, 1000);
    const offset = Math.max(params.offset || 0, 0);

    const items = sqlite.prepare(`
      SELECT * FROM events_2026
      ${whereClause}
      ORDER BY start_date ASC, event_name ASC
      LIMIT ? OFFSET ?
    `).all(...args, limit, offset) as Event2026Record[];

    return { items: items.map(normaliseEventRow), total };
  },

  /**
   * The verified 2026–27 directory set (v1.3.46, extended v1.4.20):
   * the imported records — 333 for 2026 (v-001…v-333) plus 56 for
   * 2027 (v-334…v-389), 389 in total. The `v-` prefix is the
   * one-time import's ID scheme — it is the filter that isolates the
   * verified set, because the table also holds the 68 older slug-ID
   * seed rows (the site's original /events/<event_id> detail pages,
   * e.g. tata-mumbai-marathon-2026), and those are ALSO marked
   * CONFIRMED, so filtering on verification_status alone returns 457
   * rows, not 389. Used by GET /api/events/directory.
   */
  listVerified(): Event2026Record[] {
    const rows = sqlite.prepare(`
      SELECT * FROM events_2026
      WHERE event_id LIKE 'v-%'
        AND verification_status IN ('CROSS-VERIFIED', 'CONFIRMED')
      ORDER BY start_date ASC, event_name ASC
    `).all() as Event2026Record[];
    return rows.map(normaliseEventRow);
  },

  getMapMarkers(params: {
    category?: string;
    sport?: string;
    state?: string;
    level?: string;
    status?: string;
    verification?: string;
    month?: number;
    year?: number;
    search?: string;
  } = {}) {
    const { items } = this.list({
      ...params,
      limit: 1000,
    });

    return items.map((ev) => ({
      id: ev.event_id,
      name: ev.event_name,
      sport: ev.sport,
      category: ev.sport_category,
      level: ev.competition_level,
      city: ev.city,
      state: ev.state_or_union_territory,
      venue: ev.venue || `${ev.city}, ${ev.state_or_union_territory}`,
      lat: ev.latitude,
      lng: ev.longitude,
      startDate: ev.start_date,
      endDate: ev.end_date,
      status: ev.event_status,
      verification: ev.verification_status,
      sourceUrl: ev.official_event_url || (JSON.parse(ev.source_urls || "[]")[0] || null),
      organizer: ev.organizer,
      para: ev.para_sport === 1,
    }));
  },

  remove(eventId: string): void {
    sqlite.prepare("DELETE FROM events_2026 WHERE event_id = ?").run(eventId);
  },

  getKpis(): EventsKPIs {
    const row = sqlite.prepare(`
      SELECT
        COUNT(*) as totalUnique,
        SUM(CASE WHEN verification_status = 'CONFIRMED' THEN 1 ELSE 0 END) as confirmed,
        SUM(CASE WHEN verification_status = 'CROSS-VERIFIED' THEN 1 ELSE 0 END) as crossVerified,
        SUM(CASE WHEN verification_status = 'PARTIALLY VERIFIED' THEN 1 ELSE 0 END) as partiallyVerified,
        SUM(CASE WHEN verification_status = 'UNCONFIRMED' THEN 1 ELSE 0 END) as unconfirmed,
        SUM(CASE WHEN event_status = 'UPCOMING' THEN 1 ELSE 0 END) as upcoming,
        SUM(CASE WHEN event_status = 'ONGOING' THEN 1 ELSE 0 END) as ongoing,
        SUM(CASE WHEN event_status = 'COMPLETED' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN event_status = 'POSTPONED' THEN 1 ELSE 0 END) as postponed,
        SUM(CASE WHEN event_status = 'CANCELLED' THEN 1 ELSE 0 END) as cancelled,
        SUM(CASE WHEN competition_level = 'International' THEN 1 ELSE 0 END) as international,
        SUM(CASE WHEN competition_level = 'National' THEN 1 ELSE 0 END) as national,
        SUM(CASE WHEN competition_level = 'State' THEN 1 ELSE 0 END) as stateLevel,
        SUM(CASE WHEN competition_level = 'Mass-Participation' THEN 1 ELSE 0 END) as massParticipation,
        SUM(CASE WHEN sport_category LIKE '%Marathon%' OR sport_category LIKE '%Endurance%' OR sport LIKE '%Marathon%' OR sport LIKE '%Running%' THEN 1 ELSE 0 END) as marathonEndurance,
        SUM(CASE WHEN event_name LIKE '%Ultra%' OR event_description LIKE '%trail%' OR sport LIKE '%Ultra%' THEN 1 ELSE 0 END) as ultraTrail,
        SUM(CASE WHEN sport_category LIKE '%IRONMAN%' OR sport LIKE '%Triathlon%' OR event_name LIKE '%IRONMAN%' THEN 1 ELSE 0 END) as ironmanTriathlon,
        SUM(CASE WHEN sport_category LIKE '%HYROX%' OR event_name LIKE '%HYROX%' OR sport LIKE '%Fitness%' THEN 1 ELSE 0 END) as hyroxFitness,
        SUM(CASE WHEN sport_category LIKE '%Chess%' OR sport = 'Chess' THEN 1 ELSE 0 END) as chessMindSports,
        SUM(CASE WHEN sport_category = 'Olympic Sports' OR sport_category LIKE '%Olympic%' THEN 1 ELSE 0 END) as olympicSports,
        SUM(CASE WHEN sport_category = 'Commonwealth Games' OR sport_category LIKE '%Commonwealth%' THEN 1 ELSE 0 END) as commonwealthSports,
        SUM(CASE WHEN sport_category = 'Asian Games' OR sport_category LIKE '%Asian Games%' THEN 1 ELSE 0 END) as asianGamesSports,
        SUM(CASE WHEN para_sport = 1 THEN 1 ELSE 0 END) as paraSports,
        SUM(CASE WHEN sport_category LIKE '%Indigenous%' OR sport IN ('Kabaddi', 'Kho Kho', 'Mallakhamb', 'Kalaripayattu') THEN 1 ELSE 0 END) as indigenousSports,
        SUM(CASE WHEN verification_status IN ('PARTIALLY VERIFIED', 'UNCONFIRMED') THEN 1 ELSE 0 END) as awaitingVerification,
        COUNT(DISTINCT CASE WHEN country = 'India' THEN state_or_union_territory END) as statesRepresented,
        COUNT(DISTINCT CASE WHEN country = 'India' THEN city END) as citiesRepresented,
        MAX(last_updated_at) as lastUpdatedAt
      FROM events_2026
    `).get() as any;

    return {
      totalUnique: Number(row?.totalUnique || 0),
      confirmed: Number(row?.confirmed || 0),
      crossVerified: Number(row?.crossVerified || 0),
      partiallyVerified: Number(row?.partiallyVerified || 0),
      unconfirmed: Number(row?.unconfirmed || 0),
      upcoming: Number(row?.upcoming || 0),
      ongoing: Number(row?.ongoing || 0),
      completed: Number(row?.completed || 0),
      postponed: Number(row?.postponed || 0),
      cancelled: Number(row?.cancelled || 0),
      international: Number(row?.international || 0),
      national: Number(row?.national || 0),
      stateLevel: Number(row?.stateLevel || 0),
      massParticipation: Number(row?.massParticipation || 0),
      marathonEndurance: Number(row?.marathonEndurance || 0),
      ultraTrail: Number(row?.ultraTrail || 0),
      ironmanTriathlon: Number(row?.ironmanTriathlon || 0),
      hyroxFitness: Number(row?.hyroxFitness || 0),
      chessMindSports: Number(row?.chessMindSports || 0),
      olympicSports: Number(row?.olympicSports || 0),
      commonwealthSports: Number(row?.commonwealthSports || 0),
      asianGamesSports: Number(row?.asianGamesSports || 0),
      paraSports: Number(row?.paraSports || 0),
      indigenousSports: Number(row?.indigenousSports || 0),
      awaitingVerification: Number(row?.awaitingVerification || 0),
      statesRepresented: Number(row?.statesRepresented || 0),
      citiesRepresented: Number(row?.citiesRepresented || 0),
      lastUpdatedAt: row?.lastUpdatedAt || new Date().toISOString(),
    };
  },

  /**
   * State summaries (v1.4.20: year-aware). `monthly` is keyed by
   * year-month ("2026-01"…"2027-12") so Jan 2026 and Jan 2027 never
   * merge into one bucket; the span covers every start year in the
   * table from 2026 on (the directory years), so on the 2026-only
   * table it is exactly the 12 keys 2026-01…2026-12.
   */
  getStateSummaries() {
    const states = [
      // 28 States
      "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
      "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
      "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
      "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
      "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
      "Uttar Pradesh", "Uttarakhand", "West Bengal",
      // 8 Union Territories
      "Andaman and Nicobar Islands", "Chandigarh",
      "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
      "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"
    ];

    const allEvents = sqlite.prepare("SELECT * FROM events_2026 ORDER BY start_date ASC").all() as Event2026Record[];

    // Directory years present in the table, from 2026 on (v1.4.20).
    const firstYear = 2026;
    const lastYear = Math.max(
      firstYear,
      // v1.4.161: a dateless (NULL start) row contributes no year.
      ...allEvents.map((e) => Number(e.start_date?.slice(0, 4)) || firstYear),
    );

    return states.map((stateName) => {
      const stateEvents = allEvents.filter(
        (e) => e.state_or_union_territory.toLowerCase() === stateName.toLowerCase()
      );

      const sports: Record<string, number> = {};
      // Year-month buckets (v1.4.20): "2026-01"…"2027-12" across the
      // directory years, not month-only.
      const monthly: Record<string, number> = {};
      for (let y = firstYear; y <= lastYear; y++) {
        for (let m = 1; m <= 12; m++) monthly[`${y}-${String(m).padStart(2, "0")}`] = 0;
      }
      const majorEvents: string[] = [];

      for (const ev of stateEvents) {
        sports[ev.sport] = (sports[ev.sport] || 0) + 1;

        // v1.4.161: a dateless row has no year/month bucket.
        const y = Number(ev.start_date?.slice(0, 4));
        const m = parseInt(ev.start_date?.split("-")[1] ?? "", 10);
        if (y >= firstYear && y <= lastYear && m >= 1 && m <= 12) {
          monthly[`${y}-${String(m).padStart(2, "0")}`]++;
        }

        if (ev.competition_level === "National" || ev.competition_level === "International") {
          if (majorEvents.length < 5) {
            majorEvents.push(ev.event_name);
          }
        }
      }

      // Calculate research completeness score (0 to 100%)
      const verifiedCount = stateEvents.filter(e => e.verification_status === "CONFIRMED" || e.verification_status === "CROSS-VERIFIED").length;
      const completeness = stateEvents.length === 0 ? 0 : Math.round((verifiedCount / stateEvents.length) * 100);

      return {
        state: stateName,
        count: stateEvents.length,
        sports,
        monthly,
        majorEvents,
        completeness,
        upcomingCount: stateEvents.filter(e => e.event_status === "UPCOMING").length,
        cities: Array.from(new Set(stateEvents.map(e => e.city))),
      };
    }).sort((a, b) => b.count - a.count || a.state.localeCompare(b.state));
  },

  /**
   * Monthly breakdown, year-aware (v1.4.20). With no argument it
   * covers every directory year present in the table (start years
   * 2026 on): 12 entries per year, labelled "Jan 2026"…"Dec 2027",
   * each counting events that start in — or overlap — that
   * year-month. Pass a year for that year's 12 months only. On the
   * 2026-only table this is exactly the old 12 "Jan 2026"…"Dec 2026"
   * entries. `monthIndex` stays 1–12 within the year; `year` is new.
   */
  getMonthlyBreakdown(year?: number) {
    const monthShortNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const events = sqlite.prepare("SELECT * FROM events_2026").all() as Event2026Record[];

    const years = year
      ? [year]
      // v1.4.161: a dateless (NULL start) row contributes no year.
      : [...new Set(events.map((e) => Number(e.start_date?.slice(0, 4)) || 2026))]
          .filter((y) => y >= 2026)
          .sort((a, b) => a - b);
    if (years.length === 0) years.push(2026);

    const out: { month: string; monthIndex: number; year: number; total: number; sports: Record<string, number>; levels: Record<string, number> }[] = [];
    for (const y of years) {
      for (let idx = 0; idx < 12; idx++) {
        const mStr = String(idx + 1).padStart(2, "0");
        // v1.4.161: a dateless row never matches a month — its end bound
        // ("" >= "YYYY-MM-01") is false, so the whole clause stays false.
        const inMonth = events.filter(e => (e.start_date ?? "").startsWith(`${y}-${mStr}`) || ((e.start_date ?? "") <= `${y}-${mStr}-31` && (e.end_date ?? "") >= `${y}-${mStr}-01`));

        const sports: Record<string, number> = {};
        const levels: Record<string, number> = {};

        for (const e of inMonth) {
          sports[e.sport] = (sports[e.sport] || 0) + 1;
          levels[e.competition_level] = (levels[e.competition_level] || 0) + 1;
        }

        out.push({
          month: `${monthShortNames[idx]} ${y}`,
          monthIndex: idx + 1,
          year: y,
          total: inMonth.length,
          sports,
          levels,
        });
      }
    }
    return out;
  },

  updateLifecycleStatuses(nowIsoDate: string): { updated: number } {
    const events = sqlite.prepare("SELECT event_id, start_date, end_date, event_status FROM events_2026").all() as Array<{
      event_id: string;
      start_date: string;
      end_date: string;
      event_status: string;
    }>;

    let updated = 0;
    const stmt = sqlite.prepare("UPDATE events_2026 SET event_status = ?, last_updated_at = ? WHERE event_id = ?");

    const nowUtc = new Date().toISOString();

    for (const ev of events) {
      if (ev.event_status === "POSTPONED" || ev.event_status === "CANCELLED") continue;

      let newStatus: "UPCOMING" | "ONGOING" | "COMPLETED" = "UPCOMING";
      if (nowIsoDate > ev.end_date) {
        newStatus = "COMPLETED";
      } else if (nowIsoDate >= ev.start_date && nowIsoDate <= ev.end_date) {
        newStatus = "ONGOING";
      } else {
        newStatus = "UPCOMING";
      }

      if (newStatus !== ev.event_status) {
        stmt.run(newStatus, nowUtc, ev.event_id);
        updated++;
      }
    }

    return { updated };
  },

  logSync(source: string, discovered: number, inserted: number, updated: number, status: string, error?: string): void {
    sqlite.prepare(`
      INSERT INTO events_sync_audit (source, discovered_count, inserted_count, updated_count, status, error_message, executed_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `).run(source, discovered, inserted, updated, status, error || null);
  },

  getLatestSyncAudit() {
    return sqlite.prepare("SELECT * FROM events_sync_audit ORDER BY executed_at DESC LIMIT 10").all();
  },

  getCachedGeocode(query: string) {
    return sqlite.prepare("SELECT latitude, longitude FROM geocoding_cache WHERE query = ?").get(query) as { latitude: number; longitude: number } | undefined;
  },

  cacheGeocode(query: string, lat: number, lng: number, displayName: string) {
    sqlite.prepare("INSERT OR REPLACE INTO geocoding_cache (query, latitude, longitude, display_name) VALUES (?, ?, ?, ?)").run(query, lat, lng, displayName);
  },

  // ---------- Events Watcher: alerts ----------
  createAlert(a: Omit<EventChangeAlert, "id" | "created_at" | "event_name">): number {
    const changes: AlertChange[] = JSON.parse(a.changes_json || "[]");
    const first = changes[0];
    const row = sqlite.prepare(`
      INSERT INTO event_change_alerts
        (event_id, alert_type, status, confidence, evidence_status, corroborating_source_url,
         confirmed_on_refetch_at, group_key, field_name, old_value, new_value, changes_json,
         proposed_record, source_url, evidence, source_checked_at, run_id, run_number, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      a.event_id, a.alert_type, a.status || "pending", a.confidence,
      a.evidence_status ?? null, a.corroborating_source_url ?? null,
      a.confirmed_on_refetch_at ?? null, a.group_key ?? null,
      first?.field_name ?? a.field_name ?? null,
      first?.old_value ?? a.old_value ?? null,
      first?.new_value ?? a.new_value ?? null,
      a.changes_json, a.proposed_record ?? null, a.source_url ?? null,
      a.evidence ?? null, a.source_checked_at ?? null, a.run_id ?? null,
      a.run_number || 0, a.expires_at ?? null,
    );
    return Number(row.lastInsertRowid);
  },

  getAlert(id: number): EventChangeAlert | undefined {
    const row = sqlite.prepare("SELECT * FROM event_change_alerts WHERE id = ?").get(id) as EventChangeAlert | undefined;
    if (row) this.attachAlertEventName(row);
    return row;
  },

  attachAlertEventName(row: EventChangeAlert): void {
    if (!row.event_id) return;
    try {
      const ev = sqlite.prepare("SELECT event_name FROM events_2026 WHERE event_id = ?").get(row.event_id) as { event_name: string } | undefined;
      row.event_name = ev?.event_name ?? null;
    } catch { row.event_name = null; }
  },

  listAlerts(params: {
    status?: string;
    alert_type?: string;
    confidence?: string;
    evidence_status?: string;
    run?: string;
    limit?: number;
    offset?: number;
  } = {}): { items: EventChangeAlert[]; total: number } {
    const conditions: string[] = [];
    const args: any[] = [];
    if (params.status && params.status !== "all") { conditions.push("status = ?"); args.push(params.status); }
    if (params.alert_type && params.alert_type !== "all") { conditions.push("alert_type = ?"); args.push(params.alert_type); }
    if (params.confidence && params.confidence !== "all") { conditions.push("confidence = ?"); args.push(params.confidence); }
    if (params.evidence_status && params.evidence_status !== "all") { conditions.push("evidence_status = ?"); args.push(params.evidence_status); }
    if (params.run) { conditions.push("run_id = ?"); args.push(params.run); }
    const where = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
    const total = (sqlite.prepare(`SELECT COUNT(*) as n FROM event_change_alerts ${where}`).get(...args) as { n: number }).n || 0;
    const limit = Math.min(params.limit || 100, 500);
    const offset = Math.max(params.offset || 0, 0);
    const items = sqlite.prepare(`
      SELECT * FROM event_change_alerts ${where}
      ORDER BY
        CASE WHEN status = 'pending' THEN 0 ELSE 1 END,
        CASE WHEN evidence_status = 'CROSS-VERIFIED' THEN 0 WHEN evidence_status = 'CONFIRMED' THEN 1 ELSE 2 END,
        CASE WHEN confidence = 'high' THEN 0 WHEN confidence = 'medium' THEN 1 ELSE 2 END,
        created_at DESC
      LIMIT ? OFFSET ?
    `).all(...args, limit, offset) as EventChangeAlert[];
    for (const it of items) this.attachAlertEventName(it);
    return { items, total };
  },

  countPendingAlerts(): number {
    return (sqlite.prepare("SELECT COUNT(*) as n FROM event_change_alerts WHERE status = 'pending'").get() as { n: number }).n || 0;
  },

  /** One open alert per event: merge new changes into it instead of duplicating. */
  findPendingAlertForEvent(eventId: string): EventChangeAlert | undefined {
    return sqlite.prepare(
      "SELECT * FROM event_change_alerts WHERE event_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1"
    ).get(eventId) as EventChangeAlert | undefined;
  },

  /** Dismissed-change memory: was this exact proposed value already dismissed? */
  findDismissedChange(eventId: string | null, fieldName: string, newValue: string | null): EventChangeAlert | undefined {
    const rows = sqlite.prepare(
      "SELECT * FROM event_change_alerts WHERE status = 'dismissed' AND field_name = ? ORDER BY reviewed_at DESC LIMIT 50"
    ).all(fieldName) as EventChangeAlert[];
    return rows.find((r) => {
      if (eventId !== null && r.event_id !== eventId) return false;
      if (r.event_id === null && eventId !== null) return false;
      try {
        const changes: AlertChange[] = JSON.parse(r.changes_json || "[]");
        return changes.some((c) => c.field_name === fieldName && (c.new_value ?? null) === (newValue ?? null));
      } catch {
        return (r.new_value ?? null) === (newValue ?? null);
      }
    });
  },

  updateAlert(id: number, patch: Partial<EventChangeAlert>): void {
    const allowed = ["status", "confidence", "evidence_status", "corroborating_source_url",
      "confirmed_on_refetch_at", "field_name", "old_value", "new_value", "changes_json",
      "proposed_record", "source_url", "evidence", "source_checked_at", "run_id",
      "run_number", "reviewed_by", "reviewed_at", "review_note", "audit_log_id", "expires_at"] as const;
    const sets: string[] = [];
    const args: any[] = [];
    for (const k of allowed) {
      if (patch[k] !== undefined) { sets.push(`${k} = ?`); args.push(patch[k] as any); }
    }
    if (!sets.length) return;
    sqlite.prepare(`UPDATE event_change_alerts SET ${sets.join(", ")} WHERE id = ?`).run(...args, id);
  },

  /** Mark pending alerts whose expiry has passed. Expiry never changes an event record. */
  expireDueAlerts(nowIso: string): number {
    return Number(sqlite.prepare(
      "UPDATE event_change_alerts SET status = 'expired' WHERE status = 'pending' AND expires_at IS NOT NULL AND expires_at <= ?"
    ).run(nowIso).changes || 0);
  },

  // ---------- Events Watcher: unconfirmed signals ----------
  createSignal(s: Omit<UnconfirmedSignal, "id" | "created_at" | "event_name">): number {
    return Number(sqlite.prepare(`
      INSERT INTO event_unconfirmed_signals
        (event_id, field_name, proposed_value, source_url, evidence, first_seen_run, last_seen_run, check_count, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      s.event_id ?? null, s.field_name ?? null, s.proposed_value ?? null,
      s.source_url ?? null, s.evidence ?? null, s.first_seen_run || 0,
      s.last_seen_run || 0, s.check_count || 1, s.status || "open",
    ).lastInsertRowid);
  },

  getSignal(id: number): UnconfirmedSignal | undefined {
    return sqlite.prepare("SELECT * FROM event_unconfirmed_signals WHERE id = ?").get(id) as UnconfirmedSignal | undefined;
  },

  listSignals(params: { status?: string; limit?: number; offset?: number } = {}): { items: UnconfirmedSignal[]; total: number } {
    const where = params.status && params.status !== "all" ? "WHERE status = ?" : "";
    const args: any[] = params.status && params.status !== "all" ? [params.status] : [];
    const total = (sqlite.prepare(`SELECT COUNT(*) as n FROM event_unconfirmed_signals ${where}`).get(...args) as { n: number }).n || 0;
    const limit = Math.min(params.limit || 100, 500);
    const offset = Math.max(params.offset || 0, 0);
    const items = sqlite.prepare(
      `SELECT * FROM event_unconfirmed_signals ${where} ORDER BY last_seen_run DESC, created_at DESC LIMIT ? OFFSET ?`
    ).all(...args, limit, offset) as UnconfirmedSignal[];
    for (const it of items) {
      if (it.event_id) {
        const ev = sqlite.prepare("SELECT event_name FROM events_2026 WHERE event_id = ?").get(it.event_id) as { event_name: string } | undefined;
        it.event_name = ev?.event_name ?? null;
      }
    }
    return { items, total };
  },

  findOpenSignal(eventId: string | null, fieldName: string | null, sourceUrl: string | null): UnconfirmedSignal | undefined {
    const rows = sqlite.prepare(
      "SELECT * FROM event_unconfirmed_signals WHERE status = 'open' ORDER BY last_seen_run DESC LIMIT 200"
    ).all() as UnconfirmedSignal[];
    return rows.find((r) =>
      (r.event_id ?? null) === (eventId ?? null) &&
      (r.field_name ?? null) === (fieldName ?? null) &&
      (r.source_url ?? null) === (sourceUrl ?? null));
  },

  updateSignal(id: number, patch: Partial<UnconfirmedSignal>): void {
    const allowed = ["field_name", "proposed_value", "source_url", "evidence", "last_seen_run", "check_count", "status"] as const;
    const sets: string[] = [];
    const args: any[] = [];
    for (const k of allowed) {
      if (patch[k] !== undefined) { sets.push(`${k} = ?`); args.push(patch[k] as any); }
    }
    if (!sets.length) return;
    sqlite.prepare(`UPDATE event_unconfirmed_signals SET ${sets.join(", ")} WHERE id = ?`).run(...args, id);
  },

  /** Signals expire after SIGNAL_MAX_RUNS weekly runs unpromoted. */
  expireOldSignals(currentRun: number, maxRuns = 4): number {
    return Number(sqlite.prepare(
      "UPDATE event_unconfirmed_signals SET status = 'expired' WHERE status = 'open' AND last_seen_run <= ?"
    ).run(currentRun - maxRuns).changes || 0);
  },

  // ---------- Events Watcher: source health ----------
  getSourceHealth(sourceUrl: string): SourceHealth | undefined {
    return sqlite.prepare("SELECT * FROM event_source_health WHERE source_url = ?").get(sourceUrl) as SourceHealth | undefined;
  },

  listSourceHealth(state?: string): SourceHealth[] {
    if (state && state !== "all") {
      return sqlite.prepare("SELECT * FROM event_source_health WHERE state = ? ORDER BY consecutive_failures DESC, last_checked_at DESC LIMIT 200").all(state) as SourceHealth[];
    }
    return sqlite.prepare("SELECT * FROM event_source_health ORDER BY state DESC, consecutive_failures DESC, last_checked_at DESC LIMIT 200").all() as SourceHealth[];
  },

  recordSourceSuccess(sourceUrl: string): void {
    const now = new Date().toISOString();
    sqlite.prepare(`
      INSERT INTO event_source_health (source_url, last_success_at, consecutive_failures, state, last_checked_at, last_error)
      VALUES (?, ?, 0, 'ok', ?, NULL)
      ON CONFLICT(source_url) DO UPDATE SET
        last_success_at = excluded.last_success_at,
        consecutive_failures = 0,
        state = 'ok',
        last_checked_at = excluded.last_checked_at,
        last_error = NULL
    `).run(sourceUrl, now, now);
  },

  /** Returns the resulting state. 3 consecutive failures => degraded. */
  recordSourceFailure(sourceUrl: string, error: string | null): "ok" | "degraded" {
    const now = new Date().toISOString();
    const prev = this.getSourceHealth(sourceUrl);
    const failures = (prev?.consecutive_failures || 0) + 1;
    const state = failures >= 3 ? "degraded" : "ok";
    sqlite.prepare(`
      INSERT INTO event_source_health (source_url, last_success_at, consecutive_failures, state, last_checked_at, last_error)
      VALUES (?, NULL, ?, ?, ?, ?)
      ON CONFLICT(source_url) DO UPDATE SET
        consecutive_failures = excluded.consecutive_failures,
        state = excluded.state,
        last_checked_at = excluded.last_checked_at,
        last_error = excluded.last_error
    `).run(sourceUrl, failures, state, now, error ? String(error).slice(0, 500) : null);
    return state;
  },

  setSourceHealthOk(sourceUrl: string): void {
    this.recordSourceSuccess(sourceUrl);
  },

  // ---------- Events Watcher: run summaries ----------
  recordWatcherRun(r: Omit<WatcherRunRecord, "id">): number {
    return Number(sqlite.prepare(`
      INSERT INTO events_watcher_runs
        (run_id, run_number, started_at, finished_at, sources_checked, sources_unchecked,
         degraded_sources, alerts_created, alerts_updated, alerts_held_over_cap,
         signals_created, signals_promoted, signals_expired, alerts_expired,
         queue_checked, queue_verifiable, discoveries, error, summary_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      r.run_id, r.run_number, r.started_at, r.finished_at, r.sources_checked,
      r.sources_unchecked, r.degraded_sources, r.alerts_created, r.alerts_updated,
      r.alerts_held_over_cap, r.signals_created, r.signals_promoted, r.signals_expired,
      r.alerts_expired, r.queue_checked, r.queue_verifiable, r.discoveries,
      r.error ?? null, r.summary_json,
    ).lastInsertRowid);
  },

  getLatestWatcherRun(): WatcherRunRecord | undefined {
    return sqlite.prepare("SELECT * FROM events_watcher_runs ORDER BY run_number DESC LIMIT 1").get() as WatcherRunRecord | undefined;
  },

  nextWatcherRunNumber(): number {
    const row = sqlite.prepare("SELECT MAX(run_number) as n FROM events_watcher_runs").get() as { n: number | null };
    return (row?.n || 0) + 1;
  },

  // ---------- Seed gating: insert-only, never overwrite corrected records ----------
  insertEventIfMissing(ev: Event2026Record): boolean {
    const existing = sqlite.prepare("SELECT 1 FROM events_2026 WHERE event_id = ?").get(ev.event_id);
    if (existing) return false;
    this.upsert(ev);
    return true;
  },

  /** Partial update used ONLY by an approved alert: applies exactly the shown values. */
  applyEventFieldChanges(eventId: string, changes: { field: string; value: string | null }[], actorVerifiedAt: string): boolean {
    const allowed: Record<string, string> = {
      start_date: "start_date",
      end_date: "end_date",
      venue: "venue",
      city: "city",
      state_or_union_territory: "state_or_union_territory",
      event_status: "event_status",
      price_or_registration_fee: "price_or_registration_fee",
      registration_deadline: "registration_deadline",
    };
    const sets: string[] = [];
    const args: any[] = [];
    for (const c of changes) {
      const col = allowed[c.field];
      if (!col) continue;
      sets.push(`${col} = ?`);
      args.push(c.value);
    }
    if (!sets.length) return false;
    sets.push("last_verified_at = ?");
    args.push(actorVerifiedAt);
    sets.push("last_updated_at = ?");
    args.push(actorVerifiedAt);
    return Number(sqlite.prepare(`UPDATE events_2026 SET ${sets.join(", ")} WHERE event_id = ?`).run(...args, eventId).changes || 0) > 0;
  },

  // ---------- People counts: follows + going (v1.3.45) ----------
  getRegistrationOverride(eventId: string): RegistrationOverride | undefined {
    return sqlite.prepare("SELECT * FROM event_registration_overrides WHERE event_id = ?").get(eventId) as RegistrationOverride | undefined;
  },

  listRegistrationOverrides(): RegistrationOverride[] {
    return sqlite.prepare("SELECT * FROM event_registration_overrides ORDER BY event_id ASC").all() as RegistrationOverride[];
  },

  /** Is the going button offered for this event, right now? (today in IST.) */
  getGoingEligibility(eventId: string, todayIso?: string): { allowed: boolean; reason: string; event?: Event2026Record } {
    const ev = this.getById(eventId);
    if (!ev) return { allowed: false, reason: "not_found" };
    const today = todayIso ?? todayIst();
    const override = this.getRegistrationOverride(eventId);
    const out = isGoingAllowedForEvent(ev, override ?? null, today);
    return { allowed: out.allowed, reason: out.reason, event: ev };
  },

  getEventCounts(eventId: string): { following: number; going: number } {
    const f = sqlite.prepare("SELECT COUNT(*) as n FROM event_follows WHERE event_id = ?").get(eventId) as { n: number };
    const g = sqlite.prepare("SELECT COUNT(*) as n FROM event_going WHERE event_id = ?").get(eventId) as { n: number };
    return { following: Number(f?.n || 0), going: Number(g?.n || 0) };
  },

  getEventCountsBatch(eventIds: string[]): Record<string, { following: number; going: number }> {
    const ids = [...new Set(eventIds)].filter(Boolean).slice(0, 100);
    const out: Record<string, { following: number; going: number }> = {};
    for (const id of ids) out[id] = { following: 0, going: 0 };
    if (!ids.length) return out;
    const placeholders = ids.map(() => "?").join(", ");
    const fRows = sqlite.prepare(
      `SELECT event_id, COUNT(*) as n FROM event_follows WHERE event_id IN (${placeholders}) GROUP BY event_id`
    ).all(...ids) as { event_id: string; n: number }[];
    for (const r of fRows) if (out[r.event_id]) out[r.event_id].following = Number(r.n);
    const gRows = sqlite.prepare(
      `SELECT event_id, COUNT(*) as n FROM event_going WHERE event_id IN (${placeholders}) GROUP BY event_id`
    ).all(...ids) as { event_id: string; n: number }[];
    for (const r of gRows) if (out[r.event_id]) out[r.event_id].going = Number(r.n);
    return out;
  },

  getVisitorStates(eventId: string, visitorId: string): { following_by_you: boolean; going_by_you: boolean } {
    const f = sqlite.prepare("SELECT 1 FROM event_follows WHERE event_id = ? AND visitor_id = ?").get(eventId, visitorId);
    const g = sqlite.prepare("SELECT 1 FROM event_going WHERE event_id = ? AND visitor_id = ?").get(eventId, visitorId);
    return { following_by_you: !!f, going_by_you: !!g };
  },

  /** Full counts payload for one event + one visitor (what the API returns). */
  getCountsForVisitor(eventId: string, visitorId: string | null, todayIso?: string): {
    event_id: string;
    following: number;
    going: number;
    following_by_you: boolean;
    going_by_you: boolean;
    going_allowed: boolean;
    going_reason: string;
  } {
    const counts = this.getEventCounts(eventId);
    const states = visitorId
      ? this.getVisitorStates(eventId, visitorId)
      : { following_by_you: false, going_by_you: false };
    const elig = this.getGoingEligibility(eventId, todayIso);
    return {
      event_id: eventId,
      following: counts.following,
      going: counts.going,
      following_by_you: states.following_by_you,
      going_by_you: states.going_by_you,
      going_allowed: elig.allowed,
      going_reason: elig.reason,
    };
  },

  /** Follow is always allowed (any event, any time). Toggle is atomic. */
  toggleFollow(eventId: string, visitorId: string): { following: number; following_by_you: boolean } {
    const run = sqlite.transaction(() => {
      const existing = sqlite.prepare("SELECT 1 FROM event_follows WHERE event_id = ? AND visitor_id = ?").get(eventId, visitorId);
      if (existing) {
        sqlite.prepare("DELETE FROM event_follows WHERE event_id = ? AND visitor_id = ?").run(eventId, visitorId);
      } else {
        sqlite.prepare("INSERT INTO event_follows (event_id, visitor_id) VALUES (?, ?)").run(eventId, visitorId);
      }
      return { following: this.getEventCounts(eventId).following, following_by_you: !existing };
    });
    return run();
  },

  /**
   * Toggle "I'm going". Adding requires the going rule to allow it (enforced
   * here, server-side — the UI hiding the button is not the enforcement).
   * Removing is always allowed, even if entries have since closed, so a
   * visitor can always un-mark themselves.
   */
  toggleGoing(eventId: string, visitorId: string, todayIso?: string): {
    ok: boolean;
    reason?: string;
    going: number;
    going_by_you: boolean;
  } {
    const today = todayIso ?? todayIst();
    const run = sqlite.transaction(() => {
      const existing = sqlite.prepare("SELECT 1 FROM event_going WHERE event_id = ? AND visitor_id = ?").get(eventId, visitorId);
      if (existing) {
        sqlite.prepare("DELETE FROM event_going WHERE event_id = ? AND visitor_id = ?").run(eventId, visitorId);
        return { ok: true as const, going: this.getEventCounts(eventId).going, going_by_you: false };
      }
      const ev = this.getById(eventId);
      if (!ev) return { ok: false as const, reason: "not_found", going: 0, going_by_you: false };
      const override = this.getRegistrationOverride(eventId);
      const elig = isGoingAllowedForEvent(ev, override ?? null, today);
      if (!elig.allowed) {
        return { ok: false as const, reason: elig.reason, going: this.getEventCounts(eventId).going, going_by_you: false };
      }
      sqlite.prepare("INSERT INTO event_going (event_id, visitor_id) VALUES (?, ?)").run(eventId, visitorId);
      return { ok: true as const, going: this.getEventCounts(eventId).going, going_by_you: true };
    });
    return run();
  },
};
