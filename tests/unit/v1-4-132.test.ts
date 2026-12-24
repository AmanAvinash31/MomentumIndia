/**
 * v1.4.132 — on v1.4.131. Four changes, all on the /events page:
 *
 * 1. The Overview strip is REMOVED at Aman's request (the "Overview"
 *    heading + 5 KPI tiles below the hero). The hero + search bar now
 *    flow straight into the toolbar / events grid.
 * 2. The hero states count is FIXED: it read 37 because it counted the
 *    foreign host region Chungcheong (South Korea, v-366 FISU Games
 *    2027) as an Indian state/UT. It now counts Indian states & UTs
 *    only = 36. The underlying data is untouched (v-366 stays in
 *    Chungcheong — only the count changes).
 * 3. The map CLUSTERS its pins (v1.4.132): the screen-space nudge is
 *    deleted — it pushed same-city pins up to 110px from their city,
 *    so at whole-India zoom pins spilled into the sea and neighbouring
 *    countries (Aman, 26 Nov 2026: "Fix it looks ugly"). Clusters sit
 *    on their members' real location; clicking one zooms in to expand
 *    it; individual pins appear only when zoomed in far enough.
 * 4. The "The years, counted" HEATMAP goes maroon (darker maroon =
 *    more events) and gains the same 2026/2027 year toggle the
 *    "Events by month" chart has — one year, 12 months, at a time.
 *
 * The Insights strip and "The years, counted" section stay; the
 * inventory JSONs and data.db are untouched.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { REGISTRATION_OVERRIDE_SEED } from "../../server/registration-overrides";
import {
  buildHubVocabulary,
  clusterHubMapPoints,
  emptyHubFilters,
  filterHubEvents,
  hubClusterStatus,
  hubHeroMeta,
  hubPageWindow,
  HUB_PAGE_SIZE,
  mapToHubEvent,
  paginateHubEvents,
  parseHubQuery,
  resolveHubMapPoints,
  sortHubEvents,
  type DirectoryPageEvent,
  type HubEvent,
} from "@/components/events/events-hub-model";
import { heatmapCellStyle } from "@/components/events/events-insights";
import { buildHubPageEvents, getHubVisibleEvents } from "@/pages/events";
import {
  insightsNumbers,
  liveStatus,
  type DirectoryEventInput,
} from "@shared/events-directory";

let mapVerifiedEvent2026: typeof import("../../scripts/import-verified-events-2026").mapVerifiedEvent;
let mapVerifiedEvent2027: typeof import("../../scripts/import-verified-events-2027").mapVerifiedEvent;

beforeAll(async () => {
  ({ mapVerifiedEvent: mapVerifiedEvent2026 } = await import("../../scripts/import-verified-events-2026"));
  ({ mapVerifiedEvent: mapVerifiedEvent2027 } = await import("../../scripts/import-verified-events-2027"));
});

/** The real 566-row directory, mapped exactly as the import does
 * (the seed JSONs alone do NOT reproduce the live figures). */
function liveDirectory(): DirectoryEventInput[] {
  const log = { defaultedCoordinates: [], defaultedStateCity: [], defaultedDates: [], mappedGender: [], mappedCompleteness: [], unmappedFollowOrParticipate: [] };
  const raw2026 = JSON.parse(read("server/data/verified-events-2026.json")) as Record<string, unknown>[];
  const raw2027 = JSON.parse(read("server/data/verified-events-2027.json")) as Record<string, unknown>[];
  return [
    ...raw2026.map((r) => mapVerifiedEvent2026(r, log)),
    ...raw2027.map((r) => mapVerifiedEvent2027(r, log)),
  ] as DirectoryEventInput[];
}

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
const md5 = (rel: string) =>
  crypto.createHash("md5").update(fs.readFileSync(path.resolve(ROOT, rel))).digest("hex");
const TODAY = "2026-11-26";

