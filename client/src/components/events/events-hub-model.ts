/**
 * Events Hub model / logic layer (v1.4.128).
 *
 * Pure TypeScript — no React imports, no DOM access — so the hub page can
 * reuse it and unit tests can exercise it directly.
 *
 * Derivation rules are ported faithfully from the approved Events Hub
 * preview (~/workspace/build_events_preview.py for the mapping helpers and
 * ~/workspace/events-hub-preview-redesign.html for the search / filter /
 * colour / insights logic). Where the task contract pins a rule that
 * differs from the preview's JS, the contract wins and the difference is
 * noted inline. The snapshot "today" is always a parameter, never
 * hardcoded: every date-driven function takes `today` as an ISO date
 * string (e.g. "2026-11-26").
 */

import type { DirectoryPageEvent } from "@/components/events/events-types";
import { CITY_COORDS, STATE_CAPITAL_COORDS } from "@/lib/india-map";
import eventSportImageCredits from "@/data/event-sport-image-credits.json";
import {
  canonicalIndianCity,
  inferCityTier,
  inferDistrict,
  lookupIndianCityCentroid,
  normalizeCityTier,
  type CityTier,
} from "@shared/india-cities";

export type HubStatus = "Live" | "Upcoming" | "Completed" | "Not published";
export type HubRegistration = "Open" | "Closing soon" | "Closed" | "Not published";

import { eventPhoto } from "@shared/event-photo";
export interface HubEvent {
  id: string;
  name: string;
  sport: string;
  city: string;
  state: string;
  gender: string;
  status: HubStatus;
  registration: HubRegistration;
  month: string;
  date: string;
  start: string | null;
  end: string | null;
  type: string;
  /** Effective registration deadline (ISO) the registration label was
   * derived from; null when nothing was published. Carried so the
   * deadline sort can order on the real date instead of the label. */
  deadline?: string | null;
  /** Passthrough display fields for the card helpers (null when the
   * inventory is silent). Optional so a hand-built HubEvent with only
   * the original contract fields still type-checks. */
  competition_level?: string | null;
  age_category?: string | null;
  organizer?: string | null;
  /** The event's own venue coordinates from the live API payload, when
   * published (null when the inventory carries none — the runtime value
   * is null even though DirectoryPageEvent types it as number). The
   * tier-1 map source; validated by resolveHubMapPoint, never trusted
   * blindly. */
  latitude?: number | null;
  longitude?: number | null;
  /** Where the coordinates came from (v1.4.141): "venue" = the event's
   * own published venue coordinates; "city" = the city centre from
   * CITY_COORDS (city-level approximate — the map plots these at the
   * "city" tier, never as a verified venue pin); null = no coordinates.
   * Optional so a hand-built HubEvent with only the original contract
   * fields still type-checks; absent behaves like "venue" (the pre-141
   * contract, where any lat/lng was a venue coordinate). */
  coordinate_source?: "venue" | "city" | null;
  /** Country of the event's state/region, as the inventory records it
   * ("India" for Indian states & UTs, a foreign country for host
   * regions abroad — Chungcheong, South Korea). Optional so a
   * hand-built HubEvent with only the original contract fields still
   * type-checks; absent counts as Indian (the state explorer's
   * convention). hubHeroMeta uses it to count Indian states & UTs
   * only (v1.4.132: the hero read 37 because it counted Chungcheong). */
  country?: string | null;
  /** Raw entry-fee string from the inventory (price_or_registration_fee),
   * null when nothing was published. Carried so the Free/Paid filter
   * can classify the event (see deriveHubCost). */
  fee?: string | null;
  /** Entry-cost class derived from the fee (v1.4.135): "Paid" when a
   * fee is published, "Free" only when the fee string states free
   * entry for all entrants, "Not published" when the inventory is
   * silent. Optional so a hand-built HubEvent still type-checks. */
  cost?: HubCost;
  /** Registration URL from the inventory (registration_url), null when
   * none is published. Carried so the lane rule (v1.4.159) can tell a
   * genuinely enterable event from a merely labelled one. */
  registrationUrl?: string | null;
  /** The inventory's own lane label (follow_or_participate): "follow" |
   * "participate" | "both" | null. The COMPUTED lane (hubEventLane) is
   * what the card shows — the label alone never greens a card. */
  laneLabel?: "follow" | "participate" | "both" | null;
  /** Date precision from the inventory (date_precision): "EXACT" |
   * "APPROXIMATE" | "MONTH" | "TBA". The lane guard (v1.4.161) reads it:
   * a TBA-precision record carries no published dates, so it never
   * wears a lane colour. Optional so a hand-built HubEvent still
   * type-checks; absent never triggers the guard. */
  datePrecision?: string | null;
  district?: string | null;
  cityTier?: CityTier | null;
  prizePool?: string | null;
  watchUrl?: string | null;
  eligibility?: string | null;
}

export type HubCost = "Free" | "Paid" | "Not published";

/** The card's computed lane (v1.4.159): "follow" (gold), "participate"
 * (green), "both" (gold + green), "none" (completed / dateless, grey).
 * Computed by hubEventLane from the live status + the entry path —
 * never from the inventory label alone. */
export type HubLane = "follow" | "participate" | "both" | "none";

/** Lane filter values (v1.4.159): the directory chips read All /
 * Follow / Participate. A both-lane card matches BOTH values. */
export const HUB_LANE_OPTIONS: string[] = ["Follow", "Participate"];

export type HubSort = "relevance" | "date" | "popularity" | "deadline";

export interface HubSortOptions {
  /** Real follow/going counts by event id, for the popularity sort.
   * Never invented: a missing entry counts as 0 following / 0 going. */
  counts?: Record<string, { following: number; going: number }>;
  /** Parsed search query (from parseHubQuery), for the relevance sort. */
  parsedQuery?: HubFilterState;
  /** Active filter state, for the relevance sort (see scoreHubRelevance). */
  filters?: HubFilterState;
}

export interface HubCardFields {
  /** Top-pill label: the EVENT STATUS, not registration (v1.4.138).
   * "Live" reads "ONGOING", "Not published" reads "DATES TBA" — display
   * mappings only; HubStatus itself is unchanged. Kept for back-compat;
   * the card now renders statusPlain (v1.4.159). */
  statusPill: string;
  statusTone: "live" | "upcoming" | "completed" | "none";
  /** Plain-text status for the neutral pill (v1.4.159): "Ongoing" /
   * "Upcoming" / "Completed" / "Dates TBA" — title case, no fill, so
   * the pill never reuses the lane colours (gold/green). */
  statusPlain: string;
  /** The card's computed lane (v1.4.159): "follow" (gold),
   * "participate" (green), "both" (gold + green), "none" (completed /
   * dateless, grey). */
  lane: HubLane;
  dateRangeUpper: string;
  eyebrow: string;
  categoryLine: string;
  levelPill: string;
  organiserLine: string;
}

export interface HubFilterState {
  status: string[];
  when: string[];
  registration: string[];
  gender: string[];
  sport: string[];
  type: string[];
  state: string[];
  city: string[];
  month: string[];
  /** Competition level (v1.4.135): values from HUB_LEVEL_OPTIONS. */
  level: string[];
  /** Entry cost (v1.4.135): "Free" | "Paid". */
  cost: string[];
  /** Custom date range (v1.4.135): at most one "YYYY-MM-DD..YYYY-MM-DD"
   * value; events overlapping the range match. */
  dateRange: string[];
  /** International (v1.4.135): at most ["International"]. A SEPARATE
   * condition from state/city — an event matches when its country is
   * recorded and is not India (see isHubInternational). OR'd with the
   * state/city selection inside the location group. */
  international: string[];
  /** Lane (v1.4.159): at most one of "Follow" | "Participate" (see
   * HUB_LANE_OPTIONS). A both-lane card matches BOTH values, so it
   * appears under Follow and under Participate. Empty = All. */
  lane: string[];
}

export interface HubVocabulary {
  sports: string[];
  states: string[];
  cities: string[];
  cityToState: Record<string, string>;
  citiesByState: Record<string, { name: string; count: number }[]>;
}

export const HUB_MONTHS: string[] = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * Years offered by the CALENDAR MONTH year toggle (v1.4.136): the
 * directory covers 2026–27. Only these two are accepted anywhere
 * (URL, localStorage); anything else is ignored and falls back to
 * the default.
 */
export const HUB_MONTH_YEARS: number[] = [2026, 2027];
/** Default year for the month toggle (v1.4.136): the current year. */
export const HUB_DEFAULT_MONTH_YEAR = 2026;

export const HUB_WHEN_OPTIONS: string[] = [
  "Today",
  "Tomorrow",
  "Next 3 days",
  "This week",
  "This weekend",
  "This month",
  "Next month",
];

export const HUB_STATUS_OPTIONS: string[] = [
  "Live",
  "Upcoming",
  "Completed",
  "Not published",
];

export const HUB_REGISTRATION_OPTIONS: string[] = [
  "Open",
  "Closing soon",
  "Closed",
  "Not published",
];

export const HUB_GENDER_OPTIONS: string[] = [
  "Men",
  "Women",
  "Mixed",
  "Open",
  "Girls",
  "Boys and Girls",
];

/**
 * Competition levels offered by the Level filter (v1.4.135): the levels
 * actually present in the directory. National 278, International 101,
 * State 7, Regional 2, Continental 1 (389 events, 27 Nov 2026). No
 * event carries District, Zonal or Mass-Participation, so those are
 * NOT offered — an option matching 0 events would be a dead filter.
 * hubLevelOptions filters this list to the levels present, ordered by
 * count.
 */
export const HUB_LEVEL_OPTIONS: string[] = [
  "National",
  "International",
  "State",
  "Regional",
  "Continental",
];

/** Entry-cost options for the Free/Paid filter (v1.4.135). */
export const HUB_COST_OPTIONS: string[] = ["Free", "Paid"];

/**
 * Closing-soon window in days. This is 7, matching the preview's
 * derive_registration (deadline <= today + 7 days). It is deliberately
 * NOT the site's 8-day window (@shared/events-directory
 * CLOSING_SOON_WINDOW_DAYS = 8), so hub registration labels can differ
 * from the directory's "closing soon" lists for a deadline exactly 8
 * days out.
 */
export const HUB_CLOSING_SOON_DAYS: number = 7;

/* ---------- small date helpers (ISO YYYY-MM-DD, local time) ---------- */

interface DateParts {
  day: number;
  month: number; // 1-12
  year: number;
}

function parseDateParts(s: string | null | undefined): DateParts | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { day, month, year };
}

