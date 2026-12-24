import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import express from "express";
import { createServer } from "node:http";
import { registerRoutes } from "../../server/routes";
import { articlesStorage } from "../../server/storage";

const TEST_TOKEN = "muse-admin-auth-test-token";
const SLUG_BEARER = "test-muse-bearer-draft";
const SLUG_HEADER = "test-muse-x-admin-token-draft";
const SLUG_COOKIE = "test-muse-cookie-draft";
const SLUG_SESSION = "test-muse-session-draft";

const cleanup = () => {
  for (const slug of [SLUG_BEARER, SLUG_HEADER, SLUG_COOKIE, SLUG_SESSION]) {
    try {
      const row: any = articlesStorage.get(slug);
      if (row) articlesStorage.delete(Number(row.id), "test", "admin");
    } catch {}
  }
};

let app: express.Express;
let prevToken: string | undefined;

beforeAll(async () => {
  prevToken = process.env.ADMIN_TOKEN;
  process.env.ADMIN_TOKEN = TEST_TOKEN;
  cleanup();
  app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "64kb" }));
  app.use(express.urlencoded({ extended: false, limit: "64kb" }));
  const server = createServer(app);
  await registerRoutes(server, app);
});

afterAll(() => {
  cleanup();
  if (prevToken === undefined) delete process.env.ADMIN_TOKEN;
  else process.env.ADMIN_TOKEN = prevToken;
});

describe("Admin auth & Muse Desk API integration", () => {
  it("rejects unauthenticated requests and wrong tokens cleanly (no hardcoded fallback)", async () => {
    const noAuth = await request(app).post("/api/admin/desk-submit").send({
      title: "Unauth draft", slug: SLUG_BEARER, body: "Some body text.",
    });
    expect(noAuth.status).toBe(401);

    const wrongLogin1 = await request(app)
      .post("/api/admin/login")
      .set("X-Forwarded-For", "198.51.100.10")
      .send({ token: "wrong-password-one" });
    expect(wrongLogin1.status).toBe(401);

    const wrongLogin2 = await request(app)
      .post("/api/admin/login")
      .set("X-Forwarded-For", "198.51.100.10")
      .send({ token: "wrong-password-two" });
    expect(wrongLogin2.status).toBe(401);

    const sess = await request(app).get("/api/admin/session");
    expect(sess.status).toBe(200);
    expect(sess.body.authenticated).toBe(false);
  });

  it("persists verified session via HttpOnly cookie and signs out cleanly", async () => {
    const loginRes = await request(app)
      .post("/api/admin/login")
      .set("X-Forwarded-For", "198.51.100.11")
      .send({ token: TEST_TOKEN });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.ok).toBe(true);

    const setCookie = loginRes.headers["set-cookie"];
    expect(Array.isArray(setCookie) && setCookie.some((c: string) => c.startsWith("mi_admin_session="))).toBe(true);

    const sessRes = await request(app).get("/api/admin/session").set("Cookie", setCookie);
    expect(sessRes.status).toBe(200);
    expect(sessRes.body.authenticated).toBe(true);

    const submitRes = await request(app)
      .post("/api/admin/desk-submit")
      .set("Cookie", setCookie)
      .set("X-Forwarded-For", "198.51.100.11")
      .send({
        title: "Session cookie draft",
        slug: SLUG_SESSION,
        dek: null,
        body: "Written via verified HttpOnly admin session cookie.",
        image: null,
      });
    expect(submitRes.status).toBe(201);

    const logoutRes = await request(app).post("/api/admin/logout").set("Cookie", setCookie);
    expect(logoutRes.status).toBe(200);
    const cleared = logoutRes.headers["set-cookie"];
    const afterLogout = await request(app).get("/api/admin/session").set("Cookie", cleared);
    expect(afterLogout.body.authenticated).toBe(false);
  });

  it("accepts Authorization: Bearer, x-admin-token, and admin_token cookie on Desk POST routes", async () => {
    const r1 = await request(app)
      .post("/api/admin/desk-submit")
      .set("Authorization", `Bearer ${TEST_TOKEN}`)
      .set("X-Forwarded-For", "198.51.100.20")
      .send({ title: "Bearer draft", slug: SLUG_BEARER, body: "Body via Bearer." });
    expect(r1.status).toBe(201);

    const r2 = await request(app)
      .post("/api/admin/desk-submit")
      .set("x-admin-token", TEST_TOKEN)
      .set("X-Forwarded-For", "198.51.100.21")
      .send({ title: "Header draft", slug: SLUG_HEADER, body: "Body via x-admin-token." });
    expect(r2.status).toBe(201);

    const r3 = await request(app)
      .post("/api/admin/desk-submit")
      .set("Cookie", `admin_token=${encodeURIComponent(TEST_TOKEN)}`)
      .set("X-Forwarded-For", "198.51.100.22")
      .send({ title: "Cookie draft", slug: SLUG_COOKIE, body: "Body via admin_token cookie." });
    expect(r3.status).toBe(201);
  });

  it("isolates admin lockout per real client IP behind trust proxy", async () => {
    for (let i = 0; i < 6; i++) {
      await request(app)
        .post("/api/admin/login")
        .set("X-Forwarded-For", "203.0.113.99")
        .send({ token: `bad-guess-${i}` });
    }
    const lockedIp = await request(app)
      .post("/api/admin/login")
      .set("X-Forwarded-For", "203.0.113.99")
      .send({ token: TEST_TOKEN });
    expect(lockedIp.status).toBe(429);

    // Different client IP behind proxy is NOT locked out
    const museGet = await request(app)
      .get("/api/admin/desk-pending")
      .set("x-admin-token", TEST_TOKEN)
      .set("X-Forwarded-For", "203.0.113.50");
    expect(museGet.status).toBe(200);
  });
});
