/**
 * v1.4.129 — the Map view is a real India map (Leaflet + Esri tiles)
 * plotting the filtered events.
 *
 * Pins the 4-tier location resolution against the real 389-event
 * directory (same fixture loader as v1-4-128.test.ts), the state-hub
 * and capital fallbacks, the pin helpers, and the page/component wiring.
 * The Leaflet component itself cannot be imported in this node
 * environment (Leaflet needs `window`), so its wiring is pinned at
 * source level and its behaviour (pins render, pin click opens the
 * correct detail modal, filter change updates pins) is verified by the
 * headless-browser rendered check.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { REGISTRATION_OVERRIDE_SEED } from "../../server/registration-overrides";
import {
  buildHubVocabulary,
  clusterHubMapPoints,
  emptyHubFilters,
  filterHubEvents,
  hubHeroMeta,
  hubMapPinClass,
  isIndiaVenueCoord,
  mapToHubEvent,
  pickStateHubCity,
  resolveHubMapPoint,
  resolveHubMapPoints,
  type DirectoryPageEvent,
  type HubEvent,
  type HubVocabulary,
} from "@/components/events/events-hub-model";
import { CITY_COORDS, STATE_CAPITAL_COORDS } from "@/lib/india-map";
import { kpiNumbers, liveStatus } from "@shared/events-directory";
import { buildHubPageEvents, getHubVisibleEvents } from "@/pages/events";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
const TODAY = "2026-11-26"; // the preview's snapshot date

/** The real 389-event directory, as the live endpoint serves it. */
function loadRealHubEvents(): HubEvent[] {
  const rows2026 = JSON.parse(
    read("server/data/verified-events-2026.json"),
  ) as Record<string, unknown>[];
  const rows2027 = JSON.parse(
    read("server/data/verified-events-2027.json"),
  ) as Record<string, unknown>[];
  const overrides = new Map(
    REGISTRATION_OVERRIDE_SEED.map((o) => [o.event_id, o]),
  );
  const directory = [...rows2026, ...rows2027].map((row) => {
    const override = overrides.get(String(row.event_id));
    return {
      ...row,
      effective_registration_deadline:
        override?.deadline ?? (row.registration_deadline as string | null) ?? null,
    } as unknown as DirectoryPageEvent;
  });
  return buildHubPageEvents(directory, TODAY);
}

function hubEvent(partial: Partial<HubEvent> & { name: string }): HubEvent {
  return {
    id: partial.id ?? partial.name,
    name: partial.name,
    sport: partial.sport ?? "Cricket",
    city: partial.city ?? "Mumbai",
    state: partial.state ?? "Maharashtra",
    gender: partial.gender ?? "Men",
    status: partial.status ?? "Upcoming",
    registration: partial.registration ?? "Not published",
    month: partial.month ?? "November",
    date: partial.date ?? "26 November 2026",
    start: partial.start ?? null,
    end: partial.end ?? null,
    type: partial.type ?? "National championship",
    deadline: partial.deadline ?? null,
    competition_level: partial.competition_level ?? null,
    age_category: partial.age_category ?? null,
    organizer: partial.organizer ?? null,
    latitude: partial.latitude ?? null,
    longitude: partial.longitude ?? null,
    country: partial.country ?? null,
  };
}

/** A vocabulary where a state has known cities with known counts. */
function vocabWith(
  events: HubEvent[],
): HubVocabulary {
  return buildHubVocabulary(events);
}

