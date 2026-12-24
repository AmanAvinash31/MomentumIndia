/**
 * Data-quality completeness report (v1.4.185 §5.2 / B7).
 *
 * Athlete completeness already existed (the roster's verified /
 * needs-check split in client/src/data/athletes-all-core.ts). This
 * module adds the three missing sections — events, medals,
 * broadcast — as pure functions over row arrays, plus a public
 * summary shape for /about/sources (§5.2b). The HTTP route
 * (GET /api/data-quality, routes-misc.ts) supplies the rows from
 * the live tables; nothing here touches the database, so the report
 * is unit-tested without data.db.
 *
 * "Complete" means the fields a visitor needs are present and
 * well-formed — it is a coverage measure, not a verification
 * verdict. Verification status is reported separately and never
 * inferred from coverage.
 */

export interface FieldCoverage {
  field: string;
  present: number;
  total: number;
  pct: number;
}

export interface QualitySection {
  total: number;
  /** Share of rows with every required field present (0–1). */
  completePct: number;
  fields: FieldCoverage[];
  /** Human notes, e.g. totals that do not reconcile. */
  notes: string[];
}

function coverage(rows: Record<string, unknown>[], fields: string[]): FieldCoverage[] {
  return fields.map((field) => {
    const present = rows.filter((r) => {
      const v = r[field];
      return v !== null && v !== undefined && v !== "";
    }).length;
    return { field, present, total: rows.length, pct: rows.length ? present / rows.length : 1 };
  });
}

function completePct(rows: Record<string, unknown>[], required: string[]): number {
  if (!rows.length) return 1;
  const complete = rows.filter((r) => required.every((f) => {
    const v = r[f];
    return v !== null && v !== undefined && v !== "";
  })).length;
  return complete / rows.length;
}

/**
 * Events: the verified directory rows. Required: name, sport,
 * dates, place. Optional-but-tracked: venue, organiser, official
 * URL, registration URL.
 */
export function eventQuality(rows: Record<string, unknown>[]): QualitySection {
  const required = ["event_name", "sport", "start_date", "end_date", "city", "state_or_union_territory"];
  const fields = coverage(rows, [...required, "venue", "organizer", "official_event_url", "registration_url"]);
  const notes: string[] = [];
  const dateless = rows.filter((r) => !r.start_date || !r.end_date).length;
  if (dateless) notes.push(`${dateless} event(s) have no published dates (TBA).`);
  return { total: rows.length, completePct: completePct(rows, required), fields, notes };
}

/**
 * Medals: the medal_editions rows. A row is consistent when
 * gold + silver + bronze equals its total.
 */
export function medalQuality(rows: Record<string, unknown>[]): QualitySection {
  const required = ["games_type", "year", "gold", "silver", "bronze", "total"];
  const fields = coverage(rows, required);
  const notes: string[] = [];
  const inconsistent = rows.filter((r) => {
    const g = Number(r.gold), s = Number(r.silver), b = Number(r.bronze), t = Number(r.total);
    return [g, s, b, t].some((n) => !Number.isFinite(n)) || g + s + b !== t;
  }).length;
  if (inconsistent) notes.push(`${inconsistent} edition row(s) do not sum gold + silver + bronze to their total.`);
  const byGames = new Map<string, number>();
  for (const r of rows) {
    const k = String(r.games_type ?? "?");
    byGames.set(k, (byGames.get(k) ?? 0) + Number(r.total ?? 0));
  }
  for (const [games, total] of [...byGames.entries()].sort()) {
    notes.push(`${games}: ${total} medals across ${rows.filter((r) => String(r.games_type) === games).length} editions.`);
  }
  return { total: rows.length, completePct: completePct(rows, required), fields, notes };
}

/** Broadcast: the broadcast_schedule rows. */
export function broadcastQuality(rows: Record<string, unknown>[]): QualitySection {
  const required = ["event_title", "sport", "channel", "stream_app", "start_time_ist", "source"];
  const fields = coverage(rows, [...required, "stream_url", "end_time_ist"]);
  const notes: string[] = [];
  const noStream = rows.filter((r) => !r.stream_url).length;
  if (noStream) notes.push(`${noStream} broadcast row(s) have no stream URL.`);
  return { total: rows.length, completePct: completePct(rows, required), fields, notes };
}

/**
 * Athletes: the roster rows. A row counts as complete when it has a
 * name, a sport and at least one Games; verified medal counts are
 * reported separately (a row with 0/0/0 and no medals_source is
 * unverified, not wrong — see athletes-all-core.ts).
 */
export function athleteQuality(rows: Record<string, unknown>[]): QualitySection {
  const required = ["name", "sport"];
  const fields = coverage(rows, [...required, "games", "medals_source"]);
  const notes: string[] = [];
  const verified = rows.filter((r) => typeof r.medals_source === "string" && (r.medals_source as string).trim() !== "").length;
  notes.push(`${verified} of ${rows.length} rows carry a verified medal count (non-empty medals_source).`);
  return { total: rows.length, completePct: completePct(rows, required), fields, notes };
}

export interface QualitySummary {
  generated_at: string;
  events: QualitySection;
  medals: QualitySection;
  broadcast: QualitySection;
  athletes: QualitySection;
}

/** Assembles the four sections into the public summary shape. */
export function summariseQuality(input: {
  events: Record<string, unknown>[];
  medals: Record<string, unknown>[];
  broadcast: Record<string, unknown>[];
  athletes: Record<string, unknown>[];
}): QualitySummary {
  return {
    generated_at: new Date().toISOString(),
    events: eventQuality(input.events),
    medals: medalQuality(input.medals),
    broadcast: broadcastQuality(input.broadcast),
    athletes: athleteQuality(input.athletes),
  };
}
