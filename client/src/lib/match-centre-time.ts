/**
 * Match Centre timezone selector (v1.4.196).
 *
 * The board was written entirely in IST (with an SGT cross-reference
 * on the Game 13 fixture). The hero now carries an IST / SGT / Local
 * segmented control; every clock time on the Match Centre page
 * renders through the chosen zone and the choice persists in
 * localStorage as `mc-tz` — the same pattern as the board's
 * `mc-saved` / `mc-follow` keys. Default IST, so the page reads
 * exactly as it did before the selector existed.
 *
 * Zone abbreviations are NOT taken from Intl's timeZoneName: under
 * the site's en-IN locale Node/ICU renders Asia/Singapore as
 * "GMT+8", while the board's published wording is "SGT". IST and
 * SGT therefore carry fixed labels; only Local takes its
 * abbreviation from Intl (whatever the visitor's browser reports —
 * "EST", "GMT+8", "UTC", …).
 *
 * Pure except for the localStorage persistence helpers, which are
 * guarded and never throw (storage unavailable → in-memory default).
 */

/** The three zones the selector offers. */
export type McZone = "IST" | "SGT" | "Local";

/** localStorage key for the visitor's zone choice. */
export const MC_TZ_KEY = "mc-tz";

/** The selector's zones, in display order. */
export const MC_ZONES: McZone[] = ["IST", "SGT", "Local"];

/** The page's home zone, and the default before a visitor chooses. */
export const DEFAULT_MC_ZONE: McZone = "IST";

/**
 * The board snapshot's as-of time of day, carried over from the
 * 8 Dec snapshot: no published as-of time exists for 9 Dec, so the
 * snapshot is 8:00 pm SGT on the snapshot date (see
 * BOARD_SNAPSHOT_INSTANT in match-centre-board.ts). It must move
 * with the snapshot date when a published as-of time exists.
 */
export const SNAPSHOT_ASOF_TIME = "20:00:00+08:00";

const ZONE_TZ: Record<Exclude<McZone, "Local">, string> = {
  IST: "Asia/Kolkata",
  SGT: "Asia/Singapore",
};

const ZONE_LABEL: Record<Exclude<McZone, "Local">, string> = {
  IST: "IST",
  SGT: "SGT",
};

/** Unknown or missing stored values fall back to the IST default, never to a broken view. */
export function parseMcZone(value: string | null | undefined): McZone {
  return value === "IST" || value === "SGT" || value === "Local" ? value : DEFAULT_MC_ZONE;
}

/** Read the visitor's stored zone choice (IST when nothing is stored). Never throws. */
export function loadMcZone(): McZone {
  try {
    if (typeof localStorage === "undefined") return DEFAULT_MC_ZONE;
    return parseMcZone(localStorage.getItem(MC_TZ_KEY));
  } catch {
    return DEFAULT_MC_ZONE;
  }
}

/** Persist the visitor's zone choice. Never throws. */
export function saveMcZone(zone: McZone): void {
  try {
    localStorage.setItem(MC_TZ_KEY, zone);
  } catch {
    /* storage unavailable — the choice stays in-memory for this visit */
  }
}

function timeZoneOf(zone: McZone): string | undefined {
  return zone === "Local" ? undefined : ZONE_TZ[zone];
}

function parseInstant(iso: string): Date | null {
  const d = new Date(iso);
  return Number.isNaN(+d) ? null : d;
}

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPart["type"]): string {
  return parts.find((p) => p.type === type)?.value ?? "";
}

/**
 * Render one ISO instant's clock time in an explicit IANA zone
 * (undefined = the visitor's local zone): "7:30 pm IST",
 * "10:00 pm GMT+8", "9:00 am EST". The abbreviation is Intl's
 * short zone name for that zone — for Singapore under en-IN that
 * is "GMT+8", which formatMcTime below replaces with the board's
 * fixed "SGT". "" when the instant is unparseable.
 */
export function formatTimeInZone(iso: string, timeZone: string | undefined): string {
  const d = parseInstant(iso);
  if (!d) return "";
  const parts = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
    timeZoneName: "short",
  }).formatToParts(d);
  const label = part(parts, "timeZoneName");
  const time = `${part(parts, "hour")}:${part(parts, "minute")} ${part(parts, "dayPeriod")}`;
  return label ? `${time} ${label}` : time;
}

