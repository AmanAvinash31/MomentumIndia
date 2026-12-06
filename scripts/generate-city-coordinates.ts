/**
 * Dev-time generator for shared/city-coordinates.ts.
 *
 * Geocodes every distinct (city, state) pair in the verified 2026 dataset
 * via Nominatim (the same geocoder server/events-sync.ts already uses) and
 * writes a static city -> coordinates table. The table is shipped in the
 * patch; the site never calls Nominatim at runtime.
 *
 * Usage: npx tsx scripts/generate-city-coordinates.ts
 * Policy: 1 request per 1.1s, with the site's User-Agent. Takes ~2.5 min
 * for the 132 pairs. Re-run after the dataset changes; the output file
 * carries the generation date and source.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const DATASET = resolve(import.meta.dirname, "../server/data/verified-events-2026.json");
const OUT = resolve(import.meta.dirname, "../shared/city-coordinates.ts");
const USER_AGENT = "MomentumIndia/1.3.46 (contact: themomentumindia.com)";

type RawEvent = { city: string | null; state_or_union_territory: string | null };

async function geocode(city: string, state: string): Promise<{ lat: number; lng: number } | null> {
  const q = encodeURIComponent(`${city}, ${state}, India`);
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${q}`;
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${city}, ${state}`);
  const rows = (await res.json()) as { lat: string; lon: string; display_name?: string }[];
  if (!rows.length) return null;
  return { lat: Number(rows[0].lat), lng: Number(rows[0].lon) };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const events = JSON.parse(readFileSync(DATASET, "utf8")) as RawEvent[];
  const pairs = new Map<string, { city: string; state: string }>();
  for (const e of events) {
    if (!e.city || e.city === "Multiple" || e.city === "TBC") continue;
    const state = e.state_or_union_territory ?? "India";
    pairs.set(`${e.city}||${state}`, { city: e.city, state });
  }
  console.log(`Geocoding ${pairs.size} (city, state) pairs…`);
  const entries: [string, { lat: number; lng: number }][] = [];
  const failed: string[] = [];
  let i = 0;
  for (const [key, { city, state }] of pairs) {
    i++;
    try {
      const hit = await geocode(city, state);
      if (hit) entries.push([key, hit]);
      else failed.push(key);
    } catch (err) {
      failed.push(`${key} (${(err as Error).message})`);
    }
    if (i % 20 === 0) console.log(`  ${i}/${pairs.size}…`);
    if (i < pairs.size) await sleep(1100);
  }
  const generated = new Date().toISOString().slice(0, 10);
  const header = `/**
 * City -> coordinates for the India Sports Events 2026 directory map.
 *
 * GENERATED — do not hand-edit. Regenerate with:
 *   npx tsx scripts/generate-city-coordinates.ts
 * Source: Nominatim (OpenStreetMap), queried ${generated} for every distinct
 * (city, state) pair in the verified 2026 dataset (server/data/verified-events-2026.json).
 * ${entries.length} of ${pairs.size} pairs geocoded; the rest are listed in
 * CITY_COORDINATES_MISSING below and are left unplotted (never invented).
 * Pins are city-level, not venue-exact — the map legend says so.
 * Key is "city||state"; look up by (city, state) first, then by city alone.
 */
`;
  const body = `export const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = ${JSON.stringify(
    Object.fromEntries(entries),
    null,
    2,
  )};

export const CITY_COORDINATES_MISSING: string[] = ${JSON.stringify(failed, null, 2)};
`;
  writeFileSync(OUT, header + "\n" + body);
  console.log(`Wrote ${OUT}: ${entries.length} geocoded, ${failed.length} missing.`);
  if (failed.length) console.log("Missing:", failed.join("; "));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
