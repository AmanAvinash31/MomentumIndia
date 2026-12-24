/**
 * Public error handling (v1.4.185 §1.6) and request-id middleware
 * (§2.9 / B5).
 *
 * Rule: a public 500 body carries a reference, never err.message.
 * The reference IS the request id — the same id is set on the
 * X-Request-Id response header and written into the structured log
 * (server/log.ts), so an operator can find the full server-side
 * error from the short string a visitor reports.
 */
import type { Request, Response, NextFunction } from "express";
import crypto from "node:crypto";
import { logger } from "./log";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      cspNonce?: string;
    }
  }
}

/** A short, unguessable-per-request id: `mi-` + 16 hex chars. */
export function newRequestId(): string {
  return `mi-${crypto.randomBytes(8).toString("hex")}`;
}

/**
 * Assigns req.requestId (or reuses the client's X-Request-Id when it
 * is a short safe token, so a caller can correlate end to end) and
 * echoes it on the response. Mount first, before any handler that
 * can fail.
 */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = String(req.get("x-request-id") ?? "").trim();
  req.requestId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(incoming) ? incoming : newRequestId();
  res.setHeader("X-Request-Id", req.requestId);
  next();
}

/**
 * The public failure body: a human message plus the reference.
 * 5xx callers must pass a generic message — never err.message.
 */
export function publicFail(res: Response, status: number, message: string, req?: Request): void {
  const ref = req?.requestId ?? newRequestId();
  if (!req?.requestId) res.setHeader("X-Request-Id", ref);
  res.status(status).json({ message, ref });
}

/**
 * Global error handler. 500s are logged in full server-side (with
 * the request id) and answered with a generic message + reference.
 * 4xx errors keep their own message — it is already a client-facing
 * validation message, not an internals leak.
 */
export function errorHandler(err: any, req: Request, res: Response, next: NextFunction): void {
  const status = err?.status || err?.statusCode || 500;
  if (res.headersSent) return next(err);
  if (status >= 500) {
    logger.error("Internal Server Error", {
      requestId: req.requestId,
      status,
      error: String(err?.message ?? err),
      stack: typeof err?.stack === "string" ? err.stack.slice(0, 2000) : undefined,
      method: req.method,
      path: req.path,
    });
    publicFail(res, 500, "Something went wrong. Quote this reference when reporting it.", req);
    return;
  }
  publicFail(res, status, err?.message || "Request failed.", req);
}
