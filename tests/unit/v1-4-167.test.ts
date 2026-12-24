/**
 * Patch v1.4.167 (on v1.4.166) — "Defining Days" port of Aman's
 * design for BOTH 2026 Games pages, replacing the v1.4.162–165 page
 * system (day-ring slideshow, fixed-coordinate constellation,
 * scroll story, separate medal lists) in full.
 *
 * Pinned here:
 *  - PATCH_NOTES stays cumulative (167 header on top, 166/165/164/
 *    163 history below — 163 keeps its SPACE spelling).
 *  - Data: Aichi 85 = 21/27/37 (207 distinct medallists), Glasgow
 *    39 = 13/17/9 (38); per-day counts match the verification
 *    report; gender split computed from the data (W 11/11/16,
 *    M 7/14/17, Mixed 3/2/4; Glasgow W 8/4/4, M 5/13/5).
 *  - Consolidated corrections: Ram Kumar Sharma (not Amarjit
 *    Singha); 207 names with the two Sunil Kumars apart; 19
 *    near-miss entries incl. team dressage 201.971; Kushare verify
 *    flag dropped; Oh Yejin; Neeru joint-top on 118, final 28 an
 *    AsR; no previous-record figure for mixed trap; Para 167
 *    athletes with a separate source line; the five verified
 *    near-miss marks incl. 1727-53x (never 1730) and 1719-44x,
 *    Rohit mononymous; ring labels by date, never "Day 0";
 *    Shaili CAS flag on Aichi only.
 *  - Glasgow, same system: 11 ring days, 5 lit + 7 dark
 *    constellation sports (the six axed Birmingham medal sports
 *    plus bowls), trend vs Birmingham 60, 2 verified records,
 *    Gulveer Singh the only double medallist, 7 fourth places
 *    with Manpreet Kaur's 0.38m as the close-miss slider, no
 *    medal table (top 10 not verifiable from the research files),
 *    no Para block.
 *  - Removals: aichi-scroll-story.tsx, games-scroll-story.ts and
 *    games-2026.css are gone; games-2026.tsx is only the route
 *    shell; the old DayRing / fixed-coordinate Constellation /
 *    scroll-story code is gone with them.
 *  - Kept: the Glasgow send-off facts, the 163 trend data, the
 *    164 medal-list/link data (validated, not copied), the
 *    near-miss research content, the "bowls was retained and won
 *    no medals" line.
 *  - Server-rendered React: no innerHTML anywhere; Barlow +
 *    Barlow Condensed self-hosted; body tone stays #070b12.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  AICHI,
  GLASGOW,
  AICHI_MEDAL_ROWS,
  GLASGOW_MEDAL_ROWS,
  type MedalRow,
} from "@/data/games-2026-defining-days";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const SHELL = () => read("client/src/pages/games-2026.tsx");
const PAGE = () => read("client/src/pages/games-2026-defining-days.tsx");
const DATA = () => read("client/src/data/games-2026-defining-days.ts");
const CSS = () => read("client/src/pages/games-2026-defining-days.css");

/** Page source after the file header comment (which names the
 *  forbidden totals and the no-innerHTML rule to document them —
 *  the rendered content must not). */
const SRC = () => PAGE().slice(PAGE().indexOf('import { useEffect'));

const exists = (rel: string) => fs.existsSync(path.join(ROOT, rel));

/** Distinct people in a medal-row list (name + disambiguation tag). */
function distinctPeople(rows: MedalRow[]): number {
  const s = new Set<string>();
  for (const r of rows)
    for (const a of r.athletes) s.add(`${a.name}‖${a.tag ?? ""}`);
  return s.size;
}

function genderSplit(rows: MedalRow[]): Record<string, [number, number, number]> {
  const out: Record<string, [number, number, number]> = {};
  for (const r of rows) {
    const g = r.event.startsWith("Women")
      ? "Women"
      : r.event.startsWith("Men")
        ? "Men"
        : "Mixed";
    out[g] = out[g] ?? [0, 0, 0];
    out[g][r.kind === "g" ? 0 : r.kind === "s" ? 1 : 2]++;
  }
  return out;
}

