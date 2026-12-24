import type { Express } from "express";
import { sportsAgent, LISTED_SPORTS, getFeedStatusList, isMixedSportHeadline } from "./sports-agent";
import { agentStorage } from "./storage";
import { requireAdmin } from "./auth";
import { cache, publicCache } from "./cache";
import { feedRowProvenance } from "../shared/provenance";
import { indexNowUrl, notifyIndexNow } from "./indexnow";
import { z } from "zod";

export const Limit = (def: number, max: number) =>
  z.coerce.number().int().catch(def).transform(n => Math.min(Math.max(n, 1), max));

const SafeQueryString = (max = 60) =>
  z.string().max(max).refine(val => !val.includes("\0") && !/%00/i.test(val), {
    message: "Invalid characters in query parameter",
  });

const NewsQuerySchema = z.object({
  sport: SafeQueryString(60).optional(),
  limit: Limit(50, 100),
  cursor: z.coerce.number().int().positive().optional(),
});

const ResultsQuerySchema = z.object({
  sport: SafeQueryString(60).optional(),
  date_ist: SafeQueryString(20).optional(),
  date: SafeQueryString(20).optional(),
  // v1.4.85: cap raised 200 → 500. The event cards / event-detail page
  // match completed events against this feed, and the feed passed 200
  // rows on 22 Nov 2026 — the 200-row window cut the 17-Oct rows out of
  // v-229's result section, leaving only the 29-Oct row where the
  // approved preview shows two. No other caller asks for >200 (the
  // LatestScoresStrip asks for 20), so nothing else changes behaviour.
  limit: Limit(100, 500),
  cursor: z.coerce.number().int().positive().optional(),
});

