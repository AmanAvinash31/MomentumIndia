/**
 * v1.4.189 — dataset-validation fixes, CLIENT side (Worker G).
 *
 * #13 polls "08 Sports covered" -> "8"; #15 facilities listings vs
 * Khelo India Centres programme count; #18 women 43% denominator;
 * #17 article metadata display (standfirst / sport / reporting mode /
 * named sources / image credit+type / correction state); #24 demo
 * polls never counted as active polls; #22 Schedule countdowns wired
 * to GET /api/schedule/countdowns; #16 map excludes null coordinates;
 * #20 sources dashboard vs SSR methodology (comparison, no build).
 *
 * Counts are computed from the data in the test, never copied from
 * the page copy. Source-level assertions follow the house convention
 * (node env, no jsdom).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { SAI, ACADEMIES, KIC_TOTAL, KIC_STATES } from "../../client/src/data/rise";
import facilitiesJson from "../../client/src/data/facilities.json";
import { articleSourceNames } from "../../client/src/lib/article-standfirst";
import {
  buildHubVocabulary,
  isIndiaVenueCoord,
  mapToHubEvent,
  resolveHubMapPoint,
  resolveHubMapPoints,
  type DirectoryPageEvent,
  type HubEvent,
} from "@/components/events/events-hub-model";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const TODAY = "2026-12-08";

/** Minimal DirectoryPageEvent; the unlisted fields are irrelevant here. */
function directoryEvent(partial: Record<string, unknown>): DirectoryPageEvent {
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
    coordinate_source: partial.coordinate_source ?? null,
  };
}

describe("#13 — polls hero reads \"8 sports\", not \"08\"", () => {
  it("the Sports covered stat is 8 (no leading zero)", () => {
    const src = read("client/src/pages/polls.tsx");
    expect(src).toContain("<strong className=\"block text-[22px] leading-[1.2]\">8</strong>");
    expect(src).not.toContain(">08</strong>");
  });
});

describe("#15 — facilities listings vs Khelo India Centres", () => {
  const open = SAI.filter((x) => x.st === "open");
  it("the verified split is 25 NCOE + 64 STC + 10 extension = 99 open SAI", () => {
    expect(open.filter((x) => x.t === "NCOE").length).toBe(25);
    expect(open.filter((x) => x.t === "STC").length).toBe(64);
    expect(open.filter((x) => x.t === "Extension").length).toBe(10);
    expect(open.length).toBe(99);
  });
  it("313 listings = 99 open SAI + 214 academies; 1,066 KIC is a programme count", () => {
    expect(ACADEMIES.length).toBe(214);
    expect(open.length + ACADEMIES.length).toBe(313);
    expect(KIC_TOTAL).toBe(1066);
    expect(KIC_STATES).toBe(36);
  });
  it("rise.tsx states the split and the separation, computed from the data", () => {
    const src = read("client/src/pages/rise.tsx");
    // The split is rendered from computed counts, not hardcoded totals.
    expect(src).toContain("const ncoeOpen = saiOpen.filter(x => x.t === \"NCOE\").length;");
    expect(src).toContain("const stcOpen = saiOpen.filter(x => x.t === \"STC\").length;");
    expect(src).toContain("const extOpen = saiOpen.filter(x => x.t === \"Extension\").length;");
    // The totals line names the split and separates the programme count.
    expect(src).toContain("verified listings — {saiOpen.length} open SAI centres");
    expect(src).toContain("Khelo India Centres are a programme count, not listings on this page");
    // The KIC stat itself is labelled a programme count, not listings.
    expect(src).toContain("Khelo India Centres — programme count, not listings —");
    // No hardcoded 99 / 64 / 10 in the rendered copy.
    expect(src).not.toMatch(/\{99\} open SAI|64 Training Centres, 10 extension/);
  });
});

