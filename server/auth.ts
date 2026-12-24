import type { Request, Response, NextFunction } from "express";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { verifyManageToken, getManageSecret } from "./manage-token";
import { verifyAdminToken } from "./admin-tokens";
import { sqlite } from "./storage";

export interface AdminActor {
  id: string | number;
  username: string;
  role: "admin" | "moderator" | "editor";
}

declare global {
  namespace Express {
    interface Request {
      adminActor?: AdminActor;
      manageEmail?: string;
    }
  }
}

export const ADMIN_SESSION_COOKIE = "mi_admin_session";
export const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_FAIL_RESET_MS = 15 * 60 * 1000;
const ADMIN_FAIL_BACKOFF_THRESHOLD = 5;

// IP-based brute force protection with exponential backoff
interface FailRecord {
  attempts: number;
  lastAttempt: number;
  blockedUntil: number;
}
const adminFails = new Map<string, FailRecord>();

// Periodically clean up old fail records
setInterval(() => {
  const now = Date.now();
  for (const [ip, rec] of adminFails.entries()) {
    if (now - rec.lastAttempt > ADMIN_FAIL_RESET_MS) {
      adminFails.delete(ip);
    }
  }
}, 10 * 60 * 1000).unref();

function getClientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "?";
}

function getEnvAdminToken(): string {
  return typeof process.env.ADMIN_TOKEN === "string" ? process.env.ADMIN_TOKEN.trim() : "";
}

function getAdminSessionKey(): Buffer {
  // Incorporate ADMIN_TOKEN so rotating it automatically invalidates existing cookies.
  return createHash("sha256")
    .update(`mi-admin-session|${getEnvAdminToken()}|${getManageSecret()}`, "utf8")
    .digest();
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

export function createAdminSessionCookieValue(actor: AdminActor, now = Date.now()): string {
  const payload = Buffer.from(
    JSON.stringify({ u: actor.username, r: actor.role, exp: now + ADMIN_SESSION_TTL_MS }),
    "utf8",
  ).toString("base64url");
  const sig = createHmac("sha256", getAdminSessionKey()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminSessionCookieValue(value: string | undefined, now = Date.now()): AdminActor | null {
  if (!value || typeof value !== "string") return null;
  const parts = value.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts as [string, string];
  if (!payload || !sig) return null;
  try {
    const expectedSig = createHmac("sha256", getAdminSessionKey()).update(payload).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      u?: unknown;
      r?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.exp !== "number" || !Number.isFinite(parsed.exp) || parsed.exp <= now) return null;
    if (typeof parsed.u !== "string" || !parsed.u) return null;
    if (parsed.r !== "admin" && parsed.r !== "moderator" && parsed.r !== "editor") return null;
    return { id: parsed.u, username: parsed.u, role: parsed.r };
  } catch {
    return null;
  }
}

export function setAdminSessionCookie(req: Request, res: Response, actor: AdminActor): void {
  res.cookie(ADMIN_SESSION_COOKIE, createAdminSessionCookieValue(actor), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_MS,
    secure: Boolean(req.secure),
  });
}

export function clearAdminSessionCookie(req: Request, res: Response): void {
  res.clearCookie(ADMIN_SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: Boolean(req.secure),
  });
}

/**
 * Extracts raw admin bearer/header token from Authorization or x-admin-token.
 */
function extractHeaderToken(req: Request): string {
  const authHeader = String(req.get("authorization") ?? "").trim();
  if (authHeader) {
    const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (bearer) return bearer;
  }
  const xAdminToken = String(req.get("x-admin-token") ?? "").trim();
  if (xAdminToken) return xAdminToken;
  return "";
}

/**
 * Validates a presented raw token against process.env.ADMIN_TOKEN (no hardcoded
 * fallback), hashed admin_tokens, and the deprecated admin_users table.
 */
export function verifyPresentedAdminToken(given: string): AdminActor | null {
  if (!given) return null;

  // 1. Check process.env.ADMIN_TOKEN cleanly (no hardcoded fallback)
  const token = getEnvAdminToken();
  if (token.length > 0) {
    const a = Buffer.from(given);
    const b = Buffer.from(token);
    if (a.length === b.length && timingSafeEqual(a, b)) {
      return { id: "env_admin", username: "env_admin", role: "admin" };
    }
  }

  // 2. Hashed, expiring, per-user tokens (§1.2): the token is stored
  // only as a SHA-256 hash in admin_tokens, with a 90-day expiry and
  // last_used_at. See server/admin-tokens.ts and
  // scripts/migrate-admin-tokens.ts. Tokens are bearer tokens — NOT
  // bound to an IP (IP binding breaks admins on dynamic IPs; the
  // IP-keyed brute-force lockout above is the anti-guessing
  // mechanism, not token binding).
  try {
    const row = verifyAdminToken(sqlite, given);
    if (row) {
      return { id: row.username, username: row.username, role: row.role };
    }
  } catch {
    // Table might not exist yet during initial boot
  }

  // 3. DEPRECATED legacy fallback: named admin accounts whose token
  // is still stored in plaintext in admin_users.token. Kept only
  // until the migration script has run and Aman confirms the old
  // rows can go — then this block is deleted. New tokens must be
  // issued through admin_tokens (hashed), never added here.
  try {
    const user = sqlite.prepare(
      "SELECT id, username, role FROM admin_users WHERE token = ? AND active = 1"
    ).get(given) as { id: number; username: string; role: "admin" | "moderator" | "editor" } | undefined;
    if (user) {
      return { id: user.username, username: user.username, role: user.role };
    }
  } catch {
    // Table might not exist yet during initial boot
  }

  return null;
}

