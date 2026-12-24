/**
 * Events Hub map (v1.4.129) — the Map view's real India map.
 *
 * Replaces the v1.4.128 state-bar list. Leaflet + Esri World Street Map
 * tiles (the site's existing pattern from the old /events map and the
 * homepage map: Esri first, OpenStreetMap after 3 tile errors), centred
 * on India [22.5, 79.0] at zoom 4.8. It plots the SAME filtered + sorted
 * set Discover renders (the page passes `visible`) — the pins are
 * resolved by resolveHubMapPoints in the hub model (venue → city →
 * state-hub → state-capital; unplottable events are never plotted and
 * are counted in the note below the map).
 *
 * Pin colour follows the event's date-driven hub status (deriveHubStatus
 * — a dot is never labelled LIVE unless the event is actually under
 * way): Live = green with a pulsing ring, Upcoming = gold, Completed /
 * Not published = muted grey. v1.4.132: pins are CLUSTERED
 * (clusterHubMapPoints in the hub model) — one dark/gold bubble per
 * city/area at whole-India zoom, showing its event count, coloured by
 * the most urgent status inside (Live green, Upcoming gold, Completed
 * grey). The old screen-space nudge is gone: it pushed same-city pins
 * up to 110px from their city, so pins spilled into the sea and
 * neighbouring countries (Aman, 26 Nov 2026: "Fix it looks ugly").
 * Clusters sit on their members' real location, so nothing can sit
 * outside India. Clicking a cluster zooms in to expand it; at deep
 * zoom (13+) a cluster sharing one spot opens as individual pins with
 * a tiny (<= ~16px) spiral offset, still on their city. Clicking a pin
 * opens the same detail modal as clicking the event's card (the page's
 * openEvent); the tooltip shows the event's name and date range first.
 *
 * Deliberately NOT the old events-map.tsx: no Next-3 pins, no density
 * modes, no state explorer — clustered pins for the plottable filtered
 * events, nothing else.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  resolveHubMapPoints,
  upgradeIndiaMapResolution,
  hubMapPinClass,
  clusterHubMapPoints,
  HUB_MAP_DEEP_ZOOM,
  type HubEvent,
  type HubMapPoint,
  type HubVocabulary,
} from "@/components/events/events-hub-model";

const ESRI_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
const OSM_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ESRI_ATTRIBUTION =
  '&copy; <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> &mdash; Esri, DeLorme, NAVTEQ';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Map centre / zoom — the whole-India view the old map and the
 * homepage map both use. */
export const HUB_MAP_CENTER: [number, number] = [22.5, 79.0];
export const HUB_MAP_ZOOM = 4.8;

const esc = (s: string): string =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/* ---------- component ---------- */

export interface EventsHubMapProps {
  /** The visible list — filtered + sorted, the same set Discover renders. */
  events: HubEvent[];
  vocab: HubVocabulary;
  /** Open the event's detail modal (the page's openEvent). */
  onOpen: (event: HubEvent) => void;
  /** True while the Map view is selected. The container is hidden until
   * then, so the map invalidates its size when this flips true. */
  active: boolean;
}

