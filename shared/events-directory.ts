/**
 * Shared view-model for the India Sports Events 2026–27 directory page
 * (the dashboard ported into the site, v1.3.46; extended to 2027 in
 * v1.4.20).
 *
 * Pure, framework-free helpers used by BOTH:
 *   - server/routes-events.ts (GET /api/events/directory) — computes the
 *     view fields (live_status, lane, going_allowed, register_url) once,
 *     so the page and the counts API agree;
 *   - client/src/pages/events.tsx — derives the sections (On now, Next 3,
 *     week strip, KPIs, Insights, category grid, showcase) from the same
 *     389 verified events and the visitor's current date (IST).
 *
 * Live-date rollover: every status, count and strip is computed from the
 * visitor's current date (Asia/Kolkata, the site's timezone — the same
 * timezone the going rule uses), never from the stored event_status, which
 * is a 7 Nov 2026 snapshot. Reloading at midnight rolls the page.
 *
 * Verified-only: the page shows CROSS-VERIFIED / CONFIRMED events only.
 * Fees are published-only; an unpublished fee is "Not published". Nothing
 * is ever labelled LIVE.
 */

export interface HowToReach {
  nearest_airport?: string | null;
  nearest_railway?: string | null;
  local_transit?: string | null;
  google_maps_url: string;
}

/** The fields the helpers read off an event row (DB or API — same shape). */
export interface DirectoryEventInput {
  event_id: string;
  event_name: string;
  sport: string;
  sport_category: string;
  /** 0/1 — the artifact's category rule files para events under "Para Sports". */
  para_sport: number;
  gender_category: string | null;
  // v1.4.161: nullable — a TBA record with no published dates at all
  // (v-322) stores NULL, never a placeholder window dressed as dates.
  start_date: string | null;
  end_date: string | null;
  /** DB values, uppercase: "CONFIRMED" | "TENTATIVE" | "TBA". */
  date_status: string;
  /** DB values, uppercase: "EXACT" | "APPROXIMATE" | "MONTH" | "TBA". */
  date_precision: string;
  /** Stored status (7 Nov 2026 snapshot); live status is computed, not read. */
  event_status: string;
  city: string;
  state_or_union_territory: string;
  venue: string | null;
  organizer: string | null;
  /** Country of the event (DB `country`). Optional: older fixtures and
   *  hand-built test events may not carry it. v1.4.21: the reliable
   *  signal for "Indian state/UT vs foreign host region" — the FISU
   *  Summer World University Games 2027 (v-366) sits in "Chungcheong",
   *  country "South Korea", and must not count as a state/UT. */
  country?: string | null;
  registration_url: string | null;
  official_event_url: string | null;
  registration_deadline: string | null;
  follow_or_participate?: string | null;
  verification_status: string;
  /** DB values: "International" | "Continental" | "National" | "State" | "Regional". */
  competition_level: string;
  /* v1.4.189 (#16): NULL = no coordinates published (the
     events_2026 columns are nullable and stored (0, 0) rows are
     migrated to NULL). Readers must treat null as "no map
     position" — the map filters on truthiness, never plots null. */
  latitude: number | null;
  longitude: number | null;
  price_or_registration_fee: string | null;
  how_to_reach?: HowToReach | null;
}

const UNKNOWN_PLACE_RE = /^(multiple|tbc|tba|tbd|not published|not yet published|not announced|unknown|various|n\/a|-|–|—)$/i;

/** Hide raw DB placeholders such as "Unspecified sport" in public UI/meta displays. */
export function cleanSportLabel(sport?: string | null): string {
  const clean = (sport ?? "").trim();
  if (!clean || /^(unspecified(?:\s+sport)?|unknown(?:\s+sport)?|tba|tbc|not specified|n\/a|-)$/i.test(clean)) {
    return "";
  }
  return clean;
}

/** True ONLY for genuinely bare event stubs lacking BOTH physical venue/city AND editorial depth.
 *  Protects rich TBA/multi-city events like Khelo India Para Games 2026 & Ranji Trophy. */
export function isBareEventStub(ev: {
  event_name?: string | null;
  venue?: string | null;
  city?: string | null;
  event_description?: string | null;
  coverage_json?: string | null;
}): boolean {
  if (/khelo india|national games|olympic|asian games|asian para|commonwealth/i.test(ev.event_name ?? "")) {
    return false;
  }
  const hasVenue = Boolean(ev.venue && !UNKNOWN_PLACE_RE.test(ev.venue.trim()) && !/venue tba/i.test(ev.venue.trim()));
  const hasCity = Boolean(ev.city && !UNKNOWN_PLACE_RE.test(ev.city.trim()) && !/host to be announced/i.test(ev.city.trim()));
  if (hasVenue || hasCity) return false;
  const descLen = String(ev.event_description ?? "").trim().length;
  const hasCoverage = String(ev.coverage_json ?? "").trim().length > 2;
  return descLen < 120 && !hasCoverage;
}

/** Deduplicate location parts (e.g. "Istanbul, Istanbul, Türkiye" -> "Istanbul, Türkiye") while dropping placeholders. */
export function dedupePlaceParts(...parts: (string | null | undefined)[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of parts) {
    const val = (raw ?? "").trim();
    if (!val || UNKNOWN_PLACE_RE.test(val)) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const boundaryRe = new RegExp(`(?:^|[,;·]|\\band\\b)\\s*${escaped}\\s*(?:$|[,;·]|\\band\\b)`, "i");
    if (out.some((prev) => boundaryRe.test(prev))) continue;
    seen.add(key);
    out.push(val);
  }
  return out;
}

export function googleMapsUrlForEvent(
  ev: Pick<DirectoryEventInput, "venue" | "city" | "state_or_union_territory" | "country" | "latitude" | "longitude" | "how_to_reach">,
): string | null {
  if (ev.how_to_reach?.google_maps_url) return ev.how_to_reach.google_maps_url;
  const parts = dedupePlaceParts(ev.venue, ev.city, ev.state_or_union_territory, ev.country).filter(
    (x) => !/^(venue tba|host to be announced)$/i.test(x),
  );
  if (parts.length > 0) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(", "))}`;
  }
  if (typeof ev.latitude === "number" && typeof ev.longitude === "number" && (ev.latitude !== 0 || ev.longitude !== 0)) {
    return `https://www.google.com/maps/search/?api=1&query=${ev.latitude},${ev.longitude}`;
  }
  return null;
}

