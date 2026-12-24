import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ChevronDown, ChevronUp, Crosshair, MapPin, Radio, X } from "lucide-react";
import {
  coverageOf,
  clockLabel,
  dates,
  diffDays,
  medalTallyFor,
  phase,
  summarizeLiveEvents,
  tier,
  type CoveredEvent,
} from "@shared/coverage";
import { cleanSportLabel, dedupePlaceParts, eventCanonicalPath } from "@shared/events-directory";
import {
  clusterHubMapPoints,
  HUB_MAP_DEEP_ZOOM,
  type HubEvent,
  type HubMapPoint,
} from "@/components/events/events-hub-model";
import { HUB_MAP_CENTER, HUB_MAP_ZOOM } from "@/components/events/events-hub-map";
import { clusterBeaconSpec, haversineKm, isIndiaHostedEvent, resolveRadarCoords } from "@/components/events/live-radar-utils";
import { usePrefs } from "@/lib/prefs";

export { isIndiaHostedEvent, resolveRadarCoords };

const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTR =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

const INDIA_BOUNDS = L.latLngBounds([5.5, 65.5], [38.5, 99.5]);

function clampIndiaCoord(lat: number, lng: number): [number, number] {
  return [Math.min(37.6, Math.max(6.2, lat)), Math.min(98.2, Math.max(66.8, lng))];
}

const esc = (s: string): string =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function toHubEvent(
  e: CoveredEvent,
  radarPhase: "ongoing" | "upcoming",
  coords: [number, number],
): HubEvent {
  return {
    id: e.event_id,
    name: e.event_name,
    sport: e.sport,
    city: e.city || e.state_or_union_territory || "India",
    state: e.state_or_union_territory || "India",
    gender: e.gender_category || "Open",
    status: radarPhase === "ongoing" ? "Live" : "Upcoming",
    registration: "Not published",
    month: "",
    date: e.start_date ? dates(e.start_date, e.end_date) : "Dates TBA",
    start: e.start_date ?? null,
    end: e.end_date ?? e.start_date ?? null,
    type: e.event_type || "Tournament",
    latitude: coords[0],
    longitude: coords[1],
    coordinate_source: "city",
    country: e.country || "India",
  };
}

function sortClusterEvents(list: CoveredEvent[], today: string): CoveredEvent[] {
  return [...list].sort((a, b) => {
    const aLive = phase(a, today) === "ongoing" ? 0 : 1;
    const bLive = phase(b, today) === "ongoing" ? 0 : 1;
    if (aLive !== bLive) return aLive - bLive;
    const dt = (a.start_date || "9999-99-99").localeCompare(b.start_date || "9999-99-99");
    if (dt !== 0) return dt;
    return a.event_name.localeCompare(b.event_name);
  });
}

function primaryCityName(raw?: string | null): string {
  return String(raw ?? "")
    .split(/[,&/;]+/)[0]
    .trim();
}

export type LiveRadarFilter = "all" | "live" | "upcoming";

interface DockedPanelState {
  title: string;
  subtitle: string;
  events: CoveredEvent[];
}

export interface LiveRadarMapProps {
  events: (CoveredEvent & { latitude?: number | null; longitude?: number | null })[];
  today: string;
  mode?: "full" | "preview";
  onSelectEventCard?: (eventId: string) => void;
  onPreviewNavigate?: () => void;
}

