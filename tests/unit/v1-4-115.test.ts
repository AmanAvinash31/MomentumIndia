/**
 * v1.4.115 — four cities added to the homepage On-now map lookup
 * (Aman approved, 24 Nov 2026): the map showed 7 events under way on
 * 24 Nov 2026 but only 3 pins, because Vadodara, Durg, Lucknow and
 * Guwahati were missing from CITY_COORDS (client/src/lib/india-map.ts)
 * and the event records carry no latitude/longitude. The page legend
 * already said "4 more cities have an event under way but no map
 * coordinates yet". Vadodara was already noted missing in the code
 * comment on 21 Nov 2026.
 *
 * Coordinates are city-centre approximate, same [latitude, longitude]
 * format as the existing 13. The 4 cities also cover future events in
 * them (Syed Modi in Lucknow runs 24–29 Nov 2026).
 */
import { describe, it, expect } from "vitest";
import { CITY_COORDS, placeMapLabel, projXY } from "../../client/src/lib/india-map";

const ADDED_24_NOV_2026: Record<string, [number, number]> = {
  Vadodara: [22.3072, 73.1812],
  Durg: [21.1904, 81.2849],
  Lucknow: [26.8467, 80.9462],
  Guwahati: [26.1445, 91.7362],
};

// v1.4.118 recompute: Fix B added these eight (on-now 25–30 Nov 2026),
// so the lookup holds 25 cities, not 17. Exact-list equality is kept —
// the pin is recomputed to the true value, not weakened.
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

const ORIGINAL_13: Record<string, [number, number]> = {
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
};

describe("v1.4.115 — four cities added to the On-now map lookup", () => {
  it("the four missing cities are present with the approved coordinates", () => {
    for (const [city, [lat, lng]] of Object.entries(ADDED_24_NOV_2026)) {
      expect(CITY_COORDS[city], city).toEqual([lat, lng]);
    }
  });

  it("the thirteen original cities are unchanged", () => {
    for (const [city, [lat, lng]] of Object.entries(ORIGINAL_13)) {
      expect(CITY_COORDS[city], city).toEqual([lat, lng]);
    }
  });

  // v1.4.118 recompute: 25 cities (13 + 4 + 8), exact list — see
  // ADDED_25_NOV_2026 above. The pin still asserts "nothing else was
  // added", now against the true 25.
  it("the lookup now holds 25 cities and nothing else was added", () => {
    expect(Object.keys(CITY_COORDS).sort()).toEqual(
      [...Object.keys(ORIGINAL_13), ...Object.keys(ADDED_24_NOV_2026), ...Object.keys(ADDED_25_NOV_2026)].sort(),
    );
  });

  it("all seven cities with an event under way on 24 Nov 2026 are in the lookup", () => {
    for (const city of ["Kalyani", "Ranchi", "Bhopal", "Vadodara", "Durg", "Lucknow", "Guwahati"]) {
      expect(CITY_COORDS[city], city).toBeDefined();
    }
  });

  it("the four new labels stay inside the map viewBox", () => {
    for (const [name, [lat, lng]] of Object.entries(ADDED_24_NOV_2026)) {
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
