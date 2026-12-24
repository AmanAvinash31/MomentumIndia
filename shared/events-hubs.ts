/**
 * Events hub pages (v1.4.54) — state × sport × month, from the verified
 * 389-event 2026–27 directory. v1.4.60 adds a CITY dimension (city
 * hubs for the major IT cities) and a FOCUS allowlist: only the
 * focused set is published (sitemap + links); the other hubs keep
 * being generated but are shelved — see FOCUSED_* below.
 *
 * ONE consistent URL scheme, one hub component, parameterised routes:
 *
 *   /events/sport/:sport                    — one sport, all of India
 *   /events/state/:state                    — one state / UT, all sports
 *   /events/month/:yyyy-mm                  — one month, all of India
 *   /events/city/:city                      — one city, all sports (v1.4.60)
 *   /events/sport/:sport/state/:state       — a sport in a state
 *   /events/sport/:sport/month/:yyyy-mm     — a sport in a month
 *   /events/state/:state/month/:yyyy-mm     — a state in a month
 *   /events/sport/:sport/city/:city         — a sport in a city (v1.4.60)
 *   /events/city/:city/month/:yyyy-mm       — a city in a month (v1.4.60)
 *   /events/sport/:sport/state/:state/month/:yyyy-mm — all three
 *   /events/sport/:sport/city/:city/month/:yyyy-mm — sport + city + month (v1.4.60)
 *
 * Pure, framework-free helpers used by BOTH:
 *   - server/seo.ts — hub titles / descriptions / ItemList JSON-LD for
 *     the crawler shell, and the sitemap entries (enumerateHubs over
 *     listVerified(), so only hubs with >= 1 event are ever listed);
 *   - client/src/pages/event-hub.tsx + the /events page — the same
 *     enumeration, filtering and titles, from GET /api/events/directory.
 *
 * Verified-only: every helper takes the already-verified event list
 * (CROSS-VERIFIED / CONFIRMED — the directory endpoint's listVerified()
 * set). A hub resolves only against values present in that list, and a
 * combination with zero events is not a hub (the server 404s it, the
 * client shows the 404 panel). Nothing is invented: counts, titles and
 * descriptions all come from the events themselves.
 *
 * Sport identity: hubs file events by hubSportOf(), which is canonSport()
 * plus ONE spelling merge — "Kho-Kho" (2 events, v-144/v-153) is the
 * same sport as "Kho Kho" (v-024/v-268), and the two spellings slugify
 * identically ("kho-kho"), so they share one hub. canonSport() itself
 * is NOT changed: it still returns "Kho-Kho" for those rows, and the
 * pinned 2026-only totalSports (78, events-directory-port.test.ts)
 * still counts them as two. The merge lives only in this module, is
 * pinned by test, and keeps every existing number on /events untouched.
 * Slug injectivity is asserted on the real 389-event dataset by test:
 * if a future import adds another colliding pair, the test fails loudly
 * instead of two sports silently sharing one URL.
 *
 * Month rule: an event belongs to every month its date range overlaps
 * (start .. end), the same overlap rule the directory's own Month
 * filter uses — so a hub's count always matches filtering the
 * directory to that month. TBA events keep their placeholder windows
 * and appear in those months, labelled "Dates TBA" by the cards, as
 * on /events. Events with no usable dates belong to no month hub.
 */

import { canonSport, eventCanonicalPath, liveStatus, type DirectoryEventInput } from "./events-directory";
import { canonicalIndianCity, isOfficialIndianState, normalizeIndianState } from "./india-cities";

export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Hub dimensions, in resolved (display) form. Month is "YYYY-MM". City is the stored city string, matched exactly. */
export interface HubParams {
  sport?: string;
  state?: string;
  month?: string;
  city?: string;
}

/** The same dimensions as URL slugs (sport/state/city slugified, month raw). */
export interface HubSlugs {
  sport?: string;
  state?: string;
  month?: string;
  city?: string;
}

export type HubKind =
  | "sport"
  | "state"
  | "month"
  | "city"
  | "sport-state"
  | "sport-month"
  | "state-month"
  | "sport-city"
  | "city-month"
  | "sport-state-month"
  | "sport-city-month";

export interface HubDef {
  kind: HubKind;
  params: HubParams;
  path: string;
  count: number;
  /** Latest last_updated_at among the hub's events (YYYY-MM-DD), for the sitemap. */
  lastmod: string;
}

