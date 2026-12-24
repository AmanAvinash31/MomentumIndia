/**
 * Event-detail page helpers (v1.4.85) — the approved event-page redesign
 * ported as a general template. Every value here is a pure derivation
 * from the event record, the directory row, the Match Centre feed match
 * or the visitor's current date. Nothing is invented.
 *
 * Two facts in the preview live only in the dataset's re-verification
 * notes, which the import scripts deliberately do NOT import into the
 * database ("Dropped JSON-only fields (intentionally not imported):
 * merged_from, notes. The notes stay in the research file."). Those few
 * verified facts are carried here as VERIFIED_EVENT_EXTRAS — a small,
 * cited override map, one entry per fact, each traceable to the record's
 * own note — rather than overturning that import decision. Everything
 * else in this module reads runtime fields only.
 */
import { addDaysIso, eventPlaceLabel, hasFixedStartDate, isTentative, liveStatus } from "@shared/events-directory";
import { eventDateLine, formatEventDateBadge } from "./events-directory";
import type { AgentResult } from "./event-results";
import type { DirectoryPageEvent, SportingEvent } from "./events-types";

/** The fields the helpers read — looser than SportingEvent on purpose:
 * the API returns SQLite rows (para_sport / recurring_event are 0/1,
 * date_status/date_precision arrive in mixed case), while tests pass
 * the JSON records (booleans, exact strings). */
export type EventRecordLike = Pick<
  SportingEvent,
  | "event_id"
  | "event_name"
  | "official_event_name"
  | "sport"
  | "discipline"
  | "sport_category"
  | "event_type"
  | "competition_level"
  | "gender_category"
  | "age_category"
  | "country"
  | "state_or_union_territory"
  | "city"
  | "venue"
  | "venue_address"
  | "organizer"
  | "governing_federation"
  | "event_description"
  | "competition_format"
  | "registration_url"
  | "official_event_url"
  | "verification_status"
  | "last_verified_at"
  | "event_status"
  | "price_or_registration_fee"
  | "registration_deadline"
  | "follow_or_participate"
  | "expected_participants"
  | "national_or_international_significance"
> & {
  // v1.4.161: nullable — a TBA record (v-322) stores NULL dates.
  start_date: string | null;
  end_date: string | null;
  date_precision: string;
  date_status: string;
  para_sport?: number | boolean | null;
  recurring_event?: number | boolean | null;
};

/* ------------------------------------------------------------------ */
/* Hero colour                                                         */
/* ------------------------------------------------------------------ */

/**
 * Hero band gradient (from → to), sampled from the approved preview:
 * Athletics #eb600f → #ff9832, Cricket #15803d → #16a34a (the preview's
 * bands are left-to-right gradients). Every sport in the 389-event
 * dataset has an entry; an unknown sport falls back to a deterministic
 * pick from the same palette (hash of the sport name), so no event ever
 * renders an unstyled hero. All stops are dark enough for white text.
 */
