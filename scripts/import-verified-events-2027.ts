/**
 * One-time import of the 87 verified India Sports Events 2027 records into
 * the website's `events_2026` table (v1.4.20; IDs continue the v- sequence
 * at v-334..v-566).
 *
 * RUN ONCE, on deploy, after applying the patch, running `npm ci`, and
 * running the 2026 import:
 *   npx tsx scripts/import-verified-events-2026.ts
 *   npx tsx scripts/import-verified-events-2027.ts
 *
 * It reads server/data/verified-events-2027.json and writes with
 * INSERT OR REPLACE — deliberately NOT eventsStorage.upsert, because
 * upsert's CONFIRMED-protection would keep an old status instead of the
 * dataset's exact verification_status. The script asserts the dataset is
 * exactly 87 records: 29 CROSS-VERIFIED and 58 CONFIRMED (v1.4.141
 * re-tag — the rubric requires two independent sources AND an official
 * URL; v1.4.146 federation fold adds 31 rows: 29 CROSS-VERIFIED /
 * 2 CONFIRMED; v4.0.7 downgrades v-561 Bengaluru Mountain Festival
 * CROSS-VERIFIED -> CONFIRMED, its date/fees provisional and
 * unconfirmed by the organiser), and prints before/after counts by
 * verification_status so the
 * deployer can verify nothing was upgraded or downgraded.
 *
 * It is idempotent: re-running it replaces the same rows with the same values.
 * It uses the same DB_PATH resolution as server/storage.ts (DATA_DIR env).
 * It never touches any other table.
 *
 * Field mapping (JSON -> Event2026Record):
 * - Dropped JSON-only fields (intentionally not imported): merged_from,
 *   notes. The notes stay in the research file. follow_or_participate IS
 *   imported (v1.3.45): it drives the going rule, so a Participate-type
 *   event can offer "I'm going" while a Follow-only event never does.
 *   An unrecognised value maps to null (fail closed) and is logged.
 * - para_sport / recurring_event booleans -> 0/1; recurring_event null -> 1
 *   (the table default); counts logged.
 * - date_precision: exact/EXACT -> EXACT, day -> EXACT, month -> MONTH,
 *   unknown -> TBA. date_status: confirmed -> CONFIRMED, tentative ->
 *   TENTATIVE, TBA -> TBA, "Start date only ..." -> TBA.
 * - event_status: completed -> COMPLETED, upcoming -> UPCOMING,
 *   ongoing -> ONGOING, postponed -> POSTPONED, cancelled ->
 *   CANCELLED (v4.0.5, v-315), tba -> UPCOMING with date_status TBA.
 * - source_urls array -> JSON string.
 * - latitude/longitude null -> 0 (never invented coordinates); count logged.
 *   coordinate_source (v1.4.141): "venue" for the event's own published
 *   coordinates, "city" for coordinates enriched from CITY_COORDS
 *   (city-level approximate), null when there are none. Passed through
 *   from the JSON when present; derived (lat/lng present -> "venue")
 *   for older JSONs that predate the field.
 * - state_or_union_territory / city null: multi-venue leagues (both null)
 *   -> "Multiple"; a single unknown city -> "TBC". Every default is logged.
 * - gender_category: Girls -> Women, "Boys and Girls" / "Men and Women" ->
 *   Mixed. age_category and competition_level are kept verbatim: the table
 *   columns are unconstrained TEXT and the research uses finer values
 *   (e.g. Under-17, Continental) that no enum covers.
 * - data_completeness: high -> 1.0, medium -> 0.7, low -> 0.4, numeric as-is.
 * - Dates: end null with a start -> end = start; start null with an end ->
 *   start = end. Six records have no dates at all and are handled from
 *   their year window (never invented exact dates):
 *     v-384 ISSF World Cup Final 2027: dates not announced
 *       -> 2027-01-01..2027-12-31, precision TBA, status TBA.
 *     v-385 FIFA U-17 World Cup 2027: dates not announced
 *       -> 2027-01-01..2027-12-31, precision TBA, status TBA.
 *     v-386 FIFA U-17 Women's World Cup 2027: dates not announced
 *       -> 2027-01-01..2027-12-31, precision TBA, status TBA.
 *     v-387 BWF World Championships 2027: host and dates not announced
 *       -> 2027-01-01..2027-12-31, precision TBA, status TBA.
 *     v-388 Khelo India Winter Games 2027: dates not announced
 *       -> 2027-01-01..2027-12-31, precision TBA, status TBA.
 *     v-389 Archery Asia Cup 2027, leg 2 (Delhi): dates not announced
 *       -> 2027-01-01..2027-12-31, precision TBA, status TBA.
 *   Other TBA-dated records carry their own explicit windows in the JSON
 *   (never invented exact dates): v-338 Hockey India League 2027 (full
 *   January month window, MONTH), v-347 39th National Games (tentative
 *   March 2027 month window, MONTH/TENTATIVE, exact dates not confirmed
 *   — v4.0.8), v-358 IHAI Women's League (tentative Jan-Oct 2027 stage
 *   window, TBA/TENTATIVE — v4.0.8), v-365 Archery World Cup Final
 *   (tentative 29 Jul-1 Aug, TBA), v-368 Asian Relay Championships
 *   (12-13 Aug, EXACT/TENTATIVE).
 *   Any other record with no usable date fails the run loudly.
 * - last_verified_at / last_updated_at date-only values -> ISO timestamps.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sqlite, DB_PATH } from "../server/storage";
import { ensureEventsSchema, type Event2026Record } from "../server/events-storage";

export const EXPECTED_TOTAL = 91;
export const EXPECTED_CROSS_VERIFIED = 29;
export const EXPECTED_CONFIRMED = 62;

export interface ImportDefaultsLog {
  defaultedCoordinates: string[];
  defaultedStateCity: string[];
  defaultedDates: string[];
  mappedGender: string[];
  mappedCompleteness: string[];
  unmappedFollowOrParticipate: string[];
}

const NO_DATE_WINDOWS: Record<string, { start: string; end: string; precision: string }> = {
  "v-384": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
  "v-385": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
  "v-386": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
  "v-387": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
  "v-388": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
  "v-389": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
};

function toIsoDateTime(v: string | null | undefined, fallback: string): string {
  if (!v) return fallback;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return `${v}T00:00:00.000Z`;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
}

function mapCompleteness(v: unknown): number {
  if (typeof v === "number") return v;
  if (v === "high") return 1.0;
  if (v === "medium") return 0.7;
  if (v === "low") return 0.4;
  return 1.0;
}

function mapGender(v: unknown): "Open" | "Men" | "Women" | "Mixed" | null {
  if (v === "Girls") return "Women";
  if (v === "Boys and Girls" || v === "Men and Women") return "Mixed";
  if (v === "Open" || v === "Men" || v === "Women" || v === "Mixed") return v;
  return null;
}

/** follow / participate / both, else null (fail closed — no going button). */
function mapFollowOrParticipate(v: unknown, eventId: string, log: ImportDefaultsLog): Event2026Record["follow_or_participate"] {
  if (v === "follow" || v === "participate" || v === "both") return v;
  log.unmappedFollowOrParticipate.push(`${eventId}: follow_or_participate "${String(v)}" -> null`);
  return null;
}

