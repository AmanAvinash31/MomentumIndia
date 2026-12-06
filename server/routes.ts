import type { Express } from "express";
import type { Server } from "node:http";
import { storage, follows, claims, corrections, nation, admin, contact, ADMIN_TABLES, DB_PATH, articlesStorage, vitalsStorage, agentStorage, qaSets } from "./storage";
import { validateQaSet } from "./qa-sets";
import { registerLiveRoutes, startFeedPoller } from "./routes-live";
import { registerAgentRoutes } from "./routes-agent";
import { registerProviderRoutes } from "./routes-providers";
import { registerDynamicRoutes } from "./routes-dynamic";
import { registerEventsRoutes } from "./routes-events";
import { registerFanZoneRoutes } from "./routes-fanzone";
import { requireAdmin, requireManage } from "./auth";
import { generateManageToken } from "./manage-token";
import { liveEvents } from "./events";
import { publicCache } from "./cache";
import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { z } from "zod";
import { insertSubscriberSchema } from "@shared/schema";
import { fromZodError } from "zod-validation-error";
import content from "../client/src/data/content.json";

const C: any = content;

/**
 * Prefix string cells that start with = + - @ \t \r with ' to stop formula injection.
 * Applied strictly to string cells, never to numeric columns.
 */
export function sanitizeCsvCell(v: unknown): string {
  if (v === null || v === undefined) return '""';
  if (typeof v === "number") return String(v);
  let str = String(v);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export const csv = (rows: (unknown)[][]) => rows.map(r => r.map(sanitizeCsvCell).join(",")).join("\n");

/**
 * Dispatches management link to email.
 * TODO: Configure SMTP or API mailer (Resend, SES, Nodemailer) with env vars.
 * v1.4.66: the /my-momentum manage page was removed, so there is no
 * manage URL to send — the token is issued to the creating browser only
 * (see the subscribe/follow handlers), and subscribers currently have no
 * manage UI. A re-issue / manage flow is a follow-up if one is wanted.
 */
export function maybeSendManageEmail(email: string, token: string): void {
  if (process.env.SMTP_HOST || process.env.RESEND_API_KEY) {
    // v1.4.53 (M1): the manage token must never be written to logs. The
    // notice itself stays — it tells the operator the mailer is not
    // connected — but the token value is gone. `token` is kept in the
    // signature so existing callers do not change.
    void token;
    console.log(`[mailer] Notice: email sender not yet connected for ${email}.`);
  }
}

// Per-email abuse limit for public subscribe/follow creates: an attacker who
// knows someone's email must not be able to hammer that address, and a fresh
// POST must not hand out the management token for an address that already
// has a record (see subscribe/follow below).
const emailBuckets = new Map<string, number[]>();
export function emailRateOk(email: string, max = 5, windowMs = 60 * 60 * 1000): boolean {
  const now = Date.now();
  const list = (emailBuckets.get(email) ?? []).filter(ts => now - ts < windowMs);
  if (list.length >= max) { emailBuckets.set(email, list); return false; }
  list.push(now); emailBuckets.set(email, list); return true;
}
// Honeypot: a hidden "website" field that real users never fill. Bots that
// fill every field are rejected silently as if they succeeded.
export function isHoneypot(req: any): boolean {
  return typeof req.body?.website === "string" && req.body.website.trim() !== "";
}

const DATASETS: Record<string, () => (string | number)[][]> = {
  "india-olympic-editions": () => [["Year", "Host", "Athletes", "Gold", "Silver", "Bronze", "Total", "Rank"],
    ...C.OLY_HISTORY.map((r: any) => r.dnp ? [r.y, r.host, "", "", "", "", "", "Did not take part"] : r.upcoming ? [r.y, r.host, "", "", "", "", "", "Upcoming"] : [r.y, r.host, r.ath, r.g, r.s, r.b, r.g + r.s + r.b, r.rank])],
  "india-olympic-medals": () => [["Year", "Medal", "Athlete", "Sport", "Event", "Date"],
    ...C.OLY_MEDALLISTS_RAW.split("\n").map((l: string) => { const [y, m, n, sp, ev, d] = l.split("|"); return [y, ({ G: "Gold", S: "Silver", B: "Bronze" } as any)[m], n, sp, ev, d]; })],
  "india-commonwealth-editions": () => [["Year", "Host", "Gold", "Silver", "Bronze", "Total", "Rank"],
    ...C.CWG_HISTORY.map((r: any) => r.dnp ? [r.y, r.host, "", "", "", "", "Did not take part"] : r.upcoming ? [r.y, r.host, "", "", "", "", "Upcoming"] : [r.y, r.host, r.g, r.s, r.b, r.g + r.s + r.b, r.rank])],
  "asian-games-2026-medal-table": () => [["Rank", "NOC", "Nation", "Gold", "Silver", "Bronze", "Total"],
    ...C.TALLY26.map((r: any[]) => [r[0], r[1], C.NOC[r[1]]?.[0] ?? r[1], r[2], r[3], r[4], r[5]])],
  "asian-games-editions": () => [["Year", "Host", "Gold", "Silver", "Bronze", "Total", "Rank"],
    ...(C.ASIAN_HISTORY || []).map((r: any) => r.upcoming ? [r.y, r.host, "", "", "", "", "Upcoming"] : [r.y, r.host, r.g, r.s, r.b, r.g + r.s + r.b, r.rank])],
};

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // Register Sports AI Agent endpoints
  registerAgentRoutes(app);
  registerEventsRoutes(app);
  registerFanZoneRoutes(app);
  // Register Dynamic Telemetry endpoints (specific paths before parameterized wildcards)
  registerDynamicRoutes(app);
  // Register Real Data Providers endpoints
  registerProviderRoutes(app);

  app.post("/api/subscribe", async (req, res) => {
    if (isHoneypot(req)) return res.status(201).json({ email: req.body?.email ?? "", existed: false, total: 0 });
    const parsed = insertSubscriberSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: fromZodError(parsed.error).details[0]?.message ?? "Invalid request" });
    if (!emailRateOk(parsed.data.email)) return res.status(429).json({ message: "Too many requests for this email. Try again later." });
    const { subscriber, existed } = await storage.upsertSubscriber(parsed.data);
    const token = generateManageToken(subscriber.email);
    maybeSendManageEmail(subscriber.email, token);
    // Security: never hand out the manage token for an address that already
    // has a subscription. The token is only issued to the browser that
    // created the record; anyone else who knows the email cannot use a
    // fresh POST to take over (and read the WhatsApp number on) an existing
    // account. Existing owners keep the token from their original signup.
    res.status(existed ? 200 : 201).json({
      email: subscriber.email,
      existed,
      total: await storage.countSubscribers(),
      ...(existed ? {} : { manage_token: token }),
    });
  });

  // Protected by requireManage; returns identical shape whether or not email exists
  app.get("/api/subscribe/:email", requireManage, async (req, res) => {
    const email = String(req.params.email).toLowerCase();
    const s = await storage.findSubscriber(email);
    res.json({
      email,
      subscribed: !!s,
      interests: s ? JSON.parse(s.interests) : [],
      lang: s ? s.lang : "en",
    });
  });

  app.delete("/api/subscribe/:email", requireManage, async (req, res) => {
    const ok = await storage.removeSubscriber(String(req.params.email).toLowerCase());
    res.status(ok ? 200 : 404).json({ removed: ok });
  });

  /* ---------- contact form (v1.4.15) ----------
     A real form, not a mailto: link. The message is stored in the database
     and read in the admin panel's Contact messages view. No email is sent:
     there is no SMTP/mailer configured (maybeSendManageEmail above is a
     stub that only logs), so an admin replies by hand to the address the
     visitor gave, if a reply is needed. Same abuse guards as subscribe:
     honeypot field, per-email rate limit, server-side validation. */
  app.post("/api/contact", (req, res) => {
    if (isHoneypot(req)) return res.status(201).json({ id: 0, ref: "MSG-00000" });
    const parsed = z.object({
      name: z.string().trim().min(2, "Enter your name").max(80),
      email: z.string().trim().toLowerCase().email("Enter a valid email address, like name@example.com"),
      message: z.string().trim().min(10, "Tell us a little more — at least 10 characters").max(2000),
    }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: fromZodError(parsed.error).details[0]?.message ?? "Invalid request" });
    if (!emailRateOk(parsed.data.email)) return res.status(429).json({ message: "Too many messages from this email. Try again later." });
    const id = contact.add(parsed.data);
    res.status(201).json({ id, ref: `MSG-${String(id).padStart(5, "0")}` });
  });

  // Single canonical "last updated" stamp for the whole site. The ticker,
  // footer and medals pages should read this instead of the hardcoded
  // UPDATED string, so they can never disagree with each other again.
  // It is the latest successful ingest recorded in agent_logs / feed_log,
  // falling back to the newest stored news item.
  app.get("/api/site-status", async (_req, res) => {
    try {
      const lastLog: any = (agentStorage as any).lastLog?.();
      const newest = agentStorage.listNews(undefined, 1)[0];
      const candidates = [lastLog?.created, newest?.published_at, newest?.fetched_at].filter(Boolean);
      const updatedAt = candidates.length ? new Date(Math.max(...candidates.map((c: string) => new Date(c).getTime()))).toISOString() : null;
      res.json({ updated_at: updatedAt, source: lastLog?.event ?? "feed", note: "Latest successful feed ingest. Medal history itself is archival and changes only when a Games concludes." });
    } catch {
      res.json({ updated_at: null, source: "feed", note: "Ingest timestamp unavailable." });
    }
  });

  /* Server-Sent Events (SSE) live updates stream */
  app.get("/api/v1/stream", (req, res) => {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    });

    res.write("event: connected\ndata: {}\n\n");

    const listener = (payload: any) => {
      try {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      } catch {}
    };

    liveEvents.on("event", listener);

    const heartbeat = setInterval(() => {
      try {
        res.write("event: ping\ndata: {}\n\n");
      } catch {}
    }, 25000);

    req.on("close", () => {
      clearInterval(heartbeat);
      liveEvents.off("event", listener);
    });
  });

  /* /api/v1 aliases */
  app.get("/api/v1/live/:games", (req, res) => {
    res.redirect(307, `/api/live/${req.params.games}`);
  });

  app.get("/api/export/:name", (req, res) => {
    const name = String(req.params.name).replace(/\.csv$/, "");
    const make = DATASETS[name];
    if (!make) return res.status(404).json({ message: "Unknown dataset" });
    const content = csv(make());
    const hash = crypto.createHash("md5").update(content).digest("hex").slice(0, 16);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${name}.csv"`);
    res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    res.setHeader("ETag", `W/"${hash}"`);
    if (req.fresh) {
      return res.status(304).end();
    }
    res.send(content);
  });

  const Email = z.string().trim().toLowerCase().email("Enter a valid email address, like name@example.com");
  const Item = z.object({ kind: z.enum(["athlete", "sport", "games", "trials"]), key: z.string().min(1).max(80), label: z.string().min(1).max(120) });
  const err = (e: z.ZodError) => fromZodError(e).details[0]?.message ?? "Invalid request";

  app.post("/api/follow", (req, res) => {
    if (isHoneypot(req)) return res.status(201).json({ added: 0, follows: [] });
    const p = z.object({ email: Email, items: z.array(Item).min(1).max(50) }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    if (!emailRateOk(p.data.email)) return res.status(429).json({ message: "Too many requests for this email. Try again later." });
    const alreadyHad = follows.list(p.data.email).length > 0;
    const added = follows.add(p.data.email, p.data.items);
    const token = generateManageToken(p.data.email);
    maybeSendManageEmail(p.data.email, token);
    // Same rule as subscribe: no token and no full follows list for an
    // address that already had follows, so a stranger cannot take over or
    // enumerate an existing account by POSTing its email.
    res.status(201).json(alreadyHad
      ? { added, existing: true }
      : { added, follows: follows.list(p.data.email), manage_token: token });
  });

  app.post("/api/claims", (req, res) => {
    const p = z.object({
      listing: z.string().min(1).max(160), kind: z.enum(["sai", "academy"]),
      name: z.string().trim().min(2, "Enter your full name").max(80), role: z.string().trim().min(2, "Tell us your role at the centre").max(80),
      email: Email, phone: z.string().trim().regex(/^[+\d][\d\s-]{7,15}$/, "Enter a phone number with area code, like 011 2338 3336"),
      fees: z.string().max(200).optional().nullable(), coaches: z.string().max(400).optional().nullable(),
      website: z.string().max(200).optional().nullable(), notes: z.string().max(800).optional().nullable(),
    }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const d = p.data;
    const id = claims.add({ listing: d.listing, kind: d.kind, name: d.name, role: d.role, email: d.email, phone: d.phone, fees: d.fees ?? null, coaches: d.coaches ?? null, website: d.website ?? null, notes: d.notes ?? null });
    res.status(201).json({ id, ref: `MI-${String(id).padStart(5, "0")}`, total: claims.count() });
  });
  app.post("/api/corrections", (req, res) => {
    const p = z.object({ page: z.string().trim().min(2, "Tell us which page").max(160), detail: z.string().trim().min(10, "Describe the error in a sentence or two").max(2000),
      source: z.string().trim().max(400).optional().nullable(), email: Email }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const id = corrections.add({ page: p.data.page, detail: p.data.detail, source: p.data.source || null, email: p.data.email });
    res.status(201).json({ id, ref: `MC-${String(id).padStart(5, "0")}` });
  });

  /* ---------- sporting nation ---------- */
  const T = (min: number, max: number, msg: string) => z.string().trim().min(min, msg).max(max);
  const opt = (max: number) => z.string().trim().max(max).optional().nullable().transform(v => v || null);
  const AGE = z.enum(["Under 12", "12–14", "15–17", "18–21", "22+"]);
  app.get("/api/nation/summary", (_req, res) => res.json(nation.summary()));
  app.post("/api/nation/pledge", (req, res) => {
    const p = z.object({ role: z.enum(["parent", "school", "community", "company", "fan"]), actions: z.array(z.string().max(160)).min(1, "Tick at least one action to pledge").max(12), state: opt(60) }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const id = nation.pledge(p.data.role, p.data.actions, p.data.state);
    res.status(201).json({ id, summary: nation.summary().pledges });
  });
  app.post("/api/nation/nominate", (req, res) => {
    const p = z.object({
      athlete: T(2, 80, "Enter the athlete's name"), sport: T(2, 60, "Which sport?"), district: T(2, 60, "Enter the district or town"), state: T(2, 60, "Pick a state"),
      age_band: AGE, achievement: T(20, 600, "Tell us what they have achieved, in at least a sentence"), link: opt(300),
      nominator: T(2, 80, "Enter your name"), email: Email, consent: z.literal(true, { message: "Confirm the athlete, or a parent if under 18, agrees to be featured" }),
    }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const { consent, ...d } = p.data;
    const id = nation.nominate(d as any);
    res.status(201).json({ id, ref: `MS-${String(id).padStart(5, "0")}` });
  });
  app.post("/api/nation/competitions", (req, res) => {
    const p = z.object({
      name: T(4, 120, "Give the event a name"), sport: T(2, 60, "Which sport?"), city: T(2, 60, "Enter the town or city"), state: T(2, 60, "Pick a state"),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date").refine(d => new Date(d) >= new Date(Date.now() - 864e5), "The date must be today or later"),
      ages: T(2, 60, "Who can enter? For example, Under 14 boys and girls"), level: z.enum(["Village or block", "District", "State", "Open"]),
      link: opt(300), email: Email,
    }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const id = nation.addCompetition(p.data as any);
    res.status(201).json({ id, ref: `MT-${String(id).padStart(5, "0")}` });
  });
  app.post("/api/nation/requests", (req, res) => {
    const p = z.object({
      sport: T(2, 60, "Which sport?"), state: T(2, 60, "Pick a state"), age_band: AGE, level: z.enum(["District", "State", "National", "International"]),
      need: z.enum(["Equipment and kit", "Coaching fees", "Travel to competitions", "Nutrition and physio", "Full season support"]),
      amount: z.coerce.number().int().min(5000, "Ask for at least ₹5,000").max(1000000, "Keep requests under ₹10 lakh"),
      story: T(30, 800, "Describe recent results and what the money would change, in a few sentences"),
      name: T(2, 80, "Enter the athlete's or parent's name"), email: Email, phone: z.string().trim().regex(/^(\+?91)?[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number"),
      guardian: z.boolean().optional(),
    }).safeParse({ ...req.body, phone: typeof req.body?.phone === "string" ? req.body.phone.replace(/[\s-]/g, "") : req.body?.phone });
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    if (["Under 12", "12–14", "15–17"].includes(p.data.age_band) && !p.data.guardian) return res.status(400).json({ message: "A parent or guardian must submit requests for athletes under 18" });
    const { guardian, ...d } = p.data;
    const id = nation.addRequest(d as any);
    res.status(201).json({ id, ref: `MR-${String(id).padStart(5, "0")}` });
  });
  app.post("/api/nation/offers", (req, res) => {
    const p = z.object({
      org: T(2, 120, "Enter your name or organisation"), kind: z.enum(["Individual", "Company", "Foundation or trust", "Club or alumni group"]),
      budget: z.enum(["Under ₹25,000", "₹25,000 to ₹1.2 lakh", "₹1.2 lakh to ₹6.28 lakh", "Over ₹6.28 lakh"]),
      sports: z.string().trim().max(200).default("Any"), states: z.string().trim().max(200).default("Any"),
      request_id: z.number().int().positive().optional().nullable(), contact: T(2, 80, "Who should we speak to?"), email: Email, csr: z.boolean().default(false),
    }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    if (p.data.request_id && !nation.requestExists(p.data.request_id)) return res.status(404).json({ message: "That request is no longer open" });
    const id = nation.addOffer({ ...p.data, request_id: p.data.request_id ?? null, csr: p.data.csr ? 1 : 0 } as any);
    res.status(201).json({ id, ref: `MB-${String(id).padStart(5, "0")}` });
  });

  /* ---------- Desk helpers ----------
     shapeDbArticle: the public shape of a DB article — paras as an array
     (stored as JSON text, falling back to splitting the body on blank
     lines), plus the library image when one was chosen.
     normText: the same normalisation the publish guard uses to tell a
     genuinely written body apart from a copied feed summary/headline.
     isLibraryImage: an image is only valid when it is a real file inside
     client/public/img — no uploads, no external URLs, no traversal. */
  const shapeDbArticle = (art: any) => {
    let paras: string[] = [];
    try {
      const parsed = typeof art.paras === "string" ? JSON.parse(art.paras || "[]") : art.paras;
      if (Array.isArray(parsed)) paras = parsed.filter((p: any) => typeof p === "string" && p.trim());
    } catch {}
    if (!paras.length && typeof art.body === "string" && art.body.trim()) {
      paras = art.body.split(/\n\s*\n/).map((p: string) => p.trim()).filter(Boolean);
    }
    return {
      slug: art.slug,
      g: art.g ?? "asian",
      title: art.title,
      dek: art.dek ?? "",
      body: art.body ?? "",
      paras,
      author: art.author ?? "Momentum India Desk",
      image: art.image ?? null,
      published_at: art.published_at ?? null,
    };
  };
  const normText = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const LIBRARY_IMG_DIR = path.resolve(process.cwd(), "client/public/img");
  const isLibraryImage = (value: unknown): value is string => {
    if (typeof value !== "string" || !value.startsWith("/img/")) return false;
    if (value.includes("..") || value.includes("\\") || value.includes("\0")) return false;
    if (!/\.(webp|jpg|jpeg|png)$/i.test(value)) return false;
    const resolved = path.resolve(process.cwd(), "client/public", value.slice(1));
    return resolved.startsWith(LIBRARY_IMG_DIR + path.sep) && fs.existsSync(resolved);
  };

  /* ---------- articles ---------- */

  app.get("/api/articles/:slug", publicCache(10, 30), (req, res) => {
    const slug = String(req.params.slug);
    try {
      const art: any = articlesStorage.get(slug);
      // Only published articles are publicly readable: a pending draft must
      // never leak through this route, even if its slug is guessed.
      if (art && art.status === "published") return res.json({ article: shapeDbArticle(art) });
    } catch {}
    const staticArt = (C.ARTICLES ?? []).find((a: any) => a.slug === slug);
    if (staticArt) return res.json({ article: staticArt });
    res.status(404).json({ message: "Article not found" });
  });

  /* ---------- Momentum India Desk wire (own news only) ----------
     Public: published Desk articles only, internal fields only — no
     external URL, no feed text, no "RSS" wording anywhere. External
     feed material is draft material only and is never published here. */
  app.get("/api/desk-wire", publicCache(10, 30), (_req, res) => {
    try {
      const rows = articlesStorage.list("published", 50);
      res.json({
        articles: rows.map((a: any) => ({
          title: a.title,
          excerpt: a.dek ?? "",
          slug: a.slug,
          g: a.g ?? "asian",
          image: a.image ?? null,
          published_at: a.published_at,
          byline: "Momentum India Desk",
        })),
      });
    } catch {
      res.json({ articles: [] });
    }
  });

  /* ---------- Desk draft inbox + publish guard (admin only) ----------
     Drafts are recent agent_news feed items, shown to the editor only
     (no URL is returned, so the inbox cannot become an outbound link).
     PUBLISH GUARD: an item publishes only with a written body, a title,
     a slug, and an explicit approval flag; a body that merely copies
     the feed summary or headline is rejected. No auto-publish, no
     automated summarisation. The publisher is credited as plain text
     at the end of the body — never as a link. */
  app.get("/api/admin/desk-drafts", requireAdmin, (_req, res) => {
    try {
      const drafts = agentStorage.listNews(undefined, 30).map((n: any) => ({
        id: n.id,
        sport: n.sport,
        title: n.title,
        summary: n.summary,
        source: n.source,
        published_at: n.published_at,
      }));
      res.json({ drafts });
    } catch {
      res.json({ drafts: [] });
    }
  });

  app.post("/api/admin/desk-publish", requireAdmin, (req, res) => {
    const schema = z.object({
      draftId: z.number().int().positive().optional(),
      title: z.string().min(3).max(200),
      slug: z.string().min(3).max(120).regex(/^[a-z0-9-]+$/),
      dek: z.string().max(500).default(""),
      body: z.string().min(1),
      image: z.string().max(200).optional(),
      g: z.string().max(20).regex(/^[a-z0-9-]+$/).optional(),
      source_name: z.string().max(80).optional(),
      approved: z.literal(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Publishing requires a written body, a title, a slug and an explicit editor approval." });
    }
    const { draftId, title, slug, dek, body, image, g, source_name } = parsed.data;
    if (image !== undefined && !isLibraryImage(image)) {
      return res.status(400).json({ message: "Choose an image from the site library (/img/…). External images and uploads are not accepted." });
    }
    const cleanBody = body.trim();
    if (!cleanBody) {
      return res.status(400).json({ message: "Publishing requires a written body." });
    }
    if (draftId) {
      const draft = agentStorage.listNews(undefined, 500).find((n: any) => n.id === draftId);
      if (!draft) return res.status(404).json({ message: "Draft not found." });
      if (normText(cleanBody) === normText(draft.summary ?? "") || normText(cleanBody) === normText(draft.title)) {
        return res.status(400).json({ message: "Write a genuinely new body — the feed summary or headline cannot be published as the article." });
      }
    }
    if (articlesStorage.get(slug)) {
      return res.status(400).json({ message: "That slug already exists." });
    }
    const finalBody = source_name?.trim() ? `${cleanBody}\n\nSource: ${source_name.trim()}.` : cleanBody;
    const id = articlesStorage.create(
      { slug, title, dek, body: finalBody, author: "Momentum India Desk", status: "published", image: image ?? null, g },
      req.adminActor?.username,
      req.adminActor?.role,
    );
    res.status(201).json({ id, slug });
  });

  /* ---------- Desk pending drafts + bulk publish (admin only) ----------
     desk-submit pushes a draft in as "pending" — nothing here publishes.
     desk-pending lists the drafts awaiting approval, with their images.
     desk-publish-bulk publishes a list of pending slugs/ids through the
     same guard as desk-publish: a written body, an explicit approval, and
     a body that merely copies a recent feed summary or headline is
     rejected per item instead of failing the whole batch. */
  app.post("/api/admin/desk-submit", requireAdmin, (req, res) => {
    const schema = z.object({
      title: z.string().min(3).max(200),
      slug: z.string().min(3).max(120).regex(/^[a-z0-9-]+$/),
      dek: z.string().max(500).default(""),
      body: z.string().min(1),
      image: z.string().max(200).optional(),
      g: z.string().max(20).regex(/^[a-z0-9-]+$/).optional(),
      source_name: z.string().max(80).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "A pending draft needs a title, a slug and a written body." });
    }
    const { title, slug, dek, body, image, g, source_name } = parsed.data;
    if (image !== undefined && !isLibraryImage(image)) {
      return res.status(400).json({ message: "Choose an image from the site library (/img/…). External images and uploads are not accepted." });
    }
    const cleanBody = body.trim();
    if (!cleanBody) {
      return res.status(400).json({ message: "A pending draft needs a written body." });
    }
    if (articlesStorage.get(slug)) {
      return res.status(400).json({ message: "That slug already exists." });
    }
    const finalBody = source_name?.trim() ? `${cleanBody}\n\nSource: ${source_name.trim()}.` : cleanBody;
    const id = articlesStorage.create(
      { slug, title, dek, body: finalBody, author: "Momentum India Desk", status: "pending", image: image ?? null, g },
      req.adminActor?.username,
      req.adminActor?.role,
    );
    res.status(201).json({ id, slug, status: "pending" });
  });

  app.get("/api/admin/desk-pending", requireAdmin, (_req, res) => {
    try {
      const rows = articlesStorage.list("pending", 50);
      res.json({
        drafts: rows.map((a: any) => ({
          id: a.id,
          slug: a.slug,
          title: a.title,
          dek: a.dek ?? "",
          image: a.image ?? null,
          updated_at: a.updated_at,
        })),
      });
    } catch {
      res.json({ drafts: [] });
    }
  });

  /* ---------- Sports Desk Q&A weekly set (v1.4.142) ----------
     The FAQ page reads the active set from GET /api/qa-weekly and
     falls back to the code-seeded set in client/src/data/qa-weekly.ts
     when the table is empty (a Render free-tier restart wipes the DB,
     so the page must never go blank). POST /api/admin/qa-submit is
     the panel route: an approved weekly set replaces the active one
     wholesale, exactly like desk-submit pushes a news draft. No admin
     UI form in this patch — sets are pushed from chat with the admin
     token, the same way news is. */
  app.get("/api/qa-weekly", (_req, res) => {
    try {
      const set = qaSets.getActive();
      if (!set) return res.status(404).json({ message: "No Q&A set stored yet." });
      res.json(set);
    } catch {
      res.status(404).json({ message: "No Q&A set stored yet." });
    }
  });

  app.post("/api/admin/qa-submit", requireAdmin, (req, res) => {
    const parsed = validateQaSet(req.body);
    if (!parsed.ok) {
      return res.status(400).json({ message: parsed.error });
    }
    const weekOf = qaSets.replace(parsed.set, req.adminActor?.username, req.adminActor?.role);
    res.status(201).json({ weekOf, count: parsed.set.questions.length });
  });

  app.post("/api/admin/desk-publish-bulk", requireAdmin, (req, res) => {
    const schema = z.object({
      slugs: z.array(z.string().min(3).max(120).regex(/^[a-z0-9-]+$/)).min(1).max(50).optional(),
      ids: z.array(z.number().int().positive()).min(1).max(50).optional(),
      approved: z.literal(true),
    }).refine(d => (d.slugs?.length ?? 0) + (d.ids?.length ?? 0) > 0, { message: "Provide slugs or ids to publish." });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Bulk publishing needs a list of pending slugs or ids and an explicit editor approval." });
    }
    const { slugs = [], ids = [] } = parsed.data;
    const feedTexts = new Set<string>();
    try {
      for (const n of agentStorage.listNews(undefined, 500)) {
        if (n.summary) feedTexts.add(normText(n.summary));
        if (n.title) feedTexts.add(normText(n.title));
      }
    } catch {}
    const seen = new Set<number>();
    const published: string[] = [];
    const rejected: { slug: string; reason: string }[] = [];
    const publishOne = (art: any, label: string) => {
      if (!art) { rejected.push({ slug: label, reason: "Not found." }); return; }
      if (seen.has(Number(art.id))) return;
      seen.add(Number(art.id));
      if (art.status !== "pending") { rejected.push({ slug: art.slug, reason: `Not pending (status: ${art.status}).` }); return; }
      const cleanBody = String(art.body ?? "").trim();
      if (!cleanBody) { rejected.push({ slug: art.slug, reason: "No written body." }); return; }
      if (feedTexts.has(normText(cleanBody))) { rejected.push({ slug: art.slug, reason: "Body merely copies a feed summary or headline." }); return; }
      articlesStorage.update(Number(art.id), { status: "published", published_at: new Date().toISOString() }, req.adminActor?.username, req.adminActor?.role);
      published.push(art.slug);
    };
    for (const slug of slugs) publishOne(articlesStorage.get(slug), slug);
    for (const id of ids) publishOne(articlesStorage.getById(id), String(id));
    res.json({ published, rejected });
  });

  /* ---------- IndexNow (Bing) — manual submit only (v1.4.123) ----------
     The IndexNow key file lives at the site root (client/public/<key>.txt,
     copied to dist/public by the build and served by the normal static
     middleware) so Bing can verify ownership at
     https://themomentumindia.com/<key>.txt. This endpoint only submits a
     list of on-host URLs to IndexNow when an admin calls it by hand.
     Nothing auto-submits: no hook on publish, no boot job, no cron, no
     feed job. No submission state is stored anywhere (the site runs on
     Render free tier with no persistent disk, so anything that must
     survive a deploy has to live in code — the key file does). */
  const INDEXNOW_KEY = "b8f0f8db2cf1406594504f3626ed8c47";
  const INDEXNOW_HOST = "themomentumindia.com";
  const INDEXNOW_KEY_LOCATION = `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`;
  const INDEXNOW_API = "https://api.indexnow.org/IndexNow";
  const INDEXNOW_MAX_URLS = 1000;

  app.post("/api/admin/indexnow-submit", requireAdmin, async (req, res) => {
    const schema = z.object({
      urls: z.array(z.string().min(1).max(2048)).min(1).max(INDEXNOW_MAX_URLS),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: `Provide a non-empty urls list (max ${INDEXNOW_MAX_URLS} URLs).` });
    }
    const submitted: string[] = [];
    for (const raw of parsed.data.urls) {
      let u: URL;
      try {
        u = new URL(raw);
      } catch {
        return res.status(400).json({ message: `Not a valid URL: ${raw}` });
      }
      if (u.protocol !== "https:") {
        return res.status(400).json({ message: `Only https URLs may be submitted: ${raw}` });
      }
      const host = u.hostname.toLowerCase();
      if (host !== INDEXNOW_HOST && host !== `www.${INDEXNOW_HOST}`) {
        return res.status(400).json({ message: `Only ${INDEXNOW_HOST} URLs may be submitted: ${raw}` });
      }
      // Normalize www to the canonical non-www host.
      u.hostname = INDEXNOW_HOST;
      submitted.push(u.toString());
    }
    try {
      const r = await fetch(INDEXNOW_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host: INDEXNOW_HOST,
          key: INDEXNOW_KEY,
          keyLocation: INDEXNOW_KEY_LOCATION,
          urlList: submitted,
        }),
      });
      return res.json({ status: r.status, submitted: submitted.length });
    } catch {
      return res.status(502).json({ message: "IndexNow could not be reached.", submitted: submitted.length });
    }
  });

  /* v1.4.182 — one call submits EVERY sitemap URL (core + athletes,
     ~4,300) to IndexNow in batches, so Bing gets the whole site at once
     instead of 1,000 hand-typed URLs. Still manual: admin only, no
     cron, no boot job. Optional body { scope: "core" | "athletes" | "all" }. */
  app.post("/api/admin/indexnow-submit-all", requireAdmin, async (req, res) => {
    const scope = ["core", "athletes", "all"].includes(req.body?.scope) ? req.body.scope : "all";
    const { collectSitemapEntries } = await import("./seo");
    const { core, athletes } = collectSitemapEntries();
    const rows = scope === "core" ? core : scope === "athletes" ? athletes : [...core, ...athletes];
    const urls = rows.map(e => `https://${INDEXNOW_HOST}${e.path}`);
    const BATCH = 1000;
    const statuses: number[] = [];
    try {
      for (let i = 0; i < urls.length; i += BATCH) {
        const r = await fetch(INDEXNOW_API, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ host: INDEXNOW_HOST, key: INDEXNOW_KEY, keyLocation: INDEXNOW_KEY_LOCATION, urlList: urls.slice(i, i + BATCH) }),
        });
        statuses.push(r.status);
      }
      return res.json({ scope, submitted: urls.length, batches: statuses.length, statuses });
    } catch {
      return res.status(502).json({ message: "IndexNow could not be reached.", scope, batches: statuses.length, statuses });
    }
  });

  /* ---------- web vitals beaconing ---------- */
  const vitalsSchema = z.object({
    name: z.enum(["CLS", "FID", "LCP", "FCP", "TTFB", "INP"]),
    value: z.number().min(0).max(100000),
    rating: z.enum(["good", "needs-improvement", "poor"]),
    path: z.string().max(255).default("/"),
  });
  app.post("/api/vitals", (req, res) => {
    // Vitals was exempt from the /api rate limiter, so it could be spammed
    // to poison the performance table. Cap it per IP (60/hour) here.
    const vip = req.ip ?? req.socket.remoteAddress ?? "?";
    if (!emailRateOk(`vitals:${vip}`, 60, 60 * 60 * 1000)) return res.status(429).json({ message: "Too many vitals reports." });
    let body = req.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch {}
    }
    const p = vitalsSchema.safeParse(body);
    if (!p.success) return res.status(400).json({ message: "Invalid vitals payload" });
    const id = vitalsStorage.record({
      ...p.data,
      user_agent: req.headers["user-agent"] ? String(req.headers["user-agent"]).slice(0, 200) : undefined,
    });
    res.status(201).json({ ok: true, id });
  });

  /* ---------- admin (moderation) ---------- */
  const tableKey = (req: any, res: any) => { const k = String(req.params.table); if (!ADMIN_TABLES[k]) { res.status(404).json({ message: "Unknown table" }); return null; } return k; };
  app.get("/api/admin/overview", requireAdmin, (_req, res) => res.json({ tables: admin.overview(), db: DB_PATH }));
  app.get("/api/admin/audit-logs", requireAdmin, (req, res) => {
    const limit = typeof req.query.limit === "string" ? Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500) : 100;
    res.json({ logs: admin.auditLogs(limit) });
  });
  app.get("/api/admin/:table", requireAdmin, (req, res) => {
    const k = tableKey(req, res); if (!k) return;
    const includeDeleted = req.query.include_deleted === "true";
    res.json({ rows: admin.list(k, typeof req.query.status === "string" ? req.query.status : undefined, 200, includeDeleted) });
  });
  app.post("/api/admin/:table/:id/status", requireAdmin, (req, res) => {
    const k = tableKey(req, res); if (!k) return;
    const st = String(req.body?.status ?? "");
    if (!ADMIN_TABLES[k].statuses.includes(st)) return res.status(400).json({ message: `Status must be one of: ${ADMIN_TABLES[k].statuses.join(", ") || "none"}` });
    res.json({ ok: admin.setStatus(k, Number(req.params.id), st, req.adminActor?.username, req.adminActor?.role) });
  });
  app.delete("/api/admin/:table/:id", requireAdmin, (req, res) => {
    const k = tableKey(req, res); if (!k) return;
    res.json({ ok: admin.remove(k, Number(req.params.id), req.adminActor?.username, req.adminActor?.role) });
  });
  app.get("/api/admin/export/:table", requireAdmin, (req, res) => {
    const k = tableKey(req, res); if (!k) return;
    const rows = admin.all(k); const head = rows[0] ? Object.keys(rows[0]) : ["id"];
    res.setHeader("Content-Type", "text/csv; charset=utf-8"); res.setHeader("Content-Disposition", `attachment; filename="${k}.csv"`);
    res.send(csv([head, ...rows.map(r => head.map(h => r[h]))]));
  });
  app.get("/api/admin-backup", requireAdmin, async (_req, res) => {
    const dest = path.join(os.tmpdir(), `momentum-backup-${Date.now()}.db`);
    await admin.backup(dest);
    res.download(dest, `momentum-india-${new Date().toISOString().slice(0, 10)}.db`, () => fs.rm(dest, () => {}));
  });

  registerLiveRoutes(app, requireAdmin);
  startFeedPoller();
  return httpServer;
}