export function registerAgentRoutes(app: Express) {
  sportsAgent.init();

  /* GET /api/agent/health - detailed diagnostics endpoint (admin-only) */
  app.get("/api/agent/health", requireAdmin, (_req, res) => {
    const news = agentStorage.listNews(undefined, 500);
    let directPublisherCount = 0;
    let googleRedirectCount = 0;

    for (const n of news) {
      if (!n.url) continue;
      if (n.url.includes("news.google.com")) {
        googleRedirectCount++;
      } else {
        directPublisherCount++;
      }
    }

    const perSportCounts: Record<string, number> = {};
    for (const sp of LISTED_SPORTS) {
      perSportCounts[sp] = agentStorage.countResults(sp);
    }

    const feeds = getFeedStatusList();
    const perFeedStatus: Record<string, any> = {};
    for (const f of feeds) {
      perFeedStatus[f.name || f.url] = {
        url: f.url,
        lastStatus: f.lastStatus,
        itemCount: f.itemCount,
        consecutiveFailures: f.consecutiveFailures,
        isStale: f.isStale,
        lastFetchTime: f.lastFetchTime,
        error: f.error,
      };
    }

    const stats = agentStorage.stats();

    res.json({
      status: "ok",
      lastNewsFetchTime: sportsAgent.lastNewsFetchTime,
      lastResultsFetchTime: sportsAgent.lastResultsFetchTime,
      totalNewsStored: stats.totalNews,
      totalResultsStored: stats.totalResults,
      newestArticleTime: stats.newestArticleTime,
      newestResultTime: stats.newestResultTime,
      directPublisherCount,
      googleRedirectCount,
      perFeedStatus,
      perSportResultsCount: perSportCounts,
      timestamp: new Date().toISOString(),
    });
  });

  /* GET /api/agent/news - fetch curated real sports news.
     v1.4.53: this read stays public ON PURPOSE. The public Match Centre
     (/match-centre), the Asian Games hub, the Para Games hub and the
     Leagues page all read this feed unauthenticated
     (client/src/pages/agent.tsx, games.tsx, live.tsx); putting it behind
     requireAdmin would empty those public pages. The feed items are
     already-published wire content shown on the site, and the
     fetch triggers below are admin-gated instead. */
  app.get("/api/agent/news", publicCache(10, 30), async (req, res) => {
    const parsed = NewsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || "Invalid query parameters";
      return res.status(400).json({ message: msg, error: msg });
    }
    const { sport, limit, cursor } = parsed.data;

    const cacheKey = `news:${sport || "all"}:${limit}:${cursor || 0}`;
    const payload = await cache.getOrSet(cacheKey, 10_000, () => {
      /* v1.4.189: each wire item carries its feed provenance —
         confidence "reported" (wire copy, not Desk-verified) plus
         the provenance object with the stored publisher name, the
         stored source URL and the real ingest time. The `url`
         field itself is untouched. */
      const news = agentStorage.listNews(sport, limit, cursor).map((n) => ({ ...n, ...feedRowProvenance(n as any) }));
      const nextCursor = news.length === limit && news[news.length - 1]?.id ? news[news.length - 1].id : null;
      return {
        sport: sport || "all",
        count: news.length,
        limit,
        nextCursor,
        news,
        lastUpdated: sportsAgent.lastNewsFetchTime || (news[0]?.published_at ?? null),
      };
    });

    res.json(payload);
  });

  let lastNewsFetchAt = 0;
  let lastResultsFetchAt = 0;
  // Per-IP fetch throttle, on top of the global 60s throttle below: one IP
  // must not be able to starve every other reader's refresh button.
  const ipFetchAt = new Map<string, number>();
  const ipFetchOk = (ip: string) => {
    const now = Date.now();
    const last = ipFetchAt.get(ip) ?? 0;
    if (now - last < 60_000) return false;
    ipFetchAt.set(ip, now); return true;
  };

  /* POST /api/agent/news/fetch - trigger agent to pull latest sports news
     (admin-only, rate-limited to once per 60s). v1.4.53 (L1): gated behind
     requireAdmin — anyone could previously trigger feed fetches. The
     Match Centre's public "Update Wire Dispatches" button now gets a 401
     for visitors; feeds still refresh via the 10-minute cron. */
  app.post("/api/agent/news/fetch", requireAdmin, async (req, res) => {
    const sportParam = typeof req.body?.sport === "string" ? req.body.sport : undefined;
    if (sportParam && !(LISTED_SPORTS as readonly string[]).includes(sportParam) && sportParam !== "All") {
      return res.status(400).json({ message: "Unknown sport" });
    }
    const fip = req.ip ?? req.socket.remoteAddress ?? "?";
    if (!ipFetchOk(`news:${fip}`)) return res.json({ ok: true, rateLimited: true, message: "Rate limited: next fetch available in under a minute.", count: agentStorage.listNews().length });
    const now = Date.now();
    if (now - lastNewsFetchAt < 60_000) {
      const waitSec = Math.ceil((60_000 - (now - lastNewsFetchAt)) / 1000);
      return res.json({
        ok: true,
        rateLimited: true,
        message: `Rate limited: next fetch available in ${waitSec}s. Feeds update automatically via cron every 10m.`,
        count: agentStorage.listNews().length,
      });
    }
    lastNewsFetchAt = now;
    try {
      const sport = typeof req.body?.sport === "string" ? req.body.sport : undefined;
      const beforeNews = agentStorage.stats().totalNews;
      const result = await sportsAgent.fetchLatestNews(sport);
      if (agentStorage.stats().totalNews > beforeNews) {
        void notifyIndexNow([indexNowUrl("/news"), indexNowUrl("/match-centre")]);
      }
      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Failed to fetch news" });
    }
  });

  /* GET /api/agent/results - daily results feed across all 55 sports.
     v1.4.53: this read stays public ON PURPOSE, for the same reason as
     GET /api/agent/news above — the public Match Centre (including its
     LatestScoresStrip) reads it unauthenticated. */
  app.get("/api/agent/results", publicCache(10, 30), async (req, res) => {
    const parsed = ResultsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || "Invalid query parameters";
      return res.status(400).json({ message: msg, error: msg });
    }
    const { sport, date_ist, date, limit, cursor } = parsed.data;
    const effectiveDate = date_ist || date;

    const cacheKey = `results:${sport || "all"}:${effectiveDate || "all"}:${limit}:${cursor || 0}`;
    const payload = await cache.getOrSet(cacheKey, 10_000, () => {
      // v1.4.18: mixed-sport garbled headlines never reach a results
      // surface, even if a row was stored between purges.
      // v1.4.189: each result carries its feed provenance, as the
      // news items above (confidence "reported", stored source +
      // source URL + real ingest time).
      const results = agentStorage.listResults(sport, effectiveDate, limit, cursor)
        .filter(r => !isMixedSportHeadline(r.headline))
        .map((r) => ({ ...r, ...feedRowProvenance(r as any) }));
      const nextCursor = results.length === limit && results[results.length - 1]?.id ? results[results.length - 1].id : null;
      return {
        sport: sport || "all",
        date_ist: effectiveDate || "all",
        count: results.length,
        limit,
        nextCursor,
        results,
        lastUpdated: sportsAgent.lastResultsFetchTime || (results[0]?.published_at ?? null),
      };
    });

    res.json(payload);
  });

  /* GET /api/agent/results/dates - available real dates from stored results */
  app.get("/api/agent/results/dates", (_req, res) => {
    const dates = agentStorage.listResultDates();
    res.json({ dates });
  });

  /* POST /api/agent/results/fetch - trigger agent to pull latest results across 55 sports
     (admin-only, rate-limited to once per 60s). v1.4.53 (L1): gated behind
     requireAdmin — see the news/fetch note above; the Match Centre's
     public "Check Daily Results" button now gets a 401 for visitors and
     results still refresh via cron. */
  app.post("/api/agent/results/fetch", requireAdmin, async (req, res) => {
    const fip = req.ip ?? req.socket.remoteAddress ?? "?";
    if (!ipFetchOk(`results:${fip}`)) return res.json({ ok: true, rateLimited: true, message: "Rate limited: next fetch available in under a minute.", count: agentStorage.listResults().length });
    const now = Date.now();
    if (now - lastResultsFetchAt < 60_000) {
      const waitSec = Math.ceil((60_000 - (now - lastResultsFetchAt)) / 1000);
      return res.json({
        ok: true,
        rateLimited: true,
        message: `Rate limited: next fetch available in ${waitSec}s. Results update automatically via cron.`,
        count: agentStorage.listResults().length,
      });
    }
    lastResultsFetchAt = now;
    try {
      const beforeResults = agentStorage.stats().totalResults;
      const result = await sportsAgent.fetchLatestResults();
      if (agentStorage.stats().totalResults > beforeResults) {
        void notifyIndexNow([indexNowUrl("/match-centre")]);
      }
      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Failed to fetch results" });
    }
  });

  /* POST /api/agent/query - conversational sports query */
  app.post("/api/agent/query", async (req, res) => {
    const bodySchema = z.object({
      query: z.string().trim().min(1, "Please provide a sports query").max(500),
    });
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid query" });
    }

    try {
      const response = await sportsAgent.answerQuery(parsed.data.query);
      res.json({ ok: true, ...response });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Failed to process query" });
    }
  });
}
