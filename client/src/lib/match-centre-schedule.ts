/* Dynamic "Next six days" panel (v1.4.199).
 *
 * WHY THIS EXISTS: the panel used to render the hardcoded NEXT_SIX_DAYS
 * constant (six days from 8 Dec 2026, "Today"/"Tomorrow" frozen). Aman
 * reported 10 Dec 2026 that it still said "Tue 8 Dec, Today" and
 * "Wed 9 Dec, Tomorrow" — the panel must roll with the visitor's date.
 *
 * WINDOW vs SNAPSHOT — different things, do not merge them:
 *   - The six-day window starts on the VISITOR'S current IST date
 *     (the /api/events/directory response's `today`, else the client's
 *     istDateOf(new Date())). It rolls every day.
 *   - The board snapshot date still derives from the newest STORY date
 *     only (v1.4.198, match-centre-wire.ts deriveBoardSnapshotDate) —
 *     never from a fixture or future date. A new wire story moves the
 *     snapshot; the six-day window moving does not.
 *
 * ENTRY SOURCING — two sources, marquee first within a day:
 *   (a) Verified directory events (GET /api/events/directory). Only
 *       verification_status CONFIRMED or CROSS-VERIFIED. Each event
 *       appears exactly ONCE in the window: "begins" on its start day
 *       (multi-day), plain on a single day inside the window, "ends"
 *       on its end day when it started before the window, "continues"
 *       on day 0 only when it spans the whole window. TBA-dated events
 *       (no fixed start date) never appear.
 *   (b) Marquee Desk fixtures NOT in the directory — the small explicit
 *       MARQUEE_SCHEDULE below. This settles the open §192.4
 *       marquee-fixtures question for this panel: marquee items are a
 *       dated explicit list in this module, each citing its tree source
 *       in a comment. Nothing here is invented; these are the existing
 *       verified states from match-centre-board.ts (WCC_LENS /
 *       the Desk draw story / the FIDE Regulations schedule in the
 *       LENS SOURCE comment). v1.4.200: the board's FIXTURE_SPECS
 *       are gone with the fixture cards. When a marquee fixture's date passes, its line simply
 *       falls out of the window — no code change needed to stop showing
 *       it, and no new marquee item appears here without a verified
 *       source being cited beside it.
 *
 * TIMES: only the two WCC games carry a published start instant
 * (startsAt); every other line is dates only, never an invented time.
 * The render formats startsAt through the v1.4.196 timezone selector.
 *
 * Pure module: no DOM, no fetch, no React — unit-testable in Node.
 * Date arithmetic is UTC math only (the same UTC-noon trick dayLabel
 * uses), never local-time math, so the window is identical in any
 * visitor timezone.
 */

import { WCC_GAME13_STARTS_AT, WCC_GAME14_STARTS_AT } from "./match-centre-board";
import { hasFixedStartDate, type DirectoryEventInput } from "@shared/events-directory";

export type ScheduleTag = "Today" | "Tomorrow";

export interface ScheduleEntry {
  key: string;
  text: string;
  eventId?: string;
  time?: string;
  startsAt?: string;
  kind: "directory" | "marquee";
}

export interface ScheduleDay {
  date: string;
  tag?: ScheduleTag;
  items: ScheduleEntry[];
}