export const SPORT_HERO_COLORS: Record<string, [string, string]> = {
  Aquatics: ["#0369a1", "#0ea5e9"],
  Archery: ["#365314", "#84cc16"],
  "Arm Wrestling": ["#7f1d1d", "#ef4444"],
  Athletics: ["#eb600f", "#ff9832"],
  Badminton: ["#6d28d9", "#8b5cf6"],
  "Ball Badminton": ["#6d28d9", "#8b5cf6"],
  Baseball: ["#1e3a8a", "#3b82f6"],
  Basketball: ["#c2410c", "#f97316"],
  "Billiards and Snooker": ["#14532d", "#16a34a"],
  Bodybuilding: ["#78350f", "#d97706"],
  Boxing: ["#7f1d1d", "#ef4444"],
  Bridge: ["#44403c", "#a8a29e"],
  Canoeing: ["#075985", "#0ea5e9"],
  "Canoeing and Kayaking": ["#075985", "#0ea5e9"],
  Chess: ["#44403c", "#78716c"],
  Cricket: ["#15803d", "#16a34a"],
  Cycling: ["#92400e", "#f59e0b"],
  Esports: ["#4c1d95", "#8b5cf6"],
  Fencing: ["#475569", "#94a3b8"],
  Football: ["#1e40af", "#3b82f6"],
  "Functional fitness": ["#991b1b", "#f97316"],
  Gatka: ["#92400e", "#d97706"],
  "Gilli-Danda": ["#a16207", "#eab308"],
  Golf: ["#166534", "#22c55e"],
  Gymnastics: ["#9d174d", "#ec4899"],
  Handball: ["#9d174d", "#db2777"],
  Hockey: ["#0f766e", "#14b8a6"],
  "Ice Hockey": ["#164e63", "#22d3ee"],
  "Indigenous Games": ["#b45309", "#f59e0b"],
  "Ju-Jitsu": ["#7c2d12", "#ea580c"],
  Judo: ["#1e3a8a", "#3b82f6"],
  Kabaddi: ["#b45309", "#f59e0b"],
  Kalaripayattu: ["#7c2d12", "#c2410c"],
  Karate: ["#7c2d12", "#ea580c"],
  "Kho Kho": ["#a16207", "#eab308"],
  "Kho-Kho": ["#a16207", "#eab308"],
  Kickboxing: ["#991b1b", "#f43f5e"],
  // v1.4.146: the 4 fold sports reuse their family pairs (Netball for
  // Korfball, Basketball for Roll Ball, Tennis for Soft Tennis,
  // Para-sports for Wheelchair Rugby).
  Korfball: ["#be185d", "#ec4899"],
  Mallakhamb: ["#9a3412", "#ea580c"],
  Motorsport: ["#1f2937", "#4b5563"],
  Muaythai: ["#7f1d1d", "#ef4444"],
  "Multi-sport": ["#6d28d9", "#a78bfa"],
  "Multi-sport (beach sports)": ["#0e7490", "#22d3ee"],
  "Multi-sport (para)": ["#059669", "#34d399"],
  "Multi-sport (school)": ["#7c3aed", "#a78bfa"],
  Netball: ["#be185d", "#ec4899"],
  "Obstacle course racing": ["#44403c", "#a8a29e"],
  "Open-water swimming": ["#0369a1", "#0ea5e9"],
  "Para Athletics": ["#ea580c", "#fb923c"],
  "Para Swimming": ["#0369a1", "#38bdf8"],
  "Para-sports": ["#059669", "#34d399"],
  "Pencak Silat": ["#7c2d12", "#ea580c"],
  Pickleball: ["#4d7c0f", "#a3e635"],
  Polo: ["#78350f", "#b45309"],
  Powerlifting: ["#881337", "#e11d48"],
  "Roll Ball": ["#c2410c", "#f97316"],
  "Roller Sports": ["#6d28d9", "#a78bfa"],
  Rowing: ["#155e75", "#06b6d4"],
  Rugby: ["#3f3f46", "#71717a"],
  Running: ["#ea580c", "#f97316"],
  Sailing: ["#1e3a8a", "#60a5fa"],
  "Sepak Takraw": ["#a16207", "#facc15"],
  Shooting: ["#334155", "#64748b"],
  Skateboarding: ["#334155", "#94a3b8"],
  "Soft Tennis": ["#4d7c0f", "#84cc16"],
  Softball: ["#9a3412", "#fb923c"],
  "Sport Climbing": ["#78350f", "#d97706"],
  Squash: ["#9d174d", "#db2777"],
  Surfing: ["#0c4a6e", "#38bdf8"],
  Swimming: ["#0369a1", "#38bdf8"],
  "Table Tennis": ["#0e7490", "#06b6d4"],
  Taekwondo: ["#0f766e", "#2dd4bf"],
  Tennis: ["#4d7c0f", "#84cc16"],
  "Thang-Ta": ["#7c2d12", "#ea580c"],
  Triathlon: ["#9a3412", "#f97316"],
  "Tug of War": ["#7f1d1d", "#b91c1c"],
  Volleyball: ["#1d4ed8", "#60a5fa"],
  "Water Polo": ["#1d4ed8", "#38bdf8"],
  Weightlifting: ["#7f1d1d", "#dc2626"],
  "Wheelchair Rugby": ["#059669", "#34d399"],
  Windsurfing: ["#155e75", "#22d3ee"],
  "Winter sports": ["#155e75", "#7dd3fc"],
  Woodball: ["#166534", "#4ade80"],
  Wrestling: ["#991b1b", "#dc2626"],
  Wushu: ["#991b1b", "#f43f5e"],
  Yoga: ["#0f766e", "#5eead4"],
};