/** Lowercase, "&" -> "and", every other non-alphanumeric run -> "-". */
export function slugify(value: string): string {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * The sport a hub files an event under. canonSport() plus the Kho-Kho
 * spelling merge (see the module header — canonSport itself untouched).
 */
export function hubSportOf(rawSport: string): string {
  const canon = canonSport(rawSport);
  if (canon === "Kho-Kho") return "Kho Kho";
  if (/^running\s*\/\s*marathon$/i.test(canon)) return "Running";
  return canon;
}

/** "2026-11" -> "November 2026". Returns the input unchanged when malformed. */
export function formatMonth(month: string): string {
  const m = month.match(/^(\d{4})-(\d{2})$/);
  if (!m) return month;
  const n = Number(m[2]);
  if (n < 1 || n > 12) return month;
  return `${MONTHS_LONG[n - 1]} ${m[1]}`;
}

/** Every "YYYY-MM" month an event's date range overlaps (cap 36, to bound bad data). */
export function monthsOverlapped(ev: Pick<DirectoryEventInput, "start_date" | "end_date">): string[] {
  const s = (ev.start_date || "").slice(0, 10);
  const e = (ev.end_date || s).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e) || e < s) return [];
  const out: string[] = [];
  let y = Number(s.slice(0, 4));
  let m = Number(s.slice(5, 7));
  const ey = Number(e.slice(0, 4));
  const em = Number(e.slice(5, 7));
  while ((y < ey || (y === ey && m <= em)) && out.length < 36) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m === 13) { y += 1; m = 1; }
  }
  return out;
}

/**
 * Best-effort display params from URL slugs alone (no event data):
 * de-slugified ("athletics" -> "Athletics", "jammu-and-kashmir" ->
 * "Jammu And Kashmir"). Used by seoFor() and by the hub page's
 * loading/error states; the resolved title replaces it once data
 * loads. A trailing "-2" collision suffix never occurs here — the
 * only colliding pair (Kho Kho / Kho-Kho) shares one hub slug.
 */
export function hubParamsFromSlugs(slugs: HubSlugs): HubParams {
  const deSlug = (s: string) => s.split("-").map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(" ");
  const params: HubParams = {};
  if (slugs.sport) params.sport = deSlug(slugs.sport);
  if (slugs.state) params.state = deSlug(slugs.state);
  if (slugs.month) params.month = slugs.month;
  if (slugs.city) params.city = deSlug(slugs.city);
  return params;
}

/** Which kind of hub these params are (null when not a hub shape at all). State and city never combine — no shape covers both. */
export function hubKind(params: HubParams): HubKind | null {
  const hasSport = !!params.sport;
  const hasState = !!params.state;
  const hasMonth = !!params.month;
  const hasCity = !!params.city;
  if (hasState && hasCity) return null;
  if (hasSport && hasCity && hasMonth) return "sport-city-month";
  if (hasSport && hasState && hasMonth) return "sport-state-month";
  if (hasSport && hasState) return "sport-state";
  if (hasSport && hasCity) return "sport-city";
  if (hasSport && hasMonth) return "sport-month";
  if (hasState && hasMonth) return "state-month";
  if (hasCity && hasMonth) return "city-month";
  if (hasSport) return "sport";
  if (hasState) return "state";
  if (hasMonth) return "month";
  if (hasCity) return "city";
  return null;
}

/** The canonical path for a hub (null when the params are not a hub shape). */
export function hubPath(params: HubParams): string | null {
  const kind = hubKind(params);
  if (!kind) return null;
  switch (kind) {
    case "sport": return `/events/sport/${slugify(params.sport!)}`;
    case "state": return `/events/state/${slugify(params.state!)}`;
    case "month": return `/events/month/${params.month}`;
    case "city": return `/events/city/${slugify(params.city!)}`;
    case "sport-state": return `/events/sport/${slugify(params.sport!)}/state/${slugify(params.state!)}`;
    case "sport-month": return `/events/sport/${slugify(params.sport!)}/month/${params.month}`;
    case "state-month": return `/events/state/${slugify(params.state!)}/month/${params.month}`;
    case "sport-city": return `/events/sport/${slugify(params.sport!)}/city/${slugify(params.city!)}`;
    case "city-month": return `/events/city/${slugify(params.city!)}/month/${params.month}`;
    case "sport-state-month": return `/events/sport/${slugify(params.sport!)}/state/${slugify(params.state!)}/month/${params.month}`;
    case "sport-city-month": return `/events/sport/${slugify(params.sport!)}/city/${slugify(params.city!)}/month/${params.month}`;
  }
}

