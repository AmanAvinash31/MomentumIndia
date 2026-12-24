/**
 * Shared IST date helpers (v1.4.185 §2.6 / B2).
 *
 * One home for "today in India" and IST formatting, replacing the four
 * local copies that used to live in client/src/data/polls.ts
 * (`istToday`), client/src/components/fan-zone/fan-api.ts
 * (`todayIst`), server/registration-overrides.ts (`todayIst`) and
 * client/src/pages/agent.tsx (`istDateOf`). Those four are now thin
 * wrappers (or direct imports) over this module, so the site's clock
 * can never disagree with itself again.
 *
 * Pure: no imports, safe to use from client, server and shared code.
 * Asia/Kolkata has no daylight saving, so Intl formatting is stable.
 */

export const IST_TIME_ZONE = "Asia/Kolkata";

/** Today's date (YYYY-MM-DD) in Asia/Kolkata — the site's clock. */
export function todayIst(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/**
 * The YYYY-MM-DD date of an ISO timestamp in IST, or "" when the
 * input is missing or unparseable. Never throws.
 */
export function istDateOf(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "";
  return d.toLocaleDateString("en-CA", { timeZone: IST_TIME_ZONE });
}

/** "7 Dec 2026" style date in IST, or "" when unparseable. */
export function formatIstDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: IST_TIME_ZONE,
  });
}

/**
 * ISO 8601 timestamp with timezone (v1.4.189, dataset validation
 * #10). Stored timestamps in this tree are naive
 * "YYYY-MM-DD HH:MM:SS" strings written by SQLite datetime('now')
 * — UTC, with no timezone attached — or ISO strings with a Z /
 * offset already. This normalises both to a UTC ISO string
 * ("2026-10-30T19:48:59.000Z"); a date-only value is NOT a
 * timestamp (no time was ever recorded), so it returns null
 * instead of inventing midnight. Unparseable input returns null.
 * Never throws.
 */
export function toIso8601Utc(value: string | null | undefined): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  if (!s) return null;
  // Already ISO-8601 with an explicit timezone: normalise to UTC.
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    return Number.isNaN(+d) ? null : d.toISOString();
  }
  // Naive "YYYY-MM-DD HH:MM:SS" (SQLite datetime('now') = UTC).
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ ](\d{2}):(\d{2}):(\d{2})(\.\d+)?$/);
  if (m) {
    const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7] ?? ""}Z`);
    return Number.isNaN(+d) ? null : d.toISOString();
  }
  return null;
}

/** "7 Dec 2026, 4:44 pm" style date-time in IST, or "" when unparseable. */
export function formatIstDateTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: IST_TIME_ZONE,
  });
}

/**
 * A Date object shifted to "now in IST" (the wall-clock reading in
 * Kolkata, as a Date). Used where code compares calendar days, e.g.
 * the fan-zone daily XP award. Prefer todayIst() for new code.
 */
export function nowIst(d: Date = new Date()): Date {
  return new Date(d.toLocaleString("en-US", { timeZone: IST_TIME_ZONE }));
}

/** Weekday ("Sunday") of a YYYY-MM-DD calendar date, via IST. */
export function istWeekday(yyyyMmDd: string): string {
  const d = new Date(`${yyyyMmDd}T00:00:00+05:30`);
  if (Number.isNaN(+d)) return "";
  return d.toLocaleDateString("en-IN", {
    weekday: "long",
    timeZone: IST_TIME_ZONE,
  });
}