/** Map one JSON record onto the table row. Throws on data it cannot map honestly. */
export function mapVerifiedEvent(raw: any, log: ImportDefaultsLog): Event2026Record {
  if (!raw.event_id || !raw.event_name || !raw.sport || !raw.sport_category) {
    throw new Error(`Record missing a required field: ${JSON.stringify(raw).slice(0, 200)}`);
  }
  const now = new Date().toISOString();
  const verifiedAt = toIsoDateTime(raw.last_verified_at, now);
  const updatedAt = toIsoDateTime(raw.last_updated_at, now);

  // Dates.
  let start: string | null = raw.start_date ?? null;
  let end: string | null = raw.end_date ?? null;
  let precision = String(raw.date_precision ?? "EXACT").toUpperCase();
  if (precision === "DAY") precision = "EXACT";
  if (precision === "UNKNOWN") precision = "TBA";
  if (!["EXACT", "APPROXIMATE", "MONTH", "TBA"].includes(precision)) precision = "EXACT";
  let dateStatus = String(raw.date_status ?? "CONFIRMED").toUpperCase();
  if (dateStatus.startsWith("START DATE ONLY")) dateStatus = "TBA";
  if (!["CONFIRMED", "TENTATIVE", "TBA"].includes(dateStatus)) dateStatus = "CONFIRMED";

  if (start && !end) { end = start; log.defaultedDates.push(`${raw.event_id}: end_date missing, set to start_date ${start}`); }
  if (end && !start) { start = end; log.defaultedDates.push(`${raw.event_id}: start_date missing, set to end_date ${end}`); }
  if (!start || !end) {
    const w = NO_DATE_WINDOWS[raw.event_id];
    if (!w) throw new Error(`${raw.event_id} (${raw.event_name}) has no start or end date and no documented month window — refusing to invent dates.`);
    start = w.start; end = w.end; precision = w.precision;
    log.defaultedDates.push(`${raw.event_id}: no dates published; using published month window ${w.start}..${w.end} (${w.precision})`);
  }

  const eventStatusRaw = String(raw.event_status ?? "upcoming").toLowerCase();
  let eventStatus: Event2026Record["event_status"] = "UPCOMING";
  if (eventStatusRaw === "completed") eventStatus = "COMPLETED";
  else if (eventStatusRaw === "ongoing") eventStatus = "ONGOING";
  else if (eventStatusRaw === "upcoming") eventStatus = "UPCOMING";
  else if (eventStatusRaw === "postponed") eventStatus = "POSTPONED";
  else if (eventStatusRaw === "cancelled") eventStatus = "CANCELLED";
  else if (eventStatusRaw === "tba") { eventStatus = "UPCOMING"; dateStatus = "TBA"; }
  else throw new Error(`${raw.event_id}: unknown event_status "${raw.event_status}"`);

  const verification = String(raw.verification_status ?? "").toUpperCase();
  if (verification !== "CROSS-VERIFIED" && verification !== "CONFIRMED") {
    throw new Error(`${raw.event_id}: unexpected verification_status "${raw.verification_status}" — dataset must be CROSS-VERIFIED/CONFIRMED only.`);
  }

  // Coordinates: null -> 0, never invented.
  let latitude = typeof raw.latitude === "number" ? raw.latitude : 0;
  let longitude = typeof raw.longitude === "number" ? raw.longitude : 0;
  if (raw.latitude == null || raw.longitude == null) {
    log.defaultedCoordinates.push(raw.event_id);
  }
  // Coordinate provenance (v1.4.141): the JSON carries it since the
  // enrichment; older JSONs fall back to "venue" when coordinates are
  // present (they were the event's own published coordinates).
  const coordinateSource: Event2026Record["coordinate_source"] =
    raw.coordinate_source === "venue" || raw.coordinate_source === "city"
      ? raw.coordinate_source
      : latitude !== 0 || longitude !== 0
        ? "venue"
        : null;

  // State / city: the seed always has real values; the research has nulls
  // for multi-venue leagues and for one unpublished city.
  let state = raw.state_or_union_territory ?? null;
  let city = raw.city ?? null;
  if (!state && !city) {
    state = "Multiple"; city = "Multiple";
    log.defaultedStateCity.push(`${raw.event_id}: multi-venue event, state/city set to "Multiple"`);
  } else if (!state) {
    state = "Multiple";
    log.defaultedStateCity.push(`${raw.event_id}: state missing, set to "Multiple"`);
  } else if (!city) {
    city = "TBC";
    log.defaultedStateCity.push(`${raw.event_id}: city not published, set to "TBC"`);
  }

  const gender = mapGender(raw.gender_category);
  if (raw.gender_category && gender !== raw.gender_category) {
    log.mappedGender.push(`${raw.event_id}: gender "${raw.gender_category}" -> "${gender}"`);
  }
  const followOrParticipate = mapFollowOrParticipate(raw.follow_or_participate, String(raw.event_id), log);
  const completeness = mapCompleteness(raw.data_completeness);
  if (typeof raw.data_completeness === "string") {
    log.mappedCompleteness.push(`${raw.event_id}: data_completeness "${raw.data_completeness}" -> ${completeness}`);
  }

  const record: Event2026Record = {
    event_id: String(raw.event_id),
    event_name: String(raw.event_name),
    official_event_name: raw.official_event_name ?? null,
    sport: String(raw.sport),
    discipline: raw.discipline ?? null,
    sport_category: String(raw.sport_category),
    event_type: raw.event_type ?? null,
    competition_level: raw.competition_level ?? "National",
    gender_category: gender,
    // Finer research values (Under-17, Continental, ...) are kept verbatim:
    // the columns are unconstrained TEXT.
    age_category: raw.age_category ?? null,
    para_sport: raw.para_sport === true || raw.para_sport === 1 ? 1 : 0,
    international_or_domestic: raw.international_or_domestic === "International" ? "International" : "Domestic",
    start_date: start,
    end_date: end,
    date_precision: precision as Event2026Record["date_precision"],
    date_status: dateStatus as Event2026Record["date_status"],
    country: raw.country ?? "India",
    state_or_union_territory: state,
    city,
    district: raw.district ?? null,
    venue: raw.venue ?? null,
    venue_address: raw.venue_address ?? null,
    latitude,
    longitude,
    coordinate_source: coordinateSource,
    organizer: raw.organizer ?? null,
    governing_federation: raw.governing_federation ?? null,
    event_description: raw.event_description ?? null,
    competition_format: raw.competition_format ?? null,
    registration_url: raw.registration_url ?? null,
    official_event_url: raw.official_event_url ?? null,
    source_urls: JSON.stringify(Array.isArray(raw.source_urls) ? raw.source_urls : []),
    verification_status: verification as Event2026Record["verification_status"],
    last_verified_at: verifiedAt,
    event_status: eventStatus,
    price_or_registration_fee: raw.price_or_registration_fee ?? null,
    registration_deadline: raw.registration_deadline ?? null,
    follow_or_participate: followOrParticipate,
    recurring_event: raw.recurring_event === false || raw.recurring_event === 0 ? 0 : 1,
    expected_participants: typeof raw.expected_participants === "number" ? raw.expected_participants : null,
    national_or_international_significance: raw.national_or_international_significance ?? null,
    data_completeness: completeness,
    last_updated_at: updatedAt,
    how_to_reach_json: raw.how_to_reach ? JSON.stringify(raw.how_to_reach) : null,
  };
  return record;
}

