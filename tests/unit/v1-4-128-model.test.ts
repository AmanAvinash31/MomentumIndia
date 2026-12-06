/**
 * v1.4.128 Events Hub model tests.
 *
 * Pins the derivation rules ported from the approved Events Hub preview
 * (build_events_preview.py + events-hub-preview-redesign.html) against
 * small hand-built fixtures. No real 389-event data is imported here and
 * no absolute paths outside the repo are referenced.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  HUB_MONTHS,
  HUB_WHEN_OPTIONS,
  HUB_STATUS_OPTIONS,
  HUB_REGISTRATION_OPTIONS,
  HUB_GENDER_OPTIONS,
  HUB_CLOSING_SOON_DAYS,
  emptyHubFilters,
  mapToHubEvent,
  deriveHubStatus,
  deriveHubRegistration,
  deriveHubGender,
  hubMonthOf,
  formatHubDateRange,
  buildHubVocabulary,
  parseHubQuery,
  filterHubEvents,
  whenWindow,
  hubEventOverlaps,
  sportColor,
  sportInitials,
  computeHubInsights,
  hubHeroMeta,
  scoreHubRelevance,
  sortHubEvents,
  resolveHubSort,
  hubCardFields,
  hubSportImage,
  hubSportImages,
  hubEventSportImage,
  hubStateCounts,
  type HubEvent,
  type DirectoryPageEvent,
} from "@/components/events/events-hub-model";

const TODAY = "2026-11-26"; // the preview's snapshot date (a parameter, not a constant in the module)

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

/** Minimal DirectoryPageEvent; the unlisted fields are irrelevant here. */
function directoryEvent(
  partial: Record<string, unknown>,
): DirectoryPageEvent {
  return {
    event_id: "v-test",
    event_name: "Test Event",
    sport: "Badminton",
    event_type: "International tournament",
    gender_category: "Men",
    start_date: "2026-11-24",
    end_date: "2026-11-29",
    city: "Lucknow",
    state_or_union_territory: "Uttar Pradesh",
    registration_deadline: null,
    effective_registration_deadline: null,
    competition_level: "International",
    age_category: "Senior",
    organizer: "Test Federation",
    ...partial,
  } as unknown as DirectoryPageEvent;
}

describe("option constants", () => {
  it("matches the preview's option lists", () => {
    expect(HUB_MONTHS).toEqual([
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ]);
    expect(HUB_WHEN_OPTIONS).toEqual([
      "Today", "Tomorrow", "Next 3 days", "This week",
      "This weekend", "This month", "Next month",
    ]);
    expect(HUB_STATUS_OPTIONS).toEqual([
      "Live", "Upcoming", "Completed", "Not published",
    ]);
    expect(HUB_REGISTRATION_OPTIONS).toEqual([
      "Open", "Closing soon", "Closed", "Not published",
    ]);
    expect(HUB_GENDER_OPTIONS).toEqual([
      "Men", "Women", "Mixed", "Open", "Girls", "Boys and Girls",
    ]);
    // 7, matching the preview — NOT the site's 8-day window.
    expect(HUB_CLOSING_SOON_DAYS).toBe(7);
  });

  it("emptyHubFilters starts with every list empty", () => {
    expect(emptyHubFilters()).toEqual({
      status: [], when: [], registration: [], gender: [],
      sport: [], type: [], state: [], city: [], month: [],
      level: [], cost: [], dateRange: [], international: [], lane: [],
    });
  });
});

describe("deriveHubStatus", () => {
  it("Syed Modi (24–29 Nov 2026) is Live on 26 Nov 2026", () => {
    expect(deriveHubStatus("2026-11-24", "2026-11-29", TODAY)).toBe("Live");
  });

  it("an event starting 17 Dec 2026 is Upcoming", () => {
    expect(deriveHubStatus("2026-12-17", "2026-12-20", TODAY)).toBe("Upcoming");
  });

  it("an event ending 15 Oct 2026 is Completed", () => {
    expect(deriveHubStatus("2026-10-10", "2026-10-15", TODAY)).toBe("Completed");
    expect(deriveHubStatus(null, "2026-10-15", TODAY)).toBe("Completed");
  });

  it("an event with no dates is Not published", () => {
    expect(deriveHubStatus(null, null, TODAY)).toBe("Not published");
  });

  it("single-date rules: start-only and end-only", () => {
    expect(deriveHubStatus("2026-11-26", null, TODAY)).toBe("Live");
    expect(deriveHubStatus("2026-11-27", null, TODAY)).toBe("Upcoming");
    expect(deriveHubStatus("2026-11-25", null, TODAY)).toBe("Completed");
    expect(deriveHubStatus(null, "2026-11-26", TODAY)).toBe("Live");
    expect(deriveHubStatus(null, "2026-12-01", TODAY)).toBe("Live");
  });

  it("boundary days: first and last day of a range are Live", () => {
    expect(deriveHubStatus("2026-11-24", "2026-11-29", "2026-11-24")).toBe("Live");
    expect(deriveHubStatus("2026-11-24", "2026-11-29", "2026-11-29")).toBe("Live");
    expect(deriveHubStatus("2026-11-24", "2026-11-29", "2026-11-30")).toBe("Completed");
  });
});

