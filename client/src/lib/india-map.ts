/**
 * India outline + geocoded city centres for the homepage On-now map.
 *
 * Ported verbatim from the v18 homepage preview (15 Nov 2026). The outline
 * is projected from real boundary coordinates into a 100x100 space
 * (stylised, no state borders); the city centres are geocoded (15 Nov 2026),
 * city-level approximate, keyed by the city names used in the directory.
 * Pins are city-level approximate — the map legend says so.
 */

/** India outline, projected from real boundary coordinates (stylised, no state borders). */
export const INDIA_MAP_PATH =
  "M2.2 43.1 L4.6 40.3 L7.9 36.3 L8.5 32.2 L6.9 28.4 L11.1 23.8 L16.7 20.3 L21.0 15.6 L23.9 10.9 L27.5 9.1 L31.1 6.2 L35.4 5.3 L38.0 9.7 L40.7 13.7 L42.0 16.3 L44.3 20.6 L42.3 23.1 L47.2 25.3 L50.8 26.9 L54.1 28.4 L58.0 30.0 L61.3 31.6 L64.3 32.8 L67.2 31.9 L68.5 34.1 L70.5 33.4 L72.8 35.0 L76.7 33.8 L79.7 31.6 L81.6 30.0 L85.6 28.7 L90.2 25.6 L94.1 25.3 L97.0 28.7 L98.0 30.3 L94.4 33.1 L90.8 36.6 L89.2 40.6 L87.9 42.5 L86.6 45.6 L83.6 48.1 L81.3 48.8 L80.0 50.3 L77.0 47.5 L72.5 48.4 L70.5 49.1 L67.5 49.4 L63.9 49.7 L62.0 54.4 L57.0 57.8 L54.1 60.0 L48.5 65.6 L45.2 67.5 L43.6 70.3 L42.0 75.3 L41.3 78.8 L40.7 81.9 L40.0 84.7 L38.4 85.3 L37.0 87.5 L34.8 88.8 L32.8 91.9 L31.1 90.9 L28.9 86.2 L27.2 82.8 L25.6 80.0 L23.9 75.6 L22.6 70.6 L20.3 67.5 L18.7 64.1 L18.0 59.1 L17.7 55.9 L17.0 53.4 L17.4 50.0 L15.7 47.2 L13.4 45.9 L9.2 46.6 L7.2 47.5 L4.6 45.6 Z";

/**
 * Geocoded city centres (15 Nov 2026; Vadodara, Durg, Lucknow and
 * Guwahati added 24 Nov 2026; Sangrur, Faridkot, Gandhinagar, Amritsar,
 * Chikkamagaluru, Kolkata, Varanasi and Hyderabad added 25 Nov 2026,
 * v1.4.118 — the eight cities that go on-now 25–30 Nov 2026, Wikipedia-
 * verified coordinates) for the on-now map pins.
 * [latitude, longitude] — keyed by the city names used in the directory.
 */
export const CITY_COORDS: Record<string, [number, number]> = {
  Ahmedabad: [23.01361, 72.62461],
  Shillong: [25.60099, 91.89433],
  Bhopal: [23.26473, 77.40524],
  Bengaluru: [12.978, 77.63986],
  Kalyani: [22.98147, 88.44923],
  Gangtok: [27.32883, 88.61244],
  Panaji: [15.45706, 73.81341],
  Mumbai: [19.21684, 72.86973],
  Bhubaneswar: [20.32151, 85.82103],
  Ranchi: [23.37785, 85.32772],
  Chandigarh: [30.70333, 76.78932],
  Pune: [18.55948, 73.89534],
  Thiruvananthapuram: [8.53582, 76.97849],
  Vadodara: [22.3072, 73.1812],
  Durg: [21.1904, 81.2849],
  Lucknow: [26.8467, 80.9462],
  Guwahati: [26.1445, 91.7362],
  Sangrur: [30.2506, 75.8442],
  Faridkot: [30.674, 74.7558],
  Gandhinagar: [23.223, 72.65],
  Amritsar: [31.64, 74.86],
  Chikkamagaluru: [13.3252, 75.7924],
  Kolkata: [22.5675, 88.37],
  Varanasi: [25.3189, 83.0128],
  Hyderabad: [17.3617, 78.4747],
  // City centres only. English Wikipedia coordinates checked on 16 Dec 2026.
  Darbhanga: [26.17, 85.9],
  Begusarai: [25.42, 86.13],
  Madhubani: [26.35194, 86.07194], // Madhubani, Bihar
  Patna: [25.5939, 85.1375], // Same as STATE_CAPITAL_COORDS.Bihar
  Rajgir: [25.03, 85.42],
};

