import "dotenv/config";
import express from 'express';
import type { Request } from 'express';
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { redirectWwwToCanonical } from "./seo";
import { createServer } from "node:http";
import { initCronJobs } from "./cron";
import { getManageSecret } from "./manage-token";
import { runEventsSyncCheck } from "./events-sync-check";

import compression from "compression";
import { requestIdMiddleware, errorHandler } from "./errors";
import { cspMiddleware, cspReportHandler } from "./csp";
import { runReconcile } from "./reconcile";
import { sqlite } from "./storage";
import { logger } from "./log";

// Refuse to boot in production if MANAGE_SECRET is unset
getManageSecret();

const app = express();
const httpServer = createServer(app);

// Behind Render, Railway, Fly or Nginx: trust one proxy hop so req.ip and req.protocol are real.
app.set("trust proxy", 1);
app.disable("x-powered-by");

// v1.4.185 §2.9 / B5: every request gets an id (X-Request-Id) that
// ties log lines to the reference a visitor sees in an error body.
app.use(requestIdMiddleware);

// v1.4.185 §1.3: CSP header (nonce variant behind CSP_NONCE=on).
app.use(cspMiddleware);

// CSP violation reports (report-uri target, §1.3). Accepts the
// application/csp-report content type browsers send. Logs only.
app.post("/api/csp-report", express.json({ type: ["application/json", "application/csp-report"], limit: "16kb" }), cspReportHandler);

// v1.4.19 — www.themomentumindia.com → themomentumindia.com, permanent.
// Runs first so it covers every route (pages, /api, sitemaps, robots.txt).
// Only the www host redirects; localhost, onrender.com and other hosts
// pass through untouched.
app.use(redirectWwwToCanonical);
app.use(compression());
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  // v1.4.185 §2.5: extended Permissions-Policy. geolocation=() is
  // PRESERVED from v1.4.184 (the Events-near-me feature stays held
  // behind it — B11 / §3.4, blocked on the geolocation policy).
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()");
  if (req.secure) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});

// Basic spam protection: each IP can send 30 form submissions per 10 minutes.
// TTL-pruned bucket to prevent resetting limits when capacity is reached.
interface RateLimitBucket {
  timestamps: number[];
  lastUpdated: number;
}
const rateLimitMap = new Map<string, RateLimitBucket>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 30;

function pruneRateLimits() {
  const now = Date.now();
  for (const [ip, bucket] of rateLimitMap.entries()) {
    if (now - bucket.lastUpdated > RATE_LIMIT_WINDOW_MS) {
      rateLimitMap.delete(ip);
    }
  }
}

setInterval(pruneRateLimits, 60 * 1000).unref();

app.use("/api", (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD" || req.path.startsWith("/admin") || req.path === "/vitals") return next();
  const ip = req.ip ?? req.socket.remoteAddress ?? "?";
  const now = Date.now();

  if (rateLimitMap.size > 5000) {
    pruneRateLimits();
  }

  let bucket = rateLimitMap.get(ip);
  if (!bucket) {
    bucket = { timestamps: [], lastUpdated: now };
    rateLimitMap.set(ip, bucket);
  }

  bucket.timestamps = bucket.timestamps.filter(t => now - t < RATE_LIMIT_WINDOW_MS);
  bucket.lastUpdated = now;

  if (bucket.timestamps.length >= RATE_LIMIT_MAX) {
    return res.status(429).json({ message: "Too many submissions from your connection. Try again in a few minutes." });
  }

  bucket.timestamps.push(now);
  next();
});

app.get("/healthz", (_req, res) => res.json({ ok: true }));

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    limit: "64kb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false, limit: "64kb" }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse && !path.startsWith("/api/admin") && !path.startsWith("/api/fan") && process.env.NODE_ENV !== "production") {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      // v1.4.185 §2.9: the request id ties this line to the public
      // reference in any error body for the same request.
      logger.info(logLine, { requestId: req.requestId, source: "express" });
    }
  });

  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  // v1.4.141: the events table must match the verified JSONs (389) before
  // the server starts serving. In production a mismatch exits non-zero
  // (refused start — run the imports and restart); in dev it only warns,
  // so a Codespaces server booting before the imports is not blocked.
  runEventsSyncCheck();

  // v1.4.185 §5.3: medal reconciliation against 41 / 864 / 602 at
  // boot. Warn-only — a mismatch (including the known Asian 863 vs
  // 864 wrinkle) is reported, never fatal.
  try {
    runReconcile(sqlite);
  } catch (e: any) {
    logger.warn("Medal reconciliation failed to run", { error: String(e?.message ?? e) });
  }

  initCronJobs();

  // v1.4.185 §1.6: the global handler answers public 500s with a
  // reference, never err.message (server/errors.ts).
  app.use(errorHandler);

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(port, "0.0.0.0", () => {
    log(`serving on port ${port}`);
  });
})();