describe("v1.4.167 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.167 header and keeps the history", () => {
    const notes = NOTES();
    // v1.4.168: the 168 header now sits on top; 167 is history.
    expect(notes).toContain("# PATCH_NOTES — v1.4.167 (on v1.4.166)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.166 (on v1.4.165)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.165 (on v1.4.164)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.164 (on v1.4.163)");
    // The v1.4.163 header is spelled with a SPACE, not an underscore.
    expect(notes).toContain("# PATCH NOTES — v1.4.163 (on v1.4.162)");
  });
});

describe("v1.4.167 — data totals: Aichi 85 = 21/27/37, Glasgow 39 = 13/17/9", () => {
  it("row counts, medal splits and distinct medallists", () => {
    expect(AICHI.total).toBe(85);
    expect([AICHI.gold, AICHI.silver, AICHI.bronze]).toEqual([21, 27, 37]);
    expect(GLASGOW.total).toBe(39);
    expect([GLASGOW.gold, GLASGOW.silver, GLASGOW.bronze]).toEqual([13, 17, 9]);
    const count = (rows: MedalRow[], kind: string) =>
      rows.filter((r) => r.kind === kind).length;
    expect([count(AICHI_MEDAL_ROWS, "g"), count(AICHI_MEDAL_ROWS, "s"), count(AICHI_MEDAL_ROWS, "b")]).toEqual([21, 27, 37]);
    expect([count(GLASGOW_MEDAL_ROWS, "g"), count(GLASGOW_MEDAL_ROWS, "s"), count(GLASGOW_MEDAL_ROWS, "b")]).toEqual([13, 17, 9]);
    expect(AICHI.medals).toBe(AICHI_MEDAL_ROWS);
    expect(GLASGOW.medals).toBe(GLASGOW_MEDAL_ROWS);
    // People, not name-strings: the two Sunil Kumars are two people.
    expect(distinctPeople(AICHI_MEDAL_ROWS)).toBe(207);
    expect(distinctPeople(GLASGOW_MEDAL_ROWS)).toBe(38);
  });

  it("per-day counts match the verification report (Aichi days 1–14)", () => {
    const perDay = (rows: MedalRow[]) => {
      const m = new Map<string, number>();
      for (const r of rows) m.set(`${r.day}${r.kind}`, (m.get(`${r.day}${r.kind}`) ?? 0) + 1);
      return m;
    };
    const a = perDay(AICHI_MEDAL_ROWS);
    const expected: Record<number, [number, number, number]> = {
      1: [0, 2, 0], 2: [0, 2, 2], 3: [1, 0, 0], 4: [0, 1, 4], 5: [0, 2, 3],
      6: [1, 2, 3], 7: [2, 3, 2], 8: [0, 4, 3], 9: [0, 4, 4], 10: [2, 1, 5],
      11: [4, 0, 3], 12: [0, 2, 4], 13: [6, 2, 2], 14: [5, 2, 2],
    };
    for (const [d, [g, s, b]] of Object.entries(expected)) {
      expect([a.get(`${d}g`) ?? 0, a.get(`${d}s`) ?? 0, a.get(`${d}b`) ?? 0]).toEqual([g, s, b]);
    }
    // Glasgow day counts, from the dated inventory: 24 Jul 1, 26 Jul 3,
    // 27 Jul 6, 28 Jul 2, 29 Jul 3, 30 Jul 2, 31 Jul 6, 1 Aug 16.
    const g = perDay(GLASGOW_MEDAL_ROWS);
    const gDays: Record<string, number> = { "24 Jul": 1, "26 Jul": 3, "27 Jul": 6, "28 Jul": 2, "29 Jul": 3, "30 Jul": 2, "31 Jul": 6, "1 Aug": 16 };
    for (const [date, n] of Object.entries(gDays)) {
      const day = GLASGOW.days.findIndex((d) => d.date === date);
      const got = (g.get(`${day}g`) ?? 0) + (g.get(`${day}s`) ?? 0) + (g.get(`${day}b`) ?? 0);
      expect(got, date).toBe(n);
    }
    // No medals on the opening or closing days of either Games.
    expect(AICHI_MEDAL_ROWS.filter((r) => r.day === 0).length).toBe(0);
    expect(AICHI_MEDAL_ROWS.filter((r) => r.day === 15).length).toBe(0);
    expect(GLASGOW_MEDAL_ROWS.filter((r) => r.day === 0).length).toBe(0);
    expect(GLASGOW_MEDAL_ROWS.filter((r) => r.day === 10).length).toBe(0);
  });

  it("gender split is computed from the data and matches the design", () => {
    expect(genderSplit(AICHI_MEDAL_ROWS)).toEqual({
      Women: [11, 11, 16],
      Men: [7, 14, 17],
      Mixed: [3, 2, 4],
    });
    expect(genderSplit(GLASGOW_MEDAL_ROWS)).toEqual({
      Women: [8, 4, 4],
      Men: [5, 13, 5],
    });
  });
});

