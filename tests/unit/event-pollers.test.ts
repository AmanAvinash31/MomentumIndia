import { it, expect, vi, afterEach } from "vitest";
import { Network, hash } from "../../worker/pollers/http";
import { revisions } from "../../worker/pollers/wikipedia";
import { read } from "../../worker/pollers/adapter_registry";
import { mapping, schedule } from "../../worker/pollers/registry";
import { grounded, extract } from "../../worker/pollers/extractor";
import { locate } from "../../worker/pollers/geocoder";
import { changes } from "../../worker/pollers/changes";
import { plain, standings } from "../../worker/pollers/official_portal";
import { summarizeLiveEvents } from "../../shared/coverage";
import { storeEdgeCacheAndTag } from "../../worker/cache";
const day = "2026-12-21";
const e: any = {
  event_id: "v-291",
  event_name: "India A Women",
  sport: "Cricket",
  event_status: "COMPLETED",
  date_status: "CONFIRMED",
  date_precision: "EXACT",
  start_date: "2026-11-30",
  end_date: day,
  country: "India",
  coverage: { tier: 2, result: "Final" },
  official_event_url: "https://example.org/schedule",
};
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("keeps completed series out of active map buckets and promotes upcoming tiers", () => {
  const r = summarizeLiveEvents([e], day);
  expect(r.liveIndiaCount + r.liveAbroadCount + r.upcoming14TotalCount).toBe(0);
  expect(r.recent).toEqual([e]);
  expect(schedule(e, "2026-12-24").poll_interval_mins).toBe(43200);
  const fixture = { ...e, event_status: "UPCOMING", start_date: day };
  expect(
    ["2026-11-01", "2026-12-01", "2026-12-16", day].map(
      (d) => schedule(fixture, d).tier,
    ),
  ).toEqual(["catalog", "upcoming_30d", "upcoming_7d", "live"]);
});
it("batches 50 titles and stops on MediaWiki HTTP 200 maxlag", async () => {
  const n = new Network();
  const request = vi
    .spyOn(n, "request")
    .mockResolvedValue({ text: '{"query":{"pages":[]}}', r: new Response() });
  await revisions(
    n,
    Array.from({ length: 101 }, (_, i) => "a" + i),
  );
  expect(
    request.mock.calls.map(
      (c) => new URL(c[1]).searchParams.get("titles")!.split("|").length,
    ),
  ).toEqual([50, 50, 1]);
  request.mockResolvedValue({
    text: '{"error":{"code":"maxlag"}}',
    r: new Response(),
  });
  await expect(revisions(n, ["a"])).rejects.toThrow("maxlag");
  expect(n.blocked.has("wiki")).toBe(true);
});
it("does not parse, write or invalidate unchanged sources", async () => {
  const ctx: any = {
    s: { ...mapping(e, day), wiki_title: "Test", last_revid: 12 },
    ids: new Map([["Test", 12]]),
    n: new Network(),
    e,
  };
  const f = vi.fn(async () => new Response(null, { status: 304 }));
  vi.stubGlobal("fetch", f);
  expect(await read(ctx, "wikipedia")).toBeNull();
  expect(f).not.toHaveBeenCalled();
  expect(await read(ctx, "official_portal")).toBeNull();
  ctx.s.payload_hash = await hash(e.official_event_url + "\nunchanged");
  vi.spyOn(ctx.n, "request").mockResolvedValue({
    r: new Response(),
    text: "unchanged",
  });
  expect(await read(ctx, "official_portal")).toBeNull();
  expect(() => plain('<div id="root"></div><script>app()</script>')).toThrow();
});
it.each(["tsdb", "lichess", "rss"])(
  "serializes %s and trips on 429",
  async (key) => {
    const f = vi.fn(async () => new Response("blocked", { status: 429 }));
    vi.stubGlobal("fetch", f);
    const n = new Network();
    const calls = await Promise.allSettled(
      [1, 2, 3].map(() => n.request(key, e.official_event_url)),
    );
    expect(calls.every((x) => x.status === "rejected")).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
  },
);
it("enforces RSS quota, challenge detection, and geocode cache", async () => {
  const n = new Network();
  n.rss = 20;
  const f = vi.fn(async () => new Response("<html>CAPTCHA"));
  vi.stubGlobal("fetch", f);
  await expect(n.request("rss", e.official_event_url)).rejects.toThrow(
    "budget",
  );
  await locate(
    { prepare: () => ({ bind: () => ({ first: async () => 1 }) }) } as any,
    n,
    e,
  );
  expect(f).not.toHaveBeenCalled();
  n.rss = 0;
  await expect(n.request("rss", e.official_event_url)).rejects.toThrow(
    "CAPTCHA",
  );
  expect(n.blocked.has("rss")).toBe(true);
});
it("paces geocoder starts by at least one second", async () => {
  vi.useFakeTimers();
  const times: number[] = [];
  vi.stubGlobal("fetch", async () => {
    times.push(Date.now());
    return new Response("[]");
  });
  const n = new Network();
  const p = Promise.all(
    [1, 2].map(() => n.request("geo", e.official_event_url)),
  );
  await vi.advanceTimersByTimeAsync(1100);
  await p;
  expect(times[1] - times[0]).toBeGreaterThanOrEqual(1000);
});
it("rejects invented dates, numbers and exhausted AI reservations", async () => {
  for (const v of ["2027-12-21", "171/2"])
    expect(() =>
      grounded({ source_url: "x", start_date: v }, "171", "x"),
    ).toThrow();
  const run = vi.fn();
  const env: any = {
    AI: { run },
    DB: {
      prepare: () => ({
        bind: () => ({ run: async () => ({ meta: { changes: 0 } }) }),
      }),
    },
  };
  await expect(extract(env, 1, "", "")).rejects.toThrow("budget");
  expect(run).not.toHaveBeenCalled();
});
it("preserves score ownership and rejects impossible totals", () => {
  const s: any = mapping(e, day);
  expect(
    changes(e, s, "official_portal", { score: "", medals: [] }, day).fields,
  ).toEqual([]);
  expect(() =>
    standings(
      '{"states":[{"name":"A","gold":1,"silver":0,"bronze":0,"total":9},{}]}',
    ),
  ).toThrow();
});
it("tags stored responses after stripping CDN no-store", async () => {
  const put = vi.fn(async () => {});
  vi.stubGlobal("caches", { default: { put } });
  const req = new Request("https://themomentumindia.com/live");
  await storeEdgeCacheAndTag(
    req,
    "/live",
    new Response("ok", { headers: { "CDN-Cache-Control": "no-store" } }),
    undefined,
    { CF_VERSION_METADATA: { id: "test" } } as any,
  );
  const headers = (put.mock.calls[0] as any)[1].headers;
  expect(headers.get("Cache-Tag")).toContain("events-map");
  expect(headers.has("CDN-Cache-Control")).toBe(false);
});