describe("#18 — women 43% carries its denominator", () => {
  it("3,315 girls' places out of 7,691 sanctioned places = 43%", () => {
    let b = 0;
    let g = 0;
    for (const c of (facilitiesJson as any).sai as { st: string; seats?: [string, number, number][] }[]) {
      if (c.st !== "open") continue;
      for (const [, x, y] of c.seats ?? []) {
        b += x;
        g += y;
      }
    }
    expect(g).toBe(3315);
    expect(b + g).toBe(7691);
    expect(Math.round((100 * g) / (b + g))).toBe(43);
  });
  it("plus.tsx shows the denominator beside the share, computed from the data", () => {
    const src = read("client/src/pages/plus.tsx");
    expect(src).toContain("Share of SAI centre places for girls — ${nat.g.toLocaleString(\"en-IN\")} of ${(nat.b + nat.g).toLocaleString(\"en-IN\")} sanctioned places");
  });
});

describe("#17 — article source names are names only, never links", () => {
  it("parses a JSON array of names", () => {
    expect(articleSourceNames(JSON.stringify(["PTI", "Hockey India"]))).toEqual(["PTI", "Hockey India"]);
  });
  it("parses an array of { name } objects", () => {
    expect(articleSourceNames([{ name: "PTI" }, { name: "SAI" }])).toEqual(["PTI", "SAI"]);
  });
  it("parses comma-separated plain text", () => {
    expect(articleSourceNames("PTI, Hockey India")).toEqual(["PTI", "Hockey India"]);
  });
  it("strips URLs instead of rendering them", () => {
    expect(articleSourceNames(["PTI https://example.com/story", "www.hockeyindia.org"])).toEqual(["PTI"]);
    expect(articleSourceNames("Hockey India (https://hockeyindia.org)")).toEqual(["Hockey India"]);
  });
  it("null / empty values return no names", () => {
    expect(articleSourceNames(null)).toEqual([]);
    expect(articleSourceNames(undefined)).toEqual([]);
    expect(articleSourceNames("")).toEqual([]);
    expect(articleSourceNames("   ")).toEqual([]);
  });
  it("news.tsx carries the new fields through and renders them only when present", () => {
    const src = read("client/src/pages/news.tsx");
    expect(src).toContain("standfirst: db.standfirst ?? null,");
    expect(src).toContain("sport: db.sport ?? null,");
    expect(src).toContain("reporting_mode: db.reporting_mode ?? null,");
    expect(src).toContain("sources: db.sources ?? null,");
    expect(src).toContain("image_type: db.image_type ?? null,");
    expect(src).toContain("image_credit: db.image_credit ?? null,");
    expect(src).toContain("correction_state: db.correction_state ?? null,");
    expect(src).toContain("data-testid=\"article-metadata\"");
    expect(src).toContain("storedStandfirst ?? articleStandfirst(l as any)");
  });
  it("the directory query and site-links memo sit above the early returns (React #310)", () => {
    // A DB-only article crashed with React #310: the loading render
    // returned the skeleton before these hooks ran, so the loaded
    // render called two more hooks than the loading one. Seeded
    // articles never hit the early returns and never crashed.
    const src = read("client/src/pages/news.tsx");
    const hooksAt = src.indexOf("queryKey: [\"/api/events/directory\"]");
    const earlyReturnAt = src.indexOf("if (!seeded && dbLoading) {");
    expect(hooksAt).toBeGreaterThan(-1);
    expect(earlyReturnAt).toBeGreaterThan(-1);
    expect(hooksAt).toBeLessThan(earlyReturnAt);
  });
});

describe("#24 — demo polls are labelled DEMO and never counted as active", () => {
  it("the hero Active polls count comes from the API's active_real_polls, not 2 + demo polls", () => {
    const src = read("client/src/pages/polls.tsx");
    expect(src).toContain("active_real_polls?: number;");
    expect(src).toContain("const activeCount = data?.active_real_polls;");
    expect(src).not.toContain("activePollCount(liveEventPolls.length)");
    expect(src).not.toContain("2 + openEventPolls");
    expect(src).toContain("{activeCount ?? \"…\"}");
  });
  it("demo event cards carry the DEMO label and demo-votes wording", () => {
    const src = read("client/src/pages/polls.tsx");
    expect(src).toContain("{isDemo ? \"DEMO\" : \"REAL VOTES\"}");
    expect(src).toContain("demo votes");
    expect(src).toContain("Demo poll — these options are illustrative and the vote total below is not real.");
  });
});