describe("deriveHubRegistration", () => {
  it("deadline 20 Nov 2026 is Closed on 26 Nov 2026", () => {
    expect(deriveHubRegistration("2026-11-20", TODAY)).toBe("Closed");
  });

  it("deadline 28 Nov 2026 is Closing soon", () => {
    expect(deriveHubRegistration("2026-11-28", TODAY)).toBe("Closing soon");
  });

  it("deadline 20 Dec 2026 is Open", () => {
    expect(deriveHubRegistration("2026-12-20", TODAY)).toBe("Open");
  });

  it("no deadline is Not published", () => {
    expect(deriveHubRegistration(null, TODAY)).toBe("Not published");
  });

  it("window boundary: today+7 is Closing soon, today+8 is Open", () => {
    expect(deriveHubRegistration("2026-12-03", TODAY)).toBe("Closing soon");
    expect(deriveHubRegistration("2026-12-04", TODAY)).toBe("Open");
    expect(deriveHubRegistration("2026-11-26", TODAY)).toBe("Closing soon");
  });
});

describe("deriveHubGender / hubMonthOf / formatHubDateRange", () => {
  it("Men and Women becomes Mixed; Girls passes through; null is Not published", () => {
    expect(deriveHubGender("Men and Women")).toBe("Mixed");
    expect(deriveHubGender("Girls")).toBe("Girls");
    expect(deriveHubGender("Boys and Girls")).toBe("Boys and Girls");
    expect(deriveHubGender("Men")).toBe("Men");
    expect(deriveHubGender(null)).toBe("Not published");
    expect(deriveHubGender(undefined)).toBe("Not published");
    expect(deriveHubGender("")).toBe("Not published");
  });

  it("hubMonthOf reads the start month, or Not published", () => {
    expect(hubMonthOf("2026-11-24")).toBe("November");
    expect(hubMonthOf("2026-01-02")).toBe("January");
    expect(hubMonthOf(null)).toBe("Not published");
  });

  it("formats a same-month range with an en-dash", () => {
    expect(formatHubDateRange("2026-11-24", "2026-11-29")).toBe(
      "24–29 November 2026",
    );
  });

  it("formats a single day, a cross-month range and a cross-year range", () => {
    expect(formatHubDateRange("2026-12-17", "2026-12-17")).toBe(
      "17 December 2026",
    );
    expect(formatHubDateRange("2026-11-28", "2026-12-02")).toBe(
      "28 November – 2 December 2026",
    );
    expect(formatHubDateRange("2025-10-15", "2026-02-28")).toBe(
      "15 October 2025 – 28 February 2026",
    );
    expect(formatHubDateRange("2026-11-26", null)).toBe("26 November 2026");
    expect(formatHubDateRange(null, "2026-11-26")).toBe("26 November 2026");
  });

  it("no dates at all is Dates not published", () => {
    expect(formatHubDateRange(null, null)).toBe("Dates not published");
  });
});

describe("mapToHubEvent", () => {
  it("maps the Syed Modi event end to end", () => {
    const ev = mapToHubEvent(
      directoryEvent({
        event_id: "v-300",
        event_name: "Syed Modi International 2026",
      }),
      TODAY,
    );
    expect(ev).toEqual({
      id: "v-300",
      name: "Syed Modi International 2026",
      sport: "Badminton",
      city: "Lucknow",
      state: "Uttar Pradesh",
      gender: "Men",
      status: "Live",
      registration: "Not published",
      month: "November",
      date: "24–29 November 2026",
      start: "2026-11-24",
      end: "2026-11-29",
      type: "International tournament",
      deadline: null,
      competition_level: "International",
      age_category: "Senior",
      organizer: "Test Federation",
      // v1.4.129: venue coordinates pass through (null here — the Syed
      // Modi row carries none).
      latitude: null,
      longitude: null,
      // v1.4.141: coordinate provenance passes through too (null here —
      // no coordinates, so no source).
      coordinate_source: null,
      // v1.4.132: the country passes through too (null here — the
      // fixture row records none, which counts as Indian).
      country: null,
      // v1.4.135: the fee and its derived cost pass through (no fee
      // published for the Syed Modi row).
      fee: null,
      cost: "Not published",
      // v1.4.159: the registration URL and the inventory lane label pass
      // through too (none on file for the Syed Modi row).
      registrationUrl: null,
      laneLabel: null,
      // v1.4.161: the date precision passes through (null here — the
      // fixture row records none); hubEventLane reads it for the TBA
      // guard.
      datePrecision: null,
    });
  });

  it("uses the effective deadline over the raw deadline", () => {
    const ev = mapToHubEvent(
      directoryEvent({
        registration_deadline: "2026-11-20",
        effective_registration_deadline: "2026-12-20",
      }),
      TODAY,
    );
    expect(ev.registration).toBe("Open");
    expect(ev.deadline).toBe("2026-12-20");
    const fallback = mapToHubEvent(
      directoryEvent({
        registration_deadline: "2026-11-20",
        effective_registration_deadline: null,
      }),
      TODAY,
    );
    expect(fallback.registration).toBe("Closed");
    expect(fallback.deadline).toBe("2026-11-20");
  });

  it("passes raw gender values through and blanks become Not published", () => {
    expect(
      mapToHubEvent(directoryEvent({ gender_category: "Girls" }), TODAY).gender,
    ).toBe("Girls");
    expect(
      mapToHubEvent(
        directoryEvent({ gender_category: "Men and Women" }),
        TODAY,
      ).gender,
    ).toBe("Mixed");
    const blank = mapToHubEvent(
      directoryEvent({
        city: "",
        state_or_union_territory: "",
        event_type: null,
        start_date: "",
        end_date: "",
        gender_category: null,
        competition_level: null,
        age_category: "",
        organizer: "",
      }),
      TODAY,
    );
    expect(blank.city).toBe("Not published");
    expect(blank.state).toBe("Not published");
    expect(blank.type).toBe("Not published");
    expect(blank.status).toBe("Not published");
    expect(blank.month).toBe("Not published");
    expect(blank.date).toBe("Dates not published");
    expect(blank.start).toBeNull();
    expect(blank.end).toBeNull();
    expect(blank.deadline).toBeNull();
    expect(blank.competition_level).toBeNull();
    expect(blank.age_category).toBeNull();
    expect(blank.organizer).toBeNull();
  });

  it("normalises the live-API place placeholders to Not published (v1.4.128 rendered-check fix)", () => {
    // The import scripts write "Multiple" (multi-venue leagues, foreign
    // venues with no Indian state) and "TBC" (one unpublished city) into
    // the DB, while the seed JSONs carry null for the same events. The
    // hub must treat them as no place, exactly like a blank: otherwise
    // the hero counts "Multiple" as a 37th state (ground truth is 36)
    // and cards read "Multiple, Multiple" where the preview reads
    // "Not published, Not published".
    const multi = mapToHubEvent(
      directoryEvent({ city: "Multiple", state_or_union_territory: "Multiple" }),
      TODAY,
    );
    expect(multi.city).toBe("Not published");
    expect(multi.state).toBe("Not published");
    const tbc = mapToHubEvent(
      directoryEvent({ city: "TBC", state_or_union_territory: "Karnataka" }),
      TODAY,
    );
    expect(tbc.city).toBe("Not published");
    expect(tbc.state).toBe("Karnataka");
    const foreign = mapToHubEvent(
      directoryEvent({ city: "Daegu", state_or_union_territory: "Multiple" }),
      TODAY,
    );
    expect(foreign.city).toBe("Daegu");
    expect(foreign.state).toBe("Not published");
  });

  it("hero meta excludes the Multiple placeholder on live-shaped data", () => {
    // End to end through mapToHubEvent: a real-state event plus a
    // multi-venue event whose live row carries "Multiple" must yield
    // one counted state, not two.
    const liveShaped = [
      mapToHubEvent(directoryEvent({ city: "Mumbai", state_or_union_territory: "Maharashtra" }), TODAY),
      mapToHubEvent(directoryEvent({ city: "Multiple", state_or_union_territory: "Multiple" }), TODAY),
    ];
    expect(liveShaped[1].city).toBe("Not published");
    expect(liveShaped[1].state).toBe("Not published");
    expect(hubHeroMeta(liveShaped).states).toBe(1);
    expect(hubHeroMeta(liveShaped).total).toBe(2);
  });
});

