import { coverageOf, diffDays, medalTallyFor, phase, tier, type CoveredEvent } from "./coverage";
import { eventCanonicalPath } from "./events-directory";
import { hubSportOf, localPlaceSummary, slugify, type LocalPlaceEventInput } from "./events-hubs";
import { knownPlace } from "./event-schema";
import { todayIst, toIso8601Utc } from "./time-ist";

export const INDEX_ROBOTS = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
export const ASIAN_PARA = "/games/asian-para-games-2026";
export const KHELO_PARA = "/events/khelo-india-para-games-2026";
export const KHELO_YOUTH = "/events/khelo-india-youth-games-2026";
export const KIYG_MEDAL_TALLY = "/khelo-india-medal-tally";

export const protectedPages = new Set(["/", KHELO_PARA, KHELO_YOUTH, KIYG_MEDAL_TALLY, "/medals", "/para", "/facilities", ASIAN_PARA]);

export function robotsValue(noindex?: boolean, nofollow?: boolean): string {
  if (!noindex) return INDEX_ROBOTS;
  return nofollow ? "noindex, nofollow" : "noindex, follow";
}

export function isLocalCollegeCorporateEvent(ev: Pick<CoveredEvent, "event_id" | "event_name" | "competition_level">): boolean {
  if (ev.event_id.startsWith("v-local-")) return true;
  if (flagship(ev)) return false;
  return /\b(inter[- ]?college|collegiate|corporate|club league|district)\b/i.test(
    `${ev.event_name ?? ""} ${ev.competition_level ?? ""}`,
  );
}

export function hasCompleteLocalEventData(ev: CoveredEvent): boolean {
  const hasDate = Boolean(ev.start_date && /^\d{4}-\d{2}-\d{2}$/.test(ev.start_date) && ev.date_status === "CONFIRMED");
  const hasVenue = Boolean(knownPlace(ev.venue));
  const hasOrganizer = Boolean(knownPlace(ev.organizer));
  return hasDate && hasVenue && hasOrganizer;
}

export function contentTimestamp(raw?: string | null, now = Date.now()) {
  if (typeof raw !== "string" || !raw) return undefined;
  const day = raw.slice(0, 10);
  const date = new Date(day + "T00:00:00Z");
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== day) return undefined;
  const iso = toIso8601Utc(raw);
  return iso && Date.parse(iso) <= now ? iso : undefined;
}

export function articleDate(raw?: string | null) {
  // Historical Desk copy has day precision only. Keep that precision.
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) && raw <= todayIst() &&
    contentTimestamp(raw + "T00:00:00+05:30")) return raw;
  const iso = contentTimestamp(raw);
  return iso ? new Date(Date.parse(iso) + 330 * 60000).toISOString().replace("Z", "+05:30") : undefined;
}

export function sportKey(sport: string) {
  const key = slugify(hubSportOf(sport));
  if (key === "yoga") return "yogasana";
  if (key === "running-marathon") return "running";
  return key;
}

export function activeEvent(ev: LocalPlaceEventInput, today: string) {
  if (ev.event_status === "COMPLETED" || ev.event_status === "CANCELLED" || ev.event_status === "POSTPONED") return false;
  const end = ev.end_date || ev.start_date;
  // A missing date is not evidence of a completed event.
  return end ? end >= today : ev.event_status === "UPCOMING" || ev.event_status === "ONGOING";
}

export function flagship(ev: Pick<CoveredEvent, "event_name">) {
  return /\b(khelo india (?:youth|para|winter|beach|tribal|university) games|national games(?: of india)?|asian (?:para )?games|commonwealth games|(?:summer |winter )?(?:olympic|paralympic) games|icc .*world cup|fifa world cup)\b/i.test(ev.event_name);
}

export function hasRecordedResult(ev: CoveredEvent) {
  const c = coverageOf(ev);
  return !!(c.result?.trim() || c.dailyScoreSummary?.latestScoreline?.trim() ||
    c.schedule?.some(s => s.result?.trim()) || medalTallyFor(ev)?.entries.length);
}

