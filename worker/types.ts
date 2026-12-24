export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<{ meta?: { last_row_id?: number; changes?: number } }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface AssetsFetcher {
  fetch(input: Request | URL | string, init?: RequestInit): Promise<Response>;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface WorkerScheduledController {
  cron: string;
  scheduledTime?: number;
}

export interface Env {
  ASSETS: AssetsFetcher;
  DB: D1Database;
  AI?: { run(model:string, input:unknown): Promise<{response:unknown}> };
  CF_ZONE_ID?: string;
  CF_CACHE_PURGE_TOKEN?: string;
  CF_VERSION_METADATA?: {
    id?: string;
    tag?: string;
    timestamp?: string;
  };
  ADMIN_TOKEN?: string;
  RESULTS_FEED_URL?: string;
  EVENTS_FEED_URL?: string;
  MANAGE_SECRET?: string;
  THESPORTSDB_API_KEY?: string;
  INDEXNOW_KEY?: string;
  SNAPSHOT_API_KEY?: string;
  BREVO_API_KEY?: string;
  EMAIL_UNSUB_SECRET?: string;
}

export { SITE_ORIGIN as ORIGIN } from "../shared/brand";
export const SESSION_COOKIE_NAME = "mi_admin_session";
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function jsonOk(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

// Opt in only anonymous read endpoints. The edge policy supplies their TTL.
export function publicJson(data: unknown): Response {
  return jsonOk(data, 200, { "Cache-Control": "public, max-age=0" });
}

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>): Response {
  return jsonOk({ error: message, message, ...(extra ?? {}) }, status);
}

export async function readJsonBody<T = Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as T) : null;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function signSessionValue(token: string, expMs: number): Promise<string> {
  const encoder = new TextEncoder();
  const payload = `${expMs}`;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`mi-admin-session|${token}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  const sigHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${payload}.${sigHex}`;
}

export async function verifySessionValue(cookieVal: string | undefined, token: string): Promise<boolean> {
  if (!cookieVal || !token) return false;
  const dotIdx = cookieVal.indexOf(".");
  if (dotIdx <= 0) return false;
  const expStr = cookieVal.slice(0, dotIdx);
  const sigHex = cookieVal.slice(dotIdx + 1);
  const expMs = Number(expStr);
  if (!Number.isFinite(expMs) || Date.now() > expMs) return false;
  const expected = await signSessionValue(token, expMs);
  const expectedSig = expected.slice(expected.indexOf(".") + 1);
  return timingSafeEqualStr(sigHex.toLowerCase(), expectedSig.toLowerCase());
}

export function extractBearerOrHeaderToken(request: Request): string {
  const auth = (request.headers.get("Authorization") ?? "").trim();
  if (auth) {
    const m = auth.match(/^Bearer\s+(.+)$/i);
    if (m && m[1]) return m[1].trim();
  }
  const xToken = (request.headers.get("x-admin-token") ?? "").trim();
  return xToken;
}

export async function isRequestAdminAuthed(request: Request, env: Env): Promise<boolean> {
  const adminToken = (env.ADMIN_TOKEN ?? "").trim();
  if (!adminToken) return false;
  const headerToken = extractBearerOrHeaderToken(request);
  if (headerToken && timingSafeEqualStr(headerToken, adminToken)) {
    return true;
  }
  const cookies = parseCookies(request.headers.get("Cookie"));
  if (await verifySessionValue(cookies[SESSION_COOKIE_NAME], adminToken)) {
    return true;
  }
  const rawCookieToken = (cookies.admin_token || cookies.mi_admin_token || "").trim();
  return Boolean(rawCookieToken && timingSafeEqualStr(rawCookieToken, adminToken));
}

export async function isSnapshotAuthed(request: Request, env: Env): Promise<boolean> {
  const bearer = extractBearerOrHeaderToken(request);
  const snapKey = (env.SNAPSHOT_API_KEY ?? "").trim();
  if (snapKey && bearer && timingSafeEqualStr(bearer, snapKey)) {
    return true;
  }
  return isRequestAdminAuthed(request, env);
}

export function makeSessionCookie(value: string, maxAgeSec: number, isHttps: boolean): string {
  const sec = isHttps ? " Secure;" : "";
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax;${sec} Max-Age=${maxAgeSec}`;
}

export function clearSessionCookie(isHttps: boolean): string {
  const sec = isHttps ? " Secure;" : "";
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax;${sec} Max-Age=0`;
}

export function makeRef(prefix: string, id: number): string {
  return `${prefix}-${String(id).padStart(5, "0")}`;
}

export function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

export function cleanText(raw: unknown, maxLen = 2000): string {
  return typeof raw === "string" ? raw.trim().slice(0, maxLen) : "";
}

export function escapeCsvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = String(v);
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCsv(headers: string[], rows: Record<string, unknown>[]): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const r of rows) {
    lines.push(headers.map((h) => escapeCsvCell(r[h])).join(","));
  }
  return lines.join("\r\n");
}

export async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function recordAuditLog(
  db: D1Database,
  entry: { actor: string; role?: string; action: string; target_table: string; target_id?: number | null; details?: string | null },
): Promise<number | null> {
  try {
    const res = await db
      .prepare("INSERT INTO audit_log (actor, role, action, target_table, target_id, details) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(entry.actor, entry.role ?? "admin", entry.action, entry.target_table, entry.target_id ?? null, entry.details ?? null)
      .run();
    return Number(res.meta?.last_row_id ?? 0) || null;
  } catch {
    return null;
  }
}
