import type { Express } from "express";
import { requireAdmin } from "./auth";
import { eventsStorage } from "./events-storage";
import { eventsWatcher } from "./events-watcher";
import { approveEventAlert, dismissEventAlert, AlertDecisionError } from "./event-alerts";
import {
  addEvent,
  deleteEvent,
  getAdminEventsMeta,
  getDataQuality,
  listAdminEvents,
  listEventAdminAudit,
  EventAdminError,
} from "./events-admin";
import { publicCache } from "./cache";
import { csv } from "./csv";
import { exportThrottle } from "./throttle";
import { publicFail } from "./errors";
import { buildExportManifest } from "./export-manifest";
import { isGoingAllowedForEvent, todayIst } from "./registration-overrides";
import { liveStatus, laneOf, registerUrlFor, type DirectoryEvent } from "../shared/events-directory";
import { eventProvenance } from "../shared/provenance";
import { z } from "zod";

/**
 * v1.4.189 (dataset validation #19): the CSV export's header row,
 * as one constant — the CSV builder and the export manifest both
 * read it, so the manifest can never describe different fields
 * than the file carries. The manifest version is the patch the
 * exports were built against; the coordinator bumps it per patch.
 */
export const CSV_EXPORT_FIELDS = [
  "Event ID", "Event Name", "Official Name", "Sport", "Discipline",
  "Category", "Competition Level", "Start Date", "End Date", "Country",
  "State / UT", "City", "Venue", "Latitude", "Longitude",
  "Organizer", "Governing Federation", "Status", "Verification",
  "Registration URL", "Official URL",
];
export const EXPORT_MANIFEST_VERSION = "1.4.189";