describe("buildHubVocabulary", () => {
  const events = [
    hubEvent({ name: "A", sport: "Cricket", city: "Mumbai", state: "Maharashtra" }),
    hubEvent({ name: "B", sport: "Cricket", city: "Pune", state: "Maharashtra" }),
    hubEvent({ name: "C", sport: "Chess", city: "Chennai", state: "Tamil Nadu" }),
    hubEvent({ name: "D", sport: "Badminton", city: "Mumbai", state: "Maharashtra" }),
    hubEvent({ name: "E", sport: "Hockey", city: "Not published", state: "Not published" }),
  ];

  it("sorts sports and cities, puts Not published state last, skips it for cities", () => {
    const vocab = buildHubVocabulary(events);
    expect(vocab.sports).toEqual(["Badminton", "Chess", "Cricket", "Hockey"]);
    expect(vocab.states).toEqual(["Maharashtra", "Tamil Nadu", "Not published"]);
    expect(vocab.cities).toEqual(["Chennai", "Mumbai", "Pune"]);
  });

  it("maps each city to its state (first occurrence wins) and counts per state", () => {
    const vocab = buildHubVocabulary(events);
    expect(vocab.cityToState).toEqual({
      Mumbai: "Maharashtra",
      Pune: "Maharashtra",
      Chennai: "Tamil Nadu",
    });
    expect(vocab.citiesByState["Maharashtra"]).toEqual([
      { name: "Mumbai", count: 2 },
      { name: "Pune", count: 1 },
    ]);
    expect(vocab.citiesByState["Tamil Nadu"]).toEqual([
      { name: "Chennai", count: 1 },
    ]);
    expect(vocab.citiesByState["Not published"]).toEqual([]);
  });
});

