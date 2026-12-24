import {venueKey,type Event} from "./pollers/registry";
import { sharedRows } from "./snapshots";
import type { D1Database, Env, WorkerExecutionContext } from "./types";

export const EVENTS_CACHE_TTL_MS = 5 * 60 * 1000;
export const RESULTS_CACHE_TTL_MS = 3 * 60 * 1000;
export const OVERRIDES_CACHE_TTL_MS = 5 * 60 * 1000;

export interface RawEventRecord {
  event_id: string;
  event_name: string;
  official_event_name?: string | null;
  sport?: string | null;
  discipline?: string | null;
  sport_category?: string | null;
  competition_level?: string | null;
  event_type?: string | null;
  para_sport?: number | null;
  gender_category?: string | null;
  age_category?: string | null;
  international_or_domestic?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  date_precision?: string | null;
  date_status?: string | null;
  country?: string | null;
  state_or_union_territory?: string | null;
  city?: string | null;
  district?: string | null;
  city_tier?: string | null;
  venue?: string | null;
  venue_address?: string | null;
  organizer?: string | null;
  official_event_url?: string | null;
  registration_url?: string | null;
  watch_url?: string | null;
  price_or_registration_fee?: string | null;
  prize_pool?: string | null;
  registration_deadline?: string | null;
  eligibility?: string | null;
  entry_mode?: string | null;
  schedule_summary?: string | null;
  source_urls?: string | null;
  verification_status?: string | null;
  last_verified_at?: string | null;
  verified_by?: string | null;
  event_description?: string | null;
  event_status?: string | null;
  follow_or_participate?: string | null;
  qualifying_pathway?: string | null;
  recurring_event?: number | null;
  data_completeness?: number | null;
  last_updated_at?: string | null;
  coverage_json?: string | null;
  [key: string]: unknown;
}

export interface EventsSnapshot {
  allRows: RawEventRecord[];
  verifiedRows: RawEventRecord[];
  byId: Map<string, RawEventRecord>;
  fetchedAt: number;
  derived: Map<string, unknown>;
}

