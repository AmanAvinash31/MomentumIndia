/**
 * CSV helpers (v1.4.185 §1.8 / B3).
 *
 * Moved verbatim out of server/routes.ts so the events CSV export
 * (server/routes-events.ts) can use the same guard without a circular
 * import: routes.ts imports routes-events, so routes-events cannot
 * import from routes.ts. routes.ts re-exports these two names, so
 * existing import sites (including tests/integration/routes.test.ts)
 * keep working unchanged.
 */

/**
 * Prefix string cells that start with = + - @ \t \r with ' to stop formula injection.
 * Applied strictly to string cells, never to numeric columns.
 */
export function sanitizeCsvCell(v: unknown): string {
  if (v === null || v === undefined) return '""';
  if (typeof v === "number") return String(v);
  let str = String(v);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export const csv = (rows: (unknown)[][]) => rows.map(r => r.map(sanitizeCsvCell).join(",")).join("\n");
