import "dotenv/config";
import express, { Response, NextFunction } from 'express';
import type { Request } from 'express';
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { redirectWwwToCanonical } from "./seo";
import { createServer } from "node:http";
import { initCronJobs } from "./cron";
import { getManageSecret } from "./manage-token";
import { runEventsSyncCheck } from "./events-sync-check";

import compression from "compression";

// Refuse to boot in production if MANAGE_SECRET is unset
getManageSecret();

const app = express();
const httpServer = createServer(app);

// Behind Render, Railway, Fly or Nginx: trust one proxy hop so req.ip and req.protocol are real.
app.set("trust proxy", 1);
app.disable("x-powered-by");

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
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: https:; connect-src 'self' ws: wss: https://www.google-analytics.com https://*.google-analytics.com; frame-ancestors 'self'; object-src 'none'; base-uri 'self';"
  );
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

      log(logLine);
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

  initCronJobs();

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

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