export function indexEvent(ev: CoveredEvent, today = todayIst()) {
  if (protectedPages.has(eventCanonicalPath(ev))) return true;
  if (!ev.event_name.trim() || /^\/events\/v-/.test(eventCanonicalPath(ev))) return false;
  if (flagship(ev)) return true;
  // Gate sparse local/college/corporate stubs lacking verified date, venue, or organiser.
  if (isLocalCollegeCorporateEvent(ev)) {
    return hasCompleteLocalEventData(ev);
  }
  if (activeEvent(ev, today) || hasRecordedResult(ev)) return true;
  // Ordinary schedule fields (a city, venue, entry fee or draw) aren't a recap.
  return /\b(won|beat|defeated|clinched|claimed gold|secured (?:the title|gold)|finished (?:first|second|third|\d+(?:st|nd|rd|th))|crowned champions?|defended (?:the|his|her|their) title|medal tally|final score|runners?[- ]up were|emerged victorious)\b/i.test(ev.event_description ?? "");
}

export type SearchLink = [label: string, path: string];

export function searchHubs<T extends LocalPlaceEventInput>(events: T[], today: string) {
  const counts = new Map<string, { name: string; count: number }>();
  for (const ev of events) {
    if (!activeEvent(ev, today) || ev.date_status === "TBA" || !ev.start_date) continue;
    const key = sportKey(ev.sport);
    if (!key) continue;
    const name = key === "yogasana" ? "Yogasana" : key === "running" ? "Running" : hubSportOf(ev.sport);
    counts.set(key, { name, count: (counts.get(key)?.count ?? 0) + 1 });
  }
  const sports = [...counts].filter(([, s]) => s.count >= 3)
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .map(([key, s]): SearchLink => [s.name, "/sports/" + key]);
  const { states, cities } = localPlaceSummary(events, today);
  // Deduplicate 100%-overlapping /local-events/city/new-delhi with /local-events/state/delhi.
  const qualified = [...states, ...cities].filter(
    x => x.indexable && x.path !== "/local-events/city/new-delhi" && x.path !== "/local-events/city/delhi",
  );
  const places = qualified.map((x): SearchLink => [x.name, x.path]);
  const volume = new Map(qualified.map(x => [x.path, x.activeCount + x.upcomingCount]));
  for (const [key, s] of counts) volume.set("/sports/" + key, s.count);
  const ranked = [...sports, ...places].sort((a, b) =>
    (volume.get(b[1]) ?? 0) - (volume.get(a[1]) ?? 0) || a[1].localeCompare(b[1]));
  return { sports, places, ranked };
}

