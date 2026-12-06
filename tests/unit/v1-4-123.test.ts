/**
 * v1.4.123 — Bing IndexNow setup (Aman approved 25 Nov 2026 ~23:57 SGT
 * from his Bing Webmaster Tools screenshot): the IndexNow key file at
 * the site root plus an admin-gated manual submit endpoint. No
 * auto-submit on publish, on boot, or from any cron/job; no DB state.
 *
 * CORRECTION (26 Nov 2026 ~00:00 SGT): the key first briefed for this
 * build was an example key from the Bing page, not Aman's generated
 * key. The correct key is b8f0f8db2cf1406594504f3626ed8c47 — that is
 * the only key used anywhere in this patch (key file, endpoint,
 * tests, PATCH_NOTES). No zip with the wrong key was ever handed over.
 */
import { describe, it, expect, vi, beforeAll, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

process.env.ADMIN_TOKEN = "test-admin-token-60";

const ROOT = path.resolve(__dirname, "../..");
const KEY = "b8f0f8db2cf1406594504f3626ed8c47";
const KEY_FILE = path.join(ROOT, "client", "public", `${KEY}.txt`);
const AUTH = { Authorization: "Bearer test-admin-token-60" };

describe("v1.4.123 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.123 header and the full history", () => {
    // v1.4.124 prepends its own header, so the v1.4.123 header no
    // longer sits at the top of the file — it must still be present
    // (the top-header assertion lives in the newest version's test).
    expect(notes).toContain("# PATCH NOTES — v1.4.123 (on v1.4.122)");
    expect(notes.split("\n").length).toBeGreaterThan(6137);
    expect(notes).toContain("# PATCH NOTES — v1.4.122 (on v1.4.121)");
    expect(notes).toContain("v1.4.121");
    expect(notes).toContain("v1.4.98");
    // §98 assertions (v1-4-98): the Sunday 6am cron doc survives.
    expect(notes).toContain("sports-desk-qa-weekly");
    expect(notes).toContain("Sunday 6am IST");
    expect(notes).toContain("Asia/Kolkata");
    expect(notes).toContain("Sun 2026-11-29 06:00:00 IST");
    expect(notes).toContain("does NOT auto-publish");
    // §123 assertions: the IndexNow setup is documented with the
    // correct key (never the example key from the Bing page).
    expect(notes).toContain("IndexNow");
    expect(notes).toContain(KEY);
    expect(notes).toContain("indexnow-submit");
  });
});

describe("v1.4.123 — IndexNow key file", () => {
  it("exists at client/public/<key>.txt and is exactly the 32-char key", () => {
    expect(fs.existsSync(KEY_FILE)).toBe(true);
    const buf = fs.readFileSync(KEY_FILE);
    expect(buf.length).toBe(32);
    expect(buf.equals(Buffer.from(KEY, "utf8"))).toBe(true);
    expect(buf.toString("utf8")).toBe(KEY);
    expect(KEY).toMatch(/^[0-9a-f]{32}$/);
  });

  it("is served at the root path by the same static middleware the site uses", async () => {
    const express = (await import("express")).default;
    const request = (await import("supertest")).default;
    const app = express();
    // serveStatic mounts express.static over dist/public (a verbatim
    // copy of client/public); serving client/public directly here
    // exercises the same middleware and the same root path.
    app.use(express.static(path.join(ROOT, "client", "public"), { index: false }));
    const res = await request(app).get(`/${KEY}.txt`);
    expect(res.status).toBe(200);
    expect(res.text).toBe(KEY);
    expect(res.text.length).toBe(32);
  });
});

