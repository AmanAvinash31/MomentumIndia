/**
 * Feed quarantine (v1.4.185 §5.4 / B8).
 *
 * The results feed used to upsert every row straight into
 * live_medals / fixtures. Six ingest rules now screen each row
 * first; a row that fails any rule goes to feed_quarantine with the
 * rule name and reason, and never reaches a public table. An admin
 * reviews the queue (GET /api/admin/quarantine) and approves
 * (re-ingests that one row) or rejects each item.
 *
 * The six rules:
 * 1. medal-shape — a medal row must carry games, a YYYY-MM-DD date,
 *    athlete, sport, event and a medal code in G/S/B.
 * 2. score-numeric — a fixture score, when present, must be a finite
 *    integer 0–999. Headline-only rows carry null scores and pass;
 *    headline text must never be mapped into a score field (the
 *    184 §20 rule, now enforced at ingest instead of at read time).
 * 3. future-final — a fixture marked final whose date is more than
 *    one day ahead of today cannot be a finished result yet.
 * 4. duplicate-ext-id — an ext_id already in the target table, or
 *    repeated inside the same batch, is quarantined, never upserted
 *    over the existing row (the old ingest overwrote on conflict).
 * 5. future-result — any result (medal or fixture) dated more than
 *    one day ahead of today is held, not published.
 * 6. score-json — a fixture's score_json, when present, must parse
 *    to a valid sport template (shared/score-templates.ts). An
 *    invalid score format is quarantined in admin feed review
 *    (spec 189 item 7 rule 4); at read time it would fall back to
 *    the generic score, never crash.
 * 7. blocked-marker (v1.4.189, dataset validation #7) — an
 *    identifying text field carrying a drafting leftover
 *    ("re-check before publishing", "internal only", "needs
 *    source", "placeholder", "lorem ipsum", "sample data",
 *    "demo votes", "TBD", "TODO") is held, never published.
 *    The marker list lives in server/blocked-markers.ts; venue /
 *    notes are NOT scanned — a venue of "TBD" is an honest
 *    published state in this tree, not a drafting leftover.
 *
 * Rule functions are pure (they take the row + a small context), so
 * they are unit-tested without a database. The store functions take
 * the DB handle as a parameter.
 */

import { parseScoreJson } from "../shared/score-templates";
import { scanBlockedMarkers } from "./blocked-markers";

export interface QuarantineHit {
  rule: string;
  reason: string;
}

export interface QuarantineContext {
  /** Today in IST (YYYY-MM-DD). Defaults to the real today. */
  todayIst?: string;
  /** ext_ids already present in the target table. */
  existingExtIds?: Set<string>;
  /** ext_ids already seen in this batch. */
  batchExtIds?: Set<string>;
}