export function LiveRadarMap({
  events,
  today,
  mode = "full",
  onSelectEventCard,
  onPreviewNavigate,
}: LiveRadarMapProps) {
  const isPreview = mode === "preview";
  const { resolvedTheme } = usePrefs();
  const [domTheme, setDomTheme] = useState<"dark" | "light">(() =>
    typeof document !== "undefined" && document.documentElement.dataset.theme === "light" ? "light" : "dark",
  );
  useEffect(() => {
    if (typeof document === "undefined") return;
    const sync = () => {
      const next = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      setDomTheme(next);
    };
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    return () => obs.disconnect();
  }, [resolvedTheme]);
  const activeTheme: "dark" | "light" = resolvedTheme === "light" || domTheme === "light" ? "light" : "dark";

  const [filter, setFilter] = useState<LiveRadarFilter>("all");
  const [activeHotspot, setActiveHotspot] = useState<string>("all-india");
  const [nearNotice, setNearNotice] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [zoom, setZoom] = useState(HUB_MAP_ZOOM);
  const [wheelActive, setWheelActive] = useState(false);
  const [selectedPanel, setSelectedPanel] = useState<DockedPanelState | null>(null);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [abroadOpen, setAbroadOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const tilesRef = useRef<L.TileLayer | null>(null);
  const wheelActiveRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const targetZoomRef = useRef<number>(HUB_MAP_ZOOM);
  const cursorLatLngRef = useRef<L.LatLng | null>(null);
  const onSelectRef = useRef(onSelectEventCard);
  onSelectRef.current = onSelectEventCard;

  const {
    live,
    next,
    liveTotalCount,
    upcoming14TotalCount,
    liveIndiaCount,
    liveAbroadCount,
    upcomingIndiaCount,
    upcomingAbroadCount,
  } = useMemo(() => summarizeLiveEvents(events, today), [events, today]);

  const { indiaPoints, abroadEvents, eventById } = useMemo(() => {
    const mapById = new Map<string, CoveredEvent>();
    const pts: HubMapPoint[] = [];
    const abroad: { ev: CoveredEvent; status: "ongoing" | "upcoming" }[] = [];

    type RadarInputEvent = CoveredEvent & { coordinate_source?:string|null; latitude?: number | null; longitude?: number | null };
    const addBucket = (list: RadarInputEvent[], radarPhase: "ongoing" | "upcoming") => {
      for (const ev of list) {
        mapById.set(ev.event_id, ev);
        if (!isIndiaHostedEvent(ev)) {
          abroad.push({ ev, status: radarPhase });
          continue;
        }
        const coords = resolveRadarCoords(ev);
        if (!coords) continue;
        pts.push({
          event: toHubEvent(ev, radarPhase, coords),
          lat: coords[0],
          lng: coords[1],
          tier: ev.coordinate_source==="venue" ? "venue" : ev.coordinate_source==="state"||!ev.city ? "state-capital" : "city",
        });
      }
    };

    addBucket(live, "ongoing");
    addBucket(next, "upcoming");

    return {
      indiaPoints: pts,
      abroadEvents: abroad,
      eventById: mapById,
    };
  }, [live, next]);

  const visibleAbroadEvents = useMemo(() => {
    if (filter === "live") return abroadEvents.filter((x) => x.status === "ongoing");
    if (filter === "upcoming") return abroadEvents.filter((x) => x.status === "upcoming");
    return abroadEvents;
  }, [abroadEvents, filter]);

  const visiblePoints = useMemo(() => {
    if (filter === "live") return indiaPoints.filter((p) => p.event.status === "Live");
    if (filter === "upcoming") return indiaPoints.filter((p) => p.event.status !== "Live");
    return indiaPoints;
  }, [indiaPoints, filter]);

  /* Dynamic top active Indian cities / events for bottom flyTo() strip */
  const hotspots = useMemo(() => {
    const candidates = [...indiaPoints]
      .map((pt) => {
        const raw = eventById.get(pt.event.id);
        const c = raw ? coverageOf(raw) : {};
        const scoreBoost = (pt.event.status === "Live" ? 100 : 10) + (c.dailyScoreSummary || c.medalTally ? 40 : 0) + (raw ? tier(raw) * 8 : 0);
        return { pt, raw, scoreBoost };
      })
      .sort((a, b) => b.scoreBoost - a.scoreBoost);

    const seenCities = new Set<string>();
    const out: { key: string; label: string; sub: string; lat: number; lng: number; eventId: string }[] = [];
    for (const item of candidates) {
      const city = primaryCityName(item.raw?.city || item.pt.event.city);
      if (!city || seenCities.has(city.toLowerCase())) continue;
      seenCities.add(city.toLowerCase());
      const c = item.raw ? coverageOf(item.raw) : {};
      const shortTag = c.medalTally ? "Medals" : item.pt.event.status === "Live" ? item.pt.event.sport : "Upcoming";
      out.push({
        key: item.pt.event.id,
        label: city,
        sub: shortTag,
        lat: item.pt.lat,
        lng: item.pt.lng,
        eventId: item.pt.event.id,
      });
      if (out.length >= 5) break;
    }
    return out;
  }, [indiaPoints, eventById]);

  const cancelSmoothZoom = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
      if (mapRef.current) {
        setZoom(mapRef.current.getZoom());
      }
    }
  }, []);

  /* Smooth camera centering keeping marker clear of docked panel + strictly inside India bounds */
  const focusMapPoint = useCallback((lat: number, lng: number, targetZoom: number) => {
    const map = mapRef.current;
    if (!map) return;
    cancelSmoothZoom();
    const clampedZoom = Math.min(16, Math.max(4, targetZoom));
    targetZoomRef.current = clampedZoom;
    const w = containerRef.current?.clientWidth ?? 0;
    const [cLat, cLng] = clampIndiaCoord(lat, lng);
    let dest: L.LatLngExpression = [cLat, cLng];
    if (w >= 760) {
      const px = map.project([cLat, cLng], clampedZoom);
      const shifted = map.unproject(px.add(L.point(145, 0)), clampedZoom);
      dest = clampIndiaCoord(shifted.lat, shifted.lng);
    } else {
      const px = map.project([cLat, cLng], clampedZoom);
      const shifted = map.unproject(px.add(L.point(0, 58)), clampedZoom);
      dest = clampIndiaCoord(shifted.lat, shifted.lng);
    }
    map.setView(dest, clampedZoom, { animate: true, duration: 0.35 });
  }, [cancelSmoothZoom]);

  const openDockedForEvents = useCallback(
    (title: string, raws: CoveredEvent[]) => {
      const sorted = sortClusterEvents(raws, today);
      if (!sorted.length) return;
      const liveN = sorted.filter((ev) => phase(ev, today) === "ongoing").length;
      const upN = sorted.length - liveN;
      const parts: string[] = [];
      if (liveN > 0) parts.push(`${liveN} Live`);
      if (upN > 0) parts.push(`${upN} Upcoming`);
      setSelectedPanel({
        title,
        subtitle: parts.join(" · ") || `${sorted.length} Events`,
        events: sorted,
      });
      setPanelCollapsed(false);
      if ((containerRef.current?.clientWidth ?? 1024) < 760) {
        setAbroadOpen(false);
      }
    },
    [today],
  );

  /* Init Leaflet map locked strictly to India bounds + custom SmoothWheelZoom (rAF) */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initialZoom = isPreview ? 4.3 : HUB_MAP_ZOOM;
    const map = L.map(containerRef.current, {
      center: HUB_MAP_CENTER,
      zoom: initialZoom,
      minZoom: 4,
      maxZoom: 18,
      maxBounds: INDIA_BOUNDS,
      maxBoundsViscosity: 0.9,
      zoomSnap: 0,
      zoomDelta: 0.5,
      zoomAnimation: true,
      zoomAnimationThreshold: 4,
      fadeAnimation: true,
      markerZoomAnimation: true,
      inertia: true,
      inertiaDeceleration: 3000,
      scrollWheelZoom: false,
      dragging: !isPreview,
      touchZoom: !isPreview,
      doubleClickZoom: !isPreview,
      boxZoom: !isPreview,
      keyboard: !isPreview,
      zoomControl: false,
      attributionControl: !isPreview,
    });
    targetZoomRef.current = initialZoom;
    if (!isPreview) {
      L.control.zoom({ position: "topleft" }).addTo(map);
    }
    markersRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    map.on("zoomend", () => {
      if (rafIdRef.current === null) {
        setZoom(map.getZoom());
      }
    });

    const activateWheel = () => {
      if (isPreview) return;
      wheelActiveRef.current = true;
      setWheelActive(true);
    };
    if (!isPreview) {
      map.on("click", activateWheel);
      map.on("mousedown", activateWheel);
      map.on("dragstart", activateWheel);
    }

    const tileLayer = L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTR,
      maxZoom: 19,
      keepBuffer: 4,
      updateWhenZooming: false,
    });
    tilesRef.current = tileLayer;
    tileLayer.addTo(map);
    mapRef.current = map;

    const timer = setTimeout(() => {
      map.invalidateSize();
      setMapReady(true);
    }, 40);

    const el = containerRef.current;

    const smoothZoomTick = () => {
      const m = mapRef.current;
      if (!m || !wheelActiveRef.current) {
        rafIdRef.current = null;
        return;
      }
      const cur = m.getZoom();
      const target = targetZoomRef.current;
      const diff = target - cur;
      if (Math.abs(diff) < 0.002) {
        if (Math.abs(diff) > 0 && cursorLatLngRef.current) {
          m.setZoomAround(cursorLatLngRef.current, target, { animate: false });
        }
        rafIdRef.current = null;
        setZoom(m.getZoom());
        return;
      }
      const nextZoom = cur + diff * 0.18;
      if (cursorLatLngRef.current) {
        m.setZoomAround(cursorLatLngRef.current, nextZoom, { animate: false });
      }
      rafIdRef.current = requestAnimationFrame(smoothZoomTick);
    };

    const SmoothWheelZoom = (e: WheelEvent) => {
      if (isPreview || !wheelActiveRef.current || !mapRef.current) return;
      e.preventDefault();
      e.stopPropagation();

      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 32;
      else if (e.deltaMode === 2) dy *= 400;

      // Normalize mouse wheel ticks and laptop trackpad / ctrl+pinch events
      const sensitivity = e.ctrlKey ? 0.012 : 0.0024;
      const deltaZoom = Math.max(-0.5, Math.min(0.5, -dy * sensitivity));
      if (Math.abs(deltaZoom) < 0.0001) return;

      const rect = el.getBoundingClientRect();
      cursorLatLngRef.current = map.containerPointToLatLng(
        L.point(e.clientX - rect.left, e.clientY - rect.top),
      );

      if (rafIdRef.current === null) {
        targetZoomRef.current = map.getZoom();
      }
      targetZoomRef.current = Math.min(
        map.getMaxZoom(),
        Math.max(map.getMinZoom(), targetZoomRef.current + deltaZoom),
      );

      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(smoothZoomTick);
      }
    };

    const disableWheel = () => {
      wheelActiveRef.current = false;
      setWheelActive(false);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
        if (mapRef.current) setZoom(mapRef.current.getZoom());
      }
    };
    el.addEventListener("wheel", SmoothWheelZoom, { passive: false });
    el.addEventListener("mouseleave", disableWheel);
    const onResize = () => map.invalidateSize();
    window.addEventListener("resize", onResize);

    return () => {
      clearTimeout(timer);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      el.removeEventListener("wheel", SmoothWheelZoom);
      el.removeEventListener("mouseleave", disableWheel);
      window.removeEventListener("resize", onResize);
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
      userLayerRef.current = null;
      tilesRef.current = null;
      setMapReady(false);
    };
  }, [isPreview]);

  /* Plot high-contrast emerald & amber radar beacons (no floating popups!) */
  useEffect(() => {
    if (!mapReady || !mapRef.current || !markersRef.current) return;
    const map = mapRef.current;
    const layer = markersRef.current;
    layer.clearLayers();
    if (!visiblePoints.length) return;

    const clusters = clusterHubMapPoints(visiblePoints, zoom);

    const bindSelection = (marker: L.Marker, raws: CoveredEvent[], lat: number, lng: number, label: string, nextZoom: number) => {
      marker.on("click", () => {
        if (isPreview) {
          onPreviewNavigate?.();
          return;
        }
        focusMapPoint(lat, lng, nextZoom);
        openDockedForEvents(label, raws);
      });
    };

    const makeBeacon = (point: HubMapPoint, spotLat: number, spotLng: number) => {
      const isLive = point.event.status === "Live";
      const spec = clusterBeaconSpec(1);
      const icon = L.divIcon({
        html: isLive
          ? `<span class="mi-radar-pin mi-radar-pin--live"><b class="mi-radar-core"></b></span>`
          : `<span class="mi-radar-pin mi-radar-pin--upcoming"><b class="mi-radar-core"></b></span>`,
        className: "mi-radar-marker",
        iconSize: [spec.diameter, spec.diameter],
        iconAnchor: [spec.diameter / 2, spec.diameter / 2],
      });
      const marker = L.marker([spotLat, spotLng], {
        icon,
        title: point.event.name,
        zIndexOffset: isLive ? 1000 : 200,
      });
      const raw = eventById.get(point.event.id);
      if (raw) {
        const cityLabel = primaryCityName(raw.city || raw.state_or_union_territory) || "India Venue";
        bindSelection(marker, [raw], spotLat, spotLng, cityLabel, Math.max(zoom, 9.5));
      } else if (isPreview) {
        marker.on("click", () => onPreviewNavigate?.());
      }
      if (!isPreview) {
        marker.bindTooltip(`<strong>${esc(point.event.name)}</strong><br>${esc(point.event.city)}`, {
          direction: "top",
          offset: [0, -10],
          className: "mi-radar-tooltip",
        });
      }
      marker.addTo(layer);
    };

    for (const cluster of clusters) {
      if (cluster.count === 1) {
        const pt = cluster.members[0];
        makeBeacon(pt, pt.lat, pt.lng);
        continue;
      }
      if (!isPreview && zoom >= HUB_MAP_DEEP_ZOOM) {
        cluster.members.forEach((pt, idx) => {
          const home = map.latLngToContainerPoint([pt.lat, pt.lng]);
          const angle = idx * 2.399963;
          const radius = 10 + 5 * Math.sqrt(idx);
          const spot = map.containerPointToLatLng(
            L.point(home.x + Math.cos(angle) * radius, home.y + Math.sin(angle) * radius),
          );
          makeBeacon(pt, spot.lat, spot.lng);
        });
        continue;
      }
      const hasLive = cluster.status === "Live";
      const spec = clusterBeaconSpec(cluster.count);
      const icon = L.divIcon({
        html: hasLive
          ? `<span class="mi-radar-cluster mi-radar-cluster--live ${spec.tierClass} ${spec.textClass}" style="width:${spec.diameter}px;height:${spec.diameter}px"><span>${cluster.count}</span></span>`
          : `<span class="mi-radar-cluster mi-radar-cluster--upcoming ${spec.tierClass} ${spec.textClass}" style="width:${spec.diameter}px;height:${spec.diameter}px"><span>${cluster.count}</span></span>`,
        className: "mi-radar-marker",
        iconSize: [spec.diameter, spec.diameter],
        iconAnchor: [spec.diameter / 2, spec.diameter / 2],
      });
      const marker = L.marker([cluster.lat, cluster.lng], {
        icon,
        title: `${cluster.count} events in cluster`,
        zIndexOffset: hasLive ? 1200 : 300,
      });
      const raws = cluster.members
        .map((m) => eventById.get(m.event.id))
        .filter((x): x is CoveredEvent => Boolean(x));
      if (raws.length) {
        const primaryCity = primaryCityName(raws[0].city || raws[0].state_or_union_territory) || "India Cluster";
        bindSelection(marker, raws, cluster.lat, cluster.lng, primaryCity, Math.max(zoom + 1.5, 7.5));
      } else if (isPreview) {
        marker.on("click", () => onPreviewNavigate?.());
      }
      if (!isPreview) {
        const cLabel = primaryCityName(raws[0]?.city || raws[0]?.state_or_union_territory) || "India Hub";
        marker.bindTooltip(`<strong>${esc(cLabel)}</strong><br>${cluster.count} active events`, {
          direction: "top",
          offset: [0, -14],
          className: "mi-radar-tooltip",
        });
      }
      marker.addTo(layer);
    }
  }, [mapReady, visiblePoints, zoom, eventById, isPreview, onPreviewNavigate, focusMapPoint, openDockedForEvents]);

  const flyToHotspot = useCallback(
    (key: string, label?: string, lat?: number, lng?: number, eventId?: string) => {
      setActiveHotspot(key);
      const map = mapRef.current;
      if (!map) return;
      if (key === "all-india" || lat === undefined || lng === undefined) {
        cancelSmoothZoom();
        targetZoomRef.current = HUB_MAP_ZOOM;
        setSelectedPanel(null);
        map.setView(HUB_MAP_CENTER, HUB_MAP_ZOOM, { animate: true, duration: 0.35 });
        return;
      }
      const normLabel = (label || "").trim().toLowerCase();
      const matchingRaws = visiblePoints
        .filter((pt) => {
          const r = eventById.get(pt.event.id);
          if (!r) return false;
          if (r.event_id === eventId) return true;
          const ptCity = primaryCityName(r.city || r.state_or_union_territory).toLowerCase();
          return normLabel && ptCity === normLabel;
        })
        .map((pt) => eventById.get(pt.event.id))
        .filter((x): x is CoveredEvent => Boolean(x));

      const uniqueRaws = [...new Map(matchingRaws.map((ev) => [ev.event_id, ev])).values()];
      focusMapPoint(lat, lng, 10.5);
      if (uniqueRaws.length) {
        openDockedForEvents(label || primaryCityName(uniqueRaws[0].city) || "Active Hub", uniqueRaws);
      }
    },
    [visiblePoints, eventById, cancelSmoothZoom, focusMapPoint, openDockedForEvents],
  );

  const handleNearMe = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setNearNotice("Geolocation unavailable");
      setTimeout(() => setNearNotice(null), 3000);
      return;
    }
    setNearNotice("Locating…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const map = mapRef.current;
        const uLayer = userLayerRef.current;
        if (!map || !uLayer) return;
        uLayer.clearLayers();

        const userInIndia = INDIA_BOUNDS.contains([latitude, longitude]);
        if (userInIndia) {
          const userIcon = L.divIcon({
            html: `<span class="mi-radar-user-pin"><i></i></span>`,
            className: "mi-radar-marker",
            iconSize: [22, 22],
            iconAnchor: [11, 11],
          });
          L.marker([latitude, longitude], { icon: userIcon, title: "Your location" }).addTo(uLayer);
        }

        let nearest: { pt: HubMapPoint; km: number } | null = null;
        for (const pt of indiaPoints) {
          const km = Math.round(haversineKm(latitude, longitude, pt.lat, pt.lng));
          if (!nearest || km < nearest.km) nearest = { pt, km };
        }
        if (nearest) {
          const cityName = primaryCityName(nearest.pt.event.city) || nearest.pt.event.city;
          setNearNotice(
            userInIndia
              ? `Nearest: ${cityName} · ${nearest.km} km`
              : `Outside India · nearest hub: ${cityName}`,
          );
          const cityEvents = indiaPoints
            .filter((p) => primaryCityName(p.event.city).toLowerCase() === cityName.toLowerCase())
            .map((p) => eventById.get(p.event.id))
            .filter((x): x is CoveredEvent => Boolean(x));
          const uniqueNearest = [...new Map(cityEvents.map((ev) => [ev.event_id, ev])).values()];
          const fallbackEv = eventById.get(nearest.pt.event.id);
          const panelEvents = uniqueNearest.length ? uniqueNearest : fallbackEv ? [fallbackEv] : [];
          focusMapPoint(nearest.pt.lat, nearest.pt.lng, userInIndia && nearest.km <= 180 ? 9.5 : 8.5);
          if (panelEvents.length) {
            openDockedForEvents(cityName, panelEvents);
          }
        } else {
          cancelSmoothZoom();
          targetZoomRef.current = HUB_MAP_ZOOM;
          setNearNotice("Showing All India");
          map.setView(HUB_MAP_CENTER, HUB_MAP_ZOOM, { animate: true, duration: 0.35 });
        }
      },
      () => {
        setNearNotice("Location off · showing All India");
        setTimeout(() => setNearNotice(null), 3200);
      },
      { enableHighAccuracy: false, timeout: 6500, maximumAge: 300000 },
    );
  }, [indiaPoints, eventById, cancelSmoothZoom, focusMapPoint, openDockedForEvents]);

  return (
    <div
      ref={wrapRef}
      className={`mi-radar-shell ${isPreview ? "is-preview" : "is-full"} ${activeTheme === "dark" ? "is-dark" : "is-light"} ${selectedPanel && !panelCollapsed ? "has-open-panel" : ""}`}
      data-testid={isPreview ? "home-live-radar-canvas" : "live-mission-radar"}
    >
      {!isPreview && (
        <div className="mi-radar-topbar">
          <div className="mi-radar-brand">
            <span className="mi-radar-dot" aria-hidden="true" />
            <span>Mission-Control Live Radar</span>
            <small>
              {filter === "live"
                ? `${liveIndiaCount} in India${liveAbroadCount > 0 ? ` · +${liveAbroadCount} abroad (${liveTotalCount} live)` : ""}`
                : filter === "upcoming"
                  ? `${upcomingIndiaCount} in India${upcomingAbroadCount > 0 ? ` · +${upcomingAbroadCount} abroad (${upcoming14TotalCount} upcoming)` : ""}`
                  : `${indiaPoints.length} India pins${liveAbroadCount + upcomingAbroadCount > 0 ? ` · +${liveAbroadCount} live, ${upcomingAbroadCount} upcoming abroad` : ""}`}
            </small>
          </div>
          <div className="mi-radar-filters" role="group" aria-label="Filter radar beacons">
            <button
              type="button"
              aria-pressed={filter === "all"}
              data-testid="radar-filter-all"
              onClick={() => {
                setFilter("all");
                setSelectedPanel(null);
              }}
            >
              All ({liveTotalCount + upcoming14TotalCount})
            </button>
            <button
              type="button"
              aria-pressed={filter === "live"}
              data-testid="radar-filter-live"
              onClick={() => {
                setFilter("live");
                setSelectedPanel(null);
              }}
            >
              <i className="mi-rf-dot is-live" aria-hidden="true" />
              Live Now ({liveTotalCount})
            </button>
            <button
              type="button"
              aria-pressed={filter === "upcoming"}
              data-testid="radar-filter-upcoming"
              onClick={() => {
                setFilter("upcoming");
                setSelectedPanel(null);
              }}
            >
              <i className="mi-rf-dot is-up" aria-hidden="true" />
              Upcoming 14d ({upcoming14TotalCount})
            </button>
          </div>
        </div>
      )}

      <div className="mi-radar-stage">
        <div
          ref={containerRef}
          className="mi-radar-canvas"
          data-testid={isPreview ? "home-radar-leaflet" : "live-radar-leaflet"}
          role={isPreview ? "button" : "application"}
          aria-label="Live Indian sports mission-control radar map"
          onClick={isPreview ? onPreviewNavigate : undefined}
        />

        {!isPreview && (
          <div className="mi-radar-tl">
            <button
              type="button"
              className="mi-radar-near-btn"
              onClick={handleNearMe}
              data-testid="radar-near-me"
              title="Find live & upcoming sports near you"
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Near Me</span>
            </button>
            {!wheelActive && (
              <span className="mi-radar-zoom-hint" aria-live="polite">
                Click map to zoom
              </span>
            )}
            {nearNotice && (
              <span className="mi-radar-near-pill" role="status">
                {nearNotice}
              </span>
            )}
          </div>
        )}

        {/* Collapsible bottom-left India Abroad dock */}
        {!isPreview && visibleAbroadEvents.length > 0 && (() => {
          const visAbroadLive = visibleAbroadEvents.filter((x) => x.status === "ongoing").length;
          const visAbroadUp = visibleAbroadEvents.filter((x) => x.status === "upcoming").length;
          const abroadParts: string[] = [];
          if (visAbroadLive > 0) abroadParts.push(`${visAbroadLive} Live`);
          if (visAbroadUp > 0) abroadParts.push(`${visAbroadUp} Upcoming`);
          return (
          <div
            className={`mi-india-abroad ${abroadOpen ? "is-open" : "is-collapsed"}`}
            data-testid="india-abroad-dock"
            aria-label="India Abroad"
          >
            <button
              type="button"
              className="mi-ia-toggle"
              aria-expanded={abroadOpen}
              onClick={() => {
                setAbroadOpen((open) => {
                  const nextOpen = !open;
                  if (nextOpen && (containerRef.current?.clientWidth ?? 1024) < 760) {
                    setPanelCollapsed(true);
                  }
                  return nextOpen;
                });
              }}
            >
              <span className="mi-ia-head-lbl">
                <Radio className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                <span>India Abroad · {abroadParts.join(" · ")}</span>
              </span>
              {abroadOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
            {abroadOpen && (
              <div className="mi-ia-list">
                {visibleAbroadEvents.slice(0, 4).map(({ ev, status }) => {
                  const ds = coverageOf(ev).dailyScoreSummary;
                  return (
                    <div key={ev.event_id} className="mi-ia-item">
                      <div className="mi-ia-meta">
                        <a href={eventCanonicalPath(ev)} className="mi-ia-name">
                          {ev.event_name}
                        </a>
                        <small>
                          {ev.city}
                          {ev.country ? `, ${ev.country}` : ""} · {status === "ongoing" ? "LIVE" : "UPCOMING"}
                        </small>
                        {ds?.seriesStatus && <span className="mi-ia-score">{ds.seriesStatus}</span>}
                      </div>
                      {onSelectEventCard && (
                        <button
                          type="button"
                          className="mi-ia-btn"
                          onClick={() => onSelectEventCard(ev.event_id)}
                        >
                          Card ↓
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          );
        })()}

        {/* Docked right-hand frosted-glass Event Panel (desktop) / collapsible drawer (mobile) */}
        {!isPreview && selectedPanel && (
          <aside
            className={`mi-radar-dock-panel ${panelCollapsed ? "is-collapsed" : ""}`}
            data-testid="radar-docked-panel"
            aria-label={`${selectedPanel.title} live events`}
          >
            <div className="mi-dp-head">
              <div
                className="mi-dp-title-wrap"
                onClick={() => setPanelCollapsed((v) => !v)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPanelCollapsed((v) => !v);
                  }
                }}
              >
                <p className="mi-dp-city">{selectedPanel.title}</p>
                <p className="mi-dp-sub">{selectedPanel.subtitle}</p>
              </div>
              <div className="mi-dp-head-btns">
                <button
                  type="button"
                  className="mi-dp-icon-btn mi-dp-collapse-btn"
                  aria-label={panelCollapsed ? "Expand event panel" : "Collapse event panel"}
                  aria-expanded={!panelCollapsed}
                  onClick={() => setPanelCollapsed((v) => !v)}
                >
                  {panelCollapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  className="mi-dp-icon-btn"
                  aria-label="Close event panel"
                  data-testid="radar-panel-close"
                  onClick={() => setSelectedPanel(null)}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!panelCollapsed && (
              <div className="mi-dp-scroll">
                {selectedPanel.events.map((ev) => {
                  const p = phase(ev, today);
                  const isLive = p === "ongoing";
                  const dayNum = ev.start_date ? Math.max(1, 1 + diffDays(ev.start_date, today)) : 1;
                  const statusText = isLive ? `DAY ${dayNum} LIVE` : "UPCOMING";
                  const c = coverageOf(ev);
                  const ds = c.dailyScoreSummary;
                  const tally = medalTallyFor(c);
                  const place = dedupePlaceParts(ev.city, ev.state_or_union_territory).join(", ") || "India";
                  const nextSession = c.schedule?.find((s) => s.date >= today) ?? c.schedule?.[0];
                  const timing = nextSession
                    ? `${dates(nextSession.date, nextSession.end)} · ${clockLabel(nextSession.time)}`
                    : ev.start_date
                      ? dates(ev.start_date, ev.end_date)
                      : "Dates TBA";
                  const summaryLine =
                    ds?.seriesStatus ||
                    (tally?.entries[0]
                      ? `#1 ${tally.entries[0].team} (${tally.entries[0].gold}G · ${tally.entries[0].total} medals)`
                      : "") ||
                    ds?.latestScoreline ||
                    "";
                  return (
                    <article key={ev.event_id} className="mi-rp-card">
                      <div className="mi-rp-top">
                        <span className={`mi-rp-badge ${isLive ? "is-live" : "is-up"}`}>{statusText}</span>
                        {cleanSportLabel(ev.sport) && <span className="mi-rp-sport">{cleanSportLabel(ev.sport)}</span>}
                      </div>
                      <h4 className="mi-rp-title">{ev.event_name}</h4>
                      <p className="mi-rp-place">
                        <MapPin className="inline h-3 w-3 mr-1 opacity-75" aria-hidden="true" />
                        {place}
                      </p>
                      {summaryLine && <p className="mi-rp-summary">{summaryLine}</p>}
                      <p className="mi-rp-time">{timing}</p>
                      <div className="mi-rp-actions">
                        <a className="mi-rp-hub" href={eventCanonicalPath(ev)}>
                          Open Hub →
                        </a>
                        {onSelectEventCard && (
                          <button
                            type="button"
                            className="mi-rp-view"
                            onClick={() => onSelectEventCard(ev.event_id)}
                          >
                            View Card ↓
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </aside>
        )}

        {!isPreview && hotspots.length > 0 && (
          <div className="mi-radar-hotspots" data-testid="radar-hotspot-strip" aria-label="Fly to live hotspot">
            <button
              type="button"
              aria-pressed={activeHotspot === "all-india"}
              onClick={() => flyToHotspot("all-india")}
            >
              All India
            </button>
            {hotspots.map((h) => (
              <button
                key={h.key}
                type="button"
                aria-pressed={activeHotspot === h.key}
                onClick={() => flyToHotspot(h.key, h.label, h.lat, h.lng, h.eventId)}
              >
                <span>{h.label}</span>
                <small>{h.sub}</small>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default LiveRadarMap;
