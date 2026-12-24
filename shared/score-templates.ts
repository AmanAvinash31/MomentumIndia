/**
 * Sport-specific score templates (v1.4.188 §189.7).
 *
 * A fixture's generic home_score / away_score ("2–1") is not enough
 * for every sport. `score_json` carries the sport-specific detail as
 * a JSON object with an explicit `format` field; this module is the
 * one place that parses, validates and renders it. Pure: no imports,
 * safe to use from client, server and shared code.
 *
 * Shapes (all fields are required unless marked optional):
 * - sets:         { "format": "sets", "sets": [[21, 15], [21, 12]] }
 *                 Badminton / tennis / table tennis. 1–7 sets, each
 *                 [home, away] as whole numbers 0–99.
 * - cricket:      { "format": "cricket",
 *                   "home": { "runs": 186, "wickets": 4, "overs": "20" },
 *                   "away": { "runs": 182, "wickets": 7, "overs": "20" } }
 *                 wickets and overs optional; runs required, 0–999.
 * - athletics:    { "format": "athletics", "result": "10.23s", "rank": 1 }
 *                 result is the mark as printed (time, distance);
 *                 rank optional, 1–999.
 * - shooting:     { "format": "shooting", "score": 579, "rank": 10 }
 *                 score required, 0–9999; rank optional, 1–999.
 * - combat:       { "format": "combat", "method": "Unanimous decision" }
 *                 Wrestling / boxing bout result; "round" optional,
 *                 1–15 (e.g. "KO · R2").
 * - weightlifting:{ "format": "weightlifting", "total_kg": 202 }
 *                 total_kg required, 0–9999.
 * - archery:      { "format": "archery", "home_points": 6, "away_points": 2 }
 *                 Set points; or { "format": "archery", "aggregate": "58" }
 *                 for an aggregate score.
 * - generic:      { "format": "generic" } — explicit generic score.
 *
 * Rules (spec 189 item 7):
 * 1. score_json present and valid -> the sport template renders.
 * 2. score_json missing -> generic home_score–away_score fallback.
 * 3. Final result with no score at all -> "Result reported".
 * 4. Invalid score_json -> generic fallback at read time (never
 *    crashes); at ingest it is quarantined (see server/quarantine.ts
 *    rule 6) so bad JSON never reaches a public table.
 *
 * No backfill: existing fixtures carry score_json NULL and render
 * through the generic fallback, exactly as before.
 */

export type ScoreFormat =
  | "generic"
  | "sets"
  | "cricket"
  | "athletics"
  | "shooting"
  | "combat"
  | "weightlifting"
  | "archery";

export const SCORE_FORMATS: ScoreFormat[] = [
  "generic",
  "sets",
  "cricket",
  "athletics",
  "shooting",
  "combat",
  "weightlifting",
  "archery",
];

export interface ScoreJson {
  format: ScoreFormat;
  sets?: [number, number][];
  home?: { runs: number; wickets?: number; overs?: string };
  away?: { runs: number; wickets?: number; overs?: string };
  result?: string;
  rank?: number;
  score?: number;
  method?: string;
  round?: number;
  total_kg?: number;
  home_points?: number;
  away_points?: number;
  aggregate?: string;
}