describe("v1.4.167 — consolidated corrections", () => {
  it("sepak takraw: Ram Kumar Sharma, never Amarjit Singha", () => {
    const row = AICHI_MEDAL_ROWS.find(
      (r) => r.sport === "Sepak takraw" && r.event === "Men’s quadrant",
    )!;
    expect(row.athletes.map((a) => a.name)).toContain("Ram Kumar Sharma");
    expect(row.athletes.map((a) => a.name)).not.toContain("Amarjit Singha");
    expect(
      AICHI_MEDAL_ROWS.flatMap((r) => r.athletes.map((a) => a.name)),
    ).not.toContain("Amarjit Singha");
  });

  it("the two Sunil Kumars are distinct people with distinct slugs", () => {
    const all = AICHI_MEDAL_ROWS.flatMap((r) => r.athletes);
    const kabaddi = all.find((a) => a.name === "Sunil Kumar" && a.tag === "kabaddi")!;
    const wrestling = all.find((a) => a.name === "Sunil Kumar" && a.tag === "wrestling")!;
    expect(kabaddi.slug).toBe("sunil-kumar-kabaddi");
    expect(wrestling.slug).toBe("sunil-kumar");
    expect(kabaddi.slug).not.toBe(wrestling.slug);
  });

  it("no verify flag survives in the data", () => {
    // The header comment documents the dropped flag; the data itself
    // (types + rows + copy, after the header) carries no flag at all.
    const body = DATA().slice(DATA().indexOf("export type MedalKind"));
    expect(body).not.toContain("|v");
    expect(body).not.toContain("verify");
    expect(AICHI_MEDAL_ROWS.flatMap((r) => Object.keys(r))).not.toContain("f");
  });

  it("Neeru Dhanda: joint-top on 118, final 28 an Asian record, 'with 28' not 'on 28'", () => {
    const rec = AICHI.records.find((r) => r.name === "Neeru Dhanda")!;
    expect(rec.tag).toBe("AsR");
    expect(rec.value).toBe("28");
    expect(rec.note).toContain("joint-top qualifier with Ray Bassil (Qatar) on 118");
    expect(rec.note).toContain("Games qualification record");
    const day10 = AICHI.days[10].story.text;
    expect(day10).toContain("won women’s trap gold with 28");
    expect(day10).not.toContain("won women’s trap gold on 28");
    expect(day10).not.toContain("topped qualification");
  });

  it("Kumkum's opponent is Oh Yejin; mixed trap states no previous record", () => {
    expect(AICHI.stars.find((s) => s.name === "Kumkum Mohod")!.copy).toContain("Oh Yejin");
    const trap = AICHI.records.find((r) => r.name === "Kynan Chenai and Neeru Dhanda")!;
    expect(trap.tag).toBe("AsR");
    expect(trap.value).toBe("34");
    expect(trap.note).not.toContain("previous");
    expect(trap.note).not.toContain("33");
  });

  it("Para block: 167 athletes, separate source line, no 108", () => {
    expect(AICHI.para!.athletes).toBe(167);
    expect(AICHI.para!.total).toBe(114);
    expect([AICHI.para!.g, AICHI.para!.s, AICHI.para!.b]).toEqual([30, 35, 49]);
    expect(AICHI.paraSources).toContain("India at the 2026 Asian Para Games");
    expect(AICHI.sources).not.toContain("Para Games figures are from the same published tables");
    expect(DATA()).not.toContain("108");
    expect(GLASGOW.para).toBeUndefined();
    expect(GLASGOW.paraSources).toBeUndefined();
  });

  it("near-miss roll call has 19 entries, incl. team dressage", () => {
    expect(AICHI.nearMisses.length).toBe(19);
    const dressage = AICHI.nearMisses.find((x) => x.sport === "Equestrian")!;
    expect(dressage.mark).toBe("201.971");
    expect(dressage.event).toBe("Team dressage");
    expect(dressage.note).toContain("Japan 204.117");
    expect(dressage.note).toContain("defending champions");
    expect(dressage.note ?? "").not.toContain("Venue");
    expect(AICHI.nearFooter).toContain("Nineteen fourth-place finishes");
  });

  it("the five verified near-miss marks are kept exactly", () => {
    const find = (name: string) => AICHI.nearMisses.find((x) => x.name === name)!;
    expect(find("Ankita Dhyani").mark).toBe("9:19.24 PB");
    expect(find("Asha Ilango").mark).toBe("13.83 m");
    expect(find("Asha Ilango").note).toContain("countback");
    expect(find("Parth Mane and Elavenil Valarivan").mark).toBe("376.3");
    expect(find("Men’s 10m air pistol team").mark).toBe("1727-53x");
    expect(find("Ujjwal Kumar Singh and Rohit").mark).toBe("6:27.42");
    expect(find("Ujjwal Kumar Singh and Rohit").name).not.toContain("Rohit Kumar");
    expect(find("Women’s 10m air pistol team").mark).toBe("1719-44x");
    expect(find("Women’s 10m air pistol team").note).toContain("44 vs 46");
    // The wrong 1730 (Japan's bronze score) never appears as India's mark.
    expect(find("Men’s 10m air pistol team").mark).not.toBe("1730");
  });

  it("ring labels are dates: opening day first, closing day last, never 'Day 0'", () => {
    expect(AICHI.days.length).toBe(16);
    expect(AICHI.days[0]).toMatchObject({ date: "19 Sep", label: "Opening day" });
    expect(AICHI.days[15]).toMatchObject({ date: "4 Oct", label: "Closing day" });
    expect(AICHI.days.map((d) => d.label)).not.toContain("Day 0");
    expect(GLASGOW.days.length).toBe(11);
    expect(GLASGOW.days[0]).toMatchObject({ date: "23 Jul", label: "Opening day" });
    expect(GLASGOW.days[10]).toMatchObject({ date: "2 Aug", label: "Closing day" });
    expect(GLASGOW.days.map((d) => d.label)).not.toContain("Day 0");
    expect(PAGE()).not.toContain("Day 0");
  });

  it("Shaili CAS flag on Aichi only", () => {
    // v1.4.189 (H18): the "re-check before publishing" strings were
    // rewritten into public wording with a last-checked date.
    expect(AICHI.slider.warn).toContain("Disputed: the Indian camp says officials measured the wrong mark.");
    expect(AICHI.slider.warn).toContain("appealed to the Court of Arbitration for Sport");
    expect(AICHI.slider.warn).toContain("pending on 9 Oct 2026");
    expect(AICHI.slider.warn).toContain("Tan Mengyi took bronze at 6.46 m");
    expect(AICHI.slider.warn).toContain("Status last checked 9 Oct 2026");
    expect(AICHI.slider.warn).not.toContain("Re-check before publishing");
    expect(GLASGOW.slider.warn).not.toContain("CAS");
    expect(GLASGOW.slider.warn).not.toContain("Re-check before publishing");
    expect(GLASGOW.nearMisses.map((x) => x.name)).not.toContain("Shaili Singh");
  });
});

