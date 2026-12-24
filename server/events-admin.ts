/**
 * Admin add/delete-events (v1.4.27).
 *
 * The gap: events entered only via the one-time verified import scripts
 * (scripts/import-verified-events-2026.ts / -2027.ts), Watcher approvals
 * and the sync button. There was no way to add or remove an event from
 * the admin panel. This module is the server side of that form.
 *
 * Why a dedicated module, not the generic ADMIN_TABLES mechanism
 * (server/storage.ts): that mechanism assumes every table has an integer
 * `id` primary key and a `status` column. events_2026 has a TEXT
 * `event_id` primary key and no `status` column (it has `event_status`
 * and `verification_status`), so the generic list/setStatus/remove
 * queries cannot address it. Events get their own endpoints in
 * server/routes-events.ts and their own panel in client/src/pages/admin.tsx.
 *
 * Validation mirrors the import scripts exactly (same enums, same
 * defaults, same "never invent" rules), plus the two checks an import
 * of a trusted dataset never needed: end >= start, and a source URL is
 * required — the admin adding a row is asserting it is verified, and
 * the assertion needs one published source behind it.
 *
 * The render gate (the trap the 68 seed rows fall into): a row only
 * appears in the /events directory when it has a `v-` id AND
 * verification_status CROSS-VERIFIED or CONFIRMED
 * (eventsStorage.listVerified). So this module only ever assigns `v-`
 * ids and only accepts those two verification statuses. A hand-added
 * row with any other status would count in the totals but stay
 * invisible — the form refuses to create one.
 */
import { sqlite, auditLog } from "./storage";
import { eventsStorage, type Event2026Record } from "./events-storage";
import { indexNowUrl, notifyIndexNow } from "./indexnow";
import {
  COMPETITION_LEVEL_VALUES,
  DATE_PRECISION_VALUES,
  DATE_STATUS_VALUES,
  EVENT_STATUS_VALUES,
  GENDER_VALUES,
  INTERNATIONAL_VALUES,
  SPORT_CATEGORY_VALUES,
  SPORT_VALUES,
  VERIFICATION_STATUS_VALUES,
} from "../shared/events-vocabulary";

/**
 * Highest `v-` id in the shipped verified datasets:
 * server/data/verified-events-2026.json tops out at v-333,
 * server/data/verified-events-2027.json at v-389. The next free id is
 * floored at this number, so a hand-added row can never collide with
 * an imported row — even on a database the import has not run on yet,
 * where the table holds no `v-` rows at all and a naive max+1 would
 * hand out v-001, which the next import run would silently replace
 * (INSERT OR REPLACE). Pinned by tests/unit/v1-4-27.test.ts against
 * the actual JSON files: bump this when a later import extends the
 * range, or the pin fails loudly instead of colliding quietly.
 */
export const DATASET_MAX_V_NUMBER = 570;

export const VERIFICATION_STATUSES = ["CROSS-VERIFIED", "CONFIRMED"] as const;
export const DATE_STATUSES = ["CONFIRMED", "TENTATIVE", "TBA"] as const;
export const DATE_PRECISIONS = ["EXACT", "APPROXIMATE", "MONTH", "TBA"] as const;
export const EVENT_STATUSES = ["UPCOMING", "ONGOING", "COMPLETED", "POSTPONED", "CANCELLED"] as const;
export const COMPETITION_LEVELS = ["International", "National", "State", "Zonal", "Mass-Participation"] as const;
export const GENDER_CATEGORIES = ["Open", "Men", "Women", "Mixed"] as const;
export const AGE_CATEGORIES = ["Senior", "Junior", "Youth", "Sub-Junior", "Masters", "Open"] as const;
export const FOLLOW_OR_PARTICIPATE_VALUES = ["follow", "participate", "both"] as const;
export const INTERNATIONAL_OR_DOMESTIC = ["International", "Domestic"] as const;