describe("v1.4.129 — 4-tier resolution on the real 566-event directory", () => {
  it("venue 20 / city 176 / state-hub 137 / state-capital 182 / unplottable 51 → 515 plottable (v4.0.12)", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const { points, unplotted, tierCounts } = resolveHubMapPoints(events, vocab);
    expect(events).toHaveLength(566);
    expect(tierCounts).toEqual({
      venue: 20, // v4.0.9: v-210 BKC coordinates removed
      city: 176, // v4.0.12 // v4.0.11: v-165 Jeonju unplotted // v4.0.7: v-291 two-city name -> state-hub tier
      // v4.0.5: postponed v-315 has no city/state, unplottable.
      "state-hub": 137, // v4.0.12
      "state-capital": 182,
    });
    expect(points).toHaveLength(515); // v4.0.12 // v4.0.11 // v4.0.9: v-203 unplotted
    expect(unplotted).toHaveLength(51); // v4.0.12 // v4.0.11 // v4.0.9
    expect(points.length + unplotted.length).toBe(events.length);
    // Every point is inside India; every point belongs to a directory event.
    const ids = new Set(events.map((e) => e.id));
    for (const p of points) {
      expect(ids.has(p.event.id)).toBe(true);
      expect(p.lat).toBeGreaterThanOrEqual(5);
      expect(p.lat).toBeLessThanOrEqual(38);
      expect(p.lng).toBeGreaterThanOrEqual(67);
      expect(p.lng).toBeLessThanOrEqual(98);
    }
    // One point per plottable event — no duplicates, no invented extras.
    expect(new Set(points.map((p) => p.event.id)).size).toBe(515); // v4.0.12 // v4.0.11 // v4.0.9
  });

  it("the 51 unplottable are leagues with no single venue + foreign events — never plotted", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const { unplotted, points } = resolveHubMapPoints(events, vocab);
    const plottedIds = new Set(points.map((p) => p.event.id));
    const unplottedIds = new Set(unplotted.map((e) => e.id));
    // Multi-venue leagues (city/state "Not published").
    for (const id of ["v-001", "v-067", "v-083", "v-338"]) {
      expect(unplottedIds.has(id)).toBe(true);
      expect(plottedIds.has(id)).toBe(false);
    }
    // Foreign events: Qingdao, Montpellier, Chungcheong (South Korea).
    for (const id of ["v-342", "v-350", "v-366"]) {
      expect(unplottedIds.has(id)).toBe(true);
      expect(plottedIds.has(id)).toBe(false);
    }
    // No unplotted event shares an id with a plotted point.
    for (const id of unplottedIds) expect(plottedIds.has(id)).toBe(false);
  });

  it("venue tier wins over city: the event's own lat/lng are used verbatim", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    // v1.4.141: lat/lng alone no longer identifies a venue coordinate —
    // 246 rows now carry city-centre coordinates (coordinate_source
    // "city"). Only the 21 venue-sourced rows take the venue tier.
    const venueEvents = events.filter((e) => e.coordinate_source === "venue");
    expect(venueEvents).toHaveLength(20); // v4.0.9: v-210
    for (const ev of venueEvents) {
      const point = resolveHubMapPoint(ev, vocab);
      expect(point?.tier).toBe("venue");
      expect(point?.lat).toBe(ev.latitude);
      expect(point?.lng).toBe(ev.longitude);
    }
    // And no city-sourced row ever takes the venue tier, even though its
    // lat/lng sits in India bounds.
    const cityEvents = events.filter((e) => e.coordinate_source === "city");
    expect(cityEvents).toHaveLength(232); // v4.0.12 // v4.0.11: v-165 // v4.0.9: v-203
    for (const ev of cityEvents) {
      expect(resolveHubMapPoint(ev, vocab)?.tier).not.toBe("venue");
    }
  });

  it("mapToHubEvent passes lat/lng through, and null stays null", () => {
    const events = loadRealHubEvents();
    const withCoords = events.filter(
      (e) => e.latitude !== null && e.latitude !== undefined,
    );
    // v1.4.141: 21 venue + 133 city-enriched rows carry coordinates;
    // v1.4.146 adds 113 more city-enriched rows (246 total).
    expect(withCoords.length).toBe(252); // v4.0.12 // v4.0.11 // v4.0.9: v-203/v-210
    const without = events.filter((e) => e.latitude === null);
    expect(without.length).toBe(566 - 252); // v4.0.12 // v4.0.11 // v4.0.9
    // A hand-built row with null coords maps to null, not 0.
    const row = {
      event_id: "v-x",
      event_name: "X",
      sport: "Cricket",
      city: "Mumbai",
      state_or_union_territory: "Maharashtra",
      start_date: "2026-12-01",
      end_date: "2026-12-02",
      latitude: null,
      longitude: null,
    } as unknown as DirectoryPageEvent;
    const mapped = mapToHubEvent(row, TODAY);
    expect(mapped.latitude).toBeNull();
    expect(mapped.longitude).toBeNull();
  });
});