export type ScoreParseResult =
  | { ok: true; value: ScoreJson }
  | { ok: false; error: string };

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Parse + validate a score_json string. Never throws. */
export function parseScoreJson(raw: string | null | undefined): ScoreParseResult {
  if (raw == null || String(raw).trim() === "") {
    return { ok: false, error: "No score_json." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "score_json is not valid JSON." };
  }
  if (!isObj(parsed)) return { ok: false, error: "score_json must be a JSON object." };
  const format = parsed.format;
  if (typeof format !== "string" || !(SCORE_FORMATS as string[]).includes(format)) {
    return { ok: false, error: "score_json format must be one of: " + SCORE_FORMATS.join(", ") + "." };
  }
  switch (format) {
    case "generic":
      return { ok: true, value: { format: "generic" } };
    case "sets": {
      const sets = parsed.sets;
      if (!Array.isArray(sets) || sets.length < 1 || sets.length > 7) {
        return { ok: false, error: "sets score needs 1–7 [home, away] pairs." };
      }
      for (const s of sets) {
        if (!Array.isArray(s) || s.length !== 2 || !isInt(s[0], 0, 99) || !isInt(s[1], 0, 99)) {
          return { ok: false, error: "Each set must be [home, away] whole numbers 0–99." };
        }
      }
      return { ok: true, value: { format: "sets", sets: sets as [number, number][] } };
    }
    case "cricket": {
      const side = (v: unknown, name: string): { runs: number; wickets?: number; overs?: string } | string => {
        if (!isObj(v)) return `${name} must be an object with runs.`;
        if (!isInt(v.runs, 0, 999)) return `${name}.runs must be a whole number 0–999.`;
        if (v.wickets !== undefined && !isInt(v.wickets, 0, 10)) return `${name}.wickets must be a whole number 0–10.`;
        if (v.overs !== undefined && (typeof v.overs !== "string" || !/^\d{1,2}(\.\d)?$/.test(v.overs))) {
          return `${name}.overs must look like "20" or "19.2".`;
        }
        return { runs: v.runs, ...(v.wickets !== undefined ? { wickets: v.wickets } : {}), ...(v.overs !== undefined ? { overs: v.overs } : {}) };
      };
      const home = side(parsed.home, "home");
      if (typeof home === "string") return { ok: false, error: home };
      const away = side(parsed.away, "away");
      if (typeof away === "string") return { ok: false, error: away };
      return { ok: true, value: { format: "cricket", home, away } };
    }
    case "athletics": {
      if (typeof parsed.result !== "string" || !parsed.result.trim() || parsed.result.length > 40) {
        return { ok: false, error: "athletics score needs a result string (the mark as printed)." };
      }
      if (parsed.rank !== undefined && !isInt(parsed.rank, 1, 999)) {
        return { ok: false, error: "athletics rank must be a whole number 1–999." };
      }
      return { ok: true, value: { format: "athletics", result: parsed.result.trim(), ...(parsed.rank !== undefined ? { rank: parsed.rank } : {}) } };
    }
    case "shooting": {
      if (!isInt(parsed.score, 0, 9999)) return { ok: false, error: "shooting score must be a whole number 0–9999." };
      if (parsed.rank !== undefined && !isInt(parsed.rank, 1, 999)) {
        return { ok: false, error: "shooting rank must be a whole number 1–999." };
      }
      return { ok: true, value: { format: "shooting", score: parsed.score, ...(parsed.rank !== undefined ? { rank: parsed.rank } : {}) } };
    }
    case "combat": {
      if (typeof parsed.method !== "string" || !parsed.method.trim() || parsed.method.length > 80) {
        return { ok: false, error: "combat score needs a method string (e.g. \"KO\", \"Unanimous decision\")." };
      }
      if (parsed.round !== undefined && !isInt(parsed.round, 1, 15)) {
        return { ok: false, error: "combat round must be a whole number 1–15." };
      }
      return { ok: true, value: { format: "combat", method: parsed.method.trim(), ...(parsed.round !== undefined ? { round: parsed.round } : {}) } };
    }
    case "weightlifting": {
      if (!isInt(parsed.total_kg, 0, 9999)) return { ok: false, error: "weightlifting total_kg must be a whole number 0–9999." };
      return { ok: true, value: { format: "weightlifting", total_kg: parsed.total_kg } };
    }
    case "archery": {
      if (parsed.aggregate !== undefined) {
        if (typeof parsed.aggregate !== "string" || !parsed.aggregate.trim() || parsed.aggregate.length > 40) {
          return { ok: false, error: "archery aggregate must be a short string." };
        }
        return { ok: true, value: { format: "archery", aggregate: parsed.aggregate.trim() } };
      }
      if (!isInt(parsed.home_points, 0, 99) || !isInt(parsed.away_points, 0, 99)) {
        return { ok: false, error: "archery set-points score needs home_points and away_points, 0–99." };
      }
      return { ok: true, value: { format: "archery", home_points: parsed.home_points, away_points: parsed.away_points } };
    }
    default:
      return { ok: false, error: "Unknown score format." };
  }
}

/** True when score_json is present and parses to a valid template. */
export function isValidScoreJson(raw: string | null | undefined): boolean {
  return parseScoreJson(raw).ok;
}

const ordinal = (n: number): string => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const genericDisplay = (home: number | null | undefined, away: number | null | undefined): string | null =>
  home != null && away != null ? `${home}–${away}` : null;

/** Render one fixture's score. Never throws, never crashes on bad JSON. */
export function renderFixtureScore(input: {
  status: string;
  home_score?: number | null;
  away_score?: number | null;
  score_json?: string | null;
}): { display: string | null; format: ScoreFormat | "none" } {
  const parsed = parseScoreJson(input.score_json);
  if (parsed.ok) {
    const v = parsed.value;
    switch (v.format) {
      case "generic":
        return { display: genericDisplay(input.home_score, input.away_score), format: "generic" };
      case "sets":
        return { display: (v.sets ?? []).map(([h, a]) => `${h}–${a}`).join(", "), format: "sets" };
      case "cricket": {
        const side = (s: { runs: number; wickets?: number; overs?: string }): string => {
          const wk = s.wickets !== undefined ? `/${s.wickets}` : "";
          const ov = s.overs !== undefined ? ` (${s.overs} ov)` : "";
          return `${s.runs}${wk}${ov}`;
        };
        return { display: `${side(v.home!)} – ${side(v.away!)}`, format: "cricket" };
      }
      case "athletics":
        return { display: v.result + (v.rank !== undefined ? ` · ${ordinal(v.rank)}` : ""), format: "athletics" };
      case "shooting":
        return { display: `${v.score}` + (v.rank !== undefined ? ` · ${ordinal(v.rank)}` : ""), format: "shooting" };
      case "combat":
        return { display: v.method + (v.round !== undefined ? ` · R${v.round}` : ""), format: "combat" };
      case "weightlifting":
        return { display: `${v.total_kg} kg`, format: "weightlifting" };
      case "archery":
        return { display: v.aggregate ?? `${v.home_points}–${v.away_points}`, format: "archery" };
    }
  }
  // No (or invalid) score_json: generic fallback, then the spec's
  // rule 3 — a final result with no score at all reads "Result
  // reported" rather than a made-up scoreline.
  const generic = genericDisplay(input.home_score, input.away_score);
  if (generic !== null) return { display: generic, format: "generic" };
  if (input.status === "final") return { display: "Result reported", format: "none" };
  return { display: null, format: "none" };
}
