import { fileURLToPath as __fileURLToPath } from "node:url";
const __dirname = __fileURLToPath(new URL(".", import.meta.url));
/**
 * Startup check: the events table must match the verified JSONs
 * (v1.4.141, Phase 1).
 *
 * The shipped data.db used to hold only the 68 legacy seed rows while
 * the directory JSONs held 389 verified events — the gap was invisible
 * until the deploy-time import ran. Since v1.4.141 the shipped DB
 * carries the imported 389 (plus the 68 seed rows), so a production
 * boot must find them. v1.4.146 (federation fold) takes the directory
 * to 566 verified events (479 + 87), so the shipped DB carries 566
 * (plus the 68 seed rows). If it does not, the directory would silently
 * serve the wrong set.
 *
 * Behaviour:
 *  - production (NODE_ENV === "production"): a mismatch FAILS LOUDLY —
 *    a clear log line naming the gap, then process.exit(1) (refused
 *    start). Run the imports (scripts/import-verified-events-2026.ts
 *    then -2027.ts) and restart.
 *  - anything else (dev / test / Aman's Codespaces): a warning only, so
 *    a dev server booting before the imports have run is not blocked.
 *
 * The check compares the verified directory set — listVerified()
 * (v- ids, CROSS-VERIFIED/CONFIRMED) — against the JSON totals, and
 * also lists any JSON event_id missing from the table, so a count
 * match can never hide a wrong set. It never writes anything.
 */
import fs from "node:fs";
import path from "node:path";
import { eventsStorage } from "./events-storage";

const EXPECTED_FILES = [
  { file: "verified-events-2026.json", expected: 479 },
  { file: "verified-events-2027.json", expected: 91 },
];

function eventsJsonPath(file: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), "server", "data", file),
    path.resolve(__dirname, "data", file),
    path.resolve(__dirname, "..", "server", "data", file),
    path.resolve(__dirname, "..", "client", "..", "server", "data", file),
  ];
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

export interface EventsSyncCheckResult {
  ok: boolean;
  jsonTotal: number;
  dbVerified: number;
  missingIds: string[];
  detail: string;
}

export function checkEventsSync(): EventsSyncCheckResult {
  const jsonIds: string[] = [];
  let jsonTotal = 0;
  const missingFiles: string[] = [];
  for (const { file, expected } of EXPECTED_FILES) {
    const p = eventsJsonPath(file);
    if (!p) {
      missingFiles.push(file);
      continue;
    }
    const rows = JSON.parse(fs.readFileSync(p, "utf8")) as { event_id?: string }[];
    if (!Array.isArray(rows) || rows.length !== expected) {
      return {
        ok: false,
        jsonTotal,
        dbVerified: -1,
        missingIds: [],
        detail: `${file}: expected ${expected} rows, found ${Array.isArray(rows) ? rows.length : "not an array"}`,
      };
    }
    jsonTotal += rows.length;
    for (const r of rows) if (r.event_id) jsonIds.push(r.event_id);
  }
  if (missingFiles.length) {
    return {
      ok: false,
      jsonTotal,
      dbVerified: -1,
      missingIds: [],
      detail: `events JSON not found: ${missingFiles.join(", ")} (looked in server/data under the working directory and the server build)`,
    };
  }

  const dbRows = eventsStorage.listVerified();
  const dbIds = new Set(dbRows.map((r) => r.event_id));
  const missingIds = jsonIds.filter((id) => !dbIds.has(id));
  const ok = dbRows.length === jsonTotal && missingIds.length === 0;
  const detail = ok
    ? `events sync OK: ${dbRows.length} verified rows match the JSONs (${jsonTotal})`
    : `events sync MISMATCH: JSONs hold ${jsonTotal} verified events, the database holds ${dbRows.length} verified rows` +
      (missingIds.length ? `; ${missingIds.length} JSON event(s) missing from the database (e.g. ${missingIds.slice(0, 10).join(", ")})` : "");
  return { ok, jsonTotal, dbVerified: dbRows.length, missingIds, detail };
}

/**
 * Run the check at boot. Returns true when the data is in sync.
 * In production a mismatch exits the process (non-zero) so the
 * server never serves a half-synced directory; elsewhere it only
 * warns. Call after registerRoutes (the seed sync) and before listen.
 */
export function runEventsSyncCheck(): boolean {
  const result = checkEventsSync();
  if (result.ok) {
    console.log(`[events-sync] ${result.detail}`);
    return true;
  }
  const message =
    `[events-sync] ${result.detail}. ` +
    `The directory would serve the wrong events. Run the imports ` +
    `(npx tsx scripts/import-verified-events-2026.ts, then ` +
    `npx tsx scripts/import-verified-events-2027.ts) and restart.`;
  if (process.env.NODE_ENV === "production") {
    console.error(message);
    process.exit(1);
  }
  console.warn(`${message} (dev mode: continuing with a warning only)`);
  return false;
}