describe("v1.4.129 — tier fallbacks on hand-built fixtures", () => {
  it("city tier: a CITY_COORDS city resolves to its coordinates", () => {
    const vocab = vocabWith([hubEvent({ name: "A", city: "Mumbai" })]);
    const point = resolveHubMapPoint(
      hubEvent({ name: "A", city: "Mumbai", state: "Maharashtra" }),
      vocab,
    );
    expect(point?.tier).toBe("city");
    expect(point?.lat).toBe(CITY_COORDS.Mumbai[0]);
    expect(point?.lng).toBe(CITY_COORDS.Mumbai[1]);
  });

  it("state-hub: the most-events CITY_COORDS city in the state wins; ties go alphabetical", () => {
    // Karnataka: Bengaluru 3 events, Chikkamagaluru 1 → Bengaluru.
    const events = [
      hubEvent({ name: "B1", city: "Bengaluru", state: "Karnataka" }),
      hubEvent({ name: "B2", city: "Bengaluru", state: "Karnataka" }),
      hubEvent({ name: "B3", city: "Bengaluru", state: "Karnataka" }),
      hubEvent({ name: "C1", city: "Chikkamagaluru", state: "Karnataka" }),
    ];
    const vocab = vocabWith(events);
    expect(pickStateHubCity("Karnataka", vocab)).toBe("Bengaluru");
    const target = hubEvent({
      name: "T",
      city: "Mysuru",
      state: "Karnataka",
    });
    const point = resolveHubMapPoint(target, vocab);
    expect(point?.tier).toBe("state-hub");
    expect(point?.lat).toBe(CITY_COORDS.Bengaluru[0]);
    expect(point?.lng).toBe(CITY_COORDS.Bengaluru[1]);

    // Tie: Bengaluru 1, Chikkamagaluru 1 → alphabetical (Bengaluru).
    const tieEvents = [
      hubEvent({ name: "B1", city: "Bengaluru", state: "Karnataka" }),
      hubEvent({ name: "C1", city: "Chikkamagaluru", state: "Karnataka" }),
    ];
    const tieVocab = vocabWith(tieEvents);
    expect(pickStateHubCity("Karnataka", tieVocab)).toBe("Bengaluru");
  });

  it("state-capital: a state with no CITY_COORDS city falls through to its capital", () => {
    const vocab = vocabWith([
      hubEvent({ name: "R1", city: "Udaipur", state: "Rajasthan" }),
    ]);
    expect(pickStateHubCity("Rajasthan", vocab)).toBeNull();
    const target = hubEvent({
      name: "T",
      city: "Udaipur",
      state: "Rajasthan",
    });
    const point = resolveHubMapPoint(target, vocab);
    expect(point?.tier).toBe("state-capital");
    expect(point?.lat).toBe(26.915);
    expect(point?.lng).toBe(75.82);
  });

  it("unplottable: no coords, unknown city, state with no hub and no capital → null (never invented)", () => {
    const vocab = vocabWith([
      hubEvent({ name: "K1", city: "Seoul", state: "Chungcheong" }),
    ]);
    // Chungcheong is deliberately absent from STATE_CAPITAL_COORDS.
    expect(STATE_CAPITAL_COORDS["Chungcheong"]).toBeUndefined();
    const point = resolveHubMapPoint(
      hubEvent({ name: "T", city: "Seoul", state: "Chungcheong" }),
      vocab,
    );
    expect(point).toBeNull();
    // And a league with no place at all.
    const league = resolveHubMapPoint(
      hubEvent({ name: "L", city: "Not published", state: "Not published" }),
      vocab,
    );
    expect(league).toBeNull();
  });

  it("a lat/lng outside India falls through instead of plotting abroad", () => {
    const vocab = vocabWith([hubEvent({ name: "A", city: "Mumbai" })]);
    // London coordinates with no Indian city/state: unplottable.
    const foreign = resolveHubMapPoint(
      hubEvent({
        name: "F",
        city: "London",
        state: "Not published",
        latitude: 51.5074,
        longitude: -0.1278,
      }),
      vocab,
    );
    expect(foreign).toBeNull();
    // Zero coordinates are not a venue either.
    const zero = resolveHubMapPoint(
      hubEvent({
        name: "Z",
        city: "Not published",
        state: "Not published",
        latitude: 0,
        longitude: 0,
      }),
      vocab,
    );
    expect(zero).toBeNull();
    expect(isIndiaVenueCoord(0, 0)).toBe(false);
    expect(isIndiaVenueCoord(51.5, -0.12)).toBe(false);
    expect(isIndiaVenueCoord(13.08, 80.27)).toBe(true);
  });
});

