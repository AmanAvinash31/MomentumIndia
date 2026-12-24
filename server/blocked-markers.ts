/**
 * Blocked-publication markers (v1.4.189, dataset validation #7).
 *
 * Strings that must never reach publishable content: drafting
 * leftovers, internal notes and placeholder text. The gate lives
 * in two places, both fed by this one list:
 * - ingest: server/quarantine.ts rule 7 ("blocked-marker") holds
 *   any feed row carrying a marker in an identifying text field;
 * - suite: tests/unit/v1-4-189-dataset.test.ts scans the shipped
 *   articles table and the feed tables for the same markers.
 *
 * Scoping, deliberately narrow so the gate never false-fails on
 * honest content:
 * - "TBD" is scanned only in identifying fields (names, events,
 *   leagues, teams). A venue or notes field saying "Venue TBD"
 *   is a legitimate published state in this tree (v-322 stores
 *   venue TBD; the events directory records participation TBD
 *   in notes), so those fields are NOT gated here.
 * - "demo votes" is gated only where a demo flag is false: demo
 *   event polls carry demo votes openly labelled as demo
 *   (client/src/pages/polls.tsx); a real poll must never carry
 *   them. The feed-row check has no demo flag, so the literal
 *   string in a feed row is blocked outright.
 * Matching is case-insensitive; TBD / TODO / placeholder match
 * as whole words so "Placeholder" in prose is caught but a
 * substring like "todolist" is not.
 */

export const BLOCKED_MARKERS: readonly string[] = [
  "TBD",
  "TODO",
  "re-check before publishing",
  "internal only",
  "needs source",
  "placeholder",
  "lorem ipsum",
  "sample data",
  "demo votes",
];

/** Fields of a feed row the marker gate scans (never venue). */
export const BLOCKED_MARKER_FIELDS = [
  "athlete",
  "sport",
  "event",
  "games",
  "league",
  "home",
  "away",
] as const;

const WORD_MARKERS = new Set(["tbd", "todo", "placeholder"]);

function markerPattern(marker: string): RegExp {
  const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (WORD_MARKERS.has(marker.toLowerCase())) {
    return new RegExp(`\\b${escaped}\\b`, "i");
  }
  return new RegExp(escaped, "i");
}

const MARKER_PATTERNS: { marker: string; pattern: RegExp }[] = BLOCKED_MARKERS.map((marker) => ({
  marker,
  pattern: markerPattern(marker),
}));

/** The first blocked marker found in `text`, or null. */
export function findBlockedMarker(text: string | null | undefined): string | null {
  if (!text) return null;
  for (const { marker, pattern } of MARKER_PATTERNS) {
    if (pattern.test(text)) return marker;
  }
  return null;
}

/**
 * Scan a record's gated fields for blocked markers. Returns the
 * field + marker of the first hit, or null. Fields outside
 * BLOCKED_MARKER_FIELDS (notably `venue` and `notes`, where TBD
 * is an honest published state) are never scanned.
 */
export function scanBlockedMarkers(record: Record<string, unknown>): { field: string; marker: string } | null {
  for (const field of BLOCKED_MARKER_FIELDS) {
    const value = record[field];
    if (typeof value !== "string") continue;
    const marker = findBlockedMarker(value);
    if (marker) return { field, marker };
  }
  return null;
}