/** The real 566-event directory, as the live endpoint serves it. */
function loadRealHubEvents(): HubEvent[] {
  const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as Record<string, unknown>[];
  const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as Record<string, unknown>[];
  const overrides = new Map(REGISTRATION_OVERRIDE_SEED.map((o) => [o.event_id, o]));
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

describe("v1.4.132 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.132 section in the full history (the v1.4.146 header is on top now)", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.132 (on v1.4.131)");
    expect(notes).toContain("# PATCH NOTES — v1.4.146 (on v1.4.145)");
    expect(notes).toContain("# PATCH NOTES — v1.4.131 (on v1.4.130)");
    expect(notes).toContain("# PATCH NOTES — v1.4.130 (on v1.4.129)");
    expect(notes).toContain("# PATCH NOTES — v1.4.129 (on v1.4.128)");
    expect(notes.split("\n").length).toBeGreaterThan(7600);
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
    expect(notes).toContain("the Overview strip is removed");
    expect(notes).toContain("Insights strip");
    expect(notes).toContain("The years, counted");
  });
});

describe("v1.4.132 — the data is untouched", () => {
  it("inventory JSONs keep their v4.0.12 md5s (75 seed corrections; v1.4.146 folded in the 177 federation events)", () => {
    expect(md5("server/data/verified-events-2026.json")).toBe("171ae92673982511fa2f43ca9036171b"); // v4.0.12
    expect(md5("server/data/verified-events-2027.json")).toBe("6db9a7a8e035a566e77cf2dc0d5cbba7");
    // data.db / live_news_archive.json are NOT asserted here: the full
    // suite itself mutates the work tree's data.db (event-counts.test.ts
    // opens the real DB layer — pre-existing), so their md5s are
    // verified at packaging time instead. v1.4.141 ships the imported
    // DB (68 seed + 566 verified = 634 rows) — data.db is NOT
    // restored from the v1.4.140 base (046fdbe4cb30f8a083d4da69593ece47)
    // at packaging; it is re-imported if the suite mutated it.
    // live_news_archive.json
    // is still restored from the base (34f5fc2dff8c2c5d8e5f3b0c28b5c99b).
  });

  it("v-366 is in Chungcheong, South Korea, across four host areas (v4.0.7)", () => {
    const events = loadRealHubEvents();
    const fisu = events.find((e) => e.id === "v-366");
    expect(fisu).toBeDefined();
    expect(fisu!.state).toBe("Chungcheong");
    expect(fisu!.country).toBe("South Korea");
    expect(fisu!.city).toContain("Daejeon"); // v4.0.7 four-area city at seed
  });
});

describe("v1.4.132 — hero states count (36 Indian states & UTs)", () => {
  it("the hero reads 566 events · 86 sports · 36 states & UTs on the live inventory", () => {
    const events = loadRealHubEvents();
    expect(hubHeroMeta(events)).toEqual({ total: 566, sports: 86, states: 36 }); // v4.0.12: back to 36 after v-188/v-206/v-224 state null
  });

  it("a future foreign state must not leak into the hero count", () => {
    // A second foreign host region added tomorrow still counts 0.
    expect(
      hubHeroMeta([
        hubEvent({ name: "Foreign 1", state: "Chungcheong", country: "South Korea" }),
        hubEvent({ name: "Foreign 2", state: "Queensland", country: "Australia" }),
        hubEvent({ name: "Home", state: "Maharashtra", country: "India" }),
      ]),
    ).toEqual({ total: 3, sports: 1, states: 1 });
    // No country recorded still counts as Indian (the state explorer's
    // convention) — and "Not published" still never counts.
    expect(
      hubHeroMeta([
        hubEvent({ name: "No country", state: "Maharashtra", country: null }),
        hubEvent({ name: "No state", state: "Not published", country: "India" }),
      ]).states,
    ).toBe(1);
  });

  it("mapToHubEvent carries the country through from the directory row", () => {
    const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as Record<string, unknown>[];
    const fisu = rows2027.find((r) => r.event_id === "v-366") as unknown as DirectoryPageEvent;
    expect(mapToHubEvent(fisu, TODAY).country).toBe("South Korea");
    const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as Record<string, unknown>[];
    const indian = rows2026.find(
      (r) => (r as Record<string, unknown>).state_or_union_territory === "Maharashtra",
    ) as unknown as DirectoryPageEvent;
    expect(mapToHubEvent(indian, TODAY).country).toBe("India");
  });
});

