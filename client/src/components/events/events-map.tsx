/**
 * The 2026–27 Map — the preview's map section (exact port).
 *
 * Order: section header (H2 + density / reset controls in the header,
 * NOT an overlay on the map — the overlay covered the top pins at
 * 820px) → Next 3 strip (heading + orange "Blinking on the map" pill,
 * then three cards in a 3-col grid) → the map in a white shell (radius
 * 18px, shadow, Leaflet 540px desktop / 380px below 900px, Esri tiles)
 * → legend bar BELOW the map (12px padding, top border).
 *
 * Pins (preview): Next-3 pins are 44px expanding-ring pins with a
 * white number (1/2/3) on a 22px orange core; other pins are coloured
 * circles by level — orange International, blue National, green
 * State/Regional — with white borders; clustered city pins show a
 * count number; ○ = city-level approximate, ● = verified venue.
 * Nothing is labelled LIVE.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { type DirectoryPageEvent } from "./events-types";
import { Layers, RotateCcw } from "lucide-react";
import { eventDateLine, countdownLabel } from "./events-directory";

interface EventsMapProps {
  events: DirectoryPageEvent[];
  /** The Next 3 events to begin, in rank order (1st, 2nd, 3rd). */
  next3: DirectoryPageEvent[];
  /** Events under way today (live status "ongoing"), in start order. */
  onNow: DirectoryPageEvent[];
  plottedCount: number;
  total: number;
  today: string;
  onSelectEvent: (event: DirectoryPageEvent) => void;
  selectedEventId?: string;
  /** Start in city-cluster (density) view, the dashboard's default: numbered pins per city. */
  initialDensityMode?: boolean;
}

