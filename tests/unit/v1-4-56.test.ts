/**
 * v1.4.56 — athlete medal backfill: earlier-Games medals for the athletes
 * already in the directory (136 in v1.4.55; the brief's "138" was the
 * v1.4.52 count). Sources: verified rows from Wikipedia "India at the
 * [year] Asian Games / Commonwealth Games" medallist tables and
 * per-sport World Championship records — see
 * ~/workspace/v1.4.56-research/{asian-games,commonwealth-games,world-championships}.md.
 * Data: `CAREER_BACKFILL_RAW` in content.json, merged in data/index.ts.
 *
 * What is pinned:
 * - The backfill parser accepts only the three families, a G/S/B medal and
 *   a 1900–2026 edition year; anything else is invalid, never shipped.
 * - The merger adds items, never duplicates an existing career item, never
 *   creates a new athlete, and re-sorts the career newest-first.
 * - The profile timeline groups by Games in canonical order (Olympics,
 *   Asian Games, Commonwealth Games, World Championships, Paralympics,
 *   Asian Para Games, then any other label); DB-seed label variants
 *   ("World Athletics", "BWF World Championships") canonicalise to
 *   "World Championships" at read time.
 * - Neeraj Chopra's full record (Olympics + Asian + Commonwealth + Worlds)
 *   and the per-Games grouping of his profile.
 * - The legacy ED edition sums are 41 / 863 / 602 = 1,506 after the
 *   v1.4.158 Hangzhou bronze correction (41 -> 40); the backfill adds
 *   per-athlete career detail only and never touches the edition tables.
 *   The published site totals (864 / 1,507) are pinned in v1-4-158.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  PEOPLE, findPerson, personMedals,
  canonicalGamesLabel, groupCareer, personGames, groupMedalLine,
  parseBackfillRow, mergeBackfillRows,
  type Person, type CareerItem,
} from "@/data";
import { LEGACY_HUB_RUNTIME } from "@/pages/legacy-hub-runtime";

const ROOT = path.resolve(__dirname, "../..");

function extractLegacyData(runtime: string) {
  const start = runtime.indexOf("const D=");
  expect(start).toBeGreaterThanOrEqual(0);
  let depth = 0;
  let i = start + "const D=".length;
  for (; i < runtime.length; i++) {
    if (runtime[i] === "{") depth++;
    else if (runtime[i] === "}") {
      depth--;
      if (depth === 0) break;
    }
  }
  return JSON.parse(runtime.slice(start + "const D=".length, i + 1));
}

const mkPerson = (over: Partial<Person> = {}): Person => ({
  slug: "test-athlete", name: "Test Athlete", sport: "Athletics", gender: "M",
  games: ["Olympics"], career: [], honours: [], isTeam: false, featured: false, img: "/img/crowd.webp",
  ...over,
});

describe("v1.4.56 athlete medal backfill", () => {
  it("canonicalises Games labels from both layers", () => {
    expect(canonicalGamesLabel("Olympics")).toBe("Olympics");
    expect(canonicalGamesLabel("Asian Games")).toBe("Asian Games");
    expect(canonicalGamesLabel("Commonwealth Games")).toBe("Commonwealth Games");
    expect(canonicalGamesLabel("World Athletics")).toBe("World Championships");
    expect(canonicalGamesLabel("BWF World Championships")).toBe("World Championships");
    expect(canonicalGamesLabel("World Para Athletics")).toBe("World Championships");
    expect(canonicalGamesLabel("World Para Archery")).toBe("World Championships");
    // Not a championship family — passes through unchanged.
    expect(canonicalGamesLabel("ISSF World Cup")).toBe("ISSF World Cup");
    expect(canonicalGamesLabel("FIH Pro League")).toBe("FIH Pro League");
  });

  it("groups a career by Games in canonical order with per-group counts", () => {
    const career: CareerItem[] = [
      { games: "World Championships", year: 2023, medal: "G", event: "Men's javelin throw" },
      { games: "Olympics", year: 2020, medal: "G", event: "Men's javelin throw" },
      { games: "Asian Games", year: 2018, medal: "G", event: "Men's javelin throw" },
      { games: "World Championships", year: 2022, medal: "S", event: "Men's javelin throw" },
      { games: "ISSF World Cup", year: 2019, medal: "G", event: "10m air pistol" },
    ];
    const groups = groupCareer(career);
    expect(groups.map(g => g.games)).toEqual(["Olympics", "Asian Games", "World Championships", "ISSF World Cup"]);
    expect(groups[2].medals).toEqual({ G: 1, S: 1, B: 0 });
    expect(groups[2].items.map(i => i.year)).toEqual([2023, 2022]);
    expect(groups[3].medals).toEqual({ G: 1, S: 0, B: 0 });
  });

  it("writes the group medal line from non-zero counts only", () => {
    expect(groupMedalLine({ G: 2, S: 1, B: 0 })).toBe("2 gold · 1 silver");
    expect(groupMedalLine({ G: 0, S: 0, B: 3 })).toBe("3 bronze");
    expect(groupMedalLine({ G: 0, S: 0, B: 0 })).toBe("");
  });

  it("dedupes and orders a person's Games list", () => {
    const p = mkPerson({ games: ["World Athletics", "Olympics", "Asian Games", "World Athletics"] });
    expect(personGames(p)).toEqual(["Olympics", "Asian Games", "World Championships"]);
  });

  it("parses only well-formed backfill rows in the three families", () => {
    expect(parseBackfillRow("Neeraj Chopra|Asian Games|2018|G|Men's javelin throw")).toEqual(
      { name: "Neeraj Chopra", games: "Asian Games", year: 2018, medal: "G", event: "Men's javelin throw" });
    expect(parseBackfillRow("Neeraj Chopra|World Championships|2023|G|Men's javelin throw")).toEqual(
      { name: "Neeraj Chopra", games: "World Championships", year: 2023, medal: "G", event: "Men's javelin throw" });
    expect(parseBackfillRow("Neeraj Chopra|Olympics|2020|G|Men's javelin throw")).toBeNull();
    expect(parseBackfillRow("Neeraj Chopra|Asian Games|2018|X|Men's javelin throw")).toBeNull();
    expect(parseBackfillRow("Neeraj Chopra|Asian Games|1899|G|Men's javelin throw")).toBeNull();
    expect(parseBackfillRow("Neeraj Chopra|Asian Games|2018|G")).toBeNull();
    expect(parseBackfillRow("")).toBeNull();
  });

  it("merges rows: adds, dedupes, never creates athletes, re-sorts", () => {
    const people = [
      mkPerson({ slug: "neeraj-chopra", name: "Neeraj Chopra", games: ["Olympics"], career: [
        { games: "Olympics", year: 2024, medal: "S", event: "Men's javelin throw" },
        { games: "Olympics", year: 2020, medal: "G", event: "Men's javelin throw" },
      ] }),
    ];
    const stats = mergeBackfillRows([
      parseBackfillRow("Neeraj Chopra|Asian Games|2018|G|Men's javelin throw"),
      parseBackfillRow("Neeraj Chopra|World Championships|2023|G|Men's javelin throw"),
      parseBackfillRow("Neeraj Chopra|Asian Games|2018|G|Men's javelin throw"),
      parseBackfillRow("Nobody Here|Asian Games|2018|G|Men's javelin throw"),
      null,
    ], people);
    expect(stats).toEqual({ added: 2, skippedDuplicate: 1, skippedUnmatched: 1, skippedInvalid: 1, athletes: 1 });
    const p = people[0];
    expect(p.career.map(c => c.year)).toEqual([2024, 2023, 2020, 2018]);
    expect(p.games).toEqual(["Olympics", "Asian Games", "World Championships"]);
    expect(people.length).toBe(1);
  });

  it("merges a World Championships row onto an existing Olympics-only athlete", () => {
    const people = [mkPerson({ slug: "pv-sindhu", name: "PV Sindhu", games: ["Olympics"], career: [
      { games: "Olympics", year: 2016, medal: "S", event: "Women's singles" },
    ] })];
    const stats = mergeBackfillRows([parseBackfillRow("PV Sindhu|World Championships|2019|G|Women's singles")], people);
    expect(stats.added).toBe(1);
    expect(groupCareer(people[0].career).map(g => g.games)).toEqual(["Olympics", "World Championships"]);
  });

  // v1.4.72: BACKFILL_STATS is deleted (no app use — the shipped
  // backfill itself is still verified by the Neeraj / per-Games tests
  // below, which read the merged PEOPLE records, not the stats const).
  it("Neeraj Chopra's record covers all four Games families", () => {
    const p = findPerson("neeraj-chopra");
    expect(p).toBeDefined();
    const groups = groupCareer(p!.career);
    expect(groups.map(g => g.games)).toEqual(["Olympics", "Asian Games", "Commonwealth Games", "World Championships"]);
    const byGames = new Map(groups.map(g => [g.games, g]));
    expect(byGames.get("Olympics")!.items).toHaveLength(2);
    expect(byGames.get("Asian Games")!.items.map(i => i.year)).toEqual([2022, 2018]);
    expect(byGames.get("Asian Games")!.medals).toEqual({ G: 2, S: 0, B: 0 });
    // v1.4.164: the Glasgow 2026 javelin silver joins the 2018 gold, so the
    // Commonwealth Games group now holds two items (2026 first, as with the
    // Asian Games group above).
    expect(byGames.get("Commonwealth Games")!.items).toHaveLength(2);
    expect(byGames.get("Commonwealth Games")!.items.map(i => i.year)).toEqual([2026, 2018]);
    expect(byGames.get("Commonwealth Games")!.medals).toEqual({ G: 1, S: 1, B: 0 });
    expect(byGames.get("World Championships")!.items.map(i => i.year)).toEqual([2023, 2022]);
    expect(byGames.get("World Championships")!.medals).toEqual({ G: 1, S: 1, B: 0 });
    const m = personMedals(p!);
    expect(m).toEqual({ G: 5, S: 3, B: 0 });
  });

  it("the legacy ED edition sums are 41 / 863 / 602 = 1,506 after the Hangzhou bronze correction (published totals 864 / 1,507 — see v1-4-158)", () => {
    const D = extractLegacyData(LEGACY_HUB_RUNTIME);
    const sum = (rows: number[][]) =>
      rows.reduce((a, e) => [a[0] + e[1], a[1] + e[2], a[2] + e[3]], [0, 0, 0]);
    const oly = sum(D.ED.oly);
    const asi = sum(D.ED.asi);
    const cwg = sum(D.ED.cwg);
    expect(oly[0] + oly[1] + oly[2]).toBe(41);
    expect(asi[0] + asi[1] + asi[2]).toBe(863);
    expect(cwg[0] + cwg[1] + cwg[2]).toBe(602);
    expect(oly[0] + oly[1] + oly[2] + asi[0] + asi[1] + asi[2] + cwg[0] + cwg[1] + cwg[2]).toBe(1506);
  });

  it("the backfill data file is present in the patch and shaped like the other raw lists", () => {
    const raw = JSON.parse(fs.readFileSync(path.resolve(ROOT, "client/src/data/content.json"), "utf8"));
    expect(typeof raw.CAREER_BACKFILL_RAW).toBe("string");
    const lines = raw.CAREER_BACKFILL_RAW.split("\n").map((l: string) => l.trim()).filter(Boolean);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(parseBackfillRow(line)).not.toBeNull();
      expect(line.split("|")).toHaveLength(5);
    }
  });

  // Athlete redesign (features patch): the old grouped medal timeline
  // (career-group sections) is replaced by the F1-style profile's
  // career results table — one verified row per major-championship
  // result, labelled by championship + host city. The directory still
  // offers the World Championships filter.
  it("the profile page shows a career results table grouped by championship and offers a World Championships filter", () => {
    const profile = fs.readFileSync(path.resolve(ROOT, "client/src/components/athlete-profile.tsx"), "utf8");
    expect(profile).toContain('data-testid="athlete-results"');
    expect(profile).toContain("editionLabel(r.games, r.year)");
    expect(profile).toContain("groupCareer(p.career)");
    const src = fs.readFileSync(path.resolve(ROOT, "client/src/pages/athletes.tsx"), "utf8");
    expect(src).toContain("<option>World Championships</option>");
    expect(src).toContain("personGames(p)");
  });
});
