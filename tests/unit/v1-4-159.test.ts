/**
 * v1.4.159 — Follow vs Participate in colour on the /events directory
 * list cards (Aman's approved preview
 * ~/workspace/follow-participate-colors-preview.html, "Go ahead"
 * 1 Dec ~11:25 SGT).
 *
 * The rule (computed at runtime from the visitor's date + the data,
 * never hardcoded):
 * - Green only when the event is LIVE (upcoming or ongoing) AND
 *   genuinely enterable: a registration URL on file, or a fee
 *   published (any fee string other than a silent one).
 * - Live + labelled "participate" + enterable -> green; live +
 *   labelled "both" + enterable -> both colours; everything else
 *   live -> gold Follow only (including participate-labelled events
 *   with no entry path, and follow-labelled events WITH an entry
 *   path — the label gates the colour, the path alone never greens).
 * - Completed or dateless -> grey, no lane colour.
 * - The status pill is neutral (plain text, no fill) because the old
 *   tones reused gold for Upcoming and green for Ongoing.
 * - The hybrid "Follow + Enter" label is NOT reintroduced.
 *
 * Reference numbers (preview, 1 Dec 2026, 566 events): 135 live —
 * 101 gold only, 26 green only, 8 both; 74 live labelled participate,
 * 34 genuinely enterable. They are reference only: the shipped code
 * computes the counts from the live data. The date-pinned DB snapshot
 * below reads 130 live (96 / 26 / 8) from the packaged data.db —
 * the 5-event gap is pre-existing DB/JSON drift, not a rule
 * difference: five 2027 TBA events (v-384/385/386/388/389) carry
 * placeholder 2027-01-01–2027-12-31 dates in the DB while the
 * inventory JSONs leave them dateless. v-322 is dateless in both
 * since v1.4.161, and the 9 precision-TBA rows are grey under the
 * v1.4.161 guard (live but lane "none"). The rule is identical on
 * either dataset.
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import {
  emptyHubFilters,
  filterHubEvents,
  hubCardFields,
  hubEventEnterable,
  hubEventLane,
  hubFiltersFromParams,
  hubFiltersToParams,
  hubLaneFacetCounts,
  hubLaneMatches,
  mapToHubEvent,
  type DirectoryPageEvent,
  type HubEvent,
  type HubFilterState,
  type HubVocabulary,
} from "@/components/events/events-hub-model";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");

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
    fee: partial.fee ?? null,
    cost: partial.cost,
    registrationUrl: partial.registrationUrl ?? null,
    laneLabel: partial.laneLabel ?? null,
  };
}

const VOCAB: HubVocabulary = {
  sports: ["Cricket", "Running", "Chess"],
  states: ["Maharashtra"],
  cities: ["Mumbai", "Pune"],
  cityToState: { Mumbai: "Maharashtra", Pune: "Maharashtra" },
  citiesByState: {},
};

describe("v1.4.159 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("prepends the v1.4.159 header and keeps the history below it", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.159 (on v1.4.158)");
    expect(notes).toContain("# PATCH NOTES — v1.4.158 (on v1.4.157)");
    expect(notes).toContain("# PATCH NOTES — v1.4.157 (on v1.4.156)");
    expect(notes.split("\n").length).toBeGreaterThan(13434);
  });
});

describe("v1.4.159 — the honest green rule", () => {
  it("enterable means a registration URL or a published fee", () => {
    expect(
      hubEventEnterable(
        hubEvent({ name: "A", registrationUrl: "https://example.in/x" }),
      ),
    ).toBe(true);
    expect(
      hubEventEnterable(hubEvent({ name: "B", fee: "Rs 2,000" })),
    ).toBe(true);
    expect(hubEventEnterable(hubEvent({ name: "C", fee: "Free" }))).toBe(
      true,
    );
    expect(
      hubEventEnterable(hubEvent({ name: "D", fee: "Not published" })),
    ).toBe(false);
    expect(hubEventEnterable(hubEvent({ name: "E", fee: null }))).toBe(
      false,
    );
    expect(hubEventEnterable(hubEvent({ name: "F", fee: "" }))).toBe(false);
  });

  it("greens only live participate/both-labelled events with an entry path", () => {
    const cases: Array<{
      label: string;
      event: HubEvent;
      lane: string;
    }> = [
      {
        label: "participate + URL, upcoming",
        event: hubEvent({
          name: "P1",
          status: "Upcoming",
          laneLabel: "participate",
          registrationUrl: "https://example.in/x",
        }),
        lane: "participate",
      },
      {
        label: "participate + fee, live",
        event: hubEvent({
          name: "P2",
          status: "Live",
          laneLabel: "participate",
          fee: "Rs 2,000",
        }),
        lane: "participate",
      },
      {
        label: "participate, no entry path",
        event: hubEvent({
          name: "P3",
          status: "Upcoming",
          laneLabel: "participate",
        }),
        lane: "follow",
      },
      {
        label: "participate, fee 'Not published'",
        event: hubEvent({
          name: "P4",
          status: "Upcoming",
          laneLabel: "participate",
          fee: "Not published",
        }),
        lane: "follow",
      },
      {
        label: "both + URL, live",
        event: hubEvent({
          name: "B1",
          status: "Live",
          laneLabel: "both",
          registrationUrl: "https://example.in/x",
        }),
        lane: "both",
      },
      {
        label: "both, no entry path",
        event: hubEvent({
          name: "B2",
          status: "Upcoming",
          laneLabel: "both",
        }),
        lane: "follow",
      },
      {
        label: "follow + URL stays gold",
        event: hubEvent({
          name: "F1",
          status: "Upcoming",
          laneLabel: "follow",
          registrationUrl: "https://example.in/x",
        }),
        lane: "follow",
      },
      {
        label: "unlabelled + URL stays gold",
        event: hubEvent({
          name: "F2",
          status: "Upcoming",
          registrationUrl: "https://example.in/x",
        }),
        lane: "follow",
      },
      {
        label: "participate + URL, completed",
        event: hubEvent({
          name: "C1",
          status: "Completed",
          laneLabel: "participate",
          registrationUrl: "https://example.in/x",
        }),
        lane: "none",
      },
      {
        label: "both + URL, completed",
        event: hubEvent({
          name: "C2",
          status: "Completed",
          laneLabel: "both",
          registrationUrl: "https://example.in/x",
        }),
        lane: "none",
      },
      {
        label: "participate + URL, dateless",
        event: hubEvent({
          name: "D1",
          status: "Not published",
          laneLabel: "participate",
          registrationUrl: "https://example.in/x",
        }),
        lane: "none",
      },
    ];
    for (const c of cases) {
      expect(hubEventLane(c.event)).toBe(c.lane);
    }
  });

  it("a both-lane card matches both lane-filter values", () => {
    const both = hubEvent({
      name: "B",
      status: "Live",
      laneLabel: "both",
      registrationUrl: "https://example.in/x",
    });
    expect(hubLaneMatches(both, "Follow")).toBe(true);
    expect(hubLaneMatches(both, "Participate")).toBe(true);
    const gold = hubEvent({ name: "G", status: "Upcoming" });
    expect(hubLaneMatches(gold, "Follow")).toBe(true);
    expect(hubLaneMatches(gold, "Participate")).toBe(false);
    const green = hubEvent({
      name: "P",
      status: "Upcoming",
      laneLabel: "participate",
      fee: "Rs 1,000",
    });
    expect(hubLaneMatches(green, "Follow")).toBe(false);
    expect(hubLaneMatches(green, "Participate")).toBe(true);
  });
});

describe("v1.4.159 — neutral status pill + lane on the card fields", () => {
  it("maps every status to a plain title-case label and keeps the old pill", () => {
    const cases: Array<{
      status: HubEvent["status"];
      plain: string;
      pill: string;
    }> = [
      { status: "Live", plain: "Ongoing", pill: "ONGOING" },
      { status: "Upcoming", plain: "Upcoming", pill: "UPCOMING" },
      { status: "Completed", plain: "Completed", pill: "COMPLETED" },
      { status: "Not published", plain: "Dates TBA", pill: "DATES TBA" },
    ];
    for (const c of cases) {
      const fields = hubCardFields(hubEvent({ name: "E", status: c.status }));
      expect(fields.statusPlain).toBe(c.plain);
      expect(fields.statusPill).toBe(c.pill);
    }
  });

  it("carries the computed lane on the card fields", () => {
    const green = hubCardFields(
      hubEvent({
        name: "P",
        status: "Upcoming",
        laneLabel: "participate",
        fee: "Rs 1,000",
      }),
    );
    expect(green.lane).toBe("participate");
    const grey = hubCardFields(
      hubEvent({ name: "C", status: "Completed", laneLabel: "both" }),
    );
    expect(grey.lane).toBe("none");
  });
});

describe("v1.4.159 — lane filter", () => {
  const list: HubEvent[] = [
    hubEvent({ name: "Gold", status: "Upcoming" }),
    hubEvent({
      name: "Green",
      status: "Upcoming",
      laneLabel: "participate",
      fee: "Rs 1,000",
    }),
    hubEvent({
      name: "Both",
      status: "Live",
      laneLabel: "both",
      registrationUrl: "https://example.in/x",
    }),
    hubEvent({
      name: "Done",
      status: "Completed",
      laneLabel: "participate",
      registrationUrl: "https://example.in/x",
    }),
    hubEvent({
      name: "Dateless",
      status: "Not published",
      laneLabel: "both",
      fee: "Rs 500",
    }),
  ];

  it("Follow keeps gold + both, Participate keeps green + both", () => {
    const follow = filterHubEvents(list, {
      ...emptyHubFilters(),
      lane: ["Follow"],
    }, "2026-12-01");
    expect(follow.map((e) => e.name).sort()).toEqual(["Both", "Gold"]);
    const participate = filterHubEvents(list, {
      ...emptyHubFilters(),
      lane: ["Participate"],
    }, "2026-12-01");
    expect(participate.map((e) => e.name).sort()).toEqual(["Both", "Green"]);
    const all = filterHubEvents(list, emptyHubFilters(), "2026-12-01");
    expect(all).toHaveLength(5);
  });

  it("a lane filter never resurrects a completed event", () => {
    const filtered = filterHubEvents(list, {
      ...emptyHubFilters(),
      status: ["Completed"],
      lane: ["Follow"],
    }, "2026-12-01");
    expect(filtered).toHaveLength(0);
  });

  it("round-trips through the URL params and drops invalid values", () => {
    const params = hubFiltersToParams({
      ...emptyHubFilters(),
      lane: ["Follow"],
    });
    expect(params.get("lane")).toBe("Follow");
    const saved = hubFiltersFromParams("?lane=Participate", VOCAB);
    expect(saved.filters.lane).toEqual(["Participate"]);
    const invalid = hubFiltersFromParams("?lane=Both", VOCAB);
    expect(invalid.filters.lane).toEqual([]);
    const two = hubFiltersFromParams("?lane=Follow,Participate", VOCAB);
    expect(two.filters.lane).toEqual(["Follow"]);
    const empty = hubFiltersToParams(emptyHubFilters());
    expect(empty.get("lane")).toBeNull();
  });

  it("counts both-lane cards under both chips", () => {
    const counts = hubLaneFacetCounts(list, emptyHubFilters(), "2026-12-01");
    expect(counts).toEqual({ all: 5, follow: 2, participate: 2 });
  });
});

describe("v1.4.159 — date-pinned counts from the packaged data.db", () => {
  it("computes the 1 Dec 2026 lane split from the live data (not literals)", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    const rows = db
      .prepare("SELECT * FROM events_2026 WHERE event_id LIKE 'v-%'")
      .all() as unknown as DirectoryPageEvent[];
    expect(rows).toHaveLength(566);
    const today = "2026-12-01";
    const lanes = rows.map((r) => hubEventLane(mapToHubEvent(r, today)));
    const live = lanes.filter((l) => l !== "none");
    const follow = lanes.filter((l) => l === "follow").length;
    const participate = lanes.filter((l) => l === "participate").length;
    const both = lanes.filter((l) => l === "both").length;
    // Live on 1 Dec 2026 from the packaged DB: 130 events. The
    // preview's 135 was computed from the inventory JSONs (where the
    // five 2027 TBA events are dateless and v-322 has no dates) — the
    // DB carries placeholder 2027 dates for v-384/385/386/388/389,
    // and v-322 is dateless since v1.4.161. The 9 precision-TBA rows
    // are grey under the v1.4.161 guard (live but lane "none").
    // Same rule.
    // v4.0.5: live 131 (98 / 26 / 7) — v-339/v-351 un-grey,
    // postponed v-315 greys.
    expect(live).toHaveLength(143); // v4.0.12 sets 4-6 roll-forward/lane corrections
    expect(follow).toBe(116); // v4.0.12 sets 4-6 // v4.0.11 lane corrections // v4.0.10 roll-forward // v4.0.9 roll-forward + gating
    expect(participate).toBe(22); // v4.0.12 sets 4-6 // v4.0.9 roll-forward + gating
    expect(both).toBe(5); // v4.0.12 unchanged // v4.0.11
    const labelled = rows.filter(
      (r) =>
        (r.follow_or_participate === "participate" ||
          r.follow_or_participate === "both") &&
        hubEventLane(mapToHubEvent(r, today)) !== "none",
    );
    expect(labelled).toHaveLength(63); // v4.0.12 sets 4-6 // v4.0.11 gating // v4.0.9 roll-forward
    const enterable = labelled.filter((r) =>
      hubEventEnterable(mapToHubEvent(r, today)),
    );
    expect(enterable).toHaveLength(27); // v4.0.12 sets 4-6 // v4.0.11 gating // v4.0.9 roll-forward + gating
    db.close();
  });
});

describe("v1.4.159 — the port is in the page and the CSS", () => {
  it("renders the neutral pill, lane classes, Register button and lane chips", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("eh-status-neutral");
    expect(page).toContain("fields.statusPlain");
    expect(page).toContain("data-lane={lane}");
    expect(page).toContain("eh-register");
    expect(page).toContain('data-testid="hub-lane-all"');
    expect(page).toContain('data-testid="hub-lane-follow"');
    expect(page).toContain('data-testid="hub-lane-participate"');
    expect(page).toContain("hubLaneFacetCounts");
    expect(page).not.toContain("eh-tone-live");
    expect(page).not.toContain("Follow + Enter");
    const css = read("client/src/pages/events-hub.css");
    expect(css).toContain("--eh-lane-gold: #e8a33d");
    expect(css).toContain("--eh-lane-green: #22c55e");
    expect(css).toContain(".eh-event.eh-lane-follow");
    expect(css).toContain(".eh-event.eh-lane-both");
    expect(css).toContain("inset 0 -5px 0 var(--eh-lane-green)");
    expect(css).toContain(".eh-status-pill.eh-status-neutral");
    expect(css).toContain(".eh-register");
    expect(css).toContain(".eh-lane-chip");
    // The lane borders are scoped under .eh-page on purpose: the
    // site-wide light-mode rule `html[data-theme="light"] * {
    // border-color: transparent }` beats a single class, so an
    // unscoped gold outline (Follow button, chips) would render
    // borderless in light mode. The card edges already carry two
    // classes and need no scoping.
    expect(css).toContain(".eh-page .eh-follow");
    // v1.4.160 removed the Follow/Participate tags (the tag duplicated
    // the button below it), so their rules are gone; the neutral
    // Completed tag keeps its rule.
    expect(css).not.toContain(".eh-page .eh-tag-follow");
    expect(css).not.toContain(".eh-page .eh-tag-participate");
    expect(css).toContain(".eh-page .eh-tag-neutral");
    expect(css).toContain(".eh-page .eh-lane-chip");
  });

  it("leaves every medal total exactly as it is in 158", () => {
    for (const rel of [
      "client/src/components/events/events-hub-model.ts",
      "client/src/pages/events.tsx",
      "client/src/pages/events-hub.css",
    ]) {
      const src = read(rel);
      expect(src).not.toContain("1,506");
      expect(src).not.toContain("1,661");
    }
  });
});
