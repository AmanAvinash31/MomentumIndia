import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import express from "express";
import { createServer } from "node:http";
import { registerRoutes } from "../../server/routes";
import { articlesStorage, agentStorage } from "../../server/storage";

process.env.ADMIN_TOKEN = "test-admin-token-60";

let app: express.Express;
const auth = { Authorization: "Bearer test-admin-token-60" };

const SLUG_PENDING = "test-desk-pending-cricket";
const SLUG_PUBLISHED = "test-desk-direct-cricket";
const SLUG_FEEDCOPY = "test-desk-feedcopy";
const SLUG_NOPENDING = "test-desk-still-pending";

const cleanup = () => {
  for (const slug of [SLUG_PENDING, SLUG_PUBLISHED, SLUG_FEEDCOPY, SLUG_NOPENDING]) {
    try {
      const row: any = articlesStorage.get(slug);
      if (row) articlesStorage.delete(Number(row.id), "test", "admin");
    } catch {}
  }
};

beforeAll(async () => {
  cleanup();
  app = express();
  app.use(express.json({ limit: "64kb" }));
  app.use(express.urlencoded({ extended: false, limit: "64kb" }));
  const server = createServer(app);
  await registerRoutes(server, app);
});

afterAll(() => {
  cleanup();
});

describe("Desk admin — submit, pending, bulk publish, images", () => {
  it("desk-submit requires admin (401 without a token)", async () => {
    const res = await request(app).post("/api/admin/desk-submit").send({
      title: "No token draft", slug: SLUG_PENDING, body: "A written body.",
    });
    expect(res.status).toBe(401);
  });

  it("desk-submit rejects images that are not real library files", async () => {
    for (const bad of [
      "/img/does-not-exist.webp",
      "https://example.com/cricket.jpg",
      "/img/../secret.txt",
      "/img/cricket.txt",
      "cricket.webp",
    ]) {
      const res = await request(app).post("/api/admin/desk-submit").set(auth).send({
        title: "Bad image draft", slug: SLUG_PENDING, body: "A written body.", image: bad,
      });
      expect(res.status).toBe(400);
      expect(res.body.message).toContain("site library");
    }
  });

  it("desk-submit stores a pending draft with its image; desk-pending lists it", async () => {
    const res = await request(app).post("/api/admin/desk-submit").set(auth).send({
      title: "Test pending cricket story",
      slug: SLUG_PENDING,
      dek: "A test dek for the pending draft.",
      body: "This is a genuinely written test body about a cricket match, not copied from any feed.",
      image: "/img/cricket.webp",
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("pending");

    const pending = await request(app).get("/api/admin/desk-pending").set(auth);
    expect(pending.status).toBe(200);
    const row = (pending.body.drafts ?? []).find((d: any) => d.slug === SLUG_PENDING);
    expect(row).toBeDefined();
    expect(row.image).toBe("/img/cricket.webp");
    expect(row.title).toBe("Test pending cricket story");

    // A pending draft is not publicly readable and not on the Desk wire.
    const pub = await request(app).get(`/api/articles/${SLUG_PENDING}`);
    expect(pub.status).toBe(404);
    const wire = await request(app).get("/api/desk-wire");
    expect((wire.body.articles ?? []).some((a: any) => a.slug === SLUG_PENDING)).toBe(false);
  });

  it("desk-submit rejects a duplicate slug", async () => {
    const res = await request(app).post("/api/admin/desk-submit").set(auth).send({
      title: "Duplicate draft", slug: SLUG_PENDING, body: "Another body.",
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain("already exists");
  });

  it("desk-publish-bulk requires an explicit approval", async () => {
    const res = await request(app).post("/api/admin/desk-publish-bulk").set(auth).send({
      slugs: [SLUG_PENDING],
    });
    expect(res.status).toBe(400);
  });

  it("desk-publish-bulk publishes pending slugs; wire and article endpoint show the image", async () => {
    const res = await request(app).post("/api/admin/desk-publish-bulk").set(auth).send({
      slugs: [SLUG_PENDING], approved: true,
    });
    expect(res.status).toBe(200);
    expect(res.body.published).toContain(SLUG_PENDING);
    expect(res.body.rejected).toEqual([]);

    const wire = await request(app).get("/api/desk-wire");
    const row = (wire.body.articles ?? []).find((a: any) => a.slug === SLUG_PENDING);
    expect(row).toBeDefined();
    expect(row.image).toBe("/img/cricket.webp");

    const art = await request(app).get(`/api/articles/${SLUG_PENDING}`);
    expect(art.status).toBe(200);
    expect(art.body.article.title).toBe("Test pending cricket story");
    expect(art.body.article.image).toBe("/img/cricket.webp");
    expect(Array.isArray(art.body.article.paras)).toBe(true);
    expect(art.body.article.paras.length).toBeGreaterThan(0);
  });

  it("desk-publish-bulk rejects an already-published slug instead of failing the batch", async () => {
    const res = await request(app).post("/api/admin/desk-publish-bulk").set(auth).send({
      slugs: [SLUG_PENDING], approved: true,
    });
    expect(res.status).toBe(200);
    expect(res.body.published).toEqual([]);
    expect(res.body.rejected[0].slug).toBe(SLUG_PENDING);
    expect(res.body.rejected[0].reason).toContain("Not pending");
  });

  it("desk-publish accepts an optional library image", async () => {
    const res = await request(app).post("/api/admin/desk-publish").set(auth).send({
      title: "Test direct cricket story",
      slug: SLUG_PUBLISHED,
      dek: "A test dek for the direct publish.",
      body: "This is a genuinely written test body published directly, not copied from any feed.",
      image: "/img/hockey.webp",
      approved: true,
    });
    expect(res.status).toBe(201);

    const wire = await request(app).get("/api/desk-wire");
    const row = (wire.body.articles ?? []).find((a: any) => a.slug === SLUG_PUBLISHED);
    expect(row).toBeDefined();
    expect(row.image).toBe("/img/hockey.webp");
  });

  it("desk-publish-bulk rejects a body that merely copies a feed summary", async () => {
    const feedSummary = "Feed summary text for the bulk guard test, long enough to be stored as a real summary.";
    agentStorage.addNews({
      sport: "Cricket",
      title: "Bulk guard feed item with a unique title 60",
      summary: feedSummary,
      source: "Test Feed",
      url: "https://example.com/bulk-guard-60",
      published_at: new Date().toISOString(),
    } as any);

    const sub = await request(app).post("/api/admin/desk-submit").set(auth).send({
      title: "Test feed copy draft",
      slug: SLUG_FEEDCOPY,
      body: feedSummary,
    });
    expect(sub.status).toBe(201);

    const res = await request(app).post("/api/admin/desk-publish-bulk").set(auth).send({
      slugs: [SLUG_FEEDCOPY], approved: true,
    });
    expect(res.status).toBe(200);
    expect(res.body.published).toEqual([]);
    expect(res.body.rejected[0].slug).toBe(SLUG_FEEDCOPY);
    expect(res.body.rejected[0].reason).toContain("feed summary");

    // The rejected draft stays pending.
    const pending = await request(app).get("/api/admin/desk-pending").set(auth);
    expect((pending.body.drafts ?? []).some((d: any) => d.slug === SLUG_FEEDCOPY)).toBe(true);
  });

  it("desk-publish-bulk accepts ids as well as slugs", async () => {
    const sub = await request(app).post("/api/admin/desk-submit").set(auth).send({
      title: "Test id-based publish",
      slug: SLUG_NOPENDING,
      body: "A genuinely written test body for the id-based bulk publish path.",
      image: "/img/badminton.webp",
    });
    expect(sub.status).toBe(201);
    const res = await request(app).post("/api/admin/desk-publish-bulk").set(auth).send({
      ids: [sub.body.id], approved: true,
    });
    expect(res.status).toBe(200);
    expect(res.body.published).toContain(SLUG_NOPENDING);
  });
});