/**
 * Parse a pathname into hub slugs (unresolved — display names come from
 * resolveHubSlugs against the event list). Returns null for anything
 * that is not one of the seven hub shapes, including a malformed month.
 */
export function parseHubPath(pathname: string): HubSlugs | null {
  const parts = (pathname.split(/[?#]/)[0] || "").replace(/\/+$/, "").split("/").filter(Boolean);
  if (parts[0] !== "events") return null;
  const rest = parts.slice(1);
  const monthOk = (m: string | undefined): m is string => !!m && MONTH_RE.test(m);
  if (rest.length === 2 && rest[0] === "sport" && rest[1]) return { sport: rest[1] };
  if (rest.length === 2 && rest[0] === "state" && rest[1]) return { state: rest[1] };
  if (rest.length === 2 && rest[0] === "month" && monthOk(rest[1])) return { month: rest[1] };
  if (rest.length === 2 && rest[0] === "city" && rest[1]) return { city: rest[1] };
  if (rest.length === 4 && rest[0] === "sport" && rest[1] && rest[2] === "state" && rest[3]) return { sport: rest[1], state: rest[3] };
  if (rest.length === 4 && rest[0] === "sport" && rest[1] && rest[2] === "month" && monthOk(rest[3])) return { sport: rest[1], month: rest[3] };
  if (rest.length === 4 && rest[0] === "state" && rest[1] && rest[2] === "month" && monthOk(rest[3])) return { state: rest[1], month: rest[3] };
  if (rest.length === 4 && rest[0] === "sport" && rest[1] && rest[2] === "city" && rest[3]) return { sport: rest[1], city: rest[3] };
  if (rest.length === 4 && rest[0] === "city" && rest[1] && rest[2] === "month" && monthOk(rest[3])) return { city: rest[1], month: rest[3] };
  if (rest.length === 6 && rest[0] === "sport" && rest[1] && rest[2] === "state" && rest[3] && rest[4] === "month" && monthOk(rest[5])) return { sport: rest[1], state: rest[3], month: rest[5] };
  if (rest.length === 6 && rest[0] === "sport" && rest[1] && rest[2] === "city" && rest[3] && rest[4] === "month" && monthOk(rest[5])) return { sport: rest[1], city: rest[3], month: rest[5] };
  return null;
}

/**
 * Resolve URL slugs to display values against the event list. Returns
 * null when any slug matches nothing in the data — the caller then
 * treats the URL as not-a-hub (404). Sport slugs resolve against
 * hubSportOf(), so "kho-kho" is the Kho Kho hub (both spellings).
 */
export function resolveHubSlugs(slugs: HubSlugs, events: DirectoryEventInput[]): HubParams | null {
  const out: HubParams = {};
  if (slugs.sport !== undefined) {
    const found = new Set(events.map((e) => hubSportOf(e.sport))).values();
    let match: string | undefined;
    for (const s of found) if (slugify(s) === slugs.sport) { match = s; break; }
    if (!match) return null;
    out.sport = match;
  }
  if (slugs.state !== undefined) {
    const found = new Set(events.map((e) => e.state_or_union_territory).filter(Boolean));
    let match: string | undefined;
    for (const s of found) if (slugify(s) === slugs.state) { match = s; break; }
    if (!match) {
      const normMap = new Map<string, string>();
      for (const e of events) {
        const st = isOfficialIndianState(e.state_or_union_territory);
        if (st && slugify(st) === slugs.state) normMap.set(slugify(st), st);
      }
      match = normMap.get(slugs.state);
    }
    if (!match) return null;
    out.state = match;
  }
  if (slugs.month !== undefined) {
    if (!MONTH_RE.test(slugs.month)) return null;
    out.month = slugs.month;
  }
  if (slugs.city !== undefined) {
    const found = new Set(events.map((e) => e.city).filter(Boolean));
    let match: string | undefined;
    for (const s of found) if (slugify(s) === slugs.city) { match = s; break; }
    if (!match) return null;
    out.city = match;
  }
  return hubKind(out) ? out : null;
}

/** The events in a hub: sport via hubSportOf, state/city exact, month by overlap. */
export function filterHubEvents<T extends DirectoryEventInput>(events: T[], params: HubParams): T[] {
  return events.filter((e) => {
    if (params.sport && hubSportOf(e.sport) !== params.sport) return false;
    if (params.state && e.state_or_union_territory !== params.state) return false;
    if (params.city && e.city !== params.city) return false;
    if (params.month && !monthsOverlapped(e).includes(params.month)) return false;
    return true;
  });
}

/** True when two hub param sets describe the same hub. */
export function sameHub(a: HubParams, b: HubParams): boolean {
  return a.sport === b.sport && a.state === b.state && a.month === b.month && a.city === b.city;
}

/** "Multiple" is a host value, not a place — it gets its own wording. */
function statePhrase(state: string): string {
  return state === "Multiple" ? "across multiple venues" : `in ${state}`;
}

/** The hub's H1 / <title> (without the site suffix — withSite adds it). */
export function hubTitle(params: HubParams): string {
  const kind = hubKind(params);
  const month = params.month ? formatMonth(params.month) : "";
  switch (kind) {
    case "sport": return `${params.sport} events in India 2026–27`;
    case "state": return params.state === "Multiple" ? "Sports events across multiple venues 2026–27" : `${params.state} sports events 2026–27`;
    case "month": return `${month} sports events in India`;
    case "city": return `${params.city} sports events 2026–27`;
    case "sport-state": return `${params.sport} events ${statePhrase(params.state!)} 2026–27`;
    case "sport-month": return `${params.sport} events in ${month}`;
    case "state-month": return params.state === "Multiple" ? `Sports events across multiple venues in ${month}` : `${params.state} sports events in ${month}`;
    case "sport-city": return `${params.sport} events in ${params.city} 2026–27`;
    case "city-month": return `${params.city} sports events in ${month}`;
    case "sport-state-month": return `${params.sport} events ${statePhrase(params.state!)} in ${month}`;
    case "sport-city-month": return `${params.sport} events in ${params.city} in ${month}`;
    default: return "India Sports Events 2026–27";
  }
}

/** The hub's meta description. With a count it states the count; without one it stays generic (client seoFor, which has no data). */
export function hubDescription(params: HubParams, count?: number): string {
  const kind = hubKind(params);
  const month = params.month ? formatMonth(params.month) : "";
  const n = count === undefined ? "" : `${count} verified `;
  const evWord = count === 1 ? "event" : "events";
  const tail = `— dates, cities, venues and entry details from The Momentum India's verified 2026–27 directory.`;
  switch (kind) {
    case "sport": return `${n}${params.sport} ${evWord} in India in 2026–27 ${tail}`;
    case "state": return params.state === "Multiple" ? `${n}sports ${evWord} held across multiple venues in 2026–27 ${tail}` : `${n}sports ${evWord} in ${params.state} in 2026–27 ${tail}`;
    case "month": return `${n}sports ${evWord} in India in ${month} ${tail}`;
    case "city": return `${n}sports ${evWord} in ${params.city} in 2026–27 ${tail}`;
    case "sport-state": return `${n}${params.sport} ${evWord} ${statePhrase(params.state!)} in 2026–27 ${tail}`;
    case "sport-month": return `${n}${params.sport} ${evWord} in India in ${month} ${tail}`;
    case "state-month": return params.state === "Multiple" ? `${n}sports ${evWord} held across multiple venues in ${month} ${tail}` : `${n}sports ${evWord} in ${params.state} in ${month} ${tail}`;
    case "sport-city": return `${n}${params.sport} ${evWord} in ${params.city} in 2026–27 ${tail}`;
    case "city-month": return `${n}sports ${evWord} in ${params.city} in ${month} ${tail}`;
    case "sport-state-month": return `${n}${params.sport} ${evWord} ${statePhrase(params.state!)} in ${month} ${tail}`;
    case "sport-city-month": return `${n}${params.sport} ${evWord} in ${params.city} in ${month} ${tail}`;
    default: return "The verified directory of 2026–27 Indian sporting events — follow the big events, or enter a race or competition yourself.";
  }
}

/** Breadcrumb ancestors for a hub (the hub itself is NOT included — callers add the current page, as seoFor's other crumbs do). */
export function hubCrumbs(params: HubParams): [string, string][] {
  const crumbs: [string, string][] = [["Events", "/events"]];
  const kind = hubKind(params);
  if (!kind) return crumbs;
  if (params.sport && (kind === "sport-state" || kind === "sport-month" || kind === "sport-state-month" || kind === "sport-city" || kind === "sport-city-month")) {
    crumbs.push([params.sport, hubPath({ sport: params.sport })!]);
  }
  if (params.state && kind === "sport-state-month") {
    crumbs.push([params.state, hubPath({ sport: params.sport, state: params.state })!]);
  } else if (params.state && kind === "state-month") {
    crumbs.push([params.state, hubPath({ state: params.state })!]);
  }
  if (params.city && kind === "sport-city-month") {
    crumbs.push([params.city, hubPath({ sport: params.sport, city: params.city })!]);
  } else if (params.city && kind === "city-month") {
    crumbs.push([params.city, hubPath({ city: params.city })!]);
  }
  return crumbs;
}

/**
 * ItemList JSON-LD for a hub's events (start-date order). The event URL
 * is the existing /events/<id> detail page. The caller absolutises it.
 */
export function hubItemListJsonLd(params: HubParams, events: DirectoryEventInput[]): Record<string, unknown> {
  const sorted = [...events].sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name));
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: hubTitle(params),
    numberOfItems: sorted.length,
    itemListElement: sorted.map((ev, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: ev.event_name,
      url: eventCanonicalPath(ev),
    })),
  };
}

