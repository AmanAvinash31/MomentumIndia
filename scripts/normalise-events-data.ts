/**
 * One-off normalisation of the verified-events JSONs (v1.4.141, Phase 1).
 *
 * Applies the canonical vocabulary (shared/events-vocabulary.ts) to
 * server/data/verified-events-2026.json and verified-events-2027.json:
 *  - enum spelling normalisation (date_precision, date_status, para_sport,
 *    data_completeness, gender, event_status, event_type, sport_category,
 *    recurring_event),
 *  - the honest verification re-tag (CROSS-VERIFIED requires >= 2 sources
 *    AND an official URL; everything else becomes CONFIRMED),
 *  - coordinate enrichment from CITY_COORDS (city-level) for rows with
 *    no coordinates, with coordinate_source "venue" / "city" / null.
 *
 * Run once: `npx tsx scripts/normalise-events-data.ts`. It prints a
 * count report and rewrites both files in place, preserving the
 * 1-space-indent formatting (JSON.stringify(rows, null, 1) round-trips
 * both files byte-identically). It never changes last_verified_at or
 * last_updated_at. After running, re-verify with the suite
 * (tests/unit/v1-4-141.test.ts) and re-measure the counts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CITY_COORDS } from "../client/src/lib/india-map";
import {
  honestVerificationStatus,
  normaliseDataCompleteness,
  normaliseDatePrecision,
  normaliseDateStatus,
  normaliseEventStatus,
  normaliseEventType,
  normaliseGender,
  normaliseParaSport,
  normaliseRecurring,
  normaliseSportCategory,
} from "../shared/events-vocabulary";

type Row = Record<string, unknown>;

const FILES = ["verified-events-2026.json", "verified-events-2027.json"];
const DATA_DIR = join(process.cwd(), "server", "data");

interface Report {
  file: string;
  rows: number;
  changed: Record<string, number>;
  retag: { noOfficial: number; oneSource: number; both: number; total: number };
  coords: { venue: number; enriched: number; none: number };
}

function normaliseFile(file: string): Report {
  const path = join(DATA_DIR, file);
  const rows = JSON.parse(readFileSync(path, "utf8")) as Row[];
  const changed: Record<string, number> = {};
  const bump = (field: string) => {
    changed[field] = (changed[field] ?? 0) + 1;
  };
  const retag = { noOfficial: 0, oneSource: 0, both: 0, total: 0 };
  const coords = { venue: 0, enriched: 0, none: 0 };

  for (const row of rows) {
    const set = (field: string, value: unknown) => {
      if (row[field] !== value) {
        row[field] = value;
        bump(field);
      }
    };

    set("date_precision", normaliseDatePrecision(row.date_precision));
    set("date_status", normaliseDateStatus(row.date_status));
    set("event_status", normaliseEventStatus(row.event_status));
    set("para_sport", normaliseParaSport(row.para_sport));
    set("data_completeness", normaliseDataCompleteness(row.data_completeness));
    const gender = normaliseGender(row.gender_category);
    if (gender !== null) set("gender_category", gender);
    set("sport_category", normaliseSportCategory(row.sport_category));
    const et = normaliseEventType(row.event_type);
    if (et !== null) set("event_type", et);
    set("recurring_event", normaliseRecurring(row.recurring_event));

    // Verification re-tag (honest downgrade).
    if (row.verification_status === "CROSS-VERIFIED") {
      const honest = honestVerificationStatus({
        verification_status: row.verification_status as string,
        source_urls: row.source_urls,
        official_event_url: row.official_event_url as string | null,
      });
      if (honest !== "CROSS-VERIFIED") {
        const sources = Array.isArray(row.source_urls) ? row.source_urls.length : 0;
        const hasOfficial =
          typeof row.official_event_url === "string" && row.official_event_url.trim().length > 0;
        if (!hasOfficial && sources < 2) retag.both++;
        else if (!hasOfficial) retag.noOfficial++;
        else retag.oneSource++;
        retag.total++;
        row.verification_status = "CONFIRMED";
        bump("verification_status");
      }
    }

    // Coordinates: keep real venue coordinates; enrich from CITY_COORDS
    // where the city is known; otherwise leave null and flag the gap.
    const hasCoords =
      typeof row.latitude === "number" &&
      Number.isFinite(row.latitude) &&
      typeof row.longitude === "number" &&
      Number.isFinite(row.longitude);
    if (hasCoords) {
      row.coordinate_source = "venue";
      coords.venue++;
    } else {
      const city = typeof row.city === "string" ? row.city : null;
      const centre = city ? CITY_COORDS[city] : undefined;
      if (centre) {
        row.latitude = centre[0];
        row.longitude = centre[1];
        row.coordinate_source = "city";
        coords.enriched++;
        bump("latitude");
      } else {
        row.latitude = null;
        row.longitude = null;
        row.coordinate_source = null;
        coords.none++;
      }
    }
  }

  writeFileSync(path, JSON.stringify(rows, null, 1), "utf8");
  return { file, rows: rows.length, changed, retag, coords };
}

const reports = FILES.map(normaliseFile);
for (const r of reports) {
  console.log(`\n${r.file}: ${r.rows} rows`);
  console.log("  fields changed:", JSON.stringify(r.changed));
  console.log(
    `  re-tagged CROSS-VERIFIED -> CONFIRMED: ${r.retag.total} (no official URL: ${r.retag.noOfficial}, only 1 source: ${r.retag.oneSource}, both: ${r.retag.both})`,
  );
  console.log(
    `  coordinates: venue ${r.coords.venue}, enriched from city ${r.coords.enriched}, none ${r.coords.none}`,
  );
}
const totalRetag = reports.reduce((n, r) => n + r.retag.total, 0);
const totalEnriched = reports.reduce((n, r) => n + r.coords.enriched, 0);
console.log(`\nTOTAL re-tagged: ${totalRetag}; TOTAL enriched: ${totalEnriched}`);