/**
 * State/UT capital coordinates (v1.4.129) — the tier-3b fallback for the
 * Events Hub map. Each entry is the Wikipedia primary coordinate for the
 * capital city, verified via the Wikipedia API on 26 Nov 2026 and rounded
 * to 4 decimals as shown. Haryana's capital Chandigarh reuses the
 * verified CITY_COORDS entry above. Chungcheong (South Korea) is
 * DELIBERATELY absent — it is not in India and must never be plotted.
 * [latitude, longitude] — keyed by the state names used in the directory.
 */
export const STATE_CAPITAL_COORDS: Record<string, [number, number]> = {
  "Tamil Nadu": [13.0825, 80.275], // Chennai
  "Delhi": [28.6139, 77.2089], // New Delhi
  "Haryana": [30.70333, 76.78932], // Chandigarh (CITY_COORDS entry)
  "Rajasthan": [26.915, 75.82], // Jaipur
  "Andhra Pradesh": [16.5131, 80.5165], // Amaravati (primary coordinate)
  "Uttarakhand": [30.345, 78.029], // Dehradun
  "Puducherry": [11.934, 79.829], // Pondicherry
  "Himachal Pradesh": [31.1033, 77.1722], // Shimla
  "Jammu and Kashmir": [34.09, 74.79], // Srinagar
  "Bihar": [25.5939, 85.1375], // Patna
  "Ladakh": [34.1529, 77.5773], // Leh
  "Andaman and Nicobar Islands": [11.6683, 92.7378], // Port Blair
  "Manipur": [24.8074, 93.9384], // Imphal
  "Arunachal Pradesh": [27.1, 93.62], // Itanagar
  "Nagaland": [25.67, 94.1], // Kohima
  "Dadra and Nagar Haveli and Daman and Diu": [20.41, 72.89], // Daman district
  "Lakshadweep": [10.57, 72.64], // Kavaratti
  "Mizoram": [23.733, 92.718], // Aizawl
  "Tripura": [23.8314, 91.2869], // Agartala
};

/** Pins project with the same equirectangular mapping as the outline:
 *  lng 67.5–98 → x 0–100, lat 37.5–5.5 → y 0–100. */
export function projXY(lng: number, lat: number): [number, number] {
  return [((lng - 67.5) / 30.5) * 100, ((37.5 - lat) / 32) * 100];
}

/** Label placement overrides where the default right-hand label would collide. */
export const PIN_LABEL_LEFT: Record<string, boolean> = {
  Mumbai: true,
  Ahmedabad: true,
  Panaji: true,
};

/** Label placement for a map pin (v1.4.18).
 * Labels are 3.1px Barlow 600 in a 100x100 viewBox, ~1.8 units per
 * character. The default side is right of the pin (PIN_LABEL_LEFT
 * overrides to the left); a label that would cross the viewBox edge
 * flips to the side that fits — Ahmedabad (x 16.8) used to clip to
 * "hmedabad" on the left. Returns { left, tx }: the anchor side and
 * the label's x. */
export function placeMapLabel(name: string, x: number): { left: boolean; tx: number } {
  const LABEL_W = name.length * 1.8;
  let left = !!PIN_LABEL_LEFT[name];
  if (left && x - 2.6 - LABEL_W < 0.5) left = false;
  if (!left && x + 2.6 + LABEL_W > 99.5) left = true;
  return { left, tx: left ? x - 2.6 : x + 2.6 };
}

/** Width estimate (px) of a homepage Leaflet on-now label pill (v1.4.119):
 * 11px Barlow 800 at ~7px per character, plus 9px pill padding on each
 * side and 2px for the border. Deliberately a slight overestimate, so a
 * label never clips its marker box and the side decision below never
 * thinks a label is narrower than it renders. */
export function onnowLabelWidth(name: string): number {
  return Math.ceil(name.length * 7 + 20);
}

