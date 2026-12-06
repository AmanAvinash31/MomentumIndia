/**
 * v1.4.139 — on v1.4.138. An icon-style patch: the /events sports
 * filter icons go from thin stroke-outline drawings (1.8px) to
 * filled, solid graphical icons. Same 82-sport mapping, same glyph
 * ids; the 4 v1.4.146 fold sports (Korfball, Roll Ball, Soft Tennis,
 * Wheelchair Rugby) fall back to the medal glyph by design.
 * concepts — each glyph is now a solid `currentColor` silhouette
 * rendered through a luminance mask, with `cut` elements punching
 * the negative space (ball seams, racquet rings, paddle holes).
 * No stroke is involved anywhere: the rendered SVG carries no
 * `stroke` attribute at all.
 *
 * Nothing else changes: no filter layout, top pill (v1.4.138),
 * year toggle, glass theme (v1.4.140, separate), event cards, or
 * counts. No data change.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  SPORT_ICON_BY_SPORT,
  SPORT_ICON_FALLBACK_GLYPH,
  SPORT_ICON_GLYPHS,
  SPORT_ICON_LINE_HALF_WIDTH,
  SportIcon,
  capsulePath,
  sportIconGlyph,
  sportIconGlyphId,
} from "@/components/events/sport-icons";
import {
  HUB_STATUS_OPTIONS,
  emptyHubFilters,
  hubStatusChipLabel,
} from "@/components/events/events-hub-model";
import { hubFilterChips } from "@/pages/events";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");

/** The Popular 8 with their expected glyph ids. */
const POPULAR_8: [string, string][] = [
  ["Cricket", "cricket"],
  ["Athletics", "runner"],
  ["Chess", "chess-pawn"],
  ["Football", "soccer-ball"],
  ["Running", "runner"],
  ["Badminton", "shuttlecock"],
  ["Hockey", "hockey-stick"],
  ["Tennis", "tennis-racquet"],
];

describe("v1.4.139 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.139 header in history (134 skipped)", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.139 (on v1.4.138)");
    expect(notes).toContain("# PATCH NOTES — v1.4.138 (on v1.4.137)");
    expect(notes).toContain("# PATCH NOTES — v1.4.137 (on v1.4.136)");
    expect(notes).toContain("# PATCH NOTES — v1.4.136 (on v1.4.135)");
    expect(notes).toContain("# PATCH NOTES — v1.4.135 (on v1.4.133)");
    expect(notes).toContain("# PATCH NOTES — v1.4.133 (on v1.4.132)");
    expect(notes).toContain("v1.4.134");
    expect(notes.split("\n").length).toBeGreaterThan(9000);
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
    expect(notes).toContain("25871c2ee91e6cbe1e058ad48e7784e2");
    expect(notes).toContain("98cc64a7391c62b659f0f4d6c4c7fed9");
    expect(notes).toContain("capsulePath");
    expect(notes).toContain("filled");
  });
});