/**
 * Render one ISO instant's clock time in a selector zone:
 * "7:30 pm IST" / "10:00 pm SGT" / the local equivalent with its
 * own abbreviation. "" when the instant is unparseable.
 */
export function formatMcTime(iso: string, zone: McZone): string {
  const d = parseInstant(iso);
  if (!d) return "";
  if (zone === "Local") return formatTimeInZone(iso, undefined);
  // Intl's short name for Singapore is "GMT+8" under en-IN; the
  // board's published wording is "SGT", so the trailing
  // abbreviation is replaced with the fixed zone label.
  return formatTimeInZone(iso, ZONE_TZ[zone]).replace(/ [^ ]+$/, ` ${ZONE_LABEL[zone]}`);
}

/** Render one ISO instant's calendar date in a selector zone: "9 Dec 2026" — the same form the news card used before (no weekday; only the zone changes). "" when unparseable. */
export function formatMcDate(iso: string, zone: McZone): string {
  return formatDate(iso, zone, false);
}

function formatDate(iso: string, zone: McZone, withWeekday: boolean): string {
  const d = parseInstant(iso);
  if (!d) return "";
  const parts = new Intl.DateTimeFormat("en-IN", {
    ...(withWeekday ? { weekday: "short" as const } : {}),
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: timeZoneOf(zone),
  }).formatToParts(d);
  const day = part(parts, "day");
  const month = part(parts, "month");
  const year = part(parts, "year");
  const weekday = part(parts, "weekday");
  return withWeekday ? `${weekday} ${day} ${month} ${year}` : `${day} ${month} ${year}`;
}

/** Render one ISO instant's date + clock time in a selector zone: "Wed 9 Dec 2026, 7:30 pm IST" — the snapshot label's form, weekday included. "" when unparseable. */
export function formatMcDateTime(iso: string, zone: McZone): string {
  const date = formatDate(iso, zone, true);
  const time = formatMcTime(iso, zone);
  return date && time ? `${date}, ${time}` : "";
}

/**
 * Resolve a snapshot input to its full as-of instant. A full ISO
 * instant is used as-is; a date-only "2026-12-09" takes the
 * documented as-of time (8:00 pm SGT, SNAPSHOT_ASOF_TIME) — the
 * date alone carries no time to render. Never invents a different
 * time: the as-of time is the one carried over from the 8 Dec
 * snapshot, and it must move with the date when a published as-of
 * time exists.
 */
export function snapshotInstant(isoDate: string): string {
  const s = isoDate.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T${SNAPSHOT_ASOF_TIME}` : s;
}

/**
 * Render the board snapshot label in a selector zone:
 * "Wed 9 Dec 2026, 5:30 pm IST" / "Wed 9 Dec 2026, 8:00 pm SGT" /
 * the local equivalent. The date is the snapshot date rendered in
 * the chosen zone, never a future fixture date (Game 13 was 10 Dec;
 * it is a result now, not a future fixture).
 */
export function formatSnapshotLabel(isoDate: string, zone: McZone): string {
  return formatMcDateTime(snapshotInstant(isoDate), zone);
}

/**
 * Render a fixture's published ISO start in a selector zone:
 * "7:30 pm IST" / "10:00 pm SGT" / the local equivalent. "" when
 * the start is unparseable.
 */
export function formatFixtureTime(startsAt: string, zone: McZone): string {
  return formatMcTime(startsAt, zone);
}

/**
 * Derive a fixtures-feed instant from its "HH:MM" wall time and its
 * YYYY-MM-DD date. The feed's own UI already asserts the wall time
 * is IST ("Starts 19:30 IST"); this preserves that assertion in the
 * chosen zone instead of inventing a new one. Null when either part
 * is missing or malformed — the caller then falls back to the
 * unconverted "Starts HH:MM IST" rendering.
 */
export function fixtureFeedInstant(date: string | undefined, time: string | undefined): string | null {
  if (!date || !time) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  return `${date}T${time}:00+05:30`;
}

/** Render a fixtures-feed wall time in a selector zone. "" when the date/time cannot form an instant. */
export function formatFixtureFeedTime(date: string | undefined, time: string | undefined, zone: McZone): string {
  const iso = fixtureFeedInstant(date, time);
  return iso ? formatMcTime(iso, zone) : "";
}
