/**
 * Admin routes (v1.4.185 §2.7 / B3).
 *
 * Split out of server/routes.ts: the admin panel table API, the
 * database backup download, the IndexNow submit endpoints, and the
 * feed quarantine review queue (§5.4 / B8).
 */
import type { Express } from "express";
import { admin, ADMIN_TABLES, DB_PATH, corrections, articlesStorage } from "./storage";
import { sqlite } from "./storage";
import { requireAdmin, handleAdminLogin, handleAdminSession, handleAdminLogout } from "./auth";
import { csv } from "./csv";
import { quarantineList, quarantineGet, quarantineSetStatus } from "./quarantine";
import { indexNowUrl, notifyIndexNow } from "./indexnow";
import { live } from "./storage";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { z } from "zod";

export function registerAdminRoutes(app: Express): void {
  /* ---------- admin auth session ---------- */
  app.get("/api/admin/session", handleAdminSession);
  app.post("/api/admin/login", handleAdminLogin);
  app.post("/api/admin/logout", handleAdminLogout);

  /* ---------- admin (moderation) ---------- */
  const tableKey = (req: any, res: any) => { const k = String(req.params.table); if (!ADMIN_TABLES[k]) { res.status(404).json({ message: "Unknown table" }); return null; } return k; };
  app.get("/api/admin/overview", requireAdmin, (_req, res) => res.json({ tables: admin.overview(), db: DB_PATH }));
  app.get("/api/admin/audit-logs", requireAdmin, (req, res) => {
    const limit = typeof req.query.limit === "string" ? Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500) : 100;
    res.json({ logs: admin.auditLogs(limit) });
  });
  /* ---------- corrections-log admin shape (v1.4.188 §188.10 / H) --
     Built on 185's existing `corrections` table + public POST/GET
     /api/corrections + /about/corrections page (names and shapes
     kept); the spec's `corrections_log` table name is NOT adopted.
     Registered before the generic /api/admin/:table route below so
     these dedicated handlers win. The generic status endpoint can
     still flip a correction open/resolved, but only this resolve
     endpoint records the resolution text, resolver and time, and
     audits the action. */
  app.get("/api/admin/corrections", requireAdmin, (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    if (status !== undefined && !["open", "resolved"].includes(status)) {
      return res.status(400).json({ message: "Status must be open or resolved." });
    }
    res.json({ corrections: corrections.listAdmin(status, 200) });
  });
  app.post("/api/admin/corrections/:id/resolve", requireAdmin, (req, res) => {
    const p = z.object({ resolution: z.string().trim().max(2000).optional().nullable() }).safeParse(req.body ?? {});
    if (!p.success) return res.status(400).json({ message: "Resolution is too long." });
    const out = corrections.resolve(Number(req.params.id), p.data.resolution || null, req.adminActor?.username ?? "admin");
    if (out === "not_found") return res.status(404).json({ message: "Correction not found." });
    if (out === "already_resolved") return res.status(409).json({ message: "Correction is already resolved." });
    void notifyIndexNow([indexNowUrl("/about/corrections")]);
    res.json({ ok: true, id: Number(req.params.id), status: "resolved" });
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
    const id = Number(req.params.id);
    const ok = admin.setStatus(k, id, st, req.adminActor?.username, req.adminActor?.role);
    if (ok && k === "articles" && st === "published") {
      const art: any = articlesStorage.getById(id);
      if (art?.slug) void notifyIndexNow([indexNowUrl(`/news/${art.slug}`), indexNowUrl("/news")]);
    }
    if (ok && k === "corrections" && st === "resolved") {
      void notifyIndexNow([indexNowUrl("/about/corrections")]);
    }
    if (ok && (k === "nominations" || k === "competitions" || k === "requests") && st === "approved") {
      void notifyIndexNow([indexNowUrl("/sporting-nation")]);
    }
    res.json({ ok });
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

  /* ---------- feed quarantine review queue (v1.4.185 §5.4 / B8) ----------
     GET lists pending quarantined rows (payload included — admin only).
     POST /review approves (re-ingests that one row through the live
     ingest, then marks it approved) or rejects it. A row is reviewed
     at most once: the update only touches status = 'pending' rows. */
  app.get("/api/admin/quarantine", requireAdmin, (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : "pending";
    if (!["pending", "approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "status must be pending, approved or rejected." });
    }
    try {
      res.json({ items: quarantineList(sqlite, status, 100) });
    } catch {
      res.json({ items: [] });
    }
  });
  app.post("/api/admin/quarantine/:id/review", requireAdmin, (req, res) => {
    const parsed = z.object({ decision: z.enum(["approve", "reject"]) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "decision must be approve or reject." });
    const id = Number(req.params.id);
    const item = quarantineGet(sqlite, id);
    if (!item) return res.status(404).json({ message: "Quarantined item not found." });
    if (item.status !== "pending") return res.status(409).json({ message: `Already ${item.status}.` });
    if (parsed.data.decision === "reject") {
      quarantineSetStatus(sqlite, id, "rejected", req.adminActor?.username);
      return res.json({ ok: true, decision: "rejected" });
    }
    let payload: any = null;
    try {
      payload = JSON.parse(item.payload_json);
    } catch {
      return res.status(400).json({ message: "Stored payload is not valid JSON." });
    }
    try {
      if (item.kind === "medal") live.ingest({ medals: [payload] }, "quarantine-review");
      else if (item.kind === "fixture") live.ingest({ fixtures: [payload] }, "quarantine-review");
      else return res.status(400).json({ message: `Unknown quarantined kind: ${item.kind}` });
    } catch (e: any) {
      return res.status(400).json({ message: `Re-ingest failed: ${String(e?.message ?? e).slice(0, 200)}` });
    }
    quarantineSetStatus(sqlite, id, "approved", req.adminActor?.username);
    if (item.kind === "medal") {
      void notifyIndexNow([indexNowUrl("/legacy"), indexNowUrl("/match-centre")]);
    } else if (item.kind === "fixture") {
      void notifyIndexNow([indexNowUrl("/match-centre"), indexNowUrl("/schedule")]);
    }
    res.json({ ok: true, decision: "approved" });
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
      return res.status(400).json({ message: `Provide a non-empty urls list (max ${INDEXNOW_MAX_URLS}).` });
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
}
