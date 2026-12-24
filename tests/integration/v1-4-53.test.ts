import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";
import express from "express";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { registerRoutes } from "../../server/routes";
import { sportsAgent } from "../../server/sports-agent";
import { sqlite } from "../../server/storage";

// Admin auth for these tests goes through the DB admin_users table, NOT
// the ADMIN_TOKEN env var: the ambient environment of this repo's vitest
// runs sometimes carries ADMIN_TOKEN=test-admin-token (from contact.test.ts
// in full runs, and from the shell in single-file runs), and a module-level
// process.env assignment does not reliably win over it — the with-admin
// tests then 401 with "Wrong admin token" even though the header is right.
// The DB path is fully under this file's control.
const TEST_ADMIN_USERNAME = "v1453-test-admin";
const TEST_ADMIN_TOKEN = "v1453-test-admin-token-min-16-chars";
const auth = { Authorization: `Bearer ${TEST_ADMIN_TOKEN}` };

let app: express.Express;

beforeAll(async () => {
  sqlite
    .prepare("INSERT OR REPLACE INTO admin_users (username, token, role, active) VALUES (?, ?, 'admin', 1)")
    .run(TEST_ADMIN_USERNAME, TEST_ADMIN_TOKEN);
  app = express();
  app.use(express.json({ limit: "64kb" }));
  app.use(express.urlencoded({ extended: false, limit: "64kb" }));
  const server = createServer(app);
  await registerRoutes(server, app);
});

afterAll(() => {
  try {
    sqlite.prepare("DELETE FROM admin_users WHERE username = ?").run(TEST_ADMIN_USERNAME);
  } catch {}
  vi.restoreAllMocks();
});

describe("v1.4.53 — agent fetch triggers are admin-only (L1)", () => {
  it("POST /api/agent/news/fetch refuses without admin (401)", async () => {
    const res = await request(app).post("/api/agent/news/fetch").send({});
    expect(res.status).toBe(401);
  });

  it("POST /api/agent/results/fetch refuses without admin (401)", async () => {
    const res = await request(app).post("/api/agent/results/fetch").send({});
    expect(res.status).toBe(401);
  });

  it("POST /api/agent/news/fetch with admin reaches the handler (bad sport -> 400, no fetch triggered)", async () => {
    const res = await request(app)
      .post("/api/agent/news/fetch")
      .set(auth)
      .send({ sport: "Not A Sport" });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain("Unknown sport");
  });

  it("POST /api/agent/results/fetch with admin reaches the handler (fetch stubbed, no network)", async () => {
    const spy = vi
      .spyOn(sportsAgent, "fetchLatestResults")
      .mockResolvedValue({ count: 0, results: [] });
    try {
      const res = await request(app).post("/api/agent/results/fetch").set(auth).send({});
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(spy).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});

describe("v1.4.53 — agent reads stay public on purpose (L2 decision)", () => {
  it("GET /api/agent/news still returns 200 without admin", async () => {
    const res = await request(app).get("/api/agent/news?limit=5");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.news)).toBe(true);
  });

  it("GET /api/agent/results still returns 200 without admin", async () => {
    const res = await request(app).get("/api/agent/results?limit=5");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.results)).toBe(true);
  });

  it("the public News page and homepage never call the agent feed (static check)", () => {
    // v1.4.53: the reads stay public because the Match Centre, Asian Games
    // hub, Para Games hub and Leagues page read them unauthenticated — but
    // /news and the homepage must not depend on them. This pins that the
    // two Desk surfaces render from content.json ARTICLES, not the feed.
    // v1.4.194: the newsroom result ticker was removed at Aman's
    // instruction (the live score ticker already exists elsewhere) —
    // /news no longer calls /api/agent/results at all. The Desk
    // stories themselves still come from ARTICLES, and /api/agent/news
    // is still never called by either page.
    const root = join(__dirname, "..", "..");
    for (const file of ["client/src/pages/news.tsx", "client/src/pages/home.tsx"]) {
      const src = readFileSync(join(root, file), "utf8");
      expect(src).not.toContain("/api/agent/news");
    }
    const home = readFileSync(join(root, "client/src/pages/home.tsx"), "utf8");
    expect(home).not.toContain("/api/agent/results");
    const news = readFileSync(join(root, "client/src/pages/news.tsx"), "utf8");
    expect(news).not.toContain("/api/agent/results");
    expect(news).not.toContain("news-ticker");
    expect(news).not.toContain("Result ticker");
  });
});