describe("v1.4.129 — STATE_CAPITAL_COORDS", () => {
  it("all capitals are within India bounds", () => {
    const entries = Object.entries(STATE_CAPITAL_COORDS);
    expect(entries.length).toBe(19);
    for (const [state, [lat, lng]] of entries) {
      expect(lat, state).toBeGreaterThanOrEqual(5);
      expect(lat, state).toBeLessThanOrEqual(38);
      expect(lng, state).toBeGreaterThanOrEqual(67);
      expect(lng, state).toBeLessThanOrEqual(98);
    }
  });

  it("Haryana reuses the verified Chandigarh CITY_COORDS entry; Chungcheong is absent", () => {
    expect(STATE_CAPITAL_COORDS["Haryana"]).toEqual(CITY_COORDS.Chandigarh);
    expect("Chungcheong" in STATE_CAPITAL_COORDS).toBe(false);
    expect(STATE_CAPITAL_COORDS["Tamil Nadu"]).toEqual([13.0825, 80.275]);
    expect(STATE_CAPITAL_COORDS["Delhi"]).toEqual([28.6139, 77.2089]);
    expect(STATE_CAPITAL_COORDS["Rajasthan"]).toEqual([26.915, 75.82]);
    expect(STATE_CAPITAL_COORDS["Ladakh"]).toEqual([34.1529, 77.5773]);
  });
});

describe("v1.4.129 — the plotted set follows the filters", () => {
  it("Cricket filter: 30 events → 24 plotted, 6 unplotted (v4.0.12)", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const filtered = filterHubEvents(events, { ...emptyHubFilters(), sport: ["Cricket"] }, TODAY);
    expect(filtered).toHaveLength(30);
    const { points, unplotted, tierCounts } = resolveHubMapPoints(filtered, vocab);
    expect(points).toHaveLength(24); // v4.0.12
    expect(unplotted).toHaveLength(6); // v4.0.12
    expect(tierCounts).toEqual({
      venue: 1,
      city: 10, // v4.0.12 // v4.0.7: v-291 two-city name -> state-hub tier
      "state-hub": 7, // v4.0.12 // v4.0.7: v-291 two-city name
      "state-capital": 6,
    });
    // The plotted set is exactly the plottable part of the filtered set.
    expect(new Set(points.map((p) => p.event.id))).toEqual(
      new Set(filtered.filter((e) => !unplotted.includes(e)).map((e) => e.id)),
    );
  });

  it("a different filter gives a different plotted set and unplotted count", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const badminton = filterHubEvents(
      events,
      { ...emptyHubFilters(), sport: ["Badminton"] },
      TODAY,
    );
    const cricket = filterHubEvents(
      events,
      { ...emptyHubFilters(), sport: ["Cricket"] },
      TODAY,
    );
    const b = resolveHubMapPoints(badminton, vocab);
    const c = resolveHubMapPoints(cricket, vocab);
    expect(b.points.length).not.toBe(c.points.length);
    expect(b.unplotted.length).not.toBe(c.unplotted.length);
    expect(b.points.length + b.unplotted.length).toBe(badminton.length);
    // The visible (filtered + sorted) list is what the map plots.
    const visible = getHubVisibleEvents(events, { ...emptyHubFilters(), sport: ["Cricket"] }, TODAY, "date");
    const v = resolveHubMapPoints(visible, vocab);
    expect(v.points.map((p) => p.event.id).sort()).toEqual(
      c.points.map((p) => p.event.id).sort(),
    );
  });
});

