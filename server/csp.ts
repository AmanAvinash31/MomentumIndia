/**
 * CSP nonce (v1.4.185 §1.3).
 *
 * Behind CSP_NONCE=on only — off by default, so development and the
 * current production behaviour are unchanged. When on, every
 * response carries a fresh per-request nonce and a script-src of
 * `'self' 'nonce-<n>' 'strict-dynamic'`; the two inline scripts the
 * server shell injects (window.__MI_PATH__ and window.__MI_HERO__
 * in seo.ts) are stamped with that nonce by withNonce() in
 * static.ts. Host allowlists are kept for older browsers that do
 * not understand 'strict-dynamic'.
 *
 * Staged rollout (needs Aman — A6): set CSP_NONCE=on in staging,
 * watch /api/csp-report for a day, then promote. The report sink
 * below only logs; it never blocks.
 */
import type { Request, Response, NextFunction } from "express";
import crypto from "node:crypto";
import { logger } from "./log";

export const CSP_NONCE_ENV = "CSP_NONCE";

/** True only when CSP_NONCE=on is set explicitly. */
export function cspEnabled(): boolean {
  return process.env[CSP_NONCE_ENV] === "on";
}

/** The production CSP header exactly as served before §1.3. */
export const CSP_LEGACY_HEADER =
  "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: https:; connect-src 'self' ws: wss: https://www.google-analytics.com https://*.google-analytics.com; frame-ancestors 'self'; object-src 'none'; base-uri 'self';";

/** CSP header for a request carrying this nonce. */
export function buildCspHeader(nonce?: string): string {
  if (!nonce) return CSP_LEGACY_HEADER;
  return (
    "default-src 'self'; " +
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://www.googletagmanager.com https://www.google-analytics.com; ` +
    "style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: https:; " +
    "connect-src 'self' ws: wss: https://www.google-analytics.com https://*.google-analytics.com; " +
    "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; report-uri /api/csp-report;"
  );
}

/**
 * Sets the CSP header. With CSP_NONCE=on, generates a fresh nonce
 * per request, stores it on req.cspNonce for the shell renderer,
 * and emits the strict-dynamic header. Otherwise emits the legacy
 * header, byte-identical to the pre-185 one.
 */
export function cspMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!cspEnabled()) {
    res.setHeader("Content-Security-Policy", CSP_LEGACY_HEADER);
    next();
    return;
  }
  const nonce = crypto.randomBytes(16).toString("base64");
  req.cspNonce = nonce;
  res.locals.cspNonce = nonce;
  res.setHeader("Content-Security-Policy", buildCspHeader(nonce));
  next();
}

/**
 * Report sink: browsers POST CSP violations here (report-uri).
 * Logged as structured warnings (truncated — a report body is
 * attacker-influenced input, never trusted or echoed back).
 * Always 204; nothing here blocks a page.
 */
export function cspReportHandler(req: Request, res: Response): void {
  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const report = (body as any)["csp-report"] ?? body;
    logger.warn("CSP violation report", {
      requestId: req.requestId,
      blockedUri: typeof report?.["blocked-uri"] === "string" ? report["blocked-uri"].slice(0, 200) : undefined,
      violatedDirective: typeof report?.["violated-directive"] === "string" ? report["violated-directive"].slice(0, 200) : undefined,
      documentUri: typeof report?.["document-uri"] === "string" ? report["document-uri"].slice(0, 200) : undefined,
    });
  } catch {
    // A malformed report must never 500 the sink.
  }
  res.status(204).end();
}