export interface RawResultRecord {
  id: number;
  sport: string;
  date_ist: string;
  headline: string;
  score_text: string | null;
  source: string;
  url: string;
  published_at: string | null;
  normalized_headline?: string | null;
  source_url?: string | null;
  fetched_at?: string | null;
  ingested_at?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

export interface ResultsSnapshot {
  rows: RawResultRecord[];
  isComplete: boolean;
  dateCounts: Array<{ date: string; count: number }>;
  lastCronIngestedAt: string | null;
  fetchedAt: number;
}

export type RegistrationOverrideEntry = {
  event_id: string;
  status?: string | null;
  reason?: string | null;
  source?: string | null;
  deadline?: string | null;
  verified_at?: string | null;
};

interface CacheSlot<T> {
  value: T | null;
  expiresAt: number;
  inFlight: Promise<T> | null;
  generation: number;
}

const RESULTS_SNAPSHOT_LIMIT = 1000;

const eventsSlot: CacheSlot<EventsSnapshot> = {
  value: null,
  expiresAt: 0,
  inFlight: null,
  generation: 0,
};

const resultsSlot: CacheSlot<ResultsSnapshot> = {
  value: null,
  expiresAt: 0,
  inFlight: null,
  generation: 0,
};

const overridesSlot: CacheSlot<RegistrationOverrideEntry[]> = {
  value: null,
  expiresAt: 0,
  inFlight: null,
  generation: 0,
};

export function isVerifiedEventRow(row: Record<string, unknown>): boolean {
  const id = String(row.event_id ?? "");
  if (!id.startsWith("v-")) return false;
  if (!("verification_status" in row)) return true;
  const status = String(row.verification_status ?? "");
  return status === "CROSS-VERIFIED" || status === "CONFIRMED";
}

function buildEventsSnapshot(rows: RawEventRecord[], fetchedAt: number): EventsSnapshot {
  const verifiedRows: RawEventRecord[] = [];
  const byId = new Map<string, RawEventRecord>();
  for (const row of rows) {
    if (row.event_id) byId.set(row.event_id, row);
    if (isVerifiedEventRow(row)) verifiedRows.push(row);
  }
  return {
    allRows: rows,
    verifiedRows,
    byId,
    fetchedAt,
    derived: new Map<string, unknown>(),
  };
}

function buildResultsSnapshot(rows: RawResultRecord[], lastCronIngestedAt: string | null): ResultsSnapshot {
  const dateMap = new Map<string, number>();
  for (const r of rows) {
    const d = String(r.date_ist ?? "").trim();
    if (!d) continue;
    dateMap.set(d, (dateMap.get(d) ?? 0) + 1);
  }
  const dateCounts = Array.from(dateMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 90)
    .map(([date, count]) => ({ date, count }));
  return {
    rows,
    isComplete: rows.length < RESULTS_SNAPSHOT_LIMIT,
    dateCounts,
    lastCronIngestedAt,
    fetchedAt: Date.now(),
  };
}

async function loadCached<T>(
  slot: CacheSlot<T>,
  ttlMs: number,
  loader: () => Promise<T>,
  loadedAt: (value: T) => number = Date.now,
): Promise<T> {
  const now = Date.now();
  if (slot.value !== null && now < slot.expiresAt) {
    return slot.value;
  }
  if (slot.inFlight) {
    return slot.inFlight;
  }
  const startGen = slot.generation;
  let promise!: Promise<T>;
  promise = (async () => {
    try {
      const fresh = await loader();
      if (slot.generation === startGen) {
        slot.value = fresh;
        slot.expiresAt = loadedAt(fresh) + ttlMs;
      }
      return fresh;
    } catch (err) {
      if (slot.generation === startGen && slot.value !== null) {
        // Brief backoff on stale fallback so transient D1 blips do not hammer D1 every ms.
        slot.expiresAt = Date.now() + 15_000;
        return slot.value;
      }
      throw err;
    } finally {
      if (slot.inFlight === promise) {
        slot.inFlight = null;
      }
    }
  })();
  slot.inFlight = promise;
  return promise;
}

const EVENTS_EDGE_TTL = 600;
const EVENTS_KEY = "https://cache.themomentumindia.internal/events-2026-v1";
const ROUTES_KEY = "https://cache.themomentumindia.internal/event-routes-v1";
const PURGE_KEY = "https://cache.themomentumindia.internal/last-change";
const requestStarted = new WeakMap<Request, number>();
const routesSlot: CacheSlot<EventsSnapshot> = { value: null, expiresAt: 0, inFlight: null, generation: 0 };

function compareEventIds(a: RawEventRecord, b: RawEventRecord): number {
  // SQLite LIKE ignores ASCII case, then the original query used binary ID order.
  return Number(/^v-/i.test(b.event_id)) - Number(/^v-/i.test(a.event_id)) ||
    (a.event_id < b.event_id ? -1 : a.event_id > b.event_id ? 1 : 0);
}

type EventPayload = { rows: RawEventRecord[]; revision?: number; fetchedAt: number };

async function readEventEdge(db: D1Database, key: string): Promise<EventPayload | null> {
  try {
    const hit = await getDefaultEdgeCache()?.match(new Request(key));
    if (!hit?.ok) return null;
    const data = await hit.json() as EventPayload;
    const age = Date.now() - data.fetchedAt;
    if (!Array.isArray(data.rows) || !Number.isFinite(age) || age < 0 || age >= EVENTS_EDGE_TTL * 1000 ||
        data.fetchedAt < lastEventChange || !data.rows.every(row => typeof row?.event_id === "string")) return null;
    // A different colo may have committed a write. Keep the old five-minute
    // freshness bound even though the raw payload lives at the edge for ten.
    if (age >= EVENTS_CACHE_TTL_MS) {
      if (data.revision === undefined) return null;
      const current = await db.prepare("SELECT revision FROM worker_revisions WHERE dataset = 'events'")
        .first<{ revision: number }>();
      if (current?.revision !== data.revision) return null;
      data.fetchedAt = Date.now();
    }
    return data;
  } catch {
    return null;
  }
}

async function loadEventData(
  db: D1Database, slot: CacheSlot<EventsSnapshot>, key: string,
  load: () => Promise<{ rows: RawEventRecord[]; revision?: number }>,
): Promise<EventsSnapshot> {
  return loadCached(slot, EVENTS_CACHE_TTL_MS, async () => {
    const generation = slot.generation;
    const hit = await readEventEdge(db, key) ?? (key === ROUTES_KEY ? await readEventEdge(db, EVENTS_KEY) : null);
    if (hit) return buildEventsSnapshot(hit.rows, hit.fetchedAt);
    const fetchedAt = Date.now();
    const { rows, revision } = await load();
    if(key===EVENTS_KEY && revision!==undefined){
      const geo=await db.prepare("SELECT entries FROM worker_geos WHERE id=1").first<{entries:string}>().catch(()=>null);
      if(geo?.entries){
        const points=JSON.parse(geo.entries);
        for(const row of rows){
          if(row.latitude!=null&&row.longitude!=null&&(row.latitude||row.longitude))continue;
          const point=points[venueKey(row as unknown as Event)];
          if(point)[row.latitude,row.longitude,row.coordinate_source]=point;
        }
      }
    }
    const snapshot = buildEventsSnapshot([...rows].sort(compareEventIds), fetchedAt);
    const cache = getDefaultEdgeCache();
    if (cache && generation === slot.generation) {
      try {
        await cache.put(new Request(key), Response.json({ rows: snapshot.allRows, fetchedAt, revision }, {
          headers: { "Cache-Tag":"events-dir", "Cache-Control": `public, max-age=${EVENTS_EDGE_TTL}` },
        }));
        if (generation !== slot.generation) await cache.delete(new Request(key));
      } catch { /* Cache failures must never mask a successful database read. */ }
    }
    return snapshot;
  }, snapshot => snapshot.fetchedAt);
}

// Admin reads go directly to the revision-checked D1 data so other colos'
// writes are visible immediately. Only public reads use the TTL layers.
export function currentEventRows(db: D1Database) {
  return sharedRows(db, "events", async () =>
    (await db.prepare("SELECT * FROM events_2026").all<RawEventRecord>()).results ?? [],
  );
}

export function getEventsSnapshot(db: D1Database): Promise<EventsSnapshot> {
  return loadEventData(db, eventsSlot, EVENTS_KEY, () => currentEventRows(db));
}

// A compact projection for routing and admin lists, never event detail data.
export async function currentRouteRows(db: D1Database) {
  const { results } = await db.prepare(`
    SELECT r.revision, b.entries FROM worker_revisions r
    LEFT JOIN worker_event_routes b ON true WHERE r.dataset = 'events'
  `).all<{ revision: number; entries: string | null }>().catch(() => ({ results: [] }));
  if (!results?.length) return currentEventRows(db);
  const rows = results.flatMap(b => b.entries ? Object.values<RawEventRecord>(JSON.parse(b.entries)) : []);
  return { rows, revision: results[0].revision };
}

export async function getEventRouteIndex(db: D1Database): Promise<EventsSnapshot> {
  if (eventsSlot.inFlight || (eventsSlot.value && Date.now() < eventsSlot.expiresAt)) return getEventsSnapshot(db);
  return loadEventData(db, routesSlot, ROUTES_KEY, () => currentRouteRows(db));
}

export async function getResultsSnapshot(db: D1Database): Promise<ResultsSnapshot> {
  return loadCached(resultsSlot, RESULTS_CACHE_TTL_MS, async () => {
    const [resRows, logRow] = await Promise.all([
      sharedRows(db, "results", async () => (await db
        .prepare("SELECT * FROM results ORDER BY date_ist DESC, published_at DESC, id DESC LIMIT ?")
        .bind(RESULTS_SNAPSHOT_LIMIT)
        .all<RawResultRecord>()).results ?? []),
      db
        .prepare("SELECT ingested_at FROM agent_logs WHERE event = 'cron_results_fetch' ORDER BY id DESC LIMIT 1")
        .first<{ ingested_at?: string | null }>()
        .catch(() => null),
    ]);
    return buildResultsSnapshot(resRows.rows, logRow?.ingested_at ?? null);
  });
}

export async function getRegistrationOverridesCached(
  db: D1Database,
): Promise<RegistrationOverrideEntry[]> {
  return loadCached(overridesSlot, OVERRIDES_CACHE_TTL_MS, async () => {
    try {
      const res = await db
        .prepare("SELECT event_id, status, reason, source, deadline, verified_at FROM event_registration_overrides")
        .all<RegistrationOverrideEntry>();
      return res.results ?? [];
    } catch {
      // event_registration_overrides may not exist in older schemas or test mocks
      return [];
    }
  });
}

let lastEventChange = 0;

function clearEventMemory() {
  for (const slot of [eventsSlot, routesSlot]) {
    slot.generation++;
    slot.value = null;
    slot.expiresAt = 0;
    slot.inFlight = null;
  }
}

export async function invalidateEventsSnapshotCache(): Promise<void> {
  clearEventMemory();
  const cache = getDefaultEdgeCache();
  if (cache) {
    await Promise.allSettled([EVENTS_KEY, ROUTES_KEY].map(async key => cache.delete(new Request(key))));
  }
}

// Invalidate all local public response variants, including filtered directories
// and aliases. Other colos retain their bounded TTLs.
export async function purgeAfterMutation(): Promise<void> {
  lastEventChange = Date.now();
  const cache = getDefaultEdgeCache();
  await Promise.all([
    invalidateAllWorkerCaches(),
    cache?.put(new Request(PURGE_KEY), new Response(String(lastEventChange), {
      headers: { "Cache-Control": "public, max-age=600" },
    })).catch(() => {}),
  ]);
}

export function invalidateResultsSnapshotCache(): void {
  resultsSlot.generation += 1;
  resultsSlot.value = null;
  resultsSlot.expiresAt = 0;
  resultsSlot.inFlight = null;
}

export function invalidateOverridesCache(): void {
  overridesSlot.generation += 1;
  overridesSlot.value = null;
  overridesSlot.expiresAt = 0;
  overridesSlot.inFlight = null;
}

export function invalidateAllWorkerCaches(): Promise<void> {
  const purge = invalidateEventsSnapshotCache();
  invalidateResultsSnapshotCache();
  invalidateOverridesCache();
  invalidateBuildAssetVersionCache();
  return purge;
}

// ---------------------------------------------------------------------------
// Cloudflare Edge Caching (caches.default) for public non-personalized GETs
// ---------------------------------------------------------------------------

export type EdgeCacheState = "HIT" | "MISS" | "BYPASS";

const STRIP_QUERY_PARAMS = new Set([
  "__mi_v",
  "fbclid",
  "gclid",
  "gbraid",
  "wbraid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "yclid",
  "ttclid",
  "twclid",
  "ref",
  "ref_src",
  "_hsenc",
  "_hsmi",
  "mkt_tok",
  "srsltid",
]);

const AUTH_COOKIE_RE = /(?:^|;\s*)(?:mi_admin_session|mi_admin_token|admin_token|session|auth|token|cf_authorization)=/i;

const STATIC_ASSET_EXT_RE = /\.(?:js|css|svg|png|jpg|jpeg|webp|ico|woff2?|ttf|eot|map|json|txt)$/i;

const PUBLIC_APIS = new Set([
  "/api/events", "/api/events/directory", "/api/events/meta", "/api/events/sync/status",
  "/api/events/export/manifest", "/api/events/export/csv", "/api/events/export/ics",
  "/api/agent/results", "/api/agent/results/dates", "/api/agent/news", "/api/desk-wire",
  "/api/schedule", "/api/schedule/countdowns", "/api/fixtures", "/api/leagues",
  "/api/calendar/coming-up", "/api/standings/football", "/api/qa-weekly",
  "/api/providers/status", "/api/search", "/api/data-quality", "/api/paralympics",
  "/api/community", "/api/athletes", "/api/live", "/api/home-calendar", "/api/watch/schedule", "/api/events/counts",
]);

const buildVersionSlot: {
  value: string | null;
  inFlight: Promise<string> | null;
} = {
  value: null,
  inFlight: null,
};

export function invalidateBuildAssetVersionCache(): void {
  buildVersionSlot.value = null;
  buildVersionSlot.inFlight = null;
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function extractBuildAssetVersion(html: string, cfVersionId?: string | null): string {
  const refs: string[] = [];
  const tagRe = /(?:src|href)=["']([^"']*\/assets\/[^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html)) !== null) {
    refs.push(m[1]);
  }
  if (refs.length === 0) {
    const anyScript = html.match(/<script[^>]+src=["']([^"']+)["']/i)?.[1];
    if (anyScript) refs.push(anyScript);
  }
  const unique = Array.from(new Set(refs)).sort();
  const mainMatch = unique.find((u) => /\/assets\/index-([A-Za-z0-9_-]+)\.js/i.test(u));
  const mainHash = mainMatch?.match(/\/assets\/index-([A-Za-z0-9_-]+)\.js/i)?.[1] ?? "";
  const tplHash = unique.length > 0 ? fnv1aHex(unique.join("|")) : "";
  const cfPart = cfVersionId ? String(cfVersionId).trim().slice(0, 8) : "";
  const combined = [cfPart, mainHash, tplHash].filter(Boolean).join("-");
  return combined || "v1";
}

export async function resolveBuildAssetVersion(
  env?: Pick<Env, "ASSETS" | "CF_VERSION_METADATA">,
  origin = "https://themomentumindia.com",
): Promise<string> {
  if (buildVersionSlot.value !== null) {
    return buildVersionSlot.value;
  }
  if (!env?.ASSETS?.fetch) {
    const cfId = env?.CF_VERSION_METADATA?.id;
    return cfId ? String(cfId).trim().slice(0, 8) : "v1";
  }
  if (buildVersionSlot.inFlight) {
    return buildVersionSlot.inFlight;
  }
  let p!: Promise<string>;
  p = (async () => {
    try {
      const res = await env.ASSETS.fetch(new URL("/", origin));
      const html = res.ok ? await res.text() : "";
      const ver = extractBuildAssetVersion(html, env.CF_VERSION_METADATA?.id);
      buildVersionSlot.value = ver;
      return ver;
    } catch {
      const cfId = env.CF_VERSION_METADATA?.id;
      return cfId ? String(cfId).trim().slice(0, 8) : "v1";
    } finally {
      if (buildVersionSlot.inFlight === p) {
        buildVersionSlot.inFlight = null;
      }
    }
  })();
  buildVersionSlot.inFlight = p;
  return p;
}

export function stripTrackingParams(rawUrl: string | URL): URL {
  const clean = new URL(typeof rawUrl === "string" ? rawUrl : rawUrl.toString());
  clean.hash = "";
  for (const key of Array.from(clean.searchParams.keys())) {
    const low = key.toLowerCase();
    if (low.startsWith("utm_") || STRIP_QUERY_PARAMS.has(low)) {
      clean.searchParams.delete(key);
    }
  }
  clean.searchParams.sort();
  return clean;
}

export function buildEdgeCacheKey(request: Request, buildVersion?: string): Request {
  const cleanUrl = stripTrackingParams(request.url);
  if (buildVersion) {
    cleanUrl.searchParams.set("__mi_v", buildVersion);
    cleanUrl.searchParams.sort();
  }
  return new Request(cleanUrl.toString(), { method: "GET" });
}

export function shouldBypassEdgeCache(request: Request, path: string): boolean {
  if (request.method !== "GET") return true;
  if (/^\/(admin|internal)(\/|$)/.test(path)) return true;
  if (
    path.startsWith("/api/admin/") ||
    path === "/api/admin" ||
    path.startsWith("/api/fan/") ||
    path === "/api/fan-vote" ||
    path.startsWith("/api/fan-vote/") ||
    path.startsWith("/api/internal/") ||
    path === "/health" ||
    path === "/api/health"
  ) {
    return true;
  }
  if (/^\/api\/events\/[^/]+\/(?:follow|going|hype)$/.test(path)) return true;
  if (request.headers.has("authorization") && request.headers.get("authorization")?.trim()) return true;
  if (request.headers.has("x-admin-token") || request.headers.has("x-manage-secret")) return true;
  const cookie = request.headers.get("cookie") ?? "";
  if (cookie && AUTH_COOKIE_RE.test(cookie)) return true;

  if (path.startsWith("/api/")) {
    const url = new URL(request.url);
    if (url.searchParams.has("visitor_id")) return true;
  }
  return false;
}

export function edgeCachePolicyForPath(path: string) {
  if (path.startsWith("/api/")) {
    if (!PUBLIC_APIS.has(path) &&
        !/^\/api\/(?:medals|khelo-india|articles|athletes|leagues|live)\//.test(path) &&
        !/^\/api\/events\/[^/]+(?:\/(?:news|counts))?$/.test(path)) return null;
    // Preserve the shorter live scoreboard and visitor count refresh windows.
    if (/^\/api\/(?:live(?:\/.*)?|home-calendar|watch\/schedule|events\/(?:[^/]+\/)?counts)$/.test(path)) {
      return { sMaxAge: 120, isHtml: false };
    }
    return { sMaxAge: 300, isHtml: false };
  }
  if (path.startsWith("/assets/") || STATIC_ASSET_EXT_RE.test(path)) return null;
  return { sMaxAge: 300, isHtml: !path.endsWith(".xml") };
}

function getDefaultEdgeCache(): Cache | null {
  try {
    const cs = (globalThis as { caches?: { default?: Cache } }).caches;
    return cs?.default ?? null;
  } catch {
    return null;
  }
}

function applyOutboundCacheHeaders(headers: Headers, policy: { sMaxAge: number; isHtml: boolean }): void {
  headers.set("Cache-Control", `public, s-maxage=${policy.sMaxAge}, stale-while-revalidate=3600`);
  if (policy.isHtml) {
    // Keep unversioned HTML out of the outer CDN. Cache API uses the build key.
    headers.set("CDN-Cache-Control", "no-store");
    headers.set("Cloudflare-CDN-Cache-Control", "no-store");
  }
}

export function withEdgeCacheHeader(
  response: Response,
  state: EdgeCacheState,
  cacheControl?: string,
): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Edge-Cache", state);
  if (cacheControl) headers.set("Cache-Control", cacheControl);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function matchEdgeCache(
  request: Request,
  path: string,
  env?: Pick<Env, "ASSETS" | "CF_VERSION_METADATA">,
): Promise<Response | null> {
  if (shouldBypassEdgeCache(request, path)) return null;
  const policy = edgeCachePolicyForPath(path);
  if (!policy) return null;
  const cache = getDefaultEdgeCache();
  if (!cache) return null;
  try {
    requestStarted.set(request, Date.now());
    const origin = new URL(request.url).origin;
    const version = await resolveBuildAssetVersion(env, origin);
    const [hit, marker] = await Promise.all([
      cache.match(buildEdgeCacheKey(request, version)), cache.match(new Request(PURGE_KEY)),
    ]);
    if (marker) {
      const changed = Number(await marker.text());
      if (changed > lastEventChange) {
        lastEventChange = changed;
        clearEventMemory();
        invalidateOverridesCache();
        invalidateResultsSnapshotCache();
      }
    }
    if (!hit || hit.status !== 200 || hit.headers.has("set-cookie")) return null;
    const cachedAt = Number(hit.headers.get("x-mi-cached-at") ?? "");
    if (!Number.isFinite(cachedAt) || cachedAt < lastEventChange || Date.now() - cachedAt >= policy.sMaxAge * 1000) {
      return null;
    }
    const headers = new Headers(hit.headers);
    headers.delete("x-mi-cached-at");
    headers.set("X-Edge-Cache", "HIT");
    headers.set("X-Build-Version", version);
    applyOutboundCacheHeaders(headers, policy);
    return new Response(hit.body, {
      status: hit.status,
      statusText: hit.statusText,
      headers,
    });
  } catch {
    return null;
  }
}

export async function storeEdgeCacheAndTag(
  request: Request,
  path: string,
  response: Response,
  ctx?: WorkerExecutionContext,
  env?: Pick<Env, "ASSETS" | "CF_VERSION_METADATA">,
): Promise<Response> {
  if (shouldBypassEdgeCache(request, path)) {
    return withEdgeCacheHeader(response, "BYPASS", request.method === "GET" ? "no-store" : undefined);
  }
  const policy = edgeCachePolicyForPath(path);
  if (!policy || response.status !== 200) {
    return withEdgeCacheHeader(response, "BYPASS");
  }
  if (response.headers.has("set-cookie")) {
    return withEdgeCacheHeader(response, "BYPASS");
  }
  const existingCc = (response.headers.get("cache-control") ?? "").toLowerCase();
  if (existingCc.includes("no-store") || existingCc.includes("private")) {
    return withEdgeCacheHeader(response, "BYPASS");
  }

  const origin = new URL(request.url).origin;
  const version = await resolveBuildAssetVersion(env, origin);

  const outHeaders = new Headers(response.headers);
  outHeaders.set("X-Edge-Cache", "MISS");
  outHeaders.set("X-Build-Version", version);
  applyOutboundCacheHeaders(outHeaders, policy);
  const out = new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: outHeaders,
  });