describe("v1.4.132 — map clustering", () => {
  it("whole-India zoom: 515 plotted points become clusters whose counts sum to 515 (v4.0.12)", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const { points, unplotted } = resolveHubMapPoints(events, vocab);
    // v4.0.5: postponed v-315 unplottable.
    expect(points).toHaveLength(515); // v4.0.12 // v4.0.11: v-165 // v4.0.9
    expect(unplotted).toHaveLength(51); // v4.0.12 // v4.0.11 // v4.0.9
    const clusters = clusterHubMapPoints(points, 4.8);
    expect(clusters.length).toBeGreaterThan(1);
    expect(clusters.length).toBeLessThan(points.length);
    expect(clusters.reduce((s, c) => s + c.count, 0)).toBe(515); // v4.0.12 // v4.0.11
    // No cluster sits outside India or in the sea: every centroid is
    // inside the India bounding box, on its members' real location.
    for (const c of clusters) {
      expect(c.lat).toBeGreaterThanOrEqual(8);
      expect(c.lat).toBeLessThanOrEqual(37.5);
      expect(c.lng).toBeGreaterThanOrEqual(67);
      expect(c.lng).toBeLessThanOrEqual(98);
      expect(c.minLat).toBeLessThanOrEqual(c.lat);
      expect(c.maxLat).toBeGreaterThanOrEqual(c.lat);
      expect(c.minLng).toBeLessThanOrEqual(c.lng);
      expect(c.maxLng).toBeGreaterThanOrEqual(c.lng);
    }
  });

  it("merge pass: two points in neighbouring cells with centroids < 56px apart become one cluster", () => {
    // Web-Mercator projection at the test zoom, so the geometry is exact.
    const zoom = 4.8;
    const worldPx = 256 * Math.pow(2, zoom);
    const projX = (lng: number) => ((lng + 180) / 360) * worldPx;
    const unprojLng = (x: number) => (x / worldPx) * 360 - 180;
    // One point 5px west of a 60px cell boundary, one 5px east of it:
    // different cells, centroids 10px apart. The grid alone would give
    // two clusters; the merge pass must join them into one.
    const boundary = (Math.floor(projX(77.2) / 60) + 1) * 60;
    const points = [
      { event: hubEvent({ name: "A" }), lat: 28.6, lng: unprojLng(boundary - 5), tier: "venue" as const },
      { event: hubEvent({ name: "B" }), lat: 28.6, lng: unprojLng(boundary + 5), tier: "venue" as const },
    ];
    const clusters = clusterHubMapPoints(points, zoom);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].count).toBe(2);
  });

  it("no two cluster bubbles overlap on the real data (centroids >= 56px apart)", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const { points } = resolveHubMapPoints(events, vocab);
    for (const zoom of [4.8, 8]) {
      const clusters = clusterHubMapPoints(points, zoom);
      const worldPx = 256 * Math.pow(2, zoom);
      const proj = (lat: number, lng: number) => {
        const x = ((lng + 180) / 360) * worldPx;
        const latRad = (lat * Math.PI) / 180;
        const y =
          ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
          worldPx;
        return { x, y };
      };
      const pts = clusters.map((c) => proj(c.lat, c.lng));
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          // 56px gap, 1px slack for float round-trips through lat/lng.
          expect(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)).toBeGreaterThanOrEqual(55);
        }
      }
    }
  });

  it("zooming in splits clusters; zooming out never loses an event", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const { points } = resolveHubMapPoints(events, vocab);
    const counts = [4.8, 8, 12, 16].map(
      (z) => clusterHubMapPoints(points, z).reduce((s, c) => s + c.count, 0),
    );
    expect(counts).toEqual([515, 515, 515, 515]); // v4.0.12 // v4.0.11 // v4.0.9
    const sizes = [4.8, 8, 12, 16].map((z) => clusterHubMapPoints(points, z).length);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThanOrEqual(sizes[i - 1]);
    expect(sizes[3]).toBeGreaterThan(sizes[0]);
  });

  it("cluster status is the most urgent member status (Live > Upcoming > Completed)", () => {
    expect(hubClusterStatus([hubEvent({ name: "C", status: "Completed" })])).toBe("Completed");
    expect(
      hubClusterStatus([
        hubEvent({ name: "C", status: "Completed" }),
        hubEvent({ name: "U", status: "Upcoming" }),
      ]),
    ).toBe("Upcoming");
    expect(
      hubClusterStatus([
        hubEvent({ name: "U", status: "Upcoming" }),
        hubEvent({ name: "L", status: "Live" }),
      ]),
    ).toBe("Live");
    expect(hubClusterStatus([hubEvent({ name: "N", status: "Not published" })])).toBe("Completed");
  });

  it("filtering re-clusters the filtered set exactly (Cricket: 24 plotted, 6 unplotted, v4.0.12)", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const filtered = filterHubEvents(events, { ...emptyHubFilters(), sport: ["Cricket"] }, TODAY);
    expect(filtered).toHaveLength(30);
    const { points, unplotted } = resolveHubMapPoints(filtered, vocab);
    expect(points).toHaveLength(24); // v4.0.12
    expect(unplotted).toHaveLength(6); // v4.0.12
    const clusters = clusterHubMapPoints(points, 4.8);
    expect(clusters.reduce((s, c) => s + c.count, 0)).toBe(24); // v4.0.12
    expect(new Set(clusters.flatMap((c) => c.members.map((m) => m.event.id)))).toEqual(
      new Set(points.map((p) => p.event.id)),
    );
  });

  it("the map component renders cluster bubbles with click-to-zoom and keeps the legend + note", () => {
    const map = read("client/src/components/events/events-hub-map.tsx");
    expect(map).toContain("clusterHubMapPoints(points, zoom)");
    expect(map).toContain("ehm-cluster");
    expect(map).toContain("Click to zoom in");
    expect(map).toContain("fitBounds(");
    expect(map).toContain("HUB_MAP_DEEP_ZOOM");
    expect(map).toContain("ehm-cluster--legend");
    expect(map).toContain("Cluster — events in one area, click to zoom in");
    expect(map).toContain("hub-map-note");
    expect(map).toContain("published location");
    expect(map).toContain("ehm-legend");
    expect(map).toContain("Live");
    expect(map).toContain("Upcoming");
    expect(map).toContain("Completed / not published");
    expect(map).not.toContain("nudgeHubPinPoints");
  });
});