const LEVEL_COLOR = (level: string | null | undefined): string => {
  if (level === "International" || level === "Continental") return "var(--mi-saffron-ui)";
  if (level === "National") return "var(--mi-blue)";
  return "var(--mi-green-ui)";
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

// Estimate a named pill's screen width (px) for the de-overlap pass:
// orange dot + gaps + city text + count badge + padding (+ "+N" suffix).
const estimatePillWidth = (city: string, count: number, extraCities: number): number => {
  const digits = String(count).length;
  // Generous per-char widths (Barlow 600) so the separator leaves real
  // clearance — the rendered pill is a touch wider than a tight estimate.
  let w = 8 + 5 + city.length * 6.5 + 5 + (digits * 7.5 + 13) + 19;
  if (extraCities > 0) w += 6 + 22;
  return Math.min(Math.max(w, 84), 210);
};

type DotMarker = {
  kind: "pill" | "cluster" | "next3" | "onnow";
  lat: number;
  lng: number;
  w: number;
  h: number;
  fixed: boolean;
};

// Place map dots so no named pill is ever covered by another dot.
// Returns the adjusted lat/lng for each marker, in input order.
//
// Greedy spiral placement: fixed Next-3 pins are placed first at their
// true positions; clusters follow biggest-first. Each cluster keeps its
// true position if it overlaps nothing already placed, otherwise it
// tries outward offsets (8 directions × growing radii) and takes the
// first spot that overlaps nothing. This guarantees a non-overlapping
// layout whenever one exists — the old iterative relaxation oscillated
// in dense spots (a dot pushed off one neighbour landed on another and
// bounced back for all 24 passes). A dot is only nudged to the nearest
// clear spot; city-level pins are approximate anyway.
const separateDots = (markers: DotMarker[], map: L.Map): { lat: number; lng: number }[] => {
  const size = map.getSize();
  const GAP = 8;
  const pts = markers.map((m) => {
    const p = map.latLngToContainerPoint([m.lat, m.lng]);
    return { x: p.x, y: p.y };
  });
  const overlaps = (idx: number, x: number, y: number, placed: { x: number; y: number }[]): boolean => {
    const a = markers[idx];
    for (let k = 0; k < placed.length; k++) {
      if (!placed[k]) continue;
      const b = markers[k];
      const minDx = (a.w + b.w) / 2 + GAP;
      const minDy = (a.h + b.h) / 2 + GAP;
      if (Math.abs(x - placed[k].x) < minDx && Math.abs(y - placed[k].y) < minDy) return true;
    }
    return false;
  };
  // Placement order: fixed pins first, then clusters biggest-first
  // (their index in `markers` is the cluster order, which is already
  // count-descending from the leader clustering; fixed pins are last
  // in the array, so handle them first explicitly).
  const order = markers
    .map((m, i) => ({ m, i }))
    .sort((a, b) => {
      if (a.m.fixed !== b.m.fixed) return a.m.fixed ? -1 : 1;
      return a.i - b.i;
    })
    .map((o) => o.i);
  const placed: { x: number; y: number }[] = new Array(markers.length);
  const RADII = [12, 24, 36, 48, 64, 80, 100, 130, 170];
  const DIRS = [
    [0, -1], [1, -1], [1, 0], [1, 1],
    [0, 1], [-1, 1], [-1, 0], [-1, -1],
  ];
  for (const idx of order) {
    const home = pts[idx];
    if (markers[idx].fixed) {
      placed[idx] = { x: home.x, y: home.y };
      continue;
    }
    if (!overlaps(idx, home.x, home.y, placed)) {
      placed[idx] = { x: home.x, y: home.y };
      continue;
    }
    let spot: { x: number; y: number } | null = null;
    // Candidate centres must keep the whole marker on the map (B18),
    // not just its centre — a wide pill centred 12px from the edge
    // still overhangs by half its width.
    const halfW = markers[idx].w / 2 + 4;
    const halfH = markers[idx].h / 2 + 4;
    outer: for (const r of RADII) {
      for (const [dx, dy] of DIRS) {
        const cx = home.x + dx * r;
        const cy = home.y + dy * r;
        if (cx < halfW || cx > size.x - halfW || cy < halfH || cy > size.y - halfH) continue;
        if (!overlaps(idx, cx, cy, placed)) {
          spot = { x: cx, y: cy };
          break outer;
        }
      }
    }
    placed[idx] = spot ?? { x: home.x, y: home.y };
  }
  return placed.map((p, i) => {
    // B18: clamp by the marker's own half-size, not a fixed 12px — a
    // pill centred 12px from the edge still overhangs the map by half
    // its width (up to ~105px), which truncated "Imphal 1…" and
    // "Sri Vijaya Pura… 2 +1…" at 390px.
    const halfW = markers[i].w / 2 + 4;
    const halfH = markers[i].h / 2 + 4;
    const cx = Math.min(Math.max(p.x, halfW), Math.max(size.x - halfW, halfW));
    const cy = Math.min(Math.max(p.y, halfH), Math.max(size.y - halfH, halfH));
    const ll = map.containerPointToLatLng(L.point(cx, cy));
    return { lat: ll.lat, lng: ll.lng };
  });
};

// Nudge fixed pins apart in screen space (B20/M2): two pins whose
// centres are closer than MIN_PIN_GAP (44px pin + 4px clearance) can
// never both be tapped — the upper one eats the other's clicks, and at
// identical city coordinates one pin hides exactly under the other
// (National Squash under Yoddha's pin, both Mumbai; Kaveri's pin over
// Muthoot/Robusta near Bengaluru). Pins are processed in priority
// order (Next 3 first, then On now): the first keeps its true spot,
// later ones spiral out to the nearest clear spot. City-level pins are
// approximate anyway, so a small nudge is honest — the pin stays next
// to its city. Pure in its inputs, so the Next-3 effect, the On-now
// effect and the cluster effect all compute the same adjusted spots.
const MIN_PIN_GAP = 48;
const nudgeApart = (
  map: L.Map,
  points: { lat: number; lng: number }[],
): { lat: number; lng: number }[] => {
  const size = map.getSize();
  if (size.x === 0 || size.y === 0) return points;
  const pts = points.map((p) => map.latLngToContainerPoint([p.lat, p.lng]));
  const placed: { x: number; y: number }[] = [];
  const RADII = [12, 24, 36, 48, 64, 80, 100, 130];
  const DIRS = [
    [0, -1], [1, -1], [1, 0], [1, 1],
    [0, 1], [-1, 1], [-1, 0], [-1, -1],
  ];
  for (let i = 0; i < pts.length; i++) {
    const home = pts[i];
    const overlaps = (x: number, y: number) =>
      placed.some((q) => Math.hypot(x - q.x, y - q.y) < MIN_PIN_GAP);
    if (!overlaps(home.x, home.y)) {
      placed.push({ x: home.x, y: home.y });
      continue;
    }
    let spot: { x: number; y: number } | null = null;
    outer: for (const r of RADII) {
      for (const [dx, dy] of DIRS) {
        const cx = home.x + dx * r;
        const cy = home.y + dy * r;
        if (cx < 24 || cx > size.x - 24 || cy < 24 || cy > size.y - 24) continue;
        if (!overlaps(cx, cy)) {
          spot = { x: cx, y: cy };
          break outer;
        }
      }
    }
    placed.push(spot ?? { x: home.x, y: home.y });
  }
  return placed.map((p) => {
    const ll = map.containerPointToLatLng(L.point(p.x, p.y));
    return { lat: ll.lat, lng: ll.lng };
  });
};

// Named white pill (preview tokens): dark ink city, orange count.
// extraCities > 0 marks a multi-city cluster: the badge shows the TOTAL
// count and a "+N" suffix names how many more cities share the dot.
// v1.4.116 (contrast): the cluster count was white on --mi-saffron-ui
// (3.58:1); the text token passes (5.18:1). The 7px dot below is
// decorative (no text) and keeps the brighter saffron.
// (v1.4.118: this note used to sit INSIDE the template literal below as
// a JSX comment — template literals have no JSX comments, so the literal
// text rendered inside every cluster pill. It lives here now, as a real
// JS comment above the function.)
const pillHtml = (city: string, count: number, extraCities: number, title: string): string => `
  <div title="${esc(title)}" style="
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 9999px;
    background-color: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    color: var(--mi-ink);
    font-family: inherit;
    font-size: 11px;
    font-weight: 800;
    box-shadow: 0 4px 14px rgba(var(--mi-navy-rgb), 0.18);
    border: 1px solid var(--mi-events-line);
    cursor: pointer;
    white-space: nowrap;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    justify-content: center;
  ">
    <span style="width: 7px; height: 7px; border-radius: 50%; background-color: var(--mi-saffron-ui); flex-shrink: 0;"></span>
    <span style="display: inline-block; max-width: ${extraCities > 0 ? 90 : 110}px; overflow: hidden; text-overflow: ellipsis; vertical-align: middle;">${esc(city)}</span>
    <span style="background-color: var(--mi-saffron-text); color: #ffffff; padding: 1px 6px; border-radius: 9999px; font-size: 10px; font-weight: 800;">${count}</span>
    ${extraCities > 0 ? `<span style="color: var(--mi-muted); font-size: 10px; font-weight: 700;">+${extraCities}</span>` : ""}
  </div>
`;

export function EventsMap({
  events,
  next3,
  onNow,
  plottedCount,
  total,
  today,
  onSelectEvent,
  selectedEventId,
  initialDensityMode = false,
}: EventsMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const next3LayerRef = useRef<L.LayerGroup | null>(null);
  const onNowLayerRef = useRef<L.LayerGroup | null>(null);
  const tilesRef = useRef<L.TileLayer | null>(null);
  // Basemap fallback state (v1.4.12): whether the Esri layer has already
  // been swapped to OpenStreetMap, and how many Esri tiles have errored.
  const tilesSwappedRef = useRef(false);
  const tileErrCountRef = useRef(0);
  const [densityMode, setDensityMode] = useState<boolean>(initialDensityMode);
  // Current map zoom, so the density clusters re-form when the user zooms:
  // cities that share one badge at the whole-India zoom separate into
  // named badges as you zoom in.
  const [mapZoom, setMapZoom] = useState<number>(4.8);

  // Fit the whole of India into the map with padding, so no plotted pin
  // sits at the container's edge: southern pins were clipped by the
  // container/legend bar, and by the fixed mobile bottom nav at 820px.
  // The extra bottom padding reserves room above the container's bottom
  // edge (and above the fixed nav on narrow screens).
  const hasFitRef = useRef(false);
  const fitIndiaView = useCallback(() => {
    const map = mapRef.current;
    if (!map || map.getSize().x === 0) return false;
    const pts = events
      .filter((e) => e.latitude && e.longitude)
      .map((e) => L.latLng(e.latitude, e.longitude));
    if (pts.length === 0) {
      map.setView([22.5, 79.0], 4.8);
      return true;
    }
    const bounds = L.latLngBounds(pts);
    const narrow = map.getSize().x < 900;
    // Bottom padding reserves room for the legend bar (below the map) and
    // the fixed mobile bottom nav (narrow widths), so the southernmost
    // pins are never hidden behind them. Kept small so the fit stays
    // tight — the fractional zoom (zoomSnap 0.25) does the real work.
    map.fitBounds(bounds, {
      paddingTopLeft: [24, 24],
      paddingBottomRight: [24, narrow ? 72 : 32],
    });
    return true;
  }, [events]);

  // Fit India once when the events first load — not on zoom or filter
  // changes, so it never fights the user's pan/zoom.
  useEffect(() => {
    if (hasFitRef.current) return;
    if (!events.length) return;
    if (fitIndiaView()) hasFitRef.current = true;
  }, [events, fitIndiaView]);

  // Initialize Map locked cleanly to India
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [22.5, 79.0],
      zoom: 4.8,
      minZoom: 4,
      maxZoom: 16,
      // Fractional zoom steps so fitBounds can settle on a tight fit
      // (4.5–4.75) instead of snapping to the too-coarse integer zoom 4,
      // which over-clusters the map into a dozen mega-clusters.
      zoomSnap: 0.25,
      zoomDelta: 0.25,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: "topright" }).addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    next3LayerRef.current = L.layerGroup().addTo(map);
    onNowLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    // Re-cluster the density badges when the zoom changes.
    map.on("zoomend", () => setMapZoom(map.getZoom()));

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update TileLayer: Esri World Street Map (v1.3.46, the dashboard's
  // tiles — a readable street map, keyless), with an OpenStreetMap
  // fallback. v1.4.12: on a slow or filtered mobile network the Esri
  // tiles can fail outright — the map went grey with the markers intact
  // (markers are same-origin divIcons, tiles are cross-origin fetches).
  // Leaflet fires `tileerror` per failed tile, so after 3 errors the
  // Esri layer is swapped once for OSM — the same tiles the Facilities
  // map already uses — instead of leaving a grey pane. One-way swap,
  // once per mount; the OSM layer has no error handler, so it can never
  // swap back or loop. Markers, pills, clustering and layout are
  // untouched — this effect only owns the basemap layer.
  useEffect(() => {
    if (!mapRef.current) return;

    if (tilesRef.current) {
      tilesRef.current.remove();
    }
    tilesSwappedRef.current = false;
    tileErrCountRef.current = 0;

    const esriUrl = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
    const osmUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

    const esri = L.tileLayer(esriUrl, {
      attribution:
        '&copy; <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> &mdash; Esri, DeLorme, NAVTEQ',
      maxZoom: 16,
    });
    esri.on("tileerror", () => {
      if (tilesSwappedRef.current || !mapRef.current) return;
      tileErrCountRef.current += 1;
      if (tileErrCountRef.current < 3) return;
      tilesSwappedRef.current = true;
      esri.remove();
      // Leaflet drops the Esri attribution line when the layer is
      // removed and picks up the OSM line when this layer is added.
      tilesRef.current = L.tileLayer(osmUrl, {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 16,
      }).addTo(mapRef.current);
    });

    tilesRef.current = esri;
    esri.addTo(mapRef.current);
  }, []);

  // Next 3 pins: the preview's 44px expanding-ring pins — two orange
  // rings (1.6s, second delayed .8s) around a 22px orange core with a
  // white border and the white rank number. Rendered on top of the
  // clusters/markers regardless of density mode. Never labelled LIVE.
  useEffect(() => {
    if (!next3LayerRef.current || !mapRef.current) return;
    next3LayerRef.current.clearLayers();
    if (!next3.length) return;
    // B20: nudge the three pins apart in screen space before placing
    // them, so two events in one city never share one 44px pin.
    const positioned = next3
      .map((ev, i) => ({ ev, rank: i + 1 }))
      .filter(({ ev }) => ev.latitude && ev.longitude);
    const spots = nudgeApart(
      mapRef.current,
      positioned.map(({ ev }) => ({ lat: ev.latitude, lng: ev.longitude })),
    );
    for (let i = 0; i < positioned.length; i++) {
      const { ev, rank } = positioned[i];
      const spot = spots[i];
      const iconHtml = `
        <div class="pv-pin-next3">
          <span class="pv-pin-ring"></span>
          <span class="pv-pin-ring pv-pin-ring--delay"></span>
          <span class="pv-pin-core">${rank}</span>
        </div>
      `;
      const icon = L.divIcon({ html: iconHtml, className: "pv-next3-marker", iconSize: [44, 44], iconAnchor: [22, 22] });
      // B9: zIndexOffset 2000 (was 1000) — Leaflet's marker z-index is
      // screen-y + offset, so a cluster pill at the map's south edge
      // (y≈500 + 500) used to paint above a pin at the north edge
      // (y≈30 + 1000) and eat its taps. 2000 always wins over pills.
      /* v1.4.116 (a11y): the marker's accessible name — Leaflet sets the
         title attribute on the marker element. */
      const marker = L.marker([spot.lat, spot.lng], { icon, zIndexOffset: 2000, title: `Next up #${rank} — ${ev.event_name}, ${ev.city}` });
      const readableDates = eventDateLine(ev, today);
      marker.bindPopup(`
        <div style="font-family: inherit; font-size: 13px; color: var(--mi-ink); padding: 4px;">
          <div style="font-weight: 800; font-size: 11px; text-transform: uppercase; color: var(--mi-saffron-ui); margin-bottom: 2px;">Next up · #${rank}</div>
          <div style="font-weight: 800; font-size: 14px; line-height: 1.25; margin-bottom: 4px; color: var(--mi-ink);">${esc(ev.event_name)}</div>
          <div style="font-size: 11px; color: var(--mi-muted);">${esc(ev.city)}, ${esc(ev.state_or_union_territory)} · ${esc(readableDates)}</div>
          <div style="margin-top: 8px;"><a href="/events/${esc(ev.event_id)}" style="font-size: 12px; font-weight: 700; color: var(--mi-saffron-text);">View event page →</a></div>
        </div>
      `, { maxWidth: 280 });
      marker.on("click", () => onSelectEvent(ev));
      marker.addTo(next3LayerRef.current);
    }
  }, [next3, onSelectEvent, today]);

  // On-now pins: a distinct GREEN expanding-ring pin for events under
  // way today — green (#2ecc71) is the hero On-now panel's pulse, NOT
  // the saffron Next-3 ring and NOT the level green (#14744a), so the
  // two blinking treatments are visually distinct. Rendered on top of
  // the clusters/markers regardless of density mode. Never labelled
  // LIVE. An event that is BOTH ongoing and in the Next 3 (it starts
  // today) keeps only its saffron ranked Next-3 pin — the Next-3
  // treatment takes precedence so the two pins never overlap at the
  // same spot. The green ring therefore applies to ongoing events
  // that are not in the Next 3; the ring is date-driven (it follows
  // the `onNow` list, which rolls with the visitor's date).
  useEffect(() => {
    if (!onNowLayerRef.current || !mapRef.current) return;
    onNowLayerRef.current.clearLayers();
    if (!onNow.length) return;
    const next3Ids = new Set(next3.map((e) => e.event_id));
    // B20/M2: nudge on-now pins apart AND away from the Next-3 pins —
    // the Next-3 pins are placed first (same inputs, same order, so
    // the adjustment matches the Next-3 effect exactly), then each
    // on-now pin takes the nearest clear spot. This is what makes
    // National Squash (Mumbai) visible beside Yoddha's pin instead of
    // hidden exactly underneath it, and keeps Kaveri's pin off
    // Muthoot/Robusta.
    const n3Spots = next3
      .filter((e) => e.latitude && e.longitude)
      .map((e) => ({ lat: e.latitude, lng: e.longitude }));
    const positioned = onNow.filter((ev) => {
      if (!ev.latitude || !ev.longitude) return false;
      if (next3Ids.has(ev.event_id)) return false;
      return true;
    });
    const allSpots = nudgeApart(mapRef.current, [
      ...n3Spots,
      ...positioned.map((ev) => ({ lat: ev.latitude, lng: ev.longitude })),
    ]);
    const spots = allSpots.slice(n3Spots.length);
    for (let i = 0; i < positioned.length; i++) {
      const ev = positioned[i];
      const spot = spots[i];
      const iconHtml = `
        <div class="pv-pin-onnow">
          <span class="pv-pin-ring"></span>
          <span class="pv-pin-ring pv-pin-ring--delay"></span>
          <span class="pv-pin-core"><span class="pv-pin-dot"></span></span>
        </div>
      `;
      const icon = L.divIcon({ html: iconHtml, className: "pv-onnow-marker", iconSize: [44, 44], iconAnchor: [22, 22] });
      // B9: zIndexOffset 1900 (was 900) — see the Next-3 note above.
      // v1.4.116 (a11y): the marker's accessible name.
      const marker = L.marker([spot.lat, spot.lng], { icon, zIndexOffset: 1900, title: `On now — ${ev.event_name}, ${ev.city}` });
      const readableDates = eventDateLine(ev, today);
      marker.bindPopup(`
        <div style="font-family: inherit; font-size: 13px; color: var(--mi-ink); padding: 4px;">
          <div style="font-weight: 800; font-size: 11px; text-transform: uppercase; color: var(--mi-green-ui); margin-bottom: 2px;">On now</div>
          <div style="font-weight: 800; font-size: 14px; line-height: 1.25; margin-bottom: 4px; color: var(--mi-ink);">${esc(ev.event_name)}</div>
          <div style="font-size: 11px; color: var(--mi-muted);">${esc(ev.city)}, ${esc(ev.state_or_union_territory)} · ${esc(readableDates)}</div>
          <div style="margin-top: 8px;"><a href="/events/${esc(ev.event_id)}" style="font-size: 12px; font-weight: 700; color: var(--mi-saffron-text);">View event page →</a></div>
        </div>
      `, { maxWidth: 280 });
      marker.on("click", () => onSelectEvent(ev));
      marker.addTo(onNowLayerRef.current);
    }
  }, [onNow, next3, onSelectEvent, today]);

  // Update Markers & Clusters
  useEffect(() => {
    if (!markersLayerRef.current || !mapRef.current) return;
    markersLayerRef.current.clearLayers();

    if (densityMode) {
      // Density Mode: cluster badges per city. A screen-space grid
      // (96px cells) groups cities that would otherwise overlap;
      // zooming in re-runs this effect (mapZoom) and the cities
      // separate into named badges. Every cluster is a NAMED white pill
      // (preview style) — a single city keeps its own pill; a
      // multi-city cluster shows its dominant city + the TOTAL count +
      // "+N" more cities — so every dot names its city without tapping.
      // Dots are then pushed apart in screen space so no pill is ever
      // covered by another dot.
      const cityMap: Record<
        string,
        { lat: number; lng: number; count: number; city: string; state: string; events: DirectoryPageEvent[] }
      > = {};

      for (const ev of events) {
        if (!ev.latitude || !ev.longitude) continue;
        const key = `${ev.city}_${ev.state_or_union_territory}`;
        if (!cityMap[key]) {
          cityMap[key] = {
            lat: ev.latitude,
            lng: ev.longitude,
            count: 0,
            city: ev.city,
            state: ev.state_or_union_territory,
            events: [],
          };
        }
        cityMap[key].count++;
        cityMap[key].events.push(ev);
      }

      // Leader clustering with a minimum centroid separation: cities are
      // taken biggest-first and each joins the nearest cluster whose
      // centroid is within MERGE_DIST (screen px), else it starts a new
      // cluster. This guarantees cluster centroids are never piled on top
      // of each other (the old 96px grid could place two centroids 13px
      // apart, which no amount of de-overlap nudging could separate —
      // the pills are ~150px wide). The de-overlap pass below still
      // resolves any residual edge contact.
      const MERGE_DIST = 90;
      type CityData = { lat: number; lng: number; count: number; city: string; state: string; events: DirectoryPageEvent[] };
      const cities = (Object.values(cityMap) as CityData[]).sort((a, b) => b.count - a.count);
      const map = mapRef.current;
      type Cluster = { cities: CityData[]; lat: number; lng: number; count: number };
      const clusters: Cluster[] = [];
      if (map && map.getSize().x > 0) {
        // Screen point per city (recomputed once; the map view is fixed
        // while this effect runs).
        const pts = new Map<CityData, { x: number; y: number }>();
        for (const c of cities) {
          const p = map.latLngToContainerPoint([c.lat, c.lng]);
          pts.set(c, { x: p.x, y: p.y });
        }
        const clusterPts: { x: number; y: number }[] = [];
        for (const c of cities) {
          const p = pts.get(c)!;
          let best = -1;
          let bestD = Infinity;
          for (let i = 0; i < clusters.length; i++) {
            const cp = clusterPts[i];
            const d = Math.hypot(p.x - cp.x, p.y - cp.y);
            if (d < bestD) {
              bestD = d;
              best = i;
            }
          }
          if (best >= 0 && bestD <= MERGE_DIST) {
            const cl = clusters[best];
            // Count-weighted centroid so the big city anchors the pill.
            const total = cl.count + c.count;
            cl.lat = (cl.lat * cl.count + c.lat * c.count) / total;
            cl.lng = (cl.lng * cl.count + c.lng * c.count) / total;
            cl.count = total;
            cl.cities.push(c);
            const cp = clusterPts[best];
            const np = map.latLngToContainerPoint([cl.lat, cl.lng]);
            cp.x = np.x;
            cp.y = np.y;
          } else {
            clusters.push({ cities: [c], lat: c.lat, lng: c.lng, count: c.count });
            clusterPts.push({ x: p.x, y: p.y });
          }
        }
      } else {
        for (const c of cities) clusters.push({ cities: [c], lat: c.lat, lng: c.lng, count: c.count });
      }

      // Cap the pill count: if the clustering ever yields a flood of
      // single-city pills (e.g. it ran while the map view was still
      // settling), fold the smallest clusters into their nearest kept
      // neighbour. The map can only legibly show ~18 named pills at the
      // whole-India zoom; more than that is an unreadable pile no
      // separation pass can fix. The biggest clusters are always kept.
      const MAX_PILLS = 18;
      if (clusters.length > MAX_PILLS) {
        clusters.sort((a, b) => b.count - a.count);
        const kept = clusters.slice(0, MAX_PILLS);
        const rest = clusters.slice(MAX_PILLS);
        for (const small of rest) {
          let best = kept[0];
          let bestD = Infinity;
          for (const k of kept) {
            const d = (small.lat - k.lat) ** 2 + (small.lng - k.lng) ** 2;
            if (d < bestD) {
              bestD = d;
              best = k;
            }
          }
          const total = best.count + small.count;
          best.lat = (best.lat * best.count + small.lat * small.count) / total;
          best.lng = (best.lng * best.count + small.lng * small.count) / total;
          best.count = total;
          best.cities.push(...small.cities);
        }
        clusters.length = 0;
        clusters.push(...kept);
      }

      // Build the dot list for the de-overlap pass: every cluster is a
      // named pill; the Next-3 pins are fixed obstacles so a pill is
      // never pushed underneath one.
      const dots: DotMarker[] = [];
      const clusterData: { cluster: Cluster; dominant: CityData }[] = [];
      for (const cluster of clusters) {
        const sorted = [...cluster.cities].sort((a, b) => b.count - a.count);
        const dominant = sorted[0];
        clusterData.push({ cluster, dominant });
        const isSingle = cluster.cities.length === 1;
        dots.push({
          kind: isSingle ? "pill" : "cluster",
          lat: cluster.lat,
          lng: cluster.lng,
          w: estimatePillWidth(dominant.city, cluster.count, isSingle ? 0 : cluster.cities.length - 1),
          h: 28,
          fixed: false,
        });
      }
      // Fixed-pin obstacles sit at the pins' ADJUSTED spots (B20): the
      // pin effects nudge overlapping pins apart, so a pill separated
      // from a pin's true spot could still land on the nudged pin.
      // Same inputs and order as the pin effects, so the spots match.
      const n3Spots = next3
        .filter((e) => e.latitude && e.longitude)
        .map((e) => ({ lat: e.latitude, lng: e.longitude }));
      const onNowSpots = onNow
        .filter((e) => e.latitude && e.longitude && !next3.some((n3) => n3.event_id === e.event_id))
        .map((e) => ({ lat: e.latitude, lng: e.longitude }));
      const pinSpots = map ? nudgeApart(map, [...n3Spots, ...onNowSpots]) : [...n3Spots, ...onNowSpots];
      for (let i = 0; i < pinSpots.length; i++) {
        dots.push({
          kind: i < n3Spots.length ? "next3" : "onnow",
          lat: pinSpots[i].lat,
          lng: pinSpots[i].lng,
          w: 44,
          h: 44,
          fixed: true,
        });
      }
      // Separate (skip when the map has no size yet — fall back to raw positions).
      const positions =
        map && map.getSize().x > 0
          ? separateDots(dots, map)
          : dots.map((d) => ({ lat: d.lat, lng: d.lng }));

      for (let idx = 0; idx < clusterData.length; idx++) {
        const { cluster, dominant } = clusterData[idx];
        const pos = positions[idx];
        const isSingle = cluster.cities.length === 1;
        const totalCount = cluster.count;
        const extra = cluster.cities.length - 1;
        const title = isSingle
          ? `${dominant.city} · ${totalCount} competition${totalCount === 1 ? "" : "s"} in 2026–27`
          : `${dominant.city} · ${totalCount} competitions across ${cluster.cities.length} cities — click to see, zoom in to separate`;
        // M4: the marker div is the pill's real size (was 0×0, so only
        // the inner pill was clickable and scripted clicks failed
        // "outside viewport"). Anchor at the centre; the pill fills
        // the div (pillHtml sets width: 100%).
        const pillW = estimatePillWidth(dominant.city, totalCount, extra);
        const icon = L.divIcon({
          html: pillHtml(dominant.city, totalCount, extra, title),
          className: "tactical-cluster-badge",
          iconSize: [pillW, 28],
          iconAnchor: [pillW / 2, 14],
        });
        // zIndexOffset 500: a named pill always paints above any other
        // dot, so its text is never hidden behind one.
        // v1.4.116 (a11y): the marker's accessible name (the title the
        // pill itself already carries).
        const marker = L.marker([pos.lat, pos.lng], { icon, zIndexOffset: 500, title });

        // M5: a narrow map gets a narrower popup (320px overflows a
        // 358px map — the 44-city popup was cut at the right edge).
        const popupMaxWidth = map && map.getSize().x < 420 ? 260 : 320;
        if (isSingle) {
          const data = dominant;
          marker.bindPopup(`
          <div style="font-family: inherit; font-size: 13px; color: var(--mi-ink); padding: 4px;">
            <div style="font-weight: 800; font-size: 15px; color: var(--mi-ink); margin-bottom: 2px;">${esc(data.city)}</div>
            <div style="color: var(--mi-muted); font-size: 12px; margin-bottom: 8px;">${esc(data.state)}</div>
            <div style="font-weight: 700; color: var(--mi-saffron-ui); font-size: 12px; margin-bottom: 6px;">${data.count} Competitions in 2026–27</div>
            <ul style="margin: 6px 0 0 0; padding-left: 14px; font-size: 12px; color: var(--mi-ink);">
              ${data.events.slice(0, 4).map(e => `<li><a href="/events/${esc(e.event_id)}" style="font-weight: 700; color: var(--mi-ink);">${esc(e.event_name)}</a> <span style="color: var(--mi-muted);">(${esc(e.sport)})</span></li>`).join("")}
              ${data.events.length > 4 ? `<li style="color: var(--mi-saffron-ui); font-weight: 600;">+ ${data.events.length - 4} more</li>` : ""}
            </ul>
          </div>
        `, { maxWidth: popupMaxWidth });
        } else {
          const sorted = [...cluster.cities].sort((a, b) => b.count - a.count);
          const allEvents = sorted.flatMap((c) => c.events);
          const firstEv = allEvents[0];
          marker.bindPopup(`
          <div style="font-family: inherit; font-size: 13px; color: var(--mi-ink); padding: 4px;">
            <div style="font-weight: 800; font-size: 15px; color: var(--mi-ink); margin-bottom: 2px;">${cluster.cities.length} cities · ${totalCount} competitions in 2026–27</div>
            <div style="color: var(--mi-muted); font-size: 12px; margin-bottom: 8px;">Zoom in to see each city separately.</div>
            <div style="max-height: 260px; overflow-y: auto;">
              <ul style="margin: 6px 0 0 0; padding-left: 14px; font-size: 12px; color: var(--mi-ink);">
                ${sorted.map((c) => `<li><b>${esc(c.city)}</b> <span style="color: var(--mi-muted);">(${esc(c.state)} · ${c.count})</span></li>`).join("")}
              </ul>
            </div>
            ${firstEv ? `<div style="font-weight: 700; color: var(--mi-saffron-ui); font-size: 12px; margin-top: 8px;"><a href="/events/${esc(firstEv.event_id)}" style="color: var(--mi-saffron-text);">${esc(firstEv.event_name)}</a>${allEvents.length > 1 ? ` + ${allEvents.length - 1} more` : ""}</div>` : ""}
          </div>
        `, { maxWidth: popupMaxWidth });
        }
        marker.addTo(markersLayerRef.current);
      }
    } else {
      // Individual pins, coloured by level (preview): orange
      // International, blue National, green State/Regional, white border.
      for (const ev of events) {
        if (!ev.latitude || !ev.longitude) continue;

        const color = LEVEL_COLOR(ev.competition_level);
        const isSelected = selectedEventId === ev.event_id;
        const radius = isSelected ? 15 : 12;
        const size = radius * 2;

        const iconHtml = `
          <div style="
            width: ${size}px;
            height: ${size}px;
            background-color: ${color};
            border-radius: 50%;
            border: 2px solid #ffffff;
            box-shadow: 0 2px 8px rgba(11, 26, 46, 0.35);
            cursor: pointer;
          "></div>
        `;

        const customIcon = L.divIcon({
          html: iconHtml,
          className: "pv-level-marker",
          iconSize: [size, size],
          iconAnchor: [radius, radius],
        });

        /* v1.4.116 (a11y): the marker's accessible name. */
        const marker = L.marker([ev.latitude, ev.longitude], { icon: customIcon, title: `${ev.event_name} — ${ev.sport}, ${ev.city}` });
        const readableDates = eventDateLine(ev, today);

        const popupContent = document.createElement("div");
        popupContent.style.fontFamily = "inherit";
        popupContent.style.fontSize = "13px";
        popupContent.style.color = "var(--mi-ink)";
        popupContent.style.minWidth = "220px";

        popupContent.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px; margin-bottom: 6px;">
            <span style="font-size: 10px; font-weight: 800; text-transform: uppercase; background-color: ${color}; color: #FFFFFF; padding: 2px 7px; border-radius: 9999px; border: none;">
              ${esc(ev.sport)}
            </span>
            <span style="font-size: 10px; font-weight: 700; color: var(--mi-green-text); background: var(--mi-green-soft); padding: 2px 6px; border-radius: 4px; border: none;">
              ${esc(ev.verification_status)}
            </span>
          </div>
          <div style="font-weight: 800; font-size: 14px; line-height: 1.25; margin-bottom: 4px; color: var(--mi-ink);">
            ${esc(ev.event_name)}
          </div>
          <div style="font-size: 11px; color: var(--mi-muted); margin-bottom: 4px;">
            ${ev.venue ? `${esc(ev.venue)}, ` : ""}${esc(ev.city)}, ${esc(ev.state_or_union_territory)}
          </div>
          <div style="font-size: 11px; font-weight: 600; color: var(--mi-ink); margin-bottom: 10px;">
            ${readableDates} · ${esc(ev.competition_level)}
          </div>
        `;

        const btn = document.createElement("button");
        btn.textContent = "View details →";
        btn.style.width = "100%";
        btn.style.padding = "7px 12px";
        btn.style.fontSize = "12px";
        btn.style.fontWeight = "700";
        btn.style.color = "#FFFFFF";
        btn.style.backgroundColor = "var(--mi-saffron-ui)";
        btn.style.border = "none";
        btn.style.borderRadius = "8px";
        btn.style.cursor = "pointer";
        btn.onclick = () => onSelectEvent(ev);

        popupContent.appendChild(btn);

        // B10: a real link to the event detail page, beside the modal button.
        const detailLink = document.createElement("a");
        detailLink.href = `/events/${ev.event_id}`;
        detailLink.textContent = "Open event page →";
        detailLink.style.display = "block";
        detailLink.style.marginTop = "8px";
        detailLink.style.fontSize = "12px";
        detailLink.style.fontWeight = "700";
        detailLink.style.color = "var(--mi-saffron-text)";
        detailLink.style.textAlign = "center";
        popupContent.appendChild(detailLink);

        marker.bindPopup(popupContent, { maxWidth: 280 });
        marker.addTo(markersLayerRef.current);
      }
    }
  }, [events, densityMode, selectedEventId, onSelectEvent, mapZoom, next3, onNow, today]);

  const handleResetView = () => {
    if (!fitIndiaView()) mapRef.current?.setView([22.5, 79.0], 4.8);
  };

  return (
    <section id="map" aria-label="The 2026–27 map" className="pv-wrap pv-section scroll-mt-32">
      {/* Section header — controls live here, not overlaid on the map */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="pv-kicker text-[var(--mi-saffron-text)]">The 2026–27 Map</span>
          <h2 className="pv-h2 mt-1 text-[var(--mi-ink)]">Every event, on one map</h2>
          <p className="mt-1 text-sm text-[var(--mi-muted)]">
            {plottedCount} of {total} events are plotted. ○ = city-level approximate, ● = verified venue.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setDensityMode((prev) => !prev)}
            /* v1.4.116 (contrast): the active density toggle's
               --mi-saffron-ui bg was 3.58:1 under white text;
               --mi-saffron-text is 5.18:1. */
            className={`mi-btn rounded-full !text-xs ${
              densityMode
                ? "bg-[var(--mi-saffron-text)] text-white border-[var(--mi-saffron-text)]"
                : "bg-white text-[var(--mi-ink)] border-[var(--mi-events-line)] hover:border-[var(--mi-ink)]"
            }`}
            title="Toggle city density view"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{densityMode ? "Tactical Density Active" : "Cluster Density View"}</span>
          </button>
          <button
            onClick={handleResetView}
            className="mi-btn rounded-full !text-xs border border-[var(--mi-events-line)] bg-white text-[var(--mi-ink)] hover:border-[var(--mi-ink)] transition-colors cursor-pointer"
            title="Center on National Map"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset India View</span>
          </button>
        </div>
      </div>

      {/* Next 3 strip — above the map (preview) */}
      {next3.length > 0 && (
        <div className="mb-4">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h3 className="font-['Barlow_Condensed'] text-xl font-bold uppercase text-[var(--mi-ink)]">
              Next 3 to begin
            </h3>
            {/* v1.4.116 (contrast): --mi-saffron-ui was 3.58:1 under white
                text; --mi-saffron-text is 5.18:1. */}
            <span className="pv-pill bg-[var(--mi-saffron-text)] text-white">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-white" />
              Blinking on the map
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 min-[900px]:grid-cols-3">
            {next3.map((ev, i) => (
              <div
                key={ev.event_id}
                className="relative rounded-2xl border-[1.5px] border-[var(--mi-saffron-ui)] bg-white p-[15px_16px] shadow-[0_10px_30px_rgba(var(--mi-navy-rgb),0.12)]"
              >
                {/* v1.4.116 (contrast): the rank badge was white on
                    --mi-saffron-ui (3.58:1); the text token passes (5.18:1). */}
                <span className="absolute right-4 top-4 rounded-full bg-[var(--mi-saffron-text)] px-2.5 py-1 text-xs font-bold text-white">
                  #{i + 1}
                </span>
                <p className="pv-kicker text-[var(--mi-saffron-text)]">{countdownLabel(ev, today)}</p>
                <h4 className="mt-1 pr-10 font-['Barlow_Condensed'] text-[1.42rem] font-semibold leading-[1.08] text-[var(--mi-ink)]">
                  {ev.event_name}
                </h4>
                <p className="mt-1.5 text-sm text-[var(--mi-muted)]">
                  {eventDateLine(ev, today)} · {ev.city}, {ev.state_or_union_territory} · {ev.sport}
                </p>
                <button
                  type="button"
                  onClick={() => onSelectEvent(ev)}
                  className="mt-3 min-h-11 border-none bg-transparent px-0 py-2 text-sm font-bold text-[var(--mi-blue)] hover:underline cursor-pointer"
                >
                  View details →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Map in a white shell (preview): radius 18px, shadow, 540px desktop / 500px below 900px.
          The narrow height is 500px (not 380px) so fitBounds can hold a
          high enough zoom to show the whole country with a useful number
          of named pills — at 380px the fit dropped to zoom 4 and the map
          collapsed into a dozen mega-clusters. */}
      <div className="overflow-hidden rounded-[18px] bg-white shadow-[0_10px_30px_rgba(var(--mi-navy-rgb),0.12)]">
        <div
          ref={containerRef}
          className="h-[500px] w-full min-[900px]:h-[540px]"
          role="region"
          aria-label="National Map of Indian Sporting Events 2026–27"
        />
        {/* Legend bar BELOW the map (preview) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--mi-events-line)] px-3 py-3 text-[11px] font-semibold text-[var(--mi-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="relative inline-flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--mi-saffron-ui)] opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--mi-saffron-ui)]" />
            </span>
            Next 3 blinking
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="relative inline-flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--mi-green-pulse)] opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--mi-green-pulse)]" />
            </span>
            On now — blinking
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--mi-saffron-ui)]" /> International
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--mi-blue)]" /> National
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--mi-green-ui)]" /> State / Regional
          </span>
          <span className="text-[var(--mi-ink)] font-bold">
            {plottedCount} of {total} events are plotted
          </span>
          <span className="ml-auto">○ = city-level approximate · ● = verified venue</span>
        </div>
      </div>
    </section>
  );
}
