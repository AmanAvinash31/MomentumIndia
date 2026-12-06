/**
 * v1.4.84 — Medal Mosaic (A1) + Wait River (B2) ported into /legacy, plus
 * the Paralympics row under the hero (Aman, 22 Nov 2026; placement
 * delegated to the parent agent: full-width Para row directly under the
 * hero's three Games boxes, styled like the hero boxes but separate).
 *
 * What is pinned:
 * - The Para row: content (Paralympics 60 = 16 gold / 21 silver / 23
 *   bronze, verified against the site's own data), placement (after the
 *   hero stage, before <main>), the "not part of the 1,507" line, a plain
 *   stat with NO link (the /medals page in this code line has no
 *   Paralympics tab anchor), and exactly one row — the 60 is NOT in
 *   the Sport-wise section (its Para lane shows 187, all Para medals).
 * - The mosaic: squarify pure-function behaviour (areas sum to the box,
 *   rects in bounds, no overlap), the SR -> MSTATS totals invariant,
 *   the truncation fix (adaptive cut + label font step-down), the
 *   expandable "Other" tile and the tap-for-detail panel.
 * - The river: longest-wait-first order, the 1951-2026 axis with the
 *   3-97% plot band, and the honest Para empty state.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { LEGACY_HUB_BODY } from "@/pages/legacy-hub-body";
import { LEGACY_HUB_RUNTIME } from "@/pages/legacy-hub-runtime";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

// Same string-aware const extractor as v1.4.45.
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

// Brace-matched function extractor (squarify has no string literals, but
// the matcher is string-aware so it stays correct if one is added).
function extractFunction(runtime: string, name: string): string {
  const start = runtime.indexOf(`function ${name}(`);
  expect(start).toBeGreaterThanOrEqual(0);
  let i = runtime.indexOf("{", start);
  let depth = 0;
  let inStr: string | null = null;
  let esc = false;
  for (; i < runtime.length; i++) {
    const ch = runtime[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") inStr = ch;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return runtime.slice(start, i + 1);
    }
  }
  throw new Error(`unterminated function ${name}`);
}

type GSBRow = { G: number; S: number; B: number; tot: number; first: number; last: number };
type DroughtRow = { sport: string; first: number; last: number; missed?: number; gap?: number };

const GSB = extractConst(LEGACY_HUB_RUNTIME, "GSB") as Record<string, Record<string, GSBRow>>;
// SR is {"three":D.SP,"para":[...],...} — the three-Games list is a
// reference to D.SP, so it cannot be JSON-parsed; evaluate it with D.
const SR = (() => {
  const D = extractConst(LEGACY_HUB_RUNTIME, "D") as Record<string, unknown>;
  const start = LEGACY_HUB_RUNTIME.indexOf("const SR=");
  expect(start).toBeGreaterThanOrEqual(0);
  let depth = 0;
  let i = start + "const SR=".length;
  let inStr = false;
  let esc = false;
  for (; i < LEGACY_HUB_RUNTIME.length; i++) {
    const ch = LEGACY_HUB_RUNTIME[i];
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
  const src = LEGACY_HUB_RUNTIME.slice(start + "const SR=".length, i + 1);
  return new Function("D", `return (${src});`)(D) as Record<string, { s: string; n: number }[]>;
})();
const MSTATS = extractConst(LEGACY_HUB_RUNTIME, "MSTATS") as Record<
  string,
  { names: string[]; sum: number; total: number; pct: number }
>;
const MDR = extractConst(LEGACY_HUB_RUNTIME, "MDR") as Record<string, DroughtRow[]>;
const drVal = (r: DroughtRow) => (r.missed !== undefined ? r.missed : r.gap ?? 0);
const riverRows = (fmt: string) =>
  [...MDR[fmt]].filter((r) => drVal(r) > 0).sort((a, b) => drVal(b) - drVal(a) || a.last - b.last || a.sport.localeCompare(b.sport));

describe("v1.4.84 Medal Mosaic + Wait River + Paralympics row on /legacy", () => {
  it("adds the Paralympics row under the hero with the verified 16/21/23 split", () => {
    // The split is verified against the site's own data: the legacy
    // runtime's D.PARA = 60 ("31 pre-Paris + 29 Paris 2024", counted
    // separately, never inside the 1,507).
    // v1.4.92: the home.tsx cross-check that lived here
    // ("PARA_TOTALS = { g: 16, s: 21, b: 23 }") is gone with the
    // LegacySection totals block, which was removed as a duplicate of
    // the F1 standings widget; the Para split itself still lives on
    // /legacy (the markers below) and is still 16/21/23 = 60.
    expect(LEGACY_HUB_RUNTIME).toContain('"PARA":60');
    expect(16 + 21 + 23).toBe(60);
    for (const marker of [
      'class="para-row"',
      'aria-label="Paralympics total"',
      "Paralympics",
      '<span class="pr-num">60</span>',
      "16 gold",
      "21 silver",
      "23 bronze",
      "not part of the 1,507 three-Games total",
    ])
      expect(LEGACY_HUB_BODY).toContain(marker);
    // Placement: after the hero stage, before <main>; exactly one row.
    const stageIdx = LEGACY_HUB_BODY.indexOf('id="stage"');
    const paraIdx = LEGACY_HUB_BODY.indexOf('class="para-row"');
    const mainIdx = LEGACY_HUB_BODY.indexOf('<main class="wrap">');
    expect(stageIdx).toBeGreaterThan(0);
    expect(paraIdx).toBeGreaterThan(stageIdx);
    expect(mainIdx).toBeGreaterThan(paraIdx);
    expect((LEGACY_HUB_BODY.match(/class="para-row"/g) || []).length).toBe(1);
    // Plain stat, never a dead link: no anchor inside the row, and the
    // 60 is not in the Sport-wise section (its Para lane shows 187).
    const row = LEGACY_HUB_BODY.slice(paraIdx, LEGACY_HUB_BODY.indexOf("</div></div>", paraIdx));
    expect(row).not.toContain("<a ");
    expect(row).not.toContain("href=");
    const sportsIdx = LEGACY_HUB_BODY.indexOf('id="sports"');
    const sportsSection = LEGACY_HUB_BODY.slice(sportsIdx, LEGACY_HUB_BODY.indexOf('id="droughts"'));
    expect(sportsSection).not.toContain("para-row");
    expect(sportsSection).not.toContain("Paralympics");
  });

  it("keeps the mosaic data invariant: SR sums match the MSTATS totals", () => {
    const sum = (L: { n: number }[]) => L.reduce((a, b) => a + b.n, 0);
    expect(sum(SR.oly)).toBe(41);
    expect(sum(SR.asi)).toBe(863);
    expect(sum(SR.cwg)).toBe(599);
    expect(sum(SR.para)).toBe(187);
    expect(sum([...SR.three, ...SR.para])).toBe(1677);
    for (const fmt of ["oly", "asi", "cwg", "para"] as const)
      expect(sum(SR[fmt])).toBe(MSTATS[fmt].total);
    // Every SR sport has a G/S/B row and every G/S/B row has an SR entry.
    for (const fmt of ["oly", "asi", "cwg", "para", "all"] as const) {
      const srSports = new Set((fmt === "all" ? [...SR.three, ...SR.para] : SR[fmt]).map((r) => r.s));
      expect(Object.keys(GSB[fmt]).sort()).toEqual([...srSports].sort());
    }
  });

  it("squarifies the mosaic: areas sum to the box, rects in bounds, no overlap", () => {
    const src = extractFunction(LEGACY_HUB_RUNTIME, "squarify");
    const squarify = new Function(src + "; return squarify;")() as (
      items: { s: string; n: number }[],
      x: number,
      y: number,
      w: number,
      h: number,
    ) => { s: string; n: number; x: number; y: number; w: number; h: number }[];
    const check = (items: { s: string; n: number }[], w: number, h: number) => {
      const rects = squarify(items, 0, 0, w, h);
      expect(rects.length).toBe(items.length);
      const total = items.reduce((a, b) => a + b.n, 0);
      // Areas are proportional to the values and sum to the box.
      let area = 0;
      for (const r of rects) {
        expect(r.w).toBeGreaterThan(0);
        expect(r.h).toBeGreaterThan(0);
        expect(r.x).toBeGreaterThanOrEqual(-1e-6);
        expect(r.y).toBeGreaterThanOrEqual(-1e-6);
        expect(r.x + r.w).toBeLessThanOrEqual(w + 1e-6);
        expect(r.y + r.h).toBeLessThanOrEqual(h + 1e-6);
        expect((r.w * r.h) / (w * h)).toBeCloseTo(r.n / total, 6);
        // Squarified, not stripped: the row must run along the box's
        // SHORT side, so no tile is a thin full-width band (the inverted
        // layout() produced 100x1 strips, aspect ~92 — caught by the
        // rendered smoke check, now pinned here). The observed worst
        // legitimate aspect is Squash at 10.4 in the All view; the
        // rendered adaptive cut (width >= 72px, height >= 32px) keeps
        // such thin tiles out of the visible mosaic anyway.
        expect(Math.max(r.w / r.h, r.h / r.w)).toBeLessThanOrEqual(12);
        area += r.w * r.h;
      }
      expect(area).toBeCloseTo(w * h, 4);
      // No two tiles overlap.
      for (let i = 0; i < rects.length; i++)
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i];
          const b = rects[j];
          const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
          const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
          expect(ox * oy).toBeLessThan(1e-6);
        }
    };
    check(
      [
        { s: "A", n: 100 },
        { s: "B", n: 50 },
        { s: "C", n: 25 },
        { s: "D", n: 25 },
      ],
      100,
      38,
    );
    // The biggest tile is a tall block on the left, not a full-width strip.
    expect(
      squarify(
        [
          { s: "A", n: 100 },
          { s: "B", n: 50 },
          { s: "C", n: 25 },
          { s: "D", n: 25 },
        ],
        0,
        0,
        100,
        38,
      )[0].w,
    ).toBeLessThan(100);
    // The real All-formats mosaic: top 12 + Other (12 tiles) and the
    // 8-sport Para view.
    const all = [...SR.three, ...SR.para].sort((a, b) => b.n - a.n);
    const shown = all.slice(0, 12);
    const other = all.slice(12).reduce((a, b) => a + b.n, 0);
    check([...shown, { s: "__other", n: other }], 100, 38);
    check([...SR.para].sort((a, b) => b.n - a.n), 100, 72);
    // A single sport fills the whole box.
    check([{ s: "Only", n: 5 }], 100, 38);
  });

  it("fixes the preview's truncation flaw: adaptive cut + label step-down", () => {
    // No tile narrower than 72px or shorter than 32px survives the
    // adaptive cut, and labels step their font down to 10px before
    // they can truncate.
    expect(LEGACY_HUB_RUNTIME).toContain("b.width<72||b.height<32");
    expect(LEGACY_HUB_RUNTIME).toContain("while(fs>10&&lab.scrollWidth>lab.clientWidth)");
    expect(LEGACY_HUB_RUNTIME).toContain("function fitMosaicLabels");
    // Tiles carry their full name (aria + visible label) and a pressed
    // state; the Other tile expands to a full-name list.
    expect(LEGACY_HUB_RUNTIME).toContain('class="mos-tile"');
    expect(LEGACY_HUB_RUNTIME).toContain('class="mos-lab"');
    expect(LEGACY_HUB_RUNTIME).toContain('aria-pressed="${mosSel===r.s}"');
    expect(LEGACY_HUB_RUNTIME).toContain('class="mos-tile other"');
    expect(LEGACY_HUB_RUNTIME).toContain('class="mos-rest"');
    expect(LEGACY_HUB_RUNTIME).toContain('class="mos-detail"');
    // Tile top/height are % of the container height, so the box-unit
    // values must be scaled by BH (box height 38/72, not 100): emitting
    // the raw units left the tiles covering only 58% of the box with
    // vertically clipped labels (caught by the rendered smoke check).
    expect(LEGACY_HUB_RUNTIME).toContain("top:${(r.y/BH*100).toFixed(2)}%");
    expect(LEGACY_HUB_RUNTIME).toContain("height:${(r.h/BH*100).toFixed(2)}%");
  });

  it("orders the river longest-wait-first and shows the honest Para empty state", () => {
    expect(riverRows("all")[0].sport).toBe("Cycling");
    expect(drVal(riverRows("all")[0])).toBe(75);
    expect(riverRows("oly")[0].sport).toBe("Tennis");
    expect(drVal(riverRows("oly")[0])).toBe(7);
    expect(riverRows("asi")[0].sport).toBe("Cycling");
    expect(drVal(riverRows("asi")[0])).toBe(19);
    expect(riverRows("para")).toEqual([]);
    // Axis: 1951-2026 with the 3-97% plot band and the five ticks.
    expect(LEGACY_HUB_RUNTIME).toContain("const X0=1951,X1=2026,P0=3,P1=97;");
    expect(LEGACY_HUB_RUNTIME).toContain("const ticks=[1951,1970,1990,2010,2026];");
    expect(LEGACY_HUB_RUNTIME).toContain('class="rv-dot"');
    expect(LEGACY_HUB_RUNTIME).toContain('class="rv-axis"');
    // Para empty state is the page's own wording, not an invented figure.
    expect(LEGACY_HUB_RUNTIME).toContain("No sport in this format is on a medal drought.");
    expect(LEGACY_HUB_RUNTIME).toContain("Every Para sport medalled in 2026.");
    // The river detail reuses the drought detail (debut tag, athletes,
    // edition history, next event) via drDetail.
    expect(LEGACY_HUB_RUNTIME).toContain("function rvDetailHTML(r)");
    expect(LEGACY_HUB_RUNTIME).toContain("${deb}${drDetail(r)}");
  });

  it("splits the filters (v1.4.84 follow-up, Aman 22 Nov ~16:09): droughts keep four pills, default Olympics; the mosaic keeps all five", () => {
    // The droughts filter has exactly four pills and no "All".
    const drfIdx = LEGACY_HUB_BODY.indexOf('id="drf"');
    expect(drfIdx).toBeGreaterThan(0);
    const drfRow = LEGACY_HUB_BODY.slice(drfIdx, LEGACY_HUB_BODY.indexOf("</div>", drfIdx));
    expect((drfRow.match(/data-f="/g) || []).length).toBe(4);
    for (const f of ['data-f="oly"', 'data-f="asi"', 'data-f="cwg"', 'data-f="para"'])
      expect(drfRow).toContain(f);
    expect(drfRow).not.toContain('data-f="all"');
    expect(drfRow).toContain('<button class="pill on" data-f="oly">Olympics</button>');
    expect(drfRow).toContain("Asian Games");
    expect(drfRow).toContain("Commonwealth Games");
    // The mosaic filter is unchanged: five pills including "All".
    const spfIdx = LEGACY_HUB_BODY.indexOf('id="spf"');
    expect(spfIdx).toBeGreaterThan(0);
    const spfRow = LEGACY_HUB_BODY.slice(spfIdx, LEGACY_HUB_BODY.indexOf("</div>", spfIdx));
    expect((spfRow.match(/data-f="/g) || []).length).toBe(5);
    expect(spfRow).toContain('data-f="all"');
    expect(spfRow).toContain('<button class="pill on" data-f="all">All formats</button>');
    // The river runs on its own state (drf, default Olympics), never on
    // the mosaic's spf; the mosaic + stat cards still run on spf.
    expect(LEGACY_HUB_RUNTIME).toContain('let rvSel=null,drf="oly";');
    expect(LEGACY_HUB_RUNTIME).toContain('$$("#drf .pill[data-f]")');
    expect(LEGACY_HUB_RUNTIME).toContain("const rows=MDR[drf]");
    expect(LEGACY_HUB_RUNTIME).toContain("MDR[drf]");
    expect(LEGACY_HUB_RUNTIME).toContain("GSB[drf]");
    expect(LEGACY_HUB_RUNTIME).toContain("MTOUR[drf]");
    expect(LEGACY_HUB_RUNTIME).toContain("LATEST[drf]");
    expect(LEGACY_HUB_RUNTIME).toContain("function renderStats(");
    expect(LEGACY_HUB_RUNTIME).toContain("const st=MSTATS[spf];");
    // The spf handler no longer touches the river; the drf handler does.
    expect(LEGACY_HUB_RUNTIME).toContain(
      "mosSel=null;mosExpanded=false;renderSports();renderStats();});",
    );
    expect(LEGACY_HUB_RUNTIME).not.toContain(
      "mosSel=null;mosExpanded=false;rvSel=null;renderSports();renderStats();river();",
    );
  });

  it("ships the v1.4.84 CSS for the Para row, mosaic and river", () => {
    const css = read("client/src/pages/legacy-hub.css");
    for (const marker of [
      ".legacy-hub .para-row{",
      ".legacy-hub .pr-num{",
      ".legacy-hub .pr-dot.g{",
      ".legacy-hub .mos{",
      ".legacy-hub .mos-tile{",
      ".legacy-hub .mos-tile[aria-pressed=\"true\"]{",
      ".legacy-hub .mos-lab{",
      ".legacy-hub .mos-tile.other{",
      ".legacy-hub .mos-rest{",
      ".legacy-hub .mos-row{",
      ".legacy-hub .mos-detail:empty{",
      ".legacy-hub .river{",
      ".legacy-hub .rv-lane{",
      ".legacy-hub .rv-track{",
      ".legacy-hub .rv-dot{",
      ".legacy-hub .rv-dot[aria-pressed=\"true\"]{",
      ".legacy-hub .rv-val{",
      ".legacy-hub .rv-axis{",
      ".legacy-hub .rv-tick{",
      ".legacy-hub .rv-empty{",
      ".legacy-hub .river-detail{",
      ".legacy-hub #riverdetail b{",
    ])
      expect(css).toContain(marker);
    // The river keeps the page's dark tokens and the gold dot glow.
    expect(css).toContain("box-shadow:0 0 0 2px rgba(242,193,78,.35),0 0 10px rgba(242,193,78,.55);");
  });
});
