/* Nine-state live model (v1.4.184 §1–§2).
 *
 * The nine states are the UNION of the two models the site already
 * used — the API enum in server/routes-live.ts (scheduled / live /
 * final / postponed) and the six display labels in pages/live.tsx
 * (live / soon / underway / upcoming / tbc / done). No tenth state,
 * no invented score.
 *
 * B57 (v1.4.75) is preserved whole: statuses are honest about the
 * calendar. "underway" is a season that has started but has no match
 * on right now — it is never labelled LIVE. Nothing on this page is
 * ever labelled LIVE unless a match is actually ongoing. The display
 * label for the "live" state is "On now", never "LIVE".
 *
 * Pure TypeScript, no browser APIs: imported by the client (Live
 * Centre) and by the server (routes-dynamic.ts annotates the watch
 * feed with the same freshness label), exactly like client/src/lib/seo.
 */

/** The nine live states. */
export type LiveState =
  | "live"
  | "soon"
  | "underway"
  | "upcoming"
  | "scheduled"
  | "tbc"
  | "done"
  | "final"
  | "postponed";

export const LIVE_STATES: LiveState[] = [
  "live",
  "soon",
  "underway",
  "upcoming",
  "scheduled",
  "tbc",
  "done",
  "final",
  "postponed",
];

/** Display label + tone + what the state means, per state. */
export const LIVE_STATE_META: Record<
  LiveState,
  { label: string; tone: "live" | "soon" | "neutral" | "warn" | "muted"; description: string }
> = {
  live: { label: "On now", tone: "live", description: "A match is on right now." },
  soon: { label: "Starts soon", tone: "soon", description: "Starts today, or within the next day." },
  underway: { label: "Under way", tone: "soon", description: "The season or tournament has started, but no match is on right now." },
  upcoming: { label: "Upcoming", tone: "neutral", description: "Announced, with a date, but no fixed start time yet." },
  scheduled: { label: "Scheduled", tone: "neutral", description: "A fixed date and start time, in the future." },
  tbc: { label: "To be confirmed", tone: "warn", description: "Dates or broadcasters have not been announced yet." },
  done: { label: "Replays", tone: "muted", description: "Concluded — replays and coverage are available." },
  final: { label: "Full time", tone: "muted", description: "Played, with the result published." },
  postponed: { label: "Postponed", tone: "warn", description: "Postponed — a new date has not been published." },
};

export const liveStateLabel = (s: LiveState): string => LIVE_STATE_META[s].label;

/** A guide/broadcast status string is a LiveState already, or "tbc"
 * when it is missing or unrecognised — never a crash, never a guess. */
export function guideStateFromString(status: string | null | undefined): LiveState {
  if (!status) return "tbc";
  const s = status.toLowerCase().trim();
  return (LIVE_STATES as string[]).includes(s) ? (s as LiveState) : "tbc";
}

/** B57 reconciliation for the broadcast feed (moved here verbatim from
 * pages/live.tsx apiStatus): the feed marks every row "soon"
 * (is_live is 0 for all of them), which mislabels the two concluded
 * 2026 Games and the ISL season that started 10 October. Reconciled
 * against the verified calendar: both 2026 Games are done, the ISL
 * is under way, everything else is to be confirmed until dates are
 * announced. */
export function deriveBroadcastState(item: {
  status: string;
  tournament?: string | null;
  event_title?: string | null;
}): LiveState {
  if (item.status === "live") return "live";
  const t = `${item.tournament ?? ""} ${item.event_title ?? ""}`.toLowerCase();
  if (t.includes("asian games") || t.includes("asian para games")) return "done";
  if (t.includes("indian super league")) return "underway";
  return "tbc";
}

export interface FixtureLike {
  status: string;
  date: string; // YYYY-MM-DD
  time?: string | null;
  home_score?: number | null;
  away_score?: number | null;
}

/** Derived display state for one fixture.
 *
 * todayIst is the visitor's date in Asia/Kolkata (YYYY-MM-DD) — the
 * same date the page already computes for its past-unplayed rule.
 * A fixture whose date has passed with no score published maps to
 * "final": the match day is over, and the row itself keeps saying
 * "Result not published" instead of inventing a scoreline (the
 * existing FixtureRow behaviour — the model never invents a result). */
export function deriveFixtureState(f: FixtureLike, todayIst: string): LiveState {
  if (f.status === "live") return "live";
  if (f.status === "final") return "final";
  if (f.status === "postponed") return "postponed";
  const scored = f.home_score != null && f.away_score != null;
  if (scored) return "final";
  if (f.date < todayIst) return "final";
  if (f.date === todayIst) return "soon";
  return "scheduled";
}

/* ---------- freshness (§2) ---------- */

/** Data older than this is stale (v1.4.184 §1: 15-minute threshold). */
export const STALE_THRESHOLD_MS = 15 * 60 * 1000;

export function parseUpdatedAt(updatedAt: string | Date | null | undefined): number | null {
  if (!updatedAt) return null;
  const t = updatedAt instanceof Date ? updatedAt.getTime() : new Date(updatedAt).getTime();
  return Number.isNaN(t) ? null : t;
}

/** True when the timestamp is older than the 15-minute stale
 * threshold (or unparseable — unknown freshness is treated as stale,
 * never as fresh). `now` defaults to Date.now() so tests can pin it. */
export function isStale(
  updatedAt: string | Date | null | undefined,
  now: number = Date.now(),
  thresholdMs: number = STALE_THRESHOLD_MS,
): boolean {
  const t = parseUpdatedAt(updatedAt);
  if (t === null) return true;
  return now - t > thresholdMs;
}

/** Human freshness label, shared by the Live Centre and the server
 * (the watch feed carries it, so the label the page shows is the one
 * the server computed). Never claims fresh data it cannot date:
 * a missing or unparseable timestamp reads "Freshness unknown". */
export function freshnessLabel(
  updatedAt: string | Date | null | undefined,
  now: number = Date.now(),
): string {
  const t = parseUpdatedAt(updatedAt);
  if (t === null) return "Freshness unknown";
  const diff = Math.max(0, now - t);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Updated just now";
  if (mins === 1) return "Updated 1 min ago";
  if (mins < 60) return `Updated ${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs === 1) return "Updated 1 hr ago";
  if (hrs < 24) return `Updated ${hrs} hrs ago`;
  const d = new Date(t).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  return `Updated ${d}`;
}
