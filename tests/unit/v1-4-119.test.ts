/**
 * v1.4.119 — city-name labels on the homepage Leaflet on-now pins
 * (Aman, 25 Nov 2026, reacting to the v1.4.118 screenshot: "homepage
 * map does not look like actual map like events page").
 *
 * The tiles + whole-India view were already right — the remaining
 * difference was the pins: the events page pills name the city
 * ("Bengaluru 96 +33"), while the homepage Leaflet pins were bare
 * green dots (the city name only in the marker title and the click
 * popup; the SVG fallback does show the names). Each homepage Leaflet
 * pin now carries its city name in a small white pill echoing the
 * events pills' treatment — city name only, no counts (the legend
 * already says these are the on-now cities). The green pin + rings
 * are unchanged. Labels get one of eight placements (right, left,
 * above, below, four diagonals), decided greedily from the settled
 * screen positions: at the whole-India zoom the 25 Nov pins form a
 * dense northern band (Ranchi–Kalyani 35px apart at 1440), and a
 * left/right-only choice cannot place Bhopal at all — its right label
 * covers Ranchi's pin, its left label covers Vadodara's pin and
 * label, its centred above/below labels clip Lucknow's / Vadodara's
 * pins. The eight-position search places all seven cleanly at 1440
 * and 390 (Ranchi below-left, Kalyani right, Bhopal above-left).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  decideOnnowLabelPlacements,
  onnowLabelRect,
  onnowLabelWidth,
  onnowMarkerBox,
} from "../../client/src/lib/india-map";
import type { OnnowLabelPlacement } from "../../client/src/lib/india-map";

const ROOT = path.resolve(__dirname, "..", "..");

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf-8");
}

describe("v1.4.119 — label width estimate", () => {
  it("grows with the name and stays above a tight text measure", () => {
    expect(onnowLabelWidth("Ranchi")).toBe(6 * 7 + 20);
    expect(onnowLabelWidth("Chikkamagaluru")).toBe(14 * 7 + 20);
    expect(onnowLabelWidth("Chikkamagaluru")).toBeGreaterThan(onnowLabelWidth("Ranchi"));
  });
});

describe("v1.4.119 — label placement decision", () => {
  // Real measured geometry: container points of the 25 Nov 2026 on-now
  // pins at the whole-India fit, from the smoke run (map 562x459 at
  // 1440, 356x320 at 390). Label widths are the estimates the code
  // uses, so the property below is the code's own guarantee, not a
  // re-derivation from screenshots.
  const CITIES_1440: { name: string; x: number; y: number }[] = [
    { name: "Vadodara", x: 172, y: 243 },
    { name: "Sangrur", x: 202, y: 142 },
    { name: "Bhopal", x: 220, y: 231 },
    { name: "Lucknow", x: 260, y: 186 },
    { name: "Ranchi", x: 310, y: 229 },
    { name: "Kalyani", x: 345, y: 234 },
    { name: "Guwahati", x: 383, y: 195 },
  ];
  const CITIES_390: { name: string; x: number; y: number }[] = [
    { name: "Vadodara", x: 69, y: 173 },
    { name: "Sangrur", x: 99, y: 72 },
    { name: "Bhopal", x: 117, y: 161 },
    { name: "Lucknow", x: 157, y: 116 },
    { name: "Ranchi", x: 207, y: 159 },
    { name: "Kalyani", x: 242, y: 164 },
    { name: "Guwahati", x: 280, y: 125 },
  ];

  function assertClean(
    cities: { name: string; x: number; y: number }[],
    mapW: number,
    mapH: number,
  ): OnnowLabelPlacement[] {
    const pins = cities.map((c) => ({ x: c.x, y: c.y, labelW: onnowLabelWidth(c.name) }));
    const placements = decideOnnowLabelPlacements(pins, mapW, mapH);
    const overlaps = (a: ReturnType<typeof onnowLabelRect>, b: ReturnType<typeof onnowLabelRect>) =>
      a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    const labels = pins.map((p, i) => onnowLabelRect(placements[i], p.x, p.y, p.labelW));
    for (let i = 0; i < pins.length; i++) {
      expect(labels[i].l).toBeGreaterThanOrEqual(0);
      expect(labels[i].r).toBeLessThanOrEqual(mapW);
      expect(labels[i].t).toBeGreaterThanOrEqual(0);
      expect(labels[i].b).toBeLessThanOrEqual(mapH);
      const pin = { l: pins[i].x - 22, r: pins[i].x + 22, t: pins[i].y - 22, b: pins[i].y + 22 };
      for (let j = 0; j < pins.length; j++) {
        if (i !== j) {
          const otherPin = { l: pins[j].x - 22, r: pins[j].x + 22, t: pins[j].y - 22, b: pins[j].y + 22 };
          expect(overlaps(labels[i], otherPin)).toBe(false);
        }
        if (j > i) expect(overlaps(labels[i], labels[j])).toBe(false);
      }
    }
    return placements;
  }

  it("places all seven labels cleanly at 1440", () => {
    const placements = assertClean(CITIES_1440, 562, 459);
    // Ranchi must not sit right of its pin — that is the Kalyani
    // collision the left/right-only model shipped.
    expect(placements[CITIES_1440.findIndex((c) => c.name === "Ranchi")]).not.toBe("right");
    expect(placements[CITIES_1440.findIndex((c) => c.name === "Kalyani")]).toBe("right");
  });

  it("places all seven labels cleanly at 390", () => {
    const placements = assertClean(CITIES_390, 356, 320);
    expect(placements[CITIES_390.findIndex((c) => c.name === "Ranchi")]).not.toBe("right");
  });

  it("flips a label left when it would clip the map's right edge", () => {
    const pins = [{ x: 860, y: 200, labelW: onnowLabelWidth("Ranchi") }];
    expect(decideOnnowLabelPlacements(pins, 900, 500)).toEqual(["left"]);
  });

  it("keeps a label right when the left side would clip", () => {
    const pins = [{ x: 30, y: 200, labelW: onnowLabelWidth("Ranchi") }];
    expect(decideOnnowLabelPlacements(pins, 900, 500)).toEqual(["right"]);
  });

  it("keeps well-spaced pins on the right", () => {
    const pins = [
      { x: 100, y: 100, labelW: onnowLabelWidth("Bhopal") },
      { x: 400, y: 300, labelW: onnowLabelWidth("Lucknow") },
      { x: 700, y: 150, labelW: onnowLabelWidth("Guwahati") },
    ];
    expect(decideOnnowLabelPlacements(pins, 900, 500)).toEqual(["right", "right", "right"]);
  });
});

describe("v1.4.119 — marker box geometry", () => {
  it("anchors side labels on the pin centre", () => {
    expect(onnowMarkerBox("right", 62)).toEqual({ w: 110, h: 44, pinLeft: 0, pinTop: 0, anchorX: 22, anchorY: 22 });
    expect(onnowMarkerBox("left", 62)).toEqual({ w: 110, h: 44, pinLeft: 66, pinTop: 0, anchorX: 88, anchorY: 22 });
  });

  it("anchors above/below labels on the pin centre", () => {
    expect(onnowMarkerBox("above", 62)).toEqual({ w: 62, h: 68, pinLeft: 9, pinTop: 24, anchorX: 31, anchorY: 46 });
    expect(onnowMarkerBox("below", 62)).toEqual({ w: 62, h: 68, pinLeft: 9, pinTop: 0, anchorX: 31, anchorY: 22 });
    expect(onnowMarkerBox("above-left", 62)).toEqual({ w: 88, h: 68, pinLeft: 44, pinTop: 24, anchorX: 66, anchorY: 46 });
    expect(onnowMarkerBox("below-right", 62)).toEqual({ w: 88, h: 68, pinLeft: 0, pinTop: 0, anchorX: 22, anchorY: 22 });
  });

  it("the pin div always sits inside its box", () => {
    const placements: OnnowLabelPlacement[] = [
      "right",
      "left",
      "above",
      "below",
      "above-right",
      "above-left",
      "below-right",
      "below-left",
    ];
    for (const p of placements) {
      for (const w of [41, 62, 118]) {
        const b = onnowMarkerBox(p, w);
        expect(b.pinLeft).toBeGreaterThanOrEqual(0);
        expect(b.pinTop).toBeGreaterThanOrEqual(0);
        expect(b.pinLeft + 44).toBeLessThanOrEqual(b.w);
        expect(b.pinTop + 44).toBeLessThanOrEqual(b.h);
        expect(b.anchorX).toBe(b.pinLeft + 22);
        expect(b.anchorY).toBe(b.pinTop + 22);
      }
    }
  });
});

describe("v1.4.119 — the Leaflet marker carries a city-name pill", () => {
  const home = read("client/src/pages/home.tsx");

  it("the marker HTML includes a white-pill label with the city name", () => {
    expect(home).toContain("pv-pin-label");
    expect(home).toContain("pv-pin-label--${placement}");
    expect(home).toContain("${escHtml(c.name)}</span></div>");
  });

  it("the label is city-name-only: no count inside it", () => {
    const line = home.split("\n").find((l) => l.includes("pv-pin-label"));
    expect(line).toBeDefined();
    expect(line!).not.toMatch(/count/i);
    expect(line!).not.toContain("${count}");
  });

  it("the label is aria-hidden — the marker title already names the city", () => {
    const line = home.split("\n").find((l) => l.includes("pv-pin-label"));
    expect(line).toContain('aria-hidden="true"');
  });

  it("the green pin keeps its core and label, rings removed (v1.4.186 §11)", () => {
    expect(home).toContain("pv-pin-onnow");
    // The pulsing rings are gone by design in 186 §11 — the pin is a
    // static marker now.
    expect(home).not.toContain("pv-pin-ring");
    expect(home).toContain("pv-pin-core");
    expect(home).toContain("pv-pin-dot");
  });

  it("the marker box comes from onnowMarkerBox, anchored on the pin centre", () => {
    expect(home).toContain("decideOnnowLabelPlacements");
    expect(home).toContain("onnowLabelWidth(c.name)");
    expect(home).toContain("onnowMarkerBox(placement, w)");
    expect(home).toContain("iconSize: [box.w, box.h]");
    expect(home).toContain("iconAnchor: [box.anchorX, box.anchorY]");
  });

  it("the view is settled before the placements are read", () => {
    // fitBounds (animate: false) must come before
    // decideOnnowLabelPlacements in the pins effect — a placement read
    // off a pre-fit view would be stale.
    const fitAt = home.indexOf("map.fitBounds(Lmod.latLngBounds(INDIA_BOUNDS)");
    const decideAt = home.indexOf("decideOnnowLabelPlacements(");
    expect(fitAt).toBeGreaterThan(0);
    expect(decideAt).toBeGreaterThan(fitAt);
    expect(home).toContain("animate: false");
  });

  it("the whole-India fit is still the view (v1.4.118 behaviour kept)", () => {
    expect(home).toContain("map.fitBounds(Lmod.latLngBounds(INDIA_BOUNDS)");
    expect(home).not.toContain("fitBounds(Lmod.latLngBounds(cities.map");
  });
});

describe("v1.4.119 — the label pill styling", () => {
  const css = read("client/src/mi-home-v18.css");

  it("echoes the events pills: white, blurred, dark ink, 11px/800", () => {
    expect(css).toContain(".pv-pin-label");
    expect(css).toContain("background:rgba(255,255,255,.95)");
    expect(css).toContain("border-radius:9999px");
    expect(css).toContain("font-size:11px;font-weight:800");
    expect(css).toContain("color:var(--mi-ink)");
  });

  it("defines all eight placements", () => {
    for (const p of ["right", "left", "above", "below", "above-right", "above-left", "below-right", "below-left"]) {
      expect(css).toContain(`.pv-pin-label--${p}`);
    }
  });

  it("is scoped to the homepage map only, so the events pins stay bare", () => {
    expect(css).toContain(".mi-home-v18 #onnow-map .pv-pin-label");
    // No bare #onnow-map rule (a rule starting at a line start with
    // #onnow-map would leak the label styling outside .mi-home-v18).
    expect(css).not.toMatch(/^#onnow-map \.pv-pin-label/m);
    expect(css).not.toMatch(/^\.pv-pin-label\{/m);
  });
});

describe("v1.4.119 — PATCH_NOTES stays cumulative", () => {
  const notes = read("PATCH_NOTES.md");

  it("holds the v1.4.119 section and the full history", () => {
    // v1.4.120 prepends its own header, so the v1.4.119 header no
    // longer sits at the top of the file — it must still be present
    // (the top-header assertion lives in the newest version's test).
    expect(notes).toContain("# PATCH NOTES — v1.4.119 (on v1.4.118)");
    expect(notes.split("\n").length).toBeGreaterThan(5682);
    expect(notes).toContain("v1.4.118");
    expect(notes).toContain("v1.4.98");
  });
});
