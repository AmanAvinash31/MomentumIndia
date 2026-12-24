/**
 * v1.4.188 — copy fixes only (items A + C).
 *
 * A. Photo-policy wording: the Standards tab claimed photographs are
 *    "illustrative and AI-generated", contradicting the About tab (real
 *    Wikimedia/PIB photography, never AI illustration) and Aman's
 *    16 Nov 2026 real-photos-only decision.
 * C1. Watch page: "Broadcast guide checked 8 October 2026" went stale in
 *     December; no verified later check date exists in the data or code,
 *     so the date claim is removed (the guide itself is untouched).
 * C2. FAQ "Next update": the fixed 6 Dec 2026 date went stale on 7 Dec.
 *     The page now computes the coming Sunday 6am IST from the visitor's
 *     date (resolveQaNextRefresh); the stored set value is kept as the
 *     29 Nov set's metadata and is shown while still in the future.
 * C3. /next-major "TBA Countries" stat removed: no verified LA28
 *     countries count exists anywhere in the tree, so no number is shown.
 * C4. Match Centre "via news wires / news agency RSS feeds": the feed is
 *     NOT a news-agency wire — results come from Google News RSS searches
 *     and news from publisher RSS feeds (Sportstar, The Hindu, NDTV
 *     Sports, ESPNcricinfo), refreshed automatically by cron
 *     (server/sports-agent.ts fetchLatestResults/fetchLatestNews,
 *     served via /api/agent/results and /api/agent/news). The copy now
 *     says "sports news feeds / sports news RSS feeds" — precise, and no
 *     Desk authorship is claimed (the Match Centre is wire-fed by
 *     design; making it Desk-only would be a product decision, not copy).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { resolveQaNextRefresh, QA_NEXT_REFRESH } from "../../client/src/data/qa-weekly";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const STANDARDS = () => read("client/src/components/action-buttons.tsx");
const ABOUT = () => read("client/src/pages/explore.tsx");
const LIVE = () => read("client/src/pages/live.tsx");
const QA_DATA = () => read("client/src/data/qa-weekly.ts");
const NEXT_MAJOR = () => read("client/src/pages/next-major.tsx");
const AGENT = () => read("client/src/pages/agent.tsx");
const SEO = () => read("client/src/lib/seo.ts");
const SPORTS_AGENT = () => read("server/sports-agent.ts");

describe("v1.4.188 A — photo-policy wording", () => {
  it("Standards no longer claims photographs are AI-generated", () => {
    expect(STANDARDS()).not.toContain("Photographs are illustrative and AI-generated");
    // The only "AI-generated" left is the negation in the new wording.
    expect(STANDARDS().match(/AI-generated/g)?.length).toBe(1);
    expect(STANDARDS()).toContain("never AI-generated illustration");
  });

  it("Standards now states the real-photo rule", () => {
    expect(STANDARDS()).toContain(
      "News photographs are real photography, sourced from Wikimedia Commons and the Press Information Bureau — never AI-generated illustration."
    );
    expect(STANDARDS()).toContain("no illustration stands in for a named athlete");
  });

  it("About's real-photo line is untouched and agrees with Standards", () => {
    expect(ABOUT()).toContain(
      "News photography on this site is real photography, sourced from Wikimedia Commons and the Press Information Bureau — not AI-generated illustration."
    );
  });
});

describe("v1.4.188 C1 — Watch guide stale check date", () => {
  it("no longer claims a checked date", () => {
    expect(LIVE()).not.toContain("Broadcast guide checked 8 October 2026");
    expect(LIVE()).not.toContain("Broadcast guide checked");
  });

  it("keeps the re-check promise and the live feed freshness", () => {
    expect(LIVE()).toContain("Broadcasters change between seasons — we re-check before each event.");
    expect(LIVE()).toContain("feedFreshness");
  });
});

describe("v1.4.188 C2 — FAQ next-update date is dynamic", () => {
  it("the FAQ renders the computed next refresh, not the stored date", () => {
    expect(ABOUT()).toContain("formatQaNextUpdate(resolveQaNextRefresh(activeNextRefresh))");
    // v1.4.189 added a stale warning that renders the STORED date for
    // the "was due" part only — the "Next update" field still uses the
    // computed (resolved) date.
    expect(ABOUT()).toContain("This set is overdue — it was due for refresh on {formatQaNextUpdate(activeNextRefresh)}");
    expect(ABOUT()).toContain('<dd>{formatQaNextUpdate(resolveQaNextRefresh(activeNextRefresh))}</dd>');
  });

  it("the 29 Nov set metadata is kept (pinned by v1.4.98 / v1.4.142 tests)", () => {
    expect(QA_DATA()).toContain('QA_NEXT_REFRESH = "2026-12-06T06:00:00+05:30"');
    expect(QA_NEXT_REFRESH).toBe("2026-12-06T06:00:00+05:30");
  });

  it("shows the stored date while it is still in the future", () => {
    // Visitor on Sat 5 Dec 2026, 12:00 IST: next refresh is Sun 6 Dec 06:00 IST.
    expect(resolveQaNextRefresh(QA_NEXT_REFRESH, new Date("2026-12-05T06:30:00Z"))).toBe(QA_NEXT_REFRESH);
  });

  it("rolls to the coming Sunday once the stored date has passed", () => {
    // Visitor on Mon 7 Dec 2026, 12:00 IST: next refresh is Sun 13 Dec 06:00 IST.
    expect(resolveQaNextRefresh(QA_NEXT_REFRESH, new Date("2026-12-07T06:30:00Z"))).toBe(
      "2026-12-13T00:30:00.000Z"
    );
  });

  it("on a Sunday before 6am IST the refresh is today, not next week", () => {
    // Sun 13 Dec 2026, 05:00 IST = 12 Dec 23:30 UTC.
    expect(resolveQaNextRefresh(QA_NEXT_REFRESH, new Date("2026-12-12T23:30:00Z"))).toBe(
      "2026-12-13T00:30:00.000Z"
    );
  });

  it("on a Sunday after 6am IST the refresh is next Sunday", () => {
    // Sun 13 Dec 2026, 07:00 IST = 13 Dec 01:30 UTC.
    expect(resolveQaNextRefresh(QA_NEXT_REFRESH, new Date("2026-12-13T01:30:00Z"))).toBe(
      "2026-12-20T00:30:00.000Z"
    );
  });

  it("never returns a past date", () => {
    const now = new Date("2026-12-07T06:30:00Z");
    expect(new Date(resolveQaNextRefresh(QA_NEXT_REFRESH, now)).getTime()).toBeGreaterThan(now.getTime());
  });
});

describe("v1.4.188 C3 — /next-major TBA Countries stat removed", () => {
  it("has no Countries KPI", () => {
    expect(NEXT_MAJOR()).not.toContain('label: "Countries"');
    expect(NEXT_MAJOR()).not.toContain("TBA Countries");
  });

  it("keeps the other KPIs, including the honest Indian Athletes TBA", () => {
    expect(NEXT_MAJOR()).toContain('label: "Days Left"');
    expect(NEXT_MAJOR()).toContain('label: "Sports"');
    expect(NEXT_MAJOR()).toContain('label: "Medal Events"');
    expect(NEXT_MAJOR()).toContain('label: "Indian Athletes"');
  });
});

describe("v1.4.188 C4 — Match Centre wire copy matches the RSS-feed reality", () => {
  it("no longer claims news wires or a news agency", () => {
    for (const src of [AGENT(), SEO(), SPORTS_AGENT()]) {
      expect(src).not.toContain("via news wires");
      expect(src).not.toContain("news agency RSS");
      expect(src).not.toContain("verified news wires");
      expect(src).not.toContain("RSS news wires");
    }
  });

  it("hero badge and results heading name the real source", () => {
    // v1.4.194: the board is Desk-verified now (ARTICLES), not the RSS
    // wire — the heading names the Desk, and the old RSS heading is gone.
    // v1.4.200: the board panel sub drops "and fixtures" (the
    // board is results only). The SEO description below keeps its
    // wording: it describes the whole page, which still carries
    // the fixtures-feed tabs and the six-days panel.
    expect(AGENT()).toContain("Results verified by the Momentum India Desk.");
    expect(AGENT()).not.toContain("Results from the past day, from sports news feeds");
  });

  it("hero dek and SEO description name the Desk-verified board", () => {
    // v1.4.194: the hero is the Final design's "What happened. What is
    // next." and the SEO description names the Desk-verified board; the
    // 189 RSS dek and description are gone.
    expect(AGENT()).toContain("What happened.");
    expect(AGENT()).not.toContain("Live, final and reported results across Indian sport.");
    const seoDek =
      "Results and fixtures verified by the Momentum India Desk — what happened, and what is next, across Indian sport.";
    expect(SEO()).toContain(seoDek);
    expect(SEO()).not.toContain(
      "Real daily match outcomes, scorelines, and competition milestones across Indian sports, gathered automatically from sports news RSS feeds."
    );
  });

  it("chat welcome and chat dek name the same source", () => {
    expect(AGENT()).toContain("sourced directly from sports news RSS feeds across India's 55 sports");
    expect(AGENT()).toContain("sourced from sports news feeds.");
  });

  it("agent query replies name the same source", () => {
    expect(SPORTS_AGENT()).toContain("**Results from the past day, from sports news feeds:**");
  });

  it("does not claim Desk authorship for the wire-fed centre", () => {
    expect(AGENT()).not.toContain("written by the Momentum India Desk");
  });
});
