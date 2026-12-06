/**
 * Schema validator for the India Sports Events directory (v1.4.141).
 *
 * Pure module: it takes parsed event rows and returns a list of
 * violations. Anything outside the canonical vocabulary
 * (shared/events-vocabulary.ts) is a violation, as are missing required
 * fields, duplicate IDs, name+date duplicates, a CROSS-VERIFIED label
 * on a row that fails the verification rubric, and a coordinate_source
 * that does not match the row's coordinates.
 *
 * The data-quality test (tests/unit/v1-4-141.test.ts) runs this over
 * both JSONs in the suite, so bad data cannot ship.
 */

import {
  COMPETITION_LEVEL_VALUES,
  DATE_PRECISION_VALUES,
  DATE_STATUS_VALUES,
  EVENT_STATUS_VALUES,
  FOLLOW_OR_PARTICIPATE_VALUES,
  GENDER_VALUES,
  INTERNATIONAL_VALUES,
  SPORT_CATEGORY_VALUES,
  SPORT_VALUES,
  VERIFICATION_STATUS_VALUES,
  honestVerificationStatus,
} from "./events-vocabulary";

export interface ValidationViolation {
  eventId: string;
  field: string;
  message: string;
}

const REQUIRED_FIELDS = [
  "event_id",
  "event_name",
  "sport",
  "sport_category",
  "event_type",
  "competition_level",
  "gender_category",
  "para_sport",
  "data_completeness",
  "international_or_domestic",
  "date_precision",
  "date_status",
  "event_status",
  "verification_status",
  "follow_or_participate",
] as const;

function isIn<T extends readonly string[]>(v: unknown, list: T): boolean {
  return typeof v === "string" && (list as readonly string[]).includes(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/**
 * Validate one file's rows. `label` names the file in the messages
 * (e.g. "verified-events-2026.json").
 */
export function validateEventRows(rows: unknown[], label: string): ValidationViolation[] {
  const violations: ValidationViolation[] = [];
  if (!Array.isArray(rows)) {
    return [{ eventId: "—", field: "file", message: `${label}: expected a JSON array of events` }];
  }
  const seenIds = new Set<string>();
  const seenNameDate = new Map<string, string>();
  for (const raw of rows) {
    const row = raw as Record<string, unknown>;
    const id = typeof row?.event_id === "string" ? row.event_id : "—";
    const push = (field: string, message: string) => violations.push({ eventId: id, field, message });

    if (!row || typeof row !== "object") {
      push("row", "row is not an object");
      continue;
    }

    for (const field of REQUIRED_FIELDS) {
      if (row[field] === undefined || row[field] === null) {
        push(field, `missing required field "${field}"`);
      }
    }

    if (typeof row.event_id === "string") {
      if (seenIds.has(row.event_id)) push("event_id", `duplicate event_id "${row.event_id}"`);
      seenIds.add(row.event_id);
    }

    if (typeof row.event_name === "string" && typeof row.start_date === "string") {
      const key = `${row.event_name.toLowerCase().trim()}|${row.start_date}`;
      const first = seenNameDate.get(key);
      if (first) push("event_name", `name+start_date duplicate of ${first}`);
      else seenNameDate.set(key, id);
    }

    if (!isIn(row.sport, SPORT_VALUES)) push("sport", `sport "${row.sport}" is not in the canonical 86-sport list`);
    if (!isIn(row.sport_category, SPORT_CATEGORY_VALUES)) {
      push("sport_category", `sport_category "${row.sport_category}" is not in the canonical category list`);
    }
    if (row.event_type != null && typeof row.event_type !== "string") {
      push("event_type", `event_type must be a string, got ${typeof row.event_type}`);
    }
    if (!isIn(row.competition_level, COMPETITION_LEVEL_VALUES)) {
      push("competition_level", `competition_level "${row.competition_level}" is not canonical`);
    }
    if (!isIn(row.gender_category, GENDER_VALUES)) {
      push("gender_category", `gender_category "${row.gender_category}" is not canonical`);
    }
    if (typeof row.para_sport !== "boolean") {
      push("para_sport", `para_sport must be a boolean, got ${typeof row.para_sport} (${JSON.stringify(row.para_sport)})`);
    }
    if (!isFiniteNumber(row.data_completeness) || (row.data_completeness as number) < 0 || (row.data_completeness as number) > 1) {
      push("data_completeness", `data_completeness must be a number in [0,1], got ${JSON.stringify(row.data_completeness)}`);
    }
    if (!isIn(row.international_or_domestic, INTERNATIONAL_VALUES)) {
      push("international_or_domestic", `international_or_domestic "${row.international_or_domestic}" is not canonical`);
    }
    if (!isIn(row.date_precision, DATE_PRECISION_VALUES)) {
      push("date_precision", `date_precision "${row.date_precision}" is not canonical`);
    }
    if (!isIn(row.date_status, DATE_STATUS_VALUES)) {
      push("date_status", `date_status "${row.date_status}" is not canonical`);
    }
    if (!isIn(row.event_status, EVENT_STATUS_VALUES)) {
      push("event_status", `event_status "${row.event_status}" is not canonical`);
    }
    if (!isIn(row.verification_status, VERIFICATION_STATUS_VALUES)) {
      push("verification_status", `verification_status "${row.verification_status}" is not canonical`);
    }
    if (!isIn(row.follow_or_participate, FOLLOW_OR_PARTICIPATE_VALUES)) {
      push("follow_or_participate", `follow_or_participate "${row.follow_or_participate}" is not canonical`);
    }
    if (row.recurring_event !== undefined && typeof row.recurring_event !== "boolean") {
      push("recurring_event", `recurring_event must be a boolean, got ${typeof row.recurring_event}`);
    }

    // Verification rubric: a CROSS-VERIFIED label must meet the rubric.
    if (row.verification_status === "CROSS-VERIFIED") {
      const honest = honestVerificationStatus({
        verification_status: row.verification_status as string,
        source_urls: row.source_urls,
        official_event_url: row.official_event_url as string | null,
      });
      if (honest !== "CROSS-VERIFIED") {
        const sources = Array.isArray(row.source_urls) ? row.source_urls.length : 0;
        const hasOfficial = typeof row.official_event_url === "string" && row.official_event_url.trim().length > 0;
        push(
          "verification_status",
          `labelled CROSS-VERIFIED but fails the rubric (${sources} source URL(s), official URL ${hasOfficial ? "present" : "missing"}) — must be CONFIRMED`,
        );
      }
    }

    // Coordinate source must match the coordinates actually present.
    const hasCoords = isFiniteNumber(row.latitude) && isFiniteNumber(row.longitude);
    const src = row.coordinate_source;
    if (src === "venue" || src === "city") {
      if (!hasCoords) push("coordinate_source", `coordinate_source is "${src}" but latitude/longitude are missing`);
    } else if (src === null || src === undefined) {
      if (hasCoords) push("coordinate_source", "has coordinates but coordinate_source is null — set \"venue\" or \"city\"");
    } else {
      push("coordinate_source", `coordinate_source "${src}" is not "venue", "city" or null`);
    }
    if (hasCoords && (row.latitude === 0 || row.longitude === 0)) {
      push("latitude", "coordinates must never be 0,0 — use null when there is no location");
    }
  }
  return violations;
}

/** Validate both files; returns every violation across both. */
export function validateEventFiles(
  files: { label: string; rows: unknown[] }[],
): ValidationViolation[] {
  const all: ValidationViolation[] = [];
  for (const f of files) all.push(...validateEventRows(f.rows, f.label));
  return all;
}
