/**
 * Nightly on-disk backup (v1.4.185 §5.5).
 *
 * Every night at 02:00 IST the cron job runs VACUUM INTO, writing a
 * compact copy of data.db to <backupDir>/momentum-YYYY-MM-DD.db,
 * then prunes copies older than 7 days. ON-DISK ONLY: an off-disk
 * copy (Render snapshots or object storage) needs Aman — A9 is held,
 * see PATCH_NOTES §185. A Render free-tier restart still wipes the
 * disk, so this backup protects against corruption and bad writes,
 * not against a deploy wipe.
 *
 * VACUUM INTO runs on its own connection and must not run inside a
 * transaction; the file path is escaped (single quotes doubled) so
 * a directory name can never break out of the statement.
 */
import fs from "node:fs";
import path from "node:path";

export const BACKUP_RETENTION_DAYS = 7;

export function backupDir(): string {
  const base = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : process.cwd();
  return path.join(base, "backups");
}

export function backupFileName(date: Date = new Date()): string {
  return `momentum-${date.toISOString().slice(0, 10)}.db`;
}

function escapeSqliteString(s: string): string {
  return s.replace(/'/g, "''");
}

/**
 * Writes a VACUUM INTO copy of dbPath into dir, then prunes files
 * older than BACKUP_RETENTION_DAYS. Returns the path written, or
 * null when the source database does not exist (dev without data).
 * `dbFactory` is injectable so tests can pass a throwaway database
 * module; by default it is better-sqlite3.
 */
export function backupDb(opts: {
  dbPath: string;
  dir: string;
  now?: Date;
  dbFactory?: (p: string) => { exec: (sql: string) => void; close: () => void };
}): string | null {
  const now = opts.now ?? new Date();
  if (!fs.existsSync(opts.dbPath)) return null;
  fs.mkdirSync(opts.dir, { recursive: true });
  const dest = path.join(opts.dir, backupFileName(now));
  const open = opts.dbFactory ?? ((p: string) => {
    // Lazy require: keeps this module importable without the native
    // binding in unit tests that inject their own factory. Opened
    // read-write: VACUUM INTO refuses a readonly connection, even
    // though it never modifies the source file.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Database = require("better-sqlite3");
    return new Database(p);
  });
  const db = open(opts.dbPath);
  try {
    db.exec(`VACUUM INTO '${escapeSqliteString(dest)}'`);
  } finally {
    db.close();
  }
  pruneBackups(opts.dir, now);
  return dest;
}

/** Deletes momentum-*.db files older than the retention window. */
export function pruneBackups(dir: string, now: Date = new Date()): string[] {
  const cutoff = now.getTime() - BACKUP_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const removed: string[] = [];
  let names: string[] = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return removed;
  }
  for (const name of names) {
    if (!/^momentum-\d{4}-\d{2}-\d{2}\.db$/.test(name)) continue;
    const full = path.join(dir, name);
    try {
      if (fs.statSync(full).mtimeMs < cutoff) {
        fs.rmSync(full);
        removed.push(full);
      }
    } catch {
      // A file that vanishes mid-prune is already gone; move on.
    }
  }
  return removed;
}