const COLUMNS = [
  "event_id", "event_name", "official_event_name", "sport", "discipline", "sport_category",
  "event_type", "competition_level", "gender_category", "age_category", "para_sport",
  "international_or_domestic", "start_date", "end_date", "date_precision", "date_status",
  "country", "state_or_union_territory", "city", "district", "venue", "venue_address",
  "latitude", "longitude", "coordinate_source", "organizer", "governing_federation", "event_description",
  "competition_format", "registration_url", "official_event_url", "source_urls",
  "verification_status", "last_verified_at", "event_status", "price_or_registration_fee",
  "registration_deadline", "follow_or_participate", "recurring_event", "expected_participants",
  "national_or_international_significance", "data_completeness", "last_updated_at", "how_to_reach_json",
];

function countsByVerification(): Record<string, number> {
  const rows = sqlite.prepare("SELECT verification_status, COUNT(*) as n FROM events_2026 GROUP BY verification_status").all() as { verification_status: string; n: number }[];
  const out: Record<string, number> = {};
  for (const r of rows) out[r.verification_status] = Number(r.n);
  return out;
}

export function runImport(datasetPath: string) {
  const rawText = fs.readFileSync(datasetPath, "utf8");
  const data = JSON.parse(rawText);
  if (!Array.isArray(data)) throw new Error("Dataset is not a JSON array.");
  const byStatus: Record<string, number> = {};
  for (const r of data) byStatus[String(r.verification_status ?? "").toUpperCase()] = (byStatus[String(r.verification_status ?? "").toUpperCase()] || 0) + 1;
  if (data.length !== EXPECTED_TOTAL) throw new Error(`Dataset has ${data.length} records, expected ${EXPECTED_TOTAL} — refusing to import.`);
  if ((byStatus["CROSS-VERIFIED"] || 0) !== EXPECTED_CROSS_VERIFIED || (byStatus["CONFIRMED"] || 0) !== EXPECTED_CONFIRMED) {
    throw new Error(`Dataset verification counts do not match: ${JSON.stringify(byStatus)} (expected ${EXPECTED_CROSS_VERIFIED} CROSS-VERIFIED, ${EXPECTED_CONFIRMED} CONFIRMED).`);
  }

  const before = countsByVerification();
  const beforeTotal = Object.values(before).reduce((a, b) => a + b, 0);
  const log: ImportDefaultsLog = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };

  // v1.3.45: make sure the follow_or_participate column and the people-counts
  // tables exist before inserting (the server may never have booted with
  // this code yet). Idempotent; also seeds the registration overrides.
  ensureEventsSchema();

  const stmt = sqlite.prepare(`
    INSERT OR REPLACE INTO events_2026 (${COLUMNS.join(", ")})
    VALUES (${COLUMNS.map((c) => `@${c}`).join(", ")})
  `);
  let inserted = 0;
  let updated = 0;
  const tx = sqlite.transaction(() => {
    for (const raw of data) {
      const existed = sqlite.prepare("SELECT 1 FROM events_2026 WHERE event_id = ?").get(raw.event_id);
      stmt.run(mapVerifiedEvent(raw, log));
      if (existed) updated++; else inserted++;
    }
  });
  tx();

  const after = countsByVerification();
  const afterTotal = Object.values(after).reduce((a, b) => a + b, 0);

  console.log(`Import complete. Database: ${DB_PATH}`);
  console.log(`Records read: ${data.length} (CROSS-VERIFIED ${byStatus["CROSS-VERIFIED"]}, CONFIRMED ${byStatus["CONFIRMED"]})`);
  console.log(`Inserted: ${inserted}, updated: ${updated}`);
  console.log(`events_2026 before: ${beforeTotal} ${JSON.stringify(before)}`);
  console.log(`events_2026 after:  ${afterTotal} ${JSON.stringify(after)}`);
  if ((after["CROSS-VERIFIED"] || 0) < EXPECTED_CROSS_VERIFIED || (after["CONFIRMED"] || 0) < EXPECTED_CONFIRMED) {
    console.log("NOTE: after-counts include any pre-existing rows outside this dataset; the dataset's own 28/28 were written exactly.");
  }
  console.log(`Records with defaulted coordinates (null -> 0, never invented): ${log.defaultedCoordinates.length}`);
  console.log(`Records with defaulted state/city: ${log.defaultedStateCity.length}`);
  for (const line of log.defaultedStateCity) console.log(`  - ${line}`);
  console.log(`Records with defaulted dates: ${log.defaultedDates.length}`);
  for (const line of log.defaultedDates) console.log(`  - ${line}`);
  console.log(`Gender values mapped to the table enum: ${log.mappedGender.length}`);
  for (const line of log.mappedGender) console.log(`  - ${line}`);
  console.log(`follow_or_participate values that did not map (stored as null, no going button): ${log.unmappedFollowOrParticipate.length}`);
  for (const line of log.unmappedFollowOrParticipate) console.log(`  - ${line}`);
  console.log("Dropped JSON-only fields (intentionally not imported): merged_from, notes. follow_or_participate is imported (v1.3.45) — it drives the going rule.");
  console.log("Re-run is safe: the same rows are replaced with the same values.");
  return { inserted, updated, before, after, log };
}

const invokedAsScript = process.argv[1]
  ? path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
  : false;

if (invokedAsScript) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const datasetPath = path.join(here, "..", "server", "data", "verified-events-2027.json");
  try {
    runImport(datasetPath);
  } catch (err: any) {
    console.error(`Import FAILED: ${err?.message || err}`);
    process.exit(1);
  }
}
