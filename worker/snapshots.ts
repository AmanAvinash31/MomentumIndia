import type { D1Database } from "./types";

type Dataset = "events" | "results" | "result_dates" | "stories";
type Part = { revision: number; payload: string | null };

// A single SQL statement publishes every part atomically. The revision check
// rejects a snapshot if a source write committed while the loader was running.
export async function publish(db: D1Database, dataset: Dataset, revision: number, data: string) {
  const parts: string[] = [];
  // At most 3 UTF-8 bytes per UTF-16 code unit. Stay under D1's 2 MB row limit.
  for (let i = 0; i < data.length;) {
    let end = i + 600_000;
    if (/[\uD800-\uDBFF]/.test(data.charAt(end - 1))) end--;
    parts.push(data.slice(i, end));
    i = end;
  }
  if (parts.length > 98) return;
  const values = parts.map((_, i) => `(${i}, ?)`).join(",");
  await db.prepare(`
    WITH chunks(part, payload) AS (VALUES ${values})
    INSERT OR REPLACE INTO worker_snapshots(dataset, part, revision, payload)
    SELECT dataset, part, revision, payload FROM worker_revisions CROSS JOIN chunks
    WHERE dataset = ? AND revision = ?
  `).bind(...parts, dataset, revision).run();
}

export async function sharedRows<T>(
  db: D1Database, dataset: Dataset, load: () => Promise<T[]>,
): Promise<{ rows: T[]; revision?: number }> {
  let revision: number | undefined;
  try {
    const { results } = await db.prepare(`
      SELECT r.revision, s.payload FROM worker_revisions r
      LEFT JOIN worker_snapshots s ON s.dataset = r.dataset AND s.revision = r.revision
      WHERE r.dataset = ? ORDER BY s.part
    `).bind(dataset).all<Part>();
    revision = results?.[0]?.revision;
    if (results?.[0]?.payload != null) {
      const rows = JSON.parse(results.map(part => part.payload).join(""));
      if (Array.isArray(rows)) return { rows, revision };
    }
  } catch (error) {
    // Rollouts with the old schema and transient cache errors can read the source.
    console.warn("Shared snapshot unavailable", dataset, String(error));
  }
  const rows = await load();
  if (revision !== undefined) {
    await publish(db, dataset, revision, JSON.stringify(rows))
      .catch(error => console.warn("Snapshot write failed", dataset, String(error)));
  }
  return { rows, revision };
}
