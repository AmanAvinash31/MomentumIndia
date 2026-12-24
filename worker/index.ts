import { runTicket } from "./pollers/health";
import { handleAdminRoutes } from "./admin-routes";
import { matchEdgeCache, stripTrackingParams, storeEdgeCacheAndTag, withEdgeCacheHeader } from "./cache";
import { runScheduledCron } from "./crons";
import { handleEventsRoutes } from "./events";
import { handleFanRoutes } from "./fan-routes";
import { handleInternalRoutes } from "./internal";
import { handleKiygApi } from "./khelo-india";
import { handlePublicRoutes } from "./public-routes";
import {
  jsonError,
  jsonOk,
  ORIGIN,
  type Env,
  type WorkerExecutionContext,
  type WorkerScheduledController,
} from "./types";

import {liveCalendar,fanVote} from "./live";
import { discovery } from "./discovery";
import { homeCalendar, servePage } from "./pages";

const STATIC_EXT_RE = /\.(?:js|mjs|cjs|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|eot|json|xml|txt|pdf|webmanifest|mp4|webm)$/i;

export default {
  async fetch(request: Request, env: Env, ctx?: WorkerExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (url.hostname === "www.themomentumindia.com" || (url.hostname === "themomentumindia.com" && url.protocol === "http:")) {
      return withEdgeCacheHeader(Response.redirect(ORIGIN + path + url.search, 301), "BYPASS");
    }

    // 1. Health & readiness (never edge-cached)
    if ((path === "/health" || path === "/api/health") && request.method === "GET") {
      try {
        const row = await env.DB.prepare("SELECT event_count AS n FROM worker_revisions WHERE dataset = 'events'")
          .first<{ n: number }>().catch(() => null)
          ?? await env.DB.prepare("SELECT COUNT(*) AS n FROM events_2026 WHERE event_id LIKE 'v-%'").first<{ n: number }>();
        return withEdgeCacheHeader(
          jsonOk({ ok: true, worker: "momentum-india", events: Number(row?.n ?? 0) }),
          "BYPASS",
        );
      } catch (err) {
        return withEdgeCacheHeader(jsonError("Database health check failed", 500, { detail: String(err) }), "BYPASS");
      }
    }

    // 2. Cloudflare Edge Cache lookup for public, non-personalized GET routes
    const edgeHit = await matchEdgeCache(request, path, env);
    if (edgeHit) {
      return edgeHit;
    }

    // 3. API routing (exact modules before fallback)
    if (path.startsWith("/api/")) {
      try {
        if(path==="/api/internal/poll"&&request.method==="POST")return await runTicket(request,env);
        if (path === "/api/live" && request.method === "GET") {
          const liveRes = jsonOk(await liveCalendar(env), 200, { "Cache-Control": "public, max-age=30" });
          return await storeEdgeCacheAndTag(request, path, liveRes, ctx, env);
        }
        const vote = path.match(/^\/api\/fan-vote\/([\w-]+)$/);
        if (vote && request.method === "POST") {
          return withEdgeCacheHeader(await fanVote(request, env, vote[1]), "BYPASS");
        }
        if (path === "/api/home-calendar" && request.method === "GET") {
          const homeRes = jsonOk(await homeCalendar(env), 200, { "Cache-Control": "public, max-age=60" });
          return await storeEdgeCacheAndTag(request, path, homeRes, ctx, env);
        }
        const res =
          (await handleInternalRoutes(request, env, url)) ??
          (await handleKiygApi(request, env, url)) ??
          (await handleEventsRoutes(request, env, url, ctx)) ??
          (await handleFanRoutes(request, env, url)) ??
          (await handleAdminRoutes(request, env, url)) ??
          (await handlePublicRoutes(request, env, url, ctx));
        if (res) return await storeEdgeCacheAndTag(request, path, res, ctx, env);
        return withEdgeCacheHeader(jsonError(`API route not found: ${request.method} ${path}`, 404), "BYPASS");
      } catch (err) {
        return withEdgeCacheHeader(jsonError("Internal server error", 500, { detail: String(err) }), "BYPASS");
      }
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return withEdgeCacheHeader(
        new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } }),
        "BYPASS",
      );
    }
    try {
      const feed = await discovery(path, env);
      if (feed) return await storeEdgeCacheAndTag(request, path, feed, ctx, env);
      if (path.startsWith("/assets/")) {
        const assetRes = await env.ASSETS.fetch(request);
        const ct = (assetRes.headers.get("content-type") ?? "").toLowerCase();
        if (assetRes.status >= 400 || ct.includes("text/html")) {
          return withEdgeCacheHeader(
            new Response("Asset not found", {
              status: 404,
              headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
            }),
            "BYPASS",
          );
        }
        const assetHeaders = new Headers(assetRes.headers);
        assetHeaders.set("Cache-Control", "public, max-age=31536000, immutable");
        return new Response(assetRes.body, {
          status: assetRes.status,
          statusText: assetRes.statusText,
          headers: assetHeaders,
        });
      }
      if (STATIC_EXT_RE.test(path)) return env.ASSETS.fetch(request);
      const pageRes = await servePage(stripTrackingParams(url), env);
      return await storeEdgeCacheAndTag(request, path, pageRes, ctx, env);
    } catch (error) {
      // A transient database failure must not turn into a permanent 404 or
      // an empty sitemap, which could cause valid URLs to be dropped.
      console.error("Page unavailable", path, error);
      return withEdgeCacheHeader(
        new Response("Temporarily unavailable", {
          status: 503,
          headers: { "Retry-After": "60", "Cache-Control": "no-store" },
        }),
        "BYPASS",
      );
    }
  },

  async scheduled(controller: WorkerScheduledController, env: Env, ctx: WorkerExecutionContext): Promise<void> {
    ctx.waitUntil(runScheduledCron(controller.cron, env));
  },
};