export function eventHowToReach(
  ev: Pick<DirectoryEventInput, "venue" | "city" | "state_or_union_territory" | "country" | "latitude" | "longitude" | "how_to_reach">,
): HowToReach | null {
  if (ev.how_to_reach?.google_maps_url) return ev.how_to_reach;
  const mapsUrl = googleMapsUrlForEvent(ev);
  if (!mapsUrl) return null;
  return {
    nearest_airport: ev.how_to_reach?.nearest_airport ?? null,
    nearest_railway: ev.how_to_reach?.nearest_railway ?? null,
    local_transit: ev.how_to_reach?.local_transit ?? null,
    google_maps_url: mapsUrl,
  };
}

export type LiveStatus = "upcoming" | "ongoing" | "completed" | "tba" | "postponed" | "cancelled";
export type Lane = "participate" | "follow";

/** A directory event with the view fields the server computes for it. */
export interface DirectoryEvent extends DirectoryEventInput {
  live_status: LiveStatus;
  lane: Lane;
  going_allowed: boolean;
  going_reason: string;
  register_url: string | null;
  /**
   * The registration deadline that actually governs the event: the
   * researched override's corrected deadline wins over the dataset's
   * own (the two chess nationals carry 22 Nov 2026 in the override
   * while the dataset has null / the 15 Nov early-bird date). Null
   * when nothing was ever published.
   */
  effective_registration_deadline: string | null;
}

/** The verified dataset's snapshot date (footer credit line). */
export const DATA_SNAPSHOT_DATE = "16 Nov 2026";

/** Today's date (YYYY-MM-DD) in Asia/Kolkata, the site's timezone. */
export function todayIstIso(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/**
 * Milliseconds from `now` until the next 00:00 Asia/Kolkata (IST).
 * IST is UTC+5:30 with no daylight saving, so the offset is fixed and
 * the next IST midnight is plain UTC arithmetic: shift the clock into
 * IST, round up to the next UTC day boundary, shift back. Always in
 * (0, 24h]: at exactly midnight IST it returns a full 24h, so the
 * reload lands on the *next* midnight, never immediately.
 */
export function msUntilNextIstMidnight(now = Date.now()): number {
  const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
  const istNow = now + IST_OFFSET_MS;
  const nextMidnightIst = (Math.floor(istNow / 86400000) + 1) * 86400000;
  return nextMidnightIst - istNow;
}

/** YYYY-MM-DD plus n days (UTC arithmetic, so no timezone drift). */
export function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d + n);
  return new Date(t).toISOString().slice(0, 10);
}

/**
 * Does the event have a fixed, published start date?
 * False only for the events whose start was never published: the import
 * gives them a placeholder month window (v-322, v-324) or derives the
 * start from a published end (v-323). They carry date_status TBA with a
 * non-EXACT precision. An event with date_status TBA but an EXACT
 * precision (v-252, v-298) DOES have a real start date.
 */
export function hasFixedStartDate(ev: Pick<DirectoryEventInput, "date_status" | "date_precision">): boolean {
  return !(ev.date_status === "TBA" && ev.date_precision !== "EXACT");
}

/** The meta title + description for an event page (v1.4.144) — the
 * same TBA-aware copy the server shell serves (server/seo.ts
 * buildEventSeo), shared so the client event page can re-apply it
 * after hydration / navigation. Without this, ScrollTop stamps
 * seoFor's generic /events/:id fallback ("… — India sports event
 * 2026–27, with dates, city, venue and details.") over the served
 * meta on every route change, and the rendered DOM's description
 * reads as the generic text even though the shell served the right
 * one. TBA records say "Dates to be announced", never the
 * placeholder month window. */
export interface EventMetaInput {
  event_id?: string;
  event_name: string;
  sport: string;
  city: string | null;
  state_or_union_territory: string | null;
  country?: string | null;
  venue?: string | null;
  start_date: string | null;
  end_date: string | null;
  date_status: string | null;
  date_precision: string | null;
  event_status?: string | null;
  competition_level?: string | null;
  event_type?: string | null;
  follow_or_participate?: string | null;
  event_description: string | null;
  how_to_reach?: HowToReach | null;
}

/** Canonical URL slug for an event name (e.g. "Khelo India Para Games 2026" ->
 *  "khelo-india-para-games-2026", "Indian Women's League 2026-27" ->
 *  "indian-womens-league-2026-27"). Verified 0 collisions across all 566 v-* rows. */