describe("v1.4.132 — maroon heatmap with a 2026/2027 toggle", () => {
  it("the maroon scale runs pale rose (1 event) to deep maroon (max), readable at both ends", () => {
    expect(heatmapCellStyle(0, 10)).toEqual({
      backgroundColor: "transparent",
      color: "var(--eh-muted)",
    });
    // 1 of 10: pale rose with dark text.
    expect(heatmapCellStyle(1, 10)).toEqual({
      backgroundColor: "rgb(235, 205, 205)",
      color: "#171717",
    });
    // Max: deep maroon with white text.
    expect(heatmapCellStyle(10, 10)).toEqual({
      backgroundColor: "rgb(127, 18, 38)",
      color: "#ffffff",
    });
    // Monotone: more events never means a paler cell.
    const reds = [1, 3, 5, 8, 10].map((c) => heatmapCellStyle(c, 10).backgroundColor);
    expect(reds).toEqual([
      "rgb(235, 205, 205)",
      "rgb(211, 164, 168)",
      "rgb(187, 122, 131)",
      "rgb(151, 60, 75)",
      "rgb(127, 18, 38)",
    ]);
  });

  it("the toggle shows one year (12 months) at a time and the two years partition the heatmap", () => {
    const src = read("client/src/components/events/events-insights.tsx");
    expect(src).not.toContain("rgba(232, 168, 62");
    expect(src).toContain("heatmapCellStyle");
    expect(src).toContain("heatYear");
    expect(src).toContain('aria-label="Heatmap year"');
    expect(src).toContain("row.slice(heatYearIdx * 12, heatYearIdx * 12 + 12)");
    expect(src).toContain("shownHeatLabels");
    expect(src).toContain("darker maroon = more events");
    // The month chart's own toggle is untouched.
    expect(src).toContain("monthYear");
    expect(src).toContain('aria-label="Year"');
    // Live data: the 24 monthly columns split 2026 / 2027 and sum to
    // the pinned heatmap total (513, v4.0.12); the state rows stay ranked by
    // their full totals either way.
    const n = insightsNumbers(liveDirectory());
    expect(n.heatmapTotal).toBe(513); // v4.0.12 // v4.0.11 // v4.0.9: v-203
    expect(n.years).toEqual([2026, 2027]);
    let y2026 = 0;
    let y2027 = 0;
    for (const [, row] of n.heatmap) {
      y2026 += row.slice(0, 12).reduce((a, b) => a + b, 0);
      y2027 += row.slice(12, 24).reduce((a, b) => a + b, 0);
    }
    expect(y2026 + y2027).toBe(513); // v4.0.12 // v4.0.11 // v4.0.9: v-203
    expect(y2026).toBeGreaterThan(y2027);
    const top = [...n.heatmap.entries()]
      .sort((a, b) => b[1].reduce((x, y) => x + y, 0) - a[1].reduce((x, y) => x + y, 0))
      .slice(0, 10)
      .map(([s]) => s);
    expect(top).toHaveLength(10);
    expect(top[0]).toBe("Karnataka");
  });

  it("the heatmap card carries the year toggle in the rendered page markup", () => {
    const src = read("client/src/components/events/events-insights.tsx");
    expect(src).toContain('data-testid="hub-years-heatmap"');
    expect(src).toContain('data-testid="hub-years-heatmap-years"');
    expect(src).toContain("Heatmap — events by state and month");
  });
});

