/**
 * v1.4.45 — Medal-split chart preview ported into the /legacy Sport-wise
 * Contribution section (Aman approved the preview and said "Rename to
 * India's Medal Droughts and integrate to main zip", 18 Nov 2026).
 *
 * v1.4.84 REWRITE (22 Nov 2026, Aman approved the A1 + B2 directions and
 * said "port them now"): the split bars are replaced by the Medal Mosaic
 * (A1, squarified treemap, tap a tile for the G/S/B split, expandable
 * "Other" tile) and the drought card list is replaced by the Wait River
 * (B2, droughts as glowing dots on a 1951-2026 timeline, longest-wait
 * first, honest "no droughts" empty state for Para). The stat cards,
 * the decade heatmap toggle, the format pill and every embedded data
 * anchor below are unchanged — only the two section renderers moved.
 * A full-width Paralympics row (60 = 16/21/23, kept separate from the
 * 1,507) was added under the hero's three Games boxes in the same patch.
 * - Minimum segment widths (Aman's fix, same rule as the preview's
 *   EDIT 5): every non-zero segment renders at least 6px on the
 *   mosaic/river detail mini-bars; the extra is taken from the bar's
 *   largest segment, floored at the minimum; if that cannot absorb it
 *   the bar's total grows. Zero-medal segments take no width. 1px
 *   track-coloured dividers separate segments. Tooltips and totals
 *   still show the exact counts — the minimums only affect rendering.
 * - No second Near Miss section: the site already has one (v1.4.35)
 *   and it is left exactly where it is. Near-miss data untouched
 *   (the open 154-vs-155 question is not changed by this patch).
 * - Data follows the ROSTER throughout (Olympics 41, Asian 863,
 *   Commonwealth 599, Para 187, All 1,677) — not the official
 *   CWG_SPORTS table from content.json.
 *
 * What is pinned:
 * - Body markers (stat cards, Paralympics row, mosaic + river
 *   containers, drought section heading), runtime markers, and the CSS.
 * - The embedded data anchors: Olympics G/S/B splits, per-format
 *   totals, stat cards per format, drought headline counts, default
 *   sort order, debut tags, unnamed-event rows.
 * - The segCalc minimum-width rule (pure function, extracted and
 *   evaluated) for the detail mini-bars, including the all-tiny case.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { LEGACY_HUB_BODY } from "@/pages/legacy-hub-body";
import { LEGACY_HUB_RUNTIME } from "@/pages/legacy-hub-runtime";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

// String-aware const extractor (the payload contains a bracket inside a
// string value — "among ['asi', 'cwg']" — so the naive brace counter
// from the v1.4.43 test would miscount there).
function extractConst(runtime: string, name: string): unknown {
  const start = runtime.indexOf(`const ${name}=`);
  expect(start).toBeGreaterThanOrEqual(0);
  let depth = 0;
  let i = start + `const ${name}=`.length;
  let inStr = false;
  let esc = false;
  for (; i < runtime.length; i++) {
    const ch = runtime[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") {
      depth--;
      if (depth === 0) break;
    }
  }
  return JSON.parse(runtime.slice(start + `const ${name}=`.length, i + 1));
}

type GSBRow = { G: number; S: number; B: number; tot: number; first: number; last: number };
type DroughtRow = { sport: string; first: number; last: number; missed?: number; gap?: number };

const GSB = extractConst(LEGACY_HUB_RUNTIME, "GSB") as Record<string, Record<string, GSBRow>>;
const MSTATS = extractConst(LEGACY_HUB_RUNTIME, "MSTATS") as Record<
  string,
  {
    names: string[];
    sum: number;
    total: number;
    pct: number;
    drought: { n: number; unit: string; sports: string[]; since?: number };
  }
>;
const MDR = extractConst(LEGACY_HUB_RUNTIME, "MDR") as Record<string, DroughtRow[]>;
const MLEV = extractConst(LEGACY_HUB_RUNTIME, "MLEV") as Record<
  string,
  Record<string, { event: string | null; type: string | null }>
>;
const MTOUR = extractConst(LEGACY_HUB_RUNTIME, "MTOUR") as Record<
  string,
  Record<string, { tournament: string; year: number }>
>;
const MSD = extractConst(LEGACY_HUB_RUNTIME, "MSD") as Record<
  string,
  Record<
    string,
    {
      athletes: { name: string; medals: { year: number; series: string; event: string; medal: string | null }[] }[];
      n_ath: number;
      editions: { year: number; series: string; host: string; G: number; S: number; B: number }[];
      next_event: { name: string; start: string; end: string; city: string } | null;
    }
  >
>;

const FORMATS = ["oly", "asi", "cwg", "para", "all"] as const;
const drVal = (r: DroughtRow) => (r.missed !== undefined ? r.missed : r.gap ?? 0);
const defaultSort = (fmt: string) =>
  [...MDR[fmt]].sort((a, b) => drVal(b) - drVal(a) || a.last - b.last || a.sport.localeCompare(b.sport));

describe("v1.4.45 medal-split chart + India's Medal Droughts on /legacy (v1.4.84: mosaic + river)", () => {
  it("adds the stat cards, Paralympics row, mosaic and river to the body", () => {
    for (const marker of [
      'id="msstats"',
      'role="group"',
      'aria-label="Medal summary"',
      'class="para-row"',
      "Paralympics",
      'id="droughts"',
      "<h2>India's Medal Droughts</h2>",
      'id="drsub"',
      'id="drhead"',
      'id="drnote"',
      "Each dot marks",
      'id="drf"',
      'class="river"',
      'id="river"',
      'id="riverdetail"',
      "The mosaic above",
    ])
      expect(LEGACY_HUB_BODY).toContain(marker);
    // The Paralympics row sits directly under the hero stage, before
    // <main>; the drought section sits inside #sports, after the
    // bars panel and before the explainer cards; the Near Miss section
    // is NOT duplicated.
    const stageIdx = LEGACY_HUB_BODY.indexOf('id="stage"');
    const paraIdx = LEGACY_HUB_BODY.indexOf('class="para-row"');
    const mainIdx = LEGACY_HUB_BODY.indexOf('<main class="wrap">');
    const panelIdx = LEGACY_HUB_BODY.indexOf('id="bars-wrap"');
    const droughtIdx = LEGACY_HUB_BODY.indexOf('id="droughts"');
    const spcardsIdx = LEGACY_HUB_BODY.indexOf('<div class="spcards">');
    expect(stageIdx).toBeGreaterThan(0);
    expect(paraIdx).toBeGreaterThan(stageIdx);
    expect(mainIdx).toBeGreaterThan(paraIdx);
    expect(panelIdx).toBeGreaterThan(mainIdx);
    expect(droughtIdx).toBeGreaterThan(panelIdx);
    expect(spcardsIdx).toBeGreaterThan(droughtIdx);
    expect((LEGACY_HUB_BODY.match(/id="nearmiss"/g) || []).length).toBe(1);
    expect(LEGACY_HUB_BODY).not.toContain("Medal Watch by Sport");
    // The old split-bar legend, top-3 summary and card-list filters
    // are gone from the body.
    for (const gone of [
      'id="mslegend"',
      'id="top3sum"',
      'id="drsport"',
      'id="drtype"',
      'id="drtour"',
      'id="drsort"',
      'id="drdrought"',
      'id="drlist"',
      'id="drpg"',
      'id="drprev"',
      'id="drnext"',
      "Droughts only",
    ])
      expect(LEGACY_HUB_BODY).not.toContain(gone);
  });

  it("embeds the roster G/S/B splits with the exact Olympics rows", () => {
    expect(GSB.oly).toEqual({
      Hockey: { G: 8, S: 1, B: 4, tot: 13, first: 1928, last: 2024 },
      Wrestling: { G: 0, S: 2, B: 6, tot: 8, first: 1952, last: 2024 },
      Shooting: { G: 1, S: 2, B: 4, tot: 7, first: 2004, last: 2024 },
      Athletics: { G: 1, S: 3, B: 0, tot: 4, first: 1900, last: 2024 },
      Badminton: { G: 0, S: 1, B: 2, tot: 3, first: 2012, last: 2020 },
      Boxing: { G: 0, S: 0, B: 3, tot: 3, first: 2008, last: 2020 },
      Weightlifting: { G: 0, S: 1, B: 1, tot: 2, first: 2000, last: 2020 },
      Tennis: { G: 0, S: 0, B: 1, tot: 1, first: 1996, last: 1996 },
    });
    // Per-format totals follow the roster, not the official CWG table.
    expect(Object.values(GSB.oly).reduce((a, b) => a + b.tot, 0)).toBe(41);
    expect(Object.values(GSB.asi).reduce((a, b) => a + b.tot, 0)).toBe(863);
    expect(Object.values(GSB.cwg).reduce((a, b) => a + b.tot, 0)).toBe(599);
    expect(Object.values(GSB.para).reduce((a, b) => a + b.tot, 0)).toBe(187);
    expect(Object.values(GSB.all).reduce((a, b) => a + b.tot, 0)).toBe(1677);
    // Every row's G+S+B equals its total.
    for (const fmt of FORMATS)
      for (const [s, v] of Object.entries(GSB[fmt])) expect(v.G + v.S + v.B, `${fmt}/${s}`).toBe(v.tot);
    // Small-sport anchors for the minimum-width fix.
    expect(GSB.all["Rowing"]).toEqual({ G: 2, S: 7, B: 19, tot: 28, first: 1990, last: 2026 });
    expect(GSB.all["Squash"]).toEqual({ G: 4, S: 8, B: 16, tot: 28, first: 2006, last: 2026 });
    expect(GSB.all["Table tennis"]).toEqual({ G: 9, S: 5, B: 15, tot: 29, first: 2002, last: 2026 });
    expect(GSB.all["Tennis"]).toEqual({ G: 11, S: 8, B: 20, tot: 39, first: 1966, last: 2022 });
    expect(GSB.all["Archery"]).toEqual({ G: 14, S: 9, B: 13, tot: 36, first: 2006, last: 2026 });
  });

  it("embeds the per-format stat cards (never hardcoded in the renderers)", () => {
    expect(MSTATS.oly).toEqual({
      names: ["Hockey", "Wrestling", "Shooting"],
      sum: 28,
      total: 41,
      pct: 68,
      drought: { n: 7, unit: "editions", sports: ["Tennis"] },
    });
    expect(MSTATS.asi).toEqual({
      names: ["Athletics", "Shooting", "Wrestling"],
      sum: 473,
      total: 863,
      pct: 55,
      drought: { n: 19, unit: "editions", sports: ["Cycling"] },
    });
    expect(MSTATS.cwg).toEqual({
      names: ["Weightlifting", "Shooting", "Wrestling"],
      sum: 386,
      total: 599,
      pct: 64,
      drought: { n: 4, unit: "editions", sports: ["Archery", "Para swimming", "Tennis"] },
    });
    expect(MSTATS.para).toEqual({
      names: ["Para athletics", "Para badminton", "Para shooting"],
      sum: 145,
      total: 187,
      pct: 78,
      drought: {
        n: 0,
        unit: "years",
        sports: [
          "Para archery",
          "Para athletics",
          "Para badminton",
          "Para judo",
          "Para powerlifting",
          "Para shooting",
          "Para swimming",
          "Para table tennis",
        ],
        since: 2026,
      },
    });
    expect(MSTATS.all).toEqual({
      names: ["Athletics", "Shooting", "Wrestling"],
      sum: 787,
      total: 1677,
      pct: 47,
      drought: { n: 75, unit: "years", sports: ["Cycling"], since: 1951 },
    });
    // Top-3 sums reproduce from the G/S/B totals.
    for (const fmt of FORMATS) {
      const sum = MSTATS[fmt].names.reduce((a, s) => a + GSB[fmt][s].tot, 0);
      expect(sum, fmt).toBe(MSTATS[fmt].sum);
      expect(MSTATS[fmt].pct, fmt).toBe(Math.round((MSTATS[fmt].sum / MSTATS[fmt].total) * 100));
    }
  });

  it("computes the drought headline counts per format", () => {
    const headline = (fmt: string) => ({
      n: MDR[fmt].filter((r) => drVal(r) > 0).length,
      m: MDR[fmt].length,
    });
    expect(headline("oly")).toEqual({ n: 4, m: 8 });
    expect(headline("asi")).toEqual({ n: 16, m: 36 });
    expect(headline("cwg")).toEqual({ n: 13, m: 19 });
    expect(headline("para")).toEqual({ n: 0, m: 8 });
    expect(headline("all")).toEqual({ n: 16, m: 45 });
  });

  it("sorts drought rows longest-drought-first by default", () => {
    expect(defaultSort("oly")[0].sport).toBe("Tennis");
    expect(defaultSort("oly")[0].missed).toBe(7);
    expect(defaultSort("asi")[0].sport).toBe("Cycling");
    expect(defaultSort("asi")[0].missed).toBe(19);
    expect(defaultSort("all")[0].sport).toBe("Cycling");
    expect(defaultSort("all")[0].gap).toBe(75);
    expect(defaultSort("cwg").slice(0, 3).map((r) => r.sport)).toEqual([
      "Archery",
      "Para swimming",
      "Tennis",
    ]);
    expect(defaultSort("cwg").slice(0, 3).map((r) => r.missed)).toEqual([4, 4, 4]);
  });

  it("tags debut medals 2026 where the sport's first medal is its latest", () => {
    const debuts = (fmt: string, latest: number) =>
      Object.entries(GSB[fmt])
        .filter(([, v]) => v.first === latest)
        .map(([s]) => s)
        .sort();
    expect(debuts("oly", 2024)).toEqual([]);
    expect(debuts("asi", 2026)).toEqual(["Mixed martial arts", "Soft tennis"]);
    expect(debuts("cwg", 2026)).toEqual(["Para athletics"]);
    expect(debuts("para", 2026)).toEqual([]);
    expect(debuts("all", 2026)).toEqual(["Mixed martial arts", "Soft tennis"]);
    // The MMA example: Suchika Tariyal, Women's 60kg bronze, Aichi-Nagoya 2026.
    expect(MSD.asi["Mixed martial arts"].athletes[0].name).toBe("Suchika Tariyal");
    expect(MSD.asi["Mixed martial arts"].athletes[0].medals[0]).toEqual({
      year: 2026,
      series: "Asian Games",
      event: "Women's 60kg",
      medal: "bronze",
    });
  });

  it("keeps the roster quirks: unnamed events and the Parveen row", () => {
    // 16 All-formats rows have no named last-medal event in the roster
    // (shown only when the Event-type filter is All).
    const unnamed = (fmt: string) =>
      Object.entries(MLEV[fmt]).filter(([, v]) => v.event === null).length;
    expect(unnamed("oly")).toBe(0);
    expect(unnamed("asi")).toBe(16);
    expect(unnamed("cwg")).toBe(7);
    expect(unnamed("para")).toBe(0);
    expect(unnamed("all")).toBe(16);
    // Parveen's Asian Para shot-put F46 bronze counts as Para athletics.
    expect(GSB.para["Para athletics"].tot).toBe(106);
    expect(GSB.para["Boxing"]).toBeUndefined();
    // Every drought row has a tournament, an event entry and a detail entry.
    for (const fmt of FORMATS)
      for (const r of MDR[fmt]) {
        expect(MTOUR[fmt][r.sport].tournament, `${fmt}/${r.sport}`).toBeTruthy();
        expect(MLEV[fmt][r.sport], `${fmt}/${r.sport}`).toBeDefined();
        expect(MSD[fmt][r.sport], `${fmt}/${r.sport}`).toBeDefined();
        expect(MSD[fmt][r.sport].editions.length, `${fmt}/${r.sport}`).toBeGreaterThan(0);
      }
    // Tournament tags: Olympics rows resolve to real editions.
    expect(MTOUR.oly["Tennis"].tournament).toBe("Atlanta 1996");
    expect(MTOUR.oly["Hockey"].tournament).toBe("Paris 2024");
    expect(MTOUR.oly["Badminton"].tournament).toBe("Tokyo 2020");
  });

  it("ships the mosaic, river, stat-card and drought renderers in the runtime", () => {
    for (const marker of [
      "function renderStats(",
      "function renderSports(",
      "function mosaic(",
      "function squarify(",
      "function fitMosaicLabels",
      "function renderMosDetail(",
      "function segCalc(",
      "function segWidths(",
      "function drHead(",
      "function drDetail(",
      "function river(",
      "function rvRows(",
      "function rvDetailHTML(",
      'class="mos"',
      '$("#river")',
      'class="m segbar"',
      'data-min="6"',
      "data-c=",
      "gold · ",
      "silver · ",
      "bronze",
      "No sport in this format is on a medal drought",
      "Every Para sport medalled in 2026",
      "Next event — see the Events directory",
      "Not named in the roster",
      "Debut medal ",
      "renderSports();renderStats();river();",
      "if(!decMode){st.hidden=true;mosaic();return}",
    ])
      expect(LEGACY_HUB_RUNTIME).toContain(marker);
    // The old split-bar and card-list renderers are gone.
    for (const gone of [
      "function renderTop3(",
      "function drRows(",
      "function drPill(",
      "function drCard(",
      "function renderDrought(",
      "function barHTML(",
      "function bars(",
      'class="t segbar"',
      'data-min="10"',
      'ptrType==="mouse"',
      "lastTapBar",
      "renderStats();renderTop3();renderDrought()",
    ])
      expect(LEGACY_HUB_RUNTIME).not.toContain(gone);
    // The format-pill handler re-renders the mosaic + stat cards (the
    // river has its own filter now — see v1-4-84); the droughts pills
    // reset the river selection and re-render the river.
    expect(LEGACY_HUB_RUNTIME).toContain('$$("#spf .pill[data-f]")');
    expect(LEGACY_HUB_RUNTIME).toContain(
      "mosSel=null;mosExpanded=false;renderSports();renderStats();",
    );
    expect(LEGACY_HUB_RUNTIME).toContain('$$("#drf .pill[data-f]")');
    expect(LEGACY_HUB_RUNTIME).toContain("rvSel=null;river();");
    // The tile tap still opens the athlete explorer (mosaic detail).
    expect(LEGACY_HUB_RUNTIME).toContain('$("#q").value=s;aq=s;ap=1;ath();');
  });

  it("enforces the minimum segment widths on the detail mini-bars (6px)", () => {
    // segCalc is unchanged by v1.4.84 — the live minimum is now 6px on
    // the mosaic/river detail bars (the old 10px main bars are gone);
    // the 10px cases below still exercise the shared pure function.
    const segSrc = LEGACY_HUB_RUNTIME.slice(LEGACY_HUB_RUNTIME.indexOf("function segCalc("));
    const segLine = segSrc.slice(0, segSrc.indexOf("\n"));
    const segCalc = new Function(segLine + "; return segCalc;")() as (
      counts: number[],
      denom: number,
      trackW: number,
      min: number,
    ) => number[];
    const close = (got: number[], want: number[]) => {
      expect(got.length).toBe(want.length);
      got.forEach((g, i) => expect(g).toBeCloseTo(want[i], 2));
    };
    // Rowing 2/7/19 of 357 at 1440px (track ~900px): gold is a ~5px sliver,
    // raised to 10, taken from the largest segment (bronze).
    close(segCalc([2, 7, 19], 357, 900, 10), [10, 17.647, 42.941]);
    // Same bar at 390px (track ~168px): every segment hits the 10px floor.
    close(segCalc([2, 7, 19], 357, 168, 10), [10, 10, 10]);
    // Squash 4/8/16, Table tennis 9/5/15, Tennis 11/8/20, Archery 14/9/13
    // at 390px: all small-sport segments at the 10px floor.
    for (const counts of [
      [4, 8, 16],
      [9, 5, 15],
      [11, 8, 20],
      [14, 9, 13],
    ])
      expect(segCalc(counts, 357, 168, 10).every((w) => w >= 10)).toBe(true);
    // Olympics Tennis: a single bronze segment of 1 — no minimum needed.
    close(segCalc([0, 0, 1], 13, 900, 10), [0, 0, 69.2308]);
    // Zero-medal segments still take no width.
    close(segCalc([0, 5, 0], 5, 200, 10), [0, 200, 0]);
    // Mini bars: a 1-of-48 share at 266px is a ~5.5px sliver, raised to 6.
    close(segCalc([1, 2, 45], 48, 266, 6), [6, 11.083, 248.917]);
    // All segments tiny: the bar's total grows to the sum of the minimums.
    close(segCalc([1, 1, 1], 3, 12, 6), [6, 6, 6]);
    // No minimums needed: proportional widths pass through unchanged.
    close(segCalc([8, 1, 4], 13, 900, 10), [553.846, 69.231, 276.923]);
  });

  it("ships the mosaic, river and Paralympics-row CSS", () => {
    const css = read("client/src/pages/legacy-hub.css");
    for (const marker of [
      ".legacy-hub .ms-stats{",
      ".legacy-hub .ms-stat b{",
      ".legacy-hub .para-row{",
      ".legacy-hub .pr-num{",
      ".legacy-hub .mos{",
      ".legacy-hub .mos-tile{",
      ".legacy-hub .mos-tile.other{",
      ".legacy-hub .mos-rest .m,.legacy-hub .mos-detail .m{",
      ".legacy-hub .mos-rest .m i.sg,.legacy-hub .mos-detail .m i.sg{",
      ".legacy-hub .mos-rest .m i.ss,.legacy-hub .mos-detail .m i.ss{",
      ".legacy-hub .mos-rest .m i.sb,.legacy-hub .mos-detail .m i.sb{",
      ".legacy-hub .dcards{",
      ".legacy-hub .dcards .head{",
      ".legacy-hub .dcards .m i.sg{",
      ".legacy-hub .dcards .m i.ss{",
      ".legacy-hub .dcards .m i.sb{",
      ".legacy-hub .dcards .deb{",
      ".legacy-hub .river{",
      ".legacy-hub .rv-lane{",
      ".legacy-hub .rv-dot{",
      ".legacy-hub .rv-axis{",
      ".legacy-hub .rv-empty{",
      ".legacy-hub .river-detail{",
      "@media(max-width:480px){",
      "@media(max-width:640px){",
    ])
      expect(css).toContain(marker);
    // The old split-bar legend, top-3 summary and card-list CSS is gone.
    for (const gone of [
      ".legacy-hub .ms-legend{",
      ".legacy-hub .ms-top3{",
      ".legacy-hub .ms-prog{",
      ".legacy-hub .bar span.t{",
      ".legacy-hub .dcards .item{",
      ".legacy-hub .dcards .pill{",
      ".legacy-hub .dcards .mini{",
      ".legacy-hub .dcards .det{",
      ".legacy-hub .dcards .item.open .det{",
      ".legacy-hub .dcards .chip[aria-pressed=\"true\"]{",
      ".legacy-hub .drfilters{",
    ])
      expect(css).not.toContain(gone);
    // Segment colours are the page's own gold/silver/bronze.
    expect(css).toContain("background:var(--gold);");
    expect(css).toContain("background:var(--silver);");
    expect(css).toContain("background:var(--bronze);");
  });
});