describe("v1.4.167 — constellation, trend, records, medal table", () => {
  it("Aichi: 20 lit sports, 3 dark; Glasgow: 5 lit, 7 dark incl. bowls", () => {
    expect(AICHI.trends.length).toBe(20);
    expect(AICHI.darkSports).toEqual(["Tennis", "Equestrian", "Canoeing"]);
    expect(GLASGOW.trends.length).toBe(5);
    expect(GLASGOW.darkSports).toEqual([
      "Wrestling", "Table tennis", "Badminton", "Hockey", "Squash", "Cricket", "Bowls",
    ]);
    const aichiTotals = AICHI.trends.reduce((acc, s) => acc + s.g + s.s + s.b, 0);
    expect(aichiTotals).toBe(85);
    const glasgowTotals = GLASGOW.trends.reduce((acc, s) => acc + s.g + s.s + s.b, 0);
    expect(glasgowTotals).toBe(39);
  });

  it("trend tables compare against the right previous editions", () => {
    expect(AICHI.prevFull).toBe("Hangzhou 2023");
    expect(AICHI.prevTotals).toEqual([28, 38, 40]);
    expect(GLASGOW.prevFull).toBe("Birmingham 2022");
    expect(GLASGOW.prevTotals).toEqual([21, 16, 23]);
    const athletics = AICHI.trends.find((s) => s.name === "Athletics")!;
    expect([athletics.g, athletics.s, athletics.b]).toEqual([1, 9, 14]);
    expect(athletics.prev).toEqual([6, 14, 9]);
    const boxing = GLASGOW.trends.find((s) => s.name === "Boxing")!;
    expect([boxing.g, boxing.s, boxing.b]).toEqual([7, 3, 0]);
    expect(boxing.prev).toEqual([3, 1, 3]);
  });

  it("records: Aichi 5, Glasgow 2 (both Games records)", () => {
    expect(AICHI.records.length).toBe(5);
    expect(AICHI.records.map((r) => r.value)).toEqual(["28", "484.6", "34", "1414", "698"]);
    expect(GLASGOW.records.length).toBe(2);
    expect(GLASGOW.records[0]).toMatchObject({ tag: "GR", name: "Mirabai Chanu", value: "190 kg" });
    expect(GLASGOW.records[1]).toMatchObject({ tag: "GR", name: "Dilip Mahadu Gavit", value: "10.71 s" });
  });

  it("medal table: Aichi top 10 with India 4th; Glasgow has none", () => {
    expect(AICHI.medalTable!.length).toBe(10);
    expect(AICHI.medalTable![3]).toEqual(["India", 21, 27, 37]);
    expect(AICHI.medalTable![0]).toEqual(["China", 169, 89, 83]);
    expect(AICHI.medalTableNote).toContain("fourth of 40 medalling nations");
    expect(AICHI.medalTableNote).toContain("469 events in 43 sports");
    expect(GLASGOW.medalTable).toBeUndefined();
    expect(PAGE()).not.toContain("CWG 2026 top 10");
  });

  it("stars: Aichi's five triple medallists; Glasgow's one double medallist", () => {
    expect(AICHI.stars.map((s) => s.name)).toEqual([
      "Kumkum Mohod", "Neeru Dhanda", "Vithya Ramraj", "Gulveer Singh", "Rudrankksh Patil",
    ]);
    expect(AICHI.starsHeading).toBe("Athletes of the Games");
    expect(GLASGOW.stars.map((s) => s.name)).toEqual(["Gulveer Singh"]);
    expect(GLASGOW.starsHeading).toBe("Athlete of the Games");
    expect(GLASGOW.starsIntro).toContain("stood on the podium twice");
  });
});