describe("parseHubQuery", () => {
  const vocab = buildHubVocabulary([
    hubEvent({ name: "A", sport: "Cricket", city: "Mumbai", state: "Maharashtra" }),
    hubEvent({ name: "B", sport: "Badminton", city: "Delhi", state: "Delhi" }),
    hubEvent({ name: "C", sport: "Ball Badminton", city: "Chennai", state: "Tamil Nadu" }),
    hubEvent({ name: "D", sport: "Chess", city: "Kolkata", state: "West Bengal" }),
  ]);

  it("'Live badminton' finds status Live and sport Badminton", () => {
    const f = parseHubQuery("Live badminton", vocab);
    expect(f.status).toEqual(["Live"]);
    expect(f.sport).toEqual(["Badminton"]);
  });

  it("'Women's cricket in Maharashtra' finds sport, gender and state", () => {
    const f = parseHubQuery("Women's cricket in Maharashtra", vocab);
    expect(f.sport).toEqual(["Cricket"]);
    expect(f.gender).toEqual(["Women", "Girls"]);
    expect(f.state).toEqual(["Maharashtra"]);
  });

  it("'Events closing soon' finds registration Closing soon", () => {
    const f = parseHubQuery("Events closing soon", vocab);
    expect(f.registration).toEqual(["Closing soon"]);
  });

  it("'ball badminton' picks Ball Badminton, not Badminton", () => {
    const f = parseHubQuery("ball badminton", vocab);
    expect(f.sport).toEqual(["Ball Badminton"]);
  });

  it("unknown words are ignored silently", () => {
    expect(parseHubQuery("zqxwv blorp", vocab)).toEqual(emptyHubFilters());
    expect(parseHubQuery("", vocab)).toEqual(emptyHubFilters());
  });

  it("a matched city also sets its state; Delhi matches as a state first", () => {
    const f = parseHubQuery("events in Chennai", vocab);
    expect(f.city).toEqual(["Chennai"]);
    expect(f.state).toEqual(["Tamil Nadu"]);
    const delhi = parseHubQuery("events in Delhi", vocab);
    expect(delhi.state).toEqual(["Delhi"]);
    expect(delhi.city).toEqual([]);
  });

  it("gender, time, month and trial words", () => {
    expect(parseHubQuery("men and women hockey", vocab).gender).toEqual(["Mixed"]);
    expect(parseHubQuery("boys trials this weekend", vocab)).toEqual(
      expect.objectContaining({
        gender: ["Boys and Girls"],
        type: ["Selection trials"],
        when: ["This weekend"],
      }),
    );
    expect(parseHubQuery("events next month", vocab).when).toEqual(["Next month"]);
    expect(parseHubQuery("events in december", vocab).month).toEqual(["December"]);
    expect(parseHubQuery("events in dec", vocab).month).toEqual(["December"]);
    expect(parseHubQuery("open category", vocab).gender).toContain("Open");
    expect(parseHubQuery("open category", vocab).registration).toEqual([]);
    expect(parseHubQuery("registration open", vocab).registration).toEqual(["Open"]);
  });
});

describe("whenWindow / hubEventOverlaps", () => {
  it("windows from Thu 26 Nov 2026", () => {
    const iso = (w: [Date, Date] | null) =>
      w &&
      w.map(
        (d) =>
          `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
            d.getDate(),
          ).padStart(2, "0")}`,
      );
    expect(iso(whenWindow("Today", TODAY))).toEqual(["2026-11-26", "2026-11-26"]);
    expect(iso(whenWindow("Tomorrow", TODAY))).toEqual(["2026-11-27", "2026-11-27"]);
    expect(iso(whenWindow("Next 3 days", TODAY))).toEqual(["2026-11-26", "2026-11-29"]);
    expect(iso(whenWindow("This week", TODAY))).toEqual(["2026-11-26", "2026-12-02"]);
    // 26 Nov 2026 is a Thursday: this weekend is Sat 28 – Sun 29 Nov.
    expect(iso(whenWindow("This weekend", TODAY))).toEqual(["2026-11-28", "2026-11-29"]);
    expect(iso(whenWindow("This month", TODAY))).toEqual(["2026-11-01", "2026-11-30"]);
    expect(iso(whenWindow("Next month", TODAY))).toEqual(["2026-12-01", "2026-12-31"]);
    expect(whenWindow("Nope", TODAY)).toBeNull();
  });

  it("overlap is inclusive and needs a start date", () => {
    const w = whenWindow("This week", TODAY)!;
    const running = hubEvent({
      name: "running",
      start: "2026-11-24",
      end: "2026-11-29",
    });
    const before = hubEvent({
      name: "before",
      start: "2026-11-20",
      end: "2026-11-25",
    });
    const after = hubEvent({
      name: "after",
      start: "2026-12-03",
      end: "2026-12-05",
    });
    const dateless = hubEvent({ name: "dateless", start: null, end: null });
    expect(hubEventOverlaps(running, w[0], w[1])).toBe(true);
    expect(hubEventOverlaps(before, w[0], w[1])).toBe(false);
    expect(hubEventOverlaps(after, w[0], w[1])).toBe(false);
    expect(hubEventOverlaps(dateless, w[0], w[1])).toBe(false);
  });
});

describe("filterHubEvents", () => {
  const events = [
    hubEvent({ name: "Syed Modi", sport: "Badminton", city: "Lucknow", state: "Uttar Pradesh", status: "Live", gender: "Mixed", start: "2026-11-24", end: "2026-11-29", month: "November" }),
    hubEvent({ name: "Ranji", sport: "Cricket", city: "Mumbai", state: "Maharashtra", status: "Completed", gender: "Men", start: "2025-10-15", end: "2026-02-28", month: "October" }),
    hubEvent({ name: "India Open", sport: "Badminton", city: "Delhi", state: "Delhi", status: "Upcoming", gender: "Open", start: "2026-12-15", end: "2026-12-20", month: "December", type: "Open Tournament" }),
    hubEvent({ name: "Trials", sport: "Athletics", city: "Patiala", state: "Punjab", status: "Upcoming", gender: "Women", start: "2026-11-28", end: "2026-11-29", month: "November", type: "Selection trials" }),
  ];

  it("empty filters return everything", () => {
    expect(filterHubEvents(events, emptyHubFilters(), TODAY)).toHaveLength(4);
  });

  it("filters by sport, state and status, combined with AND", () => {
    const bySport = { ...emptyHubFilters(), sport: ["Badminton"] };
    expect(filterHubEvents(events, bySport, TODAY).map((e) => e.name)).toEqual([
      "Syed Modi",
      "India Open",
    ]);
    const combined = {
      ...emptyHubFilters(),
      sport: ["Badminton"],
      status: ["Live"],
    };
    expect(filterHubEvents(events, combined, TODAY).map((e) => e.name)).toEqual([
      "Syed Modi",
    ]);
    const byState = { ...emptyHubFilters(), state: ["Maharashtra"] };
    expect(filterHubEvents(events, byState, TODAY).map((e) => e.name)).toEqual([
      "Ranji",
    ]);
  });

  it("type matches by substring and when matches by window overlap", () => {
    const byType = { ...emptyHubFilters(), type: ["Selection trials"] };
    expect(filterHubEvents(events, byType, TODAY).map((e) => e.name)).toEqual([
      "Trials",
    ]);
    const thisWeek = { ...emptyHubFilters(), when: ["This week"] };
    expect(
      filterHubEvents(events, thisWeek, TODAY).map((e) => e.name),
    ).toEqual(["Syed Modi", "Trials"]);
  });
});