// Pure deterministic IST flagship scorer reading solely from cached/snapshot event rows.
// Tier 1: Currently live indexable national/major events.
// Tier 2: Upcoming within <= 21 days, soonest first (major/international weighted above local races).
// Tier 3: Major events 22–90 days out. Concluded events are excluded.
export function dynamicFlagshipEvents<T extends CoveredEvent>(
  events: T[],
  today: string,
  limit = 8,
  redirectSources?: ReadonlySet<string>,
): T[] {
  const cap = Math.max(1, Math.min(8, limit));
  const scored: { ev: T; bucket: number; daysOut: number; weight: number }[] = [];
  const seenPaths = new Set<string>();
  const seenSeries = new Set<string>();

  for (const ev of events) {
    const path = eventCanonicalPath(ev);
    if (redirectSources?.has(path) || seenPaths.has(path)) continue;
    if (ev.event_status === "COMPLETED" || !activeEvent(ev, today) || !indexEvent(ev, today)) continue;
    const p = phase(ev, today);
    if (p === "completed" || p === "cancelled" || p === "postponed") continue;

    // Exclude individual sub-venue discipline rows of a multi-sport Games from consuming flagship slots.
    if (/khelo india (?:youth|para|beach|winter|university) games 202[67]\s*[–—-]/i.test(ev.event_name ?? "")) continue;
    const seriesKey = ev.event_name
      .toLowerCase()
      .replace(/\s*[–—-].*$/, "")
      .replace(/\s*\([^)]*\)\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (/khelo india|national games/i.test(seriesKey) && seenSeries.has(seriesKey)) continue;

    const lvl = String(ev.competition_level ?? "").toLowerCase();
    const isIntlOrMajor =
      flagship(ev) ||
      tier(ev) >= 2 ||
      /international|continental|world|olympic|asian|commonwealth|bwf|fide|icc|grand slam/i.test(
        `${lvl} ${ev.event_name ?? ""}`,
      );
    const isNational = isIntlOrMajor || tier(ev) >= 1 || /national/i.test(lvl);
    const isOpenRace = /\b(marathon|half marathon|10k|5k|cyclothon|ironman)\b/i.test(ev.event_name ?? "") && !isIntlOrMajor;
    const weight = (flagship(ev) ? 40 : 0) + (isIntlOrMajor ? 30 : isNational ? 15 : 0) - (isOpenRace ? 12 : 0) + (tier(ev) * 5);

    if (p === "ongoing" && isNational) {
      seenPaths.add(path);
      if (/khelo india|national games/i.test(seriesKey)) seenSeries.add(seriesKey);
      scored.push({ ev, bucket: 1, daysOut: 0, weight });
      continue;
    }

    if (p === "upcoming" && ev.start_date) {
      const daysOut = diffDays(today, ev.start_date);
      if (daysOut > 0 && daysOut <= 21) {
        seenPaths.add(path);
        if (/khelo india|national games/i.test(seriesKey)) seenSeries.add(seriesKey);
        scored.push({ ev, bucket: 2, daysOut, weight });
        continue;
      }
      if (daysOut > 21 && daysOut <= 90 && isIntlOrMajor) {
        seenPaths.add(path);
        if (/khelo india|national games/i.test(seriesKey)) seenSeries.add(seriesKey);
        scored.push({ ev, bucket: 3, daysOut, weight });
      }
    }
  }

  scored.sort((a, b) => {
    if (a.bucket !== b.bucket) return a.bucket - b.bucket;
    if (a.bucket === 1) {
      return b.weight - a.weight || a.ev.event_id.localeCompare(b.ev.event_id);
    }
    if (a.bucket === 2) {
      const aMajor = a.weight >= 30 ? 1 : 0;
      const bMajor = b.weight >= 30 ? 1 : 0;
      if (aMajor !== bMajor) return bMajor - aMajor;
      return a.daysOut - b.daysOut || b.weight - a.weight || a.ev.event_id.localeCompare(b.ev.event_id);
    }
    return b.weight - a.weight || a.daysOut - b.daysOut || a.ev.event_id.localeCompare(b.ev.event_id);
  });

  // Cap live Tier 1 slots so Tier 2 upcoming flagship events (<=21d) always surface too.
  const tier1 = scored.filter((x) => x.bucket === 1).slice(0, Math.max(3, cap - 4));
  const tier2 = scored.filter((x) => x.bucket === 2);
  const tier3 = scored.filter((x) => x.bucket === 3);
  return [...tier1, ...tier2, ...tier3].slice(0, cap).map((x) => x.ev);
}

// All live rows, flagship/scored archives, and complete verified local events.
// Sparse stubs and expired un-scored schedules stay out of sitemaps.
export function sitemapEvents<T extends CoveredEvent>(events: T[], today: string) {
  return events.filter(ev => indexEvent(ev, today) &&
    (activeEvent(ev, today) || flagship(ev) || hasRecordedResult(ev) ||
      (isLocalCollegeCorporateEvent(ev) && hasCompleteLocalEventData(ev)) ||
      (ev.event_description?.length ?? 0) >= 600));
}