describe("v1.4.129 — pin styling and clustering (v1.4.132: the nudge is gone)", () => {
  it("pin class follows the date-driven status; only Live pulses", () => {
    expect(hubMapPinClass("Live")).toBe("ehm-pin ehm-pin--live");
    expect(hubMapPinClass("Upcoming")).toBe("ehm-pin ehm-pin--upcoming");
    expect(hubMapPinClass("Completed")).toBe("ehm-pin ehm-pin--muted");
    expect(hubMapPinClass("Not published")).toBe("ehm-pin ehm-pin--muted");
  });

  it("clustering groups same-city points into one bubble at their real location", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const { points } = resolveHubMapPoints(events, vocab);
    const clusters = clusterHubMapPoints(points, 4.8);
    // Fewer bubbles than pins, and the counts partition the plotted set.
    expect(clusters.length).toBeLessThan(points.length);
    expect(clusters.reduce((s, c) => s + c.count, 0)).toBe(points.length);
    // Every cluster centroid sits inside India (no pin in the sea or
    // across a border — the nudge's failure mode).
    for (const c of clusters) {
      expect(c.lat).toBeGreaterThanOrEqual(8);
      expect(c.lat).toBeLessThanOrEqual(37.5);
      expect(c.lng).toBeGreaterThanOrEqual(67);
      expect(c.lng).toBeLessThanOrEqual(98);
    }
    // Points sharing one exact spot always share one grid cell, so a
    // city's events are one bubble, not a scatter: take the most-shared
    // coordinate in the plotted set and check its events land in a
    // single cluster.
    const bySpot = new Map<string, number>();
    for (const p of points) {
      const key = `${p.lat},${p.lng}`;
      bySpot.set(key, (bySpot.get(key) ?? 0) + 1);
    }
    const [spot, spotCount] = [...bySpot.entries()].sort((a, b) => b[1] - a[1])[0];
    expect(spotCount).toBeGreaterThan(1);
    const [spotLat, spotLng] = spot.split(",").map(Number);
    const spotClusters = clusters.filter((c) =>
      c.members.some((m) => m.lat === spotLat && m.lng === spotLng),
    );
    expect(spotClusters).toHaveLength(1);
    expect(
      spotClusters[0].members.filter((m) => m.lat === spotLat && m.lng === spotLng),
    ).toHaveLength(spotCount);
    // The nudge is gone from the model entirely.
    const model = read("client/src/components/events/events-hub-model.ts");
    expect(model).not.toContain("nudgeHubPinPoints");
    expect(model).not.toContain("HUB_MAP_MIN_PIN_GAP");
  });
});