/** Parse an ISO date string as a local-midnight Date (never UTC). */
function parseLocalDate(s: string): Date | null {
  const p = parseDateParts(s);
  if (!p) return null;
  const d = new Date(p.year, p.month - 1, p.day);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toIsoDate(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDays(dt: Date, n: number): Date {
  const x = new Date(dt);
  x.setDate(x.getDate() + n);
  return x;
}

/** Empty string counts as missing, exactly like the preview's `or` fallbacks. */
function toNull(s: string | null | undefined): string | null {
  return s ? s : null;
}

/* ---------- filters ---------- */

export function emptyHubFilters(): HubFilterState {
  return {
    status: [],
    when: [],
    registration: [],
    gender: [],
    sport: [],
    type: [],
    state: [],
    city: [],
    month: [],
    level: [],
    cost: [],
    dateRange: [],
    international: [],
    lane: [],
  };
}

/**
 * Default filters (v1.4.184 §9): Upcoming + Live (Ongoing) statuses.
 * Applied ONLY when no saved state exists — the restore effect in
 * pages/events.tsx overwrites the initial state with URL params or
 * localStorage when either holds anything, so a returning visitor
 * keeps their own filters. "Live" is the stored value; it displays
 * as "Ongoing" (hubStatusChipLabel, Aman's word). Clear-all still
 * resets to emptyHubFilters(), not to these defaults.
 */
export function defaultHubFilters(): HubFilterState {
  const f = emptyHubFilters();
  f.status = ["Upcoming", "Live"];
  return f;
}

/**
 * Entry-cost class from the inventory's fee string (v1.4.135).
 * "Paid" when a fee is published (present and not "Not published").
 * "Free" ONLY when the fee string states free entry for all entrants
 * (starts with "Free" / "No fee" / "Nil" / a zero amount). The two
 * fee strings mentioning "free" in the directory are conditional on
 * chess titles ("free for GM/WGM", "free for GM/IM/WGM/WIM") — the
 * events themselves charge entry fees, so they are Paid, not Free.
 * A silent fee (null or "Not published") is "Not published", NOT
 * Free: no fee published does not mean free to enter (a closed
 * championship such as the Ranji Trophy has no fee and is not
 * enterable by the public). On the 389-event directory that is Paid
 * 50, Free 0, Not published 339.
 */
export function deriveHubCost(fee: string | null | undefined): HubCost {
  const f = (fee ?? "").trim();
  if (f === "" || f === "Not published") return "Not published";
  // Free ONLY when the string unambiguously states free entry for ALL
  // entrants ("Free", "Free entry for all", "No fee", "Nil", a zero
  // amount). A qualifier restricts it: "free for GM/WGM" is free only
  // for titled players — the event charges entry fees, so it is Paid.
  // "no fee published - entry via ..." says nothing is published, so
  // it is Paid (a fee string exists) rather than Free.
  if (
    /^free(\s+entry)?(\s+for (all|everyone|all entrants))?\s*$/i.test(f) ||
    /^no fee\s*$/i.test(f) ||
    /^nil\s*$/i.test(f) ||
    /^(₹|rs\.?|inr)\s*0(\.00)?\s*$/i.test(f)
  ) {
    return "Free";
  }
  return "Paid";
}

/**
 * The honest green rule (v1.4.159): an event is genuinely enterable
 * when a registration URL is on file, or a fee is published (any fee
 * string other than a silent one — the same "Not published" detection
 * deriveHubCost uses, so a fee that reads "Not published" never
 * counts). An entry path alone never greens a card: hubEventLane also
 * requires the event to be live and labelled participate/both.
 */
export function hubEventEnterable(event: HubEvent): boolean {
  const url = (event.registrationUrl ?? "").trim();
  if (url !== "") return true;
  const cost = event.cost ?? deriveHubCost(event.fee);
  return cost !== "Not published";
}

/**
 * The card's lane (v1.4.159), computed at runtime from the visitor's
 * date (via the already-derived status) + the entry path + the
 * inventory label:
 * - Completed or dateless → "none" (grey, no lane colour).
 * - TBA precision → "none" (v1.4.161): the record carries no published
 *   dates, so its stored window is a placeholder (e.g. a whole-year
 *   window), never a date — it must not wear a lane colour. The one
 *   exception is v-347 (39th National Games 2027), whose 10–30 Mar
 *   2027 window is a published proposal, cross-verified on event/host
 *   via PIB, with the Host State Contract signed (IOA + Meghalaya,
 *   30 May 2026).
 * - Live + labelled "participate" + enterable → "participate" (green).
 * - Live + labelled "both" + enterable → "both" (gold + green).
 * - Everything else live → "follow" (gold): labelled "follow", labelled
 *   participate/both with no entry path on file, or an unlabelled
 *   event. A follow-labelled event with an entry path stays gold —
 *   green means "you can enter it", and the label is what promises
 *   entries, so the label gates the colour.
 */
export function hubEventLane(event: HubEvent): HubLane {
  if (event.status === "Completed" || event.status === "Not published") {
    return "none";
  }
  if (event.datePrecision === "TBA" && event.id !== "v-347") {
    return "none";
  }
  if (!hubEventEnterable(event)) return "follow";
  if (event.laneLabel === "participate") return "participate";
  if (event.laneLabel === "both") return "both";
  return "follow";
}

/** Whether an event's computed lane matches one lane-filter value.
 * "Follow" matches follow + both; "Participate" matches participate +
 * both — so a both-lane card appears under either chip. */
export function hubLaneMatches(event: HubEvent, lane: string): boolean {
  const computed = hubEventLane(event);
  if (lane === "Follow") return computed === "follow" || computed === "both";
  if (lane === "Participate")
    return computed === "participate" || computed === "both";
  return false;
}

/* ---------- derivation (ported from build_events_preview.py) ---------- */

export function deriveHubStatus(
  start: string | null,
  end: string | null,
  today: string,
): HubStatus {
  const s = toNull(start);
  const e = toNull(end);
  if (s && e) {
    if (s <= today && today <= e) return "Live";
    if (s > today) return "Upcoming";
    return "Completed";
  }
  if (s) {
    if (s === today) return "Live";
    if (s > today) return "Upcoming";
    return "Completed";
  }
  if (e) {
    return e < today ? "Completed" : "Live";
  }
  return "Not published";
}

export function deriveHubRegistration(
  effectiveDeadline: string | null,
  today: string,
): HubRegistration {
  const dl = toNull(effectiveDeadline);
  if (!dl) return "Not published";
  if (dl < today) return "Closed";
  const todayDate = parseLocalDate(today);
  // A malformed `today` cannot happen for real callers; fall back to a
  // plain comparison so the function still returns a label.
  const closingSoonThrough =
    todayDate !== null
      ? toIsoDate(addDays(todayDate, HUB_CLOSING_SOON_DAYS))
      : today;
  if (dl <= closingSoonThrough) return "Closing soon";
  return "Open";
}

export function deriveHubGender(
  genderCategory: string | null | undefined,
): string {
  const g = genderCategory ? genderCategory : "Not published";
  return g === "Men and Women" ? "Mixed" : g;
}

export function hubMonthOf(start: string | null): string {
  const p = parseDateParts(start);
  return p ? HUB_MONTHS[p.month - 1] : "Not published";
}

/**
 * Start year of an event (v1.4.136), or null when no start date is
 * published. Derived from the same parse as hubMonthOf.
 */
export function hubStartYearOf(start: string | null): number | null {
  const p = parseDateParts(start);
  return p ? p.year : null;
}

/**
 * Same as the preview's fmt_date: "24–29 November 2026" for a range in
 * one month, "17 December 2026" for a single day, "Dates not published"
 * when there is no start and no end. Ranges use an en-dash (–): no
 * spaces for a same-month range, spaces around it otherwise.
 */
export function formatHubDateRange(
  start: string | null,
  end: string | null,
): string {
  const sd = parseDateParts(start);
  const ed = parseDateParts(end);
  if (!sd && !ed) return "Dates not published";
  if (sd && ed) {
    if (start === end) {
      return `${sd.day} ${HUB_MONTHS[sd.month - 1]} ${sd.year}`;
    }
    if (sd.year === ed.year && sd.month === ed.month) {
      return `${sd.day}–${ed.day} ${HUB_MONTHS[sd.month - 1]} ${sd.year}`;
    }
    if (sd.year === ed.year) {
      return `${sd.day} ${HUB_MONTHS[sd.month - 1]} – ${ed.day} ${HUB_MONTHS[ed.month - 1]} ${sd.year}`;
    }
    return `${sd.day} ${HUB_MONTHS[sd.month - 1]} ${sd.year} – ${ed.day} ${HUB_MONTHS[ed.month - 1]} ${ed.year}`;
  }
  if (sd) {
    return `${sd.day} ${HUB_MONTHS[sd.month - 1]} ${sd.year}`;
  }
  // Only an end date: the preview formats the end date on its own.
  // (ed is non-null here: the both-null case returned above.)
  if (ed) {
    return `${ed.day} ${HUB_MONTHS[ed.month - 1]} ${ed.year}`;
  }
  return "Dates not published";
}

/* ---------- DirectoryPageEvent -> HubEvent ---------- */

/**
 * Place normalisation (v1.4.128 rendered-check fix). The import scripts
 * deliberately write the DB placeholders "Multiple" (multi-venue leagues,
 * and foreign-venue events with no Indian state) and "TBC" (one unpublished
 * city) into the live API rows, while the seed JSONs carry null for the same
 * events — which the preview mapped to "Not published". The site's own
 * shared code agrees these are not places: `hasState` in
 * @shared/events-directory excludes "Multiple" as a state, and its city
 * helper returns null for "Multiple" / "TBC". So the hub maps them to
 * "Not published" too: otherwise the hero would count "Multiple" as a
 * 37th state (the preview and the verified ground truth say 36), the state
 * filter would offer "Multiple" as a state, and cards would read
 * "Multiple, Multiple" where the preview reads "Not published,
 * Not published". Real city/state values pass through untouched.
 */
function toHubPlace(value: string | null | undefined): string {
  const v = (value ?? "").trim();
  if (v === "" || v === "Multiple" || v === "TBC") return "Not published";
  return v;
}

export function mapToHubEvent(ev: DirectoryPageEvent, today: string): HubEvent {
  const start = toNull(ev.start_date);
  const end = toNull(ev.end_date);
  // The effective deadline is the override-corrected deadline the server
  // already carries (falling back to the dataset's own deadline); the
  // extra toNull() calls only turn "" into "no deadline".
  // Note the site's DirectoryPageEvent type narrows gender_category to
  // Open | Men | Women | Mixed | null, but the seeded inventory also
  // carries "Girls", "Boys and Girls" and "Men and Women" — pass the raw
  // value through so those survive (deriveHubGender maps only
  // "Men and Women" -> "Mixed").
  const effectiveDeadline =
    toNull(ev.effective_registration_deadline) ??
    toNull(ev.registration_deadline);
  return {
    id: ev.event_id,
    name: ev.event_name,
    sport: ev.sport,
    city: toHubPlace(ev.city),
    state: toHubPlace(ev.state_or_union_territory),
    country: toNull(ev.country),
    gender: deriveHubGender(ev.gender_category as string | null | undefined),
    status: deriveHubStatus(start, end, today),
    registration: deriveHubRegistration(effectiveDeadline, today),
    month: hubMonthOf(start),
    date: formatHubDateRange(start, end),
    start,
    end,
    type: ev.event_type ? ev.event_type : "Not published",
    deadline: effectiveDeadline,
    competition_level: toNull(ev.competition_level),
    age_category: toNull(ev.age_category),
    organizer: toNull(ev.organizer),
    fee: toNull(ev.price_or_registration_fee),
    cost: deriveHubCost(ev.price_or_registration_fee),
    registrationUrl: toNull(ev.registration_url),
    laneLabel: ev.follow_or_participate ?? null,
    datePrecision: ev.date_precision ?? null,
    ...(toNull(ev.district) ? { district: toNull(ev.district) } : {}),
    ...(normalizeCityTier(ev.city_tier) ? { cityTier: normalizeCityTier(ev.city_tier) } : {}),
    ...(toNull(ev.prize_pool) ? { prizePool: toNull(ev.prize_pool) } : {}),
    ...(toNull(ev.watch_url) ? { watchUrl: toNull(ev.watch_url) } : {}),
    ...(toNull(ev.eligibility) ? { eligibility: toNull(ev.eligibility) } : {}),
    // Venue coordinates pass through as published; the runtime value is
    // null when unpublished (the type says number, the JSON says null).
    // v1.4.189 (#16): a 0 is unpublished too — the API returns null
    // for coordinate-less rows, but a stale or hand-built payload can
    // still carry 0,0, and 0,0 is a real place (the Gulf of Guinea),
    // not "no coordinates". Normalise either half being 0, null or
    // non-finite to a null pair, so no consumer can ever plot a
    // coordinate-less event — the map resolver's venue tier then
    // falls back to the city/state lookups, and a location-less event
    // stays unplotted. Real coordinates pass through untouched.
    latitude:
      typeof ev.latitude === "number" && Number.isFinite(ev.latitude) && ev.latitude !== 0 &&
      typeof ev.longitude === "number" && Number.isFinite(ev.longitude) && ev.longitude !== 0
        ? ev.latitude
        : null,
    longitude:
      typeof ev.latitude === "number" && Number.isFinite(ev.latitude) && ev.latitude !== 0 &&
      typeof ev.longitude === "number" && Number.isFinite(ev.longitude) && ev.longitude !== 0
        ? ev.longitude
        : null,
    // Coordinate provenance (v1.4.141): the map's tier-1 gate reads it.
    coordinate_source:
      ev.coordinate_source === "venue" || ev.coordinate_source === "city"
        ? ev.coordinate_source
        : null,
  };
}

/* ---------- vocabulary (ported from build_events_preview.py) ---------- */

export function buildHubVocabulary(events: HubEvent[]): HubVocabulary {
  const sports = [...new Set(events.map((e) => e.sport))].sort();

  const stateSet = new Set(events.map((e) => e.state));
  // "Not published" last if present (the preview's STATES list excluded
  // it entirely and added it as a separate select option; the contract
  // keeps it in the list, last).
  const states = [...stateSet]
    .filter((s) => s !== "Not published")
    .sort();
  if (stateSet.has("Not published")) states.push("Not published");

  // Cities exclude "Not published", as in the preview (its cities list
  // is the keys of city_to_state, which only ever holds real cities).
  const cities = [
    ...new Set(
      events.map((e) => e.city).filter((c) => c !== "Not published"),
    ),
  ].sort();

  // First occurrence wins for a city's state. (The preview's build
  // script assigned in order, i.e. last wins; the contract pins first
  // wins. In the real inventory a city name maps to one state, so the
  // two agree there; they differ only for a city name reused across
  // states.)
  const cityToState: Record<string, string> = {};
  for (const e of events) {
    if (e.city === "Not published") continue;
    if (!(e.city in cityToState)) cityToState[e.city] = e.state;
  }

  // Per-state city lists, sorted by name, with each city's event count
  // within that state. (The preview counted a city globally; per-state
  // counts agree whenever a city belongs to one state, as in the real
  // inventory.)
  const countsByState = new Map<string, Map<string, number>>();
  for (const e of events) {
    if (e.city === "Not published") continue;
    let byCity = countsByState.get(e.state);
    if (!byCity) {
      byCity = new Map<string, number>();
      countsByState.set(e.state, byCity);
    }
    byCity.set(e.city, (byCity.get(e.city) ?? 0) + 1);
  }
  const citiesByState: Record<string, { name: string; count: number }[]> =
    {};
  for (const st of states) {
    const byCity = countsByState.get(st);
    citiesByState[st] = byCity
      ? [...byCity.entries()]
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      : [];
  }

  return { sports, states, cities, cityToState, citiesByState };
}

/* ---------- sports carousel (v1.4.135) ---------- */

/** Sports per carousel page (v1.4.135). */
export const HUB_SPORT_PAGE_SIZE = 8;

/** One sport row in the sports filter, with its DIRECTORY count. */
export interface HubSportRow {
  name: string;
  count: number;
}

/**
 * All sports ranked by directory count descending, name ascending on
 * ties (the same tiebreak as computeHubInsights), in pages of 8.
 * Page 1 is the Popular top 8 (Cricket 30, Athletics 29, Chess 20,
 * Football 18, Running 17, Badminton 13, Hockey 13, Tennis 11); page
 * 2 is ranks 9–16 (Wrestling 10, Basketball 9, Boxing 9, Handball 9,
 * Shooting 9, Archery 8, Cycling 8, Kabaddi 8); the last of 11 pages
 * holds 2 sports. The ranking is computed live from the directory
 * counts, never hardcoded; the count DISPLAYED on each row is the live
 * facet count (hubSportFacetCounts), computed separately. This replaces
 * the v1.4.133 Popular/Main/Other partition (HUB_POPULAR_SPORTS,
 * hubSportFilterSections) and the A–Z letter groups
 * (hubSportLetterGroups) — both deleted as dead code: the carousel is
 * count-ordered, not alphabetical, and there is no "Other sports"
 * collapse any more.
 */
export function hubSportRankPages(
  countsBySport: Map<string, number>,
  pageSize: number = HUB_SPORT_PAGE_SIZE,
): HubSportRow[][] {
  const ranked = [...countsBySport.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const pages: HubSportRow[][] = [];
  for (let i = 0; i < ranked.length; i += pageSize) {
    pages.push(ranked.slice(i, i + pageSize));
  }
  return pages;
}

/**
 * Facet counts for the sports filter: each sport's count within the
 * set filtered by every dimension EXCEPT sport. Toggling a sport
 * therefore never zeroes the other rows, and a sport narrowed to 0
 * by another filter (a state, a month) reads 0 — the page greys that
 * row out instead of hiding it.
 */
export function hubFacetCounts(
  events: HubEvent[],
  filters: HubFilterState,
  today: string,
  exclude: keyof HubFilterState,
  pick: (e: HubEvent) => string,
  monthYear: number = HUB_DEFAULT_MONTH_YEAR,
): Map<string, number> {
  const without: HubFilterState = { ...filters, [exclude]: [] };
  const facet = filterHubEvents(events, without, today, monthYear);
  const counts = new Map<string, number>();
  for (const e of facet) {
    const v = pick(e);
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return counts;
}

export function hubSportFacetCounts(
  events: HubEvent[],
  filters: HubFilterState,
  today: string,
  monthYear: number = HUB_DEFAULT_MONTH_YEAR,
): Map<string, number> {
  return hubFacetCounts(events, filters, today, "sport", (e) => e.sport, monthYear);
}

/** Facet counts for the Level section (every dimension except level). */
export function hubLevelFacetCounts(
  events: HubEvent[],
  filters: HubFilterState,
  today: string,
  monthYear: number = HUB_DEFAULT_MONTH_YEAR,
): Map<string, number> {
  return hubFacetCounts(
    events,
    filters,
    today,
    "level",
    (e) => e.competition_level ?? "Not published",
    monthYear,
  );
}

/** Facet counts for the Free/Paid section (every dimension except cost). */
export function hubCostFacetCounts(
  events: HubEvent[],
  filters: HubFilterState,
  today: string,
  monthYear: number = HUB_DEFAULT_MONTH_YEAR,
): Map<string, number> {
  return hubFacetCounts(
    events,
    filters,
    today,
    "cost",
    (e) => e.cost ?? "Not published",
    monthYear,
  );
}

/**
 * Lane facet counts (v1.4.159): each lane's count within the set
 * filtered by every dimension EXCEPT lane. A both-lane card counts
 * under BOTH Follow and Participate, so the two numbers sum to more
 * than `all` whenever both-lane cards are present. `all` is the facet
 * set size (the All chip's count). Computed live from the directory,
 * never hardcoded.
 */
export function hubLaneFacetCounts(
  events: HubEvent[],
  filters: HubFilterState,
  today: string,
  monthYear: number = HUB_DEFAULT_MONTH_YEAR,
): { all: number; follow: number; participate: number } {
  const without: HubFilterState = { ...filters, lane: [] };
  const facet = filterHubEvents(events, without, today, monthYear);
  let follow = 0;
  let participate = 0;
  for (const e of facet) {
    const lane = hubEventLane(e);
    if (lane === "follow" || lane === "both") follow += 1;
    if (lane === "participate" || lane === "both") participate += 1;
  }
  return { all: facet.length, follow, participate };
}

/**
 * Facet counts for the CALENDAR MONTH chips (v1.4.136): each month's
 * count within the set filtered by every dimension EXCEPT month, but
 * restricted to events STARTING in the selected year. The year
 * restriction cannot come from filterHubEvents — excluding the month
 * dimension also vacates the year qualification baked into the month
 * clause — so it is applied here, after the facet set is built. A
 * month with 0 events in the selected year is absent from the map:
 * callers read it as 0 and grey the chip out. On the 389-event
 * directory as served (the import's documented month windows give
 * the 6 dateless events served starts) the 2026 counts are Jan 43,
 * Feb 39, Mar 48, Apr 25, May 13, Jun 12, Jul 10, Aug 11, Sep 20,
 * Oct 32, Nov 45, Dec 34 (332 total) and the 2027 counts are Jan 13,
 * Feb 2, Mar 4, Apr 4, May 3, Jun 6, Jul 3, Aug 3, Sep 7, Oct 6,
 * Nov 0, Dec 1 (52 total); the 5 events starting in 2025 fall in
 * neither year (332 + 52 + 5 = 389).
 */
export function hubMonthFacetCounts(
  events: HubEvent[],
  filters: HubFilterState,
  today: string,
  monthYear: number = HUB_DEFAULT_MONTH_YEAR,
): Map<string, number> {
  const without: HubFilterState = { ...filters, month: [] };
  const facet = filterHubEvents(events, without, today, monthYear);
  const counts = new Map<string, number>();
  for (const e of facet) {
    if (hubStartYearOf(e.start) !== monthYear) continue;
    counts.set(e.month, (counts.get(e.month) ?? 0) + 1);
  }
  return counts;
}

/**
 * Events per start year (v1.4.136): the counts shown on the year
 * toggle itself. Computed live from the directory, never hardcoded.
 * Events with no start date are skipped; a year outside the toggle
 * (2025) is counted in the map but never displayed.
 */
export function hubMonthYearCounts(events: HubEvent[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const e of events) {
    const y = hubStartYearOf(e.start);
    if (y === null) continue;
    counts.set(y, (counts.get(y) ?? 0) + 1);
  }
  return counts;
}

/**
 * Whether an event is international (v1.4.135): its country is
 * recorded and is not India. No country recorded counts as Indian
 * (the state explorer's convention, as in hubHeroMeta). On the
 * 389-event directory that is 33 events across 25 countries/regions.
 */
export function isHubInternational(event: HubEvent): boolean {
  return event.country != null && event.country !== "India";
}

/**
 * Facet count for the International option (v1.4.135): how many
 * international events exist under the current filters, EXCLUDING the
 * whole location group (state, city, international) — the option is
 * OR'd with the state/city selection, so a selected state must not
 * zero it. With a sport selected it reads how many international
 * events of that sport exist.
 */
export function hubInternationalFacetCount(
  events: HubEvent[],
  filters: HubFilterState,
  today: string,
  monthYear: number = HUB_DEFAULT_MONTH_YEAR,
): number {
  const withoutLocation: HubFilterState = {
    ...filters,
    state: [],
    city: [],
    international: [],
  };
  return filterHubEvents(events, withoutLocation, today, monthYear).filter(
    isHubInternational,
  ).length;
}

/**
 * Level options for the Level filter (v1.4.135): the levels actually
 * present in the directory, by count.
 */
export function hubLevelOptions(
  events: HubEvent[],
): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const e of events) {
    const level = e.competition_level ?? "Not published";
    if (level === "Not published") continue;
    counts.set(level, (counts.get(level) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * Cost options for the Free/Paid filter (v1.4.135): directory counts
 * for Free and Paid. On the 389-event directory that is Free 0, Paid
 * 50 (see deriveHubCost).
 */
export function hubCostOptions(
  events: HubEvent[],
): { name: string; count: number }[] {
  let free = 0;
  let paid = 0;
  for (const e of events) {
    if (e.cost === "Free") free++;
    else if (e.cost === "Paid") paid++;
  }
  return [
    { name: "Free", count: free },
    { name: "Paid", count: paid },
  ];
}

/**
 * Case-insensitive substring match for the sports search box. An empty
 * query matches everything.
 */
export function hubSportNameMatches(sport: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  return q === "" || sport.toLowerCase().includes(q);
}

/* ---------- "when" windows (ported from the preview's JS) ---------- */

export function whenWindow(label: string, today: string): [Date, Date] | null {
  const t = parseLocalDate(today);
  if (t === null) return null;
  if (label === "Today") return [t, t];
  if (label === "Tomorrow") return [addDays(t, 1), addDays(t, 1)];
  if (label === "Next 3 days") return [t, addDays(t, 3)];
  if (label === "This week") return [t, addDays(t, 6)];
  if (label === "This weekend") {
    const toSat = (6 - t.getDay() + 7) % 7;
    const sat = addDays(t, toSat);
    return [sat, addDays(sat, 1)];
  }
  if (label === "This month") {
    return [
      new Date(t.getFullYear(), t.getMonth(), 1),
      new Date(t.getFullYear(), t.getMonth() + 1, 0),
    ];
  }
  if (label === "Next month") {
    return [
      new Date(t.getFullYear(), t.getMonth() + 1, 1),
      new Date(t.getFullYear(), t.getMonth() + 2, 0),
    ];
  }
  return null;
}

export function hubEventOverlaps(ev: HubEvent, ws: Date, we: Date): boolean {
  const s = parseLocalDate(ev.start ?? "");
  if (!s) return false;
  const en = parseLocalDate(ev.end ?? "") ?? s;
  return s <= we && en >= ws;
}

/**
 * A custom date-range filter value is "YYYY-MM-DD..YYYY-MM-DD" (at
 * most one in filters.dateRange). True when the event overlaps the
 * range; a malformed value matches nothing.
 */
export function hubDateRangeOverlaps(ev: HubEvent, value: string): boolean {
  const [s, e] = value.split("..");
  const ws = parseLocalDate(s);
  if (!ws) return false;
  const we = e ? parseLocalDate(e) ?? ws : ws;
  return hubEventOverlaps(ev, ws, we);
}

/**
 * Display label for a date-range filter value: "12–20 Dec 2026"
 * (same formatting as formatHubDateRange). Falls back to the raw
 * value when it cannot be parsed.
 */
export function hubDateRangeLabel(value: string): string {
  const [s, e] = value.split("..");
  if (!s) return value;
  const label = formatHubDateRange(s || null, e || null);
  return label === "Dates not published" ? value : label;
}

/* ---------- natural-language query parsing (ported from parseQuery) ---------- */

function phraseIn(phrase: string, text: string): boolean {
  const esc = phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${esc}\\b`).test(text);
}

function dedupe<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

export function parseHubQuery(q: string, vocab: HubVocabulary): HubFilterState {
  const text = ` ${q.toLowerCase()} `;
  const out = emptyHubFilters();

  /* sport: longest name first, so "ball badminton" wins over "badminton" */
  const sportsByLen = [...vocab.sports].sort((a, b) => b.length - a.length);
  for (const s of sportsByLen) {
    if (phraseIn(s, text)) {
      out.sport.push(s);
      break;
    }
  }

  /* state: longest name first ("tamil nadu" over "nadu"). "Not published"
     is not a matchable state — the preview's STATES list never contained
     it, so a query saying "not published" must not land in state. */
  const statesByLen = [...vocab.states]
    .filter((s) => s !== "Not published")
    .sort((a, b) => b.length - a.length);
  let matchedState: string | null = null;
  for (const s of statesByLen) {
    if (phraseIn(s, text)) {
      out.state.push(s);
      matchedState = s;
      break;
    }
  }

  /* city: longest name first; a matched city also sets its state */
  const citiesByLen = [...vocab.cities].sort((a, b) => b.length - a.length);
  for (const c of citiesByLen) {
    if (c.toLowerCase() === (matchedState ?? "").toLowerCase()) continue; /* "Delhi" is a state first */
    if (phraseIn(c, text)) {
      out.city.push(c);
      const st = vocab.cityToState[c];
      if (st && !out.state.includes(st)) out.state.push(st);
      break;
    }
  }

  /* gender: "women" covers Women + Girls; "men and women" means Mixed */
  const hasWomen = phraseIn("women", text) || phraseIn("women's", text);
  const hasMen = phraseIn("men", text) || phraseIn("men's", text);
  if (hasWomen && hasMen) {
    out.gender.push("Mixed");
  } else {
    if (hasWomen) {
      out.gender.push("Women");
      out.gender.push("Girls");
    }
    if (hasMen) {
      out.gender.push("Men");
    }
  }
  if (phraseIn("mixed", text)) out.gender.push("Mixed");
  if (phraseIn("girls", text) && !out.gender.includes("Girls")) {
    out.gender.push("Girls");
  }
  if (phraseIn("boys", text)) out.gender.push("Boys and Girls");

  /* status */
  if (phraseIn("live", text)) out.status.push("Live");
  if (phraseIn("upcoming", text)) out.status.push("Upcoming");
  if (phraseIn("completed", text) || phraseIn("finished", text)) {
    out.status.push("Completed");
  }

  /* registration: "open" means registration Open unless it is an open category */
  if (phraseIn("closing soon", text)) out.registration.push("Closing soon");
  else if (phraseIn("closed", text)) out.registration.push("Closed");
  else if (phraseIn("open", text)) {
    if (phraseIn("category", text)) out.gender.push("Open");
    else out.registration.push("Open");
  }

  /* time words */
  if (phraseIn("this weekend", text)) out.when.push("This weekend");
  if (phraseIn("next 3 days", text) || phraseIn("next three days", text)) {
    out.when.push("Next 3 days");
  }
  if (phraseIn("this week", text)) out.when.push("This week");
  if (phraseIn("tomorrow", text)) out.when.push("Tomorrow");
  if (phraseIn("today", text)) out.when.push("Today");
  if (phraseIn("this month", text)) out.when.push("This month");
  if (phraseIn("next month", text)) out.when.push("Next month");

  /* explicit month names (full or 3-letter) */
  for (const m of HUB_MONTHS) {
    if (phraseIn(m, text) || phraseIn(m.slice(0, 3), text)) {
      out.month.push(m);
    }
  }

  /* event type: trials */
  if (phraseIn("trial", text) || phraseIn("trials", text)) {
    out.type.push("Selection trials");
  }

  /* de-duplicate */
  (Object.keys(out) as (keyof HubFilterState)[]).forEach((k) => {
    out[k] = dedupe(out[k]);
  });
  return out;
}

/* ---------- filtering (ported from the preview's render() filter) ---------- */

export function filterHubEvents(
  events: HubEvent[],
  filters: HubFilterState,
  today: string,
  monthYear: number = HUB_DEFAULT_MONTH_YEAR,
): HubEvent[] {
  return events.filter(
    (e) =>
      (filters.status.length === 0 || filters.status.includes(e.status)) &&
      (filters.registration.length === 0 ||
        filters.registration.includes(e.registration)) &&
      (filters.gender.length === 0 || filters.gender.includes(e.gender)) &&
      (filters.sport.length === 0 || filters.sport.includes(e.sport)) &&
      (filters.type.length === 0 ||
        filters.type.some((v) =>
          e.type.toLowerCase().includes(v.toLowerCase()),
        )) &&
      (filters.when.length === 0 ||
        filters.when.some((v) => {
          const w = whenWindow(v, today);
          return w !== null && hubEventOverlaps(e, w[0], w[1]);
        })) &&
      /* Location group (v1.4.135): state AND city narrow together, and
         International is OR'd with them — an event matches when its
         state/city is selected OR it is international and
         "International" is selected. No location selection matches all.
         (The state/city branch must only apply when a state or city is
         actually selected — otherwise it would match everything and
         swallow the International condition.) */
      ((filters.state.length === 0 &&
        filters.city.length === 0 &&
        filters.international.length === 0) ||
        ((filters.state.length > 0 || filters.city.length > 0) &&
          (filters.state.length === 0 ||
            filters.state.includes(e.state)) &&
          (filters.city.length === 0 ||
            filters.city.includes(e.city))) ||
        (filters.international.includes("International") &&
          isHubInternational(e))) &&
      /* Month + year (v1.4.136): the year toggle QUALIFIES the month
         selection — an event matches when it starts in that month IN
         that year. The year ALONE (no month selected) applies no
         filter: the clause is true whenever the month list is empty. */
      (filters.month.length === 0 ||
        (filters.month.includes(e.month) &&
          hubStartYearOf(e.start) === monthYear)) &&
      (filters.level.length === 0 ||
        filters.level.includes(e.competition_level ?? "Not published")) &&
      (filters.cost.length === 0 ||
        filters.cost.includes(e.cost ?? "Not published")) &&
      (filters.dateRange.length === 0 ||
        filters.dateRange.some((v) => hubDateRangeOverlaps(e, v))) &&
      /* Lane (v1.4.159): a both-lane card matches both Follow and
         Participate, so it appears under either chip. */
      (filters.lane.length === 0 ||
        filters.lane.some((v) => hubLaneMatches(e, v))),
  );
}

/* ---------- sport colour + initials (ported from the preview's JS) ---------- */

const SPORT_COLORS = [
  "#e8a83e",
  "#38bd91",
  "#5b8def",
  "#b07fe8",
  "#e87a5b",
  "#4ec9d8",
  "#d8e05b",
  "#e88bb0",
  "#8fb573",
  "#d08a4e",
];

export function sportColor(sport: string): string {
  let h = 0;
  for (let i = 0; i < sport.length; i++) {
    h = (h * 31 + sport.charCodeAt(i)) >>> 0;
  }
  return SPORT_COLORS[h % SPORT_COLORS.length];
}

export function sportInitials(sport: string): string {
  const words = sport
    .split(/[\s\-()]+/)
    .filter((w) => w && w.toLowerCase() !== "and");
  return words.slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
}

/* ---------- insights + hero meta (ported from renderInsights / renderHeroMeta) ---------- */

export function computeHubInsights(
  events: HubEvent[],
  today: string,
): { total: number; live: number; week: number; top: [string, number][] } {
  const total = events.length;
  const live = events.filter((e) => e.status === "Live").length;
  const weekWindow = whenWindow("This week", today);
  const week =
    weekWindow === null
      ? 0
      : events.filter((e) => hubEventOverlaps(e, weekWindow[0], weekWindow[1]))
          .length;
  const counts: Record<string, number> = {};
  for (const e of events) {
    counts[e.sport] = (counts[e.sport] ?? 0) + 1;
  }
  // The preview sorted by count only (stable sort, so ties kept
  // first-seen order); the contract pins count desc then name asc.
  const top: [string, number][] = (Object.entries(counts) as [string, number][])
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, 3);
  return { total, live, week, top };
}

export function hubHeroMeta(events: HubEvent[]): {
  total: number;
  sports: number;
  states: number;
} {
  // States & UTs: INDIAN only (v1.4.132 — Aman spotted the hero reading
  // 37). A foreign host region is not an Indian state/UT: an event
  // whose country is recorded and is not India (Chungcheong, South
  // Korea — the FISU Games 2027, v-366, the only non-Indian state value
  // in the directory) does not count. No country recorded counts as
  // Indian (the state explorer's convention). On the 389-event
  // directory that is 36 (28 states + 8 UTs).
  const states = new Set<string>();
  for (const e of events) {
    if (e.state === "Not published") continue;
    if (e.country && e.country !== "India") continue;
    states.add(e.state);
  }
  return {
    total: events.length,
    sports: new Set(events.map((e) => e.sport)).size,
    states: states.size,
  };
}

/* ---------- relevance ranking + sorts (extension A) ---------- */

/**
 * Weight of each intent dimension in the relevance score. Exact /
 * primary matches score more than partial ones: a sport match (10)
 * outweighs a city (8), which outweighs gender / state / time (5),
 * which outweigh status / registration / month (4); a type match is a
 * substring match, so it scores least (3).
 */
const HUB_RELEVANCE_WEIGHTS: Record<keyof HubFilterState, number> = {
  sport: 10,
  city: 8,
  gender: 5,
  state: 5,
  when: 5,
  dateRange: 5,
  international: 5,
  status: 4,
  registration: 4,
  month: 4,
  level: 4,
  type: 3,
  cost: 3,
  lane: 4,
};

function hubFilterHasIntent(f: HubFilterState): boolean {
  return (Object.keys(f) as (keyof HubFilterState)[]).some(
    (k) => f[k].length > 0,
  );
}

/**
 * Whether an event matches one intent dimension. Most dimensions are
 * exact list membership; `type` is a case-insensitive substring match
 * (as in filterHubEvents); `when` has no `today` parameter here, so it
 * is scored by proxy — an event that is Live or Upcoming can fall
 * inside a today-anchored window (Today / Tomorrow / Next 3 days /
 * This week / This weekend), a Completed event cannot. That is a
 * ranking approximation only: filterHubEvents enforces the exact
 * window, so every event reaching the relevance sort already overlaps
 * it when a `when` filter is active.
 */
function hubDimensionMatches(
  event: HubEvent,
  key: keyof HubFilterState,
  values: string[],
): boolean {
  switch (key) {
    case "status":
      return values.includes(event.status);
    case "registration":
      return values.includes(event.registration);
    case "gender":
      return values.includes(event.gender);
    case "sport":
      return values.includes(event.sport);
    case "type":
      return values.some((v) =>
        event.type.toLowerCase().includes(v.toLowerCase()),
      );
    case "when":
      return event.status === "Live" || event.status === "Upcoming";
    case "state":
      return values.includes(event.state);
    case "city":
      return values.includes(event.city);
    case "month":
      return values.includes(event.month);
    case "level":
      return values.includes(event.competition_level ?? "Not published");
    case "cost":
      return values.includes(event.cost ?? "Not published");
    case "lane":
      return values.some((v) => hubLaneMatches(event, v));
    case "dateRange":
      return values.some((v) => hubDateRangeOverlaps(event, v));
    case "international":
      return isHubInternational(event);
  }
}

/**
 * Score how many of the query's intent dimensions an event matches.
 * Dimensions parsed from the query score at their full weight; a
 * dimension the user added only as a graphical filter (present in
 * `filterState` but absent from `parsedQuery`) adds 1 when matched, so
 * refinements nudge the ranking without outscoring query intent. A
 * query with no parsed intent scores 0 for every event.
 */
export function scoreHubRelevance(
  event: HubEvent,
  parsedQuery: HubFilterState,
  filterState: HubFilterState,
): number {
  if (!hubFilterHasIntent(parsedQuery)) return 0;
  let score = 0;
  for (const key of Object.keys(parsedQuery) as (keyof HubFilterState)[]) {
    if (parsedQuery[key].length > 0) {
      if (hubDimensionMatches(event, key, parsedQuery[key])) {
        score += HUB_RELEVANCE_WEIGHTS[key];
      }
    } else if (filterState[key].length > 0) {
      if (hubDimensionMatches(event, key, filterState[key])) {
        score += 1;
      }
    }
  }
  return score;
}

/** Earliest start date first; events with no dates last; name breaks ties. */
function compareHubStart(a: HubEvent, b: HubEvent): number {
  if (a.start === b.start) {
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  }
  if (a.start === null) return 1;
  if (b.start === null) return -1;
  return a.start < b.start ? -1 : 1;
}

export function sortHubEvents(
  events: HubEvent[],
  sort: HubSort,
  opts: HubSortOptions = {},
): HubEvent[] {
  const sorted = [...events];
  switch (sort) {
    case "date":
      sorted.sort(compareHubStart);
      return sorted;
    case "popularity": {
      const counts = opts.counts ?? {};
      const entry = (id: string): { following: number; going: number } =>
        counts[id] ?? { following: 0, going: 0 };
      sorted.sort((a, b) => {
        const ca = entry(a.id);
        const cb = entry(b.id);
        if (cb.following !== ca.following) return cb.following - ca.following;
        if (cb.going !== ca.going) return cb.going - ca.going;
        return compareHubStart(a, b);
      });
      return sorted;
    }
    case "deadline":
      sorted.sort((a, b) => {
        const da = a.deadline ?? null;
        const db = b.deadline ?? null;
        if (da === null && db === null) return compareHubStart(a, b);
        if (da === null) return 1;
        if (db === null) return -1;
        if (da !== db) return da < db ? -1 : 1;
        return compareHubStart(a, b);
      });
      return sorted;
    case "relevance": {
      const parsed = opts.parsedQuery ?? emptyHubFilters();
      const filters = opts.filters ?? emptyHubFilters();
      const scores = new Map<HubEvent, number>();
      for (const e of sorted) {
        scores.set(e, scoreHubRelevance(e, parsed, filters));
      }
      sorted.sort(
        (a, b) =>
          (scores.get(b) ?? 0) - (scores.get(a) ?? 0) || compareHubStart(a, b),
      );
      return sorted;
    }
  }
}

/**
 * Default sort: 'relevance' when a search query is active (non-empty
 * after trimming), 'date' when browsing with no query. An explicit
 * user-chosen sort always wins over the default.
 */
export function resolveHubSort(
  query: string,
  explicitSort: HubSort | null,
): HubSort {
  if (explicitSort) return explicitSort;
  return query.trim() !== "" ? "relevance" : "date";
}

/* ---------- pagination (v1.4.132) ----------
 *
 * The card list shows 20 events per page in every view (Discover,
 * Calendar, Map — wherever cards are shown). The map pins and the
 * calendar month grid are NOT paginated: they visualise the full
 * filtered set. Only the card list is sliced, always from the same
 * filtered + sorted `visible` list, so page 1 is the first 20 in sort
 * order, page 2 the next 20, with no repeats and no gaps. The page
 * resets to 1 whenever the query, a filter or the sort changes; the
 * page is shared across views, so switching views keeps it. */

export const HUB_PAGE_SIZE = 20;

export interface HubPage<T> {
  /** The 20 (or fewer) items on this page, in list order. */
  items: T[];
  /** The page actually rendered (clamped into range). */
  page: number;
  totalPages: number;
  total: number;
  /** 1-based "Showing X–Y of Z" range; 0–0 when the list is empty. */
  start: number;
  end: number;
}

export function paginateHubEvents<T>(
  events: T[],
  page: number,
  pageSize: number = HUB_PAGE_SIZE,
): HubPage<T> {
  const total = events.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const from = (safePage - 1) * pageSize;
  return {
    items: events.slice(from, from + pageSize),
    page: safePage,
    totalPages,
    total,
    start: total === 0 ? 0 : from + 1,
    end: Math.min(total, from + pageSize),
  };
}

/**
 * Page-number buttons for the pagination control: always the first and
 * last page, the current page ± 1, and an ellipsis where pages are
 * skipped — so 20 pages never render as 20 buttons on a phone.
 * Returns numbers and "…" markers in display order.
 */
export function hubPageWindow(
  page: number,
  totalPages: number,
): (number | "…")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const window = new Set<number>([1, totalPages, page - 1, page, page + 1]);
  const pages = [...window].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  for (let i = 0; i < pages.length; i++) {
    if (i > 0 && pages[i] > pages[i - 1] + 1) out.push("…");
    out.push(pages[i]);
  }
  return out;
}

/* ---------- empty-state suggestion (v1.4.135) ---------- */

export interface HubRelaxSuggestion {
  key: keyof HubFilterState;
  value: string;
  /** Display label for the suggestion ("Remove Chess to see 12 events"). */
  label: string;
  /** Events that would match if this one filter value were removed. */
  count: number;
}

/**
 * Which single filter value to relax when a combination returns 0
 * events: test removing each active value and pick the removal that
 * restores the most events. Ties break by the filter added most
 * recently (addedOrder lists "key:value", most recent last; values
 * absent from it sort before any listed value). Returns null when no
 * filter is active. The count is computed from the live data, never
 * invented — the page only shows the suggestion when count > 0.
 */
export function hubRelaxSuggestion(
  filters: HubFilterState,
  events: HubEvent[],
  today: string,
  addedOrder: string[] = [],
  monthYear: number = HUB_DEFAULT_MONTH_YEAR,
): HubRelaxSuggestion | null {
  let best: HubRelaxSuggestion | null = null;
  let bestOrder = -1;
  for (const key of Object.keys(filters) as (keyof HubFilterState)[]) {
    for (const value of filters[key]) {
      const relaxed: HubFilterState = {
        ...filters,
        [key]: filters[key].filter((v) => v !== value),
      };
      const count = filterHubEvents(events, relaxed, today, monthYear).length;
      const order = addedOrder.lastIndexOf(`${key}:${value}`);
      /* A month reads with its year ("Remove January 2026 to see
         33 events") — the year is the qualifier, the month is the
         removable value. */
      const label =
        key === "dateRange"
          ? hubDateRangeLabel(value)
          : key === "month"
            ? `${value} ${monthYear}`
            : value;
      if (
        best === null ||
        count > best.count ||
        (count === best.count && order > bestOrder)
      ) {
        best = { key, value, label, count };
        bestOrder = order;
      }
    }
  }
  return best;
}

/* ---------- persistence: URL params + localStorage (v1.4.135) ---------- */

/** localStorage key for the mirrored filter state. */
export const HUB_FILTERS_STORAGE_KEY = "eh-hub-filters";

export interface HubPersistedState {
  filters: HubFilterState;
  query: string;
  sort: HubSort | null;
  view: "discover" | "calendar" | "map";
  /** Year qualifying the month selection (v1.4.136). Always 2026 or
   * 2027; invalid or absent values restore as the default. */
  monthYear: number;
}

const HUB_FILTER_PARAM_KEYS: (keyof HubFilterState)[] = [
  "status",
  "when",
  "registration",
  "gender",
  "sport",
  "type",
  "state",
  "city",
  "month",
  "level",
  "cost",
  "dateRange",
  "international",
  "lane",
];

/** Serialise the filter state (+ query, sort, view) to URL params. */
export function hubFiltersToParams(
  filters: HubFilterState,
  opts: { query?: string; sort?: HubSort | null; view?: string; monthYear?: number } = {},
): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of HUB_FILTER_PARAM_KEYS) {
    if (filters[key].length > 0) params.set(key, filters[key].join(","));
  }
  /* The month year (v1.4.136) is written only when it matters: a
     month is selected (the year qualifies the month, so a shared link
     must carry it) or the year is not the default (the toggle position
     itself is persisted). The default, unfiltered state writes
     nothing. */
  const monthYear = opts.monthYear ?? HUB_DEFAULT_MONTH_YEAR;
  if (filters.month.length > 0 || monthYear !== HUB_DEFAULT_MONTH_YEAR) {
    params.set("monthYear", String(monthYear));
  }
  if (opts.query?.trim()) params.set("q", opts.query.trim());
  if (opts.sort) params.set("sort", opts.sort);
  if (opts.view && opts.view !== "discover") params.set("view", opts.view);
  return params;
}

/** Parse a query string back into filter state, validating every value
 * against the live vocabulary (sports, states, cities) and the known
 * option lists. Anything invalid is dropped, never applied. */
export function hubFiltersFromParams(
  search: string,
  vocab: HubVocabulary,
): HubPersistedState {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const filters = emptyHubFilters();
  const allowed: Record<keyof HubFilterState, (v: string) => boolean> = {
    status: (v) => HUB_STATUS_OPTIONS.includes(v),
    when: (v) => HUB_WHEN_OPTIONS.includes(v),
    registration: (v) => HUB_REGISTRATION_OPTIONS.includes(v),
    gender: (v) => HUB_GENDER_OPTIONS.includes(v),
    sport: (v) => vocab.sports.includes(v),
    type: (v) => v.length > 0,
    state: (v) => vocab.states.includes(v),
    city: (v) => vocab.cities.includes(v),
    month: (v) => HUB_MONTHS.includes(v),
    level: (v) => HUB_LEVEL_OPTIONS.includes(v),
    cost: (v) => v === "Free" || v === "Paid",
    dateRange: (v) => /^\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}$/.test(v),
    international: (v) => v === "International",
    lane: (v) => HUB_LANE_OPTIONS.includes(v),
  };
  const STATUS_PARAM_ALIASES: Record<string, string> = {
    ongoing: "Live",
    live: "Live",
    upcoming: "Upcoming",
    completed: "Completed",
    "not published": "Not published",
    tba: "Not published",
  };
  for (const key of HUB_FILTER_PARAM_KEYS) {
    const raw = params.get(key);
    if (!raw) continue;
    const values = raw
      .split(",")
      .map((v) => {
        const trimmed = v.trim();
        return key === "status" ? (STATUS_PARAM_ALIASES[trimmed.toLowerCase()] ?? trimmed) : trimmed;
      })
      .filter(Boolean);
    filters[key] = [...new Set(values.filter(allowed[key]))];
    if (key === "dateRange" && filters.dateRange.length > 1) {
      filters.dateRange = filters.dateRange.slice(0, 1);
    }
    if (key === "international" && filters.international.length > 1) {
      filters.international = filters.international.slice(0, 1);
    }
    if (key === "lane" && filters.lane.length > 1) {
      filters.lane = filters.lane.slice(0, 1);
    }
  }
  const query = params.get("q") ?? "";
  const sortRaw = params.get("sort");
  const sort: HubSort | null =
    sortRaw === "relevance" ||
    sortRaw === "date" ||
    sortRaw === "popularity" ||
    sortRaw === "deadline"
      ? sortRaw
      : null;
  const viewRaw = params.get("view");
  const view = viewRaw === "calendar" || viewRaw === "map" ? viewRaw : "discover";
  /* The month year (v1.4.136): only 2026 or 2027 is accepted;
     anything else (including a bare "monthYear=" with no value) is
     ignored and falls back to the default. */
  const monthYearRaw = params.get("monthYear");
  const monthYear =
    monthYearRaw !== null && HUB_MONTH_YEARS.includes(Number(monthYearRaw))
      ? Number(monthYearRaw)
      : HUB_DEFAULT_MONTH_YEAR;
  return { filters, query, sort, view, monthYear };
}

/* ---------- "Near me" (v1.4.135) ---------- */

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * Nearest Indian state/UT for a geolocation fix (v1.4.135). Reference
 * points are the directory cities (CITY_COORDS, mapped to their state
 * through the live vocabulary) first — city points are the most
 * precise — then the state capitals (STATE_CAPITAL_COORDS). Returns
 * null when there are no reference points. Never invents a location:
 * a fix far outside India still returns the nearest state, so callers
 * must only use it for a real fix.
 */
export function hubNearestState(
  lat: number,
  lng: number,
  vocab: HubVocabulary,
): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const [city, [clat, clng]] of Object.entries(CITY_COORDS)) {
    const state = vocab.cityToState[city];
    if (!state || state === "Not published") continue;
    const d = haversineKm(lat, lng, clat, clng);
    if (d < bestD) {
      bestD = d;
      best = state;
    }
  }
  for (const [state, [clat, clng]] of Object.entries(STATE_CAPITAL_COORDS)) {
    const d = haversineKm(lat, lng, clat, clng);
    if (d < bestD) {
      bestD = d;
      best = state;
    }
  }
  return best;
}

/* ---------- card field helpers (extension B) ---------- */

const HUB_MONTH_ABBR = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

/**
 * The reference card's date line in uppercase 3-letter months:
 * "12–18 DEC 2026" for a same-month range, "17 DEC 2026" for a single
 * day, "28 NOV – 2 DEC 2026" cross-month ("15 OCT 2025 – 28 FEB 2026"
 * cross-year), "DATES NOT PUBLISHED" when the event has no dates.
 * Same en-dash spacing rules as formatHubDateRange.
 */
function hubUpperDateRange(
  start: string | null,
  end: string | null,
): string {
  const sd = parseDateParts(start);
  const ed = parseDateParts(end);
  // v1.4.161: a dateless card reads DATES TBA, matching its status pill
  // (the old "DATES NOT PUBLISHED" said the same thing in other words).
  if (!sd && !ed) return "DATES TBA";
  if (sd && ed) {
    if (start === end) {
      return `${sd.day} ${HUB_MONTH_ABBR[sd.month - 1]} ${sd.year}`;
    }
    if (sd.year === ed.year && sd.month === ed.month) {
      return `${sd.day}–${ed.day} ${HUB_MONTH_ABBR[sd.month - 1]} ${sd.year}`;
    }
    if (sd.year === ed.year) {
      return `${sd.day} ${HUB_MONTH_ABBR[sd.month - 1]} – ${ed.day} ${HUB_MONTH_ABBR[ed.month - 1]} ${sd.year}`;
    }
    return `${sd.day} ${HUB_MONTH_ABBR[sd.month - 1]} ${sd.year} – ${ed.day} ${HUB_MONTH_ABBR[ed.month - 1]} ${ed.year}`;
  }
  const only = sd ?? ed;
  if (only) {
    return `${only.day} ${HUB_MONTH_ABBR[only.month - 1]} ${only.year}`;
  }
  return "DATES NOT PUBLISHED";
}

/** Display label for an Event Status filter value. The internal
 * status stays "Live" (HubStatus / deriveHubStatus unchanged); the
 * chip shows "Ongoing" to match the card pill (v1.4.138), per
 * Aman's call 27 Nov 2026 ("Which is correct — Live or Ongoing?"
 * → Ongoing). Display mapping only, same approach as the pill's
 * "Dates TBA". Used by the drawer chips and by hubFilterChips. */
export function hubStatusChipLabel(status: string): string {
  return status === "Live" ? "Ongoing" : status;
}

export function hubCardFields(event: HubEvent): HubCardFields {
  // v1.4.138: the top pill is the EVENT STATUS, not registration — the
  // card showed the registration state twice (top pill + pills row).
  // "Live" reads "ONGOING" (Aman's word); "Not published" (no dates at
  // all) reads "DATES TBA". Display mappings only: HubStatus is unchanged.
  let statusPill: string;
  let statusTone: HubCardFields["statusTone"];
  let statusPlain: string;
  switch (event.status) {
    case "Live":
      statusPill = "ONGOING";
      statusTone = "live";
      statusPlain = "Ongoing";
      break;
    case "Upcoming":
      statusPill = "UPCOMING";
      statusTone = "upcoming";
      statusPlain = "Upcoming";
      break;
    case "Completed":
      statusPill = "COMPLETED";
      statusTone = "completed";
      statusPlain = "Completed";
      break;
    default:
      statusPill = "DATES TBA";
      statusTone = "none";
      statusPlain = "Dates TBA";
      break;
  }

  const level = event.competition_level ? event.competition_level : null;
  const eyebrow = level
    ? `${event.sport.toUpperCase()} · ${level.toUpperCase()}`
    : event.sport.toUpperCase();

  // Gender passes through deriveHubGender ("Girls" / "Boys and Girls"
  // survive as-is; "Men and Women" is already "Mixed" on a HubEvent).
  // A "Not published" gender is a missing part, never printed.
  const genderPart =
    event.gender && event.gender !== "Not published"
      ? deriveHubGender(event.gender)
      : null;
  const agePart = event.age_category ? event.age_category : null;
  const categoryParts = [genderPart, agePart].filter(
    (p): p is string => p !== null,
  );
  const categoryLine =
    categoryParts.length > 0 ? categoryParts.join(" · ") : "Not published";

  const levelPill = level ? `${level} level` : "Not published";
  const organiserLine =
    event.organizer && event.organizer.trim() !== ""
      ? event.organizer
      : "Not published";

  return {
    statusPill,
    statusTone,
    statusPlain,
    lane: hubEventLane(event),
    dateRangeUpper: hubUpperDateRange(event.start, event.end),
    eyebrow,
    categoryLine,
    levelPill,
    organiserLine,
  };
}

/* ---------- sport image map (extension C; expanded v1.4.130) ---------- */

/**
 * Sport photos for the hub cards and the detail modal, derived from
 * ONE source of truth: client/src/data/event-sport-image-credits.json
 * (89 Wikimedia Commons photos, generated from the researched manifest
 * ~/workspace/event-sport-images/sport-image-manifest.json — regenerate
 * the JSON from the manifest, never hand-edit entries). Each manifest
 * entry maps its sport — plus every sport in its `also_covers` list
 * (Kho-Kho, Canoeing and Kayaking, and the shared Multi-sport (para) /
 * Para-sports opening-ceremony photo) — to its file, so the 89 images
 * cover 65 directory sports. The other 17 directory sports keep the
 * site's pre-existing verified images below (HUB_SPORT_IMAGE_BASE);
 * the map's "snooker" key matches no directory sport and is kept only
 * because the old modal's sportImage also resolved it. Together: all
 * 82 directory sports resolve to a real photo — the graphic fallback
 * (sport colour band + letter badge + gradient) is never reached for a
 * directory sport, and the v1.4.130 test asserts exactly that against
 * the real 389-event directory.
 *
 * Multi-image sports (up to 3 files) are ordered base file first, then
 * -2, -3; hubEventSportImage picks one deterministically from the
 * event id, so the same event always shows the same photo on the card
 * and in the modal, while a sport's cards are not all identical.
 * Deliberately NOT mapped: academy, celebration, crowd, stadium,
 * hero-*, dhoni-batting, lakshya-sen, medals-*, hub-*.
 */
export interface EventSportImageCredit {
  sport: string;
  file: string;
  file_url: string;
  licence: string;
  author: string;
  also_covers?: string[];
  credit_line: string;
}

/** The 89 manifest credits, in manifest order. */
export const HUB_SPORT_IMAGE_CREDITS: EventSportImageCredit[] =
  (eventSportImageCredits as { credits: EventSportImageCredit[] }).credits;

/**
 * The site's pre-existing verified sport images (v1.4.128 extension C):
 * the 17 directory sports the manifest does not cover, plus "snooker"
 * (no directory sport; kept for the old modal fallback). Athletics
 * uses relay.webp (track relay); marathon-austin-2019.webp is also
 * athletics road running but relay.webp is the primary.
 */
const HUB_SPORT_IMAGE_BASE: Record<string, string[]> = {
  archery: ["/img/archery.webp"],
  athletics: ["/img/relay.webp"],
  badminton: ["/img/badminton.webp"],
  boxing: ["/img/boxing.webp"],
  chess: ["/img/chess-olympiad-2026.webp"],
  cricket: ["/img/cricket.webp"],
  cycling: ["/img/cycling-mtb-alpine.webp"],
  golf: ["/img/golf-mcilroy-players-2014.webp"],
  hockey: ["/img/hockey.webp"],
  "ice hockey": ["/img/ice-hockey.webp"],
  kabaddi: ["/img/kabaddi-asian-games-2006.webp"],
  shooting: ["/img/shooting.webp"],
  snooker: ["/img/snooker-table-start.webp"],
  swimming: ["/img/swimming-warrior-games-2017.webp"],
  tennis: ["/img/tennis-montevideo-2021.webp"],
  triathlon: ["/img/triathlon-challenge-taiwan-2013.webp"],
  weightlifting: ["/img/weightlifting.webp"],
  wrestling: ["/img/wrestling.webp"],
};

/** Sort a sport's files base-first, then -2, -3 (stable, readable). */
function sortSportImageFiles(files: string[]): string[] {
  const rank = (f: string): number => {
    const m = /-(\d+)\.webp$/.exec(f);
    return m ? Number(m[1]) : 1;
  };
  return [...files].sort((a, b) => rank(a) - rank(b));
}

const PURGED_EVENT_IMAGES = new Set([
  "/img/stadium.webp",
  "/img/crowd.webp",
  "/img/celebration.webp",
  "/img/youth-training.webp",
  "/img/academy.webp",
  "/img/multi-sport.webp",
  "/img/multi-sport-2.webp",
  "/img/multi-sport-3.webp",
  "/img/multi-sport-para.webp",
  "/img/multi-sport-school.webp",
  "/img/para-sports.webp",
  "/img/gatka.webp",
  "/img/gilli-danda.webp",
  "/img/indigenous-games.webp",
  "/img/yoga.webp",
  "/img/bridge.webp",
  "/img/bodybuilding.webp",
]);

/**
 * The full sport → images map: manifest-derived entries merged over
 * the pre-existing base. Keys are lowercase sport names.
 * Excludes cultural/dance/ceremony and generic crowd/stadium placeholders.
 */
export const HUB_SPORT_IMAGES: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {};
  for (const [sport, files] of Object.entries(HUB_SPORT_IMAGE_BASE)) {
    const clean = files.filter((f) => !PURGED_EVENT_IMAGES.has(f));
    if (clean.length) map[sport] = clean;
  }
  for (const credit of HUB_SPORT_IMAGE_CREDITS) {
    if (PURGED_EVENT_IMAGES.has(credit.file)) continue;
    const key = credit.sport.trim().toLowerCase();
    if (!map[key]) map[key] = [];
    if (!map[key].includes(credit.file)) map[key].push(credit.file);
  }
  for (const credit of HUB_SPORT_IMAGE_CREDITS) {
    if (PURGED_EVENT_IMAGES.has(credit.file)) continue;
    for (const sport of credit.also_covers ?? []) {
      const key = sport.trim().toLowerCase();
      if (!map[key]) map[key] = [];
      if (!map[key].includes(credit.file)) map[key].push(credit.file);
    }
  }
  for (const key of Object.keys(map)) {
    map[key] = sortSportImageFiles(map[key]);
  }
  return map;
})();

/** All images for a sport, in display order; [] when the sport has none. */
export function hubSportImages(sport: string): string[] {
  return [...(HUB_SPORT_IMAGES[sport.trim().toLowerCase()] ?? [])];
}

/** A sport's primary image (first file), or null when it has none. */
export function hubSportImage(sport: string): string | null {
  return hubSportImages(sport)[0] ?? null;
}

/** Deterministic hash of an event id (same h*31 loop as sportColor). */
function hubEventIdHash(eventId: string): number {
  let h = 0;
  for (let i = 0; i < eventId.length; i++) {
    h = (h * 31 + eventId.charCodeAt(i)) >>> 0;
  }
  return h;
}

export interface HubEventImageContext {
  name?: string | null;
  tier?: string | null;
  level?: string | null;
  imageUrl?: string | null;
}

export function hubEventSportImage(sport:string,eventId:string,ctx?:HubEventImageContext):string {
  return eventPhoto({sport,event_id:eventId,event_name:ctx?.name || ""});
}

/* ---------- shared-filter support (extension D) ---------- */

/**
 * Per-state event counts for the Map view's state bars, ranked by count
 * desc then name asc. Call this on the FILTERED set (the same array
 * handed to the grid / calendar) — never on the full directory — so the
 * bars, the calendar day counts and the cards always agree. "Not
 * published" is included as its own entry; the page may hide that bar.
 * Sort + filters persist across view switches because all three views
 * read this one filtered, sorted array.
 */
export function hubStateCounts(
  events: HubEvent[],
): { state: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const e of events) {
    counts.set(e.state, (counts.get(e.state) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([state, count]) => ({ state, count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        (a.state < b.state ? -1 : a.state > b.state ? 1 : 0),
    );
}

/* ---------- map location resolution (v1.4.129, extension E) ---------- */

/**
 * India bounds for a venue coordinate: lat 5–38, lng 67–98. A published
 * lat/lng outside these bounds (a foreign venue, or a bad row) is not a
 * venue pin — the event falls through to the city/state tiers, and a
 * foreign event with no Indian city/state is unplottable.
 */
export const INDIA_LAT_MIN = 5;
export const INDIA_LAT_MAX = 38;
export const INDIA_LNG_MIN = 67;
export const INDIA_LNG_MAX = 98;

/** A venue coordinate is usable only when finite, non-zero and in India. */
export function isIndiaVenueCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat !== 0 &&
    lng !== 0 &&
    lat >= INDIA_LAT_MIN &&
    lat <= INDIA_LAT_MAX &&
    lng >= INDIA_LNG_MIN &&
    lng <= INDIA_LNG_MAX
  );
}

/** Which tier placed the pin. "venue" is the site's own verified venue
 * coordinate; "city" and "state-hub" / "state-capital" are approximate
 * (city-level / state-level) — the map legend says so. */
export type HubMapTier = "venue" | "city" | "state-hub" | "state-capital";

export interface HubMapPoint {
  event: HubEvent;
  lat: number;
  lng: number;
  tier: HubMapTier;
}

export interface HubMapResolution {
  /** One point per plottable event, in input order. */
  points: HubMapPoint[];
  /** Events with no usable location — never plotted, never given
   * invented coordinates. */
  unplotted: HubEvent[];
  /** Points per tier (venue / city / state-hub / state-capital). */
  tierCounts: Record<HubMapTier, number>;
}

/**
 * Pick the state-hub city for a state: the CITY_COORDS city whose
 * directory state (vocab.cityToState) equals the event's state, with the
 * most directory events in that city; ties break alphabetically by city
 * name. Returns null when no CITY_COORDS city belongs to the state.
 */
export function pickStateHubCity(
  state: string,
  vocab: HubVocabulary,
): string | null {
  const candidates = Object.keys(CITY_COORDS).filter(
    (city) => vocab.cityToState[city] === state,
  );
  if (candidates.length === 0) return null;
  const byState = vocab.citiesByState[state] ?? [];
  const countOf = (city: string): number =>
    byState.find((c) => c.name === city)?.count ?? 0;
  candidates.sort(
    (a, b) => countOf(b) - countOf(a) || (a < b ? -1 : a > b ? 1 : 0),
  );
  return candidates[0];
}

/**
 * Resolve one event to a map point, in tier order:
 *  1. "venue" — the event's own lat/lng, when finite, non-zero, in India
 *     AND the coordinates are venue coordinates (coordinate_source
 *     "venue", or absent — the pre-141 contract). A "city"-sourced
 *     coordinate (the city centre from CITY_COORDS, v1.4.141) is NOT a
 *     venue pin: it falls through to tier 2, which plots the same city
 *     centre at the honest "city" tier.
 *  2. "city" — CITY_COORDS[event.city], when the city is published and keyed.
 *  3a. "state-hub" — the most-events CITY_COORDS city in the event's state.
 *  3b. "state-capital" — STATE_CAPITAL_COORDS[event.state].
 *  4. null — unplottable: no usable location. Never invented coordinates.
 *     A (0, 0) coordinate is "no location" (isIndiaVenueCoord rejects
 *     zero) and falls through the same way.
 *
 * On the full 389-event directory (28 Nov 2026, after the v1.4.141
 * enrichment): venue 21, city 133, state-hub 83, state-capital 110,
 * unplottable 42 → 347 plottable — identical to the pre-141 counts,
 * because the 133 city-enriched rows were already resolving at the
 * "city" tier via their city name. (The live API measured city 135 /
 * state-hub 82 / state-capital 109 in v1.4.129; the 2-row difference is
 * the import's null city/state defaults — "TBC" / "Multiple" — which
 * the JSON-direct measurement does not apply.) The 42 are multi-venue
 * leagues with no single venue (Ranji Trophy, ISL, I-League — city/state
 * "Not published") and foreign events (Qingdao, Montpellier — outside
 * India, correctly not on an India map).
 */
export function resolveHubMapPoint(
  event: HubEvent,
  vocab: HubVocabulary,
): HubMapPoint | null {
  if (
    event.coordinate_source !== "city" &&
    isIndiaVenueCoord(event.latitude, event.longitude)
  ) {
    return {
      event,
      lat: event.latitude as number,
      lng: event.longitude as number,
      tier: "venue",
    };
  }
  if (event.city !== "Not published" && CITY_COORDS[event.city]) {
    const [lat, lng] = CITY_COORDS[event.city];
    return { event, lat, lng, tier: "city" };
  }
  if (event.state !== "Not published") {
    const hubCity = pickStateHubCity(event.state, vocab);
    if (hubCity) {
      const [lat, lng] = CITY_COORDS[hubCity];
      return { event, lat, lng, tier: "state-hub" };
    }
    if (STATE_CAPITAL_COORDS[event.state]) {
      const [lat, lng] = STATE_CAPITAL_COORDS[event.state];
      return { event, lat, lng, tier: "state-capital" };
    }
  }
  return null;
}

/**
 * Resolve a whole (filtered) list. Call this on the SAME array the
 * Discover grid and the Calendar render — the page passes `visible` —
 * so the map never shows a different set from the other views for the
 * same filters. The unplotted count feeds the "no published location"
 * note under the map.
 */
export function resolveHubMapPoints(
  events: HubEvent[],
  vocab: HubVocabulary,
): HubMapResolution {
  const points: HubMapPoint[] = [];
  const unplotted: HubEvent[] = [];
  const tierCounts: Record<HubMapTier, number> = {
    venue: 0,
    city: 0,
    "state-hub": 0,
    "state-capital": 0,
  };
  for (const event of events) {
    const point = resolveHubMapPoint(event, vocab);
    if (point) {
      points.push(point);
      tierCounts[point.tier] += 1;
    } else {
      unplotted.push(event);
    }
  }
  return { points, unplotted, tierCounts };
}

export interface IndiaDirectoryExtraFilters {
  tier: CityTier | "";
  district: string;
  hasPrize: boolean;
}

export const EMPTY_INDIA_EXTRA_FILTERS: IndiaDirectoryExtraFilters = {
  tier: "",
  district: "",
  hasPrize: false,
};

export function applyIndiaDirectoryExtraFilters(
  events: HubEvent[],
  extra: IndiaDirectoryExtraFilters,
): HubEvent[] {
  if (!extra.tier && !extra.district && !extra.hasPrize) return events;
  const distLower = extra.district.trim().toLowerCase();
  return events.filter((e) => {
    const resolvedTier = e.cityTier ?? inferCityTier(e.city, e.state, e.country);
    const resolvedDist = (e.district ?? inferDistrict(e.city, e.state) ?? "").toLowerCase();
    if (extra.tier && resolvedTier !== extra.tier) return false;
    if (distLower) {
      const canonTarget = canonicalIndianCity(extra.district)?.toLowerCase() ?? distLower;
      const evCity = (e.city ?? "").toLowerCase();
      const evCanon = canonicalIndianCity(e.city, resolvedDist)?.toLowerCase();
      if (resolvedDist !== distLower && evCity !== distLower && evCanon !== canonTarget) return false;
    }
    if (extra.hasPrize && !(e.prizePool ?? "").trim()) return false;
    return true;
  });
}

/**
 * Upgrade any unresolved or state-level HubMapResolution using verified INDIAN_CITY_CENTROIDS.
 */
export function upgradeIndiaMapResolution(base: HubMapResolution): HubMapResolution {
  const tierCounts: Record<HubMapTier, number> = {
    venue: 0,
    city: 0,
    "state-hub": 0,
    "state-capital": 0,
  };
  const points: HubMapPoint[] = base.points.map((pt) => {
    let next = pt;
    if (pt.tier !== "venue" && !CITY_COORDS[pt.event.city]) {
      const centroid = lookupIndianCityCentroid(pt.event.city, pt.event.state);
      if (centroid) {
        next = { event: pt.event, lat: centroid[0], lng: centroid[1], tier: "city" };
      }
    }
    tierCounts[next.tier] += 1;
    return next;
  });
  const unplotted: HubEvent[] = [];
  for (const ev of base.unplotted) {
    const centroid = lookupIndianCityCentroid(ev.city, ev.state);
    if (centroid) {
      points.push({ event: ev, lat: centroid[0], lng: centroid[1], tier: "city" });
      tierCounts.city += 1;
    } else {
      unplotted.push(ev);
    }
  }
  return { points, unplotted, tierCounts };
}

/**
 * Directory map resolution: starts from resolveHubMapPoints and upgrades any
 * Indian Tier-2/Tier-3 city not in CITY_COORDS using verified INDIAN_CITY_CENTROIDS.
 */
export function resolveDirectoryMapResolution(
  events: HubEvent[],
  vocab: HubVocabulary,
): HubMapResolution {
  return upgradeIndiaMapResolution(resolveHubMapPoints(events, vocab));
}

/* ---------- map pin helpers (v1.4.129, pure — the component imports these) ---------- */

/** Pin class by hub status. Live is the only status that pulses. */
export function hubMapPinClass(status: HubEvent["status"]): string {
  switch (status) {
    case "Live":
      return "ehm-pin ehm-pin--live";
    case "Upcoming":
      return "ehm-pin ehm-pin--upcoming";
    default:
      return "ehm-pin ehm-pin--muted";
  }
}

/* ---------- map clustering (v1.4.132) ----------
 *
 * Replaces the v1.4.129 screen-space nudge (deleted — it pushed
 * same-city pins up to 110px from their city, so at whole-India zoom
 * pins spilled into the sea and neighbouring countries; Aman
 * photographed it 26 Nov 2026: "Fix it looks ugly"). Pins are now
 * grouped into clusters on a fixed Web-Mercator grid: one bubble per
 * city/area at whole-India zoom, each showing its event count, centred
 * on its members' real location — so no pin or cluster can sit outside
 * India or in the sea. A cluster's colour is its most urgent member
 * status (Live green, else Upcoming gold, else Completed grey), so the
 * map still reads at a glance. Clicking a cluster zooms in to expand
 * it; individual pins appear only when zoomed in far enough that they
 * sit on their city. Pure in its inputs (no Leaflet, no DOM), so the
 * grouping is unit-testable without a map. */

/** Grid cell size (screen px at the given zoom) for clustering. */
export const HUB_MAP_CLUSTER_CELL_PX = 60;

/** At this zoom or deeper, a cluster whose members share one spot is
 * rendered as individual pins with a tiny (<= ~16px) spiral offset —
 * never enough to push a pin off its city — instead of a bubble that
 * could never split. */
export const HUB_MAP_DEEP_ZOOM = 13;

/** Minimum screen gap between two cluster bubbles (px): the largest
 * bubble is 52px wide, so 56px guarantees a visible gap and no two
 * bubbles ever overlap. Grid cells alone do not guarantee this — two
 * neighbouring cells can have centroids on either side of their shared
 * edge, a few px apart (found in rendered checks, 26 Nov 2026: two
 * 46px bubbles 21px apart, one hidden behind the other). */
export const HUB_MAP_CLUSTER_MIN_GAP_PX = 56;

/** Most urgent status inside a cluster: Live > Upcoming > Completed
 * (Completed covers "Not published" too, as in hubMapPinClass). */
export type HubClusterStatus = "Live" | "Upcoming" | "Completed";

export function hubClusterStatus(events: HubEvent[]): HubClusterStatus {
  if (events.some((e) => e.status === "Live")) return "Live";
  if (events.some((e) => e.status === "Upcoming")) return "Upcoming";
  return "Completed";
}

export interface HubMapCluster {
  /** Centroid of the member points — a real location inside the cell. */
  lat: number;
  lng: number;
  count: number;
  members: HubMapPoint[];
  status: HubClusterStatus;
  /** Member extent, for the click-to-zoom fitBounds. */
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

/** Web-Mercator projection to normalised [0, 1] world coordinates
 * (the same projection Leaflet uses), so the grid matches the map. */
function hubMercator(lat: number, lng: number): { x: number; y: number } {
  const x = (lng + 180) / 360;
  const latRad = (lat * Math.PI) / 180;
  const y =
    (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2;
  return { x, y };
}

/**
 * Group resolved points into grid clusters at `zoom`. Points in one
 * 60px cell become one cluster; a lone point stays a cluster of one
 * (the component renders singletons as plain pins). The member lists
 * partition the input: cluster counts always sum to points.length.
 * The centroid is the mean of the member locations, so it sits inside
 * the members' real area — never in the sea or across a border.
 *
 * Merge pass: after gridding, any two clusters whose centroids are
 * closer than HUB_MAP_CLUSTER_MIN_GAP_PX (56px) are merged and their
 * centroid recomputed, until no pair is closer. Grid cells alone do
 * not keep bubbles apart — neighbouring cells can have centroids on
 * either side of their shared edge — so without this pass two bubbles
 * can sit on top of each other. Merging only joins clusters, never
 * splits them, so the partition property and the zoom-monotonicity
 * (deeper zoom never has fewer clusters) both still hold.
 */
export function clusterHubMapPoints(
  points: HubMapPoint[],
  zoom: number,
  cellPx: number = HUB_MAP_CLUSTER_CELL_PX,
): HubMapCluster[] {
  const worldPx = 256 * Math.pow(2, zoom);
  // Project once; the merge pass works in screen (world-px) coords.
  const projected = points.map((p) => {
    const { x, y } = hubMercator(p.lat, p.lng);
    return { point: p, x: x * worldPx, y: y * worldPx };
  });
  const cells = new Map<string, typeof projected>();
  for (const pr of projected) {
    const key = `${Math.floor(pr.x / cellPx)}:${Math.floor(pr.y / cellPx)}`;
    const bucket = cells.get(key);
    if (bucket) bucket.push(pr);
    else cells.set(key, [pr]);
  }
  type WorkingCluster = { members: typeof projected; cx: number; cy: number };
  const working: WorkingCluster[] = [...cells.values()].map((members) => ({
    members,
    cx: members.reduce((s, m) => s + m.x, 0) / members.length,
    cy: members.reduce((s, m) => s + m.y, 0) / members.length,
  }));
  const gapSq = HUB_MAP_CLUSTER_MIN_GAP_PX * HUB_MAP_CLUSTER_MIN_GAP_PX;
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < working.length; i++) {
      for (let j = i + 1; j < working.length; j++) {
        const dx = working[i].cx - working[j].cx;
        const dy = working[i].cy - working[j].cy;
        if (dx * dx + dy * dy < gapSq) {
          const a = working[i];
          const b = working[j];
          const members = [...a.members, ...b.members];
          working[i] = {
            members,
            cx:
              (a.cx * a.members.length + b.cx * b.members.length) /
              members.length,
            cy:
              (a.cy * a.members.length + b.cy * b.members.length) /
              members.length,
          };
          working.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }
  const clusters: HubMapCluster[] = working.map(({ members, cx, cy }) => {
    // Inverse Web-Mercator: screen coords back to lat/lng.
    const lng = (cx / worldPx) * 360 - 180;
    const lat =
      (Math.atan(Math.sinh(Math.PI * (1 - 2 * (cy / worldPx)))) * 180) /
      Math.PI;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;
    for (const m of members) {
      minLat = Math.min(minLat, m.point.lat);
      maxLat = Math.max(maxLat, m.point.lat);
      minLng = Math.min(minLng, m.point.lng);
      maxLng = Math.max(maxLng, m.point.lng);
    }
    const memberEvents = members.map((m) => m.point.event);
    // The centroid is the mean of the member locations, clamped into
    // the member extent (a float mean can round 1 ULP outside it), so
    // it sits inside the members' real area — never in the sea or
    // across a border.
    return {
      lat: Math.min(maxLat, Math.max(minLat, lat)),
      lng: Math.min(maxLng, Math.max(minLng, lng)),
      count: members.length,
      members: members.map((m) => m.point),
      status: hubClusterStatus(memberEvents),
      minLat,
      maxLat,
      minLng,
      maxLng,
    };
  });
  // Stable order: biggest clusters first, then north-to-south — so the
  // rendered list (and the counts a test reads) never shuffles.
  clusters.sort(
    (a, b) => b.count - a.count || b.lat - a.lat || a.lng - b.lng,
  );
  return clusters;
}
