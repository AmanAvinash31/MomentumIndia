/**
 * Route registration (v1.4.185 §2.7 / B3).
 *
 * Thin orchestrator only: every handler now lives in a focused
 * module — routes-public (subscribe / contact / follow / claims /
 * corrections / nation), routes-desk (articles / Desk wire / Q&A),
 * routes-admin (panel API / IndexNow / quarantine queue),
 * routes-misc (site-status / SSE / exports / vitals /
 * data-quality), plus the six pre-existing modules (routes-agent,
 * routes-dynamic, routes-events, routes-fanzone, routes-live,
 * routes-providers). This file used to be 748 lines of handlers;
 * it now only wires the modules together.
 *
 * sanitizeCsvCell / csv are re-exported from ./csv so existing
 * import sites (including tests/integration/routes.test.ts) keep
 * working unchanged.
 */
import type { Express } from "express";
import type { Server } from "node:http";
import { registerLiveRoutes, startFeedPoller } from "./routes-live";
import { registerAgentRoutes } from "./routes-agent";
import { registerProviderRoutes } from "./routes-providers";
import { registerDynamicRoutes } from "./routes-dynamic";
import { registerEventsRoutes } from "./routes-events";
import { registerFanZoneRoutes } from "./routes-fanzone";
import { registerPublicRoutes } from "./routes-public";
import { registerDeskRoutes } from "./routes-desk";
import { registerAdminRoutes } from "./routes-admin";
import { registerMiscRoutes } from "./routes-misc";
import { registerScheduleRoutes } from "./routes-schedule";
import { registerHealthRoutes } from "./health-content";
import { requireAdmin } from "./auth";

export { sanitizeCsvCell, csv } from "./csv";

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // Register Sports AI Agent endpoints
  registerAgentRoutes(app);
  registerEventsRoutes(app);
  registerFanZoneRoutes(app);
  // Register Dynamic Telemetry endpoints (specific paths before parameterized wildcards)
  registerDynamicRoutes(app);
  // Register Real Data Providers endpoints
  registerProviderRoutes(app);

  // v1.4.185 §2.7: the handlers that used to live in this file.
  registerPublicRoutes(app);
  registerDeskRoutes(app);
  registerAdminRoutes(app);
  registerMiscRoutes(app);

  registerLiveRoutes(app, requireAdmin);
  // v1.4.188 §189.2: schedule / leagues APIs (fixtures-backed).
  registerScheduleRoutes(app);
  // v1.4.189: content health endpoint (CTO review §2).
  registerHealthRoutes(app);
  startFeedPoller();
  return httpServer;
}
