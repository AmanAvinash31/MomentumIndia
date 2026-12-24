import type { CoveredEvent } from "@shared/coverage";
import { lookupIndianCityCentroid, normalizeIndianState } from "@shared/india-cities";
import { CITY_COORDS, STATE_CAPITAL_COORDS } from "@/lib/india-map";

export const EXTRA_STATE_COORDS: Record<string, [number, number]> = {
  Telangana: [17.385, 78.4867],
  Maharashtra: [19.076, 72.8777],
  Karnataka: [12.9716, 77.5946],
  "West Bengal": [22.5726, 88.3639],
  "Uttar Pradesh": [26.8467, 80.9462],
  "Madhya Pradesh": [23.2599, 77.4126],
  Odisha: [20.2961, 85.8245],
  Gujarat: [23.2156, 72.6369],
  Kerala: [8.5241, 76.9366],
  Assam: [26.1445, 91.7362],
  Jharkhand: [23.3441, 85.3096],
  Meghalaya: [25.5788, 91.8933],
  Goa: [15.4909, 73.8278],
  Punjab: [30.7333, 76.7794],
  Chhattisgarh: [21.2514, 81.6296],
  Sikkim: [27.3314, 88.6138],
  "Dadra and Nagar Haveli and Daman and Diu": [20.7144, 70.9874],
};

export function isIndiaHostedEvent(e: Pick<CoveredEvent, "country">): boolean {
  const c = (e.country ?? "").trim().toLowerCase();
  return !c || c === "india";
}

export function inIndiaBox(lat?: number | null, lng?: number | null): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 6 &&
    lat <= 37.5 &&
    lng >= 67 &&
    lng <= 98
  );
}

export function resolveRadarCoords(
  e: CoveredEvent & { latitude?: number | null; longitude?: number | null },
): [number, number] | null {
  if (!isIndiaHostedEvent(e)) return null;
  if (inIndiaBox(e.latitude, e.longitude)) {
    return [e.latitude!, e.longitude!];
  }
  const rawCity = String(e.city ?? "").trim();
  const stateNorm = normalizeIndianState(e.state_or_union_territory) ?? String(e.state_or_union_territory ?? "").trim();
  const candidates = [
    rawCity,
    ...rawCity
      .split(/[,&/;]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  ];
  for (const c of candidates) {
    if (CITY_COORDS[c]) return CITY_COORDS[c];
    const cityKey = Object.keys(CITY_COORDS).find((k) => k.toLowerCase() === c.toLowerCase());
    if (cityKey) return CITY_COORDS[cityKey];
    const centroid = lookupIndianCityCentroid(c, stateNorm);
    if (centroid) return centroid;
  }
  if (stateNorm) {
    if (STATE_CAPITAL_COORDS[stateNorm]) return STATE_CAPITAL_COORDS[stateNorm];
    if (EXTRA_STATE_COORDS[stateNorm]) return EXTRA_STATE_COORDS[stateNorm];
    const capKey = Object.keys(STATE_CAPITAL_COORDS).find((k) => k.toLowerCase() === stateNorm.toLowerCase());
    if (capKey) return STATE_CAPITAL_COORDS[capKey];
  }
  return null;
}

export interface RadarBeaconSpec {
  diameter: number;
  textClass: string;
  tierClass: string;
  showLabel: boolean;
}

export function clusterBeaconSpec(count: number): RadarBeaconSpec {
  if (count <= 1) {
    return { diameter: 16, textClass: "", tierClass: "is-single", showLabel: false };
  }
  if (count === 2) {
    return { diameter: 26, textClass: "text-xs font-semibold", tierClass: "is-sm", showLabel: true };
  }
  if (count <= 4) {
    return { diameter: 34, textClass: "text-xs font-bold", tierClass: "is-md", showLabel: true };
  }
  if (count <= 8) {
    return { diameter: 42, textClass: "text-sm font-bold", tierClass: "is-lg", showLabel: true };
  }
  return { diameter: 50, textClass: "text-sm font-bold", tierClass: "is-xl", showLabel: true };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
