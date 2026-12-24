import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { ARTICLE_DEDUPE_SQL, runAutomatedEventsSync } from "../../worker/crons";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../../worker/index";
import {
  buildEdgeCacheKey,
  EVENTS_CACHE_TTL_MS,
  extractBuildAssetVersion,
  getEventsSnapshot,
  getResultsSnapshot,
  invalidateAllWorkerCaches,
  RESULTS_CACHE_TTL_MS,
  shouldBypassEdgeCache,
  stripTrackingParams,
} from "../../worker/cache";
import { getEventSlugIndex, listVerifiedEvents } from "../../worker/events";
import { liveCalendar } from "../../worker/live";
import { publishedStories, searchEvents } from "../../worker/discovery";
import type { Env, WorkerExecutionContext } from "../../worker/types";

const SAMPLE_EVENTS = [
  {
    event_id: "v-001",
    event_name: "Khelo India Youth Games 2026",
    sport: "Multi-sport",
    sport_category: "multi-sport",
    competition_level: "National",
    country: "India",
    state_or_union_territory: "Telangana",
    city: "Hyderabad",
    start_date: "2026-12-11",
    end_date: "2026-12-22",
    date_status: "CONFIRMED",
    date_precision: "EXACT",
    event_status: "ONGOING",
    verification_status: "CROSS-VERIFIED",
    last_updated_at: "2026-12-19T10:00:00Z",
    coverage_json: null,
  },
  {
    event_id: "v-002",
    event_name: "National Athletics Open 2026",
    sport: "Athletics",
    sport_category: "individual",
    competition_level: "National",
    country: "India",
    state_or_union_territory: "Karnataka",
    city: "Bengaluru",
    start_date: "2026-12-25",
    end_date: "2026-12-28",
    date_status: "CONFIRMED",
    date_precision: "EXACT",
    event_status: "UPCOMING",
    verification_status: "CONFIRMED",
    last_updated_at: "2026-12-19T10:00:00Z",
    coverage_json: null,
  },
];

const SAMPLE_RESULTS = [
  {
    id: 101,
    sport: "Athletics",
    date_ist: "2026-12-19",
    headline: "Karnataka wins 4x400m relay gold",
    score_text: "3:04.22",
    source: "Athletics Federation of India",
    url: "https://example.com/result-101",
    published_at: "2026-12-19T12:00:00Z",
    created_at: "2026-12-19T12:05:00Z",
  },
];

