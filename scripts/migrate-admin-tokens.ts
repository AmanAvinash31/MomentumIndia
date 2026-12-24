/**
 * Migration: plaintext admin_users tokens -> hashed admin_tokens.
 *
 * v1.4.185 §1.2. RUN BY HAND, never at boot:
 *
 *   npx tsx scripts/migrate-admin-tokens.ts
 *
 * What it does:
 * - creates the admin_tokens table (see server/admin-tokens.ts);
 * - for every active admin_users row, inserts ONE hashed token row
 *   with the same username/role, expiring 90 days from the run, by
 *   hashing the existing plaintext token value — so the token itself
 *   does not change and existing admins keep working, while the
 *   database stops holding the bearer value in plaintext;
 * - is re-runnable (INSERT OR IGNORE on token_hash) and read-only
 *   towards admin_users: it never updates or deletes those rows.
 *
 * What it does NOT do (deliberately — Aman owns these, A5):
 * - rotate ADMIN_TOKEN or any token value;
 * - delete the legacy admin_users.token column or rows. Removing
 *   the deprecated plaintext fallback from server/auth.ts happens
 *   only after Aman confirms every admin has a hashed token and
 *   the old rows can go.
 */
import path from "node:path";
import { sqlite, DB_PATH } from "../server/storage";
import { ensureAdminTokenTables, hashAdminToken, ADMIN_TOKEN_TTL_MS } from "../server/admin-tokens";

function main(): void {
  ensureAdminTokenTables(sqlite);
  const users = sqlite
    .prepare("SELECT id, username, role, token, active FROM admin_users")
    .all() as { id: number; username: string; role: string; token: string; active: number }[];
  const expiresAt = new Date(Date.now() + ADMIN_TOKEN_TTL_MS).toISOString();
  const insert = sqlite.prepare(
    "INSERT OR IGNORE INTO admin_tokens (username, role, token_hash, expires_at) VALUES (?, ?, ?, ?)",
  );
  let migrated = 0;
  let skipped = 0;
  for (const u of users) {
    if (!u.active || !u.token || !["admin", "moderator", "editor"].includes(u.role)) {
      skipped += 1;
      continue;
    }
    const info = insert.run(u.username, u.role, hashAdminToken(u.token), expiresAt);
    if (Number(info.changes ?? 0) > 0) migrated += 1;
  }
  const total = (sqlite.prepare("SELECT COUNT(*) n FROM admin_tokens").get() as { n: number }).n;
  console.log(`[migrate-admin-tokens] db=${DB_PATH} users=${users.length} migrated=${migrated} skipped=${skipped} admin_tokens_total=${total}`);
  console.log("[migrate-admin-tokens] Done. admin_users rows were NOT changed. Verify an admin can sign in, then remove the legacy fallback in server/auth.ts.");
}

main();
