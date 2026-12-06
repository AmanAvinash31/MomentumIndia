/**
 * v1.4.43 — Decade-wise heatmap ported into the /legacy Sport-wise
 * Contribution chart (Aman approved the heatmap preview 18 Nov 2026 and
 * said "Integrate in main"):
 * - A "Decade wise" toggle beside the format pills. Default view stays
 *   the current per-sport bars, unchanged.
 * - Decade view = heatmap: one row per sport, one column per decade
 *   (1900s–2020s), cell heat pale gold → saffron → dim indigo
 *   (darker = more medals, v1.4.89 — Aman, 22 Nov 2026, reversing the
 *   v1.4.43 direction), square-root scaled, count printed in the cell.
 *   Gold "Decade total" row at the bottom, row totals on the right,
 *   Fewer→More legend naming the darkest cell. Format pills re-draw
 *   the heatmap; decade pills highlight one decade's column while the
 *   rest dim; "Show all sports" expands past the top 12; the status
 *   line updates. Hover AND tap on a cell show the tooltip.
 * - Data: the decade aggregation from the same 988-entry athletes
 *   roster the section cites (SJ_DATA per-sport per-edition [year, G,
 *   S, B], grouped by decade; the site's own champion roster CH holds
 *   only 340 champion medals, so the per-decade split cannot be
 *   derived from it — the embedded aggregation is the preview's
 *   SJ_DATA derivation, verified here against the runtime's own SR
 *   per-format totals with zero mismatches).
 * - The 4 unnamed bronzes (one 1982 Asian Games rowing bronze, three
 *   Manchester 2002 Commonwealth bronzes) have no sport attribution
 *   and stay excluded from every sport's decade count, exactly as the
 *   section's reconciliation note already states.
 *
 * What is pinned:
 * - The toggle + decade UI + status line + tooltip markup in the body.
 * - The DC aggregation anchors (per-sport decade cells sum to the
 *   all-time SR totals; decade totals; grand total 1,677) and the
 *   tooltip cells (Shooting 2010s = 91; Para athletics 2020s = 96,
 *   the darkest cell).
 * - The heat scale (pale gold → saffron → indigo, sqrt-scaled, darker
 *   = more — v1.4.89), the 25px in-cell-count rule, the 2600ms tooltip
 *   format-pill handler excluding the toggle (pill[data-f]).
 * - The heatmap CSS (grid, cells, footer, legend scale, #tip, the
 *   ≤640px mobile rules: 82px labels, -55° rotated headers).
 * - The default view is the Medal Mosaic (v1.4.84: mosaic()/squarify
 *   replace bars()/barHTML; tile tap still opens the athlete explorer).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { LEGACY_HUB_BODY } from "@/pages/legacy-hub-body";
import { LEGACY_HUB_RUNTIME } from "@/pages/legacy-hub-runtime";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

function extractConst(runtime: string, name: string): unknown {
  const start = runtime.indexOf(`const ${name}=`);
  expect(start).toBeGreaterThanOrEqual(0);
  let depth = 0;
  let i = start + `const ${name}=`.length;
  for (; i < runtime.length; i++) {
    if (runtime[i] === "{" || runtime[i] === "[") depth++;
    else if (runtime[i] === "}" || runtime[i] === "]") {
      depth--;
      if (depth === 0) break;
    }
  }
  return JSON.parse(runtime.slice(start + `const ${name}=`.length, i + 1));
}

const DECADES = [1900, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];

describe("v1.4.43 decade-wise heatmap on /legacy", () => {
  it("adds the Decade wise toggle, decade UI, status line and tooltip element to the section", () => {
    for (const marker of [
      'id="dectoggle"',
      'aria-pressed="false"',
      "Decade wise",
      'id="decade-ui"',
      'id="decf"',
      'id="declegend"',
      'id="statusline"',
      'id="tip"',
      'role="status"',
    ])
      expect(LEGACY_HUB_BODY).toContain(marker);
    // The toggle sits in the format-pills row; the decade UI is hidden by default.
    expect(LEGACY_HUB_BODY).toContain('data-f="para">Para</button><button class="pill dectoggle"');
    expect(LEGACY_HUB_BODY).toContain('<div id="decade-ui" hidden>');
    expect(LEGACY_HUB_BODY).toContain('<p class="note status" id="statusline" hidden>');
  });

  it("embeds the decade aggregation with the verified anchors", () => {
    const DC = extractConst(LEGACY_HUB_RUNTIME, "DC") as {
      decades: number[];
      pill_decades: Record<string, number[]>;
      agg: Record<string, Record<string, Record<string, number>>>;
    };
    expect(DC.decades).toEqual(DECADES);
    expect(DC.pill_decades.all).toEqual(DECADES);
    expect(DC.pill_decades.para).toEqual([1970, 1980, 2000, 2010, 2020]);
    expect(DC.pill_decades.asi).toEqual([1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020]);
    // Grand total and decade totals (all formats).
    const pillTotal = (pill: string) =>
      Object.values(DC.agg).reduce(
        (x, byPill) => x + Object.values(byPill[pill] ?? {}).reduce((a, b) => a + b, 0),
        0,
      );
    expect(pillTotal("all")).toBe(1677);
    expect(pillTotal("oly")).toBe(41);
    expect(pillTotal("asi")).toBe(863);
    expect(pillTotal("cwg")).toBe(599);
    expect(pillTotal("para")).toBe(187);
    const decadeTotals = DECADES.map((d) =>
      Object.values(DC.agg).reduce((x, byPill) => x + (byPill.all?.[String(d)] ?? 0), 0),
    );
    expect(decadeTotals).toEqual([2, 1, 3, 1, 87, 67, 125, 114, 163, 212, 436, 466]);
    // Anchors.
    expect(Object.values(DC.agg["Athletics"].all).reduce((a, b) => a + b, 0)).toBe(357);
    expect(DC.agg["Shooting"].all["2010"]).toBe(91);
    expect(DC.agg["Para athletics"].para["2020"]).toBe(96);
  });

  it("every sport's decade cells sum back to its live all-time SR total", () => {
    const D = extractConst(LEGACY_HUB_RUNTIME, "D") as {
      SP: { s: string; n: number }[];
    };
    const SRsrc = LEGACY_HUB_RUNTIME.slice(LEGACY_HUB_RUNTIME.indexOf("const SR="));
    const srText = SRsrc.slice(0, SRsrc.indexOf(";\n")).replace("const SR=", "");
    const SR = JSON.parse(srText.replace("D.SP", JSON.stringify(D.SP))) as Record<
      string,
      { s: string; n: number }[]
    >;
    const DC = extractConst(LEGACY_HUB_RUNTIME, "DC") as {
      agg: Record<string, Record<string, Record<string, number>>>;
    };
    const pillFor: Record<string, string> = { three: "all", oly: "oly", asi: "asi", cwg: "cwg", para: "para" };
    for (const [srKey, list] of Object.entries(SR)) {
      const pill = pillFor[srKey];
      for (const { s, n } of list) {
        const sum = Object.values(DC.agg[s]?.[pill] ?? {}).reduce((a, b) => a + b, 0);
        expect(sum).toBe(n);
      }
    }
    // Para sports in the 'all' pill too (their three-Games + Para medals are the same set).
    for (const { s, n } of SR.para) {
      const sum = Object.values(DC.agg[s]?.all ?? {}).reduce((a, b) => a + b, 0);
      expect(sum).toBe(n);
    }
  });

  it("ships the heatmap renderers, heat scale, tooltip and 25px rule in the runtime", () => {
    for (const marker of [
      "decMode",
      "decSel",
      "heatmapHTML",
      "renderDecadePills",
      "renderLegend",
      "renderSports",
      "showTip",
      "hideTip",
      "updateCellNums",
      "heatRGB",
      "heatColor",
      "heatText",
      "heatMax",
      "cellTip",
      "Decade total",
      "Medals in a decade",
      "Darkest cell:",
      "Heatmap · ",
    ])
      expect(LEGACY_HUB_RUNTIME).toContain(marker);
    // Heat scale: pale gold → saffron → dim indigo (darker = more),
    // square-root scaled — reversed in v1.4.89 (Aman, 22 Nov 2026).
    expect(LEGACY_HUB_RUNTIME).toContain("Math.sqrt(c/mx)");
    expect(LEGACY_HUB_RUNTIME).toContain("[38,48,102]");
    expect(LEGACY_HUB_RUNTIME).toContain("[255,153,51]");
    expect(LEGACY_HUB_RUNTIME).toContain("[255,237,176]");
    // In-cell counts only when the cell is at least 25px wide; tooltip auto-hides after 2600ms.
    expect(LEGACY_HUB_RUNTIME).toContain("clientWidth>=25");
    expect(LEGACY_HUB_RUNTIME).toContain("setTimeout(hideTip,2600)");
    // The format-pill handler must exclude the toggle (a .pill in #spf with no data-f).
    expect(LEGACY_HUB_RUNTIME).toContain('$$("#spf .pill[data-f]")');
    expect(LEGACY_HUB_RUNTIME).not.toContain('$$("#spf .pill").forEach(b=>b.onclick=()=>{spf=b.dataset.f');
  });

  it("keeps the default mosaic view (v1.4.84: bars replaced by the Medal Mosaic)", () => {
    expect(LEGACY_HUB_RUNTIME).toContain("function mosaic()");
    expect(LEGACY_HUB_RUNTIME).toContain("function squarify(");
    expect(LEGACY_HUB_RUNTIME).toContain('class="mos"');
    expect(LEGACY_HUB_RUNTIME).toContain('$("#q").value=s;aq=s;ap=1;ath();');
    // Decade mode off restores the mosaic.
    expect(LEGACY_HUB_RUNTIME).toContain("if(!decMode){st.hidden=true;mosaic();return}");
    // The old split-bar renderers are gone.
    expect(LEGACY_HUB_RUNTIME).not.toContain("function barHTML(L)");
    expect(LEGACY_HUB_RUNTIME).not.toContain("function bars()");
    expect(LEGACY_HUB_RUNTIME).not.toContain('class="bar"');
  });

  it("ships the heatmap CSS with the mobile rules", () => {
    const css = read("client/src/pages/legacy-hub.css");
    for (const marker of [
      ".legacy-hub .hm{",
      ".legacy-hub .hm-row{",
      ".legacy-hub .hm-cell{",
      ".legacy-hub .hm-cell.dim{",
      ".legacy-hub .hm-cell.hl{",
      ".legacy-hub .hm-foot{",
      ".legacy-hub .legend .hscale{",
      ".legacy-hub .pill.dectoggle{",
      ".legacy-hub #tip{",
      ".legacy-hub #tip.show{",
      "linear-gradient(90deg,#ffedb0,#ff9933,#263066)",
      "@media(max-width:640px){",
      "--labw:82px",
      "rotate(-55deg)",
    ])
      expect(css).toContain(marker);
  });

  it("gives every decade a distinct colour for the decade-pill dots", () => {
    const RAMP = extractConst(LEGACY_HUB_RUNTIME, "RAMP") as Record<string, string>;
    expect(Object.keys(RAMP).map(Number).sort((a, b) => a - b)).toEqual(DECADES);
    for (const d of DECADES) expect(RAMP[String(d)]).toMatch(/^#[0-9a-f]{6}$/);
    expect(new Set(Object.values(RAMP)).size).toBe(12);
    // v1.4.44: the exact values, verbatim from the approved preview's
    // canonical index.html (inspection, 18 Nov 2026). The v1.4.43 values
    // for 1920s–1970s were reconstructed Material-300 shades, not the
    // preview's own — six of the twelve were wrong shades.
    expect(RAMP).toEqual({
      "1900": "#a1887f",
      "1920": "#78909c",
      "1930": "#26a69a",
      "1940": "#66bb6a",
      "1950": "#9ccc65",
      "1960": "#d4e157",
      "1970": "#ffee58",
      "1980": "#ffb74d",
      "1990": "#ff8a65",
      "2000": "#e57373",
      "2010": "#ba68c8",
      "2020": "#64b5f6",
    });
  });
});