describe("v1.4.167 — Glasgow near misses and kept facts", () => {
  it("7 fourth places, Manpreet Kaur 0.38m as the close-miss slider", () => {
    expect(GLASGOW.nearMisses.length).toBe(7);
    expect(GLASGOW.nearMisses.map((x) => x.name)).toEqual([
      "Priyanka Goswami", "Manpreet Kaur", "Dev Meena", "Nidhi Rani",
      "Ashok Kumar Malik", "Suyash Jadhav", "Ravi Budigina",
    ]);
    expect(GLASGOW.slider.name).toBe("Manpreet Kaur");
    expect(GLASGOW.slider.value).toBe(17.49);
    expect(GLASGOW.slider.bronze).toBe(17.87);
    expect(GLASGOW.slider.gold).toBe(19.88);
    expect(GLASGOW.nearNote).toContain("officially joint-fifth");
    expect(GLASGOW.nearNote).toContain("Lovlina’s silver is her first Commonwealth Games medal");
  });

  it("Glasgow send-off facts and the bowls line are kept", () => {
    expect(GLASGOW.days[0].story.text).toContain(
      "flagged off in New Delhi on 7 Jul by the IOA",
    );
    expect(GLASGOW.days[0].story.text).toContain("Chef de Mission Rohit Rajpal");
    expect(GLASGOW.days[0].story.text).toContain("124-member contingent");
    expect(PAGE()).toContain("bowls was retained and won no medals");
  });

  it("no Glasgow medal table, no Para block, no Shaili flag in the render", () => {
    const page = PAGE();
    expect(page).toContain('data.medalTable ? (');
    expect(page).toContain('data.para ? (');
    expect(GLASGOW.medalTable).toBeUndefined();
    expect(GLASGOW.para).toBeUndefined();
  });
});