it("leaves the migrated event table, citation ledger and revision untouched for identical revisions and hashes", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { readdirSync, readFileSync } = await import("node:fs");
  const { refreshEvent } = await import("../../worker/pollers/sweep");
  const sqlite = new DatabaseSync(":memory:");
  try {
    for (const file of readdirSync("migrations")
      .filter((p) => p.endsWith(".sql"))
      .sort())
      sqlite.exec(readFileSync("migrations/" + file, "utf8"));
    const row = sqlite
      .prepare(
        "SELECT * FROM events_2026 WHERE event_id GLOB 'v-*' AND verification_status IN ('CONFIRMED','CROSS-VERIFIED') LIMIT 1",
      )
      .get()!;
    const prepare = (sql: string, args: any[] = []) => ({
      bind: (...values: any[]) => prepare(sql, values),
      first: async () => sqlite.prepare(sql).get(...args),
      all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
      run: async () => ({ meta: sqlite.prepare(sql).run(...args) }),
    });
    const db = {
      prepare,
      batch: async (stmts: any[]) => {
        for (const st of stmts) await st.run();
      },
    };
    const rev = () =>
      sqlite
        .prepare("SELECT revision FROM worker_revisions WHERE dataset='events'")
        .get()!.revision;
    const initial = rev();
    sqlite
      .prepare(
        "INSERT OR REPLACE INTO event_sources(event_id,slug,primary_source_type,fallback_rss_query,wiki_title,last_revid,venue_key,discover_after) VALUES(?,'test','wikipedia','test','Test',12,'key','2099')",
      )
      .run(row.event_id);
    sqlite.exec(
      "INSERT INTO venue_geocodes(venue_key,lat,lng) VALUES('key',20,80)",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          query: { pages: [{ title: "Test", revisions: [{ revid: 12 }] }] },
        }),
      ),
    );
    const a = await refreshEvent({ DB: db } as any, "test");
    expect(a.events_unchanged).toBe(1);
    const url = "https://example.org/event";
    sqlite
      .prepare(
        "UPDATE event_sources SET primary_source_type='official_portal',official_url=?,wiki_title=NULL,payload_hash=? WHERE slug='test'",
      )
      .run(url, await hash(url + "\nunchanged"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("unchanged")),
    );
    const b = await refreshEvent({ DB: db } as any, "test");
    expect(b.events_unchanged).toBe(1);
    expect(rev()).toBe(initial);
    expect(
      sqlite
        .prepare("SELECT * FROM events_2026 WHERE event_id=?")
        .get(row.event_id),
    ).toEqual(row);
    expect(
      sqlite.prepare("SELECT * FROM event_source_links").all(),
    ).toHaveLength(0);
  } finally {
    sqlite.close();
  }
});