export function eventCanonicalSlug(eventName: string): string {
  return String(eventName || "")
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function eventCanonicalPath(ev: Pick<EventMetaInput, "event_name"> & { event_id?: string }): string {
  const slug = eventCanonicalSlug(ev.event_name);
  return `/events/${slug || ev.event_id || ""}`;
}

export function clipSeoText(text: string, maxLen: number): string {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.lastIndexOf(" ", maxLen - 1);
  return (cut > Math.floor(maxLen * 0.5) ? clean.slice(0, cut) : clean.slice(0, maxLen - 1)).trimEnd() + "…";
}

export function formatTitleWithCap(
  primary: string,
  tiers: readonly string[],
  brand = "| The Momentum India",
  maxLen = 60,
): string {
  const name = String(primary || "").replace(/\s+/g, " ").trim();
  for (const suffix of tiers) {
    const candidate = `${name}${suffix} ${brand}`;
    if (candidate.length <= maxLen) return candidate;
  }
  const bare = `${name} ${brand}`;
  if (bare.length <= maxLen) return bare;
  const budget = Math.max(12, maxLen - brand.length - 1);
  return `${clipSeoText(name, budget)} ${brand}`;
}

export function isMajorEventMeta(ev: Pick<EventMetaInput, "competition_level" | "event_type">): boolean {
  return (
    ev.competition_level === "International" ||
    ev.competition_level === "Continental" ||
    ev.event_type === "Multi-sport Games"
  );
}

export function isLocalParticipationEvent(
  ev: Pick<EventMetaInput, "event_name" | "event_type" | "competition_level"> & {
    going_allowed?: boolean;
    follow_or_participate?: string | null;
  },
): boolean {
  if (ev.going_allowed || ev.follow_or_participate === "participate" || ev.follow_or_participate === "both") {
    return true;
  }
  const text = `${ev.competition_level ?? ""} ${ev.event_type ?? ""} ${ev.event_name ?? ""}`;
  return /\b(marathon|half marathon|10k|5k|run|cyclothon|walkathon|district|regional|state|zonal|sub-?junior|junior|university|inter-?college|school|sgfi|asmita|open tournament|trials)\b/i.test(text);
}

export function eventMetaTitle(ev: Pick<EventMetaInput, "event_name" | "competition_level" | "event_type" | "event_status">): string {
  return formatTitleWithCap(
    ev.event_name,
    [
      ": Dates, Venue, Schedule & Results",
      ": Dates, Venue & Schedule",
      ": Dates & Venue",
      ": Dates",
      "",
    ],
    "| The Momentum India",
    112,
  );
}

export function eventMetaDescription(
  ev: EventMetaInput & { organizer?: string | null; going_allowed?: boolean },
): string {
  const fixed = hasFixedStartDate(ev as never);
  const when = fixed && ev.start_date
    ? `${ev.start_date}${!ev.end_date || ev.start_date === ev.end_date ? "" : ` to ${ev.end_date}`}`
    : "Dates awaiting official confirmation";
  const where = dedupePlaceParts(ev.venue, ev.city, ev.state_or_union_territory, ev.country).join(", ");
  const org = ev.organizer && !/^(tba|tbc|not published)/i.test(ev.organizer.trim()) ? ` Organised by ${ev.organizer.trim()}.` : "";
  const statusLabel = ev.event_status === "ONGOING"
    ? "Live now"
    : ev.event_status === "COMPLETED"
      ? "Completed results & winners"
      : ev.going_allowed || ev.follow_or_participate === "participate" || ev.follow_or_participate === "both"
        ? "Upcoming · Open registration"
        : "Upcoming schedule & entries";
  const sp = cleanSportLabel(ev.sport);
  const raw = `${ev.event_name}${sp ? ` (${sp})` : ""}: ${when}${where ? ` in ${where}` : ""}. ${statusLabel}.${org}`;
  return clipSeoText(raw, 165);
}

/**
 * Is this TBA record's window a genuine proposed window (v1.4.21)?
 * A TBA record is "Dates TBA" unless its window is a specific dated
 * span the record itself publishes (39th National Games 2027, v-347:
 * 10–30 Mar 2027; Archery World Cup Final 2027, v-365: 29 Jul–1 Aug;
 * Asian Relay Championships 2027, v-368: 12–13 Aug). The import
 * scripts' documented placeholders are month/year-aligned — a whole
 * month, a whole year (v-384..v-389: 1 Jan–31 Dec 2027), or a Dec–Jan
 * month window (v-322) — and they all start on the 1st, so a window
 * starting on the 1st is treated as a placeholder, never "Proposed".
 * Failing safe: a genuine proposed window that happened to start on
 * the 1st would show "Dates TBA" (still true) rather than a
 * placeholder being dressed up as proposed.
 */
export function hasProposedWindow(
  ev: Pick<DirectoryEventInput, "date_status" | "date_precision" | "start_date" | "end_date">,
): boolean {
  if (ev.date_status !== "TBA" || ev.date_precision !== "TBA") return false;
  if (!ev.start_date || !ev.end_date) return false;
  return ev.start_date.slice(8, 10) !== "01";
}

/**
 * Is this record's published window tentative (v1.4.26)? A record is
 * tentative when its status is TENTATIVE and its precision is not
 * EXACT — the record itself publishes the window but does not stand
 * behind it as confirmed. On the 2026–27 directory exactly 4 records
 * qualify (v-336, v-339, v-358 with precision TBA; v-374 with
 * precision APPROXIMATE). A TBA record is not tentative (it is TBA,
 * handled by hasProposedWindow / eventDateLine above), and a
 * TENTATIVE record with EXACT precision — v-280, the 30th National
 * Sport Climbing Championship 2026, 27–30 Nov 2026 — is not marked:
 * its dates are exact, only its happening is tentative, so its window
 * is not a tentative window. Failing safe either way: the marker only
 * ever adds the word "Tentative" to a window the record already
 * publishes.
 */
export function isTentative(
  ev: Pick<DirectoryEventInput, "date_status" | "date_precision">,
): boolean {
  return ev.date_status === "TENTATIVE" && ev.date_precision !== "EXACT";
}

/**
 * Live status from the visitor's current date (YYYY-MM-DD, IST).
 * Order matters — it reproduces the dashboard's counts:
 *  1. a stored POSTPONED/CANCELLED stays postponed/cancelled;
 *  2. an end date in the past means completed (this also catches v-252,
 *     whose end is a placeholder equal to its start, and v-323, whose
 *     start was derived from its published end — the dashboard counts
 *     both as completed, not TBA);
 *  3. no fixed start date means TBA (v-322, v-324 only);
 *  4. otherwise upcoming / ongoing by the calendar dates.
 */
export function liveStatus(
  ev: Pick<DirectoryEventInput, "event_status" | "start_date" | "end_date" | "date_status" | "date_precision">,
  today: string,
): LiveStatus {
  if (ev.event_status === "COMPLETED") return "completed";
  if (ev.event_status === "POSTPONED") return "postponed";
  if (ev.event_status === "CANCELLED") return "cancelled";
  if (ev.end_date && today > ev.end_date) return "completed";
  if (!hasFixedStartDate(ev)) return "tba";
  // v1.4.161: dates are nullable now (a TBA record stores NULL);
  // hasFixedStartDate already guarantees them here, the ?? "" is
  // only so tsc can see it — runtime-identical.
  if (today < (ev.start_date ?? "")) return "upcoming";
  if (today <= (ev.end_date ?? "")) return "ongoing";
  return "completed";
}

/** Events on right now (live status "ongoing"), earliest start first. */
export function onNowEvents<T extends DirectoryEventInput>(events: T[], today: string): T[] {
  return events
    .filter((e) => liveStatus(e, today) === "ongoing")
    .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name));
}

/**
 * The next 3 events to begin: start date today or later, TBA excluded,
 * soonest first. An event that starts today counts (Monduro on 9 Nov);
 * one that started earlier and is still running does not (it is "on now",
 * not "next").
 */
export function next3Events<T extends DirectoryEventInput>(events: T[], today: string): T[] {
  return events
    .filter((e) => {
      const s = liveStatus(e, today);
      // v4.0.5: a postponed/cancelled event is never "next" (v-315).
      return (s === "upcoming" || s === "ongoing") && (e.start_date ?? "") >= today;
    })
    .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name))
    .slice(0, 3);
}