describe("sportColor / sportInitials", () => {
  it("is deterministic and pinned for known sports", () => {
    expect(sportColor("Cricket")).toBe("#4ec9d8");
    expect(sportColor("Badminton")).toBe("#d8e05b");
    expect(sportColor("Chess")).toBe("#5b8def");
    expect(sportColor("Cricket")).toBe(sportColor("Cricket"));
    expect(
      ["#e8a83e", "#38bd91", "#5b8def", "#b07fe8", "#e87a5b",
       "#4ec9d8", "#d8e05b", "#e88bb0", "#8fb573", "#d08a4e"],
    ).toContain(sportColor("Kabaddi"));
  });

  it("takes the first letters of the first two words, skipping 'and'", () => {
    expect(sportInitials("Table Tennis")).toBe("TT");
    expect(sportInitials("Ball Badminton")).toBe("BB");
    expect(sportInitials("Cricket")).toBe("C");
    expect(sportInitials("Track and Field")).toBe("TF");
    expect(sportInitials("Para-Shooting")).toBe("PS");
    expect(sportInitials("")).toBe("?");
  });
});

describe("computeHubInsights / hubHeroMeta", () => {
  const events = [
    hubEvent({ name: "A", sport: "Cricket", status: "Live", start: "2026-11-24", end: "2026-11-29" }),
    hubEvent({ name: "B", sport: "Cricket", status: "Live", start: "2026-11-20", end: "2026-11-26" }),
    hubEvent({ name: "C", sport: "Chess", status: "Upcoming", start: "2026-12-01", end: "2026-12-02" }),
    hubEvent({ name: "D", sport: "Chess", status: "Upcoming", start: "2026-12-05", end: "2026-12-06" }),
    hubEvent({ name: "E", sport: "Athletics", status: "Completed", start: "2026-10-01", end: "2026-10-02" }),
    hubEvent({ name: "F", sport: "Badminton", status: "Upcoming", start: "2026-11-30", end: "2026-12-01", state: "Not published", city: "Not published" }),
  ];

  it("counts total, live, this-week and the top 3 sports", () => {
    const insights = computeHubInsights(events, TODAY);
    expect(insights.total).toBe(6);
    expect(insights.live).toBe(2);
    // This week is 26 Nov – 2 Dec: A, B, C, F overlap.
    expect(insights.week).toBe(4);
    // Cricket 2, Chess 2 (tie broken by name asc), Athletics 1.
    expect(insights.top).toEqual([
      ["Chess", 2],
      ["Cricket", 2],
      ["Athletics", 1],
    ]);
  });

  it("hero meta counts distinct sports and states excluding Not published", () => {
    expect(hubHeroMeta(events)).toEqual({ total: 6, sports: 4, states: 1 });
  });

  it("empty input is zeros, not a crash", () => {
    expect(computeHubInsights([], TODAY)).toEqual({
      total: 0,
      live: 0,
      week: 0,
      top: [],
    });
    expect(hubHeroMeta([])).toEqual({ total: 0, sports: 0, states: 0 });
  });
});

