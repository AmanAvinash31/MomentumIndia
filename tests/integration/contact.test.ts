import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import express from "express";
import { createServer } from "node:http";
import { registerRoutes } from "../../server/routes";
import { contact } from "../../server/storage";

const TEST_ADMIN_TOKEN = "v1415-contact-admin-token";
process.env.ADMIN_TOKEN = TEST_ADMIN_TOKEN;

let app: express.Express;
const auth = { Authorization: `Bearer ${TEST_ADMIN_TOKEN}` };

beforeAll(async () => {
  app = express();
  app.use(express.json({ limit: "64kb" }));
  app.use(express.urlencoded({ extended: false, limit: "64kb" }));
  const server = createServer(app);
  await registerRoutes(server, app);
});

describe("Contact form — POST /api/contact (v1.4.15)", () => {
  it("stores a valid message and returns a MSG ref", async () => {
    const before = contact.count();
    const res = await request(app).post("/api/contact").send({
      name: "Test Reader",
      email: "reader@example.com",
      message: "The archery dates on the events page look wrong to me.",
    });
    expect(res.status).toBe(201);
    expect(res.body.ref).toMatch(/^MSG-\d{5}$/);
    expect(contact.count()).toBe(before + 1);
  });

  it("rejects an invalid email with 400", async () => {
    const res = await request(app).post("/api/contact").send({
      name: "Test Reader", email: "not-an-email", message: "A long enough message here.",
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/email/i);
  });

  it("rejects a too-short message with 400", async () => {
    const res = await request(app).post("/api/contact").send({
      name: "Test Reader", email: "reader@example.com", message: "Hi",
    });
    expect(res.status).toBe(400);
  });

  it("honeypot: a filled website field gets a fake success and stores nothing", async () => {
    const before = contact.count();
    const res = await request(app).post("/api/contact").send({
      name: "Bot", email: "bot@example.com",
      message: "Buy cheap watches now, best prices online.",
      website: "https://spam.example",
    });
    expect(res.status).toBe(201);
    expect(contact.count()).toBe(before);
  });

  it("rate limit: more than 5 messages an hour from one email is refused", async () => {
    const email = "limit-test@example.com";
    for (let i = 0; i < 5; i++) {
      const r = await request(app).post("/api/contact").send({
        name: "Limiter", email, message: `Message number ${i} with enough text.`,
      });
      expect(r.status).toBe(201);
    }
    const res = await request(app).post("/api/contact").send({
      name: "Limiter", email, message: "One more message with enough text.",
    });
    expect(res.status).toBe(429);
  });

  it("admin Messages view lists stored messages", async () => {
    const email = "admin-view@example.com";
    const posted = await request(app).post("/api/contact").send({
      name: "Admin View", email, message: "Please show this in the admin panel.",
    });
    expect(posted.status).toBe(201);
    const res = await request(app).get("/api/admin/messages").set(auth);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.rows)).toBe(true);
    expect(res.body.rows.some((r: any) => r.email === email)).toBe(true);
  });

  it("admin overview includes the Contact messages table", async () => {
    const res = await request(app).get("/api/admin/overview").set(auth);
    expect(res.status).toBe(200);
    const messages = res.body.tables.find((t: any) => t.key === "messages");
    expect(messages).toBeDefined();
    expect(messages.label).toBe("Contact messages");
  });
});
