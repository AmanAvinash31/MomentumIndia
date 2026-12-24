import { hubSportOf, slugify } from "@shared/events-hubs";
import { liveStatus, type DirectoryEventInput } from "@shared/events-directory";
import { INDIA_STATES_AND_UTS } from "@shared/india-cities";

// Match whole sport names, including the roster's discipline suffixes.
// In particular, keep tennis / table tennis and hockey / ice hockey apart.
const SPORT_ALIASES = new Map([
  ["sepaktakraw", "sepak-takraw"],
  ["freestyle-wrestling", "wrestling"],
  ["greco-roman-wrestling", "wrestling"],
  ["track-and-field", "athletics"],
  ["shot-put", "athletics"],
  ["triple-jump", "athletics"],
  ["racewalking", "athletics"],
  ["road-bicycle-racing", "cycling"],
  ["track-cycling", "cycling"],
  ["canoeing-and-kayaking", "canoeing-and-kayak"],
  ["snooker", "billiards-and-snooker"],
  ["roller-sport", "roller-sports"],
  ["roller-skating", "roller-sports"],
  ["artistic-roller-skating", "roller-sports"],
  ["rugby-sevens", "rugby"],
  ["rugby-union", "rugby"],
]);

export function athleteSportKey(sport: string): string {
  const key = slugify(hubSportOf(sport.split(",")[0].trim()));
  return SPORT_ALIASES.get(key) ?? key;
}

export interface AthletePreview {
  slug: string;
  name: string;
}

export interface AthleteSportGroup {
  label: string;
  profiles: AthletePreview[];
}

export type AthleteSportIndex = Record<string, AthleteSportGroup>;

type CalendarEvent = Pick<DirectoryEventInput,
  "event_id" | "event_name" | "sport" | "start_date" | "end_date" |
  "date_precision" | "date_status" | "event_status" | "verification_status"
> & {
  city?: string | null;
  district?: string | null;
  state_or_union_territory?: string | null;
};

export function extractIndianStateFromRegion(region?: string | null): string | null {
  const clean = (region ?? "").trim().toLowerCase();
  if (!clean) return null;
  for (const s of INDIA_STATES_AND_UTS) {
    if (clean.includes(s.name.toLowerCase())) return s.name;
  }
  return null;
}

/** A sport's calendar is separate from an athlete's confirmed appearances. */
export function athleteCalendar<T extends CalendarEvent>(
  events: T[],
  sports: string[],
  today: string,
  opts?: { region?: string | null; historyTerms?: string[] },
) {
  const keys = new Set(sports.map(athleteSportKey).filter(Boolean));
  const verified = events
    .filter(e => e.verification_status === "CONFIRMED" || e.verification_status === "CROSS-VERIFIED")
    .map(event => ({ event, status: liveStatus(event, today) }))
    .filter(({ status }) => status !== "cancelled" && status !== "postponed");

  const historyTokens = (opts?.historyTerms ?? [])
    .map(t => t.toLowerCase().trim())
    .filter(t => t.length >= 5);

  const matches = verified.filter(({ event }) => {
    if (keys.has(athleteSportKey(event.sport))) return true;
    const ename = event.event_name.toLowerCase();
    return historyTokens.some(tok => ename.includes(tok));
  });

  const active = matches.filter(({ status }) => status === "ongoing" || status === "upcoming")
    .sort((a, b) => (a.event.start_date ?? "").localeCompare(b.event.start_date ?? ""));
  const unconfirmed = matches.filter(({ status }) => status === "tba");
  const past = matches.filter(({ status }) => status === "completed")
    .sort((a, b) => (b.event.end_date ?? "").localeCompare(a.event.end_date ?? ""));
  const upcoming = [...active, ...unconfirmed];
  const cards = (upcoming.length ? upcoming : past).slice(0, 3);
  const shownIds = new Set(cards.map(c => c.event.event_id));

  const regionalState = extractIndianStateFromRegion(opts?.region);
  const regionTokens = (opts?.region ?? "")
    .split(/[,/]+/)
    .map(s => s.trim().toLowerCase())
    .filter(s => s.length >= 3);

  const regionalMatches = regionTokens.length
    ? verified.filter(({ event }) => {
        if (shownIds.has(event.event_id)) return false;
        const st = (event.state_or_union_territory ?? "").toLowerCase();
        const ct = (event.city ?? "").toLowerCase();
        const dt = (event.district ?? "").toLowerCase();
        return (
          (regionalState && st === regionalState.toLowerCase()) ||
          regionTokens.some(tok => (ct && ct === tok) || (dt && dt === tok))
        );
      })
    : [];

  const regActive = regionalMatches
    .filter(({ status }) => status === "ongoing" || status === "upcoming")
    .sort((a, b) => (a.event.start_date ?? "").localeCompare(b.event.start_date ?? ""));
  const regionalCards = (regActive.length ? regActive : regionalMatches).slice(0, 3);

  return {
    cards,
    regionalCards,
    regionalState,
    hubs: [...new Set(matches.filter(({ event }) => keys.has(athleteSportKey(event.sport))).map(({ event }) => hubSportOf(event.sport)))],
  };
}