describe("scoreHubRelevance", () => {
  const liveBadminton = hubEvent({
    name: "Live Badminton", sport: "Badminton", status: "Live",
    start: "2026-11-24", end: "2026-11-29",
  });
  const upcomingBadminton = hubEvent({
    name: "Upcoming Badminton", sport: "Badminton", status: "Upcoming",
    start: "2026-12-15", end: "2026-12-20",
  });
  const liveCricket = hubEvent({
    name: "Live Cricket", sport: "Cricket", status: "Live",
    start: "2026-11-24", end: "2026-11-28",
  });
  const empty = emptyHubFilters();

  it("a query with no parsed intent scores 0 for every event", () => {
    for (const e of [liveBadminton, upcomingBadminton, liveCricket]) {
      expect(scoreHubRelevance(e, empty, empty)).toBe(0);
    }
    // Even with graphical filters active, a no-intent query scores 0.
    expect(
      scoreHubRelevance(liveBadminton, empty, {
        ...empty,
        state: ["Maharashtra"],
      }),
    ).toBe(0);
  });

  it("'Live badminton' ranks the live badminton event first", () => {
    const parsed = { ...empty, status: ["Live"], sport: ["Badminton"] };
    expect(scoreHubRelevance(liveBadminton, parsed, empty)).toBe(14); // sport 10 + status 4
    expect(scoreHubRelevance(upcomingBadminton, parsed, empty)).toBe(10);
    expect(scoreHubRelevance(liveCricket, parsed, empty)).toBe(4);
    const ranked = sortHubEvents(
      [liveCricket, upcomingBadminton, liveBadminton],
      "relevance",
      { parsedQuery: parsed, filters: empty },
    );
    expect(ranked.map((e) => e.name)).toEqual([
      "Live Badminton",
      "Upcoming Badminton",
      "Live Cricket",
    ]);
  });

  it("exact matches score more than partial (substring type) matches", () => {
    const parsed = {
      ...empty,
      sport: ["Athletics"],
      type: ["Selection trials"],
    };
    const athletics = hubEvent({
      name: "Athletics Meet", sport: "Athletics", type: "National championship",
    });
    const trials = hubEvent({
      name: "Trials", sport: "Chess", type: "Selection trials",
    });
    expect(scoreHubRelevance(athletics, parsed, empty)).toBe(10);
    expect(scoreHubRelevance(trials, parsed, empty)).toBe(3);
  });

  it("city outscores state; gender, month and time dimensions count", () => {
    const parsed = {
      ...empty,
      city: ["Mumbai"],
      state: ["Maharashtra"],
      gender: ["Women"],
      month: ["November"],
      when: ["This week"],
    };
    const best = hubEvent({
      name: "Best", city: "Mumbai", state: "Maharashtra", gender: "Women",
      month: "November", status: "Live",
    });
    const stateOnly = hubEvent({
      name: "StateOnly", city: "Pune", state: "Maharashtra", gender: "Men",
      month: "December", status: "Completed",
    });
    // city 8 + state 5 + gender 5 + month 4 + when 5 (Live) = 27
    expect(scoreHubRelevance(best, parsed, empty)).toBe(27);
    // state 5 only: city misses, gender misses, month misses, when misses (Completed)
    expect(scoreHubRelevance(stateOnly, parsed, empty)).toBe(5);
  });

  it("a graphical filter the query did not ask for adds a small bonus only", () => {
    const parsed = { ...empty, sport: ["Cricket"] };
    const filters = { ...empty, state: ["Maharashtra"] };
    const mumbai = hubEvent({ name: "M", sport: "Cricket", state: "Maharashtra" });
    const delhi = hubEvent({ name: "D", sport: "Cricket", state: "Delhi" });
    expect(scoreHubRelevance(mumbai, parsed, filters)).toBe(11);
    expect(scoreHubRelevance(delhi, parsed, filters)).toBe(10);
  });
});

describe("sortHubEvents", () => {
  it("date: earliest start first, dateless last", () => {
    const events = [
      hubEvent({ name: "Dec", start: "2026-12-15", end: "2026-12-20" }),
      hubEvent({ name: "Dateless", start: null, end: null }),
      hubEvent({ name: "Nov", start: "2026-11-24", end: "2026-11-29" }),
    ];
    expect(sortHubEvents(events, "date").map((e) => e.name)).toEqual([
      "Nov",
      "Dec",
      "Dateless",
    ]);
    // Does not mutate the input array.
    expect(events.map((e) => e.name)).toEqual(["Dec", "Dateless", "Nov"]);
  });

  it("popularity: following first, then going; missing counts are 0", () => {
    const events = [
      hubEvent({ id: "a", name: "A", start: "2026-11-24" }),
      hubEvent({ id: "b", name: "B", start: "2026-11-25" }),
      hubEvent({ id: "c", name: "C", start: "2026-11-26" }),
      hubEvent({ id: "d", name: "D", start: "2026-11-23" }),
    ];
    const counts = {
      a: { following: 5, going: 2 },
      b: { following: 5, going: 9 },
      c: { following: 12, going: 0 },
    };
    expect(
      sortHubEvents(events, "popularity", { counts }).map((e) => e.name),
    ).toEqual(["C", "B", "A", "D"]);
  });

  it("deadline: earliest deadline first, no-deadline last, start breaks ties", () => {
    const events = [
      hubEvent({ name: "NoDeadline", deadline: null, start: "2026-11-24" }),
      hubEvent({ name: "Late", deadline: "2026-12-20", start: "2026-12-15" }),
      hubEvent({ name: "Soon2", deadline: "2026-11-28", start: "2026-12-01" }),
      hubEvent({ name: "Soon1", deadline: "2026-11-28", start: "2026-11-26" }),
    ];
    expect(sortHubEvents(events, "deadline").map((e) => e.name)).toEqual([
      "Soon1",
      "Soon2",
      "Late",
      "NoDeadline",
    ]);
  });

  it("relevance without a query falls back to earliest start", () => {
    const events = [
      hubEvent({ name: "Dec", start: "2026-12-15" }),
      hubEvent({ name: "Nov", start: "2026-11-24" }),
    ];
    expect(sortHubEvents(events, "relevance").map((e) => e.name)).toEqual([
      "Nov",
      "Dec",
    ]);
  });
});

describe("resolveHubSort", () => {
  it("relevance with a query, date when browsing, explicit sort always wins", () => {
    expect(resolveHubSort("cricket", null)).toBe("relevance");
    expect(resolveHubSort("  live badminton  ", null)).toBe("relevance");
    expect(resolveHubSort("", null)).toBe("date");
    expect(resolveHubSort("   ", null)).toBe("date");
    expect(resolveHubSort("cricket", "deadline")).toBe("deadline");
    expect(resolveHubSort("", "popularity")).toBe("popularity");
  });
});

