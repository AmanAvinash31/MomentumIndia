/**
 * Patch v1.4.146 (on v1.4.145) — the events fold: 177
 * federation-discovery events (v-390..v-566) join the directory,
 * taking it from 389 to 566 events. Approved by Aman 30 Nov 2026
 * ~02:40 SGT, including the C5–C8 Devils Circuit city-only call.
 *
 * Data + totals patch: the inventory grows (146 into the 2026 JSON,
 * 31 into the 2027 JSON), 4 new sports join the canonical vocabulary
 * (Soft Tennis, Roll Ball, Korfball, Wheelchair Rugby — all map to
 * existing categories, so categories stay at 41), every total is
 * computed from the data, and both imports re-run so the shipped
 * data.db carries 566 directory events + 68 seed rows = 634 rows.
 * The 4 new sports render with the medal-fallback icon — no new
 * glyphs were designed in this patch. There is no v1.4.143.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { REGISTRATION_OVERRIDE_SEED } from "../../server/registration-overrides";
import {
  SPORT_CATEGORY_VALUES,
  SPORT_VALUES,
} from "../../shared/events-vocabulary";
import {
  buildHubVocabulary,
  clusterHubMapPoints,
  computeHubInsights,
  emptyHubFilters,
  hubHeroMeta,
  hubMonthFacetCounts,
  hubMonthYearCounts,
  hubSportRankPages,
  resolveHubMapPoints,
  HUB_MONTHS,
  type DirectoryPageEvent,
  type HubEvent,
} from "@/components/events/events-hub-model";
import { sportIconGlyphId } from "@/components/events/sport-icons";
import { kpiNumbers, liveStatus } from "@shared/events-directory";
import { buildHubPageEvents } from "@/pages/events";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const TODAY = "2026-11-26"; // the snapshot date the hub tests pin

type Row = Record<string, unknown>;
const rows2026 = JSON.parse(
  read("server/data/verified-events-2026.json"),
) as Row[];
const rows2027 = JSON.parse(
  read("server/data/verified-events-2027.json"),
) as Row[];
const rows = [...rows2026, ...rows2027];

function loadRealHubEvents(): HubEvent[] {
  const overrides = new Map(
    REGISTRATION_OVERRIDE_SEED.map((o) => [o.event_id, o]),
  );
  const directory = rows.map((row) => {
    const override = overrides.get(String(row.event_id));
    return {
      ...row,
      effective_registration_deadline:
        override?.deadline ?? (row.registration_deadline as string | null) ?? null,
    } as unknown as DirectoryPageEvent;
  });
  return buildHubPageEvents(directory, TODAY);
}

describe("v1.4.146 — PATCH_NOTES stays cumulative", () => {
  it("keeps the v1.4.146 header in history (v1.4.147 is now on top)", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.146 (on v1.4.145)");
    expect(notes).toContain("# PATCH NOTES — v1.4.144 (on v1.4.142)");
  });

  it("records that there is no v1.4.143", () => {
    expect(NOTES()).toContain("There is no v1.4.143");
  });
});

describe("v1.4.146 — the fold: 177 events, v-390..v-566", () => {
  it("the inventory is 479 + 87 = 566 rows, ids v-001..v-566, no duplicates", () => {
    expect(rows2026).toHaveLength(479);
    expect(rows2027).toHaveLength(87);
    expect(rows).toHaveLength(566);
    const ids = rows.map((r) => String(r.event_id));
    expect(new Set(ids).size).toBe(566);
    expect(ids).toContain("v-390");
    expect(ids).toContain("v-566");
    // No name+start_date duplicate across the whole directory.
    const keys = rows.map((r) => `${r.event_name}||${r.start_date}`);
    expect(new Set(keys).size).toBe(566);
  });

  it("verification split is 272 CROSS-VERIFIED / 294 CONFIRMED (v4.0.12: 3 downgraded in sets 4-6) (2026: 243/236, 2027: 29/58)", () => {
    const split = (rs: Row[]) =>
      Object.fromEntries(
        ["CROSS-VERIFIED", "CONFIRMED"].map((s) => [
          s,
          rs.filter((r) => r.verification_status === s).length,
        ]),
      );
    expect(split(rows)).toEqual({ "CROSS-VERIFIED": 272, CONFIRMED: 294 }); // v4.0.12
    expect(split(rows2026)).toEqual({ "CROSS-VERIFIED": 243, CONFIRMED: 236 }); // v4.0.12
    expect(split(rows2027)).toEqual({ "CROSS-VERIFIED": 29, CONFIRMED: 58 }); // v4.0.7 v-561
  });

  it("state championships go 0 → 67", () => {
    expect(rows.filter((r) => r.event_type === "State Championship")).toHaveLength(67);
  });

  it("the 4 new sports are present with their counts", () => {
    const count = (sport: string) => rows.filter((r) => r.sport === sport).length;
    expect(count("Soft Tennis")).toBe(5);
    expect(count("Roll Ball")).toBe(6);
    expect(count("Korfball")).toBe(1);
    expect(count("Wheelchair Rugby")).toBe(1);
  });

  it("C5–C8 Devils Circuit legs fold city-only, venue null", () => {
    const legs: Record<string, string> = {
      "v-556": "Kochi",
      "v-557": "Chennai",
      "v-558": "Kolkata",
      "v-559": "New Delhi",
    };
    for (const [id, city] of Object.entries(legs)) {
      const row = rows.find((r) => r.event_id === id);
      expect(row).toBeDefined();
      expect(row!.city).toBe(city);
      expect(row!.venue).toBeNull();
    }
  });

  it("coordinates: 20 venue + 232 city = 252 with, 314 without (v4.0.12)", () => {
    const bySource = (s: string | null) =>
      rows.filter((r) => (r.coordinate_source as string | null) === s).length;
    expect(bySource("venue")).toBe(20); // v4.0.9: v-210
    expect(bySource("city")).toBe(232); // v4.0.12
    expect(bySource(null)).toBe(314); // v4.0.12
  });
});

describe("v1.4.146 — vocabulary: 86 sports, categories stay at 41", () => {
  it("SPORT_VALUES is 86, sorted, and gains exactly the 4 fold sports", () => {
    expect(SPORT_VALUES).toHaveLength(86);
    expect([...SPORT_VALUES].sort()).toEqual(SPORT_VALUES);
    for (const sport of ["Soft Tennis", "Roll Ball", "Korfball", "Wheelchair Rugby"]) {
      expect(SPORT_VALUES).toContain(sport);
    }
    expect(SPORT_CATEGORY_VALUES).toHaveLength(41);
  });

  it("the 4 new sports map to existing categories", () => {
    const categoryOf = (sport: string) =>
      new Set(rows.filter((r) => r.sport === sport).map((r) => r.sport_category));
    expect([...categoryOf("Soft Tennis")]).toEqual(["Racquet sports"]);
    expect([...categoryOf("Roll Ball")]).toEqual(["Team sports"]);
    expect([...categoryOf("Korfball")]).toEqual(["Team sports"]);
    expect([...categoryOf("Wheelchair Rugby")]).toEqual(["Para-sports"]);
    for (const cat of ["Racquet sports", "Team sports", "Para-sports"]) {
      expect(SPORT_CATEGORY_VALUES).toContain(cat);
    }
  });

  it("the 4 new sports render with the medal-fallback icon (no new glyphs)", () => {
    for (const sport of ["Soft Tennis", "Roll Ball", "Korfball", "Wheelchair Rugby"]) {
      expect(sportIconGlyphId(sport)).toBe("medal");
    }
  });
});

describe("v1.4.146 — totals computed from data", () => {
  it("hero meta is {566, 86, 36} from live data", () => {
    const events = loadRealHubEvents();
    // v4.0.12: still 36 — the multi-city seed fixes (v-188/v-206/
    // v-224 state null, city "Multiple") keep compound state strings
    // out of the count.
    expect(hubHeroMeta(events)).toEqual({ total: 566, sports: 86, states: 36 });
  });

  it("Insights: Total 566, Live now 13, This week 30, Top 3 Athletics 124 / Running 43 / Cricket 30 (v4.0.12)", () => {
    const events = loadRealHubEvents();
    const insights = computeHubInsights(events, TODAY);
    expect(insights.total).toBe(566);
    expect(insights.live).toBe(13); // v4.0.12
    expect(insights.week).toBe(30); // v4.0.12 // v4.0.5: v-339 tentative window starts 1 Dec
    expect(insights.top).toEqual([
      ["Athletics", 124], // v4.0.12: v-198 Athletics -> Running
      ["Running", 43], // v4.0.12
      ["Cricket", 30],
    ]);
  });

  it("kpiNumbers at 2026-11-26: 566 total, 272/294 (v4.0.12), stillToCome 158, canEnter 223, international 114, withFees 66, completed 398", () => {
    const liveRows = rows.map((row) => ({
      ...row,
      live_status: liveStatus(row as unknown as Parameters<typeof liveStatus>[0], TODAY),
    })) as unknown as Parameters<typeof kpiNumbers>[0];
    const kpis = kpiNumbers(liveRows, TODAY);
    expect(kpis.total).toBe(566);
    expect(kpis.completed).toBe(398); // v4.0.12
    expect(kpis.upcoming).toBe(145); // v4.0.12
    expect(kpis.ongoing).toBe(13); // v4.0.12
    expect(kpis.tba).toBe(8); // v4.0.8: v-347 MONTH dated
    expect(kpis.stillToCome).toBe(158); // v4.0.12
    expect(kpis.canEnter).toBe(223); // v4.0.12: follow 343 / participate 110 / both 113
    expect(kpis.crossVerified).toBe(272); // v4.0.12
    expect(kpis.confirmed).toBe(294); // v4.0.12
    expect(kpis.international).toBe(114);
    expect(kpis.withFees).toBe(66); // v4.0.12: unchanged net (73 fee strings, 7 "Not published")
  });

  it("month facet counts (JSON-fed): 2026 sums to 465, 2027 to 89 — the 7 dateless rows fall in neither year (v4.0.12 roll-forward)", () => {
    const events = loadRealHubEvents();
    const counts26 = hubMonthFacetCounts(events, emptyHubFilters(), TODAY, 2026);
    const counts27 = hubMonthFacetCounts(events, emptyHubFilters(), TODAY, 2027);
    expect(HUB_MONTHS.map((m) => counts26.get(m) ?? 0)).toEqual([48, 52, 62, 36, 25, 26, 11, 38, 29, 42, 52, 44]); // v4.0.12
    expect(HUB_MONTHS.map((m) => counts27.get(m) ?? 0)).toEqual([23, 19, 7, 4, 3, 5, 4, 5, 10, 8, 0, 1]); // v4.0.12: v-260 + v-520 roll to Jan 2027
    // November 2027 is still the zero-count month.
    expect(counts27.has("November")).toBe(false);
    // Toggle counts are the same raw year totals: 465 / 89 / 5
    // 2025-starters; 465 + 89 + 5 + 7 dateless = 566 (v4.0.12).
    const yearCounts = hubMonthYearCounts(events);
    expect(yearCounts.get(2026)).toBe(465); // v4.0.12
    expect(yearCounts.get(2027)).toBe(89); // v4.0.12
    expect(yearCounts.get(2025)).toBe(5);
  });

  it("Popular 8: Athletics 124, Running 43, Cricket 30, Chess 20, Football 18, Cycling 16, Kabaddi 16, Badminton 13 (v4.0.12)", () => {
    const events = loadRealHubEvents();
    const counts = new Map<string, number>();
    for (const e of events) counts.set(e.sport, (counts.get(e.sport) ?? 0) + 1);
    const pages = hubSportRankPages(counts);
    expect(pages).toHaveLength(11);
    expect(pages[0].map((r) => `${r.name} ${r.count}`)).toEqual([
      "Athletics 124", // v4.0.12
      "Running 43", // v4.0.12
      "Cricket 30",
      "Chess 20",
      "Football 18",
      "Cycling 16",
      "Kabaddi 16",
      "Badminton 13",
    ]);
    expect(pages[10]).toHaveLength(6);
    expect(pages.flat()).toHaveLength(86);
  });

  it("map tiers: venue 20 / city 176 / state-hub 137 / state-capital 182 / unplotted 51 → 515 plottable (v4.0.12)", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const { points, unplotted, tierCounts } = resolveHubMapPoints(events, vocab);
    expect(tierCounts).toEqual({
      venue: 20, // v4.0.9: v-210 BKC coordinates removed
      city: 176, // v4.0.12
      "state-hub": 137, // v4.0.12
      "state-capital": 182,
    });
    expect(points).toHaveLength(515); // v4.0.12
    expect(unplotted).toHaveLength(51); // v4.0.12
    expect(points.length + unplotted.length).toBe(events.length);
  });

  it("clusters at zoom 4.8: 20 (18 bubbles + 2 singles, summing to 515) (v4.0.12)", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const { points } = resolveHubMapPoints(events, vocab);
    const clusters = clusterHubMapPoints(points, 4.8);
    expect(clusters).toHaveLength(20);
    expect(clusters.filter((c) => c.count > 1)).toHaveLength(18);
    expect(clusters.filter((c) => c.count === 1)).toHaveLength(2);
    expect(clusters.reduce((s, c) => s + c.count, 0)).toBe(515); // v4.0.12
  });
});

describe("v1.4.146 — imports, sync check and shipped data.db", () => {
  it("import scripts and sync check expect the folded totals", () => {
    expect(read("scripts/import-verified-events-2026.ts")).toContain("export const EXPECTED_TOTAL = 479;");
    expect(read("scripts/import-verified-events-2026.ts")).toContain("export const EXPECTED_CROSS_VERIFIED = 243;"); // v4.0.12
    expect(read("scripts/import-verified-events-2026.ts")).toContain("export const EXPECTED_CONFIRMED = 236;"); // v4.0.12
    expect(read("scripts/import-verified-events-2027.ts")).toContain("export const EXPECTED_TOTAL = 87;");
    expect(read("scripts/import-verified-events-2027.ts")).toContain("export const EXPECTED_CROSS_VERIFIED = 29;"); // v4.0.7 v-561 downgrade
    expect(read("scripts/import-verified-events-2027.ts")).toContain("export const EXPECTED_CONFIRMED = 58;");
    expect(read("server/events-sync-check.ts")).toContain('expected: 479');
    expect(read("server/events-sync-check.ts")).toContain('expected: 87');
    expect(read("server/events-admin.ts")).toContain("DATASET_MAX_V_NUMBER = 566");
  });

  it("shipped data.db: 634 rows, 566 verified, split 272/294 (v4.0.12), Khelo seed correction intact", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    try {
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026").get() as { n: number }).n).toBe(634);
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026 WHERE event_id LIKE 'v-%'").get() as { n: number }).n).toBe(566);
      const split = db.prepare("SELECT verification_status, COUNT(*) AS n FROM events_2026 WHERE event_id LIKE 'v-%' GROUP BY 1").all() as { verification_status: string; n: number }[];
      expect(Object.fromEntries(split.map((r) => [r.verification_status, r.n]))).toEqual({ "CROSS-VERIFIED": 272, CONFIRMED: 294 }); // v4.0.12
      const khelo = db.prepare("SELECT start_date, end_date, venue FROM events_2026 WHERE event_id = ?").get("khelo-india-para-games-2026") as Record<string, unknown>;
      expect(khelo.start_date).toBe("2026-12-01");
      expect(khelo.end_date).toBe("2027-01-31");
      expect(khelo.venue).toBeNull();
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026 WHERE sport IN ('Soft Tennis','Roll Ball','Korfball','Wheelchair Rugby')").get() as { n: number }).n).toBe(13);
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026 WHERE event_type = 'State Championship'").get() as { n: number }).n).toBe(67);
    } finally {
      db.close();
    }
  });
});