/** "2026-12-10" plus n days — UTC arithmetic, no timezone drift. */
export function addDays(isoDate: string, n: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Six consecutive days from `today` (an IST yyyy-mm-dd date): day 0
 * is "Today", day 1 is "Tomorrow", days 2–5 carry no tag. */
export function sixDayWindow(today: string): { date: string; tag?: ScheduleTag }[] {
  return Array.from({ length: 6 }, (_, i) => ({
    date: addDays(today, i),
    ...(i === 0 ? { tag: "Today" as ScheduleTag } : i === 1 ? { tag: "Tomorrow" as ScheduleTag } : {}),
  }));
}

/* ------------------------------------------------------------------ */
/* Date-range label — mirrors the static panel's rendering             */
/* ------------------------------------------------------------------ */

/** "2026-12-09"–"2026-12-12" -> "9–12 Dec"; cross-month
 * "2026-06-26"–"2026-07-18" -> "26 Jun–18 Jul". The year is never
 * shown (same as the static panel). */
export function dateRangeLabel(start: string, end: string): string {
  const s = new Date(`${start}T12:00:00Z`);
  const e = new Date(`${end}T12:00:00Z`);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (s.getUTCMonth() === e.getUTCMonth() && s.getUTCFullYear() === e.getUTCFullYear()) {
    return `${s.getUTCDate()}–${e.getUTCDate()} ${months[s.getUTCMonth()]}`;
  }
  return `${s.getUTCDate()} ${months[s.getUTCMonth()]}–${e.getUTCDate()} ${months[e.getUTCMonth()]}`;
}

/* ------------------------------------------------------------------ */
/* Marquee Desk fixtures not in the directory                          */
/* ------------------------------------------------------------------ */

/** One explicit dated entry. It renders on its date whenever that
 * date falls inside the six-day window, and nowhere else. */
export interface MarqueeEntry {
  date: string;
  key: string;
  text: string;
  startsAt?: string;
}

export const MARQUEE_SCHEDULE: MarqueeEntry[] = [
  {
    date: "2026-12-09",
    key: "bwf-finals-begins",
    // Source: the Desk draw story, 7 Dec 2026
    // (sindhu-lakshya-world-tour-finals-draw-hangzhou-2026). Window
    // 9–13 Dec, Hangzhou.
    text: "BWF World Tour Finals begin, Hangzhou (9–13 Dec). Sindhu in Group A, Lakshya in Group B",
  },
  {
    date: "2026-12-09",
    key: "wcc-rest-day",
    // Source: FIDE Regulations schedule quoted in the WCC_LENS
    // comment in match-centre-board.ts — 9 Dec rest day, Geneva.
    text: "World Chess Championship — rest day, Geneva",
  },
  {
    date: "2026-12-10",
    key: "wcc-game-13",
    // Source: WCC_LENS.nextGame in match-centre-board.ts +
    // FIDE Regulations (3:00 pm Geneva CET = 7:30 pm IST).
    text: "World Chess Championship, Game 13 — Sindarov has White",
    startsAt: WCC_GAME13_STARTS_AT,
  },
  {
    date: "2026-12-11",
    key: "wcc-game-14",
    // Source: WCC_LENS.game14 in match-centre-board.ts + FIDE
    // Regulations (3:00 pm Geneva CET = 7:30 pm IST), if needed.
    text: "World Chess Championship, Game 14 — if needed",
    startsAt: WCC_GAME14_STARTS_AT,
  },
  {
    date: "2026-12-12",
    key: "wcc-tiebreak",
    // Source: WCC_LENS.tiebreak in match-centre-board.ts + FIDE
    // Regulations — time not published; closing ceremony same day.
    text: "World Chess Championship tiebreaks, if the match is 7–7 — time not published; closing ceremony",
  },
  {
    date: "2026-12-13",
    key: "bwf-finals-final-day",
    // Source: the Desk draw story, 7 Dec 2026
    // (sindhu-lakshya-world-tour-finals-draw-hangzhou-2026) — final
    // day of the 9–13 Dec window, Hangzhou.
    text: "BWF World Tour Finals — final day of the 9–13 Dec window, Hangzhou",
  },
  // NOTE on the BWF middle days (10–12 Dec): the static panel carried
  // no BWF line on those days, and none is added here. A 6-day window
  // can never sit entirely inside the 5-day 9–13 Dec window, so the
  // directory "continues" case cannot arise for the BWF Finals; the
  // window's begins (9 Dec) and final-day (13 Dec) entries above are
  // the whole BWF story for this panel.
];

/* ------------------------------------------------------------------ */
/* Directory entries                                                   */
/* ------------------------------------------------------------------ */

const VERIFIED_STATUSES = new Set(["CONFIRMED", "CROSS-VERIFIED"]);

/** "Ahmedabad" / "Kisama" / "" — city, else state/UT, else country;
 * empty when the event publishes no place at all. */
export function eventPlace(ev: Pick<DirectoryEventInput, "city" | "state_or_union_territory" | "country">): string {
  return (ev.city || ev.state_or_union_territory || ev.country || "").trim();
}

/** The panel text for one directory event on its placement day, with
 * the ", {place}" part omitted when no place is published. */
function directoryEntryText(
  ev: Pick<DirectoryEventInput, "event_name" | "city" | "state_or_union_territory" | "country">,
  verb: "begins" | "ends" | "continues" | null,
  start: string,
  end: string,
): string {
  const place = eventPlace(ev);
  const suffix = place ? `, ${place}` : "";
  if (verb === "begins") return `${ev.event_name} begins${suffix} (${dateRangeLabel(start, end)})`;
  if (verb === "ends") return `${ev.event_name} ends${suffix}`;
  if (verb === "continues") return `${ev.event_name} continues${suffix}`;
  return `${ev.event_name}${suffix}`;
}

/**
 * Place one verified directory event into the window, if it overlaps
 * it. Returns at most one { date, entry }: each event appears exactly
 * once — "begins" on its start day (multi-day, start inside the
 * window), plain on a single day inside the window, "ends" on its end
 * day (started before the window), "continues" on day 0 only (spans
 * the whole window). Unverified events, events with no fixed start
 * date (TBA), and events outside the window return null.
 */
export function placeDirectoryEvent(
  ev: DirectoryEventInput,
  windowStart: string,
  windowEnd: string,
): { date: string; entry: ScheduleEntry } | null {
  if (["COMPLETED","CANCELLED","POSTPONED"].includes(ev.event_status)) return null;
  if (!VERIFIED_STATUSES.has(ev.verification_status)) return null;
  if (!ev.start_date || !hasFixedStartDate(ev)) return null;
  const start = ev.start_date;
  const end = ev.end_date && ev.end_date >= start ? ev.end_date : start;
  if (start > windowEnd || end < windowStart) return null;

  const base: Omit<ScheduleEntry, "text"> = {
    key: `ev:${ev.event_id}`,
    eventId: ev.event_id,
    kind: "directory",
  };
  if (start >= windowStart && start <= windowEnd && end > start) {
    return { date: start, entry: { ...base, text: directoryEntryText(ev, "begins", start, end) } };
  }
  if (start === end) {
    // Single day inside the window (start <= windowEnd and
    // end >= windowStart already hold here).
    return { date: start, entry: { ...base, text: directoryEntryText(ev, null, start, end) } };
  }
  if (end >= windowStart && end <= windowEnd && start < windowStart) {
    return { date: end, entry: { ...base, text: directoryEntryText(ev, "ends", start, end) } };
  }
  if (start < windowStart && end > windowEnd) {
    return { date: windowStart, entry: { ...base, text: directoryEntryText(ev, "continues", start, end) } };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Build the six-day schedule                                          */
/* ------------------------------------------------------------------ */

/**
 * The six-day window from `today` with entries per day. Marquee
 * entries render first within a day, then directory entries sorted by
 * (start_date, end_date, event_id). A day with no entries from either
 * source keeps its date row with items: [] — the render shows an
 * honest "No events listed" line; no entries are invented.
 *
 * `marquee` defaults to MARQUEE_SCHEDULE; pass [] to build a
 * directory-only schedule (tests do this to pin the directory rules
 * without the marquee list).
 */
export function buildSixDaySchedule(
  today: string,
  directoryEvents: readonly DirectoryEventInput[],
  marquee: readonly MarqueeEntry[] = MARQUEE_SCHEDULE,
): ScheduleDay[] {
  const window = sixDayWindow(today);
  const windowStart = window[0].date;
  const windowEnd = window[window.length - 1].date;

  const byDate = new Map<string, ScheduleEntry[]>();
  for (const d of window) byDate.set(d.date, []);

  for (const m of marquee) {
    const list = byDate.get(m.date);
    if (!list) continue;
    list.push({ key: `mq:${m.key}`, text: m.text, startsAt: m.startsAt, kind: "marquee" });
  }

  const placed: { date: string; entry: ScheduleEntry; start: string; end: string }[] = [];
  for (const ev of directoryEvents) {
    const p = placeDirectoryEvent(ev, windowStart, windowEnd);
    if (!p) continue;
    const start = ev.start_date!;
    const end = ev.end_date && ev.end_date >= start ? ev.end_date : start;
    placed.push({ date: p.date, entry: p.entry, start, end });
  }
  placed.sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1
    : a.start < b.start ? -1 : a.start > b.start ? 1
    : a.end < b.end ? -1 : a.end > b.end ? 1
    : a.entry.eventId! < b.entry.eventId! ? -1 : a.entry.eventId! > b.entry.eventId! ? 1 : 0,
  );
  for (const p of placed) byDate.get(p.date)!.push(p.entry);

  return window.map((d) => ({ date: d.date, tag: d.tag, items: byDate.get(d.date)! }));
}