describe("v1.4.129 — page + component wiring", () => {
  it("the page renders the hub map on the visible set and drops the state-bar list", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("EventsHubMap");
    expect(page).toContain("events={visible}");
    expect(page).toContain("onOpen={openEvent}");
    expect(page).toContain("active={view === \"map\"}");
    expect(page).not.toContain("mapStateCounts");
    expect(page).not.toContain("pickMapState");
    expect(page).not.toContain("hub-map-state");
    expect(page).not.toContain("Events by state");
    expect(page).not.toContain("hubStateCounts");
  });

  it("the map component is a real Leaflet India map with the Esri + OSM pattern", () => {
    const map = read("client/src/components/events/events-hub-map.tsx");
    expect(map).toContain("L.map(");
    expect(map).toContain("server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}");
    expect(map).toContain("tile.openstreetmap.org/{z}/{x}/{y}.png");
    expect(map).toContain("tileerror");
    expect(map).toContain("[22.5, 79.0]");
    expect(map).toContain("HUB_MAP_ZOOM = 4.8");
    expect(map).toContain("zoom: HUB_MAP_ZOOM");
    expect(map).toContain("scrollWheelZoom: false");
    expect(map).toContain('position: "topright"');
    expect(map).toContain("invalidateSize()");
    expect(map).toContain("resolveHubMapPoints(events, vocab)");
    // One marker per point, titled with the event name, tooltip with
    // name + date, click opens the same detail modal as the card.
    expect(map).toContain("L.marker(");
    expect(map).toContain("title: point.event.name");
    expect(map).toContain("bindTooltip(");
    expect(map).toContain("point.event.date");
    expect(map).toContain('marker.on("click", () => onOpenRef.current(point.event))');
    // v1.4.132: clustered pins, not one marker per event and no nudge.
    // A cluster bubble shows its count; clicking it zooms in (fitBounds
    // on the members' extent); at deep zoom a shared-spot cluster opens
    // as individual pins with a tiny spiral offset. No new dependency:
    // the clustering is the model's own clusterHubMapPoints, not the
    // markercluster plugin.
    expect(map).toContain("clusterHubMapPoints(points, zoom)");
    expect(map).toContain("ehm-cluster");
    expect(map).toContain("cluster.count");
    expect(map).toContain("fitBounds(");
    expect(map).toContain("HUB_MAP_DEEP_ZOOM");
    expect(map).toContain("zoomend");
    expect(map).not.toContain("nudgeHubPinPoints");
    expect(map).not.toContain("MarkerCluster");
    expect(map).not.toContain("markercluster");
    // The old map is not resurrected: no Next-3 pins, no density-mode state.
    expect(map).not.toContain("next3");
    expect(map).not.toContain("densityMode");
    // The "no published location" note, with the count.
    expect(map).toContain("hub-map-note");
    expect(map).toContain("published location");
    expect(map).toContain("shown on the map");
  });

  it("map CSS: dark container, status pins, pulsing live ring, legend", () => {
    const css = read("client/src/pages/events-hub.css");
    expect(css).toContain(".ehm-map");
    expect(css).toContain(".ehm-pin--live");
    expect(css).toContain(".ehm-pin--upcoming");
    expect(css).toContain(".ehm-pin--muted");
    expect(css).toContain("@keyframes ehm-pulse");
    expect(css).toContain(".ehm-legend");
    expect(css).not.toContain(".eh-state-row");
  });
});