const FALLBACK_HERO_COLORS: [string, string][] = [
  ["#1d4ed8", "#3b82f6"],
  ["#0f766e", "#14b8a6"],
  ["#6d28d9", "#8b5cf6"],
  ["#991b1b", "#dc2626"],
  ["#92400e", "#f59e0b"],
  ["#0369a1", "#0ea5e9"],
  ["#365314", "#84cc16"],
  ["#9d174d", "#ec4899"],
];

export function sportHeroColor(sport: string | null | undefined): [string, string] {
  const direct = sport ? SPORT_HERO_COLORS[sport] : undefined;
  if (direct) return direct;
  let h = 0;
  for (const ch of sport ?? "") h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_HERO_COLORS[h % FALLBACK_HERO_COLORS.length];
}

/* ------------------------------------------------------------------ */
/* Verified extras (see the module header)                             */
/* ------------------------------------------------------------------ */

export interface VerifiedEventExtras {
  /** Edition ordinal, e.g. "11th" — only where the notes verify it. */
  editionOrdinal?: string;
  /** Registration-open date (YYYY-MM-DD), from the notes. */
  registrationOpensIso?: string;
  /** Deadline time as published, e.g. "11:59 PM IST". */
  deadlineTime?: string;
  /** Expo / bib-collection window, from the notes. */
  expo?: { startIso: string; endIso: string };
  /** Where the date was confirmed, e.g. "the organiser's Race Director letter". */
  dateConfirmedSource?: string;
  /** The notes record that the official page states no entry fee. */
  feeNotStatedOnOfficialPage?: boolean;
}

export const VERIFIED_EVENT_EXTRAS: Record<string, VerifiedEventExtras> = {
  // v-314 notes (R1 re-verified 7 Nov 2026): "11th edition, World
  // Athletics Gold Label, Sunday 20 Dec 2026"; "registration 13 Aug-27
  // Nov 2026 (11:59 PM IST)"; "Expo/bib collection 17-19 Dec 2026 per
  // the official site"; "Seed fee (Rs 1,600-2,800) not stated on the
  // official page checked, so fee set to null."
  "v-314": {
    editionOrdinal: "11th",
    registrationOpensIso: "2026-08-13",
    deadlineTime: "11:59 PM IST",
    expo: { startIso: "2026-12-17", endIso: "2026-12-19" },
    feeNotStatedOnOfficialPage: true,
  },
  // v-320 notes: "Expo & BIB Distribution 26 Dec 2026, Race Day 27 Dec 2026".
  "v-320": { expo: { startIso: "2026-12-26", endIso: "2026-12-26" } },
  // v-340 notes: "Date confirmed in the organiser's Race Director
  // letter ('Sunday, 3 January 2027')."
  "v-340": { dateConfirmedSource: "the organiser's Race Director letter" },
  // v-343 notes: "Date confirmed on the official Procam site ('Tata
  // Mumbai Marathon 2027')."
  "v-343": { dateConfirmedSource: "the official Procam site" },
  // v-379 notes: "Date CONFIRMED on the official Procam site ('17th
  // October 2027')."
  "v-379": { dateConfirmedSource: "the official Procam site" },
};

/* ------------------------------------------------------------------ */
/* Small date / text helpers                                           */
/* ------------------------------------------------------------------ */

export function daysBetween(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

/** Weekday of a YYYY-MM-DD calendar date ("Sunday"), via Asia/Kolkata. */
export function weekdayLong(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    timeZone: "Asia/Kolkata",
  });
}