function getActiveLockout(ip: string, now: number): FailRecord | undefined {
  const fail = adminFails.get(ip);
  if (!fail) return undefined;
  if (now - fail.lastAttempt > ADMIN_FAIL_RESET_MS) {
    adminFails.delete(ip);
    return undefined;
  }
  return fail;
}

function recordAdminFailure(ip: string, now: number): void {
  const prev = getActiveLockout(ip, now);
  const attempts = (prev ? prev.attempts : 0) + 1;
  // Exponential backoff: after 5 failures, wait 2^(attempts-5) seconds up to 15 minutes
  let backoffMs = 0;
  if (attempts >= ADMIN_FAIL_BACKOFF_THRESHOLD) {
    backoffMs = Math.min(15 * 60 * 1000, Math.pow(2, attempts - ADMIN_FAIL_BACKOFF_THRESHOLD) * 1000);
  }
  adminFails.set(ip, {
    attempts,
    lastAttempt: now,
    blockedUntil: now + backoffMs,
  });
}

function authenticateRequest(req: Request): {
  actor: AdminActor | null;
  presented: boolean;
  invalidSessionCookie: boolean;
} {
  const headerToken = extractHeaderToken(req);
  if (headerToken) {
    return {
      actor: verifyPresentedAdminToken(headerToken),
      presented: true,
      invalidSessionCookie: false,
    };
  }

  const cookies = parseCookies(req.get("cookie"));
  const sessionCookie = cookies[ADMIN_SESSION_COOKIE];
  if (sessionCookie) {
    const actor = verifyAdminSessionCookieValue(sessionCookie);
    return {
      actor,
      presented: true,
      invalidSessionCookie: !actor,
    };
  }

  const rawCookieToken = (cookies.admin_token || cookies.mi_admin_token || "").trim();
  if (rawCookieToken) {
    return {
      actor: verifyPresentedAdminToken(rawCookieToken),
      presented: true,
      invalidSessionCookie: false,
    };
  }

  return { actor: null, presented: false, invalidSessionCookie: false };
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const ip = getClientIp(req);
  const now = Date.now();

  const fail = getActiveLockout(ip, now);
  if (fail && fail.blockedUntil > now) {
    const waitSec = Math.ceil((fail.blockedUntil - now) / 1000);
    res.setHeader("Retry-After", String(waitSec));
    res.status(429).json({
      message: `Too many wrong admin attempts. Locked out for ${waitSec} more seconds.`,
    });
    return;
  }

  const { actor, presented, invalidSessionCookie } = authenticateRequest(req);

  if (!presented) {
    res.status(401).json({ message: "Admin authorization required." });
    return;
  }

  if (!actor) {
    if (invalidSessionCookie) clearAdminSessionCookie(req, res);
    recordAdminFailure(ip, now);
    res.status(401).json({ message: "Wrong admin token" });
    return;
  }

  // Clear failure records on successful login
  adminFails.delete(ip);

  req.adminActor = actor;
  res.set("Cache-Control", "no-store");
  next();
}

export function handleAdminLogin(req: Request, res: Response): void {
  const ip = getClientIp(req);
  const now = Date.now();

  const fail = getActiveLockout(ip, now);
  if (fail && fail.blockedUntil > now) {
    const waitSec = Math.ceil((fail.blockedUntil - now) / 1000);
    res.setHeader("Retry-After", String(waitSec));
    res.status(429).json({
      message: `Too many wrong admin attempts. Locked out for ${waitSec} more seconds.`,
    });
    return;
  }

  const bodyToken = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  const given = bodyToken || extractHeaderToken(req);

  if (!given) {
    res.status(400).json({ message: "Admin token is required." });
    return;
  }

  const actor = verifyPresentedAdminToken(given);
  if (!actor) {
    recordAdminFailure(ip, now);
    res.status(401).json({ message: "Wrong admin token" });
    return;
  }

  adminFails.delete(ip);
  setAdminSessionCookie(req, res, actor);
  res.set("Cache-Control", "no-store");
  res.json({ ok: true, actor: { username: actor.username, role: actor.role } });
}

export function handleAdminSession(req: Request, res: Response): void {
  const { actor, invalidSessionCookie } = authenticateRequest(req);
  if (invalidSessionCookie) {
    clearAdminSessionCookie(req, res);
  }
  res.set("Cache-Control", "no-store");
  if (!actor) {
    res.json({ authenticated: false });
    return;
  }
  res.json({ authenticated: true, actor: { username: actor.username, role: actor.role } });
}

export function handleAdminLogout(req: Request, res: Response): void {
  clearAdminSessionCookie(req, res);
  res.set("Cache-Control", "no-store");
  res.json({ ok: true });
}

/**
 * Middleware: require valid manage token for subscriber / follower routes
 */
export function requireManage(req: Request, res: Response, next: NextFunction): void {
  const emailParam = req.params.email || req.query.email || req.body?.email;
  if (!emailParam || typeof emailParam !== "string") {
    res.status(400).json({ message: "Email is required to manage subscriptions or alerts." });
    return;
  }

  const email = emailParam.trim().toLowerCase();
  const token = (req.get("x-manage-token") || req.query.t || req.body?.token) as string | undefined;

  if (!verifyManageToken(email, token)) {
    res.status(403).json({
      message: "Access forbidden. A valid manage token is required. Use the link sent to your email or manage from the device you used to subscribe.",
    });
    return;
  }

  req.manageEmail = email;
  next();
}