describe("v1.4.139 — filled icon coverage (82 sports, same mapping + 4 medal fallbacks)", () => {
  it("the Popular 8 still resolve to their glyphs", () => {
    for (const [sport, glyph] of POPULAR_8) {
      expect(sportIconGlyphId(sport)).toBe(glyph);
      expect(SPORT_ICON_GLYPHS[glyph]).toBeDefined();
    }
  });

  it("82 of the 86 distinct sports in the 566-event directory resolve to a non-fallback glyph; the 4 fold sports resolve to the medal fallback", () => {
    const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as { sport: string }[];
    const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as { sport: string }[];
    expect(rows2026.length + rows2027.length).toBe(566);
    const sports = [...new Set([...rows2026, ...rows2027].map((r) => r.sport))];
    expect(sports.length).toBe(86);
    expect(Object.keys(SPORT_ICON_BY_SPORT).length).toBe(82);
    const fallbackSports = ["Korfball", "Roll Ball", "Soft Tennis", "Wheelchair Rugby"];
    for (const sport of fallbackSports) {
      expect(sports).toContain(sport);
      expect(SPORT_ICON_BY_SPORT[sport]).toBeUndefined();
      expect(sportIconGlyphId(sport)).toBe(SPORT_ICON_FALLBACK_GLYPH);
    }
    for (const sport of sports.filter((x) => !fallbackSports.includes(x))) {
      expect(SPORT_ICON_BY_SPORT[sport]).toBeDefined();
      expect(sportIconGlyphId(sport)).not.toBe(SPORT_ICON_FALLBACK_GLYPH);
    }
  });

  it("both Kho Kho spellings and all four Multi-sport values still resolve", () => {
    expect(SPORT_ICON_BY_SPORT["Kho Kho"]).toBe("runner");
    expect(SPORT_ICON_BY_SPORT["Kho-Kho"]).toBe("runner");
    expect(SPORT_ICON_BY_SPORT["Multi-sport"]).toBe("trophy");
    expect(SPORT_ICON_BY_SPORT["Multi-sport (beach sports)"]).toBe("beach-ball");
    expect(SPORT_ICON_BY_SPORT["Multi-sport (para)"]).toBe("trophy");
    expect(SPORT_ICON_BY_SPORT["Multi-sport (school)"]).toBe("trophy");
    expect(SPORT_ICON_BY_SPORT["Canoeing"]).toBe("paddle-boat");
    expect(SPORT_ICON_BY_SPORT["Canoeing and Kayaking"]).toBe("paddle-boat");
  });

  it("an unknown sport still falls back to the medal glyph", () => {
    expect(sportIconGlyphId("No Such Sport")).toBe(SPORT_ICON_FALLBACK_GLYPH);
    expect(sportIconGlyphId("No Such Sport")).toBe("medal");
    expect(sportIconGlyph("No Such Sport")).toBe(SPORT_ICON_GLYPHS.medal);
    expect(sportIconGlyph("")).toBe(SPORT_ICON_GLYPHS.medal);
  });
});