export function EventsHubMap({ events, vocab, onOpen, active }: EventsHubMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const tilesRef = useRef<L.TileLayer | null>(null);
  const tilesSwappedRef = useRef(false);
  const tileErrCountRef = useRef(0);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  // The map is ready only after the first invalidateSize settles; the
  // markers effect waits for it so pins are never placed on a 0-size map.
  const [mapReady, setMapReady] = useState(false);
  // Clustering is zoom-dependent: re-render the markers whenever the
  // zoom changes (zoomend), so a cluster splits as the user zooms in.
  const [zoom, setZoom] = useState(HUB_MAP_ZOOM);

  const resolution = useMemo(
    () => upgradeIndiaMapResolution(resolveHubMapPoints(events, vocab)),
    [events, vocab],
  );
  const { points, unplotted } = resolution;

  /* --- init: create the map once --- */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: HUB_MAP_CENTER,
      zoom: HUB_MAP_ZOOM,
      minZoom: 4,
      maxZoom: 16,
      zoomSnap: 0.25,
      zoomDelta: 0.25,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: true,
    });
    L.control.zoom({ position: "topright" }).addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    map.on("zoomend", () => setZoom(map.getZoom()));
    mapRef.current = map;
    // The container is hidden until the Map view is selected, so the
    // size is only trustworthy after a frame — invalidate then, and
    // flag the map ready for the markers effect.
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = (): void => {
      map.invalidateSize();
      setMapReady(true);
    };
    raf = requestAnimationFrame(() => {
      timer = setTimeout(settle, 50);
    });
    const onResize = (): void => {
      map.invalidateSize();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      if (timer !== undefined) clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
      setMapReady(false);
    };
  }, []);

  /* --- basemap: Esri, with the OSM fallback after 3 tile errors --- */
  useEffect(() => {
    if (!mapRef.current) return;
    if (tilesRef.current) tilesRef.current.remove();
    tilesSwappedRef.current = false;
    tileErrCountRef.current = 0;
    const esri = L.tileLayer(ESRI_URL, {
      attribution: ESRI_ATTRIBUTION,
      maxZoom: 16,
    });
    esri.on("tileerror", () => {
      if (tilesSwappedRef.current || !mapRef.current) return;
      tileErrCountRef.current += 1;
      if (tileErrCountRef.current < 3) return;
      tilesSwappedRef.current = true;
      esri.remove();
      tilesRef.current = L.tileLayer(OSM_URL, {
        attribution: OSM_ATTRIBUTION,
        maxZoom: 16,
      }).addTo(mapRef.current);
    });
    tilesRef.current = esri;
    esri.addTo(mapRef.current);
  }, [mapReady]);

  /* --- invalidate when the view switches to Map --- */
  useEffect(() => {
    if (!active || !mapRef.current) return;
    const map = mapRef.current;
    const raf = requestAnimationFrame(() => {
      map.invalidateSize();
    });
    return () => cancelAnimationFrame(raf);
  }, [active]);

  /* --- markers: clustered pins (v1.4.132) — one bubble per city/area
     at wide zoom, individual pins only when zoomed in far enough that
     they sit on their city. Clusters are positioned at their members'
     real location, so no pin or bubble can sit outside India or in
     the sea. --- */
  useEffect(() => {
    if (!mapReady || !mapRef.current || !markersRef.current) return;
    const map = mapRef.current;
    const layer = markersRef.current;
    layer.clearLayers();
    if (points.length === 0) return;
    const clusters = clusterHubMapPoints(points, zoom);
    const renderPin = (point: HubMapPoint, at?: { lat: number; lng: number }) => {
      const spot = at ?? { lat: point.lat, lng: point.lng };
      const icon = L.divIcon({
        html: `<span class="${hubMapPinClass(point.event.status)}" aria-hidden="true"></span>`,
        className: "ehm-marker",
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      // The marker's accessible name — Leaflet sets the title attribute
      // on the marker element. Never labelled LIVE: the class (and the
      // pulsing ring) is the only live signal, and it follows the
      // date-driven hub status.
      const marker = L.marker([spot.lat, spot.lng], {
        icon,
        title: point.event.name,
        zIndexOffset: point.event.status === "Live" ? 1000 : 0,
      });
      marker.bindTooltip(
        `<strong>${esc(point.event.name)}</strong><br>${esc(point.event.date)}`,
        {
          direction: "top",
          offset: [0, -12],
          className: "ehm-tooltip",
        },
      );
      marker.on("click", () => onOpenRef.current(point.event));
      marker.addTo(layer);
    };
    for (const cluster of clusters) {
      if (cluster.count === 1) {
        renderPin(cluster.members[0]);
        continue;
      }
      // Deep zoom: members sharing one spot can never split by zooming
      // further, so show them as individual pins with a tiny spiral
      // offset (<= ~16px on screen — still on their city).
      if (zoom >= HUB_MAP_DEEP_ZOOM) {
        cluster.members.forEach((point, i) => {
          const home = map.latLngToContainerPoint([point.lat, point.lng]);
          const angle = i * 2.399963; // golden angle
          const radius = 8 + 4 * Math.sqrt(i);
          const spot = map.containerPointToLatLng(
            L.point(
              home.x + Math.cos(angle) * radius,
              home.y + Math.sin(angle) * radius,
            ),
          );
          renderPin(point, { lat: spot.lat, lng: spot.lng });
        });
        continue;
      }
      const tone =
        cluster.status === "Live"
          ? "ehm-cluster--live"
          : cluster.status === "Upcoming"
            ? "ehm-cluster--upcoming"
            : "ehm-cluster--muted";
      const size = cluster.count >= 100 ? 52 : cluster.count >= 10 ? 46 : 40;
      const icon = L.divIcon({
        html: `<span class="ehm-cluster ${tone}" aria-hidden="true">${cluster.count}</span>`,
        className: "ehm-cluster-marker",
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });
      const marker = L.marker([cluster.lat, cluster.lng], {
        icon,
        title: `${cluster.count} events — click to zoom in`,
      });
      marker.bindTooltip(
        `<strong>${cluster.count} events</strong><br>Click to zoom in`,
        {
          direction: "top",
          offset: [0, -size / 2],
          className: "ehm-tooltip",
        },
      );
      marker.on("click", () => {
        map.fitBounds(
          L.latLngBounds(
            [cluster.minLat, cluster.minLng],
            [cluster.maxLat, cluster.maxLng],
          ).pad(0.15),
          { maxZoom: HUB_MAP_DEEP_ZOOM + 1, animate: true },
        );
      });
      marker.addTo(layer);
    }
  }, [mapReady, points, zoom]);

  return (
    <div
      className="eh-map-wrap"
      data-testid="hub-map"
      data-plotted={points.length}
      data-unplotted={unplotted.length}
      data-total={events.length}
    >
      <h3>Events on the map</h3>
      <div className="eh-map-sub" data-testid="hub-map-plotted">
        {points.length} of {events.length} filtered{" "}
        {events.length === 1 ? "event" : "events"} plotted
      </div>
      <div
        ref={containerRef}
        className="ehm-map"
        data-testid="hub-map-leaflet"
        role="application"
        aria-label={`Map of India with ${points.length} events plotted in clusters`}
      />
      {unplotted.length > 0 && (
        <p className="ehm-note" data-testid="hub-map-note">
          {unplotted.length} of {events.length} filtered{" "}
          {events.length === 1 ? "event" : "events"} {unplotted.length === 1 ? "has" : "have"} no
          published location and {unplotted.length === 1 ? "is" : "are"} not
          shown on the map
        </p>
      )}
      <div className="ehm-legend" aria-label="Map legend">
        <span className="ehm-legend-item">
          <i className="ehm-pin ehm-pin--live" aria-hidden="true" /> Live
        </span>
        <span className="ehm-legend-item">
          <i className="ehm-pin ehm-pin--upcoming" aria-hidden="true" /> Upcoming
        </span>
        <span className="ehm-legend-item">
          <i className="ehm-pin ehm-pin--muted" aria-hidden="true" /> Completed / not published
        </span>
        <span className="ehm-legend-item">
          <i className="ehm-cluster ehm-cluster--upcoming ehm-cluster--legend" aria-hidden="true">12</i> Cluster — events in one area, click to zoom in
        </span>
        <span className="ehm-legend-note">
          Pins are city-level approximate unless a verified venue is published.
        </span>
      </div>
    </div>
  );
}

export default EventsHubMap;