function createCountingEnv(options?: { failEventsAfterFirst?: boolean; failResultsAfterFirst?: boolean }) {
  const counts = {
    eventsScan: 0,
    eventPkReads: 0,
    resultsScan: 0,
    overridesScan: 0,
    otherQueries: 0,
  };

  const makeStmt = (sql: string, bound: unknown[] = []) => ({
    bind: (...args: unknown[]) => makeStmt(sql, args),
    first: async () => {
      if (sql.includes("agent_logs")) return { ingested_at: "2026-12-19T12:10:00Z" };
      if (sql.includes("COUNT(*) AS n FROM events_2026")) return { n: SAMPLE_EVENTS.length };
      if (sql.includes("FROM events_2026") && sql.includes("event_id")) {
        counts.eventPkReads += 1;
        const target = String(bound[0] ?? "").toLowerCase();
        return SAMPLE_EVENTS.find((e) => e.event_id.toLowerCase() === target) ?? null;
      }
      counts.otherQueries += 1;
      return null;
    },
    all: async () => {
      if (sql.includes("FROM events_2026")) {
        counts.eventsScan += 1;
        if (options?.failEventsAfterFirst && counts.eventsScan > 1) {
          throw new Error("Simulated D1 events outage");
        }
        return { results: SAMPLE_EVENTS };
      }
      if (sql.includes("FROM results")) {
        counts.resultsScan += 1;
        if (options?.failResultsAfterFirst && counts.resultsScan > 1) {
          throw new Error("Simulated D1 results outage");
        }
        return { results: SAMPLE_RESULTS };
      }
      if (sql.includes("FROM event_registration_overrides")) {
        counts.overridesScan += 1;
        return { results: [] };
      }
      counts.otherQueries += 1;
      return { results: [] };
    },
    run: async () => ({ meta: { changes: 0 } }),
  });

  const env: Env = {
    DB: {
      prepare: (sql: string) => makeStmt(sql),
    },
    ASSETS: {
      fetch: async (input: Request | URL | string) => {
        const u = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        if (u.includes("coverage-index.json")) {
          return new Response(JSON.stringify({ names: {}, schedules: {} }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response("<!doctype html><html><head><title>Test</title></head><body><div id=\"root\"></div></body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      },
    },
  };

  return { env, counts };
}

function createMemoryEdgeCache() {
  const store = new Map<string, Response>();
  const cache = {
    async match(req: Request | string): Promise<Response | undefined> {
      const key = typeof req === "string" ? req : req.url;
      const found = store.get(key);
      return found ? found.clone() : undefined;
    },
    async put(req: Request | string, res: Response): Promise<void> {
      const key = typeof req === "string" ? req : req.url;
      store.set(key, res.clone());
    },
    async delete(req: Request | string): Promise<boolean> {
      const key = typeof req === "string" ? req : req.url;
      return store.delete(key);
    },
  };
  return { cache, store };
}

describe("worker cache & Cloudflare edge cache", () => {
  const originalCaches = (globalThis as { caches?: unknown }).caches;

  beforeEach(() => {
    invalidateAllWorkerCaches();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T10:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    invalidateAllWorkerCaches();
    (globalThis as { caches?: unknown }).caches = originalCaches;
  });

  it("deduplicates concurrent in-flight events_2026 scans into 1 D1 query and reuses for 5 min", async () => {
    const { env, counts } = createCountingEnv();

    const results = await Promise.all([
      getEventsSnapshot(env.DB),
      getEventsSnapshot(env.DB),
      getEventSlugIndex(env.DB),
      listVerifiedEvents(env.DB),
      liveCalendar(env),
      searchEvents(env),
    ]);

    expect(results[0].verifiedRows).toHaveLength(2);
    expect(counts.eventsScan).toBe(1);

    // Subsequent calls within 5 minutes hit isolate memory with 0 D1 scans
    vi.advanceTimersByTime(EVENTS_CACHE_TTL_MS - 1000);
    await getEventsSnapshot(env.DB);
    await listVerifiedEvents(env.DB);
    await getEventSlugIndex(env.DB);
    expect(counts.eventsScan).toBe(1);

    // Explicit invalidation forces a fresh scan on next read
    invalidateAllWorkerCaches();
    await getEventsSnapshot(env.DB);
    expect(counts.eventsScan).toBe(2);

    // TTL expiry after 5 minutes refreshes snapshot cleanly
    vi.advanceTimersByTime(EVENTS_CACHE_TTL_MS + 1000);
    await getEventsSnapshot(env.DB);
    expect(counts.eventsScan).toBe(3);
  });

  it("deduplicates concurrent results scans and returns stale snapshot if D1 throws after expiry", async () => {
    const { env, counts } = createCountingEnv({ failEventsAfterFirst: true, failResultsAfterFirst: true });

    const [evSnap, resSnap1, resSnap2] = await Promise.all([
      getEventsSnapshot(env.DB),
      getResultsSnapshot(env.DB),
      getResultsSnapshot(env.DB),
    ]);
    expect(evSnap.verifiedRows).toHaveLength(2);
    expect(resSnap1.rows).toHaveLength(1);
    expect(resSnap2.rows).toHaveLength(1);
    expect(counts.eventsScan).toBe(1);
    expect(counts.resultsScan).toBe(1);

    // Expire both TTLs; mock D1 now throws -> stale cache must be served gracefully
    vi.advanceTimersByTime(Math.max(EVENTS_CACHE_TTL_MS, RESULTS_CACHE_TTL_MS) + 1000);
    const staleEvents = await getEventsSnapshot(env.DB);
    const staleResults = await getResultsSnapshot(env.DB);
    expect(staleEvents.verifiedRows).toHaveLength(2);
    expect(staleResults.rows).toHaveLength(1);
    expect(counts.eventsScan).toBe(2);
    expect(counts.resultsScan).toBe(2);
  });

  it("strips tracking params in Edge cache key while preserving meaningful filters", () => {
    const clean = stripTrackingParams(
      "https://themomentumindia.com/events?utm_source=x&fbclid=123&gclid=456&sport=Cricket&mc_cid=abc&state=Karnataka",
    );
    expect(clean.toString()).toBe("https://themomentumindia.com/events?sport=Cricket&state=Karnataka");

    const keyA = buildEdgeCacheKey(
      new Request("https://themomentumindia.com/events/khelo-india-para-games-2026?utm_campaign=launch&fbclid=zzz"),
    );
    const keyB = buildEdgeCacheKey(new Request("https://themomentumindia.com/events/khelo-india-para-games-2026"));
    expect(keyA.url).toBe(keyB.url);
  });

  it("bypasses admin, fan, internal, non-GET, auth-cookie, Authorization, and visitor_id requests", () => {
    const u = (p: string) => `https://themomentumindia.com${p}`;
    expect(shouldBypassEdgeCache(new Request(u("/api/admin/events"), { method: "GET" }), "/api/admin/events")).toBe(true);
    expect(shouldBypassEdgeCache(new Request(u("/api/fan/profile"), { method: "GET" }), "/api/fan/profile")).toBe(true);
    expect(shouldBypassEdgeCache(new Request(u("/api/internal/daily-snapshot"), { method: "GET" }), "/api/internal/daily-snapshot")).toBe(true);
    expect(shouldBypassEdgeCache(new Request(u("/api/agent/query"), { method: "POST" }), "/api/agent/query")).toBe(true);
    expect(
      shouldBypassEdgeCache(
        new Request(u("/api/events/counts?ids=v-001&visitor_id=12345678-1234-4234-8234-1234567890ab")),
        "/api/events/counts",
      ),
    ).toBe(true);
    expect(
      shouldBypassEdgeCache(
        new Request(u("/events"), { headers: { Authorization: "Bearer secret" } }),
        "/events",
      ),
    ).toBe(true);
    expect(
      shouldBypassEdgeCache(
        new Request(u("/events"), { headers: { Cookie: "mi_admin_session=abc" } }),
        "/events",
      ),
    ).toBe(true);

    // Public anonymous requests (even with analytics cookies) must not bypass
    expect(
      shouldBypassEdgeCache(
        new Request(u("/events?utm_source=google"), { headers: { Cookie: "_ga=GA1.2.3" } }),
        "/events",
      ),
    ).toBe(false);
    expect(shouldBypassEdgeCache(new Request(u("/api/events/counts?ids=v-001")), "/api/events/counts")).toBe(false);
  });

  it("serves Edge Cache MISS then HIT on public GETs and BYPASS on protected or non-200 routes", async () => {
    const { cache, store } = createMemoryEdgeCache();
    (globalThis as { caches?: unknown }).caches = { default: cache };
    const { env, counts } = createCountingEnv();

    const waitPromises: Promise<unknown>[] = [];
    const ctx: WorkerExecutionContext = {
      waitUntil(p) {
        waitPromises.push(p);
      },
    };

    // 1. Public API GET /api/live: MISS then HIT with tracking params
    const r1 = await worker.fetch(new Request("https://themomentumindia.com/api/live"), env, ctx);
    await Promise.all(waitPromises.splice(0));
    expect(r1.status).toBe(200);
    expect(r1.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(r1.headers.get("Cache-Control")).toContain("s-maxage=120");
    expect(counts.eventsScan).toBe(1);

    // Invalidate isolate memory cache to prove second request does NOT touch worker/D1 at all
    invalidateAllWorkerCaches();
    const r2 = await worker.fetch(
      new Request("https://themomentumindia.com/api/live?utm_source=newsletter&fbclid=xyz"),
      env,
      ctx,
    );
    expect(r2.status).toBe(200);
    expect(r2.headers.get("X-Edge-Cache")).toBe("HIT");
    expect(counts.eventsScan).toBe(1);

    // 2. Public SSR page /events/khelo-india-youth-games-2026: MISS then HIT with revalidation headers
    const p1 = await worker.fetch(
      new Request("https://themomentumindia.com/events/khelo-india-youth-games-2026"),
      env,
      ctx,
    );
    await Promise.all(waitPromises.splice(0));
    expect(p1.status).toBe(200);
    expect(p1.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(p1.headers.get("Cache-Control")).toBe("public, s-maxage=300, stale-while-revalidate=3600");
    expect(p1.headers.get("CDN-Cache-Control")).toBe("no-store");
    const pkReadsAfterMiss = counts.eventPkReads;
    const scansAfterMiss = counts.eventsScan;
    expect(pkReadsAfterMiss).toBe(1);

    const p2 = await worker.fetch(
      new Request("https://themomentumindia.com/events/khelo-india-youth-games-2026?gclid=test"),
      env,
      ctx,
    );
    expect(p2.status).toBe(200);
    expect(p2.headers.get("X-Edge-Cache")).toBe("HIT");
    expect(p2.headers.get("Cache-Control")).toBe("public, s-maxage=300, stale-while-revalidate=3600");
    expect(p2.headers.get("CDN-Cache-Control")).toBe("no-store");
    expect(counts.eventPkReads).toBe(pkReadsAfterMiss);
    expect(counts.eventsScan).toBe(scansAfterMiss);

    // 3. Protected routes & non-200 redirects always BYPASS and never enter caches.default
    const adminRes = await worker.fetch(new Request("https://themomentumindia.com/api/admin/events"), env, ctx);
    expect(adminRes.headers.get("X-Edge-Cache")).toBe("BYPASS");
    expect(store.has("https://themomentumindia.com/api/admin/events")).toBe(false);

    const internalRes = await worker.fetch(
      new Request("https://themomentumindia.com/api/internal/daily-snapshot", { method: "POST" }),
      env,
      ctx,
    );
    expect(internalRes.headers.get("X-Edge-Cache")).toBe("BYPASS");

    const notFoundRes = await worker.fetch(
      new Request("https://themomentumindia.com/does-not-exist-xyz"),
      env,
      ctx,
    );
    await Promise.all(waitPromises.splice(0));
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.headers.get("X-Edge-Cache")).toBe("BYPASS");
    expect(store.has("https://themomentumindia.com/does-not-exist-xyz")).toBe(false);
  });

  it("rotates caches.default key automatically when build assets or CF_VERSION_METADATA change and guards /assets/* 404s", async () => {
    const { cache } = createMemoryEdgeCache();
    (globalThis as { caches?: unknown }).caches = { default: cache };

    const makeEnvWithHtml = (scriptPath: string, cfId: string): Env => {
      const base = createCountingEnv().env;
      return {
        ...base,
        CF_VERSION_METADATA: { id: cfId },
        ASSETS: {
          fetch: async (input: Request | URL | string) => {
            const u = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
            if (u.includes("/assets/missing-old.js")) {
              // Simulate fallback returning text/html or 404
              return new Response("<html>fallback</html>", { status: 200, headers: { "Content-Type": "text/html" } });
            }
            if (u.includes("/assets/index-NEWBUNDLE.js")) {
              return new Response("console.log('ok')", { status: 200, headers: { "Content-Type": "application/javascript" } });
            }
            return new Response(
              `<!doctype html><html><head><script type="module" src="${scriptPath}"></script></head><body><div id="root"></div></body></html>`,
              { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
            );
          },
        },
      };
    };

    const waitPromises: Promise<unknown>[] = [];
    const ctx: WorkerExecutionContext = { waitUntil(p) { waitPromises.push(p); } };

    // Deploy 1: caches HTML referencing OLD bundle
    const env1 = makeEnvWithHtml("/assets/index-OLDBUNDLE.js", "ver11111-0000");
    const r1 = await worker.fetch(new Request("https://themomentumindia.com/medals"), env1, ctx);
    await Promise.all(waitPromises.splice(0));
    expect(r1.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(await r1.text()).toContain("index-OLDBUNDLE.js");

    const r1Hit = await worker.fetch(new Request("https://themomentumindia.com/medals"), env1, ctx);
    expect(r1Hit.headers.get("X-Edge-Cache")).toBe("HIT");

    // Deploy 2: new bundle hash + new CF version -> MUST MISS stale deploy 1 cache automatically
    invalidateAllWorkerCaches();
    const env2 = makeEnvWithHtml("/assets/index-NEWBUNDLE.js", "ver22222-0000");
    const r2 = await worker.fetch(new Request("https://themomentumindia.com/medals"), env2, ctx);
    await Promise.all(waitPromises.splice(0));
    expect(r2.headers.get("X-Edge-Cache")).toBe("MISS");
    expect(r2.headers.get("X-Build-Version")).not.toBe(r1.headers.get("X-Build-Version"));
    expect(await r2.text()).toContain("index-NEWBUNDLE.js");

    // Expired X-MI-Cached-At should miss cleanly even if memory cache holds old item
    vi.advanceTimersByTime(905_000);
    const r2Expired = await worker.fetch(new Request("https://themomentumindia.com/medals"), env2, ctx);
    await Promise.all(waitPromises.splice(0));
    expect(r2Expired.headers.get("X-Edge-Cache")).toBe("MISS");

    // Caller-supplied __mi_v param cannot poison versioned cache key
    const verA = extractBuildAssetVersion('<script src="/assets/index-Ca3Pyxup.js">', "abc12345");
    const verB = extractBuildAssetVersion('<script src="/assets/index-Ca3Pyxup.js">', "def67890");
    expect(verA).not.toBe(verB);
    expect(buildEdgeCacheKey(new Request("https://themomentumindia.com/medals?__mi_v=spoof"), verA).url)
      .toContain(`__mi_v=${verA}`);

    // Missing /assets/* falling back to text/html returns genuine HTTP 404 text/plain
    const missingAsset = await worker.fetch(new Request("https://themomentumindia.com/assets/missing-old.js"), env2, ctx);
    expect(missingAsset.status).toBe(404);
    expect(missingAsset.headers.get("Content-Type")).toContain("text/plain");

    // Existing /assets/* gets 1-year immutable cache header
    const validAsset = await worker.fetch(new Request("https://themomentumindia.com/assets/index-NEWBUNDLE.js"), env2, ctx);
    expect(validAsset.status).toBe(200);
    expect(validAsset.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
  });
});

describe("migrated D1 read paths", () => {
  let sqlite: DatabaseSync;
  let env: Env;
  let statements: string[];
  let edge: ReturnType<typeof createMemoryEdgeCache>;
  const url = (path: string) => "https://themomentumindia.com" + path;
  const get = (path: string) => worker.fetch(new Request(url(path)), env);
  const scans = () => statements.filter(sql => sql.trim() === "SELECT * FROM events_2026").length;
  const snapshotUrl = "https://cache.themomentumindia.internal/events-2026-v1";

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T00:00:00Z"));
    sqlite = new DatabaseSync(":memory:");
    for (const file of readdirSync("migrations").filter(f => f.endsWith(".sql")).sort()) {
      sqlite.exec(readFileSync("migrations/" + file, "utf8"));
    }
    sqlite.exec(readFileSync("migrations/0008_read_indexes.sql", "utf8"));
    statements = [];
    const prepare = (sql: string, bindings: SQLInputValue[] = []) => ({
      bind: (...args: SQLInputValue[]) => prepare(sql, args),
      all: async () => ({ results: sqlite.prepare(sql).all(...bindings) }),
      first: async () => sqlite.prepare(sql).get(...bindings) ?? null,
      run: async () => ({ meta: sqlite.prepare(sql).run(...bindings) }),
    });
    env = createCountingEnv().env;
    env.ADMIN_TOKEN = "test";
    env.DB = { prepare(sql: string) { statements.push(sql); return prepare(sql); } } as Env["DB"];
    edge = createMemoryEdgeCache();
    vi.stubGlobal("caches", { default: edge.cache });
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ events: [] })));
    await invalidateAllWorkerCaches();
  });

  afterEach(async () => {
    await invalidateAllWorkerCaches();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    sqlite.close();
  });

  it("uses indexed slug and title searches and finds either duplicate", () => {
    const plan = sqlite.prepare("EXPLAIN QUERY PLAN " + ARTICLE_DEDUPE_SQL).all("test", "title")
      .map(r => String(r.detail));
    expect(plan.filter(p => /SEARCH articles USING (COVERING )?INDEX/.test(p))).toHaveLength(2);
    expect(plan.join(" ")).toContain("idx_articles_title_lower");
    sqlite.exec("INSERT INTO articles(slug, title) VALUES ('sample','Story Title')");
    const check = sqlite.prepare(ARTICLE_DEDUPE_SQL);
    expect(check.get("sample", "other")).toBeDefined();
    expect(check.get("new", "STORY TITLE")).toBeDefined();
    expect(check.get("new", "other")).toBeUndefined();
  });

  it("keeps ordinary unknown routes off D1 and dynamic misses off the full calendar", async () => {
    for (const route of ["/never-existed", "/api/missing", "/api/events/unknown/extra", "/api/leagues/no-such-league"]) {
      expect((await get(route)).status).toBe(404);
    }
    expect(statements).toHaveLength(0);
    for (const route of ["/events/not-a-real-event", "/api/events/bad-slug", "/sports/bad-sport",
      "/events/sport/nope", "/local-events/city/nope", "/major-events/missing"]) {
      const response = await get(route);
      expect(response.status).toBe(404);
      expect(response.headers.get("X-Edge-Cache")).toBe("BYPASS");
    }
    expect(scans()).toBe(0);
    expect(edge.store.has(snapshotUrl)).toBe(false);
    expect(statements.filter(s => s.includes("worker_event_routes"))).toHaveLength(1);
  });

  it("shares cold loads, rebuilds maps, checks revisions and reuses multi-part data across colos", async () => {
    sqlite.exec("UPDATE events_2026 SET event_description = hex(zeroblob(350000)) WHERE rowid=1");
    const [snap] = await Promise.all(Array.from({ length: 20 }, () => getEventsSnapshot(env.DB)));
    expect(scans()).toBe(1);
    expect(edge.store.get(snapshotUrl)?.headers.get("cache-control")).toBe("public, max-age=600");
    expect(sqlite.prepare("SELECT COUNT(*) n FROM worker_snapshots").get()?.n).toBeGreaterThan(1);
    const first = snap.allRows[0].event_id;
    vi.advanceTimersByTime(301000);
    const checked = await getEventsSnapshot(env.DB);
    expect(checked.byId.get(first)).toEqual(snap.byId.get(first));
    expect(scans()).toBe(1);
    await invalidateAllWorkerCaches();
    expect(edge.store.has(snapshotUrl)).toBe(false);
    expect((await getEventsSnapshot(env.DB)).byId.get(first)).toEqual(snap.byId.get(first));
    expect(scans()).toBe(1);
    sqlite.prepare("UPDATE events_2026 SET event_name = 'Changed' WHERE event_id = ?").run(first);
    vi.advanceTimersByTime(301000);
    expect((await getEventsSnapshot(env.DB)).byId.get(first)?.event_name).toBe("Changed");
    expect(scans()).toBe(2);
  });

  it("preserves aliases and v-ID precedence and purges admin deletes before replying", async () => {
    sqlite.exec(`UPDATE events_2026 SET coverage_json = '{"aliases":["alias-one"]}' WHERE rowid=1;
      UPDATE events_2026 SET event_id='a-legacy' WHERE rowid=2;`);
    const index = await getEventSlugIndex(env.DB);
    const id = index.byKey.get("alias-one")!;
    expect(id).toMatch(/^v-/);
    expect(scans()).toBe(0);
    const snap = await getEventsSnapshot(env.DB);
    expect(snap.allRows.at(-1)?.event_id).toBe("a-legacy");
    const route = "/api/events/meta";
    expect((await get(route)).headers.get("x-edge-cache")).toBe("MISS");
    expect((await get(route)).headers.get("x-edge-cache")).toBe("HIT");
    vi.advanceTimersByTime(1);
    const response = await worker.fetch(new Request(url("/api/admin/events/" + id), {
      method: "DELETE", headers: { "X-Admin-Token": "test" }, body: JSON.stringify({ confirm: true }),
    }), env);
    expect(response.status).toBe(200);
    expect(edge.store.has(snapshotUrl)).toBe(false);
    expect((await getEventSlugIndex(env.DB)).byKey.has("alias-one")).toBe(false);
    expect((await get(route)).headers.get("x-edge-cache")).toBe("MISS");
    expect((await getEventsSnapshot(env.DB)).byId.has(id)).toBe(false);
    expect((await (await get("/health")).json()).events).toBe(snap.allRows.length - 2);
  });

  it("invalidates on cron rollover and tolerates edge outages", async () => {
    sqlite.exec("UPDATE events_2026 SET event_status='UPCOMING', start_date='2020-01-01', end_date='2020-01-02'");
    await getEventsSnapshot(env.DB);
    expect((await runAutomatedEventsSync(env)).statusUpdated).toBeGreaterThan(0);
    expect(edge.store.has(snapshotUrl)).toBe(false);
    vi.spyOn(edge.cache, "match").mockRejectedValue(new Error("cache offline"));
    vi.spyOn(edge.cache, "put").mockRejectedValue(new Error("cache offline"));
    expect((await getEventsSnapshot(env.DB)).verifiedRows[0].event_status).toBe("COMPLETED");
  });

  it("hits public JSON and feed entries without queries, and never caches visitor counts", async () => {
    for (const route of ["/api/events", "/api/events/meta", "/api/agent/results", "/api/desk-wire", "/feed.xml"]) {
      const miss = await get(route);
      expect(miss.headers.get("x-edge-cache")).toBe("MISS");
      const queries = statements.length;
      const hit = await get(route + "?utm_source=test");
      expect(hit.headers.get("x-edge-cache")).toBe("HIT");
      expect(hit.headers.get("cache-control")).toBe("public, s-maxage=300, stale-while-revalidate=3600");
      expect(statements.length).toBe(queries);
    }
    const mine = await get("/api/events/counts?ids=v-001&visitor_id=12345678-1234-4234-8234-1234567890ab");
    expect(mine.headers.get("x-edge-cache")).toBe("BYPASS");
    expect(mine.headers.get("cache-control")).toBe("no-store");
  });

  it("shares complete result date totals and expires them when results change", async () => {
    sqlite.exec(`WITH RECURSIVE items(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM items WHERE n<1001)
      INSERT INTO results (sport, date_ist, headline, source, url, published_at)
        SELECT 'Chess', '2026-12-19', 'Result ' || n, 'Test', 'example', '2026-12-19' FROM items`);
    const dates = async () => (await (await get("/api/agent/results/dates")).json()).dates;
    expect(await dates()).toEqual([{ date: "2026-12-19", count: 1001 }]);
    vi.advanceTimersByTime(301000);
    expect((await dates())[0].count).toBe(1001);
    expect(statements.filter(sql => sql.includes("GROUP BY date_ist"))).toHaveLength(1);
    sqlite.exec("DELETE FROM results WHERE id=1");
    vi.advanceTimersByTime(301000);
    expect((await dates())[0].count).toBe(1000);
  });

  it("rejects an obsolete in-flight load when an event is edited", async () => {
    const original = env.DB.prepare.bind(env.DB);
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let started!: () => void;
    const scanning = new Promise<void>(resolve => { started = resolve; });
    env.DB.prepare = sql => {
      const statement = original(sql);
      if (sql !== "SELECT * FROM events_2026") return statement;
      const read = statement.all.bind(statement);
      statement.all = async <T,>() => {
        const rows = await read<T>();
        started();
        await gate;
        return rows;
      };
      return statement;
    };
    const pending = getEventsSnapshot(env.DB);
    await scanning;
    sqlite.exec("UPDATE events_2026 SET event_name='Fresh name' WHERE rowid=1");
    await invalidateAllWorkerCaches();
    release();
    await pending;
    expect(edge.store.has(snapshotUrl)).toBe(false);
    expect(sqlite.prepare("SELECT count(*) AS n FROM worker_snapshots").get()?.n).toBe(0);
    expect((await getEventsSnapshot(env.DB)).allRows.some(row => row.event_name === "Fresh name")).toBe(true);
  });

  it("returns personalized counts for 100 IDs without a separate membership scan", async () => {
    const id = String(sqlite.prepare("SELECT event_id FROM events_2026 LIMIT 1").get()?.event_id);
    const visitor = "12345678-1234-4234-8234-1234567890ab";
    sqlite.prepare("INSERT INTO event_follows(event_id,visitor_id) VALUES (?,?), (?, 'other')").run(id, visitor, id);
    sqlite.prepare("INSERT INTO event_going(event_id,visitor_id) VALUES (?, 'other')").run(id);
    const ids = [...Array.from({ length: 99 }, (_, i) => "unused-" + i), id];
    const route = "/api/events/counts?ids=" + ids.join(",");
    const mine = await get(route + "&visitor_id=" + visitor);
    expect((await mine.json()).counts[id]).toMatchObject({
      following: 2, going: 1, following_by_you: true, going_by_you: false,
    });
    expect(mine.headers.get("x-edge-cache")).toBe("BYPASS");
    expect((await (await get(route)).json()).counts[id].following_by_you).toBe(false);
    expect(statements.some(q => q.includes("json_each"))).toBe(false);
  });

  it("respects publication time and immediate editorial withdrawal in the shared projection", async () => {
    sqlite.exec(`INSERT INTO articles(slug,title,published_at,status,body) VALUES
      ('scheduled','Later','2026-12-21 00:01:00','published','Later story'),
      ('draft','Draft','2026-12-20','pending','Draft story'),
      ('now','Now','2026-12-20','published','Current story')`);
    const slugs = async () => (await publishedStories(env)).map(s => s.slug);
    expect(await slugs()).toEqual(["now"]);
    vi.advanceTimersByTime(61000);
    expect(await slugs()).toEqual(["scheduled", "now"]);
    expect(statements.filter(q => q.includes("FROM articles"))).toHaveLength(1);
    sqlite.exec("UPDATE articles SET status='pending' WHERE slug='now'");
    expect(await slugs()).toEqual(["scheduled"]);
  });

  it("keeps admin lists uncached and returns the same order and columns as the old query", async () => {
    const admin = async (path: string) => worker.fetch(new Request(url(path), { headers: { "X-Admin-Token": "test" } }), env);
    const original = sqlite.prepare(`SELECT event_id,event_name,sport,start_date,end_date,city,state_or_union_territory,
      verification_status,event_status,last_verified_at FROM events_2026
      ORDER BY CASE WHEN event_id LIKE 'v-%' THEN 0 ELSE 1 END,event_id DESC LIMIT 3`).all();
    const response = await admin("/api/admin/events?limit=3");
    expect(response.headers.get("x-edge-cache")).toBe("BYPASS");
    expect((await response.json()).events).toEqual(original);
    sqlite.exec("UPDATE events_2026 SET sport_category='New Category' WHERE rowid=1");
    expect((await (await admin("/api/admin/events/meta")).json()).sportCategories).toContain("New Category");
    expect(scans()).toBe(0);
  });
});
