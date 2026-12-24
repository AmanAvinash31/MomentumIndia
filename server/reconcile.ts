/**
 * Medal reconciliation (v1.4.185 §5.3).
 *
 * Boot + nightly assertion against the pinned canonical totals:
 * Olympics 41 / Asian Games 864 / Commonwealth Games 602 = 1,507
 * (client/src/data/medals-canonical.ts — imported here, it has no
 * runtime imports of its own). The check sums the medal_editions
 * table by games_type and compares each family with its canonical
 * figure.
 *
 * KNOWN WRINKLE (open with Aman since v1.4.158, not resolved here):
 * the Asian edition rows sum to 863, one bronze short of the
 * all-time table's 864 — so the Asian family reports a mismatch.
 * That is the report doing its job, not a reason to fail the boot:
 * reconcile() NEVER throws and NEVER exits the process. It logs a
 * warning (structured, server/log.ts) and returns the report; the
 * nightly cron run logs the same report. Totals stay pinned at
 * 41 / 864 / 602 = 1,507 — no cascade is applied here.
 */
import { MEDAL_COUNTS, ALL_TIME_TOTAL_NUMBER } from "../client/src/data/medals-canonical";
import { logger } from "./log";

export interface ReconcileFamily {
  games: string;
  dbTotal: number;
  canonical: number;
  match: boolean;
  editions: number;
}

export interface ReconcileReport {
  checked_at: string;
  families: ReconcileFamily[];
  dbGrandTotal: number;
  canonicalTotal: number;
  arithmeticOk: boolean;
  /** True only when every family matches its canonical figure. */
  ok: boolean;
  notes: string[];
}

export const CANONICAL_BY_GAMES: Record<string, number> = {
  olympics: MEDAL_COUNTS.olympics.split.total,
  "asian-games": MEDAL_COUNTS.asianGames.split.total,
  commonwealth: MEDAL_COUNTS.commonwealthGames.split.total,
};

/**
 * Pure core: sums edition rows ({games_type, total}) per family
 * and compares with canonical. Games types outside the three
 * canonical families are reported in `notes`, never silently added.
 */
export function reconcileMedals(rows: { games_type: string; total: number }[]): ReconcileReport {
  const byGames = new Map<string, { total: number; editions: number }>();
  const unknown: string[] = [];
  for (const r of rows) {
    const key = String(r.games_type ?? "");
    if (!CANONICAL_BY_GAMES[key]) {
      if (!unknown.includes(key)) unknown.push(key);
      continue;
    }
    const cur = byGames.get(key) ?? { total: 0, editions: 0 };
    cur.total += Number(r.total) || 0;
    cur.editions += 1;
    byGames.set(key, cur);
  }
  const families: ReconcileFamily[] = Object.entries(CANONICAL_BY_GAMES).map(([games, canonical]) => {
    const db = byGames.get(games) ?? { total: 0, editions: 0 };
    return { games, dbTotal: db.total, canonical, match: db.total === canonical, editions: db.editions };
  });
  const dbGrandTotal = families.reduce((n, f) => n + f.dbTotal, 0);
  const notes: string[] = [];
  for (const f of families) {
    if (!f.match) {
      notes.push(
        `${f.games}: database sums to ${f.dbTotal} across ${f.editions} editions, canonical is ${f.canonical}.` +
          (f.games === "asian-games"
            ? " Known wrinkle: the Asian edition rows sum to 863, one bronze short of the all-time table's 864 — open with Aman since v1.4.158, not resolved here."
            : ""),
      );
    }
  }
  for (const u of unknown) notes.push(`Edition rows with unrecognised games_type "${u}" are excluded from the totals.`);
  return {
    checked_at: new Date().toISOString(),
    families,
    dbGrandTotal,
    canonicalTotal: ALL_TIME_TOTAL_NUMBER,
    arithmeticOk: MEDAL_COUNTS.olympics.split.total + MEDAL_COUNTS.asianGames.split.total + MEDAL_COUNTS.commonwealthGames.split.total === ALL_TIME_TOTAL_NUMBER,
    ok: families.every((f) => f.match),
    notes,
  };
}

/**
 * Runs the check against the live medal_editions table and logs
 * the outcome. Warn-only: a mismatch is reported, never fatal.
 */
export function runReconcile(db: any): ReconcileReport {
  let rows: { games_type: string; total: number }[] = [];
  try {
    rows = db.prepare("SELECT games_type, total FROM medal_editions").all() as { games_type: string; total: number }[];
  } catch (e: any) {
    logger.warn("Medal reconciliation could not read medal_editions", { error: String(e?.message ?? e) });
    return reconcileMedals([]);
  }
  const report = reconcileMedals(rows);
  if (report.ok) {
    logger.info("Medal reconciliation OK", { dbGrandTotal: report.dbGrandTotal, canonicalTotal: report.canonicalTotal });
  } else {
    logger.warn("Medal reconciliation mismatch", {
      families: report.families.map((f) => `${f.games}:${f.dbTotal}/${f.canonical}`).join(", "),
      notes: report.notes,
    });
  }
  return report;
}
