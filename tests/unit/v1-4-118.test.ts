/**
 * v1.4.118 — broken maps on the homepage and the events page
 * (Aman reported, 25 Nov 2026, iPad photos from the live v1.4.116 site;
 * both faults reproduced on the v1.4.117 build).
 *
 * Fix A — events map (critical): a JSX comment `{/* ... *\/}` sat INSIDE
 * the `pillHtml` template literal in
 * client/src/components/events/events-map.tsx, so the literal text
 * rendered inside every density cluster pill (9 times on the page at
 * 1280 and 1024). The note moved to a real JS comment above the
 * function; pill styling is unchanged.
 * Fix B — homepage map pins: CITY_COORDS lacked the 8 cities that go
 * on-now 25–30 Nov 2026 (Sangrur, Faridkot, Gandhinagar, Amritsar,
 * Chikkamagaluru, Kolkata, Varanasi, Hyderabad), Wikipedia-verified
 * coordinates, so their pins were missing and the legend reported
 * "no map coordinates yet".
 * Fix C — three wrong event coordinates in
 * server/data/verified-events-2026.json: v-232 Ranchi, v-294 Bengaluru,
 * v-092 Hyderabad. The shipped data.db carries no v-xxx rows (68 seed
 * rows only), so data.db is untouched — the live DB picks the JSON fix
 * up when both imports re-run at deploy.
 * Restyle — homepage map now looks like the /events map and is zoomed
 * to India: HomeMap fits fixed India bounds instead of the on-now
 * cities' bounding box (a northern crop), and starts at the events
 * map's centre [22.5, 79.0] / zoom 4.8. Tiles (Esri), pins
 * (pv-pin-onnow) and the shell/legend were already the events map's,
 * so only the view changes — not the map's data or legend.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CITY_COORDS, placeMapLabel, projXY } from "../../client/src/lib/india-map";

const ROOT = path.resolve(__dirname, "..", "..");

const ADDED_25_NOV_2026: Record<string, [number, number]> = {
  Sangrur: [30.2506, 75.8442],
  Faridkot: [30.674, 74.7558],
  Gandhinagar: [23.223, 72.65],
  Amritsar: [31.64, 74.86],
  Chikkamagaluru: [13.3252, 75.7924],
  Kolkata: [22.5675, 88.37],
  Varanasi: [25.3189, 83.0128],
  Hyderabad: [17.3617, 78.4747],
};

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf-8");
}

describe("v1.4.118 Fix A — no leaked comment in the cluster pills", () => {
  // The pill HTML is exactly the pillHtml definition: from its `const`
  // to the next export. The moved JS comment sits ABOVE the const, so
  // it is outside this slice — the slice must hold no JSX comment and
  // no trace of the contrast note at all.
  const src = read("client/src/components/events/events-map.tsx");
  const pill = src.slice(src.indexOf("const pillHtml"), src.indexOf("export function EventsMap"));

  it("the pillHtml template literal contains no JSX comment", () => {
    expect(pill.length).toBeGreaterThan(0);
    expect(pill).not.toContain("{/*");
    expect(pill).not.toContain("*/}");
  });

  it("the pillHtml template literal contains no trace of the contrast note", () => {
    expect(pill).not.toContain("contrast");
    expect(pill).not.toContain("3.58:1");
    expect(pill).not.toContain("5.18:1");
  });

  it("the contrast note survives as a real JS comment above the function", () => {
    expect(src).toContain("// v1.4.116 (contrast): the cluster count was white on --mi-saffron-ui");
  });

  it("the pill styling is unchanged", () => {
    expect(pill).toContain("background-color: rgba(255, 255, 255, 0.95)");
    expect(pill).toContain("background-color: var(--mi-saffron-text)");
    expect(pill).toContain("width: 7px; height: 7px; border-radius: 50%; background-color: var(--mi-saffron-ui)");
    expect(pill).toContain("${esc(city)}");
    expect(pill).toContain("${count}");
  });

  it("no {/* sits inside any backtick template literal anywhere in client/src", () => {
    const srcDir = path.join(ROOT, "client/src");
    const bad: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) {
          const parts = fs.readFileSync(full, "utf-8").split("`");
          for (let i = 1; i < parts.length; i += 2) {
            if (parts[i].includes("{/*")) bad.push(`${path.relative(ROOT, full)}: ${parts[i].trim().slice(0, 80)}`);
          }
        }
      }
    };
    walk(srcDir);
    expect(bad).toEqual([]);
  });
});