describe("hubCardFields", () => {
  it("derives every field from real data", () => {
    const fields = hubCardFields(
      hubEvent({
        name: "India Open",
        sport: "Badminton",
        gender: "Women",
        registration: "Open",
        start: "2026-12-12",
        end: "2026-12-18",
        competition_level: "National",
        age_category: "Senior",
        organizer: "Badminton Association of India",
      }),
    );
    expect(fields).toEqual({
      statusPill: "UPCOMING",
      statusTone: "upcoming",
      // v1.4.159: the neutral plain-text status + the computed lane
      // (upcoming, no entry path, no label -> gold Follow).
      statusPlain: "Upcoming",
      lane: "follow",
      dateRangeUpper: "12–18 DEC 2026",
      eyebrow: "BADMINTON · NATIONAL",
      categoryLine: "Women · Senior",
      levelPill: "National level",
      organiserLine: "Badminton Association of India",
    });
  });

  it("formats single days, cross-month ranges and dateless events", () => {
    const single = hubCardFields(
      hubEvent({ name: "S", start: "2026-12-17", end: "2026-12-17" }),
    );
    expect(single.dateRangeUpper).toBe("17 DEC 2026");
    const crossMonth = hubCardFields(
      hubEvent({ name: "C", start: "2026-11-28", end: "2026-12-02" }),
    );
    expect(crossMonth.dateRangeUpper).toBe("28 NOV – 2 DEC 2026");
    const crossYear = hubCardFields(
      hubEvent({ name: "Y", start: "2025-10-15", end: "2026-02-28" }),
    );
    expect(crossYear.dateRangeUpper).toBe("15 OCT 2025 – 28 FEB 2026");
    const dateless = hubCardFields(
      hubEvent({ name: "N", start: null, end: null }),
    );
    expect(dateless.dateRangeUpper).toBe("DATES TBA");
  });

  it("falls back to Not published and never prints null", () => {
    const fields = hubCardFields(
      hubEvent({
        name: "Bare",
        sport: "Cricket",
        gender: "Not published",
        registration: "Not published",
        status: "Not published",
        start: null,
        end: null,
      }),
    );
    // v1.4.138: a dateless event's top pill reads "DATES TBA", not
    // "NOT PUBLISHED" — the status pill never says "Not published".
    expect(fields.statusPill).toBe("DATES TBA");
    expect(fields.statusTone).toBe("none");
    expect(fields.eyebrow).toBe("CRICKET");
    expect(fields.categoryLine).toBe("Not published");
    expect(fields.levelPill).toBe("Not published");
    expect(fields.organiserLine).toBe("Not published");
  });

  it("passes Girls / Boys and Girls through and omits a missing half", () => {
    expect(
      hubCardFields(
        hubEvent({ name: "G", gender: "Girls", age_category: "Junior" }),
      ).categoryLine,
    ).toBe("Girls · Junior");
    expect(
      hubCardFields(
        hubEvent({ name: "B", gender: "Boys and Girls", age_category: null }),
      ).categoryLine,
    ).toBe("Boys and Girls");
    expect(
      hubCardFields(
        hubEvent({ name: "S", gender: "Not published", age_category: "Senior" }),
      ).categoryLine,
    ).toBe("Senior");
  });

  it("maps the top pill to the event STATUS, not registration, and reads passthrough fields from mapToHubEvent", () => {
    // v1.4.138: the top pill is the status — Live reads "ONGOING"
    // (Aman's word), Completed reads "COMPLETED", Upcoming reads
    // "UPCOMING", a dateless event reads "DATES TBA". Registration no
    // longer drives the pill at all.
    expect(
      hubCardFields(hubEvent({ name: "L", status: "Live" })).statusPill,
    ).toBe("ONGOING");
    expect(
      hubCardFields(hubEvent({ name: "L", status: "Live" })).statusTone,
    ).toBe("live");
    expect(
      hubCardFields(hubEvent({ name: "C", status: "Completed" })).statusPill,
    ).toBe("COMPLETED");
    expect(
      hubCardFields(hubEvent({ name: "C", status: "Completed" })).statusTone,
    ).toBe("completed");
    expect(
      hubCardFields(hubEvent({ name: "U", status: "Upcoming" })).statusPill,
    ).toBe("UPCOMING");
    expect(
      hubCardFields(hubEvent({ name: "U", status: "Upcoming" })).statusTone,
    ).toBe("upcoming");
    expect(
      hubCardFields(hubEvent({ name: "N", status: "Not published" }))
        .statusPill,
    ).toBe("DATES TBA");
    expect(
      hubCardFields(hubEvent({ name: "N", status: "Not published" }))
        .statusTone,
    ).toBe("none");
    // Registration does not move the pill: an Open event and a
    // Not-published one with the same status read the same pill.
    expect(
      hubCardFields(
        hubEvent({ name: "O", status: "Upcoming", registration: "Open" }),
      ).statusPill,
    ).toBe("UPCOMING");
    expect(
      hubCardFields(
        hubEvent({
          name: "P",
          status: "Upcoming",
          registration: "Not published",
        }),
      ).statusPill,
    ).toBe("UPCOMING");

    const mapped = mapToHubEvent(
      directoryEvent({
        event_name: "Syed Modi International 2026",
        sport: "Badminton",
        gender_category: "Girls",
        competition_level: "International",
        age_category: "Senior",
        organizer: "Badminton Association of India",
      }),
      TODAY,
    );
    expect(hubCardFields(mapped)).toEqual({
      statusPill: "ONGOING",
      statusTone: "live",
      // v1.4.159: the neutral plain-text status + the computed lane
      // (live, no entry path, no label -> gold Follow).
      statusPlain: "Ongoing",
      lane: "follow",
      dateRangeUpper: "24–29 NOV 2026",
      eyebrow: "BADMINTON · INTERNATIONAL",
      categoryLine: "Girls · Senior",
      levelPill: "International level",
      organiserLine: "Badminton Association of India",
    });
  });
});

