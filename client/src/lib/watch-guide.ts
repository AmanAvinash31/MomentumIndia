/**
 * Watch guide helpers (v1.4.189 §B).
 *
 * The broadcast guide's per-record provenance: a NAMED source (never
 * an outbound link), the record's own last-checked date, and a
 * confidence in the review's vocabulary — confirmed /
 * previous-season / rights-not-awarded. Pure: no imports, safe from
 * client code and unit tests.
 */

/** Named publisher for each guide entry's source URL (LSRC values). */
export const WATCH_SOURCE_NAMES: Record<string, string> = {
  "https://www.latestly.com/sports/football/isl-2026-27-broadcast-details-tv-channel-and-live-streaming-guide-for-india-7635980.html": "LatestLY",
  "https://www.asianparagames-2026.org/en/": "Asian Para Games 2026 — official site",
  "https://sportsboardindia.com/kabaddi/pkl-2026-season-13/": "Sports Board India",
  "https://www.espn.com/field-hockey/story/_/id/47481609/hockey-india-league-2026-all-need-know-men-hil": "ESPN",
  "https://www.nst.com.my/sports/cricket/2026/07/1498438/olympics-cricket-iocs-gateway-india": "New Straits Times",
  "https://www.sportingnews.com/in/tsn/news/watch-asian-games-2026-india-live-stream-tv-channel-time-zone-aichi-nagoya/dfefdd94fedebe35704e7166": "Sporting News",
};

export type WatchConfidence = "confirmed" | "previous-season" | "rights-not-awarded";

export const WATCH_CONFIDENCE_LABELS: Record<WatchConfidence, string> = {
  confirmed: "Confirmed",
  "previous-season": "Previous-season reference",
  "rights-not-awarded": "Rights not awarded",
};

/**
 * Confidence follows the record: a season under way or concluded
 * with this season's channels is "confirmed"; a tbc entry whose
 * channels are last season's is "previous-season"; LA 2028, whose
 * Indian rights are not yet awarded, is "rights-not-awarded".
 */
export function watchConfidence(w: { comp: string; status: string }): WatchConfidence {
  if (w.status === "tbc") {
    return w.comp.includes("LA 2028") ? "rights-not-awarded" : "previous-season";
  }
  return "confirmed";
}

/** The named source for a guide entry's source URL. */
export function watchSourceName(src: string): string {
  return WATCH_SOURCE_NAMES[src] ?? "Momentum India broadcast guide";
}

/** "2026-10-08" -> "8 Oct 2026" (IST); null when unparseable. */
export function fmtCheckDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

/**
 * A guide record is due a recheck when its last-checked date is more
 * than 30 days old — the review's flag on the 8 October 2026 checks,
 * still stale on 7 December 2026. A record with no check date is not
 * flagged (its card already says the date is missing by omission).
 */
export const WATCH_RECHECK_DAYS = 30;
export function isRecheckDue(lastVerified: string | null | undefined, now: Date = new Date()): boolean {
  if (!lastVerified) return false;
  const d = new Date(lastVerified.length === 10 ? `${lastVerified}T00:00:00+05:30` : lastVerified);
  if (isNaN(d.getTime())) return false;
  return now.getTime() - d.getTime() > WATCH_RECHECK_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * Sport per competition, for the sport filter (the guide carries no
 * sport column; the competition names it).
 */
export function watchSport(comp: string): string {
  const c = comp.toLowerCase();
  if (c.includes("super league")) return "Football";
  if (c.includes("para games")) return "Para sports";
  if (c.includes("kabaddi")) return "Kabaddi";
  if (c.includes("hockey india league")) return "Hockey";
  return "Olympic sports";
}
