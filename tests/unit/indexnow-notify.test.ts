import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const KEY = "118cdc6f3d2c4adaa7a75278ac0ec62c";
const KEY_FILE = path.join(ROOT, "client", "public", `${KEY}.txt`);

describe("IndexNow verification key file & Express route", () => {
  it("writes the exact 32-char UTF-8 key file with no extra whitespace", () => {
    expect(fs.existsSync(KEY_FILE)).toBe(true);
    const buf = fs.readFileSync(KEY_FILE);
    expect(buf.length).toBe(32);
    expect(buf.toString("utf8")).toBe(KEY);
  });

  it("registers an explicit text/plain route before the SPA catch-all in server/static.ts", () => {
    const src = fs.readFileSync(path.join(ROOT, "server", "static.ts"), "utf8");
    const routePos = src.indexOf(`app.get(\`/\${indexNowKey}.txt\``);
    const staticPos = src.indexOf("app.use(express.static(");
    const catchAllPos = src.indexOf('app.get("/{*path}"');
    expect(routePos).toBeGreaterThan(-1);
    expect(staticPos).toBeGreaterThan(routePos);
    expect(catchAllPos).toBeGreaterThan(staticPos);
    expect(src).toContain('"text/plain; charset=utf-8"');
  });

  it("serves /118cdc6f3d2c4adaa7a75278ac0ec62c.txt as text/plain when mounted", async () => {
    const express = (await import("express")).default;
    const request = (await import("supertest")).default;
    const app = express();
    app.get(`/${KEY}.txt`, (_req, res) => {
      res.status(200).type("text/plain; charset=utf-8").send(KEY);
    });
    const res = await request(app).get(`/${KEY}.txt`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/plain");
    expect(res.text).toBe(KEY);
  });
});

describe("notifyIndexNow", () => {
  const originalEnv = process.env.NODE_ENV;
  const originalKey = process.env.INDEXNOW_KEY;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    delete process.env.INDEXNOW_KEY;
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    if (originalKey === undefined) delete process.env.INDEXNOW_KEY;
    else process.env.INDEXNOW_KEY = originalKey;
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("is a no-op outside production", async () => {
    process.env.NODE_ENV = "test";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { notifyIndexNow } = await import("../../server/indexnow");

    await notifyIndexNow(["https://themomentumindia.com/news/test"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is a no-op when urls is empty or contains only off-host URLs", async () => {
    process.env.NODE_ENV = "production";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { notifyIndexNow } = await import("../../server/indexnow");

    await notifyIndexNow([]);
    await notifyIndexNow(["https://example.com/news/test", "http://themomentumindia.com/news/test"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("deduplicates, filters, caps at 10000, and posts the expected IndexNow payload", async () => {
    process.env.NODE_ENV = "production";
    const fetchMock = vi.fn().mockResolvedValue({ status: 202 });
    vi.stubGlobal("fetch", fetchMock);
    const { notifyIndexNow } = await import("../../server/indexnow");

    await notifyIndexNow([
      "https://themomentumindia.com/news/a",
      "https://themomentumindia.com/news/a",
      "https://evil.example.com/news/b",
      "https://themomentumindia.com/events/v-1",
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0];
    expect(endpoint).toBe("https://api.indexnow.org/indexnow");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json; charset=utf-8" });
    expect(JSON.parse(init.body)).toEqual({
      host: "themomentumindia.com",
      key: KEY,
      keyLocation: `https://themomentumindia.com/${KEY}.txt`,
      urlList: [
        "https://themomentumindia.com/news/a",
        "https://themomentumindia.com/events/v-1",
      ],
    });
  });

  it("uses process.env.INDEXNOW_KEY when provided", async () => {
    process.env.NODE_ENV = "production";
    process.env.INDEXNOW_KEY = "custom-test-key-1234567890";
    const fetchMock = vi.fn().mockResolvedValue({ status: 200 });
    vi.stubGlobal("fetch", fetchMock);
    const { notifyIndexNow } = await import("../../server/indexnow");

    await notifyIndexNow(["https://themomentumindia.com/news/custom"]);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.key).toBe("custom-test-key-1234567890");
    expect(body.keyLocation).toBe("https://themomentumindia.com/custom-test-key-1234567890.txt");
  });

  it("logs non-200/202 responses and network errors without throwing", async () => {
    process.env.NODE_ENV = "production";
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { notifyIndexNow } = await import("../../server/indexnow");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 429, text: async () => "rate limited" }));
    await expect(notifyIndexNow(["https://themomentumindia.com/news/1"])).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledTimes(1);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network timeout")));
    await expect(notifyIndexNow(["https://themomentumindia.com/news/2"])).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledTimes(2);
  });
});

describe("IndexNow pipeline wiring (no startup or bulk auto-submit)", () => {
  const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

  it("wires automated news/results ingestion and article/event handlers", () => {
    expect(read("server/cron.ts")).toContain("notifyIndexNow(");
    expect(read("server/routes-agent.ts")).toContain("notifyIndexNow(");
    // v1.4.185 §2.7 split: the desk-publish / bulk-publish handlers moved
    // out of server/routes.ts (now a thin orchestrator) into routes-desk.ts,
    // and the admin status handler into routes-admin.ts — the wiring moved
    // with them.
    expect(read("server/routes-desk.ts")).toContain("notifyIndexNow(");
    expect(read("server/routes-admin.ts")).toContain("notifyIndexNow(");
    expect(read("server/routes-live.ts")).toContain("notifyIndexNow(");
    expect(read("server/events-admin.ts")).toContain("notifyIndexNow(");
    expect(read("server/event-alerts.ts")).toContain("notifyIndexNow(");
  });

  it("notifies the Q&A, corrections, sporting-nation and quarantine-approval pages", () => {
    // qa-submit replaces the active weekly set, which renders on /faq.
    expect(read("server/routes-desk.ts")).toContain('indexNowUrl("/faq")');
    const admin = read("server/routes-admin.ts");
    // Resolving a correction (dedicated endpoint or generic status flip)
    // publishes it on the public corrections log.
    expect(admin).toContain('indexNowUrl("/about/corrections")');
    // Approving a nation nomination / competition / request publishes it
    // on the sporting-nation page.
    expect(admin).toContain('indexNowUrl("/sporting-nation")');
    // Approving a quarantined row re-ingests it live: a medal changes
    // /legacy (+ match centre; /medals is removed), a fixture changes
    // /match-centre (+ schedule).
    expect(admin).toContain('indexNowUrl("/legacy")');
    expect(admin).not.toContain('indexNowUrl("/medals")');
    expect(admin).toContain('indexNowUrl("/schedule")');
  });

  it("does not call notifyIndexNow from read-only routes, helpers or middleware", () => {
    // These new 184–201 modules write no public content: public visitor
    // records (routes-public), reads/exports/vitals (routes-misc),
    // read-only schedule endpoints (routes-schedule), pure quarantine
    // rules + store (quarantine — the approve action notifies from
    // routes-admin.ts), vote counting (poll-votes), and helpers.
    for (const f of [
      "server/routes-public.ts",
      "server/routes-misc.ts",
      "server/routes-schedule.ts",
      "server/quarantine.ts",
      "server/poll-votes.ts",
      "server/athlete-photo-credits.ts",
      "server/data-quality.ts",
      "server/reconcile.ts",
      "server/medal-scopes.ts",
      "server/fixtures-meta.ts",
      "server/schedule-data.ts",
      "server/health-content.ts",
      "server/admin-tokens.ts",
      "server/backup.ts",
      "server/export-manifest.ts",
      "server/csv.ts",
      "server/errors.ts",
      "server/log.ts",
      "server/csp.ts",
      "server/blocked-markers.ts",
      "server/fan-pick-limiter.ts",
      "server/throttle.ts",
    ]) {
      expect(read(f)).not.toContain("notifyIndexNow");
    }
  });

  it("does not call notifyIndexNow in server startup or boot sync engines", () => {
    expect(read("server/index.ts")).not.toContain("notifyIndexNow");
    expect(read("server/dynamic-sync.ts")).not.toContain("notifyIndexNow");
    expect(read("server/events-sync.ts")).not.toContain("notifyIndexNow");
  });
});
