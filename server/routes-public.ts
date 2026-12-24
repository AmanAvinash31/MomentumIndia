/**
 * Public write routes (v1.4.185 §2.7 / B3).
 *
 * Split out of server/routes.ts: subscribe / follow, contact,
 * claims, corrections and the sporting-nation endpoints. The abuse
 * guards (honeypot, per-email rate limit, manage-token mailer stub)
 * live here too — routes-misc.ts imports emailRateOk from here.
 */
import type { Express } from "express";
import { storage, follows, claims, corrections, nation, contact } from "./storage";
import { requireManage } from "./auth";
import { generateManageToken } from "./manage-token";
import { z } from "zod";
import { insertSubscriberSchema } from "@shared/schema";
import { fromZodError } from "zod-validation-error";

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

const Email = z.string().trim().toLowerCase().email("Enter a valid email address, like name@example.com");
const Item = z.object({ kind: z.enum(["athlete", "sport", "games", "trials"]), key: z.string().min(1).max(80), label: z.string().min(1).max(120) });
const err = (e: z.ZodError) => fromZodError(e).details[0]?.message ?? "Invalid request";

export function registerPublicRoutes(app: Express): void {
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
      source: z.string().trim().max(400).optional().nullable(), email: Email,
      /* v1.4.188 §188.10 (H): optional target type from the spec's
         enum; defaults to "page" so the 185 shape is unchanged for
         existing callers. */
      target_type: z.enum(["article", "athlete", "event", "fixture", "medal", "page", "other"]).optional() }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ message: err(p.error) });
    const id = corrections.add({ page: p.data.page, detail: p.data.detail, source: p.data.source || null, email: p.data.email, target_type: p.data.target_type ?? "page" });
    res.status(201).json({ id, ref: `MC-${String(id).padStart(5, "0")}` });
  });

  /* ---------- public corrections log (v1.4.185 §3.5 / B10) ----------
     Resolved reports only, never the reporter's email (see
     corrections.listPublic in storage.ts). The page is
     /about/corrections. */
  app.get("/api/corrections", (_req, res) => {
    try {
      res.json({ corrections: corrections.listPublic(100) });
    } catch {
      res.json({ corrections: [] });
    }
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
}
