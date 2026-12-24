import { applyKiygOverlayToEvent } from "../shared/khelo-india";
import { getKiygSummary } from "./khelo-india";
import {enrich} from "./live";
import {
  EVENTS_CACHE_TTL_MS,
  getEventsSnapshot,
  getEventRouteIndex,
  getRegistrationOverridesCached,
  invalidateEventsSnapshotCache,
  invalidateOverridesCache,
} from "./cache";
import {
  coverageOf,
} from "../shared/coverage";
import {
  dedupePlaceParts,
  eventCanonicalPath,
  eventCanonicalSlug,
  eventHowToReach,
  laneOf,
  liveStatus,
  registerUrlFor,
  type DirectoryEventInput,
  type HowToReach,
} from "../shared/events-directory";
import { SITE_NAME, SITE_ORIGIN } from "../shared/brand";
import { publishedStories } from "./discovery";
import { PENDING_DRAFT_STATUS_WHERE } from "../shared/article-guards";
import { ARTICLES, articleImage, sportImage } from "../client/src/data";
import { eventProvenance } from "../shared/provenance";
import { todayIst } from "../shared/time-ist";
import {
  isGoingAllowedForEvent,
  REGISTRATION_OVERRIDE_SEED,
  type RegistrationOverride,
} from "../server/registration-overrides";
import { sendEventFollowConfirmationEmail } from "./email";
import {
  buildCsv,
  cleanText,
  EMAIL_RE,
  jsonError,
  jsonOk,
  publicJson,
  normalizeEmail,
  readJsonBody,
  recordAuditLog,
  UUID_RE,
  type D1Database,
  type Env,
  type WorkerExecutionContext,
} from "./types";
import {
  CITY_TIER_OPTIONS,
  INDIA_STATES_AND_UTS,
  inferCityTier,
  inferDistrict,
  normalizeCityTier,
  normalizeIndianState,
} from "../shared/india-cities";

export interface EventRow extends DirectoryEventInput {
  coverage_json?: string | null;
  coverage?: import("@shared/coverage").Coverage;
  event_id: string;
  event_name: string;
  official_event_name: string | null;
  sport: string;
  discipline: string | null;
  sport_category: string;
  event_type: string | null;
  competition_level: string;
  gender_category: string | null;
  age_category: string | null;
  para_sport: number;
  international_or_domestic: string;
  start_date: string | null;
  end_date: string | null;
  date_precision: string;
  date_status: string;
  country: string;
  state_or_union_territory: string;
  city: string;
  district: string | null;
  city_tier?: string | null;
  venue: string | null;
  venue_address: string | null;
  latitude: number | null;
  longitude: number | null;
  coordinate_source?: string | null;
  organizer: string | null;
  governing_federation: string | null;
  event_description: string | null;
  competition_format: string | null;
  registration_url: string | null;
  official_event_url: string | null;
  watch_url?: string | null;
  source_urls: string;
  verification_status: string;
  last_verified_at: string;
  event_status: string;
  price_or_registration_fee: string | null;
  prize_pool?: string | null;
  registration_deadline: string | null;
  eligibility?: string | null;
  follow_or_participate: string | null;
  recurring_event: number;
  expected_participants: number | null;
  national_or_international_significance: string | null;
  data_completeness: number;
  last_updated_at: string;
  how_to_reach_json?: string | null;
  how_to_reach?: HowToReach;
}

export function invalidateEventIndexCache(): Promise<void> {
  invalidateOverridesCache();
  return invalidateEventsSnapshotCache();
}