export interface FeedRow {
  kind: "medal" | "fixture";
  ext_id?: string;
  games?: string;
  date?: string;
  athlete?: string;
  sport?: string;
  event?: string;
  medal?: string;
  league?: string;
  home?: string;
  away?: string;
  home_score?: number | null;
  away_score?: number | null;
  score_json?: string | null;
  status?: string;
  [key: string]: unknown;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function futureByMoreThanOneDay(date: string, today: string): boolean {
  if (!DATE_RE.test(date)) return false;
  return date > addDays(today, 1);
}

function addDays(yyyyMmDd: string, days: number): string {
  const d = new Date(`${yyyyMmDd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function defaultTodayIst(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Rule 1 — medal rows must be complete and well-formed. */
export function medalShapeRule(row: FeedRow): QuarantineHit | null {
  if (row.kind !== "medal") return null;
  if (!row.games || typeof row.games !== "string") return { rule: "medal-shape", reason: "Medal row has no games code." };
  if (!row.date || !DATE_RE.test(row.date)) return { rule: "medal-shape", reason: "Medal row has no valid YYYY-MM-DD date." };
  for (const f of ["athlete", "sport", "event"] as const) {
    if (!row[f] || typeof row[f] !== "string" || !(row[f] as string).trim()) {
      return { rule: "medal-shape", reason: `Medal row is missing ${f}.` };
    }
  }
  if (row.medal !== "G" && row.medal !== "S" && row.medal !== "B") {
    return { rule: "medal-shape", reason: "Medal code must be G, S or B." };
  }
  return null;
}

/** Rule 2 — scores must be numbers (or null); never headline text. */
export function scoreNumericRule(row: FeedRow): QuarantineHit | null {
  if (row.kind !== "fixture") return null;
  for (const f of ["home_score", "away_score"] as const) {
    const v = row[f];
    if (v === null || v === undefined) continue;
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 999) {
      return { rule: "score-numeric", reason: `Fixture ${f} is not a whole number 0–999.` };
    }
  }
  return null;
}

/** Rule 3 — a "final" fixture cannot be dated in the future. */
export function futureFinalRule(row: FeedRow, ctx: QuarantineContext = {}): QuarantineHit | null {
  if (row.kind !== "fixture" || row.status !== "final") return null;
  if (!row.date || !DATE_RE.test(row.date)) return null;
  const today = ctx.todayIst ?? defaultTodayIst();
  if (futureByMoreThanOneDay(row.date, today)) {
    return { rule: "future-final", reason: "Fixture is marked final but dated more than a day ahead." };
  }
  return null;
}

/** Rule 4 — a duplicate ext_id never overwrites the live row. */
export function duplicateExtIdRule(row: FeedRow, ctx: QuarantineContext = {}): QuarantineHit | null {
  const id = typeof row.ext_id === "string" ? row.ext_id : "";
  if (!id) return null;
  if (ctx.existingExtIds?.has(id)) return { rule: "duplicate-ext-id", reason: "ext_id already exists in the live table." };
  if (ctx.batchExtIds?.has(id)) return { rule: "duplicate-ext-id", reason: "ext_id is repeated inside this batch." };
  return null;
}

/** Rule 5 — no result dated more than a day ahead is published. */
export function futureResultRule(row: FeedRow, ctx: QuarantineContext = {}): QuarantineHit | null {
  if (!row.date || !DATE_RE.test(row.date)) return null;
  const today = ctx.todayIst ?? defaultTodayIst();
  if (futureByMoreThanOneDay(row.date, today)) {
    return { rule: "future-result", reason: "Result is dated more than a day ahead." };
  }
  return null;
}

/** Rule 6 — a fixture's score_json, when present, must be a valid
 * sport template (spec 189 item 7 rule 4). */
export function scoreJsonRule(row: FeedRow): QuarantineHit | null {
  if (row.kind !== "fixture") return null;
  const raw = row.score_json;
  if (raw == null || String(raw).trim() === "") return null;
  const parsed = parseScoreJson(String(raw));
  if (parsed.ok) return null;
  return { rule: "score-json", reason: `Fixture score_json is invalid: ${parsed.error}` };
}

/** Rule 7 — blocked-publication markers (v1.4.189, #7). A row
 * whose identifying text carries a drafting leftover is held for
 * admin review, never published. Venue is deliberately not
 * scanned (see server/blocked-markers.ts). */
export function blockedMarkerRule(row: FeedRow): QuarantineHit | null {
  const hit = scanBlockedMarkers(row as Record<string, unknown>);
  if (!hit) return null;
  return { rule: "blocked-marker", reason: `Field "${hit.field}" contains blocked-publication marker "${hit.marker}".` };
}

/** Runs the applicable rules in order; first hit wins. */
export function quarantineCheck(row: FeedRow, ctx: QuarantineContext = {}): QuarantineHit | null {
  return (
    medalShapeRule(row) ??
    scoreNumericRule(row) ??
    scoreJsonRule(row) ??
    blockedMarkerRule(row) ??
    futureFinalRule(row, ctx) ??
    duplicateExtIdRule(row, ctx) ??
    futureResultRule(row, ctx)
  );
}

/* ---------- store (takes the DB handle) ---------- */

export function ensureQuarantineTables(db: any): void {
  db.exec(`CREATE TABLE IF NOT EXISTS feed_quarantine (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT NOT NULL,
    kind TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    rule TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    reviewed_by TEXT,
    reviewed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_feed_quarantine_status ON feed_quarantine(status);`);
}

export interface QuarantineRow {
  id: number;
  source: string;
  kind: string;
  payload_json: string;
  rule: string;
  reason: string;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export function quarantineAdd(
  db: any,
  item: { source: string; kind: string; payload: unknown; rule: string; reason: string },
): number {
  const info = db
    .prepare("INSERT INTO feed_quarantine (source, kind, payload_json, rule, reason) VALUES (?, ?, ?, ?, ?)")
    .run(item.source, item.kind, JSON.stringify(item.payload), item.rule, item.reason);
  return Number(info.lastInsertRowid);
}

export function quarantineList(db: any, status = "pending", limit = 100): QuarantineRow[] {
  return db
    .prepare("SELECT * FROM feed_quarantine WHERE status = ? ORDER BY id DESC LIMIT ?")
    .all(status, limit) as QuarantineRow[];
}

export function quarantineGet(db: any, id: number): QuarantineRow | undefined {
  return db.prepare("SELECT * FROM feed_quarantine WHERE id = ?").get(id) as QuarantineRow | undefined;
}

export function quarantineSetStatus(db: any, id: number, status: "approved" | "rejected", reviewer?: string): boolean {
  const info = db
    .prepare("UPDATE feed_quarantine SET status = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ? AND status = 'pending'")
    .run(status, reviewer ?? null, id);
  return Number(info.changes ?? 0) > 0;
}