describe("v1.4.118 Fix B — the eight on-now cities are in the lookup", () => {
  it("all eight cities are present with the given coordinates", () => {
    for (const [city, [lat, lng]] of Object.entries(ADDED_25_NOV_2026)) {
      expect(CITY_COORDS[city], city).toEqual([lat, lng]);
    }
  });

  it("the lookup now holds 25 cities", () => {
    expect(Object.keys(CITY_COORDS)).toHaveLength(25);
  });

  it("all seven cities with an event under way on 25 Nov 2026 are in the lookup", () => {
    for (const city of ["Kalyani", "Ranchi", "Bhopal", "Vadodara", "Lucknow", "Guwahati", "Sangrur"]) {
      expect(CITY_COORDS[city], city).toBeDefined();
    }
  });

  it("the eight new labels stay inside the map viewBox", () => {
    for (const [name, [lat, lng]] of Object.entries(ADDED_25_NOV_2026)) {
      const [x] = projXY(lng, lat);
      const { left, tx } = placeMapLabel(name, x);
      const w = name.length * 1.8;
      const start = left ? tx - w : tx;
      const end = left ? tx : tx + w;
      expect(start, `${name} left edge`).toBeGreaterThanOrEqual(0);
      expect(end, `${name} right edge`).toBeLessThanOrEqual(100);
    }
  });
});

describe("v1.4.118 Fix C — the three corrected event coordinates", () => {
  const rows = JSON.parse(read("server/data/verified-events-2026.json")) as Array<{
    event_id: string;
    city: string;
    latitude: number;
    longitude: number;
  }>;
  const byId = new Map(rows.map((r) => [r.event_id, r]));

  it("the file still holds 479 rows — nothing added or dropped", () => {
    expect(rows).toHaveLength(479);
  });

  it("v-232 Ranchi, v-294 Bengaluru and v-092 Hyderabad plot in the right places", () => {
    expect([byId.get("v-232")!.city, byId.get("v-232")!.latitude, byId.get("v-232")!.longitude]).toEqual([
      "Ranchi",
      23.36,
      85.33,
    ]);
    expect([byId.get("v-294")!.city, byId.get("v-294")!.latitude, byId.get("v-294")!.longitude]).toEqual([
      "Bengaluru",
      12.9789,
      77.5917,
    ]);
    expect([byId.get("v-092")!.city, byId.get("v-092")!.latitude, byId.get("v-092")!.longitude]).toEqual([
      "Hyderabad",
      17.3617,
      78.4747,
    ]);
  });

  it("none of the three wrong coordinates survives anywhere in the file", () => {
    expect(read("server/data/verified-events-2026.json")).not.toContain('"latitude": 25.795');
    expect(read("server/data/verified-events-2026.json")).not.toContain('"longitude": 93.754');
    expect(read("server/data/verified-events-2026.json")).not.toContain('"latitude": 30.752');
    expect(read("server/data/verified-events-2026.json")).not.toContain('"longitude": 76.786');
  });
});

describe("v1.4.118 restyle — homepage map fits India like the events map", () => {
  const home = read("client/src/pages/home.tsx");
  const homeMap = home.slice(home.indexOf("function HomeMap"), home.indexOf("function EventCentre"));

  it("HomeMap fits fixed India bounds, not the on-now cities' box", () => {
    // The bounds const sits just above HomeMap, so it is pinned against
    // the whole file; the view calls sit inside HomeMap itself.
    expect(home).toContain("const INDIA_BOUNDS");
    expect(home).toContain("[8.0, 68.0]");
    expect(home).toContain("[37.0, 97.5]");
    expect(homeMap).toContain("map.fitBounds(Lmod.latLngBounds(INDIA_BOUNDS)");
    expect(homeMap).not.toContain("fitBounds(Lmod.latLngBounds(cities.map");
    expect(homeMap).not.toContain("setView([cities[0].lat, cities[0].lng], 6)");
  });

  it("HomeMap starts at the events map's centre and zoom", () => {
    expect(homeMap).toContain("center: [22.5, 79.0]");
    expect(homeMap).toContain("zoom: 4.8");
  });

  it("tiles, pins and legend are untouched — still the events map's treatment", () => {
    expect(homeMap).toContain("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}");
    expect(homeMap).toContain("pv-pin-onnow");
    // v1.4.186 §11: the pins are static markers now — the copy no
    // longer says they pulse.
    expect(home).toContain("with an event under way · pins mark cities with an event under way");
    expect(home).not.toContain("pins pulse while the event is on");
    expect(home).toContain("no map coordinates yet");
  });
});