describe("v1.4.132 — pagination (20 events per page)", () => {
  it("HUB_PAGE_SIZE is 20 and paginateHubEvents slices 566 into 29 pages", () => {
    expect(HUB_PAGE_SIZE).toBe(20);
    const events = loadRealHubEvents();
    expect(events).toHaveLength(566);
    const p1 = paginateHubEvents(events, 1);
    expect(p1).toEqual({
      items: events.slice(0, 20),
      page: 1,
      totalPages: 29,
      total: 566,
      start: 1,
      end: 20,
    });
    const p29 = paginateHubEvents(events, 29);
    expect(p29.items).toHaveLength(6);
    expect(p29.items).toEqual(events.slice(560));
    expect(p29.start).toBe(561);
    expect(p29.end).toBe(566);
    // Clamping: page 0 → 1, page 99 → 29, empty list → one empty page.
    expect(paginateHubEvents(events, 0).page).toBe(1);
    expect(paginateHubEvents(events, 99).page).toBe(29);
    expect(paginateHubEvents([], 1)).toEqual({
      items: [],
      page: 1,
      totalPages: 1,
      total: 0,
      start: 0,
      end: 0,
    });
  });

  it("pages partition the sorted list: no repeats, no gaps, sort order kept", () => {
    const events = loadRealHubEvents();
    const visible = getHubVisibleEvents(events, emptyHubFilters(), TODAY, "date");
    expect(visible).toHaveLength(566);
    const pages = Array.from({ length: 29 }, (_, i) => paginateHubEvents(visible, i + 1));
    const seen = pages.flatMap((p) => p.items.map((e) => e.id));
    expect(new Set(seen).size).toBe(566);
    expect(seen).toEqual(visible.map((e) => e.id));
    // Date order: page 1 starts earliest, page 2 continues after it.
    expect(pages[0].items[0].start).not.toBeNull();
    expect(pages[1].items[0].start).not.toBeNull();
    expect(pages[0].items[0].start! <= pages[1].items[0].start!).toBe(true);
    const starts = pages[0].items.map((e) => e.start ?? "9999");
    expect([...starts].sort()).toEqual(starts);
  });

  it("page windows stay compact: first, last, current ± 1, ellipses", () => {
    expect(hubPageWindow(1, 20)).toEqual([1, 2, "…", 20]);
    expect(hubPageWindow(10, 20)).toEqual([1, "…", 9, 10, 11, "…", 20]);
    expect(hubPageWindow(20, 20)).toEqual([1, "…", 19, 20]);
    expect(hubPageWindow(2, 3)).toEqual([1, 2, 3]);
    expect(hubPageWindow(1, 1)).toEqual([1]);
  });

  it("the page renders the paged lists (Discover + Calendar) and the full set on the map", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("paginateHubEvents(visible, page)");
    expect(page).toContain("paginateHubEvents(calListEvents, page)");
    expect(page).toContain("pagedVisible.items.map");
    expect(page).toContain("pagedCalList.items.map");
    expect(page).toContain("<HubPagination paged={pagedVisible} onPage={goToPage} />");
    expect(page).toContain("<HubPagination paged={pagedCalList} onPage={goToPage} />");
    expect(page).toContain('data-testid="hub-pagination"');
    expect(page).toContain("Showing {paged.start}–{paged.end} of {paged.total} events");
    // The map still receives the FULL filtered set — pins are not paged.
    expect(page).toContain("events={visible}");
    expect(page).not.toContain("events={pagedVisible");
    // Page resets on query / filter / sort / calendar change, and the
    // total count line still shows the full filtered total. The month
    // year (v1.4.136) is in the dep list too — switching years changes
    // the filtered set, so the page resets.
    expect(page).toContain("setPage(1)");
    expect(page).toContain("[query, manualFilters, manualMonthYear, explicitSort, calDay, calMonth, calYear]");
    expect(page).toContain("`${visible.length} events found`");
    const css = read("client/src/pages/events-hub.css");
    expect(css).toContain(".eh-pagination");
    expect(css).toContain("min-width: 40px");
    expect(css).toContain("min-height: 40px");
    expect(css).toContain(".eh-page-current");
  });

  it("sorts reorder the paged list: deadline puts published deadlines first, popularity honours follows", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    // Deadline: page 1 is all published deadlines, earliest first.
    const byDeadline = getHubVisibleEvents(events, emptyHubFilters(), TODAY, "deadline");
    const d1 = paginateHubEvents(byDeadline, 1);
    expect(d1.items.every((e) => e.deadline !== null)).toBe(true);
    const deadlines = d1.items.map((e) => e.deadline as string);
    expect([...deadlines].sort()).toEqual(deadlines);
    // Popularity with no follows falls back to date order (stable tiebreak).
    const byPop = getHubVisibleEvents(events, emptyHubFilters(), TODAY, "popularity", { counts: {} });
    const byDate = getHubVisibleEvents(events, emptyHubFilters(), TODAY, "date");
    expect(byPop.map((e) => e.id)).toEqual(byDate.map((e) => e.id));
    // One followed event rises to the top of the popularity order.
    const followedId = byDate[100].id;
    const counts = { [followedId]: { following: 5, going: 2 } };
    const byPop2 = sortHubEvents(events, "popularity", { counts });
    expect(byPop2[0].id).toBe(followedId);
    expect(paginateHubEvents(byPop2, 1).items[0].id).toBe(followedId);
    // Relevance after a search differs from date order.
    const parsed = parseHubQuery("Women's cricket in Maharashtra", vocab);
    const byRel = getHubVisibleEvents(
      events,
      { ...emptyHubFilters(), sport: ["Cricket"] },
      TODAY,
      "relevance",
      { parsedQuery: parsed },
    );
    expect(byRel.map((e) => e.id)).not.toEqual(
      getHubVisibleEvents(events, { ...emptyHubFilters(), sport: ["Cricket"] }, TODAY, "date").map((e) => e.id),
    );
  });
});

describe("v1.4.132 — what stays", () => {
  it("the Insights strip and 'The years, counted' section are still on the page", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("EventsInsights");
    expect(page).toContain("The years, counted");
    expect(page).toContain("hub-hero-meta");
    expect(page).toContain("hub-search");
    expect(page).toContain("hub-view-calendar");
    expect(page).toContain("hub-view-map");
    expect(page).toContain("EventsHubMap");
  });
});
