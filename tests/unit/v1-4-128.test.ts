/**
 * v1.4.128 Events Hub page tests.
 *
 * Pins the page behaviour (not just the model, which has its own file):
 * live-data Insights ground truth, the three verified AI-search queries,
 * relevance ranking, all four sorts, shared filters across views, Follow
 * wired to the real API (fetch mocked), the detail modal's verified
 * fields, the reference card layout, the Insights strip below the grid,
 * and the removed features staying removed.
 *
 * Real data comes from the read-only seed JSONs
 * (server/data/verified-events-2026.json + verified-events-2027.json)
 * with the registration-override seed applied exactly as the live
 * /api/events/directory endpoint does (override deadline wins over the
 * dataset deadline). data.db is never touched.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  buildHubVocabulary,
  computeHubInsights,
  emptyHubFilters,
  filterHubEvents,
  hubHeroMeta,
  mapToHubEvent,
  parseHubQuery,
  resolveHubMapPoints,
  resolveHubSort,
  scoreHubRelevance,
  sortHubEvents,
  type DirectoryPageEvent,
  type HubEvent,
  type HubFilterState,
} from "@/components/events/events-hub-model";
import { REGISTRATION_OVERRIDE_SEED } from "../../server/registration-overrides";
import {
  HUB_PAGE_BODY_BACKGROUND,
  HUB_PAGE_BODY_CLASS,
  buildHubPageEvents,
  combineHubFilters,
  fetchHubCounts,
  getHubVisibleEvents,
  hubActiveFilterCount,
  hubDayEvents,
  hubFilterChips,
  hubMonthDayCounts,
  hubMonthEvents,
  toggleHubFollow,
} from "@/pages/events";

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
  };
}

describe("v1.4.128 — live-data ground truth (26 Nov 2026 snapshot)", () => {
  it("the directory is 566 events", () => {
    expect(loadRealHubEvents()).toHaveLength(566);
  });

  it("Insights computed from live data: Total 566, Live now 13, This week 30, Top sport Athletics 124 (v4.0.12)", () => {
    const events = loadRealHubEvents();
    const insights = computeHubInsights(events, TODAY);
    expect(insights.total).toBe(566);
    expect(insights.live).toBe(13); // v4.0.12
    // v4.0.5: v-339 tentative window now starts 1 Dec 2026, inside
    // the snapshot week from 26 Nov (28 -> 29).
    expect(insights.week).toBe(30); // v4.0.12
    expect(insights.top).toEqual([
      ["Athletics", 124], // v4.0.12 // v4.0.10: v-034 Running
      ["Running", 43], // v4.0.12
      ["Cricket", 30],
    ]);
  });

  it("hero meta is computed from live data, never hardcoded", () => {
    const events = loadRealHubEvents();
    const meta = hubHeroMeta(events);
    expect(meta).toEqual({ total: 566, sports: 86, states: 36 }); // v4.0.12: back to 36 after v-188/v-206/v-224 state null
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("hubHeroMeta(hubEvents)");
    expect(page).not.toContain("389 events ·");
  });

  it("status is date-driven: Syed Modi (24–29 Nov) is Live on 26 Nov", () => {
    const events = loadRealHubEvents();
    const syedModi = events.find((e) => e.name.includes("Syed Modi"));
    expect(syedModi).toBeDefined();
    expect(syedModi!.status).toBe("Live");
    expect(syedModi!.sport).toBe("Badminton");
  });
});

describe("v1.4.128 — AI search + verified queries", () => {
  it("'Women's cricket in Maharashtra' → 3 (v4.0.12)", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const parsed = parseHubQuery("Women's cricket in Maharashtra", vocab);
    const results = filterHubEvents(events, parsed, TODAY);
    expect(results).toHaveLength(3); // v4.0.12
    for (const e of results) {
      expect(e.sport).toBe("Cricket");
      expect(e.state).toBe("Maharashtra");
      expect(["Women", "Girls"]).toContain(e.gender);
    }
  });

  it("'Live badminton' → 1 (Syed Modi)", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const parsed = parseHubQuery("Live badminton", vocab);
    expect(parsed.status).toEqual(["Live"]);
    expect(parsed.sport).toEqual(["Badminton"]);
    const results = filterHubEvents(events, parsed, TODAY);
    expect(results).toHaveLength(1);
    expect(results[0].name).toContain("Syed Modi");
  });

  it("'Events closing soon' → 2", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const parsed = parseHubQuery("Events closing soon", vocab);
    expect(parsed.registration).toEqual(["Closing soon"]);
    const results = filterHubEvents(events, parsed, TODAY);
    // v4.0.5: v-315 postponed, its 1 Dec deadline cleared (3 -> 2).
    expect(results).toHaveLength(2);
    for (const e of results) expect(e.registration).toBe("Closing soon");
  });

  it("typing a query lights up the same filter state the drawer uses", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const parsed = parseHubQuery("Women's cricket in Maharashtra", vocab);
    const manual = emptyHubFilters();
    const combined = combineHubFilters(parsed, manual);
    expect(combined.sport).toEqual(["Cricket"]);
    expect(combined.state).toEqual(["Maharashtra"]);
    expect(hubActiveFilterCount(combined)).toBeGreaterThan(0);
    // A graphical tap adds to the same state (union, no clobbering).
    const withSport = combineHubFilters(parsed, {
      ...emptyHubFilters(),
      sport: ["Hockey"],
    });
    expect(withSport.sport).toEqual(["Cricket", "Hockey"]);
    expect(withSport.state).toEqual(["Maharashtra"]);
    // Chips describe exactly the active state.
    const chips = hubFilterChips(combined);
    expect(chips.map((c) => `${c.label}: ${c.value}`)).toContain("Sport: Cricket");
    expect(chips.map((c) => `${c.label}: ${c.value}`)).toContain("State: Maharashtra");
  });

  it("filter options come from live data, never hardcoded", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    expect(vocab.sports).toHaveLength(86);
    expect(vocab.states).toHaveLength(38); // v4.0.12: 36 Indian + Chungcheong + "Not published"
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("buildHubVocabulary(hubEvents)");
    // v1.4.133: the sport chip tiles are GONE (replaced by the row
    // list); the sports filter renders from the live counts, never
    // hardcoded.
    expect(page).not.toContain("vocab.sports.map");
    expect(page).not.toContain("eh-sport-tile");
    expect(page).not.toContain("eh-tile-badge");
    // v1.4.135: the sections helper is GONE, replaced by the
    // count-ordered carousel (8 sports per page, slide sideways).
    expect(page).not.toContain("hubSportFilterSections(sportCounts)");
    expect(page).toContain("hubSportRankPages(sportCounts)");
    expect(page).toContain("hub-sport-search");
  });
});

describe("v1.4.128 — relevance ranking and sorts", () => {
  it("a search query ranks the most relevant match first", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const parsed = parseHubQuery("Women's cricket in Maharashtra", vocab);
    const filtered = filterHubEvents(events, parsed, TODAY);
    const ranked = sortHubEvents(filtered, "relevance", {
      parsedQuery: parsed,
      filters: parsed,
    });
    expect(ranked).toHaveLength(3); // v4.0.12
    // Every result matches all three intent dimensions here, so the
    // tie-break is earliest start — and no result outranks another on
    // score. The ranking is stable and score-ordered:
    const scores = ranked.map((e) => scoreHubRelevance(e, parsed, parsed));
    expect(scores[0]).toBeGreaterThanOrEqual(scores[scores.length - 1]);
    // A partial match scores strictly less than a full match.
    const full = hubEvent({
      name: "Full",
      sport: "Cricket",
      city: "Mumbai",
      state: "Maharashtra",
      gender: "Women",
    });
    const partial = hubEvent({
      name: "Partial",
      sport: "Cricket",
      city: "Chennai",
      state: "Tamil Nadu",
      gender: "Men",
    });
    expect(scoreHubRelevance(full, parsed, parsed)).toBeGreaterThan(
      scoreHubRelevance(partial, parsed, parsed),
    );
  });

  it("resolveHubSort: relevance with a query, date when browsing, explicit wins", () => {
    expect(resolveHubSort("cricket", null)).toBe("relevance");
    expect(resolveHubSort("  ", null)).toBe("date");
    expect(resolveHubSort("", null)).toBe("date");
    expect(resolveHubSort("cricket", "popularity")).toBe("popularity");
    expect(resolveHubSort("", "deadline")).toBe("deadline");
  });

  it("date sort: earliest start first, dateless last", () => {
    const dated = hubEvent({ name: "Dated", start: "2026-12-01", end: "2026-12-02" });
    const dateless = hubEvent({ name: "Dateless", start: null, end: null });
    const later = hubEvent({ name: "Later", start: "2027-01-05", end: "2027-01-06" });
    expect(
      sortHubEvents([dateless, later, dated], "date").map((e) => e.name),
    ).toEqual(["Dated", "Later", "Dateless"]);
  });

  it("popularity sort: real Follow count first, then going, missing counts as 0", () => {
    const a = hubEvent({ name: "A", start: "2026-12-01" });
    const b = hubEvent({ name: "B", start: "2026-11-27" });
    const c = hubEvent({ name: "C", start: "2026-11-28" });
    const counts = {
      A: { following: 2, going: 0 },
      B: { following: 5, going: 1 },
      C: { following: 5, going: 0 },
    };
    expect(
      sortHubEvents([a, b, c], "popularity", { counts }).map((e) => e.name),
    ).toEqual(["B", "C", "A"]);
  });

  it("deadline sort: published deadline first, earliest first, 'Not published' last", () => {
    const noDeadline = hubEvent({ name: "NoDeadline", start: "2026-11-27" });
    const late = hubEvent({ name: "Late", start: "2026-11-28", deadline: "2026-12-10" });
    const early = hubEvent({ name: "Early", start: "2026-11-29", deadline: "2026-11-30" });
    expect(
      sortHubEvents([noDeadline, late, early], "deadline").map((e) => e.name),
    ).toEqual(["Early", "Late", "NoDeadline"]);
  });

  it("sort applies on top of active filters via the page's shared seam", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const parsed = parseHubQuery("Live badminton", vocab);
    const visible = getHubVisibleEvents(events, parsed, TODAY, "date", {
      parsedQuery: parsed,
    });
    expect(visible).toHaveLength(1);
    expect(visible[0].name).toContain("Syed Modi");
  });
});

describe("v1.4.128 — shared filters across views", () => {
  it("Calendar day counts and Map plotted points derive from the SAME filtered set as Discover", () => {
    const events = loadRealHubEvents();
    const vocab = buildHubVocabulary(events);
    const filters: HubFilterState = {
      ...emptyHubFilters(),
      sport: ["Cricket"],
    };
    const filtered = filterHubEvents(events, filters, TODAY);
    expect(filtered.length).toBe(30);
    // Calendar: November day counts sum to the month's overlapping events.
    const november = hubMonthEvents(filtered, 2026, 10);
    const dayCounts = hubMonthDayCounts(filtered, 2026, 10);
    const day26 = hubDayEvents(filtered, 2026, 10, 26);
    expect(dayCounts[25]).toBe(day26.length);
    expect(november.length).toBeGreaterThan(0);
    expect(november.length).toBeLessThanOrEqual(filtered.length);
    // The 26 Nov day list is the same events Discover would show that day.
    const visible = getHubVisibleEvents(events, filters, TODAY, "date");
    expect(hubDayEvents(visible, 2026, 10, 26).map((e) => e.id).sort()).toEqual(
      day26.map((e) => e.id).sort(),
    );
    // Map (v1.4.129): the plotted points + the unplotted count sum to
    // the filtered total — the map shows the same set as Discover.
    const map = resolveHubMapPoints(filtered, vocab);
    expect(map.points.length + map.unplotted.length).toBe(filtered.length);
    expect(map.points.length).toBe(24); // v4.0.12
    expect(map.unplotted.length).toBe(6); // v4.0.12
  });

  it("the page wires all three views to the one filtered + sorted list", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("const visible = useMemo(");
    expect(page).toContain("sortHubEvents(filtered, sort, {");
    expect(page).toContain("hubMonthDayCounts(filtered, calYear, calMonth)");
    expect(page).toContain("events={visible}");
    expect(page).toContain("EventsHubMap");
    expect(page).toContain("hubDayEvents(visible, calYear, calMonth, calDay)");
    // Switching views never resets filters or sort: the view buttons
    // only switch the view (the only reset is the user's explicit
    // Clear-all action, clearAll).
    expect(page).toContain('onClick={() => setView("discover")}');
    expect(page).toContain('onClick={() => setView("calendar")}');
    expect(page).toContain('onClick={() => setView("map")}');
    expect(page).not.toContain("setExplicitSort(null)");
  });
});

describe("v1.4.128 — Follow on the real API", () => {
  const VISITOR = "11111111-2222-4333-8444-555555555555";

  it("fetchHubCounts batches at 100 ids per call and merges", async () => {
    const calls: string[] = [];
    const fakeFetch = async (input: string) => {
      calls.push(input);
      const ids = new URLSearchParams(input.split("?")[1]).get("ids")!.split(",");
      const counts: Record<string, unknown> = {};
      for (const id of ids) {
        counts[id] = {
          event_id: id,
          following: 0,
          going: 0,
          following_by_you: false,
          going_by_you: false,
          going_allowed: false,
          going_reason: "",
        };
      }
      return { ok: true, json: async () => ({ counts }) };
    };
    const ids = Array.from({ length: 250 }, (_, i) => `v-${i}`);
    const out = await fetchHubCounts(ids, VISITOR, fakeFetch as never);
    expect(Object.keys(out)).toHaveLength(250);
    expect(calls).toHaveLength(3);
    for (const c of calls) {
      const n = new URLSearchParams(c.split("?")[1]).get("ids")!.split(",").length;
      expect(n).toBeLessThanOrEqual(100);
      expect(c).toContain(`visitor_id=${VISITOR}`);
    }
  });

  it("toggleHubFollow POSTs to /api/events/:id/follow with the visitor UUID", async () => {
    let seen: { input: string; init?: RequestInit } | null = null;
    const fakeFetch = async (input: string, init?: RequestInit) => {
      seen = { input, init };
      return {
        ok: true,
        json: async () => ({
          event_id: "v-001",
          following: 1,
          going: 0,
          following_by_you: true,
          going_by_you: false,
          going_allowed: false,
          going_reason: "",
        }),
      };
    };
    const out = await toggleHubFollow("v-001", VISITOR, fakeFetch as never);
    expect(out?.following_by_you).toBe(true);
    expect(seen!.input).toBe("/api/events/v-001/follow");
    expect(seen!.init?.method).toBe("POST");
    expect(JSON.parse(String(seen!.init?.body))).toEqual({ visitor_id: VISITOR });
  });

  it("the page uses getVisitorId + the real endpoints, never a client-side-only toggle", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("getVisitorId()");
    expect(page).toContain("/api/events/counts?");
    expect(page).toContain("toggleHubFollow(eventId, vid)");
    expect(page).toContain('aria-pressed={following}');
    expect(page).toContain("eh-following");
    expect(page).not.toContain("localStorage.setItem(\"hub-follow");
  });
});

describe("v1.4.128 — reference card + detail modal", () => {
  it("cards match the reference layout (photo left / text right, top status pill + date, eyebrow, name, location, category, level pill, divider, organiser + details)", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("eh-card-top");
    // v1.4.159: the top pill is the NEUTRAL plain-text status
    // (fields.statusPlain — "Ongoing"/"Upcoming"/"Completed"/"Dates
    // TBA"), because the old tones reused gold/green, the lane colours.
    expect(page).toContain("fields.statusPlain");
    expect(page).toContain("fields.dateRangeUpper");
    expect(page).toContain("eh-card-main");
    expect(page).toContain("eh-visual");
    expect(page).toContain("hubEventSportImage(event.sport, event.id)");
    expect(page).toContain("sportColor(event.sport)");
    expect(page).toContain("sportInitials(event.sport)");
    expect(page).toContain("fields.eyebrow");
    expect(page).toContain("<PinIcon />");
    expect(page).toContain("<PeopleIcon />");
    // v1.4.138: the top pill is the event status and the pills row shows
    // just the level pill — the registration pill that used to sit in
    // the row duplicated the top pill (same registration state twice).
    expect(page).not.toContain("hubRegistrationStateLabel");
    expect(page).not.toContain("fields.registrationPill");
    expect(page).toContain("fields.levelPill");
    expect(page).toContain("eh-divider");
    expect(page).toContain("Organiser: {fields.organiserLine}");
    expect(page).toContain("Event details →");
    // All fields come from hubCardFields — real data only.
    expect(page).toContain("hubCardFields(event)");
    expect(page).not.toContain("National Badminton Championships 2026");
    expect(page).not.toContain("National Federation");
  });

  it("hybrid layout: two-column desktop grid, single-column compact on mobile", () => {
    const css = read("client/src/pages/events-hub.css");
    expect(css).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(css).toContain("@media (max-width: 680px)");
    expect(css).toContain("grid-template-columns: 1fr");
  });

  it("the detail modal shows the event's complete verified information, 'Not published' where the inventory is silent", () => {
    const modal = read("client/src/components/events/events-modal.tsx");
    expect(modal).toContain("Registration &amp; entry");
    expect(modal).toContain("Entry fee");
    expect(modal).toContain("event.price_or_registration_fee");
    expect(modal).toContain("Registration deadline");
    expect(modal).toContain("effective_registration_deadline");
    expect(modal).toContain("Prize money");
    expect(modal).toContain("Tickets");
    expect(modal).toContain("register_url");
    expect(modal).toContain("Entry link ↗");
    expect(modal).toContain('"Not published"');
    // Dark/gold restyle, not the old white modal.
    expect(modal).toContain("bg-[#121b29]");
    expect(modal).toContain("#e8a83e");
    expect(modal).not.toContain("bg-white text-[var(--mi-ink)]");
    // Kept verified fields.
    expect(modal).toContain("event.verification_status");
    expect(modal).toContain("event.organizer");
    expect(modal).toContain("EventCounters");
  });

  it("every card opens the same detail view with the same event (all three views share the modal)", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("const [selectedEvent, setSelectedEvent] = useState<HubEvent | null>(null)");
    expect(page).toContain("<EventModal event={modalRaw} open={!!modalRaw} onClose={closeModal} />");
    expect(page).toContain("const modalRaw = selectedEvent ? rawById.get(selectedEvent.id)");
    // The modal opens from Discover cards, Calendar day-list cards and
    // the "Event details →" button — all through the same opener.
    expect(page).toContain("onOpen={openEvent}");
  });

  it("sort control is visible and wired in all views", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain('data-testid="hub-sort"');
    expect(page).toContain("HUB_SORT_OPTIONS");
    expect(page).toContain('value: "relevance"');
    expect(page).toContain('value: "date"');
    expect(page).toContain('value: "popularity"');
    expect(page).toContain('value: "deadline"');
    expect(page).toContain("setExplicitSort(e.target.value as HubSort)");
  });
});

describe("v1.4.128 — Insights strip below the grid + removed features", () => {
  it("Insights sits below the results grid with the preview's heading and sub-line", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain('data-testid="hub-insights"');
    expect(page).toContain("<h2>Insights</h2>");
    expect(page).toContain("The picture in numbers · from the {insights.total}-event directory");
    expect(page).toContain("computeHubInsights(hubEvents, today)");
    expect(page.indexOf('data-testid="hub-results"')).toBeLessThan(
      page.indexOf('data-testid="hub-insights"'),
    );
    expect(page).toContain("TOTAL EVENTS");
    expect(page).toContain("LIVE NOW");
    expect(page).toContain("THIS WEEK");
    expect(page).toContain("TOP SPORT");
  });

  it("hero, search and toolbar match the redesign", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("Find your next");
    expect(page).toContain("sporting moment.");
    expect(page).toContain("Momentum Intelligence");
    expect(page).toContain("All filters");
    expect(page).toContain("Discover");
    expect(page).toContain("Calendar");
    expect(page).toContain("Map");
  });

  it("dark-page body class in the hub's own tone (not /next-major or /legacy)", () => {
    expect(HUB_PAGE_BODY_CLASS).toBe("events-hub-page");
    expect(HUB_PAGE_BODY_BACKGROUND).toBe("#0a0f1e");
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("document.body.classList.add(HUB_PAGE_BODY_CLASS)");
    expect(page).toContain("document.body.classList.remove(HUB_PAGE_BODY_CLASS)");
    const css = read("client/src/pages/events-hub.css");
    expect(css).toContain("body.events-hub-page");
    expect(css).toContain("background: #0a0f1e");
  });

  it("removed features are NOT re-added: no exports, trust panel, state explorer, old KPI component (the Leaflet map is back as the v1.4.129 hub map, not the old EventsMap; the 5 KPI tiles are back as the inline Overview, not EventsKPIsSection; EventsInsights is back as the v1.4.130 'The years, counted' restore — the ONE removed feature Aman asked to retain — and is pinned by v1-4-130.test.ts, not by this list)", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).not.toContain("events-map");
    expect(page).not.toContain("EventsMap ");
    expect(page).not.toContain("EventsKPIsSection");
    expect(page).not.toContain("EventsStateExplorer");
    expect(page).not.toContain("EventsDirectory");
    expect(page).not.toContain("EventsWeekStrip");
    expect(page).not.toContain("EventsFollowList");
    expect(page).not.toContain("EventsParticipateList");
    expect(page).not.toContain("EventsDeadlinesMonth");
    expect(page).not.toContain("EventsWomensLane");
    expect(page).toContain("<EventsInsights events={rawEvents} today={today} />");
    expect(page).not.toContain("FollowIndiaCarousel");
  });

  it("live API wiring only — no embedded event array", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain('queryKey: ["/api/events/directory"]');
    expect(page).toContain('fetch("/api/events/directory")');
    expect(page).toContain("buildHubPageEvents(rawEvents, today)");
    expect(page).not.toContain("const HUB_EVENTS");
    expect(page).not.toContain("const EVENTS = [");
  });
});

describe("v1.4.128 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.128 section and the full history (v1.4.130 now heads the file)", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.128 (on v1.4.127)");
    expect(notes).toContain("# PATCH NOTES — v1.4.127 (on v1.4.126)");
    expect(notes).toContain("# PATCH NOTES — v1.4.126 (on v1.4.125)");
    expect(notes.split("\n").length).toBeGreaterThan(6994);
    expect(notes).toContain("Events Hub");
    expect(notes).toContain("events-hub-model");
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
  });
});

describe("v1.4.128 — filter drawer stacks above the sticky site header", () => {
  it("drawer + overlay z-index above the header's z-50 (close button reachable)", () => {
    const css = read("client/src/pages/events-hub.css");
    const overlay = css.match(/\.eh-overlay \{[^}]*z-index:\s*(\d+)/)?.[1];
    const drawer = css.match(/\.eh-drawer \{[^}]*z-index:\s*(\d+)/)?.[1];
    expect(Number(overlay)).toBeGreaterThan(50);
    expect(Number(drawer)).toBeGreaterThan(50);
    expect(Number(drawer)).toBeGreaterThan(Number(overlay));
  });
});

describe("v1.4.128 — detail modal hero has no light letterbox", () => {
  it("object-contain hero images are bg-transparent (global img muted background must not show)", () => {
    const modal = read("client/src/components/events/events-modal.tsx");
    // The v1.4.23 hero shows the photo WHOLE (object-contain) over a
    // blurred copy on a dark stage. The global `img { background:
    // hsl(var(--muted)) }` rule paints the letterbox areas near-white
    // unless the hero imgs are transparent — the rendered check caught a
    // white band across the top of the dark modal.
    expect(modal).toContain("relative h-[clamp(150px,32vh,300px)] w-full bg-transparent object-contain");
    expect(modal).toContain("h-full w-full bg-transparent object-contain");
  });
});