export function slugifyEvent(v: unknown, stripApostrophes = true): string {
  let str = String(v ?? "").normalize("NFKD");
  if (stripApostrophes) str = str.replace(/[\x27\u2018\u2019\u02bc]/g, "");
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function normSeasonSlug(v: string): string {
  return v.replace(/\b(20\d\d)-(?:20)?(\d\d)\b/g, "$1-$2");
}

export async function getEventSlugIndex(db: D1Database) {
  const snap = await getEventRouteIndex(db);
  const existing = snap.derived.get("slugIndex") as { expiresAt: number; byKey: Map<string, string> } | undefined;
  if (existing) {
    return existing;
  }
  // A legacy primary key may itself be the public slug of a verified row.
  // Prioritise every v-* ID, including local fixtures, then accept old aliases.
  const results = snap.allRows;
  const byKey = new Map<string, string>();
  for (const r of results) {
    if (!r.event_id.startsWith("v-")) continue;
    const canonical = eventCanonicalSlug(r.event_name);
    if (canonical && !byKey.has(canonical)) byKey.set(canonical, r.event_id);
  }
  for(const row of results) for(const alias of coverageOf(row as any).aliases || []) {
    if(!byKey.has(alias)) byKey.set(alias,row.event_id);
  }
  for (const { event_id: id, event_name: name } of results) {
    for (const key of [id.toLowerCase(), eventCanonicalSlug(name), slugifyEvent(id), slugifyEvent(name), slugifyEvent(name, false)]) {
      for (const alias of [key, normSeasonSlug(key)]) {
        if (alias && !byKey.has(alias)) byKey.set(alias, id);
      }
    }
  }
  const built = { expiresAt: snap.fetchedAt + EVENTS_CACHE_TTL_MS, byKey };
  snap.derived.set("slugIndex", built);
  return built;
}

export async function eventDetailRow(db:D1Database,id:string){
  const row=await db.prepare(`SELECT e.*,g.lat AS cached_lat,g.lng AS cached_lng,g.precision AS cached_precision,
    (SELECT json_group_array(json_object('url',source_url,'fields',json(used_for_fields),'at',retrieved_at))
      FROM event_source_links WHERE event_id=e.event_id) AS links_json
    FROM (SELECT * FROM events_2026 WHERE event_id=?) e LEFT JOIN event_sources s ON e.event_id=s.event_id
    LEFT JOIN venue_geocodes g ON g.venue_key=s.venue_key LIMIT 1`).bind(id)
    .first<EventRow & {cached_lat?:number,cached_lng?:number,cached_precision?:string,links_json?:string}>();
  if(row?.cached_lat!=null&&row.latitude==null)Object.assign(row,{latitude:row.cached_lat,longitude:row.cached_lng,coordinate_source:row.cached_precision});
  return row;
}

export async function resolveEventByIdOrSlug(db: D1Database, rawId: string): Promise<EventRow | null> {
  // Exact IDs and known aliases only. A partial name must never return,
  // calendar, or follow a different event merely because its words overlap.
  let id = rawId;
  if (!rawId.startsWith("v-")) {
    const { byKey } = await getEventSlugIndex(db);
    id = byKey.get(rawId.toLowerCase()) ?? byKey.get(eventCanonicalSlug(rawId)) ??
      byKey.get(normSeasonSlug(slugifyEvent(rawId))) ?? rawId;
  }
  const row = await eventDetailRow(db,id);
  return row ? normaliseEventRow(row) : null;
}

export function normaliseEventRow<T extends EventRow>(ev: T): T {
  let next: T = { ...ev };
  if (next.country && next.country.toLowerCase().includes("india")) {
    next.state_or_union_territory =
      normalizeIndianState(next.state_or_union_territory) ?? next.state_or_union_territory;
    if (!next.district) {
      next.district = inferDistrict(next.city, next.state_or_union_territory);
    }
    next.city_tier =
      normalizeCityTier(next.city_tier) ??
      inferCityTier(next.city, next.state_or_union_territory, next.country);
  }
  if (next.latitude === 0 && next.longitude === 0) {
    next.latitude = null;
    next.longitude = null;
  }
  if (!next.how_to_reach && typeof next.how_to_reach_json === "string" && next.how_to_reach_json.trim()) {
    try {
      const parsed = JSON.parse(next.how_to_reach_json) as HowToReach;
      if (parsed && typeof parsed === "object") next.how_to_reach = parsed;
    } catch {}
  }
  if (!next.how_to_reach) {
    const fallback = eventHowToReach(next as never);
    if (fallback) next.how_to_reach = fallback;
  }
  if (
    next.date_precision === "EXACT" &&
    next.start_date &&
    !["POSTPONED", "CANCELLED"].includes(String(next.event_status || "").toUpperCase())
  ) {
    const live = liveStatus(next, todayIst());
    if (live === "ongoing") next.event_status = "ONGOING";
    else if (live === "upcoming") next.event_status = "UPCOMING";
    else if (live === "completed") next.event_status = "COMPLETED";
  }
  return next;
}

export async function loadRegistrationOverridesMap(db: D1Database): Promise<Map<string, RegistrationOverride>> {
  const map = new Map<string, RegistrationOverride>();
  for (const s of REGISTRATION_OVERRIDE_SEED) {
    map.set(s.event_id, s);
  }
  const dbRows = await getRegistrationOverridesCached(db);
  for (const r of dbRows) {
    if (r.event_id) map.set(r.event_id, r as RegistrationOverride);
  }
  return map;
}

export function enrichDirectoryEvent(
  ev: EventRow,
  overrides: Map<string, RegistrationOverride>,
  today: string,
) {
  const norm = normaliseEventRow(ev);
  const override = overrides.get(norm.event_id) ?? null;
  const elig = isGoingAllowedForEvent(norm, override, today);
  const provenance = eventProvenance(norm as any);
  return {
    ...norm,
    live_status: liveStatus(norm, today),
    lane: laneOf(elig.allowed),
    going_allowed: elig.allowed,
    going_reason: elig.reason,
    register_url: registerUrlFor(norm),
    effective_registration_deadline: override?.deadline ?? norm.registration_deadline ?? null,
    ...(provenance ? { provenance } : {}),
  };
}

export async function listVerifiedEvents(db: D1Database, city?: string): Promise<EventRow[]> {
  const snap = await getEventsSnapshot(db);
  let normalized = snap.derived.get("normalisedVerifiedEvents") as EventRow[] | undefined;
  if (!normalized) {
    normalized = snap.verifiedRows
      .map((r) => normaliseEventRow(r as unknown as EventRow))
      .sort(
        (a, b) =>
          (a.start_date ?? "").localeCompare(b.start_date ?? "") ||
          (a.event_name ?? "").localeCompare(b.event_name ?? ""),
      );
    snap.derived.set("normalisedVerifiedEvents", normalized);
  }
  if (city) {
    const cityLower = city.trim().toLowerCase();
    return normalized.filter((ev) => (ev.city ?? "").trim().toLowerCase() === cityLower).slice(0, 5000);
  }
  return normalized.slice(0, 5000);
}

async function getCountsForVisitor(
  db: D1Database,
  ev: EventRow,
  visitorId: string | null,
  overrides: Map<string, RegistrationOverride>,
  today: string,
) {
  let following = 0;
  let going = 0;
  let following_by_you = false;
  let going_by_you = false;
  try {
    const fRow = await db.prepare("SELECT COUNT(*) AS n FROM event_follows WHERE event_id = ?").bind(ev.event_id).first<{ n: number }>();
    const gRow = await db.prepare("SELECT COUNT(*) AS n FROM event_going WHERE event_id = ?").bind(ev.event_id).first<{ n: number }>();
    following = Number(fRow?.n ?? 0);
    going = Number(gRow?.n ?? 0);
    if (visitorId) {
      const fy = await db.prepare("SELECT 1 AS hit FROM event_follows WHERE event_id = ? AND visitor_id = ? LIMIT 1").bind(ev.event_id, visitorId).first();
      const gy = await db.prepare("SELECT 1 AS hit FROM event_going WHERE event_id = ? AND visitor_id = ? LIMIT 1").bind(ev.event_id, visitorId).first();
      following_by_you = Boolean(fy);
      going_by_you = Boolean(gy);
    }
  } catch {}
  const elig = isGoingAllowedForEvent(ev, overrides.get(ev.event_id) ?? null, today);
  return {
    following,
    going,
    following_by_you,
    going_by_you,
    going_allowed: elig.allowed,
  };
}

function escapeIcs(v: string | null | undefined): string {
  return String(v ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n?|\n/g, "\\n");
}

function ymdCompact(ymd: string | null | undefined): string {
  return String(ymd ?? "").replace(/-/g, "").slice(0, 8);
}

function addOneDayCompact(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return ymdCompact(ymd);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export async function handleEventsRoutes(
  request: Request,
  env: Env,
  url: URL,
  ctx?: WorkerExecutionContext,
): Promise<Response | null> {
  const path = url.pathname;
  if (!path.startsWith("/api/events")) return null;
  const today = todayIst();
  const city = url.searchParams.get("city")?.trim();

  // 1. GET /api/events/directory
  if (path === "/api/events/directory" && request.method === "GET") {
    try {
      const [rows, overrides, kiygSummary] = await Promise.all([
        listVerifiedEvents(env.DB, city),
        loadRegistrationOverridesMap(env.DB),
        getKiygSummary(env.DB),
      ]);
      const stateFilter = normalizeIndianState(url.searchParams.get("state"))?.toLowerCase() || "";
      const districtFilter = url.searchParams.get("district")?.trim().toLowerCase() || "";
      const tierFilter = normalizeCityTier(url.searchParams.get("city_tier")) || "";
      const sportFilter = url.searchParams.get("sport")?.trim().toLowerCase() || "";
      const hasPrizeFilter = url.searchParams.get("has_prize") === "1";

      let events = rows.map((ev) =>
        enrichDirectoryEvent(applyKiygOverlayToEvent(ev, kiygSummary), overrides, today),
      );
      if (stateFilter) {
        events = events.filter((e) => (e.state_or_union_territory ?? "").toLowerCase() === stateFilter);
      }
      if (districtFilter) {
        events = events.filter((e) => (e.district ?? "").toLowerCase() === districtFilter || (e.city ?? "").toLowerCase() === districtFilter);
      }
      if (tierFilter) {
        events = events.filter((e) => e.city_tier === tierFilter);
      }
      if (sportFilter) {
        events = events.filter((e) => (e.sport ?? "").toLowerCase() === sportFilter);
      }
      if (hasPrizeFilter) {
        events = events.filter((e) => Boolean((e.prize_pool ?? "").trim()));
      }
      return new Response(JSON.stringify({ events, total: events.length, today }), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=5, s-maxage=30",
        },
      });
    } catch (err) {
      return jsonError("Failed to load events directory", 500, { detail: String(err) });
    }
  }

  // 2. GET /api/events/counts?ids=...&visitor_id=...
  if (path === "/api/events/counts" && request.method === "GET") {
    const rawIds = (url.searchParams.get("ids") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 100);
    if (!rawIds.length) {
      return jsonError("Provide ?ids=v-001,v-002 (max 100).", 400);
    }
    const rawVisitor = url.searchParams.get("visitor_id");
    const visitorId = rawVisitor && UUID_RE.test(rawVisitor) ? rawVisitor : null;
    try {
      const [overrides, evSnap] = await Promise.all([
        loadRegistrationOverridesMap(env.DB),
        getEventsSnapshot(env.DB),
      ]);
      const evMap = new Map<string, EventRow>();
      for (const id of rawIds) {
        const found = evSnap.byId.get(id);
        if (found) evMap.set(id, normaliseEventRow(found as unknown as EventRow));
      }

      const followCounts = new Map<string, number>();
      const goingCounts = new Map<string, number>();
      const myFollows = new Set<string>();
      const myGoing = new Set<string>();

      try {
        // Count and report this visitor's membership in the same covering
        // index pass. Reserve one of D1's 100 parameters for the visitor.
        const uniqueIds = [...new Set(rawIds)];
        const readCounts = async (table: "event_follows" | "event_going", totals: Map<string, number>, mine: Set<string>) => {
          for (let offset = 0; offset < uniqueIds.length; offset += 99) {
            const ids = uniqueIds.slice(offset, offset + 99);
            const res = await env.DB.prepare(
              `SELECT event_id, COUNT(*) AS n, MAX(visitor_id = ?) AS mine
               FROM ${table} WHERE event_id IN (${ids.map(() => "?").join(",")}) GROUP BY event_id`,
            ).bind(visitorId, ...ids).all<{ event_id: string; n: number; mine: number | null }>();
            for (const row of res.results ?? []) {
              totals.set(row.event_id, Number(row.n));
              if (row.mine) mine.add(row.event_id);
            }
          }
        };
        await Promise.all([
          readCounts("event_follows", followCounts, myFollows),
          readCounts("event_going", goingCounts, myGoing),
        ]);
      } catch {}

      const counts: Record<string, { following: number; going: number; following_by_you: boolean; going_by_you: boolean; going_allowed: boolean }> = {};
      for (const id of rawIds) {
        const ev = evMap.get(id);
        if (!ev) continue;
        const elig = isGoingAllowedForEvent(ev, overrides.get(id) ?? null, today);
        counts[id] = {
          following: followCounts.get(id) ?? 0,
          going: goingCounts.get(id) ?? 0,
          following_by_you: myFollows.has(id),
          going_by_you: myGoing.has(id),
          going_allowed: elig.allowed,
        };
      }
      return visitorId ? jsonOk({ counts }) : publicJson({ counts });
    } catch (err) {
      return jsonError("Failed to load event counts", 500, { detail: String(err) });
    }
  }

  // 3. GET /api/events/sync/status
  if (path === "/api/events/sync/status" && request.method === "GET") {
    try {
      let logs: unknown[] = [];
      let lastWatcher: any = null;
      let latestAutoSync: any = null;
      let pendingDraftsCount = 0;
      try {
        const lRes = await env.DB.prepare("SELECT * FROM events_sync_audit ORDER BY id DESC LIMIT 10").all();
        logs = lRes.results ?? [];
        latestAutoSync = (lRes.results ?? []).find((r: any) => r.source === "worker_auto_sync") ?? lRes.results?.[0] ?? null;
      } catch {}
      try {
        lastWatcher = await env.DB.prepare("SELECT * FROM events_watcher_runs ORDER BY id DESC LIMIT 1").first();
      } catch {}
      try {
        const dRow = await env.DB.prepare(`SELECT COUNT(*) AS n FROM articles WHERE deleted_at IS NULL AND ${PENDING_DRAFT_STATUS_WHERE}`).first<{ n: number }>();
        pendingDraftsCount = Number(dRow?.n ?? 0);
      } catch {}
      let watcher: unknown = null;
      if (lastWatcher) {
        let parsed: any = {};
        try { parsed = JSON.parse(lastWatcher.summary_json || "{}"); } catch {}
        watcher = {
          runId: lastWatcher.run_id,
          runNumber: lastWatcher.run_number,
          startedAt: lastWatcher.started_at,
          finishedAt: lastWatcher.finished_at,
          sourcesChecked: lastWatcher.sources_checked,
          sourcesUnchecked: lastWatcher.sources_unchecked,
          degradedSources: parsed.degradedSources ?? [],
          alertsCreated: lastWatcher.alerts_created,
          alertsUpdated: lastWatcher.alerts_updated,
          alertsHeldOverCap: lastWatcher.alerts_held_over_cap,
          signalsCreated: lastWatcher.signals_created,
          signalsPromoted: lastWatcher.signals_promoted,
          error: lastWatcher.error ?? null,
        };
      }
      const autoSync = {
        active: true,
        cronSchedule: "0 */6 * * *",
        lastRunAt: latestAutoSync?.executed_at ?? null,
        status: latestAutoSync?.status ?? "scheduled",
        discoveredCount: Number(latestAutoSync?.discovered_count ?? 0),
        insertedCount: Number(latestAutoSync?.inserted_count ?? 0),
        updatedCount: Number(latestAutoSync?.updated_count ?? 0),
        errorMessage: latestAutoSync?.error_message ?? null,
        pendingDraftsCount,
      };
      return publicJson({ logs, watcher, autoSync });
    } catch (err) {
      return jsonError("Failed to load sync status", 500, { detail: String(err) });
    }
  }

  // 4. GET /api/events/meta
  if (path === "/api/events/meta" && request.method === "GET") {
    try {
      const snap = await getEventsSnapshot(env.DB);
      const catsSet = new Set<string>();
      const statesSet = new Set<string>();
      const districtsSet = new Set<string>();
      const sportsSet = new Set<string>();
      for (const r of snap.allRows) {
        if (r.sport_category) catsSet.add(String(r.sport_category));
        if (r.state_or_union_territory) statesSet.add(String(r.state_or_union_territory));
        if (r.district && String(r.district).trim()) districtsSet.add(String(r.district));
        if (r.sport) sportsSet.add(String(r.sport));
      }
      const sortAsc = (s: Set<string>) => Array.from(s).sort((a, b) => a.localeCompare(b));
      return publicJson({
        sportCategories: sortAsc(catsSet),
        states: sortAsc(statesSet),
        allIndiaStates: INDIA_STATES_AND_UTS.map((s) => s.name),
        districts: sortAsc(districtsSet),
        cityTiers: CITY_TIER_OPTIONS,
        sports: sortAsc(sportsSet),
      });
    } catch (err) {
      return jsonError("Failed to load events meta", 500, { detail: String(err) });
    }
  }

  // 5. GET /api/events/export/manifest | csv | ics
  if (path === "/api/events/export/manifest" && request.method === "GET") {
    const events = await listVerifiedEvents(env.DB, city);
    return publicJson({
      total: events.length,
      generatedAt: new Date().toISOString(),
      formats: ["csv", "ics"],
    });
  }

  if (path === "/api/events/export/csv" && request.method === "GET") {
    const sport = url.searchParams.get("sport")?.trim().toLowerCase();
    const state = url.searchParams.get("state")?.trim().toLowerCase();
    let events = await listVerifiedEvents(env.DB, city);
    if (sport && sport !== "all") events = events.filter((e) => e.sport.toLowerCase() === sport);
    if (state && state !== "all") events = events.filter((e) => e.state_or_union_territory.toLowerCase() === state);
    const cols = ["event_id", "event_name", "sport", "sport_category", "competition_level", "start_date", "end_date", "city", "state_or_union_territory", "venue", "event_status", "verification_status", "official_event_url", "registration_url"];
    const body = buildCsv(cols, events as unknown as Record<string, unknown>[]);
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="momentum-india-events.csv"`,
      },
    });
  }

  if (path === "/api/events/export/ics" && request.method === "GET") {
    const activeOnly = url.searchParams.get("active") === "1";
    const events = (await listVerifiedEvents(env.DB, city)).filter((event) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(event.start_date ?? "")) return false;
      return !activeOnly || ["ongoing", "upcoming"].includes(liveStatus(event, today));
    });
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      `PRODID:-//${SITE_NAME}//Sports Events Calendar//EN`,
      "CALSCALE:GREGORIAN",
      `X-WR-CALNAME:${SITE_NAME} • ${escapeIcs(city || "Sports events")}`,
    ];
    for (const ev of events) {
      const dtStart = ymdCompact(ev.start_date);
      const dtEnd = addOneDayCompact(ev.end_date || ev.start_date || "");
      const loc = dedupePlaceParts(ev.venue, ev.city, ev.state_or_union_territory).join(", ");
      lines.push(
        "BEGIN:VEVENT",
        `UID:${escapeIcs(ev.event_id)}@themomentumindia.com`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `DTEND;VALUE=DATE:${dtEnd}`,
        `SUMMARY:${escapeIcs(ev.event_name)}`,
        ...(loc ? [`LOCATION:${escapeIcs(loc)}`] : []),
        `DESCRIPTION:${escapeIcs(`${ev.sport} · ${ev.competition_level}`)}`,
        `URL:${SITE_ORIGIN}${eventCanonicalPath(ev)}`,
        "END:VEVENT",
      );
    }
    lines.push("END:VCALENDAR");
    return new Response(lines.join("\r\n") + "\r\n", {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="momentum-india-events.ics"`,
      },
    });
  }

const NEWS_STOPWORDS = new Set([
  "2025", "2026", "2027", "2028", "india", "indian", "championship", "championships",
  "tournament", "tournaments", "national", "nationals", "state", "district", "open",
  "series", "games", "cup", "trophy", "league", "edition", "meet", "inter", "junior",
  "senior", "youth", "mens", "women", "womens", "mixed", "under", "para", "sport", "sports",
]);

function eventRelatedNewsScore(
  article: { title: string; dek?: string | null; sport?: string | null },
  ev: EventRow,
  evTokens: readonly string[],
): { score: number; reason: string } {
  const artSport = String(article.sport ?? "").trim().toLowerCase();
  const evSport = String(ev.sport ?? "").trim().toLowerCase();
  const haystack = `${article.title} ${article.dek ?? ""}`.toLowerCase();
  let score = 0;
  let reason = "";

  if (artSport && evSport && (artSport === evSport || haystack.includes(evSport) || evSport.includes(artSport))) {
    score += 6;
    reason = ev.sport;
  } else if (evSport && haystack.includes(evSport)) {
    score += 5;
    reason = ev.sport;
  }

  // Sport family synonyms (marathon/endurance <-> athletics, aquatics <-> swimming)
  if (
    score === 0 &&
    ((evSport.includes("marathon") && (artSport.includes("athletic") || haystack.includes("marathon") || haystack.includes("athletic"))) ||
      (evSport.includes("athletic") && (haystack.includes("marathon") || haystack.includes("track") || haystack.includes("javelin"))) ||
      (evSport.includes("aquatic") && haystack.includes("swim")) ||
      (evSport.includes("combat") && (haystack.includes("boxing") || haystack.includes("wrestling") || haystack.includes("judo"))))
  ) {
    score += 4;
    reason = ev.sport;
  }

  const city = String(ev.city ?? "").trim().toLowerCase();
  const state = String(ev.state_or_union_territory ?? "").trim().toLowerCase();
  if (city && city.length >= 3 && city !== "multiple" && city !== "tbc" && haystack.includes(city)) {
    score += 5;
    reason = reason || ev.city;
  } else if (state && state.length >= 3 && state !== "multiple" && haystack.includes(state)) {
    score += 3;
    reason = reason || ev.state_or_union_territory;
  }

  let tokenHits = 0;
  for (const tok of evTokens) {
    if (haystack.includes(tok)) {
      score += 3;
      tokenHits += 1;
    }
  }
  if (!reason && tokenHits > 0) reason = "Event coverage";
  return { score, reason };
}

const NOTE_PROFANITY_RE = /\b(fuck|shit|bitch|asshole|bastard|chutiya|madarchod|behenchod|bhosdike|casino|bet365|1xbet|porn|viagra|crypto)\b/i;
const NOTE_LINK_RE = /(https?:\/\/|www\.|\.(?:com|in|org|net|io|ly)\b)/i;

async function ensureEventCommunityTables(db: D1Database) {
  await Promise.allSettled([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS event_hype (
         event_id TEXT NOT NULL,
         visitor_id TEXT NOT NULL,
         choice TEXT NOT NULL CHECK(choice IN ('watching', 'attending', 'tracking')),
         created_at TEXT NOT NULL DEFAULT (datetime('now')),
         PRIMARY KEY (event_id, visitor_id)
       )`,
    ).run(),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS event_hype_checkins (
         event_id TEXT NOT NULL,
         visitor_id TEXT NOT NULL,
         choice TEXT NOT NULL CHECK(choice IN ('watching', 'attending', 'backing', 'tracking')),
         created_at TEXT NOT NULL DEFAULT (datetime('now')),
         PRIMARY KEY (event_id, visitor_id)
       )`,
    ).run(),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS event_outcome_poll_votes (
         event_id TEXT NOT NULL,
         visitor_id TEXT NOT NULL,
         option_idx INTEGER NOT NULL,
         created_at TEXT NOT NULL DEFAULT (datetime('now')),
         PRIMARY KEY (event_id, visitor_id)
       )`,
    ).run(),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS event_hype_notes (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         event_id TEXT NOT NULL,
         visitor_id TEXT NOT NULL,
         author_tag TEXT NOT NULL,
         note TEXT NOT NULL,
         created_at TEXT NOT NULL DEFAULT (datetime('now'))
       )`,
    ).run(),
  ]);
}

async function readEventHypeStats(db: D1Database, eventId: string, visitorId: string | null) {
  await ensureEventCommunityTables(db);

  const [v1Counts, v2Counts, pollCounts, notesRes] = await Promise.all([
    db.prepare("SELECT choice, COUNT(*) AS n FROM event_hype WHERE event_id = ? GROUP BY choice")
      .bind(eventId).all<{ choice: string; n: number }>().catch(() => ({ results: [] })),
    db.prepare("SELECT choice, COUNT(*) AS n FROM event_hype_checkins WHERE event_id = ? GROUP BY choice")
      .bind(eventId).all<{ choice: string; n: number }>().catch(() => ({ results: [] })),
    db.prepare("SELECT option_idx, COUNT(*) AS n FROM event_outcome_poll_votes WHERE event_id = ? GROUP BY option_idx")
      .bind(eventId).all<{ option_idx: number; n: number }>().catch(() => ({ results: [] })),
    db.prepare("SELECT id, author_tag, note, created_at FROM event_hype_notes WHERE event_id = ? ORDER BY id DESC LIMIT 20")
      .bind(eventId).all<{ id: number; author_tag: string; note: string; created_at: string }>().catch(() => ({ results: [] })),
  ]);

  let watching = 0;
  let attending = 0;
  let backing = 0;
  let tracking = 0;
  for (const r of [...(v1Counts.results ?? []), ...(v2Counts.results ?? [])]) {
    if (r.choice === "watching") watching += Number(r.n ?? 0);
    else if (r.choice === "attending") attending += Number(r.n ?? 0);
    else if (r.choice === "backing") backing += Number(r.n ?? 0);
    else if (r.choice === "tracking") tracking += Number(r.n ?? 0);
  }
  const pollVotes: Record<string, number> = { "0": 0, "1": 0, "2": 0 };
  let pollTotal = 0;
  for (const r of pollCounts.results ?? []) {
    const k = String(r.option_idx ?? 0);
    const n = Number(r.n ?? 0);
    pollVotes[k] = (pollVotes[k] ?? 0) + n;
    pollTotal += n;
  }

  let userChoice: string | null = null;
  let userPollOption: number | null = null;
  if (visitorId) {
    const [v2Mine, v1Mine, pollMine] = await Promise.all([
      db.prepare("SELECT choice FROM event_hype_checkins WHERE event_id = ? AND visitor_id = ? LIMIT 1").bind(eventId, visitorId).first<{ choice: string }>().catch(() => null),
      db.prepare("SELECT choice FROM event_hype WHERE event_id = ? AND visitor_id = ? LIMIT 1").bind(eventId, visitorId).first<{ choice: string }>().catch(() => null),
      db.prepare("SELECT option_idx FROM event_outcome_poll_votes WHERE event_id = ? AND visitor_id = ? LIMIT 1").bind(eventId, visitorId).first<{ option_idx: number }>().catch(() => null),
    ]);
    userChoice = v2Mine?.choice ?? v1Mine?.choice ?? null;
    userPollOption = pollMine && typeof pollMine.option_idx === "number" ? pollMine.option_idx : null;
  }
  return {
    event_id: eventId,
    watching,
    attending,
    backing,
    tracking,
    total: watching + attending + backing + tracking,
    user_choice: userChoice,
    poll: {
      votes: pollVotes,
      total: pollTotal,
      user_option: userPollOption,
    },
    notes: (notesRes.results ?? []).map((n) => ({
      id: n.id,
      author_tag: n.author_tag,
      note: n.note,
      created_at: n.created_at,
    })),
  };
}

  // 6. Per-event action suffixes: /api/events/:id/counts, /follow, /going, /news, /hype (MUST precede :id!)
  const suffixMatch = path.match(/^\/api\/events\/([^/]+)\/(counts|follow|going|news|hype)$/);
  if (suffixMatch) {
    const rawId = decodeURIComponent(suffixMatch[1]).trim();
    const action = suffixMatch[2];
    const ev = await resolveEventByIdOrSlug(env.DB, rawId);
    if (!ev) return jsonError("Event not found", 404, { requestedId: rawId });

    if (action === "hype") {
      if (request.method === "GET") {
        const rawVisitor = url.searchParams.get("visitor_id");
        const visitorId = rawVisitor && UUID_RE.test(rawVisitor) ? rawVisitor : null;
        return jsonOk(await readEventHypeStats(env.DB, ev.event_id, visitorId));
      }
      if (request.method === "POST") {
        const body = await readJsonBody<{
          visitor_id?: string;
          action?: string;
          choice?: string;
          option_index?: number;
          author_tag?: string;
          note?: string;
        }>(request);
        const visitorId = typeof body?.visitor_id === "string" ? body.visitor_id.trim() : "";
        if (!UUID_RE.test(visitorId)) {
          return jsonError("visitor_id must be a UUID.", 400);
        }
        await ensureEventCommunityTables(env.DB);
        const subAction = typeof body?.action === "string" ? body.action.trim() : "checkin";

        if (subAction === "poll") {
          const optIdx = Number(body?.option_index);
          if (!Number.isInteger(optIdx) || optIdx < 0 || optIdx > 2) {
            return jsonError("option_index must be 0, 1, or 2.", 400);
          }
          await env.DB
            .prepare(
              `INSERT INTO event_outcome_poll_votes (event_id, visitor_id, option_idx, created_at)
               VALUES (?, ?, ?, datetime('now'))
               ON CONFLICT(event_id, visitor_id) DO UPDATE SET option_idx = excluded.option_idx, created_at = excluded.created_at`,
            )
            .bind(ev.event_id, visitorId, optIdx)
            .run();
          return jsonOk(await readEventHypeStats(env.DB, ev.event_id, visitorId));
        }

        if (subAction === "note") {
          const cleanTag = String(body?.author_tag ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, 40) || "Fan Check-In";
          const cleanNote = String(body?.note ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
          if (cleanNote.length < 4 || cleanNote.length > 160) {
            return jsonError("Fan note must be between 4 and 160 characters.", 400);
          }
          if (NOTE_PROFANITY_RE.test(`${cleanTag} ${cleanNote}`) || NOTE_LINK_RE.test(cleanNote) || /\b\d{8,}\b/.test(cleanNote)) {
            return jsonError("Please keep check-in notes respectful and free of external links or numbers.", 400);
          }
          const mineCount = await env.DB
            .prepare("SELECT COUNT(*) AS n FROM event_hype_notes WHERE event_id = ? AND visitor_id = ?")
            .bind(ev.event_id, visitorId)
            .first<{ n: number }>()
            .catch(() => ({ n: 0 }));
          if (Number(mineCount?.n ?? 0) >= 3) {
            return jsonError("Check-in note limit reached for this event.", 429);
          }
          await env.DB
            .prepare("INSERT INTO event_hype_notes (event_id, visitor_id, author_tag, note, created_at) VALUES (?, ?, ?, ?, datetime('now'))")
            .bind(ev.event_id, visitorId, cleanTag, cleanNote)
            .run();
          return jsonOk(await readEventHypeStats(env.DB, ev.event_id, visitorId));
        }

        const choice = typeof body?.choice === "string" ? body.choice.trim() : "";
        if (!["watching", "attending", "backing", "tracking"].includes(choice)) {
          return jsonError("choice must be watching, attending, backing, or tracking.", 400);
        }
        await Promise.allSettled([
          env.DB.prepare("DELETE FROM event_hype WHERE event_id = ? AND visitor_id = ?").bind(ev.event_id, visitorId).run(),
          env.DB
            .prepare(
              `INSERT INTO event_hype_checkins (event_id, visitor_id, choice, created_at)
               VALUES (?, ?, ?, datetime('now'))
               ON CONFLICT(event_id, visitor_id) DO UPDATE SET choice = excluded.choice, created_at = excluded.created_at`,
            )
            .bind(ev.event_id, visitorId, choice)
            .run(),
        ]);
        return jsonOk(await readEventHypeStats(env.DB, ev.event_id, visitorId));
      }
    }

    if (action === "news" && request.method === "GET") {
      const evTokens = String(ev.event_name ?? "")
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4 && !NEWS_STOPWORDS.has(w))
        .slice(0, 8);

      const stories = await publishedStories(env).catch(() => []);

      const seen = new Set<string>();
      const scored: {
        slug: string;
        title: string;
        dek: string;
        image: string;
        date: string;
        sport: string;
        matchReason: string;
        score: number;
      }[] = [];

      const consider = (item: { slug: string; title: string; dek?: string | null; image?: string | null; sport?: string | null; date: string }) => {
        if (!item.slug || seen.has(item.slug)) return;
        const { score, reason } = eventRelatedNewsScore(item, ev, evTokens);
        if (score <= 0) return;
        seen.add(item.slug);
        const imgRaw = item.image && item.image.startsWith("/img/") && item.image !== "/img/stadium.webp"
          ? item.image
          : sportImage(item.sport || ev.sport);
        scored.push({
          slug: item.slug,
          title: item.title,
          dek: String(item.dek ?? "").slice(0, 200),
          image: imgRaw && imgRaw.startsWith("/img/") ? imgRaw : "/img/crowd.webp",
          date: item.date,
          sport: item.sport || ev.sport,
          matchReason: reason,
          score,
        });
      };

      for (const r of stories.slice(0, 100)) {
        consider({
          slug: r.slug,
          title: r.title,
          dek: r.dek,
          image: r.image,
          sport: r.sport,
          date: String(r.published_at ?? "").slice(0, 10),
        });
      }
      for (const a of ARTICLES) {
        consider({
          slug: a.slug,
          title: a.title,
          dek: a.dek,
          image: articleImage(a),
          sport: (a as any).sport ?? null,
          date: String(a.date ?? "").slice(0, 10),
        });
      }

      scored.sort((a, b) => b.score - a.score || (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
      return new Response(
        JSON.stringify({
          event_id: ev.event_id,
          news: scored.slice(0, 4).map(({ score: _score, ...rest }) => rest),
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=30, s-maxage=120",
          },
        },
      );
    }

    const overrides = await loadRegistrationOverridesMap(env.DB);

    if (action === "counts" && request.method === "GET") {
      const rawVisitor = url.searchParams.get("visitor_id");
      const visitorId = rawVisitor && UUID_RE.test(rawVisitor) ? rawVisitor : null;
      const counts = await getCountsForVisitor(env.DB, ev, visitorId, overrides, today);
      return visitorId ? jsonOk(counts) : publicJson(counts);
    }

    if ((action === "follow" || action === "going") && request.method === "POST") {
      const body = await readJsonBody<{ visitor_id?: string; email?: unknown }>(request);
      const visitorId = typeof body?.visitor_id === "string" ? body.visitor_id.trim() : "";
      if (!UUID_RE.test(visitorId)) {
        return jsonError("visitor_id must be a UUID.", 400);
      }

      if (action === "follow") {
        const hasEmailInput = body?.email !== undefined && String(body.email).trim() !== "";
        const email = hasEmailInput ? normalizeEmail(body.email) : "";
        if (hasEmailInput && !EMAIL_RE.test(email)) {
          return jsonError("Please enter a valid email address.", 400);
        }

        const existing = await env.DB
          .prepare("SELECT 1 FROM event_follows WHERE event_id = ? AND visitor_id = ? LIMIT 1")
          .bind(ev.event_id, visitorId)
          .first();
        if (existing && !email) {
          await env.DB.prepare("DELETE FROM event_follows WHERE event_id = ? AND visitor_id = ?").bind(ev.event_id, visitorId).run();
        } else {
          await env.DB.prepare("INSERT OR IGNORE INTO event_follows (event_id, visitor_id) VALUES (?, ?)").bind(ev.event_id, visitorId).run();
          if (email) {
            await env.DB
              .prepare(
                `INSERT INTO follows (email, kind, key, label, deleted_at)
                 VALUES (?, 'event', ?, ?, NULL)
                 ON CONFLICT(email, kind, key) DO UPDATE SET label = excluded.label, deleted_at = NULL`,
              )
              .bind(email, ev.event_id, ev.event_name)
              .run();
            const confirmTask = sendEventFollowConfirmationEmail(env, email, ev as any).catch((err) => {
              console.error("Follow confirmation email error", err);
            });
            if (ctx?.waitUntil) {
              ctx.waitUntil(confirmTask);
            }
          }
        }
        return jsonOk(await getCountsForVisitor(env.DB, ev, visitorId, overrides, today));
      }

      // action === "going"
      const elig = isGoingAllowedForEvent(ev, overrides.get(ev.event_id) ?? null, today);
      if (!elig.allowed) {
        const payload = await getCountsForVisitor(env.DB, ev, visitorId, overrides, today);
        return jsonOk(
          {
            ...payload,
            error: "Entries for this event are not open.",
            going_allowed: false,
            reason: elig.reason,
          },
          403,
        );
      }
      const existing = await env.DB
        .prepare("SELECT 1 FROM event_going WHERE event_id = ? AND visitor_id = ? LIMIT 1")
        .bind(ev.event_id, visitorId)
        .first();
      if (existing) {
        await env.DB.prepare("DELETE FROM event_going WHERE event_id = ? AND visitor_id = ?").bind(ev.event_id, visitorId).run();
      } else {
        await env.DB.prepare("INSERT OR IGNORE INTO event_going (event_id, visitor_id) VALUES (?, ?)").bind(ev.event_id, visitorId).run();
      }
      return jsonOk(await getCountsForVisitor(env.DB, ev, visitorId, overrides, today));
    }
  }

  // 7. POST /api/events/submit (public tournament submission -> pending queue)
  if (path === "/api/events/submit" && request.method === "POST") {
    const body = await readJsonBody<Record<string, unknown>>(request);
    if (!body) return jsonError("JSON body required.", 400);
    if (cleanText(body.website, 120)) {
      return jsonError("Submission rejected.", 400);
    }

    const errors: Array<{ field: string; message: string }> = [];
    const addErr = (field: string, message: string) => errors.push({ field, message });

    const event_name = cleanText(body.event_name, 180);
    const sport = cleanText(body.sport, 80);
    const stateRaw = cleanText(body.state_or_union_territory, 100);
    const state_or_union_territory = normalizeIndianState(stateRaw) ?? stateRaw;
    const cityVal = cleanText(body.city, 80);
    const organizer = cleanText(body.organizer, 140);

    if (!event_name || event_name.length < 3) addErr("event_name", "Enter the tournament or event name (3+ chars).");
    if (!sport || sport.length < 2) addErr("sport", "Enter the primary sport.");
    if (!state_or_union_territory) addErr("state_or_union_territory", "Select the state or Union Territory.");
    if (!cityVal || cityVal.length < 2) addErr("city", "Enter the host city or town.");
    if (!organizer || organizer.length < 2) addErr("organizer", "Enter the organising club, federation, or body.");

    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    const start_date = cleanText(body.start_date, 16) || null;
    const end_date = cleanText(body.end_date, 16) || null;
    const registration_deadline = cleanText(body.registration_deadline, 16) || null;
    if (start_date && !dateRe.test(start_date)) addErr("start_date", "Start date must be YYYY-MM-DD.");
    if (end_date && !dateRe.test(end_date)) addErr("end_date", "End date must be YYYY-MM-DD.");
    if (start_date && end_date && end_date < start_date) addErr("end_date", "End date cannot be earlier than start date.");
    if (registration_deadline && !dateRe.test(registration_deadline)) {
      addErr("registration_deadline", "Registration deadline must be YYYY-MM-DD.");
    }

    const urlRe = /^https?:\/\/[^\s]+$/i;
    const watch_url = cleanText(body.watch_url, 400) || null;
    const registration_url = cleanText(body.registration_url, 400) || null;
    const official_event_url = cleanText(body.official_event_url, 400) || null;
    if (watch_url && !urlRe.test(watch_url)) addErr("watch_url", "Watch / stream URL must start with http:// or https://.");
    if (registration_url && !urlRe.test(registration_url)) addErr("registration_url", "Registration URL must start with http:// or https://.");
    if (official_event_url && !urlRe.test(official_event_url)) addErr("official_event_url", "Official link must start with http:// or https://.");

    if (errors.length > 0) {
      return jsonError("Please check the highlighted fields.", 400, { errors });
    }

    const district = cleanText(body.district, 100) || inferDistrict(cityVal, state_or_union_territory);
    const city_tier =
      normalizeCityTier(cleanText(body.city_tier, 20)) ??
      inferCityTier(cityVal, state_or_union_territory, "India") ??
      "tier_3";
    const sport_category = cleanText(body.sport_category, 80) || "Regional & Local Sports";
    const competition_level = cleanText(body.competition_level, 40) || "District";
    const nowIso = new Date().toISOString();

    const res = await env.DB
      .prepare(
        `INSERT INTO event_submissions (
           event_name, sport, discipline, sport_category, competition_level,
           gender_category, age_category, start_date, end_date, country,
           state_or_union_territory, city, district, city_tier, venue, venue_address,
           organizer, organizer_contact, watch_url, registration_url, official_event_url,
           prize_pool, price_or_registration_fee, registration_deadline, eligibility,
           event_description, status, submitted_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'India', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      )
      .bind(
        event_name,
        sport,
        cleanText(body.discipline, 100) || null,
        sport_category,
        competition_level,
        cleanText(body.gender_category, 60) || null,
        cleanText(body.age_category, 60) || null,
        start_date,
        end_date ?? start_date,
        state_or_union_territory,
        cityVal,
        district,
        city_tier,
        cleanText(body.venue, 160) || null,
        cleanText(body.venue_address, 260) || null,
        organizer,
        cleanText(body.organizer_contact, 160) || null,
        watch_url,
        registration_url,
        official_event_url,
        cleanText(body.prize_pool, 100) || null,
        cleanText(body.price_or_registration_fee, 120) || null,
        registration_deadline,
        cleanText(body.eligibility, 220) || null,
        cleanText(body.event_description, 1200) || null,
        nowIso,
      )
      .run();

    const id = Number(res.meta?.last_row_id ?? 0);
    await recordAuditLog(env.DB, {
      actor: "community",
      action: "event_submission_create",
      target_table: "event_submissions",
      target_id: id,
      details: JSON.stringify({ event_name, sport, city: cityVal, state_or_union_territory }),
    });

    return jsonOk(
      {
        ok: true,
        id,
        status: "pending",
        message: "Thanks! Your event is in the moderation queue for verification and will go live once approved.",
      },
      201,
    );
  }

  // 8. GET /api/events (list summary if queried directly)
  if (path === "/api/events" && request.method === "GET") {
    const events = await listVerifiedEvents(env.DB, city);
    return publicJson({ events, total: events.length, today });
  }

  // 8. GET /api/events/:id (slug resolver with O(1) 5-min index cache)
  if (path.startsWith("/api/events/") && request.method === "GET") {
    const rawId = decodeURIComponent(path.slice("/api/events/".length)).replace(/\/+$/, "").trim();
    if (rawId.includes("/")) return jsonError("Event not found", 404, { requestedId: rawId });
    if (!rawId) {
      return jsonError("Missing event id", 400);
    }
    try {
      const ev = await resolveEventByIdOrSlug(env.DB, rawId);
      if (!ev) {
        return jsonError("Event not found", 404, { requestedId: rawId });
      }
      await enrich(env,[ev],todayIst());
      const provenance = eventProvenance(ev as any);
      return new Response(JSON.stringify(provenance ? { ...ev, provenance } : ev), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=10, s-maxage=60",
        },
      });
    } catch (err) {
      return jsonError("Database query failed", 500, { detail: String(err) });
    }
  }

  return null;
}