describe("hubSportImage", () => {
  const IMG_DIR = path.resolve(__dirname, "../../client/public/img");

  it("maps the 18 pre-existing verified sports to real files that exist", () => {
    const mapped: Record<string, string> = {
      Archery: "/img/archery.webp",
      Athletics: "/img/relay.webp",
      Badminton: "/img/badminton.webp",
      Boxing: "/img/boxing.webp",
      Chess: "/img/chess-olympiad-2026.webp",
      Cricket: "/img/cricket.webp",
      Cycling: "/img/cycling-mtb-alpine.webp",
      Golf: "/img/golf-mcilroy-players-2014.webp",
      Hockey: "/img/hockey.webp",
      "Ice Hockey": "/img/ice-hockey.webp",
      Kabaddi: "/img/kabaddi-asian-games-2006.webp",
      Shooting: "/img/shooting.webp",
      Snooker: "/img/snooker-table-start.webp",
      Swimming: "/img/swimming-warrior-games-2017.webp",
      Tennis: "/img/tennis-montevideo-2021.webp",
      Triathlon: "/img/triathlon-challenge-taiwan-2013.webp",
      Weightlifting: "/img/weightlifting.webp",
      Wrestling: "/img/wrestling.webp",
    };
    expect(Object.keys(mapped)).toHaveLength(18);
    for (const [sport, image] of Object.entries(mapped)) {
      expect(hubSportImage(sport)).toBe(image);
      expect(fs.existsSync(path.join(IMG_DIR, path.basename(image)))).toBe(true);
    }
    // Case-insensitive lookups resolve to the same files.
    expect(hubSportImage("ice hockey")).toBe("/img/ice-hockey.webp");
    expect(hubSportImage("ATHLETICS")).toBe("/img/relay.webp");
  });

  it("maps the 65 manifest sports to real files that exist (v1.4.130)", () => {
    // Spot-checks across the manifest: single-image sports resolve to
    // their file, multi-image sports resolve to the base file first,
    // and also_covers sharing resolves both spellings to one file.
    const mapped: Record<string, string> = {
      Football: "/img/football.webp",
      Volleyball: "/img/volleyball.webp",
      Basketball: "/img/basketball.webp",
      "Table Tennis": "/img/table-tennis.webp",
      Squash: "/img/squash.webp",
      "Ball Badminton": "/img/ball-badminton.webp",
      "Billiards and Snooker": "/img/billiards-snooker.webp",
      "Kho Kho": "/img/kho-kho.webp",
      "Kho-Kho": "/img/kho-kho.webp",
      Canoeing: "/img/canoeing.webp",
      "Canoeing and Kayaking": "/img/canoeing.webp",
      "Multi-sport (para)": "/img/multi-sport-para.webp",
      "Para-sports": "/img/para-sports.webp",
      Yoga: "/img/yoga.webp",
      Aquatics: "/img/aquatics.webp",
    };
    for (const [sport, image] of Object.entries(mapped)) {
      expect(hubSportImage(sport)).toBe(image);
      expect(fs.existsSync(path.join(IMG_DIR, path.basename(image)))).toBe(true);
    }
    // Multi-image sports list all their files, base first.
    expect(hubSportImages("Football")).toEqual([
      "/img/football.webp",
      "/img/football-2.webp",
      "/img/football-3.webp",
    ]);
    expect(hubSportImages("Judo")).toEqual([
      "/img/judo.webp",
      "/img/judo-2.webp",
      "/img/judo-3.webp",
    ]);
    expect(hubSportImages("Cricket")).toEqual(["/img/cricket.webp"]);
    expect(hubSportImages("Sepaktakraw")).toEqual([]);
  });

  it("picks one image per event, deterministically by event id (v1.4.130)", () => {
    // Same event id always gets the same image; different ids of a
    // 3-image sport spread across the images.
    expect(hubEventSportImage("Football", "v-001")).toBe(
      hubEventSportImage("Football", "v-001"),
    );
    const seen = new Set(
      ["v-001", "v-002", "v-003", "v-004", "v-005", "v-006", "v-007", "v-008"].map(
        (id) => hubEventSportImage("Football", id),
      ),
    );
    expect(seen.size).toBeGreaterThan(1);
    for (const img of seen) {
      expect(["/img/football.webp", "/img/football-2.webp", "/img/football-3.webp"]).toContain(img);
    }
    // Single-image sports always return their one image.
    expect(hubEventSportImage("Cricket", "v-001")).toBe("/img/cricket.webp");
    expect(hubEventSportImage("Yoga", "v-001")).toBe("/img/yoga.webp");
  });

  it("returns null only for sports with no verified image", () => {
    for (const sport of ["Sepaktakraw", "", "Quidditch"]) {
      expect(hubSportImage(sport)).toBeNull();
      expect(hubEventSportImage(sport, "v-001")).toBeNull();
    }
  });
});

describe("hubStateCounts", () => {
  it("ranks states by count desc then name asc, from the given set", () => {
    const events = [
      hubEvent({ name: "A", state: "Maharashtra" }),
      hubEvent({ name: "B", state: "Maharashtra" }),
      hubEvent({ name: "C", state: "Tamil Nadu" }),
      hubEvent({ name: "D", state: "Not published" }),
    ];
    expect(hubStateCounts(events)).toEqual([
      { state: "Maharashtra", count: 2 },
      { state: "Not published", count: 1 },
      { state: "Tamil Nadu", count: 1 },
    ]);
    expect(hubStateCounts([])).toEqual([]);
  });
});