const KIND_ORDER: HubKind[] = ["sport", "state", "month", "sport-state", "sport-month", "state-month", "sport-state-month", "city", "sport-city", "city-month", "sport-city-month"];

/**
 * Every hub with at least one event, with its count and lastmod. One
 * pass over the events: singles from the distinct values, pairs and
 * the triple from each event × each month it overlaps. Sorted by kind,
 * then path, so the sitemap order is stable.
 */
export function enumerateHubs(events: DirectoryEventInput[]): HubDef[] {
  const byPath = new Map<string, { kind: HubKind; params: HubParams; count: number; lastmod: string }>();
  const bump = (params: HubParams, ev: DirectoryEventInput) => {
    const path = hubPath(params);
    const kind = hubKind(params);
    if (!path || !kind) return;
    const lm = (ev as { last_updated_at?: string }).last_updated_at?.slice(0, 10) ?? "";
    const cur = byPath.get(path);
    if (!cur) byPath.set(path, { kind, params: { ...params }, count: 1, lastmod: lm });
    else {
      cur.count += 1;
      if (lm && (!cur.lastmod || lm > cur.lastmod)) cur.lastmod = lm;
    }
  };
  for (const ev of events) {
    const sport = hubSportOf(ev.sport);
    const state = ev.state_or_union_territory;
    const city = ev.city;
    const months = monthsOverlapped(ev);
    if (sport) bump({ sport }, ev);
    if (state) bump({ state }, ev);
    if (city) bump({ city }, ev);
    // Singles and the sport–state / sport–city pairs count EVENTS, not
    // event-months: they are bumped once per event, outside the month loop.
    if (sport && state) bump({ sport, state }, ev);
    if (sport && city) bump({ sport, city }, ev);
    for (const month of months) {
      bump({ month }, ev);
      if (sport) bump({ sport, month }, ev);
      if (state) bump({ state, month }, ev);
      if (city) bump({ city, month }, ev);
      if (sport && state) bump({ sport, state, month }, ev);
      if (sport && city) bump({ sport, city, month }, ev);
    }
  }
  return [...byPath.entries()]
    .map(([path, h]) => ({ kind: h.kind, params: h.params, path, count: h.count, lastmod: h.lastmod }))
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

/**
 * FOCUSED HUB SET (v1.4.60, Aman's call 20 Nov 2026) — popular sports,
 * major IT cities, next 6 months; every other hub is SHELVED for now.
 *
 * This is the ONE gate for the published set, and shelving is
 * REVERSIBLE: the generator above still enumerates every hub
 * (enumerateHubs), and a shelved hub's page still renders on its
 * direct URL — it is simply unpublished: NOT in the sitemap and NOT
 * linked from /events, Insights, State Explorer, the hub pages' own
 * browse-by chips, or the directory's "Shareable page" link. To
 * un-shelve, add the value to one of these lists (or widen
 * isFocusedHub) — no data, no generator and no page needs rebuilding.
 *
 * The lists are the computed focus set (20 Nov 2026, 389 verified
 * events):
 * - Sports: top 10 by event count — Cricket 30, Athletics 29, Chess
 *   20, Football 18, Running 17, Hockey 13, Badminton 13, Tennis 11,
 *   Wrestling 10, Boxing 9.
 * - Cities: the IT cities with real depth (≥9 events) — Bengaluru 23,
 *   New Delhi 19, Chennai 18, Pune 15, Mumbai 14, Hyderabad 9.
 *   Gurugram (4 events) and Noida (1) are IT hubs but too thin for a
 *   hub page, so they are NOT in this list — Aman can overrule.
 *   City is matched on the stored city string exactly: "New Delhi"
 *   is the hub; "Delhi" (1 event, a different stored value) is not.
 * - Months: Dec 2026 – May 2027. Honest flag: the 2027 directory is
 *   thin and most 2027 events lack exact dates — by the hub overlap
 *   rule December 2026 counts 43 events, January 2027 11, February 4,
 *   March 4, April 6, May 3.
 *
 * Published kinds are the singles plus the PAIRWISE combinations
 * among the three focused dimensions (sport–city, sport–month,
 * city–month). Triples (sport–city–month, sport–state–month) and
 * anything involving a state are never focused.
 */
export const FOCUSED_SPORTS = [
  "Cricket", "Athletics", "Chess", "Football", "Running",
  "Hockey", "Badminton", "Tennis", "Wrestling", "Boxing",
];

export const FOCUSED_CITIES = [
  "Darbhanga", "Patna",
  "Bengaluru", "New Delhi", "Chennai", "Pune", "Mumbai", "Hyderabad",
];

export const FOCUSED_MONTHS = [
  "2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05",
];

/** True when a hub is in the published (focused) set. */
export function isFocusedHub(params: HubParams): boolean {
  const kind = hubKind(params);
  switch (kind) {
    case "sport": return FOCUSED_SPORTS.includes(params.sport!);
    case "city": return FOCUSED_CITIES.includes(params.city!);
    case "month": return FOCUSED_MONTHS.includes(params.month!);
    case "sport-city":
      return FOCUSED_SPORTS.includes(params.sport!) && FOCUSED_CITIES.includes(params.city!);
    case "sport-month":
      return FOCUSED_SPORTS.includes(params.sport!) && FOCUSED_MONTHS.includes(params.month!);
    case "city-month":
      return FOCUSED_CITIES.includes(params.city!) && FOCUSED_MONTHS.includes(params.month!);
    default: return false;
  }
}

/** A hub's canonical path, but only when it is in the focused set — null otherwise. Use this wherever a link is offered, so shelved hubs are never linked. */
export function focusedHubPath(params: HubParams): string | null {
  return isFocusedHub(params) ? hubPath(params) : null;
}

/** The published hub set: enumerateHubs filtered to the focus allowlist. */
export function enumerateFocusedHubs(events: DirectoryEventInput[]): HubDef[] {
  return enumerateHubs(events).filter((h) => isFocusedHub(h.params));
}

export type LocalPlaceKind = "state" | "city";
export interface ParsedLocalPlace {
  kind: LocalPlaceKind;
  slug: string;
}

export function parseLocalPlacePath(rawPath: string): ParsedLocalPlace | null {
  const path = (rawPath.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  const stateM = path.match(/^\/local-events\/state\/([a-z0-9-]+)$/i);
  if (stateM) return { kind: "state", slug: stateM[1].toLowerCase() };
  const cityM = path.match(/^\/local-events\/city\/([a-z0-9-]+)$/i);
  if (cityM) return { kind: "city", slug: cityM[1].toLowerCase() };
  return null;
}

export interface LocalPlaceEntry<T> {
  kind: LocalPlaceKind;
  slug: string;
  name: string;
  path: string;
  state?: string;
  events: T[];
  activeCount: number;
  upcomingCount: number;
  topSports: string[];
  nextDate: string | null;
  indexable: boolean;
}

export type LocalPlaceEventInput = {
  event_id?: string;
  event_name: string;
  country?: string | null;
  city?: string | null;
  district?: string | null;
  state_or_union_territory?: string | null;
  sport: string;
  start_date?: string | null;
  end_date?: string | null;
  date_status?: string | null;
  date_precision?: string | null;
  event_status?: string | null;
};

export function localPlaceSummary<T extends LocalPlaceEventInput>(
  events: T[],
  today: string,
): { states: LocalPlaceEntry<T>[]; cities: LocalPlaceEntry<T>[] } {
  const stateMap = new Map<string, { name: string; events: T[] }>();
  const cityMap = new Map<string, { name: string; state?: string; events: T[] }>();

  for (const ev of events) {
    const rawCountry = (ev.country ?? "").trim();
    const normState = isOfficialIndianState(ev.state_or_union_territory);
    // Strict India-only gate: reject foreign countries and require official Indian State/UT when country is omitted.
    const isIndia = rawCountry ? /^india$/i.test(rawCountry) : Boolean(normState);
    if (!isIndia) continue;

    if (normState) {
      const sSlug = slugify(normState);
      if (sSlug) {
        const entry = stateMap.get(sSlug);
        if (entry) entry.events.push(ev);
        else stateMap.set(sSlug, { name: normState, events: [ev] });
      }
    }

    const cleanCity = canonicalIndianCity(ev.city?.replace(/\s+district$/i, ""));
    if (cleanCity) {
      const cSlug = slugify(cleanCity);
      if (cSlug) {
        const entry = cityMap.get(cSlug);
        if (entry) {
          entry.events.push(ev);
          if (!entry.state && normState) entry.state = normState;
        } else {
          cityMap.set(cSlug, { name: cleanCity, state: normState || undefined, events: [ev] });
        }
      }
    }
  }

  const finalize = (kind: LocalPlaceKind, slug: string, name: string, evs: T[], state?: string): LocalPlaceEntry<T> => {
    const withSt = evs.map((ev) => ({ ev, st: liveStatus(ev as any, today) }));
    const rank = (st: string) => (st === "ongoing" ? 0 : st === "upcoming" ? 1 : 2);
    withSt.sort(
      (a, b) =>
        rank(a.st) - rank(b.st) ||
        (a.ev.start_date || "9999-99-99").localeCompare(b.ev.start_date || "9999-99-99") ||
        a.ev.event_name.localeCompare(b.ev.event_name),
    );
    const activeCount = withSt.filter((x) => x.st === "ongoing").length;
    const upcomingCount = withSt.filter((x) => x.st === "upcoming").length;
    const sportCounts = new Map<string, number>();
    for (const { ev } of withSt) {
      const sp = hubSportOf(ev.sport) || ev.sport;
      if (sp) sportCounts.set(sp, (sportCounts.get(sp) ?? 0) + 1);
    }
    const topSports = [...sportCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 3)
      .map(([sp]) => sp);
    const nextItem = withSt.find((x) => (x.st === "ongoing" || x.st === "upcoming") && x.ev.start_date && x.ev.date_precision === "EXACT");
    return {
      kind,
      slug,
      name,
      path: `/local-events/${kind}/${slug}`,
      ...(state ? { state } : {}),
      events: withSt.map((x) => x.ev),
      activeCount,
      upcomingCount,
      topSports,
      nextDate: nextItem?.ev.start_date ?? null,
      indexable: activeCount + upcomingCount >= (kind === "state" ? 3 : 5),
    };
  };

  // All Indian States/UTs (>= 1 event -> HTTP 200; indexable: >= 3 current events for index,follow & sitemap)
  const states: LocalPlaceEntry<T>[] = [];
  for (const [slug, { name, events: evs }] of stateMap) {
    if (evs.length < 1) continue;
    states.push(finalize("state", slug, name, evs));
  }
  states.sort((a, b) => Number(b.indexable) - Number(a.indexable) || (b.activeCount + b.upcomingCount) - (a.activeCount + a.upcomingCount) || b.events.length - a.events.length || a.name.localeCompare(b.name));

  // All verified Indian Cities (>= 1 event -> HTTP 200; indexable: >= 5 current events for index,follow & sitemap)
  const cities: LocalPlaceEntry<T>[] = [];
  for (const [slug, { name, state, events: evs }] of cityMap) {
    if (evs.length < 1) continue;
    cities.push(finalize("city", slug, name, evs, state));
  }
  cities.sort((a, b) => Number(b.indexable) - Number(a.indexable) || b.events.length - a.events.length || (b.activeCount + b.upcomingCount) - (a.activeCount + a.upcomingCount) || a.name.localeCompare(b.name));

  return { states, cities };
}
