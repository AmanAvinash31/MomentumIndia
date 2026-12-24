/**
 * Misc public routes (v1.4.185 §2.7 / B3).
 *
 * Split out of server/routes.ts: the site-status stamp, the SSE
 * live stream (now capped — §1.4), the /api/v1 alias, the dataset
 * CSV exports (now throttled — §1.7), the web-vitals beacon, and
 * the public data-quality summary (§5.2 / B7).
 */
import type { Express } from "express";
import { agentStorage, vitalsStorage, ingestMeta, sqlite } from "./storage";
import { eventsStorage } from "./events-storage";
import { liveEvents } from "./events";
import { publicCache } from "./cache";
import { csv } from "./csv";
import { exportThrottle } from "./throttle";
import { summariseQuality } from "./data-quality";
import { emailRateOk } from "./routes-public";
import { FEATURE_FLAGS } from "../shared/feature-flags";
import { cspEnabled } from "./csp";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import content from "../client/src/data/content.json";

const C: any = content;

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

/* ---------- SSE caps (§1.4) ----------
   500 concurrent streams total, 3 per IP. A connection that is
   refused gets a plain 503/429 JSON body (never a hung stream).
   Counts are decremented on close, guarded against double-close. */
export const SSE_MAX_TOTAL = 500;
export const SSE_MAX_PER_IP = 3;
const ssePerIp = new Map<string, number>();
let sseTotal = 0;

// Prune the shared export throttle on the same 60-second pattern
// as the other limiters (never once at boot — the v1.4.183 defect).
setInterval(() => exportThrottle.prune(), 60 * 1000).unref();

function exportAllowed(req: any, res: any): boolean {
  const ip = req.ip ?? req.socket.remoteAddress ?? "?";
  if (!exportThrottle.allow(ip)) {
    res.setHeader("Retry-After", "600");
    res.status(429).json({ message: "Too many exports from your connection. Try again in a few minutes." });
    return false;
  }
  return true;
}

export function registerMiscRoutes(app: Express): void {
  app.post("/api/translate", async (req, res) => {
    const texts = Array.isArray(req.body?.texts)
      ? req.body.texts.map((text: unknown) => typeof text === "string" ? text.trim().slice(0, 4000) : "").filter(Boolean).slice(0, 80)
      : [];
    const target = req.body?.target;
    if (!texts.length || !["en", "hi"].includes(target)) {
      return res.status(400).json({ message: "Provide text and a valid target language." });
    }
    const endpoint = process.env.LIBRETRANSLATE_URL || "https://libretranslate.com/translate";
    try {
      const translations = await Promise.all(texts.map(async (text: string) => {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            q: text,
            source: "en",
            target,
            format: "text",
            ...(process.env.LIBRETRANSLATE_API_KEY ? { api_key: process.env.LIBRETRANSLATE_API_KEY } : {}),
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error(`Translation returned ${response.status}`);
        const data = await response.json() as { translatedText?: string };
        return data.translatedText || text;
      }));
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.json({ translations });
    } catch (error) {
      res.status(503).json({ message: "Translation is temporarily unavailable.", detail: String(error) });
    }
  });

  // Single canonical "last updated" stamp for the whole site. The ticker,
  // footer and medals pages should read this instead of the hardcoded
  // UPDATED string, so they can never disagree with each other again.
  // v1.4.185 §5.1b: the stamp is now the real ingest time
  // (ingestMeta.lastIngestAt — the newest ingested_at across the
  // ingest tables), not a request-time value.
  app.get("/api/site-status", async (_req, res) => {
    try {
      const updatedAt = ingestMeta.lastIngestAt();
      const lastLog: any = (agentStorage as any).lastLog?.();
      res.json({
        updated_at: updatedAt,
        source: lastLog?.event ?? "feed",
        note: "Latest successful feed ingest. Medal history itself is archival and changes only when a Games concludes.",
        /* v1.4.189: feature flags (CTO review §3) — the one place
           the client reads them. The static module is the default;
           cspNonce reports the RUNTIME value: the nonce is honoured
           behind CSP_NONCE=on exactly as 185 built it (server/csp.ts
           — cspMiddleware + withNonce in static.ts), so when the env
           flag is on, the served behaviour and this flag agree.
           emailBriefing / whatsappAlerts stay false: no mailer
           exists (A8, held) — the flags must never imply otherwise. */
        featureFlags: { ...FEATURE_FLAGS, cspNonce: cspEnabled() },
      });
    } catch {
      res.json({ updated_at: null, source: "feed", note: "Ingest timestamp unavailable.", featureFlags: { ...FEATURE_FLAGS, cspNonce: cspEnabled() } });
    }
  });

  /* Server-Sent Events (SSE) live updates stream — capped (§1.4). */
  app.get("/api/v1/stream", (req, res) => {
    const ip = req.ip ?? req.socket.remoteAddress ?? "?";
    if (sseTotal >= SSE_MAX_TOTAL) {
      return res.status(503).json({ message: "Live stream is full right now. Try again shortly." });
    }
    if ((ssePerIp.get(ip) ?? 0) >= SSE_MAX_PER_IP) {
      return res.status(429).json({ message: "Too many live streams from your connection." });
    }
    sseTotal += 1;
    ssePerIp.set(ip, (ssePerIp.get(ip) ?? 0) + 1);
    let closed = false;
    const release = () => {
      if (closed) return;
      closed = true;
      sseTotal = Math.max(0, sseTotal - 1);
      const n = (ssePerIp.get(ip) ?? 1) - 1;
      if (n <= 0) ssePerIp.delete(ip);
      else ssePerIp.set(ip, n);
    };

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
      release();
    });
  });

  /* /api/v1 aliases */
  app.get("/api/v1/live/:games", (req, res) => {
    res.redirect(307, `/api/live/${req.params.games}`);
  });

  app.get("/api/export/:name", (req, res) => {
    if (!exportAllowed(req, res)) return;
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

  /* ---------- data-quality summary (§5.2 / B7, public) ----------
     Completeness coverage for events, medals, broadcast and
     athletes — computed live from the tables, never hardcoded.
     No personal data: counts and field coverage only. */
  app.get("/api/data-quality", publicCache(10, 30), (_req, res) => {
    try {
      const events = eventsStorage.list();
      const medals = sqlite.prepare("SELECT games_type, year, gold, silver, bronze, total FROM medal_editions").all();
      const broadcast = sqlite.prepare("SELECT event_title, sport, channel, stream_app, stream_url, start_time_ist, end_time_ist, source FROM broadcast_schedule").all();
      let athletes: Record<string, unknown>[] = [];
      try {
        const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "client/src/data/athletes-all.json"), "utf8"));
        const rows = Array.isArray(raw) ? raw : raw.rows ?? [];
        athletes = rows as Record<string, unknown>[];
      } catch {
        athletes = [];
      }
      res.json(summariseQuality({ events: events.items as any, medals, broadcast, athletes }));
    } catch {
      res.status(500).json({ message: "Data-quality report unavailable." });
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
}