/**
 * Happening This Week: the true 7-day window, today through today+6.
 * Includes already-running events (an event that started before today
 * and is still on overlaps the window); Date TBA excluded.
 */
export function weekEvents<T extends DirectoryEventInput>(events: T[], today: string): T[] {
  const end = addDaysIso(today, 6);
  return events
    .filter((e) => {
      const s = liveStatus(e, today);
      if (s !== "upcoming" && s !== "ongoing") return false;
      return (e.start_date ?? "") <= end && (e.end_date ?? "") >= today;
    })
    .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name));
}

/** Page a list: 4 per page for the On-now hero panel. The page is
 * clamped into range; an empty list still reports 1 page with no items. */
export const ON_NOW_PAGE_SIZE = 4;

/** Happening This Week paginates at the same 4 per page as On now. */
export const WEEK_PAGE_SIZE = 4;

export function paginate<T>(
  items: T[],
  page: number,
  perPage: number,
): { items: T[]; page: number; totalPages: number; total: number; hasPrev: boolean; hasNext: boolean } {
  const safePerPage = Math.max(1, perPage);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safePerPage));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * safePerPage;
  return {
    items: items.slice(start, start + safePerPage),
    page: safePage,
    totalPages,
    total,
    hasPrev: safePage > 1,
    hasNext: safePage < totalPages,
  };
}

/**
 * The registration deadline that actually governs an event: the
 * override-corrected deadline (already carried on the view field by
 * the server) wins; otherwise the dataset's own deadline. Null when
 * nothing was ever published. The fallback to registration_deadline
 * covers objects built without the server field.
 */
export function effectiveDeadlineOf(
  ev: Pick<DirectoryEventInput, "registration_deadline"> & { effective_registration_deadline?: string | null },
): string | null {
  return ev.effective_registration_deadline ?? ev.registration_deadline ?? null;
}

/** Whole days from today to a deadline (0 = closes today, 1 = tomorrow). */
export function daysUntilDeadline(deadlineIso: string, today: string): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((Date.parse(deadlineIso) - Date.parse(today)) / msPerDay);
}

/**
 * Registrations closing soon: the going-eligible (open) entries whose
 * effective deadline falls inside the next `windowDays` days, soonest
 * first (deadline, then name). The window is inclusive of today and of
 * today+windowDays, so on 14 Nov 2026 with the 8-day window the 21 and
 * 22 Nov deadlines (4 entries) are in and the 27 Nov one (Tata Steel
 * World 25K Kolkata) is out. Entries with no published deadline never
 * appear here.
 */
export const CLOSING_SOON_WINDOW_DAYS = 8;

export function closingSoonEntries<
  T extends Pick<DirectoryEventInput, "event_name" | "registration_deadline"> & {
    going_allowed: boolean;
    effective_registration_deadline?: string | null;
  },
>(events: T[], today: string, windowDays: number = CLOSING_SOON_WINDOW_DAYS): T[] {
  const end = addDaysIso(today, windowDays);
  return events
    .filter((e) => {
      if (!e.going_allowed) return false;
      const d = effectiveDeadlineOf(e);
      return !!d && d >= today && d <= end;
    })
    .sort(
      (a, b) =>
        effectiveDeadlineOf(a)!.localeCompare(effectiveDeadlineOf(b)!) ||
        a.event_name.localeCompare(b.event_name),
    );
}