/** Label placement for a homepage Leaflet on-now pin (v1.4.119).
 * Labels are white pills beside/above/below the green pin; at the
 * whole-India zoom neighbouring pins sit ~35–60px apart, so a
 * right-hand label can run into the next pin (Ranchi → Kalyani) and a
 * left/right-only choice cannot place Bhopal at all on 25 Nov 2026
 * (its right label covers Ranchi's pin, its left label covers
 * Vadodara's pin and label, its centred above/below labels clip
 * Lucknow's / Vadodara's pins). Eight candidate positions per label —
 * right, left, above, below, and the four diagonals — tried in that
 * order, greedy left-to-right: the first candidate that clips no map
 * edge, covers no pin and overlaps no already-placed label wins; if
 * none is clean, the least-overlapping one is kept. `pins` are
 * container points (latLngToContainerPoint) with estimated label
 * widths; returns the placement per pin, in input order. */
export type OnnowLabelPlacement =
  | "right"
  | "left"
  | "above"
  | "below"
  | "above-right"
  | "above-left"
  | "below-right"
  | "below-left";

const ONNOW_PIN_HALF = 22; // .pv-pin-onnow is 44x44
const ONNOW_LABEL_GAP = 4; // pill sits 4px clear of the pin
const ONNOW_LABEL_H = 20; // 11px text + 3px padding top/bottom, rounded
const ONNOW_LABEL_EDGE = 8; // pill never touches the map edge

/** Screen rect of a label pill for a pin centre (x, y) on `placement`.
 * The single source of truth for the rect — the decision function, the
 * marker box and the tests all read it from here. */
export function onnowLabelRect(
  placement: OnnowLabelPlacement,
  x: number,
  y: number,
  labelW: number,
): { l: number; r: number; t: number; b: number } {
  const h = ONNOW_LABEL_H / 2;
  switch (placement) {
    case "right":
      return { l: x + ONNOW_PIN_HALF + ONNOW_LABEL_GAP, r: x + ONNOW_PIN_HALF + ONNOW_LABEL_GAP + labelW, t: y - h, b: y + h };
    case "left":
      return { l: x - ONNOW_PIN_HALF - ONNOW_LABEL_GAP - labelW, r: x - ONNOW_PIN_HALF - ONNOW_LABEL_GAP, t: y - h, b: y + h };
    case "above":
      return { l: x - labelW / 2, r: x + labelW / 2, t: y - ONNOW_PIN_HALF - ONNOW_LABEL_GAP - ONNOW_LABEL_H, b: y - ONNOW_PIN_HALF - ONNOW_LABEL_GAP };
    case "below":
      return { l: x - labelW / 2, r: x + labelW / 2, t: y + ONNOW_PIN_HALF + ONNOW_LABEL_GAP, b: y + ONNOW_PIN_HALF + ONNOW_LABEL_GAP + ONNOW_LABEL_H };
    case "above-right":
      return { l: x + ONNOW_LABEL_GAP, r: x + ONNOW_LABEL_GAP + labelW, t: y - ONNOW_PIN_HALF - ONNOW_LABEL_GAP - ONNOW_LABEL_H, b: y - ONNOW_PIN_HALF - ONNOW_LABEL_GAP };
    case "above-left":
      return { l: x - ONNOW_LABEL_GAP - labelW, r: x - ONNOW_LABEL_GAP, t: y - ONNOW_PIN_HALF - ONNOW_LABEL_GAP - ONNOW_LABEL_H, b: y - ONNOW_PIN_HALF - ONNOW_LABEL_GAP };
    case "below-right":
      return { l: x + ONNOW_LABEL_GAP, r: x + ONNOW_LABEL_GAP + labelW, t: y + ONNOW_PIN_HALF + ONNOW_LABEL_GAP, b: y + ONNOW_PIN_HALF + ONNOW_LABEL_GAP + ONNOW_LABEL_H };
    case "below-left":
      return { l: x - ONNOW_LABEL_GAP - labelW, r: x - ONNOW_LABEL_GAP, t: y + ONNOW_PIN_HALF + ONNOW_LABEL_GAP, b: y + ONNOW_PIN_HALF + ONNOW_LABEL_GAP + ONNOW_LABEL_H };
  }
}

const ONNOW_PLACEMENTS: OnnowLabelPlacement[] = [
  "right",
  "left",
  "above",
  "below",
  "above-right",
  "above-left",
  "below-right",
  "below-left",
];