describe("v1.4.167 — removals: the 162–165 system is gone", () => {
  it("scroll-story files and old CSS are deleted; the shell only re-exports", () => {
    // v1.4.168: Aman asked for the scroll story back at the top, so
    // the story files are restored (Aichi) and extended (Glasgow) —
    // the 167 deletion is reversed, not re-asserted. games-2026.css
    // stays deleted: the story CSS lives in the defining-days CSS.
    // v1.4.171: Aman asked for the scroll story out and the LA28-style
    // hero in its place, so the deletion is re-asserted — the 168
    // restoration is reversed, not re-asserted.
    expect(exists("client/src/pages/aichi-scroll-story.tsx")).toBe(false);
    expect(exists("client/src/pages/glasgow-scroll-story.tsx")).toBe(false);
    expect(exists("client/src/pages/games-scroll-story.ts")).toBe(false);
    expect(exists("client/src/pages/games-scroll-story-component.tsx")).toBe(false);
    expect(exists("client/src/pages/games-2026.css")).toBe(false);
    expect(exists("client/src/pages/games-2026-defining-days.tsx")).toBe(true);
    expect(exists("client/src/pages/games-2026-defining-days.css")).toBe(true);
    expect(SHELL()).toContain(
      'export { AsianGames2026, CommonwealthGames2026 } from "./games-2026-defining-days";',
    );
    expect(SHELL()).not.toContain("function GamesPage");
  });

  it("no DayRing slideshow, fixed-coordinate constellation or scroll story remains", () => {
    const page = PAGE();
    expect(page).not.toContain("function DayRing");
    // v1.4.168: the ring auto-advance (RING_MS) and the scroll story
    // (AichiScrollStory) are restored on Aman's call — the 167
    // "gone" pins for those two are reversed, not re-asserted.
    // v1.4.171: the scroll story is deleted again on Aman's call, so
    // the AichiScrollStory pin is re-asserted; the ring auto-advance
    // (RING_MS) stays, untouched by 171.
    expect(page).not.toContain("AichiScrollStory");
    expect(page).not.toContain("GlasgowScrollStory");
    expect(page).not.toContain("function Donut");
    expect(page).not.toContain("function Constellation");
    expect(page).not.toContain("NUMERAL_ROWS");
    expect(page).not.toContain("STORY_CHAPTERS");
    expect(page).not.toContain("className=\"dayshow\"");
    expect(page).not.toContain("className=\"constellation\"");
    expect(page).not.toContain("className=\"gold-grid\"");
    expect(page).not.toContain("className=\"story-grid\"");
    expect(page).not.toContain("medal-group-head");
  });

  it("server-rendered React: no innerHTML anywhere in the new files", () => {
    for (const src of [SRC(), DATA(), SHELL()]) {
      expect(src).not.toContain("innerHTML");
      expect(src).not.toContain("dangerouslySetInnerHTML");
    }
    expect(PAGE()).toContain("function DefiningDaysPage");
  });
});