describe("#22 — Schedule countdowns use the server lifecycle", () => {
  it("explore.tsx fetches /api/schedule/countdowns and renders completed as Completed", () => {
    const src = read("client/src/pages/explore.tsx");
    expect(src).toContain("queryKey: [\"/api/schedule/countdowns\"]");
    expect(src).toContain("countdownsData?.countdowns");
    expect(src).toContain("lifecycle: api?.lifecycle ?? (c.at ? \"upcoming\" : \"tba\")");
    expect(src).toContain(">Completed{c.endDate ? ` · ended ${c.endDate}` : \"\"}</span>");
    expect(src).toContain(">Under way</span>");
    // Upcoming first, completed last.
    expect(src).toContain("upcoming: 0, ongoing: 1, tba: 2, completed: 3");
    expect(src).toContain("{countdownRows.map(c => <Row key={c.t} c={c} />)}");
  });
  it("the server classifies the Asian Para Games completed for today", async () => {
    const { buildCountdownsResponse } = await import("../../server/schedule-data");
    const { COUNTDOWNS } = await import("../../client/src/data/index");
    const res = buildCountdownsResponse(COUNTDOWNS as never, "2026-12-08") as {
      countdowns: { title: string; lifecycle: string; days_to_start: number | null }[];
      upcoming: string[];
      completed: string[];
    };
    const para = res.countdowns.find((c) => c.title === "Asian Para Games");
    expect(para?.lifecycle).toBe("completed");
    expect(para?.days_to_start).toBeNull();
    expect(res.upcoming).toEqual(["Los Angeles 2028"]);
    expect(res.completed).toEqual(["Asian Para Games"]);
  });
});

describe("#16 — map excludes null coordinates", () => {
  it("mapToHubEvent normalises 0,0 to a null pair — never a Gulf of Guinea pin", () => {
    const ev = mapToHubEvent(
      directoryEvent({ latitude: 0, longitude: 0 }),
      TODAY,
    );
    expect(ev.latitude).toBeNull();
    expect(ev.longitude).toBeNull();
  });
  it("a half-missing pair is null too — one real half does not rescue a 0", () => {
    const ev = mapToHubEvent(
      directoryEvent({ latitude: 28.6, longitude: 0 }),
      TODAY,
    );
    expect(ev.latitude).toBeNull();
    expect(ev.longitude).toBeNull();
  });
  it("null stays null, and real coordinates pass through untouched", () => {
    const nul = mapToHubEvent(directoryEvent({ latitude: null, longitude: null }), TODAY);
    expect(nul.latitude).toBeNull();
    expect(nul.longitude).toBeNull();
    const real = mapToHubEvent(
      directoryEvent({ latitude: 28.6139, longitude: 77.209 }),
      TODAY,
    );
    expect(real.latitude).toBe(28.6139);
    expect(real.longitude).toBe(77.209);
  });
  it("isIndiaVenueCoord rejects 0,0 and null outright", () => {
    expect(isIndiaVenueCoord(0, 0)).toBe(false);
    expect(isIndiaVenueCoord(null, null)).toBe(false);
    expect(isIndiaVenueCoord(28.6139, 77.209)).toBe(true);
  });
  it("a coordinate-less event with no location at all is unplotted", () => {
    const ev = hubEvent({
      name: "Nowhere Open",
      city: "Not published",
      state: "Not published",
      latitude: null,
      longitude: null,
    });
    const vocab = buildHubVocabulary([ev]);
    expect(resolveHubMapPoint(ev, vocab)).toBeNull();
    const { points, unplotted } = resolveHubMapPoints([ev], vocab);
    expect(points).toHaveLength(0);
    expect(unplotted).toHaveLength(1);
  });
  it("a coordinate-less event with a known city plots at the city lookup, never at 0,0", () => {
    const ev = hubEvent({
      name: "City Open",
      city: "Mumbai",
      state: "Maharashtra",
      latitude: null,
      longitude: null,
    });
    const vocab = buildHubVocabulary([ev]);
    const point = resolveHubMapPoint(ev, vocab);
    expect(point?.tier).toBe("city");
    expect(point?.lat).not.toBe(0);
    expect(point?.lng).not.toBe(0);
  });
});