const MONTH_NAMES = [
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
 * Registration deadlines for the calendar: the going-eligible (open)
 * entries grouped by the day of the visitor's current month their
 * effective deadline falls on, plus the open entries with no published
 * deadline (they never appear on the calendar). The grid is
 * Sunday-first; the month is the visitor's current month, so it rolls
 * with the date — on 14 Nov 2026 it is November 2026, with 21 Nov = 1,
 * 22 Nov = 3 and 27 Nov = 1.
 */
export function deadlineMonthGrid<
  T extends Pick<DirectoryEventInput, "event_name" | "registration_deadline"> & {
    going_allowed: boolean;
    effective_registration_deadline?: string | null;
  },
>(
  events: T[],
  today: string,
): {
  year: number;
  month: number;
  monthName: string;
  daysInMonth: number;
  firstWeekday: number;
  byDay: Map<number, T[]>;
  openTotal: number;
  noDeadlineCount: number;
} {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const monthPrefix = today.slice(0, 7);
  const open = events.filter((e) => e.going_allowed);
  const byDay = new Map<number, T[]>();
  let noDeadlineCount = 0;
  for (const e of open) {
    const d = effectiveDeadlineOf(e);
    if (!d) {
      noDeadlineCount += 1;
      continue;
    }
    if (d.slice(0, 7) !== monthPrefix) continue;
    const day = Number(d.slice(8, 10));
    const list = byDay.get(day) ?? [];
    list.push(e);
    byDay.set(day, list);
  }
  for (const list of byDay.values()) list.sort((a, b) => a.event_name.localeCompare(b.event_name));
  return {
    year,
    month,
    monthName: MONTH_NAMES[month - 1],
    daysInMonth,
    firstWeekday,
    byDay,
    openTotal: open.length,
    noDeadlineCount,
  };
}

/**
 * Registration deadlines in the visitor's current month, as one flat
 * list: every going-eligible (open) entry whose effective deadline
 * falls in this month, soonest first (deadline, then name). Derived
 * from deadlineMonthGrid so this list and the old month calendar could
 * never disagree about a date — the calendar grid is gone, but the
 * numbers come from the same helper. Entries with no published
 * deadline are counted in noDeadlineCount and never appear in rows.
 * On 14 Nov 2026: 5 rows (21 Nov = 1, 22 Nov = 3, 27 Nov = 1);
 * openTotal 28, noDeadlineCount 18.
 */
export interface MonthDeadlineRow<T> {
  day: number;
  date: string;
  event: T;
}

export function currentMonthDeadlines<
  T extends Pick<DirectoryEventInput, "event_name" | "registration_deadline"> & {
    going_allowed: boolean;
    effective_registration_deadline?: string | null;
  },
>(
  events: T[],
  today: string,
): {
  year: number;
  month: number;
  monthName: string;
  rows: MonthDeadlineRow<T>[];
  openTotal: number;
  noDeadlineCount: number;
} {
  const grid = deadlineMonthGrid(events, today);
  const rows: MonthDeadlineRow<T>[] = [];
  for (const day of [...grid.byDay.keys()].sort((a, b) => a - b)) {
    for (const event of grid.byDay.get(day)!) {
      rows.push({ day, date: `${grid.year}-${String(grid.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`, event });
    }
  }
  return {
    year: grid.year,
    month: grid.month,
    monthName: grid.monthName,
    rows,
    openTotal: grid.openTotal,
    noDeadlineCount: grid.noDeadlineCount,
  };
}

/**
 * Directory default sort, "Upcoming first": ongoing first, then upcoming
 * (soonest to start), then completed, then postponed/cancelled, then TBA
 * last. Within a group, earliest start first — so the first completed
 * event is the earliest-started one (Ranji Trophy). Ties break by name.
 */
export function sortUpcomingFirst<T extends DirectoryEventInput>(events: T[], today: string): T[] {
  const group = (e: T): number => {
    switch (liveStatus(e, today)) {
      case "ongoing":
        return 0;
      case "upcoming":
        return 1;
      case "completed":
        return 2;
      case "postponed":
      case "cancelled":
        return 3;
      case "tba":
        return 4;
    }
  };
  return [...events].sort(
    // v1.4.161: a dateless row sorts as "" (TBA group is last anyway,
    // so the fallback never decides a visible order).
    (a, b) => group(a) - group(b) || (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name),
  );
}

/**
 * Register link, in priority order. A link is shown only where a verified
 * URL exists — never a news article, listing or social post.
 *   1. registration_url (the event's own registration page);
 *   2. official_event_url (the organiser's official event page);
 *   3. a seeded mapping for the two verified cases where both are null.
 * The seeded mapping is the dashboard's verified Register URLs, carried
 * into the site; it is the only place a Register link comes from outside
 * the event record itself.
 */
export const SEEDED_REGISTER_URLS: Record<string, string> = {
  // Chandigarh Half Marathon — registration via Sportifi (verified 8 Nov 2026).
  "v-263": "https://sportifiindia.com/events/chm-2026",
  // HYROX Gujarat — official HYROX event page (verified 9 Nov 2026).
  "v-275": "https://hyrox.co.in/event/hyrox-gujarat/",
};

export function registerUrlFor(ev: Pick<DirectoryEventInput, "event_id" | "registration_url" | "official_event_url">): string | null {
  return ev.registration_url || ev.official_event_url || SEEDED_REGISTER_URLS[ev.event_id] || null;
}

/** Lane label: PARTICIPATE only while entries are genuinely OPEN. */
export function laneOf(goingAllowed: boolean): Lane {
  return goingAllowed ? "participate" : "follow";
}

/** Hero / KPI numbers, all computed live from the events and today. */
export function kpiNumbers(events: DirectoryEvent[], today: string) {
  let completed = 0;
  let upcoming = 0;
  let ongoing = 0;
  let tba = 0;
  for (const e of events) {
    switch (e.live_status) {
      case "completed":
        completed++;
        break;
      case "upcoming":
        upcoming++;
        break;
      case "ongoing":
        ongoing++;
        break;
      case "tba":
        tba++;
        break;
    }
  }
  const canEnter = events.filter((e) => e.follow_or_participate === "participate" || e.follow_or_participate === "both").length;
  const nOpen = events.filter((e) => e.going_allowed).length;
  // The preview's 9-tile KPI band. Every figure is computed live from
  // the events passed in — never hard-coded. For reference, on the
  // 333-event 2026 dataset they were: 328 CROSS-VERIFIED / 5 CONFIRMED;
  // International = competition_level International (56) + Continental
  // (1) = 57; With published fees = price_or_registration_fee present
  // and not literally "Not published" (50). With the 56 verified 2027
  // rows the directory total is 389: 356 CROSS-VERIFIED / 33 CONFIRMED
  // (the 2027 import contributes 28 / 28).
  const crossVerified = events.filter((e) => e.verification_status === "CROSS-VERIFIED").length;
  const confirmed = events.filter((e) => e.verification_status === "CONFIRMED").length;
  const international = events.filter((e) => e.competition_level === "International" || e.competition_level === "Continental").length;
  const withFees = events.filter((e) => e.price_or_registration_fee && e.price_or_registration_fee !== "Not published").length;
  return {
    total: events.length,
    completed,
    upcoming,
    ongoing,
    tba,
    stillToCome: upcoming + ongoing,
    canEnter,
    nOpen,
    crossVerified,
    confirmed,
    international,
    withFees,
  };
}

/** The dashboard's curated Follow list (fixed IDs — a showcase, not a rule). */
export const FOLLOW_FEATURED_ID = "v-272"; // Syed Modi India International 2026
export const FOLLOW_COMPACT_IDS = [
  "v-251", // Chennai Open 2026 (WTA 250)
  "v-243", // Senior Women's T20 Trophy 2026-27
  "v-254", // Senior National Archery Championships 2026
  "v-314", // Tata Steel World 25K Kolkata 2026
];
export const FOLLOW_ARCHIVE_IDS = [
  "v-006", // Chennai International Open Grandmaster Chess Tournament 2026
  "v-015", // Bengaluru Open 2026 (ATP Challenger 125)
  "v-020", // Tata Steel Chess India Rapid and Blitz 2026
  "v-028", // India Open 2026 (Badminton)
  "v-053", // L&T Mumbai Open WTA 125 2026
  "v-057", // Davis Cup 2026 Qualifiers Round 1 — India vs Netherlands
  "v-058", // ICC Men's T20 World Cup 2026
  "v-061", // Chennai Open Challenger 2026
];

/**
 * The Follow list showcase — the dashboard artifact's `majorsSplit` +
 * `featuredMajor`, ported faithfully (v1.3.48). The curated set is the
 * 13 IDs above; which group each one lands in is worked out from the
 * visitor's current date on every render, so the section rolls over
 * like the rest of the page:
 *  - live = upcoming or ongoing (the port's own convention, as
 *    participateShowcase does — the preview treats anything not
 *    completed as live, which differs only for a TBA major, and none
 *    of the 13 is TBA);
 *  - live sorts ongoing first (by end date, then start date), then
 *    upcoming by start date; done sorts by start date;
 *  - featured is Syed Modi (v-272) while it is live, otherwise the
 *    first live major, otherwise null (no major live);
 *  - compact is the rest of the live list; archive is the done list.
 * A name tiebreak keeps the order deterministic when two majors share
 * a date (the preview has none — its done sort leaves equal starts in
 * dataset order). `live_status` is the field the server already
 * computed for `today`, so callers pass events mapped for that day.
 */
export function followShowcase<T extends DirectoryEvent>(events: T[], today: string) {
  const byId = new Map(events.map((e) => [e.event_id, e]));
  const majors = [FOLLOW_FEATURED_ID, ...FOLLOW_COMPACT_IDS, ...FOLLOW_ARCHIVE_IDS]
    .map((id) => byId.get(id))
    .filter((e): e is T => !!e);
  const live = majors.filter((e) => e.live_status === "upcoming" || e.live_status === "ongoing");
  const done = majors.filter((e) => e.live_status === "completed");
  const byLive = (a: T, b: T) => {
    const aOn = a.live_status === "ongoing" ? 0 : 1;
    const bOn = b.live_status === "ongoing" ? 0 : 1;
    if (aOn !== bOn) return aOn - bOn;
    if (aOn === 0)
      return (
        (a.end_date ?? "").localeCompare(b.end_date ?? "") ||
        (a.start_date ?? "").localeCompare(b.start_date ?? "") ||
        a.event_name.localeCompare(b.event_name)
      );
    return (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name);
  };
  const byStart = (a: T, b: T) =>
    (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name);
  live.sort(byLive);
  done.sort(byStart);
  const featured = live.find((e) => e.event_id === FOLLOW_FEATURED_ID) ?? live[0] ?? null;
  const compact = live.filter((e) => e !== featured);
  return { featured, compact, archive: done };
}

/**
 * Events the dashboard groups as "Not yet announced" in the Participate
 * section. This is a presentation curation, not a data rule: v-265 (UST
 * Trivandrum Marathon) carries a CLOSED override (entries were open till
 * 5 Nov 2026, now closed), but the dashboard groups it as not yet
 * announced, and the port reproduces that. The going button is absent
 * either way — the group only changes the label.
 */
export const NOT_ANNOUNCED_IDS = ["v-265"];

/**
 * The Participate section is a showcase, not the full list: the next 4
 * open entries, the next 4 whose entries are closed, and the
 * not-yet-announced. The full 28 open entries live in the Directory
 * (Participate filter). All three groups are computed live, so they roll
 * as dates pass; a group is omitted when it is empty.
 */
export function participateShowcase<T extends DirectoryEvent>(events: T[], today: string) {
  const live = events.filter(
    (e) =>
      (e.follow_or_participate === "participate" || e.follow_or_participate === "both") &&
      (e.live_status === "upcoming" || e.live_status === "ongoing"),
  );
  const byStart = (a: T, b: T) =>
    (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name);
  const open = live.filter((e) => e.going_allowed).sort(byStart);
  const notOpen = live.filter((e) => !e.going_allowed).sort(byStart);
  const notAnnounced = notOpen.filter((e) => NOT_ANNOUNCED_IDS.includes(e.event_id));
  const closed = notOpen.filter((e) => !NOT_ANNOUNCED_IDS.includes(e.event_id));
  return {
    open: open.slice(0, 4),
    closed: closed.slice(0, 4),
    notAnnounced,
    openTotal: open.length,
    closedTotal: closed.length,
    notAnnouncedTotal: notAnnounced.length,
  };
}

/** Women's lane: gender Women (the import maps Girls -> Women). */
export function womenEvents<T extends DirectoryEventInput>(events: T[]): T[] {
  return events.filter((e) => e.gender_category === "Women");
}

/**
 * Canonical sport name — the artifact's `canonSport`. It merges
 * near-duplicate raw sport values (81 raw sports -> 78 canonical),
 * which is why the hero reads "78 sports", not 81.
 */
export function canonSport(sport: string): string {
  const map: Record<string, string> = {
    "multi-sport": "Multi-Sport",
    "multi-sport (beach sports)": "Multi-Sport",
    "multi-sport (school)": "Multi-Sport",
    "multi-sport (para)": "Multi-Sport",
    "winter sports": "Winter Sports",
    "functional fitness": "Functional Fitness",
    "canoe & kayak": "Canoeing & Kayak",
    canoeing: "Canoeing & Kayak",
    motorsports: "Motorsport",
    "beach sports": "Multi-Sport",
  };
  return map[String(sport || "").toLowerCase()] ?? sport;
}

/**
 * The display-category rule — the dashboard artifact's `groupOf`
 * function, recovered verbatim from its source
 * (~/workspace/ts-spaces/india-sports-events-2026/index.html). It files
 * each event's sport into one of 49 display categories; the dataset's
 * `sport_category` field (45 messy values) is NOT the grouping. Para
 * events (para_sport = 1, or a sport starting with "Para") file under
 * "Para Sports".
 */
export function groupOf(ev: Pick<DirectoryEventInput, "sport" | "para_sport">): string {
  const s = ev.sport || "";
  if (ev.para_sport === 1 || /^Para/.test(s)) return "Para Sports";
  switch (s) {
    case "Chess":
    case "Bridge":
      return "Chess & Mind Sports";
    case "Running":
      return "Marathons & Running";
    case "Athletics":
      return "Athletics";
    case "Triathlon":
      return "Triathlon & IRONMAN";
    case "Functional fitness":
    case "Functional Fitness":
      return "HYROX & Fitness";
    case "Kabaddi":
    case "Kho Kho":
    case "Mallakhamb":
    case "Kalaripayattu":
    case "Gilli-Danda":
    case "Thang-Ta":
    case "Indigenous Games":
      return "Traditional Indian Sports";
    case "Boxing":
    case "Judo":
    case "Taekwondo":
    case "Karate":
    case "Wrestling":
    case "Fencing":
    case "Wushu":
    case "Kickboxing":
    case "Muaythai":
      return "Combat Sports";
    case "Tennis":
    case "Table Tennis":
    case "Badminton":
    case "Squash":
    case "Pickleball":
    case "Billiards and Snooker":
      return "Racquet & Cue Sports";
    case "Swimming":
    case "Open-water swimming":
    case "Aquatics":
    case "Rowing":
    case "Sailing":
    case "Surfing":
    case "Windsurfing":
    case "Canoeing":
    case "Canoe & Kayak":
      return "Water Sports";
    case "Winter sports":
    case "Winter Sports":
    case "Ice Hockey":
      return "Winter Sports";
    case "Motorsport":
    case "Motorsports":
      return "Motorsport";
    case "Obstacle course racing":
      return "Obstacle Racing";
  }
  if (/^Multi/.test(s) || s === "Beach Sports") return "Multi-Sport Games";
  return s;
}

/** The artifact's hardcoded Popular order (Cricket first, not the count ranking). */
export const POPULAR_CATEGORIES = [
  "Cricket",
  "Racquet & Cue Sports",
  "Combat Sports",
  "Chess & Mind Sports",
  "Traditional Indian Sports",
  "Marathons & Running",
  "Athletics",
  "Para Sports",
];

/**
 * Category grid, grouped by the artifact's 49 display categories
 * (`groupOf`). Top 8 is the artifact's hardcoded POPULAR order; the
 * full list is A–Z. Each entry also carries the raw sports filed under
 * it, so the grid's search finds a category by a sport name
 * ("badminton" finds Racquet & Cue Sports), as the artifact's does.
 * totalSports is the distinct canonical-sport count (79 on the 389-event
 * 2026–27 dataset: 82 raw sport strings, the four Multi-sport variants —
 * open, beach, para, school — canonicalised to one); the total is
 * events.length (389 once the 56 verified 2027 rows land).
 */
export function categoryGroups<T extends DirectoryEventInput>(events: T[]) {
  const counts = new Map<string, number>();
  const sportsByGroup = new Map<string, Set<string>>();
  const sports = new Set<string>();
  for (const e of events) {
    const g = groupOf(e);
    counts.set(g, (counts.get(g) ?? 0) + 1);
    if (!sportsByGroup.has(g)) sportsByGroup.set(g, new Set());
    sportsByGroup.get(g)!.add(e.sport);
    sports.add(canonSport(e.sport));
  }
  const all = [...counts.entries()]
    .map(([name, count]) => ({
      name,
      count,
      sports: [...(sportsByGroup.get(name) ?? [])].sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const byName = new Map(all.map((c) => [c.name, c]));
  const top8 = POPULAR_CATEGORIES.map((name) => byName.get(name)).filter(
    (c): c is { name: string; count: number; sports: string[] } => !!c,
  );
  return { top8, all, totalSports: sports.size, totalCategories: all.length, totalEvents: events.length };
}

/**
 * Insights ("2026–27 IN NUMBERS"), computed from the events. The three
 * views have different denominators, and the page's reconciliation note
 * explains each. The bars and heatmap span every directory year in the
 * data (2026–27 once the 2027 rows land; 2026 only on the 2026-only
 * dataset), chronological, 12 slots per year — `monthly[i]` is the
 * year-month `monthLabels[i]` ("Jan 2026", …, "Dec 2027"):
 *   - monthly bars count events by start month — only events with a
 *     fixed start date in a directory year (on the 2026 dataset: 5
 *     began in 2025, 3 have no fixed start date, so the bars sum to
 *     325, not 333);
 *   - state totals count every event with a host state, any start year
 *     (the 3 nationwide events have no single host state, so they sum
 *     to 330 on the 2026 dataset);
 *   - the heatmap is state x month, each event counted once in its
 *     first directory month (its start month, or January of the first
 *     directory year for the ones that began before it and ran in) —
 *     so it is short of the state total (330) by exactly the 3 events
 *     with no fixed start date: 327 on the 2026 dataset.
 * The denominators are never hard-coded: monthlyTotal, stateTotal and
 * heatmapTotal are computed here and the page displays them.
 */
export function insightsNumbers(events: DirectoryEventInput[]) {
  const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  // Directory years present in the data (contiguous range from the
  // earliest fixed-start year, 2026 on). On the 2026-only dataset
  // this is [2026]; once the 2027 rows land it is [2026, 2027].
  const fixedYears = events
    .filter((e) => hasFixedStartDate(e))
    .map((e) => Number((e.start_date ?? "").slice(0, 4)) || 2026)
    .filter((y) => y >= 2026);
  const firstYear = fixedYears.length ? Math.min(...fixedYears) : 2026;
  const lastYear = fixedYears.length ? Math.max(...fixedYears) : 2026;
  const years: number[] = [];
  for (let y = firstYear; y <= lastYear; y++) years.push(y);
  const slots = years.length * 12;
  const monthLabels: string[] = [];
  const monthShortLabels: string[] = [];
  for (const y of years) {
    for (let i = 0; i < 12; i++) {
      monthLabels.push(`${MONTH_SHORT[i]} ${y}`);
      monthShortLabels.push(`${MONTH_SHORT[i]} ${String(y).slice(2)}`);
    }
  }
  const monthly = Array.from({ length: slots }, () => 0);
  const stateTotals = new Map<string, number>();
  const heatmap = new Map<string, number[]>(); // state -> [12 months per directory year]
  let pre2026Starts = 0;
  let noFixedStart = 0;
  let nationwide = 0;
  let heatmapTotal = 0;
  for (const e of events) {
    const state = e.state_or_union_territory;
    const hasState = !!state && state !== "Multiple";
    if (!hasState) nationwide++;
    else stateTotals.set(state, (stateTotals.get(state) ?? 0) + 1);
    if (!hasFixedStartDate(e)) {
      noFixedStart++;
      continue;
    }
    const startYear = Number((e.start_date ?? "").slice(0, 4));
    if (startYear < firstYear) {
      pre2026Starts++;
      // Still in the heatmap: it was on in January of the first
      // directory year (its first directory month).
      if (hasState && (e.end_date ?? "") >= `${firstYear}-01-01`) {
        if (!heatmap.has(state)) heatmap.set(state, Array.from({ length: slots }, () => 0));
        heatmap.get(state)![0]++;
        heatmapTotal++;
      }
      continue;
    }
    const slot = (startYear - firstYear) * 12 + (Number((e.start_date ?? "").slice(5, 7)) - 1);
    monthly[slot]++;
    if (hasState) {
      if (!heatmap.has(state)) heatmap.set(state, Array.from({ length: slots }, () => 0));
      heatmap.get(state)![slot]++;
      heatmapTotal++;
    }
  }
  const monthlyTotal = monthly.reduce((a, b) => a + b, 0);
  const stateTotal = [...stateTotals.values()].reduce((a, b) => a + b, 0);
  return { years, monthly, monthLabels, monthShortLabels, monthlyTotal, pre2026Starts, noFixedStart, nationwide, stateTotals, stateTotal, heatmap, heatmapTotal };
}

/**
 * Display place line for an event card / hero / rail row (v4.0.6).
 * The directory API maps a missing city/state to the placeholders
 * "Multiple" (multi-venue / no Indian state) and "TBC" (unpublished
 * city) — neither is a place, so both are dropped here along with
 * nulls (v-351 hub cards read "Lahore and Islamabad, Multiple"
 * before this). The country is only appended when a real city/state
 * survives: a place row must never read just "India", and a card
 * with no city shows the empty label. No place is invented.
 */
export function eventPlaceLabel(
  city: string | null | undefined,
  state: string | null | undefined,
  country?: string | null,
  emptyLabel = "City not published",
): string {
  const base = dedupePlaceParts(city, state);
  if (base.length === 0) return emptyLabel;
  return dedupePlaceParts(...base, country).join(", ");
}

/** Resolve an event's map coordinates: exact lat/lng, else its city. */
export function resolveEventCoords(
  ev: Pick<DirectoryEventInput, "latitude" | "longitude" | "city" | "state_or_union_territory">,
  cityCoords: Record<string, { lat: number; lng: number }>,
): { lat: number; lng: number } | null {
  if (ev.latitude && ev.longitude) return { lat: ev.latitude, lng: ev.longitude };
  const city = ev.city;
  if (!city || city === "Multiple" || city === "TBC") return null;
  const exact = cityCoords[`${city}||${ev.state_or_union_territory}`];
  if (exact) return exact;
  const prefix = `${city}||`;
  for (const [key, value] of Object.entries(cityCoords)) {
    if (key.startsWith(prefix)) return value;
  }
  return null;
}

/** How many of the events can be plotted (city-level pins). */
export function plottedCount(
  events: DirectoryEventInput[],
  cityCoords: Record<string, { lat: number; lng: number }>,
): number {
  return events.filter((e) => resolveEventCoords(e, cityCoords) !== null).length;
}

/**
 * State Explorer summaries, computed from the verified events (not
 * from the stored state summaries, which also count older seed rows).
 * completeness is 100 for every state — every event on the page is
 * verified (CROSS-VERIFIED or CONFIRMED). majorEvents are the state's
 * next 3 events to begin. `monthly` is year-aware (v1.4.20): one slot
 * per month per directory year in the data (12 on the 2026-only
 * dataset, 24 once the 2027 rows land), chronological — `monthlyYears`
 * names the years, so Jan 2026 and Jan 2027 never merge.
 */
export interface DirectoryStateSummary {
  state: string;
  count: number;
  sports: Record<string, number>;
  monthly: number[];
  /** The directory years `monthly` spans, in order (e.g. [2026, 2027]). */
  monthlyYears: number[];
  majorEvents: string[];
  completeness: number;
  upcomingCount: number;
  cities: string[];
  /** Country of the region's events, when they all agree ("India" for
   *  the 36 states & UTs; "South Korea" for Chungcheong, v-366's host
   *  region). Null when the region's events disagree or carry no
   *  country — the headline count then treats it as Indian (see
   *  countIndianStates), preserving the old behaviour for fixtures
   *  without country data. */
  country: string | null;
}

export function buildStateSummaries(events: DirectoryEventInput[], today: string): DirectoryStateSummary[] {
  // Directory years in this data (contiguous range from the earliest
  // fixed-start year, 2026 on) — [2026] on the 2026-only dataset.
  const fixedYears = events
    .filter((e) => hasFixedStartDate(e))
    .map((e) => Number((e.start_date ?? "").slice(0, 4)) || 2026)
    .filter((y) => y >= 2026);
  const firstYear = fixedYears.length ? Math.min(...fixedYears) : 2026;
  const lastYear = fixedYears.length ? Math.max(...fixedYears) : 2026;
  const monthlyYears: number[] = [];
  for (let y = firstYear; y <= lastYear; y++) monthlyYears.push(y);
  const slots = monthlyYears.length * 12;

  const byState = new Map<string, DirectoryEventInput[]>();
  for (const e of events) {
    const state = e.state_or_union_territory;
    if (!state || state === "Multiple") continue;
    if (!byState.has(state)) byState.set(state, []);
    byState.get(state)!.push(e);
  }
  const out: DirectoryStateSummary[] = [];
  for (const [state, list] of byState) {
    const sports: Record<string, number> = {};
    const monthly = Array.from({ length: slots }, () => 0);
    const cities = new Set<string>();
    // v1.4.21: the region's country, for the states-&-UTs headline.
    // Unanimous when every event that carries a country agrees.
    const countries = new Set(list.map((e) => e.country).filter((c): c is string => !!c));
    const country = countries.size === 1 ? [...countries][0] : null;
    let upcomingCount = 0;
    for (const e of list) {
      sports[e.sport] = (sports[e.sport] ?? 0) + 1;
      if (e.city && e.city !== "TBC") cities.add(e.city);
      const s = liveStatus(e, today);
      if (s === "upcoming" || s === "ongoing") upcomingCount++;
      if (hasFixedStartDate(e)) {
        const y = Number((e.start_date ?? "").slice(0, 4));
        const m = y < firstYear ? 0 : (y - firstYear) * 12 + (Number((e.start_date ?? "").slice(5, 7)) - 1);
        monthly[m]++;
      }
    }
    const majorEvents = list
      .filter((e) => ["ongoing","upcoming"].includes(liveStatus(e, today)) && (e.start_date ?? "") >= today)
      .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name))
      .slice(0, 3)
      .map((e) => e.event_name);
    out.push({
      state,
      count: list.length,
      sports,
      monthly,
      monthlyYears,
      majorEvents,
      completeness: 100,
      upcomingCount,
      cities: [...cities].sort(),
      country,
    });
  }
  return out.sort((a, b) => b.count - a.count || a.state.localeCompare(b.state));
}

/**
 * How many of the explorer's regions are Indian states & UTs (v1.4.21).
 * A region counts when its events are in India — or when no country was
 * recorded for it, which keeps hand-built fixtures (no country field)
 * counting exactly as before. Foreign host regions (Chungcheong, South
 * Korea — v-366) do not count: on the 389-event directory this is 36
 * of 37 regions. The region itself stays in the explorer; only the
 * headline count changes.
 */
export function countIndianStates(summaries: Pick<DirectoryStateSummary, "country">[]): number {
  return summaries.filter((s) => s.country == null || s.country === "India").length;
}
