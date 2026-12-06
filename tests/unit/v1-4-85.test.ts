/**
 * v1.4.85 — event-page redesign ported into site code (Aman approved
 * the preview 22 Nov 2026), plus the results-matcher false-positive fix.
 *
 * What is pinned:
 * - Matcher: v-328 (Dr. T. Ao Inter-District Football Tournament) no
 *   longer matches the ISL "Inter Kashi" headline ("inter" / "district"
 *   / "tournament" / ordinals are not distinctive keywords); v-229
 *   matches exactly its two real results (29 Oct 121-run win, 17 Oct
 *   four-wicket win) — the Asian Games headline that "team" used to
 *   drag in no longer matches; v-216 still matches its two rows.
 * - Helpers, verified against the three preview examples (today pinned
 *   to 22 Nov 2026, the preview's live date): hero colours, countdowns,
 *   timelines, Good-to-know bullets, TBA strips, key-facts rows.
 * - Page structure: two-column layout, sticky rail, hero, no
 *   preview-only "Coming with fresh research" boxes, no old FIFA
 *   skeleton sections.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { eventResultKeywords, matchEventResults, type AgentResult } from "@/components/events/event-results";
import {
  SPORT_HERO_COLORS,
  buildTimeline,
  countdownChip,
  dateStatusLabel,
  eventEdition,
  goodToKnowBullets,
  heroDateLabel,
  keyFactsRows,
  placeLabel,
  sportHeroColor,
  tbaStrip,
} from "@/components/events/event-detail-helpers";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");
const TODAY = "2026-11-22";

type RecordRow = Record<string, any>;
function loadRecords(): Record<string, RecordRow> {
  const out: Record<string, RecordRow> = {};
  for (const f of ["server/data/verified-events-2026.json", "server/data/verified-events-2027.json"]) {
    for (const r of JSON.parse(read(f))) out[r.event_id] = r;
  }
  return out;
}
const RECS = loadRecords();
const v314 = RECS["v-314"];
const v340 = RECS["v-340"];
const v229 = RECS["v-229"];
const v328 = RECS["v-328"];
const v216 = RECS["v-216"];

// The 195-row seed feed, in feed order (published_at DESC, id DESC).
const FEED_229: AgentResult[] = [
  { id: 184, sport: "Cricket", date_ist: "2026-10-29", headline: "Women’s Cricket: India Beat Zimbabwe by 121 Runs to Seal Women’s ODI Series", score_text: "Beat Zimbabwe by 121 Runs" },
  { id: 73, sport: "Cricket", date_ist: "2026-10-17", headline: "In women’s cricket, India beat Zimbabwe by four wickets in first T20 International of three-match series", score_text: null },
  { id: 7, sport: "Cricket", date_ist: "2026-10-17", headline: "New skipper Smriti flops as India struggle to beat Zimbabwe", score_text: null },
  { id: 190, sport: "Cricket", date_ist: "2026-10-29", headline: "Asian Games: Indian Women’s Cricket Team Wins Country’s First Gold in Aichi | Akashvani News", score_text: null },
];
const FEED_328: AgentResult[] = [
  { id: 1, sport: "Football", date_ist: "2026-10-16", headline: "ISL 2026-27: Green scores on debut as Kerala Blasters beats Inter Kashi 2-0", score_text: null },
];
const FEED_216: AgentResult[] = [
  { id: 2, sport: "Cricket", date_ist: "2026-10-17", headline: "In Men’s Cricket, West Indies beat India by 24 runs in fourth T20 match to level series 2-2", score_text: "2-2" },
  { id: 3, sport: "Cricket", date_ist: "2026-10-17", headline: "India beat West Indies by 14 runs in third T20I, take 2-1 lead in five-match series", score_text: "2-1" },
];

describe("v1.4.85 — results-matcher false-positive fix", () => {
  it("v-328 keywords no longer include inter / district / tournament / 25th", () => {
    const kw = eventResultKeywords(v328);
    expect(kw).not.toContain("inter");
    expect(kw).not.toContain("district");
    expect(kw).not.toContain("tournament");
    expect(kw).not.toContain("25th");
    expect(kw).toContain("mokokchung");
  });

  it("v-328 does not match the ISL Inter Kashi headline", () => {
    expect(matchEventResults(v328, FEED_328, TODAY)).toEqual([]);
  });

  it("v-229 matches exactly its two real results, in the preview's order", () => {
    const matched = matchEventResults(v229, FEED_229, TODAY);
    expect(matched.map((r) => r.id)).toEqual([184, 73]);
    expect(matched[0].headline).toContain("121 Runs");
    expect(matched[1].headline).toContain("four wickets");
  });

  it("v-229 still shows the preview's two rows when the live feed holds duplicates", () => {
    // Live DB on 22 Nov 2026 (231 rows): the four-wicket win is in the
    // feed three times (ids 8, 73, 78) plus a Smriti-flops row (id 7).
    // Latest-first, at most 2, the pair must still be [184, 73].
    const liveFeed: AgentResult[] = [
      { id: 184, sport: "Cricket", date_ist: "2026-10-29", headline: "Women’s Cricket: India Beat Zimbabwe by 121 Runs to Seal Women’s ODI Series", score_text: "Beat Zimbabwe by 121 Runs" },
      { id: 73, sport: "Cricket", date_ist: "2026-10-17", headline: "In women’s cricket, India beat Zimbabwe by four wickets in first T20 International of three-match series", score_text: null },
      { id: 7, sport: "Cricket", date_ist: "2026-10-17", headline: "New skipper Smriti flops as India struggle to beat Zimbabwe", score_text: null },
      { id: 8, sport: "Cricket", date_ist: "2026-10-16", headline: "India Women beat Zimbabwe by four wickets in first T20I", score_text: null },
      { id: 78, sport: "Cricket", date_ist: "2026-10-16", headline: "India Women beat Zimbabwe by 4 wickets in 1st T20I after Deepti-Prasad rescue act", score_text: null },
    ];
    expect(matchEventResults(v229, liveFeed, TODAY).map((r) => r.id)).toEqual([184, 73]);
  });

  it("the Asian Games 'team' headline does not match v-229", () => {
    const asianOnly = matchEventResults(v229, [FEED_229[3]], TODAY);
    expect(asianOnly).toEqual([]);
    expect(eventResultKeywords(v229)).toEqual(["zimbabwe"]);
  });

  it("v-216 still matches both of its rows", () => {
    const matched = matchEventResults(v216, FEED_216, TODAY);
    expect(matched.map((r) => r.id)).toEqual([2, 3]);
  });
});

describe("v1.4.85 — hero colours and countdowns", () => {
  it("Athletics and Cricket heroes use the preview's sampled gradients", () => {
    expect(sportHeroColor("Athletics")).toEqual(["#eb600f", "#ff9832"]);
    expect(sportHeroColor("Cricket")).toEqual(["#15803d", "#16a34a"]);
  });

  it("every sport in the 566-event dataset has a hero colour (the 4 fold sports reuse family pairs)", () => {
    const sports = new Set<string>();
    for (const r of Object.values(RECS)) sports.add(r.sport);
    expect(sports.size).toBeGreaterThan(70);
    for (const s of sports) {
      expect(SPORT_HERO_COLORS[s], `no hero colour for ${s}`).toBeDefined();
      const [from, to] = sportHeroColor(s);
      expect(from).toMatch(/^#[0-9a-f]{6}$/);
      expect(to).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("countdown chips match the preview on 22 Nov 2026", () => {
    expect(countdownChip(v314, TODAY)).toEqual({ label: "28 days to go", kind: "countdown" });
    expect(countdownChip(v340, TODAY)).toEqual({ label: "42 days to go", kind: "countdown" });
    expect(countdownChip(v229, TODAY)).toEqual({ label: "Ended 28 Oct 2026", kind: "ended" });
  });

  it("hero date labels match the preview", () => {
    expect(heroDateLabel(v314, TODAY)).toBe("Sunday 20 Dec 2026");
    expect(heroDateLabel(v340, TODAY)).toBe("Sunday 3 Jan 2027");
    expect(heroDateLabel(v229, TODAY)).toBe("16 – 28 Oct 2026");
  });
});

describe("v1.4.85 — timelines", () => {
  it("v-314: registration opens, deadline with time, expo, race day", () => {
    const tl = buildTimeline(v314, null, [], TODAY);
    expect(tl.map((e) => e.title)).toEqual([
      "13 Aug 2026",
      "27 Nov 2026 · 11:59 PM IST",
      "17 – 19 Dec 2026",
      "Sunday 20 Dec 2026",
    ]);
    expect(tl.map((e) => e.kind)).toEqual(["done", "next", "future", "future"]);
    expect(tl.map((e) => e.sub)).toEqual([
      "Registration opens",
      "Registration deadline",
      "Expo / bib collection",
      "Race day",
    ]);
    expect(tl[1].badge).toBe("5 days left");
    expect(tl[3].badge).toBeUndefined();
  });

  it("v-340: two 'Not published yet' rows, then the race day with no badge", () => {
    const tl = buildTimeline(v340, null, [], TODAY);
    expect(tl.map((e) => e.title)).toEqual(["Registration", "Venue", "Sunday 3 Jan 2027"]);
    expect(tl.map((e) => e.kind)).toEqual(["missing", "missing", "next"]);
    expect(tl[2].badge).toBeUndefined(); // 42 days out — no "days left" badge
    expect(tl[0].sub).toBe("Opening and deadline dates have not been announced.");
    expect(tl[1].sub).toBe("Start and finish details have not been announced.");
  });

  it("v-229: series begins, two result entries, series ends", () => {
    const results = matchEventResults(v229, FEED_229, TODAY);
    const tl = buildTimeline(v229, null, results, TODAY);
    expect(tl.map((e) => e.title)).toEqual(["16 Oct 2026", "17 Oct 2026", "28 Oct 2026", "29 Oct 2026"]);
    expect(tl.map((e) => e.kind)).toEqual(["done", "result", "done", "result"]);
    expect(tl[0].sub).toBe("Series begins — bilateral T20I and ODI series, 16 – 28 Oct 2026");
    expect(tl[1].sub).toContain("four wickets");
    expect(tl[2].sub).toBe("Series ends");
    expect(tl[3].sub).toContain("121 Runs");
  });
});

describe("v1.4.85 — Good to know", () => {
  it("v-314: the preview's four bullets", () => {
    expect(goodToKnowBullets(v314)).toEqual([
      "11th edition — a recurring fixture.",
      "A World Athletics Gold Label 25K race.",
      "18,000 participants expected.",
      "The world's first accredited 25km road race.",
    ]);
  });

  it("v-229: the preview's two bullets", () => {
    expect(goodToKnowBullets(v229)).toEqual([
      "The first bilateral series between the sides.",
      "Three T20Is in Raipur and three ODIs in Vadodara.",
    ]);
  });

  it("v-340: edition and the Race Director letter", () => {
    expect(goodToKnowBullets(v340)).toEqual([
      "15th edition — a recurring fixture.",
      "The date is confirmed in the organiser's Race Director letter.",
    ]);
  });
});

describe("v1.4.85 — TBA strips and key facts", () => {
  it("v-314 strip: Start time, Broadcaster, Draw / entries, Entry fee", () => {
    const strip = tbaStrip(v314, null, TODAY, false);
    expect(strip?.title).toBe("Still to be announced");
    expect(strip?.chips).toEqual(["Start time", "Entry fee", "Broadcaster", "Draw / entries"]);
  });

  it("v-340 strip: seven chips, venue first", () => {
    const strip = tbaStrip(v340, null, TODAY, false);
    expect(strip?.title).toBe("Still to be announced");
    expect(strip?.chips).toEqual([
      "Venue & start/finish details",
      "Organiser",
      "Entry fee",
      "Registration deadline",
      "Registration page",
      "Broadcaster",
      "Draw / entries",
    ]);
  });

  it("v-229 strip: 'Not published' with venue address and broadcaster only", () => {
    const strip = tbaStrip(v229, null, TODAY, false);
    expect(strip?.title).toBe("Not published");
    expect(strip?.chips).toEqual(["Venue address", "Broadcaster"]);
  });

  it("v-314 rail: edition, para event, expected field, lane, verification", () => {
    const rows = keyFactsRows(v314, null, TODAY);
    const byLabel = new Map(rows.map((r) => [r.label, r]));
    expect(byLabel.get("Edition")?.value).toBe("11th edition");
    expect(byLabel.get("Para event")?.value).toBe("Yes — includes the Champions with Disability race");
    expect(byLabel.get("Expected field")?.value).toBe("18,000 participants");
    expect(byLabel.get("Lane")).toEqual({ label: "Lane", value: "Participate", pill: "participate" });
    expect(byLabel.get("Verification")?.value).toBe("Cross-verified · last verified 7 Nov 2026");
    expect(byLabel.get("Dates")?.value).toBe("Sunday 20 Dec 2026 · one day");
    expect(byLabel.get("Date status")?.value).toBe("Exact & confirmed");
  });

  it("placeLabel drops the API's 'Multiple' placeholder, never invents a place", () => {
    expect(placeLabel("Kolkata", "West Bengal", "India")).toBe("Kolkata, West Bengal, India");
    expect(placeLabel("Chennai", "Multiple", "India")).toBe("Chennai, India");
    expect(placeLabel("Multiple", "Multiple", "India")).toBe("City not published");
    expect(placeLabel(null, null, "India")).toBe("City not published");
    expect(placeLabel(null, null, "India", "")).toBe("");
    expect(placeLabel("Raipur", "Chhattisgarh", "India")).toBe("Raipur, Chhattisgarh, India");
  });

  it("v-001 (Ranji, no city/state) City row is null — the rail shows italic 'Not published'", () => {
    // At runtime the directory API maps the nulls to "Multiple"; the
    // helper must drop the placeholder either way. The preview's related
    // card for this event reads "City not published".
    const apiRow = { ...RECS["v-001"], city: "Multiple", state_or_union_territory: "Multiple" };
    const rows = keyFactsRows(apiRow, null, TODAY);
    expect(new Map(rows.map((r) => [r.label, r])).get("City")?.value).toBeNull();
    const jsonRows = keyFactsRows(RECS["v-001"], null, TODAY);
    expect(new Map(jsonRows.map((r) => [r.label, r])).get("City")?.value).toBeNull();
  });

  it("v-340 rail: missing fields render as null (italic 'Not published')", () => {
    const rows = keyFactsRows(v340, null, TODAY);
    const byLabel = new Map(rows.map((r) => [r.label, r]));
    expect(byLabel.get("Format")?.value).toBeNull();
    expect(byLabel.get("Venue")?.value).toBeNull();
    expect(byLabel.get("Organiser")?.value).toBeNull();
    expect(byLabel.get("Edition")?.value).toBe("15th edition");
    expect(byLabel.get("Verification")?.value).toBe("Cross-verified · last verified 16 Nov 2026");
    expect(rows.some((r) => r.label === "Para event")).toBe(false);
  });

  it("v-229 rail: follow lane, no para row, no edition row", () => {
    const rows = keyFactsRows(v229, null, TODAY);
    const byLabel = new Map(rows.map((r) => [r.label, r]));
    expect(byLabel.get("Lane")).toEqual({ label: "Lane", value: "Follow", pill: "follow" });
    expect(rows.some((r) => r.label === "Para event")).toBe(false);
    expect(rows.some((r) => r.label === "Edition")).toBe(false);
    expect(byLabel.get("Venue")?.value).toBe("Shaheed Veer Narayan Singh International Stadium");
    expect(byLabel.get("Address")?.value).toBeNull();
  });

  it("edition extraction: map, description, leading name ordinal; v-229 has none", () => {
    expect(eventEdition(v314)).toBe("11th");
    expect(eventEdition(v340)).toBe("15th");
    expect(eventEdition(v328)).toBe("25th");
    expect(eventEdition(v229)).toBeNull();
  });

  it("date status: exact & confirmed; v-298 is Dates TBA", () => {
    expect(dateStatusLabel(v314)).toBe("Exact & confirmed");
    // v1.4.141: v-298's descriptive sentence ("Start date only - end
    // date and venue city not published") was normalised to the
    // canonical TBA status; the row still carries start 2026-12-26,
    // end null, city null.
    expect(dateStatusLabel(RECS["v-298"])).toBe("Dates TBA");
  });
});

describe("v1.4.85 — page structure", () => {
  const page = read("client/src/pages/event-detail.tsx");
  const counters = read("client/src/components/events/event-counters.tsx");

  it("two-column layout with a sticky rail and the redesign's sections", () => {
    expect(page).toContain("lg:grid-cols-[minmax(0,1fr)_360px]");
    expect(page).toContain("lg:sticky");
    expect(page).toContain("Key facts");
    expect(page).toContain("Verified dates only");
    expect(page).toContain("Good to know");
    expect(page).toContain("event-detail-helpers");
    expect(page).toContain('variant="rail"');
    expect(page).toContain('data-testid="event-hero"');
    expect(page).toContain('data-testid="event-timeline"');
    expect(page).toContain('data-testid="event-result"');
  });

  it("preview-only research boxes and the old FIFA skeleton are gone", () => {
    expect(page).not.toContain("Coming with fresh research");
    expect(page).not.toContain("TO BE RESEARCHED");
    expect(page).not.toContain('aria-label="Where to watch');
    expect(page).not.toContain('aria-label="Draw and entries"');
    expect(page).not.toContain("EventStartTimes");
    expect(page).not.toContain("max-w-3xl");
  });

  it("the counters carry the rail variant", () => {
    expect(counters).toContain('"rail"');
    expect(counters).toContain("railFollowBtn");
  });
});