function capFirst(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function lowerFirst(s: string): string {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

function isTruthy(v: number | boolean | null | undefined): boolean {
  return v === true || v === 1;
}

/* ------------------------------------------------------------------ */
/* Place line                                                          */
/* ------------------------------------------------------------------ */

/** Place line for a hero / rail row / related card. The directory API maps
 * a missing city/state to the placeholder "Multiple" (multi-venue event)
 * — that is never a place, so it is dropped here along with nulls. The
 * country is only appended when a real city/state survives: a City row
 * must never read just "India", and a hero with no city shows no place
 * line at all. The preview's related card shows "City not published"
 * for the Ranji Trophy (v-001, no city/state) — the default emptyLabel.
 * 22 of the 389 records have no city, 41 no state. */
export function placeLabel(
  city: string | null | undefined,
  state: string | null | undefined,
  country?: string | null,
  emptyLabel = "City not published",
): string {
  // v4.0.6: single derivation in @shared/events-directory, shared
  // with the hub/directory EvCard so placeholders ("Multiple"/"TBC")
  // can never leak on one surface and not another.
  return eventPlaceLabel(city, state, country, emptyLabel);
}

/**
 * Hero chips beside the status chip (v4.0.7): a profile chip that
 * repeats the status word (v-291's researched chips lead with
 * "Ongoing", beside the page's own Ongoing status chip) renders
 * once — the status chip is the one that stays. Exact duplicates
 * within the chip list collapse too; order is otherwise preserved
 * and no chip text is altered.
 */
export function dedupeHeroChips(statusChip: string, chips: string[]): string[] {
  return [...new Set(chips)].filter((c) => c !== statusChip);
}

/* ------------------------------------------------------------------ */
/* Edition                                                             */
/* ------------------------------------------------------------------ */

/**
 * The event's edition ordinal ("11th", "15th", "25th") or null.
 * Sources, in order: the verified extras map; an explicit "Nth edition"
 * in the description; "The Nth …" at the description's start; a leading
 * ordinal in the event name ("25th Dr. T. Ao…", "48th HFI…"). A bare
 * ordinal anywhere else in a description ("finished 1st") is NOT an
 * edition and is never used.
 */
export function eventEdition(ev: EventRecordLike): string | null {
  const extra = VERIFIED_EVENT_EXTRAS[ev.event_id];
  if (extra?.editionOrdinal) return extra.editionOrdinal;
  const desc = ev.event_description ?? "";
  const explicit = desc.match(/(\d+)(st|nd|rd|th)\s+edition/i);
  if (explicit) return `${explicit[1]}${explicit[2].toLowerCase()}`;
  const theNth = desc.match(/^The\s+(\d+)(st|nd|rd|th)\b/);
  if (theNth) return `${theNth[1]}${theNth[2].toLowerCase()}`;
  const leading = ev.event_name.match(/^\s*(\d+)(st|nd|rd|th)\b/);
  if (leading) return `${leading[1]}${leading[2].toLowerCase()}`;
  return null;
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

/** Hero date pill: "Sunday 20 Dec 2026" (one day) or "16–28 Oct 2026". Carries the shared Tentative marker (v1.4.26) like every other surface that renders a date window. */
export function heroDateLabel(ev: EventRecordLike, today: string): string {
  if (liveStatus(ev as never, today) === "tba") return "Dates TBA";
  const suffix = isTentative(ev as never) ? " (Tentative)" : "";
  if (!ev.end_date || ev.start_date === ev.end_date) {
    // v1.4.161: dates are nullable now; liveStatus "tba" returned
    // above, so the ?? "" never fires at runtime.
    return `${weekdayLong(ev.start_date ?? "")} ${formatEventDateBadge(ev.start_date ?? "")}${suffix}`;
  }
  return `${formatEventDateBadge(ev.start_date ?? "", ev.end_date ?? "")}${suffix}`;
}

export interface CountdownChip {
  label: string;
  /** 'countdown' = gold chip; 'ended'/'now' = translucent white chip. */
  kind: "countdown" | "ended" | "now" | "plain";
}

/** Hero countdown chip, live-date driven ("28 days to go", "Ended 28 Oct 2026"). */
export function countdownChip(ev: EventRecordLike, today: string): CountdownChip {
  const status = liveStatus(ev as never, today);
  if (status === "completed") {
    return { label: `Ended ${formatEventDateBadge(ev.end_date ?? ev.start_date ?? "")}`, kind: "ended" };
  }
  if (status === "ongoing") return { label: "On now", kind: "now" };
  if (status === "tba") return { label: "Dates TBA", kind: "plain" };
  if (status === "postponed") return { label: "Postponed", kind: "plain" };
  if (status === "cancelled") return { label: "Cancelled", kind: "plain" };
  const n = daysBetween(today, ev.start_date ?? "");
  if (n <= 0) return { label: "Starts today", kind: "countdown" };
  if (n === 1) return { label: "1 day to go", kind: "countdown" };
  return { label: `${n} days to go`, kind: "countdown" };
}

export interface LiveCountdownState {
  kind: "upcoming" | "ongoing" | "completed" | "tba" | "cancelled";
  days: number;
  hours: number;
  minutes: number;
  liveDay: number;
  label: string;
}

export function liveCountdownState(ev: EventRecordLike, today: string, nowMs: number = Date.now()): LiveCountdownState {
  const status = liveStatus(ev as never, today);
  if (status === "cancelled" || status === "postponed") {
    return {
      kind: "cancelled",
      days: 0,
      hours: 0,
      minutes: 0,
      liveDay: 0,
      label: status === "postponed" ? "Postponed" : "Cancelled",
    };
  }
  if (status === "completed") {
    return {
      kind: "completed",
      days: 0,
      hours: 0,
      minutes: 0,
      liveDay: 0,
      label: `Ended ${formatEventDateBadge(ev.end_date ?? ev.start_date ?? "")}`,
    };
  }
  if (status === "ongoing" && ev.start_date) {
    const liveDay = Math.max(1, daysBetween(ev.start_date, today) + 1);
    return {
      kind: "ongoing",
      days: 0,
      hours: 0,
      minutes: 0,
      liveDay,
      label: `Day ${liveDay} Live`,
    };
  }
  if (status === "upcoming" && ev.start_date && /^\d{4}-\d{2}-\d{2}$/.test(ev.start_date)) {
    const targetMs = Date.parse(`${ev.start_date}T00:00:00+05:30`);
    const diffMs = Math.max(0, targetMs - nowMs);
    const totalMins = Math.floor(diffMs / 60_000);
    const days = Math.floor(totalMins / (24 * 60));
    const hours = Math.floor((totalMins % (24 * 60)) / 60);
    const minutes = totalMins % 60;
    return {
      kind: "upcoming",
      days,
      hours,
      minutes,
      liveDay: 0,
      label: days > 0 ? `${days}d · ${String(hours).padStart(2, "0")}h · ${String(minutes).padStart(2, "0")}m` : `${hours}h · ${minutes}m`,
    };
  }
  return {
    kind: "tba",
    days: 0,
    hours: 0,
    minutes: 0,
    liveDay: 0,
    label: "Dates TBA",
  };
}

export function statusLabel(ev: EventRecordLike, dirRow: DirectoryPageEvent | null | undefined, today: string): string {
  const live = dirRow?.live_status ?? liveStatus(ev as never, today);
  return (
    {
      upcoming: "Upcoming",
      ongoing: "On now",
      completed: "Completed",
      tba: "Dates TBA",
      postponed: "Postponed",
      cancelled: "Cancelled",
    }[live] ?? ev.event_status
  );
}

/** "Exact & confirmed" — the rail's Date status row. */
export function dateStatusLabel(ev: EventRecordLike): string {
  const status = (ev.date_status ?? "").toUpperCase();
  const precision = (ev.date_precision ?? "").toUpperCase();
  if (status === "TBA") return "Dates TBA";
  if (status === "TENTATIVE") return precision === "EXACT" ? "Exact · tentative" : "Tentative";
  if (status === "CONFIRMED") {
    if (precision === "EXACT") return "Exact & confirmed";
    if (precision === "MONTH") return "Month only · confirmed";
    if (precision === "APPROXIMATE") return "Approximate · confirmed";
    return "Confirmed";
  }
  // Any other recorded status is descriptive text itself — show it.
  return capFirst(ev.date_status ?? "");
}

/* ------------------------------------------------------------------ */
/* Timeline                                                            */
/* ------------------------------------------------------------------ */

export interface TimelineEntry {
  /** Sort key (YYYY-MM-DD); missing entries sort first with "". */
  date: string;
  /** Bold line: the date for dated entries ("27 Nov 2026 · 11:59 PM IST"),
   * the label for missing ones ("Registration"). */
  title: string;
  /** Muted line under the title: the description ("Registration deadline",
   * "Race day", a result headline verbatim) or the explanation for a
   * missing entry. */
  sub?: string;
  kind: "done" | "next" | "future" | "result" | "missing";
  /** "5 days left" on the next entry, only when it is within a week. */
  badge?: string;
}

/**
 * The verified-dates-only timeline. Entries come from structured fields
 * (registration deadline, start/end dates, matched feed results) plus
 * the verified extras map (registration opens, expo, deadline time).
 * Upcoming events with no registration dates and no venue also get two
 * honest "Not published yet" entries — the preview's thin-case rows.
 */
export function buildTimeline(
  ev: EventRecordLike,
  dirRow: DirectoryPageEvent | null | undefined,
  results: AgentResult[],
  today: string,
): TimelineEntry[] {
  const extra = VERIFIED_EVENT_EXTRAS[ev.event_id];
  const status = liveStatus(ev as never, today);
  const entries: TimelineEntry[] = [];
  const deadline = dirRow?.effective_registration_deadline ?? ev.registration_deadline ?? null;

  if (extra?.registrationOpensIso) {
    entries.push({
      date: extra.registrationOpensIso,
      title: formatEventDateBadge(extra.registrationOpensIso),
      sub: "Registration opens",
      kind: "future",
    });
  }
  if (deadline) {
    entries.push({
      date: deadline,
      title: extra?.deadlineTime
        ? `${formatEventDateBadge(deadline)} · ${extra.deadlineTime}`
        : formatEventDateBadge(deadline),
      sub: "Registration deadline",
      kind: "future",
    });
  }
  if (extra?.expo) {
    const { startIso, endIso } = extra.expo;
    entries.push({
      date: startIso,
      title:
        startIso === endIso
          ? formatEventDateBadge(startIso)
          : formatEventDateBadge(startIso, endIso),
      sub: "Expo / bib collection",
      kind: "future",
    });
  }
  // v1.4.144: a TBA record has no fixed start date — its stored
  // window is the import's documented placeholder month window
  // (v-322: 1 Dec 2026–31 Jan 2027), never a published date. The
  // timeline shows one honest "Dates" entry instead of dated
  // start/end rows.
  if (!hasFixedStartDate(ev as never)) {
    entries.push({
      date: "",
      title: "Dates",
      sub: "Exact dates have not been announced yet.",
      kind: "missing",
    });
  } else {
    const isSeries = /series/i.test(ev.event_type ?? "");
    const isRace = /race|marathon/i.test(ev.event_type ?? "");
    const singleDay = !ev.end_date || ev.start_date === ev.end_date;
    entries.push({
      date: ev.start_date ?? "",
      title: singleDay
        ? `${weekdayLong(ev.start_date ?? "")} ${formatEventDateBadge(ev.start_date ?? "")}`
        : formatEventDateBadge(ev.start_date ?? ""),
      sub: isSeries
        ? ev.competition_format
          ? `Series begins — ${lowerFirst(ev.competition_format)}, ${eventDateLine(ev as never, today)}`
          : "Series begins"
        : isRace
          ? "Race day"
          : "Event begins",
      kind: "future",
    });
    if (ev.end_date && ev.end_date > (ev.start_date ?? "")) {
      entries.push({
        date: ev.end_date,
        title: formatEventDateBadge(ev.end_date),
        sub: isSeries ? "Series ends" : "Final day",
        kind: "future",
      });
    }
  }
  // Matched verified results (completed events only — the matcher
  // enforces that) become "Result" entries, headline verbatim.
  for (const r of results) {
    if (!r.date_ist) continue;
    entries.push({ date: r.date_ist, title: formatEventDateBadge(r.date_ist), sub: r.headline, kind: "result" });
  }

  // Kinds + the "days left" badge: dated entries sort chronologically;
  // past ones are done, the first one today-or-later is next (orange),
  // later ones are future. Missing entries stay first, in the order
  // they were added (registration, then venue).
  const dated = entries.filter((e) => e.date !== "");
  const missing = entries.filter((e) => e.date === "");
  dated.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  let nextSeen = false;
  for (const e of dated) {
    if (e.kind === "result") continue; // a result is always past (completed events)
    if (e.date < today) {
      e.kind = "done";
    } else if (!nextSeen) {
      e.kind = "next";
      nextSeen = true;
      const n = daysBetween(today, e.date);
      if (n <= 7) e.badge = n === 0 ? "Today" : n === 1 ? "1 day left" : `${n} days left`;
    } else {
      e.kind = "future";
    }
  }
  return [...missing, ...dated];
}

/* ------------------------------------------------------------------ */
/* Good to know                                                        */
/* ------------------------------------------------------------------ */

/**
 * "Good to know" bullets, from verified facts only. Order matches the
 * preview on the three examples: edition, significance, expected field,
 * date-confirmation source, then description-derived clauses (the
 * "first …" clause, the split-venue clause, the opening clause).
 * Returns [] when nothing verifiable can be said — the section is then
 * omitted, never padded.
 */
export function goodToKnowBullets(ev: EventRecordLike): string[] {
  const out: string[] = [];
  const edition = eventEdition(ev);
  if (edition) {
    out.push(
      isTruthy(ev.recurring_event)
        ? `${capFirst(edition)} edition — a recurring fixture.`
        : `${capFirst(edition)} edition.`,
    );
  }
  if (ev.national_or_international_significance) {
    out.push(`A ${ev.national_or_international_significance}.`);
  }
  if (ev.expected_participants) {
    out.push(`${Number((Number(ev.expected_participants) ?? 0) || 0).toLocaleString("en-IN")} participants expected.`);
  }
  const extra = VERIFIED_EVENT_EXTRAS[ev.event_id];
  if (extra?.dateConfirmedSource) {
    out.push(`The date is confirmed in ${extra.dateConfirmedSource}.`);
  }
  const desc = ev.event_description ?? "";
  if (desc) {
    // "… , the first bilateral series between the sides." → its own bullet.
    const firstClause = desc.split(/,\s*/).map((s) => s.trim()).filter(Boolean);
    const last = firstClause[firstClause.length - 1];
    if (/^(the|a|an)\s+first\b/i.test(last ?? "")) {
      out.push(`${capFirst(last)}${last.endsWith(".") ? "" : "."}`);
    }
    // "for three T20Is in Raipur and three ODIs in Vadodara" → the
    // split-venue bullet.
    const split = desc.match(
      /for (three|two|four|five|six|seven|eight|\d+)\s+([A-Za-z0-9]+)\s+in\s+([A-Z][a-z]+)\s+and\s+(three|two|four|five|six|seven|eight|\d+)\s+([A-Za-z0-9]+)\s+in\s+([A-Z][a-z]+)/,
    );
    if (split) {
      out.push(
        `${capFirst(split[1])} ${split[2]} in ${split[3]} and ${split[4]} ${split[5]} in ${split[6]}.`,
      );
    }
    // The description's opening clause, when it stands alone as a short
    // fact without a date — but never when it merely repeats the edition
    // ("The 15th Freshworks Chennai Marathon" restates "15th edition").
    const first = firstClause[0];
    if (
      first &&
      first.length >= 20 &&
      first.length <= 70 &&
      !/\d{4}/.test(first) &&
      !/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/.test(first) &&
      !(edition && first.includes(edition))
    ) {
      out.push(`${first}${first.endsWith(".") ? "" : "."}`);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Key facts rail                                                      */
/* ------------------------------------------------------------------ */

export interface KeyFactRow {
  label: string;
  /** null renders as italic "Not published". */
  value: string | null;
  /** Lane rows render the value as a pill. */
  pill?: "participate" | "follow";
}

/** The rail carries every populated field, in the preview's order. */
export function keyFactsRows(
  ev: EventRecordLike,
  dirRow: DirectoryPageEvent | null | undefined,
  today: string,
): KeyFactRow[] {
  const lane = dirRow?.lane ?? (ev.follow_or_participate === "participate" || ev.follow_or_participate === "both" ? "participate" : "follow");
  const rows: KeyFactRow[] = [
    { label: "Sport", value: ev.sport },
    { label: "Discipline", value: ev.discipline },
    { label: "Category", value: ev.sport_category },
    { label: "Type", value: ev.event_type },
    { label: "Format", value: ev.competition_format },
    { label: "Level", value: ev.competition_level },
    { label: "Gender", value: ev.gender_category },
    { label: "Age group", value: ev.age_category },
  ];
  if (isTruthy(ev.para_sport)) {
    const segment = (ev.competition_format ?? "")
      .split(",")
      .map((s) => s.trim())
      .find((s) => /disabilit/i.test(s));
    rows.push({
      label: "Para event",
      value: segment ? `Yes — includes the ${segment} race` : "Yes",
    });
  }
  // v1.4.144: a TBA record's stored window is the import's documented
  // placeholder month window (v-322: 1 Dec 2026–31 Jan 2027) — never a
  // published date. The rail shows "Dates TBA" instead of dressing
  // the placeholder up as a range.
  const singleDay = !ev.end_date || ev.start_date === ev.end_date;
  rows.push({
    label: "Dates",
    value: !hasFixedStartDate(ev as never)
      ? "Dates TBA"
      : singleDay
        ? `${weekdayLong(ev.start_date ?? "")} ${formatEventDateBadge(ev.start_date ?? "")} · one day`
        : formatEventDateBadge(ev.start_date ?? "", ev.end_date ?? ""),
  });
  rows.push({ label: "Date status", value: dateStatusLabel(ev) });
  rows.push({ label: "Venue", value: ev.venue });
  rows.push({ label: "Address", value: ev.venue_address });
  rows.push({ label: "District", value: (ev as { district?: string | null }).district ?? null });
  rows.push({ label: "City", value: placeLabel(ev.city, ev.state_or_union_territory, ev.country, "") || null });
  const tierRaw = (ev as { city_tier?: string | null }).city_tier;
  if (tierRaw) {
    const tierMap: Record<string, string> = {
      tier_1: "Tier 1 Metro",
      tier_2: "Tier 2 City",
      tier_3: "Tier 3 Town",
      rural: "Rural / Hill",
    };
    rows.push({ label: "City tier", value: tierMap[tierRaw] ?? tierRaw });
  }
  rows.push({ label: "Prize pool", value: (ev as { prize_pool?: string | null }).prize_pool ?? null });
  rows.push({ label: "Entry fee", value: ev.price_or_registration_fee });
  const regDeadline = dirRow?.effective_registration_deadline ?? ev.registration_deadline;
  if (regDeadline) rows.push({ label: "Reg. deadline", value: formatEventDateBadge(regDeadline) });
  rows.push({
    label: "Eligibility",
    value: (ev as { eligibility?: string | null }).eligibility ||
      ([ev.gender_category, ev.age_category].filter(Boolean).join(" · ") || null),
  });
  rows.push({ label: "Organiser", value: ev.organizer });
  rows.push({ label: "Federation", value: ev.governing_federation });
  const edition = eventEdition(ev);
  if (edition) rows.push({ label: "Edition", value: `${edition} edition` });
  rows.push({
    label: "Expected field",
    value: ev.expected_participants
      ? `${Number((Number(ev.expected_participants) ?? 0) || 0).toLocaleString("en-IN")} participants`
      : null,
  });
  rows.push({
    label: "Lane",
    value: lane === "participate" ? "Participate" : "Follow",
    pill: lane,
  });
  const verified =
    (ev.verification_status ?? "").toUpperCase() === "CROSS-VERIFIED" ? "Cross-verified" : "Confirmed";
  rows.push({
    label: "Verification",
    value: `${verified} · last verified ${formatEventDateBadge(ev.last_verified_at)}`,
  });
  return rows;
}

/* ------------------------------------------------------------------ */
/* Still to be announced / Not published strip                         */
/* ------------------------------------------------------------------ */

export interface TbaStrip {
  title: string;
  chips: string[];
  copy: string;
}

/**
 * The one strip that groups everything unpublished. Upcoming events get
 * "Still to be announced"; completed events get "Not published" with
 * only the fields that still matter (venue address, broadcaster) —
 * entry fee and deadlines are moot once a series is over. The start-time
 * chip is folded into the venue chip when the venue itself is unknown
 * ("Venue & start/finish details" covers start details too).
 */
export function tbaStrip(
  ev: EventRecordLike,
  dirRow: DirectoryPageEvent | null | undefined,
  today: string,
  startTimePublished: boolean,
): TbaStrip | null {
  const status = liveStatus(ev as never, today);
  const deadline = dirRow?.effective_registration_deadline ?? ev.registration_deadline ?? null;
  if (status === "completed") {
    const chips = [...(!ev.venue_address ? ["Venue address"] : []), "Broadcaster"];
    return {
      title: "Not published",
      chips,
      copy: "These details were not published for this event.",
    };
  }
  const chips: string[] = [];
  if (!ev.venue) {
    chips.push("Venue & start/finish details");
  } else if (!startTimePublished) {
    chips.push("Start time");
  }
  if (!ev.organizer) chips.push("Organiser");
  if (!ev.price_or_registration_fee) chips.push("Entry fee");
  if (!deadline) chips.push("Registration deadline");
  if (!ev.registration_url) chips.push("Registration page");
  chips.push("Broadcaster");
  chips.push("Draw / entries");
  if (chips.length === 0) return null;
  return {
    title: "Still to be announced",
    chips,
    copy: "These details have not been published yet. They will appear here as soon as the organiser announces them — nothing is guessed or filled in.",
  };
}

/** The single-event endpoint returns the raw row; the directory row carries the computed fields. */
export function entryDeadline(
  ev: EventRecordLike,
  dirRow: DirectoryPageEvent | null | undefined,
): string | null {
  return dirRow?.effective_registration_deadline ?? ev.registration_deadline ?? null;
}