describe("v1.4.129 — overview tiles (REMOVED in v1.4.132, at Aman's request)", () => {
  /** The live API rows, with live_status computed exactly as the server
   * does (liveStatus from @shared/events-directory). */
  function loadLiveRows() {
    const rows2026 = JSON.parse(
      read("server/data/verified-events-2026.json"),
    ) as Record<string, unknown>[];
    const rows2027 = JSON.parse(
      read("server/data/verified-events-2027.json"),
    ) as Record<string, unknown>[];
    return [...rows2026, ...rows2027].map((row) => ({
      ...row,
      live_status: liveStatus(
        row as unknown as Parameters<typeof liveStatus>[0],
        TODAY,
      ),
    })) as unknown as DirectoryPageEvent[];
  }

  it("kpiNumbers on the live payload: total 566, still to come 158, you can enter 223, cross-verified 272 (v4.0.12)", () => {
    const rows = loadLiveRows();
    const kpis = kpiNumbers(rows, TODAY);
    expect(kpis.total).toBe(566);
    // v1.4.141 re-tag (rubric: two independent sources AND an official URL).
    expect(kpis.crossVerified).toBe(272); // v4.0.12 // v4.0.11 downgrades // v4.0.7: v-561 downgraded
    expect(kpis.confirmed).toBe(294); // v4.0.12 // v4.0.11
    // v4.0.5: v-315 postponed + lane both -> follow.
    expect(kpis.stillToCome).toBe(158); // v4.0.12 // v4.0.11: v-165 rolls to 2027 // v4.0.10: five more rolled to 2027
    expect(kpis.canEnter).toBe(223); // v4.0.12: follow 343, participate 110, both 113 // v4.0.11 lane corrections + gating // v4.0.10: v-149 lane follow
    expect(kpis.international).toBe(114);
    expect(kpis.withFees).toBe(66); // v4.0.11 fee suppressions // v4.0.10: v-406/v-006 fees published
    // Completed computes to 398 on the folded fixture for 26 Nov 2026
    // (upcoming 145 + ongoing 13 + tba 8 + postponed 2 = 566 - 398; v4.0.12). The v1.4.141
    // note still holds: v-252 Khel Maharan 3.0 (start 2026-11-07, no
    // end date) carried a lowercase "exact" date_precision, so
    // hasFixedStartDate returned false and liveStatus left it "tba".
    // Normalised to canonical "EXACT", the row now derives as
    // completed — the same value the import produces (it fills end =
    // start, documented in scripts/import-verified-events-2026.ts).
    // The tiles use the computed live value — verified by the rendered
    // check, never forced.
    expect(kpis.completed).toBe(398); // v4.0.12 // v4.0.11: v-165 // v4.0.10 roll-forward
  });

  it("states: the hero counts 36 Indian states & UTs (v1.4.132 — Chungcheong excluded)", () => {
    const rows = loadLiveRows();
    const events = buildHubPageEvents(rows, TODAY);
    expect(hubHeroMeta(events)).toEqual({ total: 566, sports: 86, states: 36 }); // v4.0.12: back to 36 after v-188/v-206/v-224 state null
    // The one-event difference from the old 37 is Chungcheong: the FISU
    // Games 2027 (v-366) sits in Chungcheong, country South Korea — a
    // foreign host region, not an Indian state/UT.
    const chungcheong = events.find((e) => e.state === "Chungcheong");
    expect(chungcheong?.country).toBe("South Korea");
    expect(hubHeroMeta([chungcheong as HubEvent]).states).toBe(0);
    // A region with no country recorded counts as Indian (the state
    // explorer's convention).
    expect(
      hubHeroMeta([
        hubEvent({ name: "No country", state: "Maharashtra", country: null }),
      ]).states,
    ).toBe(1);
    expect(
      hubHeroMeta([
        hubEvent({ name: "Foreign", state: "Chungcheong", country: "South Korea" }),
      ]).states,
    ).toBe(0);
    // The Overview-only counter is gone — its rule now lives in hubHeroMeta.
    const model = read("client/src/components/events/events-hub-model.ts");
    expect(model).not.toContain("hubOverviewStatesCount");
  });

  it("the page no longer renders the Overview strip: hero + search flow straight into the toolbar", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).not.toContain('data-testid="hub-overview"');
    expect(page).not.toContain('data-testid="hub-overview-tile"');
    expect(page).not.toContain("eh-overview");
    expect(page).not.toContain('kpiNumbers(rawEvents, today)');
    expect(page).not.toContain('hubOverviewStatesCount(rawEvents)');
    for (const label of [
      "EVENTS IN INDIA",
      "STILL TO COME",
      "YOU CAN ENTER",
      "CROSS-VERIFIED",
      "STATES & UTS",
    ]) {
      expect(page).not.toContain(`label: "${label}"`);
    }
    // Order in the file: search box → toolbar → results (no overview
    // section in between, and no gap left behind).
    const searchAt = page.indexOf("eh-searchbox");
    const toolbarAt = page.indexOf("eh-toolbar");
    expect(searchAt).toBeGreaterThan(-1);
    expect(toolbarAt).toBeGreaterThan(searchAt);
    // The hero meta line is untouched (and now reads 36 — see the
    // states test above).
    expect(page).toContain("states");
    expect(page).toContain("2026–27");
    // Everything else on the page stays: toolbar, grid, Insights strip,
    // "The years, counted".
    expect(page).toContain("EventsInsights");
    expect(page).toContain("The years, counted");
  });

  it("overview CSS is gone; cluster CSS is in its place", () => {
    const css = read("client/src/pages/events-hub.css");
    expect(css).not.toContain(".eh-overview");
    expect(css).not.toContain(".eh-overview-grid");
    expect(css).not.toContain(".eh-overview-tile");
    expect(css).not.toContain(".eh-overview-num");
    expect(css).toContain(".ehm-cluster");
    expect(css).toContain(".ehm-cluster--live");
    expect(css).toContain(".ehm-cluster--upcoming");
    expect(css).toContain(".ehm-cluster--muted");
  });
});

describe("v1.4.129 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the full history (v1.4.130 is now the top header)", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.129 (on v1.4.128)");
    expect(notes).toContain("# PATCH NOTES — v1.4.127 (on v1.4.126)");
    expect(notes.split("\n").length).toBeGreaterThan(6994);
    expect(notes).toContain("Events Hub map");
    expect(notes).toContain("events-hub-map");
    expect(notes).toContain("STATE_CAPITAL_COORDS");
    expect(notes).toContain("Overview");
    expect(notes).toContain("hub-overview");
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
  });
});