describe("v1.4.139 — glyph data is filled-only (no stroke-era shapes)", () => {
  it("every glyph element uses only the filled model keys (no `f` flag, no stroke)", () => {
    const allowed = new Set([
      "k", "d", "cx", "cy", "r", "x1", "y1", "x2", "y2", "cut", "w",
    ]);
    for (const [id, glyph] of Object.entries(SPORT_ICON_GLYPHS)) {
      expect(glyph.length).toBeGreaterThan(0);
      for (const el of glyph) {
        for (const key of Object.keys(el)) {
          expect(allowed.has(key)).toBe(true);
        }
        expect("f" in el).toBe(false);
        if (el.k === "line") {
          expect(el.w === undefined || el.w > 0).toBe(true);
        }
      }
      // Every glyph has at least one solid (non-cut) element, so the
      // mask is never empty.
      expect(glyph.some((e) => !e.cut)).toBe(true);
    }
  });

  it("the Popular 8 glyphs are solid silhouettes with the right details", () => {
    // Cricket: solid blade path + ball circle.
    expect(SPORT_ICON_GLYPHS.cricket.some((e) => e.k === "circle" && e.r === 2.5)).toBe(true);
    expect(SPORT_ICON_GLYPHS.cricket.some((e) => e.k === "path" && e.d.includes("M15.5 2.5"))).toBe(true);
    // Badminton: solid fan (feather arc) + cork.
    expect(SPORT_ICON_GLYPHS.shuttlecock.some((e) => e.k === "path" && e.d.includes("Q12 4.5"))).toBe(true);
    expect(SPORT_ICON_GLYPHS.shuttlecock.some((e) => e.k === "path" && e.d.includes("M10.5 15"))).toBe(true);
    // Chess: pawn head circle.
    expect(SPORT_ICON_GLYPHS["chess-pawn"].some((e) => e.k === "circle" && e.cx === 12 && e.cy === 6)).toBe(true);
    // Football: solid disc with a pentagon HOLE (cut) and seam holes.
    expect(SPORT_ICON_GLYPHS["soccer-ball"].some((e) => e.k === "path" && e.cut === true && e.d.includes("L15 10.7"))).toBe(true);
    expect(SPORT_ICON_GLYPHS["soccer-ball"].filter((e) => e.cut).length).toBeGreaterThanOrEqual(6);
    // Tennis: solid ring (outer disc + inner hole), ball; Squash: ring, no ball.
    expect(SPORT_ICON_GLYPHS["tennis-racquet"].some((e) => e.k === "circle" && e.r === 5.5)).toBe(true);
    expect(SPORT_ICON_GLYPHS["tennis-racquet"].some((e) => e.k === "circle" && e.cut === true && e.r === 4)).toBe(true);
    expect(SPORT_ICON_GLYPHS["tennis-racquet"].some((e) => e.k === "circle" && e.r === 1.8)).toBe(true);
    expect(SPORT_ICON_GLYPHS["squash-racquet"].some((e) => e.k === "circle" && e.r === 1.8)).toBe(false);
    // Running: solid figure built from capsules (lines), not one outline path.
    expect(SPORT_ICON_GLYPHS.runner.filter((e) => e.k === "line").length).toBeGreaterThanOrEqual(7);
    // Hockey: solid hook band + ball.
    expect(SPORT_ICON_GLYPHS["hockey-stick"].some((e) => e.k === "path" && e.d.includes("Q19.2 21.2"))).toBe(true);
    expect(SPORT_ICON_GLYPHS["hockey-stick"].some((e) => e.k === "circle" && e.r === 1.6)).toBe(true);
  });

  it("ball glyphs keep their identity through negative space, not outlines", () => {
    // Basketball, volleyball, rattan and beach balls are all solid
    // discs — their seams are holes, so they stay distinguishable.
    for (const id of ["basketball", "volleyball", "rattan-ball", "beach-ball"]) {
      expect(SPORT_ICON_GLYPHS[id].some((e) => e.k === "circle" && e.r === 8.5)).toBe(true);
      expect(SPORT_ICON_GLYPHS[id].some((e) => e.cut === true)).toBe(true);
    }
    // 8-ball: two holes stacked as "8".
    expect(SPORT_ICON_GLYPHS["eight-ball"].filter((e) => e.k === "circle" && e.cut === true).length).toBe(2);
    // Pickleball: three perforation holes.
    expect(SPORT_ICON_GLYPHS["pickle-paddle"].filter((e) => e.k === "circle" && e.cut === true).length).toBe(3);
    // Target: ring hole + centre hole.
    expect(SPORT_ICON_GLYPHS.target.filter((e) => e.k === "circle" && e.cut === true).length).toBe(2);
    // Stopwatch: ring face (one hole).
    expect(SPORT_ICON_GLYPHS.stopwatch.filter((e) => e.k === "circle" && e.cut === true).length).toBe(1);
    // Medal fallback: solid disc, centre hole.
    expect(SPORT_ICON_GLYPHS.medal.some((e) => e.k === "circle" && e.r === 5.5)).toBe(true);
    expect(SPORT_ICON_GLYPHS.medal.some((e) => e.k === "circle" && e.cut === true && e.r === 1.5)).toBe(true);
  });
});

describe("v1.4.139 — capsulePath (filled line rendering)", () => {
  it("builds a closed capsule around a horizontal segment", () => {
    const d = capsulePath(0, 0, 10, 0);
    expect(d.startsWith("M 0 1.15")).toBe(true);
    expect(d.endsWith("Z")).toBe(true);
    expect(d).toContain("A 1.15 1.15");
    // Both end caps are semicircles of radius 1.15 around the
    // endpoints: right cap from (10, 1.15) to (10, -1.15), left cap
    // from (0, -1.15) back to (0, 1.15). (The geometric extent is
    // x -1.15..11.15 — the arc bulge — but the path data lists only
    // the cap endpoints and radii.)
    expect(d).toContain("L 10 1.15 A 1.15 1.15 0 0 1 10 -1.15");
    expect(d).toContain("L 0 -1.15 A 1.15 1.15 0 0 1 0 1.15");
    const nums = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    expect(Math.min(...nums)).toBe(-1.15);
    expect(Math.max(...nums)).toBe(10);
  });

  it("uses the default half-width and honours an override", () => {
    expect(SPORT_ICON_LINE_HALF_WIDTH).toBe(1.15);
    const thin = capsulePath(0, 0, 10, 0, 0.55);
    expect(thin).toContain("A 0.55 0.55");
    expect(thin.startsWith("M 0 0.55")).toBe(true);
  });

  it("a degenerate (zero-length) segment becomes a disc", () => {
    const d = capsulePath(12, 12, 12, 12);
    expect(d.startsWith("M 10.85 12")).toBe(true);
    expect(d).toContain("a 1.15 1.15");
    expect(d.endsWith("Z")).toBe(true);
  });
});