describe("#20 — sources dashboard vs SSR methodology (comparison, no build)", () => {
  it("the client dashboard already covers hierarchy, counting rules, completeness and corrections", () => {
    const src = read("client/src/pages/sources.tsx");
    expect(src).toContain("Tier 1 · Official records");
    expect(src).toContain("Tier 2 · Open data feeds");
    expect(src).toContain("Tier 3 · Publisher feeds");
    expect(src).toContain("\"Medal counting rules\"");
    expect(src).toContain("\"Event verification rules\"");
    expect(src).toContain("data-testid=\"sources-methodology\"");
    expect(src).toContain("How complete is our data?");
    expect(src).toContain("CorrectionCTA");
  });
  it("the SSR methodology carries the sections the dashboard does not duplicate", () => {
    const seo = read("server/seo.ts");
    // Known discrepancies (computed from stored sums vs the pinned
    // totals) and the last-ingest timestamp live in the SSR shell
    // only — the client dashboard does not restate them, so there
    // is no duplicate to remove and no section missing from both.
    expect(seo).toContain("Known discrepancies —");
    expect(seo).toContain("Last successful checks —");
    expect(seo).toContain("sourcesMethodologyParagraphs");
    const src = read("client/src/pages/sources.tsx");
    expect(src).not.toContain("Known discrepancies");
  });
});

describe("#30 — coordinate precision: city-level approximations labelled, no exact directions implied (already present in the 188 tree, verified — Worker H)", () => {
  const LEGEND_NOTE =
    "Pins are city-level approximate unless a verified venue is published.";

  it("the live map legend visibly labels pins as city-level approximate", () => {
    const src = read("client/src/components/events/events-hub-map.tsx");
    // The note is rendered in the visible legend block, not buried in a
    // comment: it sits inside the .ehm-legend div, in its own
    // .ehm-legend-note span.
    expect(src).toContain(LEGEND_NOTE);
    expect(src).toMatch(
      /<span className="ehm-legend-note">\s*Pins are city-level approximate unless a verified venue is published\.\s*<\/span>/,
    );
    expect(src.indexOf(LEGEND_NOTE)).toBeGreaterThan(
      src.indexOf('className="ehm-legend"'),
    );
  });

  it("no directions / maps link exists in the live events map or events page", () => {
    // Source-level check (no live map): strip line comments, then
    // assert no directions link or external maps URL. Tile-layer and
    // attribution URLs (Esri / OpenStreetMap) are not directions
    // links and are allowed. The dead events-map.tsx is excluded —
    // its only "directions" hit is a code comment about 8-direction
    // pin offsets, not a link.
    const codeOf = (rel: string) =>
      read(rel)
        .split("\n")
        .filter((line) => !line.trim().startsWith("//"))
        .join("\n");
    for (const rel of [
      "client/src/components/events/events-hub-map.tsx",
      "client/src/pages/events.tsx",
    ]) {
      const code = codeOf(rel);
      expect(code).not.toMatch(/directions/i);
      expect(code).not.toMatch(/maps\.google\.com|google\.com\/maps/i);
      expect(code).not.toMatch(/waze\.com|maps\.apple\.com/i);
      expect(code).not.toMatch(/openstreetmap\.org\/directions/i);
      expect(code).not.toMatch(/get directions/i);
    }
  });
});