  const cache = getDefaultEdgeCache();
  if (cache) {
    const toStoreHeaders = new Headers(outHeaders);
    const tags=["events-dir"];
    if(["/","/live","/api/live","/match-centre","/api/home-calendar"].includes(path))tags.push("events-live","events-map");
    if(path.endsWith(".xml"))tags.push("sitemaps");
    const slug=path.match(/^\/(?:api\/)?events\/([a-z0-9-]+)$/)?.[1];
    if(slug)tags.push("event:"+slug);
    toStoreHeaders.set("Cache-Tag",tags.join(","));
    toStoreHeaders.delete("X-Edge-Cache");
    toStoreHeaders.delete("CDN-Cache-Control");
    toStoreHeaders.delete("Cloudflare-CDN-Cache-Control");
    toStoreHeaders.set("Cache-Control", `public, max-age=${policy.sMaxAge}, s-maxage=${policy.sMaxAge}`);
    toStoreHeaders.set("X-MI-Cached-At", String(requestStarted.get(request) ?? Date.now()));
    const cloned = out.clone();
    const toStore = new Response(cloned.body, {
      status: 200,
      statusText: "OK",
      headers: toStoreHeaders,
    });
    const putPromise = cache.put(buildEdgeCacheKey(request, version), toStore).catch(() => {});
    if (ctx?.waitUntil) {
      ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }
  return out;
}