describe("v1.4.139 — SportIcon renders filled (no stroke anywhere)", () => {
  it("renders a filled svg: mask + currentColor rect, no stroke attribute", () => {
    for (const sport of ["Cricket", "Football", "Badminton", "Chess", "Tennis", "Running"]) {
      const html = renderToStaticMarkup(createElement(SportIcon, { name: sport }));
      expect(html).toContain("<svg");
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain('data-testid="hub-sport-icon"');
      expect(html).toContain('viewBox="0 0 24 24"');
      expect(html).toContain("<mask");
      expect(html).toContain('fill="currentColor"');
      expect(html).toContain('mask="url(#');
      expect(html.toLowerCase()).not.toContain("stroke");
      expect(html).not.toContain("stroke-width");
      expect(html).not.toContain("strokeWidth");
    }
  });

  it("renders the right glyph per sport (mask content differs)", () => {
    const cricket = renderToStaticMarkup(createElement(SportIcon, { name: "Cricket" }));
    expect(cricket).toContain("M15.5 2.5"); // cricket bat blade
    const badminton = renderToStaticMarkup(createElement(SportIcon, { name: "Badminton" }));
    expect(badminton).toContain("Q12 4.5"); // shuttlecock fan
    expect(badminton).not.toContain("M15.5 2.5");
    // Football's pentagon hole is a black mask shape.
    const football = renderToStaticMarkup(createElement(SportIcon, { name: "Football" }));
    expect(football).toContain("L15 10.7");
    expect(football).toContain('fill="#000"');
  });

  it("an unknown sport renders the medal fallback, still filled", () => {
    const unknown = renderToStaticMarkup(createElement(SportIcon, { name: "No Such Sport" }));
    expect(unknown).toContain("<svg");
    // The medal's outer circle (cx 12, cy 14.5, r 5.5) is unique to it.
    expect(unknown).toContain('cx="12" cy="14.5" r="5.5"');
    expect(unknown.toLowerCase()).not.toContain("stroke");
  });
});

describe("v1.4.139 — Event Status filter chip reads Ongoing, not Live", () => {
  it("the display mapping relabels Live to Ongoing and passes the rest through", () => {
    expect(hubStatusChipLabel("Live")).toBe("Ongoing");
    expect(hubStatusChipLabel("Upcoming")).toBe("Upcoming");
    expect(hubStatusChipLabel("Completed")).toBe("Completed");
    expect(hubStatusChipLabel("Not published")).toBe("Not published");
  });

  it("the internal status values are unchanged (Live stays Live)", () => {
    expect(HUB_STATUS_OPTIONS).toEqual([
      "Live",
      "Upcoming",
      "Completed",
      "Not published",
    ]);
  });

  it("the drawer chips read Ongoing / Upcoming / Completed / Not published", () => {
    const page = read("client/src/pages/events.tsx");
    // The EVENT STATUS chips render the display label, not the raw value.
    expect(page).toContain("hubStatusChipLabel(v)");
    // The chip labels, in order, are the mapped option labels.
    expect(HUB_STATUS_OPTIONS.map(hubStatusChipLabel)).toEqual([
      "Ongoing",
      "Upcoming",
      "Completed",
      "Not published",
    ]);
  });

  it("the active-filter chip reads Status: Ongoing when Live is selected", () => {
    const filters = { ...emptyHubFilters(), status: ["Live"] };
    const chips = hubFilterChips(filters);
    expect(chips).toEqual([
      {
        key: "status",
        label: "Status",
        value: "Live",
        display: "Ongoing",
      },
    ]);
  });

  it("all four status chips read with the Ongoing label", () => {
    const filters = {
      ...emptyHubFilters(),
      status: ["Live", "Upcoming", "Completed", "Not published"],
    };
    const chips = hubFilterChips(filters);
    expect(chips.map((c) => c.display)).toEqual([
      "Ongoing",
      "Upcoming",
      "Completed",
      "Not published",
    ]);
    // The raw values are still the internal statuses (removal works).
    expect(chips.map((c) => c.value)).toEqual([
      "Live",
      "Upcoming",
      "Completed",
      "Not published",
    ]);
  });
});
