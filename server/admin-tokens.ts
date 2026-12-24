/**
 * Hashed, expiring, per-user admin tokens (v1.4.185 §1.2).
 *
 * Replaces the old pattern — a single shared ADMIN_TOKEN env value
 * plus plaintext per-user tokens in admin_users.token — with tokens
 * that are:
 * - per-user (username + role recorded at issue),
 * - stored hashed (SHA-256 of the token; the token itself is never
 *   written to the DB, a log, or a response after issue),
 * - expiring (90 days by default; last_used_at is refreshed on use),
 * - revocable (revoked flag, checked on every verification).
 *
 * The ADMIN_TOKEN env fallback stays in server/auth.ts (rotation is
 * A5, owned by Aman — see PATCH_NOTES §185.1.1), and the legacy
 * admin_users plaintext check stays as a deprecated fallback until
 * the migration script (scripts/migrate-admin-tokens.ts) has run and
 * Aman confirms the old rows can go. The admin token is already held
 * in memory only in the admin page (client/src/pages/admin.tsx
 * memToken — verified 7 Dec 2026); nothing in this patch puts it in
 * localStorage, and tokens are NOT bound to an IP: binding to IP
 * breaks admins behind NAT / on dynamic IPs, and the IP-keyed
 * brute-force lockout in auth.ts is the mechanism that stops
 * guessing, not IP binding.
 *
 * The store takes the DB handle as a parameter so tests can use an
 * in-memory database instead of the real data.db.
 */

import crypto from "node:crypto";

export const ADMIN_TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000;
export const ADMIN_TOKEN_PREFIX = "miat_";

export interface AdminTokenRow {
  id: number;
  username: string;
  role: "admin" | "moderator" | "editor";
  token_hash: string;
  expires_at: string;
  last_used_at: string | null;
  created_at: string;
  revoked: number;
}

/** SHA-256 hex of a token value — the only form ever stored. */
export function hashAdminToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

/** A fresh bearer token. Returned to the caller once, at issue. */
export function newAdminTokenValue(): string {
  return `${ADMIN_TOKEN_PREFIX}${crypto.randomBytes(24).toString("base64url")}`;
}

export function ensureAdminTokenTables(db: any): void {
  db.exec(`CREATE TABLE IF NOT EXISTS admin_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('editor', 'moderator', 'admin')),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    last_used_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    revoked INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_admin_tokens_hash ON admin_tokens(token_hash);`);
}

export function issueAdminToken(
  db: any,
  opts: { username: string; role: "admin" | "moderator" | "editor"; ttlMs?: number; now?: number },
): { token: string; row: AdminTokenRow } {
  const now = opts.now ?? Date.now();
  const token = newAdminTokenValue();
  const expires_at = new Date(now + (opts.ttlMs ?? ADMIN_TOKEN_TTL_MS)).toISOString();
  const info = db
    .prepare("INSERT INTO admin_tokens (username, role, token_hash, expires_at) VALUES (?, ?, ?, ?)")
    .run(opts.username, opts.role, hashAdminToken(token), expires_at);
  const row = db.prepare("SELECT * FROM admin_tokens WHERE id = ?").get(Number(info.lastInsertRowid)) as AdminTokenRow;
  return { token, row };
}

/**
 * Verifies a presented token: hash lookup, not revoked, not
 * expired. On success, refreshes last_used_at and returns the row.
 * On any failure returns null (no reason is leaked to the caller).
 */
export function verifyAdminToken(db: any, token: string, now: number = Date.now()): AdminTokenRow | null {
  if (!token || typeof token !== "string") return null;
  let row: AdminTokenRow | undefined;
  try {
    row = db.prepare("SELECT * FROM admin_tokens WHERE token_hash = ?").get(hashAdminToken(token)) as AdminTokenRow | undefined;
  } catch {
    return null;
  }
  if (!row || row.revoked) return null;
  if (new Date(row.expires_at).getTime() <= now) return null;
  try {
    db.prepare("UPDATE admin_tokens SET last_used_at = datetime('now') WHERE id = ?").run(row.id);
  } catch {
    // last_used_at is bookkeeping; a failure here must not fail auth.
  }
  return { ...row, last_used_at: new Date(now).toISOString() };
}

export function revokeAdminToken(db: any, id: number): boolean {
  const info = db.prepare("UPDATE admin_tokens SET revoked = 1 WHERE id = ?").run(id);
  return Number(info.changes ?? 0) > 0;
}

export function listAdminTokens(db: any): AdminTokenRow[] {
  return db.prepare("SELECT * FROM admin_tokens ORDER BY id DESC").all() as AdminTokenRow[];
}