export class EventAdminError extends Error {
  status: number;
  errors?: { field: string; message: string }[];
  constructor(message: string, status = 400, errors?: { field: string; message: string }[]) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export interface ValidatedEventForm {
  event_name: string;
  sport: string;
  sport_category: string;
  start_date: string;
  end_date: string;
  date_precision: (typeof DATE_PRECISIONS)[number];
  date_status: (typeof DATE_STATUSES)[number];
  event_status: (typeof EVENT_STATUSES)[number];
  verification_status: (typeof VERIFICATION_STATUSES)[number];
  competition_level: (typeof COMPETITION_LEVELS)[number];
  gender_category: (typeof GENDER_CATEGORIES)[number] | null;
  age_category: (typeof AGE_CATEGORIES)[number] | null;
  para_sport: 0 | 1;
  international_or_domestic: (typeof INTERNATIONAL_OR_DOMESTIC)[number];
  state_or_union_territory: string;
  city: string;
  venue: string | null;
  organizer: string | null;
  governing_federation: string | null;
  event_description: string | null;
  registration_url: string | null;
  official_event_url: string | null;
  /** The one published source behind the "verified" assertion. Required. */
  source_url: string;
  registration_deadline: string | null;
  price_or_registration_fee: string | null;
  follow_or_participate: (typeof FOLLOW_OR_PARTICIPATE_VALUES)[number];
  latitude: number;
  longitude: number;
}

/** Next free `v-` id for a set of existing ids. Never below v-390: the
 * dataset floor (DATASET_MAX_V_NUMBER) keeps hand-added rows clear of
 * every imported row. Pure — no DB — so it is unit-testable. */
export function nextEventId(existingIds: string[]): string {
  let max = DATASET_MAX_V_NUMBER;
  for (const id of existingIds) {
    const m = /^v-(\d+)$/.exec(String(id).trim());
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `v-${String(max + 1).padStart(3, "0")}`;
}

/** Next free `v-` id for the ids actually in the table right now. */
export function nextFreeEventId(): string {
  const rows = sqlite.prepare("SELECT event_id FROM events_2026 WHERE event_id LIKE 'v-%'").all() as { event_id: string }[];
  return nextEventId(rows.map((r) => r.event_id));
}

function asText(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

/** Strict YYYY-MM-DD that is a real calendar date (rejects 2026-02-30). */
export function isRealDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isHttpUrl(s: string): boolean {
  return /^https?:\/\/\S+$/.test(s);
}

/** Case-insensitive enum match, returning the canonical spelling. */
function enumMatch<T extends readonly string[]>(v: unknown, allowed: T): T[number] | null {
  const s = asText(v);
  if (!s) return null;
  const hit = (allowed as readonly string[]).find((a) => a.toLowerCase() === s.toLowerCase());
  return (hit as T[number] | undefined) ?? null;
}

/**
 * Validate a form body. Mirrors the import mapper (same enums, same
 * defaults), plus: end >= start, a source URL is required, and the
 * client may never supply event_id — the server assigns it.
 * Returns every problem at once (field + message) instead of failing
 * on the first, so the form can show them all.
 */
export function validateEventFormInput(input: Record<string, unknown>): ValidatedEventForm {
  const errors: { field: string; message: string }[] = [];
  const err = (field: string, message: string) => errors.push({ field, message });

  if (input.event_id !== undefined && input.event_id !== null && String(input.event_id).trim() !== "") {
    err("event_id", "The event ID is assigned by the server — do not send one.");
  }

  const event_name = asText(input.event_name);
  if (!event_name) err("event_name", "Event name is required.");
  const sport = asText(input.sport);
  if (!sport) err("sport", "Sport is required.");
  const sport_category = asText(input.sport_category);
  if (!sport_category) err("sport_category", "Sport category is required.");

  const start_date = asText(input.start_date);
  if (!start_date) err("start_date", "Start date is required.");
  else if (!isRealDate(start_date)) err("start_date", "Start date must be a real date, YYYY-MM-DD.");
  // Import rule: end null with a start -> end = start (one-day event).
  const endRaw = asText(input.end_date);
  const end_date = endRaw ?? start_date ?? null;
  if (end_date && !isRealDate(end_date)) err("end_date", "End date must be a real date, YYYY-MM-DD.");
  if (start_date && end_date && isRealDate(start_date) && isRealDate(end_date) && end_date < start_date) {
    err("end_date", "End date must be on or after the start date.");
  }

  // Import rule: unknown precision -> EXACT, unknown date status ->
  // CONFIRMED. The form only offers the enum values, so anything else
  // is a bad request, not a silent default.
  const date_precision = enumMatch(input.date_precision ?? "EXACT", DATE_PRECISIONS);
  if (!date_precision) err("date_precision", `Date precision must be one of: ${DATE_PRECISIONS.join(", ")}.`);
  const date_status = enumMatch(input.date_status ?? "CONFIRMED", DATE_STATUSES);
  if (!date_status) err("date_status", `Date status must be one of: ${DATE_STATUSES.join(", ")}.`);
  const event_status = enumMatch(input.event_status ?? "UPCOMING", EVENT_STATUSES);
  if (!event_status) err("event_status", `Event status must be one of: ${EVENT_STATUSES.join(", ")}.`);

  // The render gate: only these two statuses ever reach /events.
  // PARTIALLY VERIFIED / UNCONFIRMED would count in totals but stay
  // invisible — the form refuses to create that trap.
  const verification_status = enumMatch(input.verification_status, VERIFICATION_STATUSES);
  if (!verification_status) {
    err("verification_status", "Verification status is required and must be CROSS-VERIFIED or CONFIRMED — only verified events appear on /events.");
  }

  const competition_level = enumMatch(input.competition_level ?? "National", COMPETITION_LEVELS);
  if (!competition_level) err("competition_level", `Competition level must be one of: ${COMPETITION_LEVELS.join(", ")}.`);

  // Import rule: Girls -> Women, "Boys and Girls" / "Men and Women" ->
  // Mixed. Anything else must be the enum or blank.
  const genderRaw = asText(input.gender_category);
  let gender_category: ValidatedEventForm["gender_category"] = null;
  if (genderRaw) {
    if (genderRaw === "Girls") gender_category = "Women";
    else if (genderRaw === "Boys and Girls" || genderRaw === "Men and Women") gender_category = "Mixed";
    else {
      const g = enumMatch(genderRaw, GENDER_CATEGORIES);
      if (!g) err("gender_category", `Gender category must be one of: ${GENDER_CATEGORIES.join(", ")}.`);
      else gender_category = g;
    }
  }

  const ageRaw = asText(input.age_category);
  let age_category: ValidatedEventForm["age_category"] = null;
  if (ageRaw) {
    const a = enumMatch(ageRaw, AGE_CATEGORIES);
    if (!a) err("age_category", `Age category must be one of: ${AGE_CATEGORIES.join(", ")}.`);
    else age_category = a;
  }

  const para_sport: 0 | 1 = input.para_sport === true || input.para_sport === 1 || String(input.para_sport ?? "").toLowerCase() === "true" ? 1 : 0;
  const international_or_domestic = enumMatch(input.international_or_domestic ?? "Domestic", INTERNATIONAL_OR_DOMESTIC);
  if (!international_or_domestic) err("international_or_domestic", "Must be International or Domestic.");

  // Import rule: both null -> "Multiple"; state null -> "Multiple";
  // city null -> "TBC". A blank is honest ("not published"), never
  // an invented place.
  const stateRaw = asText(input.state_or_union_territory);
  const cityRaw = asText(input.city);
  const state_or_union_territory = stateRaw ?? "Multiple";
  const city = cityRaw ?? (stateRaw ? "TBC" : "Multiple");

  // Coordinates: null -> 0, never invented (import rule). A supplied
  // value must be a real number in range.
  const latRaw = asText(input.latitude);
  const lngRaw = asText(input.longitude);
  let latitude = 0;
  let longitude = 0;
  if (latRaw !== null) {
    const n = Number(latRaw);
    if (!Number.isFinite(n) || n < -90 || n > 90) err("latitude", "Latitude must be a number between -90 and 90, or blank.");
    else latitude = n;
  }
  if (lngRaw !== null) {
    const n = Number(lngRaw);
    if (!Number.isFinite(n) || n < -180 || n > 180) err("longitude", "Longitude must be a number between -180 and 180, or blank.");
    else longitude = n;
  }

  // The verification assertion needs one published source behind it.
  // The import accepts an empty source list; the form does not.
  const source_url = asText(input.source_url);
  if (!source_url) err("source_url", "A source URL is required — one published source proving the event.");
  else if (!isHttpUrl(source_url)) err("source_url", "Source URL must start with http:// or https://.");

  const registration_url = asText(input.registration_url);
  if (registration_url && !isHttpUrl(registration_url)) err("registration_url", "Registration URL must start with http:// or https://.");
  const official_event_url = asText(input.official_event_url);
  if (official_event_url && !isHttpUrl(official_event_url)) err("official_event_url", "Official event URL must start with http:// or https://.");

  const registration_deadline = asText(input.registration_deadline);
  if (registration_deadline && !isRealDate(registration_deadline)) err("registration_deadline", "Registration deadline must be a real date, YYYY-MM-DD.");

  // Import rule: an unrecognised follow/participate value maps to null
  // (fail closed — no going button). The form only offers the three
  // values, so anything else is a bad request.
  const followRaw = asText(input.follow_or_participate ?? "follow");
  const follow_or_participate = enumMatch(followRaw, FOLLOW_OR_PARTICIPATE_VALUES) as ValidatedEventForm["follow_or_participate"] | null;
  if (!follow_or_participate) err("follow_or_participate", "Lane must be follow, participate or both.");

  if (errors.length > 0) {
    throw new EventAdminError("The event could not be added — see errors.", 400, errors);
  }

  return {
    event_name: event_name!,
    sport: sport!,
    sport_category: sport_category!,
    start_date: start_date!,
    end_date: end_date!,
    date_precision: date_precision!,
    date_status: date_status!,
    event_status: event_status!,
    verification_status: verification_status!,
    competition_level: competition_level!,
    gender_category,
    age_category,
    para_sport,
    international_or_domestic: international_or_domestic!,
    state_or_union_territory,
    city,
    venue: asText(input.venue),
    organizer: asText(input.organizer),
    governing_federation: asText(input.governing_federation),
    event_description: asText(input.event_description),
    registration_url,
    official_event_url,
    source_url: source_url!,
    registration_deadline,
    price_or_registration_fee: asText(input.price_or_registration_fee),
    follow_or_participate: follow_or_participate!,
    latitude,
    longitude,
  };
}

/** Build the table row from a validated form, mirroring the import
 * mapper's server-side defaults: country India, coordinates 0 unless
 * given, completeness 1.0 (the admin asserts verification), recurring
 * 1, source list holding the one required source URL, and the optional
 * columns the form does not ask for left null (discipline, event type,
 * district, venue address, competition format, expected participants,
 * significance). Nothing here invents a figure. */
export function buildEventRecord(v: ValidatedEventForm, eventId: string, nowIso = new Date().toISOString()): Event2026Record {
  return {
    event_id: eventId,
    event_name: v.event_name,
    official_event_name: null,
    sport: v.sport,
    discipline: null,
    sport_category: v.sport_category,
    event_type: null,
    competition_level: v.competition_level,
    gender_category: v.gender_category,
    age_category: v.age_category,
    para_sport: v.para_sport,
    international_or_domestic: v.international_or_domestic,
    start_date: v.start_date,
    end_date: v.end_date,
    date_precision: v.date_precision,
    date_status: v.date_status,
    country: "India",
    state_or_union_territory: v.state_or_union_territory,
    city: v.city,
    district: null,
    venue: v.venue,
    venue_address: null,
    latitude: v.latitude,
    longitude: v.longitude,
    organizer: v.organizer,
    governing_federation: v.governing_federation,
    event_description: v.event_description,
    competition_format: null,
    registration_url: v.registration_url,
    official_event_url: v.official_event_url,
    source_urls: JSON.stringify([v.source_url]),
    verification_status: v.verification_status,
    last_verified_at: nowIso,
    event_status: v.event_status,
    price_or_registration_fee: v.price_or_registration_fee,
    registration_deadline: v.registration_deadline,
    follow_or_participate: v.follow_or_participate,
    recurring_event: 1,
    expected_participants: null,
    national_or_international_significance: null,
    data_completeness: 1.0,
    last_updated_at: nowIso,
  };
}

const INSERT_COLUMNS = [
  "event_id", "event_name", "official_event_name", "sport", "discipline", "sport_category",
  "event_type", "competition_level", "gender_category", "age_category", "para_sport",
  "international_or_domestic", "start_date", "end_date", "date_precision", "date_status",
  "country", "state_or_union_territory", "city", "district", "venue", "venue_address",
  "latitude", "longitude", "organizer", "governing_federation", "event_description",
  "competition_format", "registration_url", "official_event_url", "source_urls",
  "verification_status", "last_verified_at", "event_status", "price_or_registration_fee",
  "registration_deadline", "follow_or_participate", "recurring_event", "expected_participants",
  "national_or_international_significance", "data_completeness", "last_updated_at",
];

/**
 * Add one event. Plain INSERT (never INSERT OR REPLACE): a hand-added
 * row must never silently overwrite an existing event. Two admins
 * adding at the same instant can compute the same next id; the loser
 * retries once with a fresh id instead of failing.
 * The row is in the next /api/events/directory response — that
 * endpoint reads the table live per request (publicCache(5,30) only
 * sets a 5s browser max-age), so the only delay is a visitor's
 * cached copy, at most 5s.
 */
export function addEvent(input: Record<string, unknown>, actor = "admin", role = "admin"): { event: Event2026Record } {
  const v = validateEventFormInput(input);
  const now = new Date().toISOString();
  const stmt = sqlite.prepare(`
    INSERT INTO events_2026 (${INSERT_COLUMNS.join(", ")})
    VALUES (${INSERT_COLUMNS.map((c) => `@${c}`).join(", ")})
  `);
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const eventId = nextFreeEventId();
    const record = buildEventRecord(v, eventId, now);
    try {
      stmt.run({ ...record, follow_or_participate: record.follow_or_participate ?? null });
      auditLog.record({
        actor, role, action: "create_event", target_table: "events_2026", target_id: null,
        details: JSON.stringify({
          event_id: record.event_id, event_name: record.event_name, sport: record.sport,
          start_date: record.start_date, end_date: record.end_date, city: record.city,
          state_or_union_territory: record.state_or_union_territory,
          verification_status: record.verification_status,
        }),
      });
      void notifyIndexNow([indexNowUrl(`/events/${record.event_id}`), indexNowUrl("/events")]);
      return { event: record };
    } catch (e: any) {
      lastErr = e;
      if (String(e?.message ?? "").includes("UNIQUE constraint failed")) continue;
      throw e;
    }
  }
  throw new EventAdminError(`Could not add the event — the next event ID was taken. Try again. (${String((lastErr as any)?.message ?? lastErr)})`, 409);
}

/** The audit snapshot kept for a deleted event: enough to re-add it. */
export interface DeletedEventSnapshot {
  event_id: string;
  event_name: string;
  sport: string;
  sport_category: string;
  // v1.4.161: nullable — a TBA record (v-322) stores NULL dates.
  start_date: string | null;
  end_date: string | null;
  city: string;
  state_or_union_territory: string;
  event_status: string;
  verification_status: string;
  deleted_at: string;
  deleted_by: string;
}

/**
 * Delete one event. `confirm` must be true — the route refuses
 * without it, and the panel asks twice (Delete, then Delete
 * permanently). Any row can be deleted: imported `v-` rows,
 * hand-added `v-` rows, and the 68 slug-id seed rows. What that
 * means, plainly:
 * - Imported `v-` rows (v-001…v-389) come back if an import script is
 *   re-run (INSERT OR REPLACE) — deletion is not permanent against
 *   a re-import. The shipped JSON datasets are never touched.
 * - Seed rows (e.g. tata-mumbai-marathon-2026) come back on the next
 *   server boot / sync run — the sync re-seeds them insert-if-missing.
 * - Hand-added rows (v-390+) are gone for good once deleted; only
 *   the audit snapshot below survives, so the row can be re-added
 *   by hand from it.
 * - The event's follow/going counts and any registration override
 *   are deleted with it (same transaction). Watcher alerts that
 *   mention the event stay as history, with no event name attached.
 * - The detail URL /events/<id> returns 404 afterwards (the endpoint
 *   reads by id), and the row drops out of the directory, map,
 *   calendar and counts within the ~5s cache window.
 */
export function deleteEvent(eventId: string, opts: { confirm: boolean; actor?: string; role?: string }): { deleted: DeletedEventSnapshot } {
  const actor = opts.actor ?? "admin";
  const role = opts.role ?? "admin";
  if (!opts.confirm) {
    throw new EventAdminError("Deletion needs confirmation — send { confirm: true }.", 400);
  }
  const id = String(eventId ?? "").trim();
  if (!id) throw new EventAdminError("Event ID is required.", 400);
  const existing = eventsStorage.getById(id);
  if (!existing) throw new EventAdminError(`No event with ID ${id}.`, 404);

  const now = new Date().toISOString();
  const snapshot: DeletedEventSnapshot = {
    event_id: existing.event_id,
    event_name: existing.event_name,
    sport: existing.sport,
    sport_category: existing.sport_category,
    start_date: existing.start_date,
    end_date: existing.end_date,
    city: existing.city,
    state_or_union_territory: existing.state_or_union_territory,
    event_status: existing.event_status,
    verification_status: existing.verification_status,
    deleted_at: now,
    deleted_by: actor,
  };

  const tx = sqlite.transaction(() => {
    sqlite.prepare("DELETE FROM event_follows WHERE event_id = ?").run(id);
    sqlite.prepare("DELETE FROM event_going WHERE event_id = ?").run(id);
    sqlite.prepare("DELETE FROM event_registration_overrides WHERE event_id = ?").run(id);
    sqlite.prepare("DELETE FROM events_2026 WHERE event_id = ?").run(id);
  });
  tx();

  auditLog.record({
    actor, role, action: "delete_event", target_table: "events_2026", target_id: null,
    details: JSON.stringify(snapshot),
  });
  return { deleted: snapshot };
}

export interface AdminEventRow {
  event_id: string;
  event_name: string;
  sport: string;
  sport_category: string;
  start_date: string;
  end_date: string;
  city: string;
  state_or_union_territory: string;
  event_status: string;
  verification_status: string;
  /** Freshness badge (v1.4.141): when the record was last verified,
   * its source URLs (JSON text) and whether an official URL exists. */
  last_verified_at: string | null;
  source_urls: string;
  official_event_url: string | null;
}

/** Admin list for the delete picker: newest start date first. */
export function listAdminEvents(search: string, limit = 20): AdminEventRow[] {
  const capped = Math.min(Math.max(Math.floor(limit) || 20, 1), 100);
  const q = String(search ?? "").trim();
  if (!q) {
    return sqlite.prepare(`
      SELECT event_id, event_name, sport, sport_category, start_date, end_date,
        city, state_or_union_territory, event_status, verification_status,
        last_verified_at, source_urls, official_event_url
      FROM events_2026 ORDER BY start_date DESC, event_name ASC LIMIT ?
    `).all(capped) as AdminEventRow[];
  }
  const term = `%${q}%`;
  return sqlite.prepare(`
    SELECT event_id, event_name, sport, sport_category, start_date, end_date,
      city, state_or_union_territory, event_status, verification_status,
      last_verified_at, source_urls, official_event_url
    FROM events_2026
    WHERE event_name LIKE ? OR sport LIKE ? OR city LIKE ?
      OR state_or_union_territory LIKE ? OR event_id LIKE ?
    ORDER BY start_date DESC, event_name ASC LIMIT ?
  `).all(term, term, term, term, term, capped) as AdminEventRow[];
}

export interface DataQualitySummary {
  /** Verified directory rows (the listVerified() set — v- ids, CV/CONFIRMED). */
  total: number;
  verification: { crossVerified: number; confirmed: number };
  /** Rows with any enum value outside the canonical vocabulary
   * (shared/events-vocabulary.ts). Zero on a clean import. */
  enumViolations: number;
  enumViolationDetails: { field: string; value: string; count: number }[];
  /** Per field: how many rows publish a value vs leave it blank. */
  fieldCoverage: { field: string; published: number; total: number }[];
  coordinates: { venue: number; city: number; none: number; withCoords: number };
  /** Rows that cannot be CROSS-VERIFIED under the rubric (v1.4.141):
   * fewer than 2 sources, or no official URL. */
  sources: { oneSource: number; noOfficialUrl: number };
  lastVerified: { min: string | null; max: string | null };
}

/**
 * Data-quality dashboard summary (v1.4.141, Phase 1). Computed live
 * from the verified directory (listVerified() — the same 389 rows the
 * public /events page serves), never hardcoded, so the panel shows the
 * real picture after every import. Enum violations are checked against
 * the canonical vocabulary module; a non-zero count means a bad import
 * or a hand-added row slipped past validation.
 */
export function getDataQuality(): DataQualitySummary {
  const rows = eventsStorage.listVerified();
  const total = rows.length;

  const verification = {
    crossVerified: rows.filter((r) => r.verification_status === "CROSS-VERIFIED").length,
    confirmed: rows.filter((r) => r.verification_status === "CONFIRMED").length,
  };

  // Enum checks: [field, value getter, valid set] — para_sport /
  // recurring_event / data_completeness are predicates, not lists.
  type Check = { field: string; valid: (r: Event2026Record) => boolean; value: (r: Event2026Record) => string };
  const inList = (list: readonly unknown[]) => (v: unknown) => (list as unknown[]).includes(v);
  const checks: Check[] = [
    { field: "sport", valid: (r) => inList(SPORT_VALUES)(r.sport), value: (r) => String(r.sport) },
    { field: "sport_category", valid: (r) => inList(SPORT_CATEGORY_VALUES)(r.sport_category), value: (r) => String(r.sport_category) },
    { field: "competition_level", valid: (r) => inList(COMPETITION_LEVEL_VALUES)(r.competition_level), value: (r) => String(r.competition_level) },
    { field: "gender_category", valid: (r) => r.gender_category === null || inList(GENDER_VALUES)(r.gender_category), value: (r) => String(r.gender_category) },
    { field: "date_precision", valid: (r) => inList(DATE_PRECISION_VALUES)(r.date_precision), value: (r) => String(r.date_precision) },
    { field: "date_status", valid: (r) => inList(DATE_STATUS_VALUES)(r.date_status), value: (r) => String(r.date_status) },
    { field: "event_status", valid: (r) => inList(EVENT_STATUS_VALUES)(r.event_status), value: (r) => String(r.event_status) },
    { field: "verification_status", valid: (r) => inList(VERIFICATION_STATUS_VALUES)(r.verification_status), value: (r) => String(r.verification_status) },
    { field: "follow_or_participate", valid: (r) => r.follow_or_participate == null || inList(FOLLOW_OR_PARTICIPATE_VALUES)(r.follow_or_participate), value: (r) => String(r.follow_or_participate) },
    { field: "international_or_domestic", valid: (r) => inList(INTERNATIONAL_VALUES)(r.international_or_domestic), value: (r) => String(r.international_or_domestic) },
    { field: "para_sport", valid: (r) => r.para_sport === 0 || r.para_sport === 1, value: (r) => String(r.para_sport) },
    { field: "recurring_event", valid: (r) => r.recurring_event === 0 || r.recurring_event === 1, value: (r) => String(r.recurring_event) },
    { field: "data_completeness", valid: (r) => typeof r.data_completeness === "number" && r.data_completeness >= 0 && r.data_completeness <= 1, value: (r) => String(r.data_completeness) },
    { field: "coordinate_source", valid: (r) => r.coordinate_source == null || r.coordinate_source === "venue" || r.coordinate_source === "city", value: (r) => String(r.coordinate_source) },
  ];
  const violationMap = new Map<string, number>();
  for (const r of rows) {
    for (const c of checks) {
      if (!c.valid(r)) {
        const key = `${c.field}|${c.value(r)}`;
        violationMap.set(key, (violationMap.get(key) ?? 0) + 1);
      }
    }
  }
  const enumViolationDetails = [...violationMap.entries()]
    .map(([key, count]) => {
      const [field, value] = key.split("|");
      return { field, value, count };
    })
    .sort((a, b) => b.count - a.count || a.field.localeCompare(b.field));
  const enumViolations = enumViolationDetails.reduce((n, d) => n + d.count, 0);

  const coverageFields = [
    "organizer",
    "venue",
    "venue_address",
    "official_event_url",
    "registration_url",
    "registration_deadline",
    "price_or_registration_fee",
    "expected_participants",
  ] as const;
  const fieldCoverage = coverageFields.map((field) => ({
    field,
    published: rows.filter((r) => {
      const v = (r as unknown as Record<string, unknown>)[field];
      return v !== null && v !== undefined && v !== "";
    }).length,
    total,
  }));

  const coordinates = {
    venue: rows.filter((r) => r.coordinate_source === "venue").length,
    city: rows.filter((r) => r.coordinate_source === "city").length,
    none: rows.filter((r) => r.coordinate_source == null).length,
    withCoords: rows.filter((r) => r.latitude != null && r.longitude != null && (r.latitude !== 0 || r.longitude !== 0)).length,
  };

  let oneSource = 0;
  let noOfficialUrl = 0;
  for (const r of rows) {
    let sources: unknown[] = [];
    try {
      const parsed = JSON.parse(r.source_urls || "[]");
      if (Array.isArray(parsed)) sources = parsed;
    } catch {}
    if (sources.length < 2) oneSource++;
    if (!r.official_event_url) noOfficialUrl++;
  }

  const verifiedDates = rows.map((r) => r.last_verified_at).filter(Boolean).sort();
  const lastVerified = {
    min: verifiedDates[0] ?? null,
    max: verifiedDates[verifiedDates.length - 1] ?? null,
  };

  return { total, verification, enumViolations, enumViolationDetails, fieldCoverage, coordinates, sources: { oneSource, noOfficialUrl }, lastVerified };
}

/** Datalists for the form + the next id the form will assign. */
export function getAdminEventsMeta(): { sportCategories: string[]; states: string[]; nextEventId: string } {
  const sportCategories = (sqlite.prepare("SELECT DISTINCT sport_category FROM events_2026 ORDER BY sport_category ASC").all() as { sport_category: string }[])
    .map((r) => r.sport_category).filter(Boolean);
  const states = (sqlite.prepare("SELECT DISTINCT state_or_union_territory FROM events_2026 ORDER BY state_or_union_territory ASC").all() as { state_or_union_territory: string }[])
    .map((r) => r.state_or_union_territory).filter(Boolean);
  return { sportCategories, states, nextEventId: nextFreeEventId() };
}

export interface EventAdminAuditRow {
  id: number;
  actor: string;
  role: string;
  action: string;
  target_table: string;
  target_id: number | null;
  details: string | null;
  created_at: string;
  /** Parsed details JSON (the created/deleted event snapshot), or null. */
  snapshot: Record<string, unknown> | null;
}

/** Recent add/delete decisions for events, newest first. */
export function listEventAdminAudit(limit = 20): EventAdminAuditRow[] {
  const capped = Math.min(Math.max(Math.floor(limit) || 20, 1), 100);
  const rows = sqlite.prepare(`
    SELECT * FROM audit_log
    WHERE target_table = 'events_2026' AND action IN ('create_event', 'delete_event')
    ORDER BY id DESC LIMIT ?
  `).all(capped) as Omit<EventAdminAuditRow, "snapshot">[];
  return rows.map((r) => {
    let snapshot: Record<string, unknown> | null = null;
    try { snapshot = r.details ? (JSON.parse(r.details) as Record<string, unknown>) : null; } catch { snapshot = null; }
    return { ...r, snapshot };
  });
}