export function registerEventsRoutes(app: Express) {

  /**
   * CSV Data Export — the verified 2026–27 directory only (B14): the
   * 389 `v-%` CROSS-VERIFIED / CONFIRMED rows from listVerified(),
   * NOT the 457 rows list() returns (the extra 68 are the old slug-ID
   * seed rows, absent from the directory).
   */
  app.get("/api/events/export/csv", (req, res) => {
    // v1.4.185 §1.7: exports are throttled, 10 per 10 min per IP.
    const ip = req.ip ?? req.socket.remoteAddress ?? "?";
    if (!exportThrottle.allow(ip)) {
      res.setHeader("Retry-After", "600");
      return res.status(429).json({ message: "Too many exports from your connection. Try again in a few minutes." });
    }
    try {
      const items = eventsStorage.listVerified();

      // v1.4.185 §1.8: every cell goes through sanitizeCsvCell (via
      // the shared csv() helper) — the old code built quoted cells by
      // hand and never prefixed formula-leading values, so a value
      // starting with = + - @ could execute in a spreadsheet.
      const rows: unknown[][] = [CSV_EXPORT_FIELDS];

      for (const ev of items) {
        rows.push([
          ev.event_id,
          ev.event_name || "",
          ev.official_event_name || "",
          ev.sport,
          ev.discipline || "",
          ev.sport_category,
          ev.competition_level,
          ev.start_date ?? "",
          ev.end_date ?? "",
          ev.country,
          ev.state_or_union_territory,
          ev.city,
          ev.venue || "",
          ev.latitude,
          ev.longitude,
          ev.organizer || "",
          ev.governing_federation || "",
          ev.event_status,
          ev.verification_status,
          ev.registration_url || "",
          ev.official_event_url || "",
        ]);
      }

      // sanitizeCsvCell (via the shared csv() helper) renders every
      // cell — see the comment on the rows above.
      const csvContent = csv(rows).split("\n").join("\r\n");

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="India_Sports_Events_2026-27.csv"');
      res.send(csvContent);
    } catch (err: any) {
      // §1.6: a public 500 carries a reference, never err.message.
      publicFail(res, 500, "Failed to export CSV.", req);
    }
  });

  /**
   * iCalendar (.ics) Export — verified directory only, same B14 rule
   * as the CSV export above: listVerified() (389 rows), not list()
   * (457 rows incl. the 68 old slug-ID seed rows).
   */
  app.get("/api/events/export/ics", (req, res) => {
    // v1.4.185 §1.7: same export throttle as the CSV route.
    const ip = req.ip ?? req.socket.remoteAddress ?? "?";
    if (!exportThrottle.allow(ip)) {
      res.setHeader("Retry-After", "600");
      return res.status(429).json({ message: "Too many exports from your connection. Try again in a few minutes." });
    }
    try {
      const items = eventsStorage.listVerified();

      let ics = "BEGIN:VCALENDAR\r\n";
      ics += "VERSION:2.0\r\n";
      ics += "PRODID:-//The Momentum India//India Sports Events 2026–27//EN\r\n";
      ics += "CALSCALE:GREGORIAN\r\n";
      ics += "METHOD:PUBLISH\r\n";
      ics += "X-WR-CALNAME:India Sports Events 2026–27\r\n";
      ics += "X-WR-TIMEZONE:Asia/Kolkata\r\n";

      for (const ev of items) {
        // v1.4.161: a dateless event (v-322) has no calendar dates —
        // skip it rather than emitting an invalid VEVENT.
        if (!ev.start_date || !ev.end_date) continue;
        const startFormatted = ev.start_date.replace(/-/g, "");
        // ICS end dates for whole-day events are exclusive, so add 1 day
        const endDateObj = new Date(ev.end_date);
        endDateObj.setDate(endDateObj.getDate() + 1);
        const endFormatted = endDateObj.toISOString().split("T")[0].replace(/-/g, "");

        ics += "BEGIN:VEVENT\r\n";
        ics += `UID:${ev.event_id}@themomentum.in\r\n`;
        ics += `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z\r\n`;
        ics += `DTSTART;VALUE=DATE:${startFormatted}\r\n`;
        ics += `DTEND;VALUE=DATE:${endFormatted}\r\n`;
        ics += `SUMMARY:${ev.event_name} (${ev.sport})\r\n`;
        ics += `LOCATION:${ev.venue ? `${ev.venue}, ` : ""}${ev.city}, ${ev.state_or_union_territory}, India\r\n`;
        ics += `DESCRIPTION:${(ev.event_description || `${ev.event_name} - ${ev.competition_level} level in ${ev.sport}`).replace(/\n/g, "\\n")}\\n\\nLevel: ${ev.competition_level}\\nStatus: ${ev.event_status}\\nVerification: ${ev.verification_status}\r\n`;
        if (ev.official_event_url) {
          ics += `URL:${ev.official_event_url}\r\n`;
        }
        ics += `CATEGORIES:${ev.sport_category},${ev.sport}\r\n`;
        ics += `STATUS:${ev.event_status === "CANCELLED" ? "CANCELLED" : "CONFIRMED"}\r\n`;
        ics += "END:VEVENT\r\n";
      }

      ics += "END:VCALENDAR\r\n";

      res.setHeader("Content-Type", "text/calendar; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="India_Sports_Events_2026-27.ics"');
      res.send(ics);
    } catch (err: any) {
      // §1.6: a public 500 carries a reference, never err.message.
      publicFail(res, 500, "Failed to export ICS calendar.", req);
    }
  });

  /**
   * Export manifest (v1.4.189, dataset validation #19): a stable
   * machine-readable description of the CSV + ICS exports —
   * fields, row/event counts, generated-at, version — so a machine
   * can validate the exports without downloading and parsing them
   * first. The counts come from the same listVerified() rows the
   * export builders use, so the manifest and the files can never
   * disagree; export contents are unchanged. Not throttled: it is
   * metadata, not a file download.
   */
  app.get("/api/events/export/manifest", (_req, res) => {
    try {
      const items = eventsStorage.listVerified();
      res.json(buildExportManifest({
        version: EXPORT_MANIFEST_VERSION,
        generatedAt: new Date().toISOString(),
        csvFields: CSV_EXPORT_FIELDS,
        csvRows: items.length,
        icsEvents: items.filter((ev) => ev.start_date && ev.end_date).length,
      }));
    } catch (err: any) {
      publicFail(res, 500, "Failed to build export manifest.", _req);
    }
  });

  /**
   * The verified 2026–27 directory (v1.3.46, extended v1.4.20) — the data source for the
   * ported dashboard page at /events. Returns the 389 CROSS-VERIFIED /
   * CONFIRMED events (333 for 2026, 56 for 2027) with the view fields the page renders, computed
   * server-side from the visitor's current date (IST) so the page, the
   * counts API and the directory all agree:
   *   live_status — upcoming / ongoing / completed / tba (live-date rollover)
   *   lane        — "participate" only while entries are genuinely OPEN
   *   going_allowed / going_reason — the v1.3.45 going rule (overrides win)
   *   register_url — registration_url ?? official_event_url ?? seeded
   *   effective_registration_deadline — the override's corrected deadline
   *     wins over the dataset's own (the two chess nationals carry 22 Nov
   *     2026 in the override while the dataset has null / the 15 Nov
   *     early-bird date); null when nothing was ever published. The
   *     "Registrations closing soon" section and the deadlines calendar
   *     read this field, never the raw dataset deadline.
   * The payload is the same for every visitor (no per-visitor state), so
   * it is cached briefly; the counts (following/going) come separately
   * from GET /api/events/counts, which is per-visitor and uncached.
   */
  app.get("/api/events/directory", publicCache(5, 30), (_req, res) => {
    try {
      const today = todayIst();
      const overrides = new Map(eventsStorage.listRegistrationOverrides().map((o) => [o.event_id, o]));
      const events: DirectoryEvent[] = eventsStorage.listVerified().map((ev) => {
        const elig = isGoingAllowedForEvent(ev, overrides.get(ev.event_id) ?? null, today);
        /* v1.4.189: provenance from the stored row — federation /
           organiser name, official/source URL, last_verified_at,
           last_updated_at, confidence from verification_status.
           Omitted when the row names no source (no shipped row
           does). */
        const provenance = eventProvenance(ev);
        return {
          ...ev,
          live_status: liveStatus(ev, today),
          lane: laneOf(elig.allowed),
          going_allowed: elig.allowed,
          going_reason: elig.reason,
          register_url: registerUrlFor(ev),
          effective_registration_deadline: overrides.get(ev.event_id)?.deadline ?? ev.registration_deadline ?? null,
          ...(provenance ? { provenance } : {}),
        };
      });
      res.json({ events, total: events.length, today });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to load events directory", message: err?.message });
    }
  });

  /* ---------- People counts: follows + going (v1.3.45) ----------
     Public read/toggle endpoints — NOT requireAdmin, like the other public
     event endpoints. Deliberately NOT behind publicCache: the payload carries
     the requesting visitor's own state (following_by_you / going_by_you) and
     live counts, so a shared cached copy would show one visitor's state to
     another. The counts are cheap indexed COUNTs; no caching is needed.
     visitor_id is a random UUID the browser generates and keeps in
     localStorage (no login, no personal data). The going rule is enforced
     server-side in eventsStorage.toggleGoing — the UI hiding the button is
     not the enforcement. */
  const visitorIdParam = (req: any): string | null => {
    const v = req.query?.visitor_id ? String(req.query.visitor_id) : null;
    // GETs are lenient: an absent or malformed visitor_id just means "not
    // you" (the _by_you fields come back false); the counts still load.
    return v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v : null;
  };

  const toggleBody = z.object({ visitor_id: z.string().uuid() });

  app.get("/api/events/counts", (req, res) => {
    try {
      const ids = String(req.query.ids || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 100);
      if (!ids.length) return res.status(400).json({ message: "Provide ?ids=v-001,v-002 (max 100)." });
      const visitorId = visitorIdParam(req);
      const counts: Record<string, ReturnType<typeof eventsStorage.getCountsForVisitor>> = {};
      for (const id of ids) {
        if (!eventsStorage.getById(id)) continue;
        counts[id] = eventsStorage.getCountsForVisitor(id, visitorId);
      }
      res.json({ counts });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to load event counts", message: err?.message });
    }
  });

  app.get("/api/events/:id/counts", (req, res) => {
    try {
      const eventId = String(req.params.id);
      if (!eventsStorage.getById(eventId)) return res.status(404).json({ error: "Event not found" });
      res.json(eventsStorage.getCountsForVisitor(eventId, visitorIdParam(req)));
    } catch (err: any) {
      res.status(500).json({ error: "Failed to load event counts", message: err?.message });
    }
  });

  app.post("/api/events/:id/follow", (req, res) => {
    const parsed = toggleBody.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: "visitor_id must be a UUID." });
    try {
      const eventId = String(req.params.id);
      if (!eventsStorage.getById(eventId)) return res.status(404).json({ error: "Event not found" });
      eventsStorage.toggleFollow(eventId, parsed.data.visitor_id);
      res.json(eventsStorage.getCountsForVisitor(eventId, parsed.data.visitor_id));
    } catch (err: any) {
      res.status(500).json({ error: "Failed to toggle follow", message: err?.message });
    }
  });

  app.post("/api/events/:id/going", (req, res) => {
    const parsed = toggleBody.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: "visitor_id must be a UUID." });
    try {
      const eventId = String(req.params.id);
      if (!eventsStorage.getById(eventId)) return res.status(404).json({ error: "Event not found" });
      const out = eventsStorage.toggleGoing(eventId, parsed.data.visitor_id);
      const payload = eventsStorage.getCountsForVisitor(eventId, parsed.data.visitor_id);
      if (!out.ok) {
        return res.status(403).json({
          ...payload,
          error: "Entries for this event are not open.",
          going_allowed: false,
          reason: out.reason,
        });
      }
      res.json(payload);
    } catch (err: any) {
      res.status(500).json({ error: "Failed to toggle going", message: err?.message });
    }
  });

  /**
   * Single Event Details
   */
  app.get("/api/events/:id", publicCache(10, 60), (req, res) => {
    try {
      const eventId = String(req.params.id);
      const event = eventsStorage.getById(eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      /* v1.4.189: same provenance as the directory list. A row
         below "verified" (PARTIALLY VERIFIED / UNCONFIRMED) keeps
         its status in the provenance instead of being silently
         presented as verified. */
      const provenance = eventProvenance(event);
      res.json(provenance ? { ...event, provenance } : event);
    } catch (err: any) {
      res.status(500).json({ error: "Failed to retrieve event", message: err?.message });
    }
  });

  /**
   * Audit log status — now also reports the last Events Watcher run
   * (v1.3.44): when it ran, sources checked, degraded sources, alerts and
   * signals created/promoted, and any run error.
   */
  app.get("/api/events/sync/status", (_req, res) => {
    try {
      const logs = eventsStorage.getLatestSyncAudit();
      const lastWatcherRun = eventsStorage.getLatestWatcherRun();
      let watcher = null;
      if (lastWatcherRun) {
        let parsed: any = {};
        try { parsed = JSON.parse(lastWatcherRun.summary_json || "{}"); } catch {}
        watcher = {
          runId: lastWatcherRun.run_id,
          runNumber: lastWatcherRun.run_number,
          startedAt: lastWatcherRun.started_at,
          finishedAt: lastWatcherRun.finished_at,
          sourcesChecked: lastWatcherRun.sources_checked,
          sourcesUnchecked: lastWatcherRun.sources_unchecked,
          degradedSources: JSON.parse(lastWatcherRun.degraded_sources || "[]"),
          alertsCreated: lastWatcherRun.alerts_created,
          alertsUpdated: lastWatcherRun.alerts_updated,
          alertsHeldOverCap: lastWatcherRun.alerts_held_over_cap,
          signalsCreated: lastWatcherRun.signals_created,
          signalsPromoted: lastWatcherRun.signals_promoted,
          signalsExpired: lastWatcherRun.signals_expired,
          alertsExpired: lastWatcherRun.alerts_expired,
          queueChecked: lastWatcherRun.queue_checked,
          queueVerifiable: lastWatcherRun.queue_verifiable,
          discoveries: lastWatcherRun.discoveries,
          error: lastWatcherRun.error,
          uncheckedReasons: parsed.uncheckedReasons ?? [],
        };
      }
      res.json({ logs, watcher });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to load sync audit", message: err?.message });
    }
  });

  /* ---------- Events Watcher: admin alerts inbox (v1.3.44) ----------
     Same shape as the Desk inbox: admin-only, zod-validated, and approval
     needs an explicit approved: true. Nothing here publishes by itself —
     approve applies exactly the values shown in the alert, dismiss changes
     nothing. Signals are read-only: no approve path exists for them. */
  const alertIdParam = (req: any) => {
    const id = Number(req.params.id);
    return Number.isInteger(id) && id > 0 ? id : null;
  };

  app.get("/api/admin/event-alerts", requireAdmin, (req, res) => {
    try {
      const result = eventsStorage.listAlerts({
        status: req.query.status ? String(req.query.status) : "pending",
        alert_type: req.query.alert_type ? String(req.query.alert_type) : undefined,
        confidence: req.query.confidence ? String(req.query.confidence) : undefined,
        evidence_status: req.query.evidence_status ? String(req.query.evidence_status) : undefined,
        run: req.query.run ? String(req.query.run) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit), 10) : 100,
        offset: req.query.offset ? parseInt(String(req.query.offset), 10) : 0,
      });
      res.json({ alerts: result.items, total: result.total });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to list event alerts", message: err?.message });
    }
  });

  app.get("/api/admin/event-alerts/count", requireAdmin, (_req, res) => {
    try {
      res.json({ pending: eventsStorage.countPendingAlerts() });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to count event alerts", message: err?.message });
    }
  });

  app.get("/api/admin/event-alerts/:id", requireAdmin, (req, res) => {
    const id = alertIdParam(req);
    if (id === null) return res.status(400).json({ message: "Invalid alert id." });
    try {
      const alert = eventsStorage.getAlert(id);
      if (!alert) return res.status(404).json({ message: "Alert not found." });
      let changes: any[] = [];
      try { changes = JSON.parse(alert.changes_json || "[]"); } catch { changes = []; }
      res.json({ alert: { ...alert, changes } });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to load event alert", message: err?.message });
    }
  });

  app.post("/api/admin/event-alerts/:id/approve", requireAdmin, (req, res) => {
    const id = alertIdParam(req);
    if (id === null) return res.status(400).json({ message: "Invalid alert id." });
    const schema = z.object({
      approved: z.literal(true),
      fields: z.array(z.string().min(1).max(60)).max(20).optional(),
      note: z.string().max(1000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Approval requires an explicit approved: true." });
    }
    try {
      const out = approveEventAlert(id, req.adminActor!, { fields: parsed.data.fields, note: parsed.data.note });
      res.json({ ok: true, alert: out.alert, auditId: out.auditId, ...(out as any).insertedEventId ? { insertedEventId: (out as any).insertedEventId } : {}, ...(out as any).appliedFields ? { appliedFields: (out as any).appliedFields } : {} });
    } catch (err: any) {
      if (err instanceof AlertDecisionError) return res.status(err.status).json({ message: err.message });
      res.status(500).json({ error: "Failed to approve event alert", message: err?.message });
    }
  });

  app.post("/api/admin/event-alerts/:id/dismiss", requireAdmin, (req, res) => {
    const id = alertIdParam(req);
    if (id === null) return res.status(400).json({ message: "Invalid alert id." });
    const schema = z.object({ note: z.string().max(1000).optional() });
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: "Invalid request." });
    try {
      const out = dismissEventAlert(id, req.adminActor!, parsed.data.note);
      res.json({ ok: true, alert: out.alert, auditId: out.auditId });
    } catch (err: any) {
      if (err instanceof AlertDecisionError) return res.status(err.status).json({ message: err.message });
      res.status(500).json({ error: "Failed to dismiss event alert", message: err?.message });
    }
  });

  app.get("/api/admin/event-signals", requireAdmin, (req, res) => {
    try {
      const result = eventsStorage.listSignals({
        status: req.query.status ? String(req.query.status) : "open",
        limit: req.query.limit ? parseInt(String(req.query.limit), 10) : 100,
        offset: req.query.offset ? parseInt(String(req.query.offset), 10) : 0,
      });
      res.json({ signals: result.items, total: result.total });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to list event signals", message: err?.message });
    }
  });

  app.get("/api/admin/event-source-health", requireAdmin, (req, res) => {
    try {
      const sources = eventsStorage.listSourceHealth(req.query.state ? String(req.query.state) : undefined);
      res.json({ sources });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to list source health", message: err?.message });
    }
  });

  app.post("/api/admin/event-source-health/:url/clear", requireAdmin, (req, res) => {
    try {
      const url = decodeURIComponent(String(req.params.url));
      if (!/^https?:\/\//.test(url)) return res.status(400).json({ message: "Invalid source URL." });
      eventsStorage.setSourceHealthOk(url);
      res.json({ ok: true, source_url: url, state: "ok" });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to clear source health", message: err?.message });
    }
  });

  // Manual watcher run. Same guards as the cron run: one run at a time, and
  // the cronLocks interval keeps a manual run from immediately re-triggering.
  let lastManualWatcherAt = 0;
  app.post("/api/admin/event-watcher/run", requireAdmin, async (_req, res) => {
    const now = Date.now();
    if (eventsWatcher.running) return res.status(409).json({ message: "A watcher run is already in progress." });
    if (now - lastManualWatcherAt < 60 * 1000) return res.status(429).json({ message: "The watcher ran a minute ago. Wait before running it again." });
    lastManualWatcherAt = now;
    try {
      const summary = await eventsWatcher.runWatcher({ manual: true });
      res.json({ ok: true, summary });
    } catch (err: any) {
      res.status(500).json({ error: "Watcher run failed", message: err?.message });
    }
  });

  /* ---------- Admin add/delete events (v1.4.27) ----------
     Dedicated endpoints, behind requireAdmin like the other admin event
     routes above. Deliberately NOT the generic /api/admin/:table routes
     in server/routes.ts: those assume an integer `id` primary key and a
     `status` column, and events_2026 has a TEXT `event_id` key and no
     `status` column — the generic handler would 404 on table "events"
     (not in ADMIN_TABLES). These register before the generic routes
     anyway (registerEventsRoutes runs first), so there is no shadowing.
     Add: POST validates like the import scripts (see
     server/events-admin.ts), assigns the next free v- id, and the row
     is in the next /api/events/directory response. Delete: requires
     { confirm: true } in the body and writes a delete_event audit row
     with a snapshot of the deleted event. */
  const eventAdminErr = (res: any, err: any) => {
    if (err instanceof EventAdminError) {
      return res.status(err.status).json({ message: err.message, errors: err.errors ?? undefined });
    }
    return res.status(500).json({ error: "Failed to manage event", message: err?.message });
  };

  app.get("/api/admin/events/meta", requireAdmin, (_req, res) => {
    try {
      res.json(getAdminEventsMeta());
    } catch (err: any) {
      res.status(500).json({ error: "Failed to load event form data", message: err?.message });
    }
  });

  app.get("/api/admin/events", requireAdmin, (req, res) => {
    try {
      const search = typeof req.query.search === "string" ? req.query.search : "";
      const limit = typeof req.query.limit === "string" ? parseInt(req.query.limit, 10) || 20 : 20;
      res.json({ events: listAdminEvents(search, limit) });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to list events", message: err?.message });
    }
  });

  // Data-quality dashboard (v1.4.141, Phase 1): enum violations,
  // verification split, field coverage and coordinate coverage for the
  // verified directory. Admin-only, behind the same requireAdmin gate
  // as the other /api/admin/events endpoints.
  app.get("/api/admin/data-quality", requireAdmin, (_req, res) => {
    try {
      res.json(getDataQuality());
    } catch (err: any) {
      res.status(500).json({ error: "Failed to load data quality", message: err?.message });
    }
  });

  app.get("/api/admin/events/audit", requireAdmin, (req, res) => {
    try {
      const limit = typeof req.query.limit === "string" ? parseInt(req.query.limit, 10) || 20 : 20;
      res.json({ entries: listEventAdminAudit(limit) });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to list event audit", message: err?.message });
    }
  });

  app.post("/api/admin/events", requireAdmin, (req, res) => {
    try {
      const out = addEvent((req.body ?? {}) as Record<string, unknown>, req.adminActor?.username, req.adminActor?.role);
      res.status(201).json({ ok: true, event: out.event, message: `Added ${out.event.event_id} — ${out.event.event_name}. It appears on /events within seconds.` });
    } catch (err: any) {
      eventAdminErr(res, err);
    }
  });

  app.delete("/api/admin/events/:eventId", requireAdmin, (req, res) => {
    try {
      const out = deleteEvent(String(req.params.eventId), {
        confirm: (req.body ?? {}).confirm === true,
        actor: req.adminActor?.username,
        role: req.adminActor?.role,
      });
      res.json({ ok: true, deleted: out.deleted, message: `Deleted ${out.deleted.event_id} — ${out.deleted.event_name}. Its /events page now returns 404.` });
    } catch (err: any) {
      eventAdminErr(res, err);
    }
  });
}