export function decideOnnowLabelPlacements(
  pins: { x: number; y: number; labelW: number }[],
  mapWidth: number,
  mapHeight: number,
): OnnowLabelPlacement[] {
  type Rect = { l: number; r: number; t: number; b: number };
  const pinRect = (i: number): Rect => {
    const p = pins[i];
    return { l: p.x - ONNOW_PIN_HALF, r: p.x + ONNOW_PIN_HALF, t: p.y - ONNOW_PIN_HALF, b: p.y + ONNOW_PIN_HALF };
  };
  const overlaps = (a: Rect, b: Rect): boolean =>
    a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  const n = pins.length;
  const out: OnnowLabelPlacement[] = new Array(n).fill("right");
  const pinRects = pins.map((_, i) => pinRect(i));
  const placed: Rect[] = [];
  const order = pins.map((_, i) => i).sort((a, b) => pins[a].x - pins[b].x);
  for (const i of order) {
    const p = pins[i];
    let chosen: OnnowLabelPlacement | null = null;
    for (const s of ONNOW_PLACEMENTS) {
      const r = onnowLabelRect(s, p.x, p.y, p.labelW);
      if (r.l < ONNOW_LABEL_EDGE || r.r > mapWidth - ONNOW_LABEL_EDGE) continue;
      if (r.t < ONNOW_LABEL_EDGE || r.b > mapHeight - ONNOW_LABEL_EDGE) continue;
      if (pinRects.some((q, j) => j !== i && overlaps(r, q))) continue;
      if (placed.some((q) => overlaps(r, q))) continue;
      chosen = s;
      placed.push(r);
      break;
    }
    if (chosen) {
      out[i] = chosen;
      continue;
    }
    // No clean spot — keep whichever placement overlaps least (a label
    // over a pin's ring edge beats a label clipped off the map).
    let best: OnnowLabelPlacement = "right";
    let bestScore = Infinity;
    for (const s of ONNOW_PLACEMENTS) {
      const r = onnowLabelRect(s, p.x, p.y, p.labelW);
      const score =
        (r.l < ONNOW_LABEL_EDGE ? 10 : 0) +
        (r.r > mapWidth - ONNOW_LABEL_EDGE ? 10 : 0) +
        (r.t < ONNOW_LABEL_EDGE ? 10 : 0) +
        (r.b > mapHeight - ONNOW_LABEL_EDGE ? 10 : 0) +
        pinRects.filter((q, j) => j !== i && overlaps(r, q)).length +
        placed.filter((q) => overlaps(r, q)).length;
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    out[i] = best;
    placed.push(onnowLabelRect(best, p.x, p.y, p.labelW));
  }
  return out;
}

/** Marker box for a placed label (v1.4.119): the Leaflet divIcon size,
 * the pin div's offset inside it, and the icon anchor (the pin centre
 * in wrapper coords, so the pin never misplaces when the label-width
 * estimate is off). The wrapper is exactly pin + label — no transparent
 * slack that could eat a neighbour's clicks. */
export function onnowMarkerBox(
  placement: OnnowLabelPlacement,
  labelW: number,
): { w: number; h: number; pinLeft: number; pinTop: number; anchorX: number; anchorY: number } {
  const wide = Math.max(44, labelW);
  switch (placement) {
    case "right":
      return { w: 48 + labelW, h: 44, pinLeft: 0, pinTop: 0, anchorX: 22, anchorY: 22 };
    case "left":
      return { w: 48 + labelW, h: 44, pinLeft: labelW + 4, pinTop: 0, anchorX: labelW + 26, anchorY: 22 };
    case "above":
      return { w: wide, h: 68, pinLeft: (wide - 44) / 2, pinTop: 24, anchorX: wide / 2, anchorY: 46 };
    case "below":
      return { w: wide, h: 68, pinLeft: (wide - 44) / 2, pinTop: 0, anchorX: wide / 2, anchorY: 22 };
    case "above-right":
      return { w: 26 + labelW, h: 68, pinLeft: 0, pinTop: 24, anchorX: 22, anchorY: 46 };
    case "above-left":
      return { w: 26 + labelW, h: 68, pinLeft: labelW - 18, pinTop: 24, anchorX: labelW + 4, anchorY: 46 };
    case "below-right":
      return { w: 26 + labelW, h: 68, pinLeft: 0, pinTop: 0, anchorX: 22, anchorY: 22 };
    case "below-left":
      return { w: 26 + labelW, h: 68, pinLeft: labelW - 18, pinTop: 0, anchorX: labelW + 4, anchorY: 22 };
  }
}