describe("v1.4.167 — page structure and styling", () => {
  it("all design sections render with the design's ids", () => {
    const page = PAGE();
    for (const id of ["ring", "daily", "constellation", "trend", "gender", "records", "table", "stars", "near", "para", "who"]) {
      expect(page).toContain(`id="${id}"`);
    }
    for (const h of ["Defining Days", "Daily haul", "Sport constellation", "Up or down?", "Women, men, mixed", "Records", "The medal table", "Near misses", "What came next", "Athlete explorer"]) {
      expect(page).toContain(h);
    }
    // The design's standalone header chrome is NOT ported.
    expect(page).not.toContain("<header");
    expect(page).not.toContain("Momentum</b><i>India</i>");
  });

  it("Barlow fonts, #070b12 body tone, no second dark tone, no Google Fonts", () => {
    const css = CSS();
    expect(css).toContain("background-color: #070b12");
    expect(css).not.toContain("background-color: #070c24");
    expect(css).not.toContain("fonts.googleapis.com");
    expect(css).not.toContain("fonts.gstatic.com");
    expect(css).toContain('font-family: "Barlow Condensed", Barlow, sans-serif;');
    expect(css).toContain("body.games-asian-2026-page");
    expect(css).toContain("body.games-glasgow-2026-page");
    expect(PAGE()).not.toContain("fonts.googleapis.com");
    for (const f of ["barlow-400.woff2", "barlow-condensed-600.woff2"]) {
      expect(fs.existsSync(path.join(ROOT, "client/public/fonts", f))).toBe(true);
    }
  });

  it("constellation panel defaults to the top sport's detail, like the design", () => {
    // First paint matches the design: Athletics' mini-cards + medal
    // list are open. The "tap a star" hint is only the cleared state
    // (after the top-three toggle is switched back off).
    expect(PAGE()).toContain("sortedSports[0]?.name ?? null");
    expect(PAGE()).toContain("Tap a star to open its medal list.");
  });

  it("ring defaults to the first-gold day (index 3) on both pages", () => {
    expect(PAGE()).toContain("useState(3)");
    expect(AICHI.days[3].story.kick).toBe("First gold");
    expect(GLASGOW.days[3].story.kick).toBe("First gold");
  });

  it("forbidden figures stay absent from the new page files", () => {
    for (const src of [SRC(), DATA()]) {
      expect(src).not.toContain("1,507");
      expect(src).not.toContain("1,662");
      expect(src).not.toContain("864");
    }
  });

  it("this test file references no absolute path outside the repo", () => {
    const src = read("tests/unit/v1-4-167.test.ts");
    expect(src).not.toMatch(/\/home\//);
    expect(src).not.toMatch(/\/tmp\//);
  });
});