describe("v1.4.123 — POST /api/admin/indexnow-submit", () => {
  let request: typeof import("supertest").default;
  let app: import("express").Express;

  beforeAll(async () => {
    const supertest = await import("supertest");
    request = supertest.default;
    const express = await import("express");
    const { createServer } = await import("node:http");
    const { registerRoutes } = await import("../../server/routes");
    app = express.default();
    app.use(express.default.json({ limit: "64kb" }));
    app.use(express.default.urlencoded({ extended: false, limit: "64kb" }));
    const server = createServer(app);
    await registerRoutes(server, app);
  });

  // This vitest (5.0.5) has vi.stubGlobal but no vi.unstubGlobal, so
  // the original fetch is saved and restored by hand after each test.
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.clearAllMocks();
  });

  const stubFetch = (status: number) => {
    const mock = vi.fn().mockResolvedValue({ status });
    vi.stubGlobal("fetch", mock);
    return mock;
  };

  it("rejects non-admin callers (401 without a token)", async () => {
    const res = await request(app).post("/api/admin/indexnow-submit").send({
      urls: ["https://themomentumindia.com/news/x"],
    });
    expect(res.status).toBe(401);
  });

  it("rejects off-host URLs (400)", async () => {
    for (const bad of [
      "https://example.com/x",
      "https://evil-themomentumindia.com/x",
      "https://themomentumindia.com.evil.com/x",
    ]) {
      const res = await request(app).post("/api/admin/indexnow-submit").set(AUTH).send({
        urls: [bad],
      });
      expect(res.status).toBe(400);
      expect(res.body.message).toContain("themomentumindia.com");
    }
  });

  it("rejects non-https URLs (400)", async () => {
    const res = await request(app).post("/api/admin/indexnow-submit").set(AUTH).send({
      urls: ["http://themomentumindia.com/news/x"],
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain("https");
  });

  it("rejects a missing or empty urls list (400)", async () => {
    const missing = await request(app).post("/api/admin/indexnow-submit").set(AUTH).send({});
    expect(missing.status).toBe(400);
    const empty = await request(app).post("/api/admin/indexnow-submit").set(AUTH).send({ urls: [] });
    expect(empty.status).toBe(400);
  });

  it("rejects more than 1000 URLs (400)", async () => {
    const urls = Array.from({ length: 1001 }, (_, i) => `https://themomentumindia.com/page-${i}`);
    const res = await request(app).post("/api/admin/indexnow-submit").set(AUTH).send({ urls });
    expect(res.status).toBe(400);
  });

  it("submits a valid on-host list to IndexNow with the correct payload", async () => {
    const fetchMock = stubFetch(200);
    const res = await request(app).post("/api/admin/indexnow-submit").set(AUTH).send({
      urls: ["https://themomentumindia.com/news/x", "https://themomentumindia.com/events"],
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 200, submitted: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.indexnow.org/IndexNow");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init.body)).toEqual({
      host: "themomentumindia.com",
      key: KEY,
      keyLocation: `https://themomentumindia.com/${KEY}.txt`,
      urlList: ["https://themomentumindia.com/news/x", "https://themomentumindia.com/events"],
    });
  });

  it("normalizes www URLs to the canonical non-www host", async () => {
    const fetchMock = stubFetch(200);
    const res = await request(app).post("/api/admin/indexnow-submit").set(AUTH).send({
      urls: ["https://www.themomentumindia.com/news/y"],
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 200, submitted: 1 });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.urlList).toEqual(["https://themomentumindia.com/news/y"]);
  });

  it("reports the IndexNow status honestly (202 is not rewritten to 200)", async () => {
    stubFetch(202);
    const res = await request(app).post("/api/admin/indexnow-submit").set(AUTH).send({
      urls: ["https://themomentumindia.com/news/z"],
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 202, submitted: 1 });
  });

  it("returns 502 when IndexNow cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    const res = await request(app).post("/api/admin/indexnow-submit").set(AUTH).send({
      urls: ["https://themomentumindia.com/news/x"],
    });
    expect(res.status).toBe(502);
    expect(res.body.message).toContain("could not be reached");
    expect(res.body.submitted).toBe(1);
  });
});
