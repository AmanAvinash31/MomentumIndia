/**
 * v1.4.189 — pages batch A (Worker B).
 *
 * Pure-helper tests for the six redesigned pages. The page components
 * themselves are verified by rendered checks in the smoke copy (see
 * the delivery note); these tests pin the extraction / rendering rules
 * the pages depend on so a later patch cannot silently change them.
 */
import { describe, expect, it } from "vitest";
import {
  articleKeyFacts,
  extractCompetition,
  extractIndiaRecord,
  extractNextFixture,
  extractScoreline,
  extractScoreTeams,
  isResultStory,
} from "@/lib/article-key-facts";
import { fmtCheckDate, isRecheckDue, watchConfidence, watchSourceName, watchSport, WATCH_CONFIDENCE_LABELS } from "@/lib/watch-guide";
import { isStaleFor, STALE_THRESHOLDS_MS } from "@shared/provenance";
import { renderFixtureScore } from "@shared/score-templates";

/* The Hong Kong story, verbatim from the seeded articles (the
   review's own example): title, standfirst and body carry the
   scoreline, the competition, India's record and the next fixture. */
const HK_TITLE = "Hong Kong beat India 8-4 for a third defeat at the Mixed Team World Cup";
const HK_DEK = "Hong Kong, China beat India 8-4 in Chengdu on Tuesday, leaving India seventh in Group 1 with one win from four ties at the ITTF Mixed Team World Cup.";
const HK_BODY = "Hong Kong, China beat India 8-4 in their Group 1 tie at the ITTF Mixed Team World Cup in Chengdu on Tuesday. The defeat was India's third in four ties at the tournament, after an 8-1 loss to defending champions China and an 8-4 defeat by France, with only the 8-3 win over Singapore to show for their efforts so far. The result leaves India seventh in the ten-team Group 1 standings with five points, from one win and three defeats. China lead the group with eight points, while Korea Republic and Hong Kong both sit on seven. India face Korea Republic in their next tie at 19:30 SGT on Tuesday, with Sweden to come on Wednesday.";

describe("article key facts (news.tsx ArticlePage summary card)", () => {
  it("extracts the scoreline from the title", () => {
    expect(extractScoreline(HK_TITLE)).toBe("8–4");
    expect(extractScoreline("India beat Singapore 8-3 for their first win at the Mixed Team World Cup")).toBe("8–3");
    expect(extractScoreline("Chennai Blitz beat Ahmedabad Defenders 3-1 to open Prime Volleyball League Season 5")).toBe("3–1");
  });

  it("never mistakes a year or a three-figure total for a scoreline", () => {
    expect(extractScoreline("India at the 2026 Asian Games")).toBeNull();
    expect(extractScoreline("KL Rahul and Devdutt Padikkal's unbroken 107-run stand")).toBeNull();
    expect(extractScoreline("Sindarov beats Gukesh again in Game 6 to take a commanding 4-2 lead")).toBe("4–2");
  });

  it("extracts the competition from the title or standfirst", () => {
    expect(extractCompetition(HK_TITLE, HK_DEK)).toBe("ITTF Mixed Team World Cup");
    expect(extractCompetition("India beat Singapore 8-3 for their first win at the Mixed Team World Cup")).toBe("Mixed Team World Cup");
    expect(extractCompetition("Chahar, Taide, Prasad and Jitesh star as the Syed Mushtaq Ali Trophy Super League begins")).toBe("Syed Mushtaq Ali Trophy Super League");
  });

  it("extracts India's record from the body", () => {
    expect(extractIndiaRecord(HK_BODY)).toBe("1 win, 3 defeats");
    expect(extractIndiaRecord(HK_DEK)).toBe("1 win from 4 ties");
    expect(extractIndiaRecord("India finished with two wins and one defeat.")).toBe("2 wins, 1 defeat");
    expect(extractIndiaRecord("No record is stated here.")).toBeNull();
  });

  it("extracts the next fixture only when opponent and time are both stated", () => {
    expect(extractNextFixture(HK_BODY)).toBe("Korea Republic · 19:30 SGT");
    expect(extractNextFixture("India face Korea Republic in their next tie on Tuesday.")).toBeNull();
    expect(extractNextFixture("The next fixture has not been announced.")).toBeNull();
  });

  it("builds the full summary card for the Hong Kong story", () => {
    expect(articleKeyFacts({ title: HK_TITLE, dek: HK_DEK, body: HK_BODY, paras: [] })).toEqual({
      scoreline: "8–4",
      competition: "ITTF Mixed Team World Cup",
      record: "1 win, 3 defeats",
      nextFixture: "Korea Republic · 19:30 SGT",
      scoreTeams: { first: "Hong Kong", second: "India", score: "8–4" },
    });
  });

  it("extracts both sides of a scoreline title for the big score line", () => {
    expect(extractScoreTeams(HK_TITLE)).toEqual({ first: "Hong Kong", second: "India", score: "8–4" });
    expect(extractScoreTeams("India beat Singapore 8-3 for their first win at the Mixed Team World Cup")).toEqual({ first: "India", second: "Singapore", score: "8–3" });
    expect(extractScoreTeams("Hong Kong 8–4 India at the ITTF Mixed Team World Cup")).toEqual({ first: "Hong Kong", second: "India", score: "8–4" });
    expect(extractScoreTeams("Chennai Blitz beat Ahmedabad Defenders 3-1 to open Prime Volleyball League Season 5")).toEqual({ first: "Chennai Blitz", second: "Ahmedabad Defenders", score: "3–1" });
    // Wire headlines with a "Competition: " prefix: the side is the
    // team after the colon, never the prefix (ticker regression —
    // "Asian Games 2026: India 2–1 Japan" rendered the prefix as a
    // team before this fix).
    expect(extractScoreTeams("Asian Games 2026: India beat Japan 2-1 in women's squash team event")).toEqual({ first: "India", second: "Japan", score: "2–1" });
    expect(extractScoreTeams("Asian Champions Trophy 2026 hockey: India beat Japan 4-1 to book semi-final spot")).toEqual({ first: "India", second: "Japan", score: "4–1" });
    // A vote is not a match: the 48–2 Hockey India presidential vote
    // must not render as a "team beats team" scoreline.
    expect(extractScoreTeams("Hockey India President: RP Singh Sweeps to Top Job With 48-2 Win, Succeeds Dilip Tirkey")).toBeNull();
  });

  it("never mistakes a long clause for a team name", () => {
    expect(extractScoreTeams("Sindarov beats Gukesh again in Game 6 to take a commanding 4-2 lead")).toBeNull();
    expect(extractScoreTeams("India at the 2026 Asian Games")).toBeNull();
    expect(extractScoreTeams("Four Indian women boxers reach the World Boxing Cup Finals in Tashkent")).toBeNull();
  });

  it("classifies result stories by scoreline or result verb", () => {
    expect(isResultStory(HK_TITLE)).toBe(true);
    expect(isResultStory("Ajaraie's brace powers NorthEast United to a 3-0 win over Punjab FC")).toBe(true);
    expect(isResultStory("Four Indian women boxers reach the World Boxing Cup Finals in Tashkent")).toBe(true);
    expect(isResultStory("Ketan Kushwaha to lead India at the inaugural Youth Hockey5s World Cup")).toBe(false);
    expect(isResultStory("Mohammedan Sporting pull out of the Indian Football League amid financial crisis")).toBe(false);
  });
});

describe("watch guide provenance (live.tsx WhereToWatch)", () => {
  it("names the source for every static guide entry, never a URL", () => {
    expect(watchSourceName("https://www.latestly.com/sports/football/isl-2026-27-broadcast-details-tv-channel-and-live-streaming-guide-for-india-7635980.html")).toBe("LatestLY");
    expect(watchSourceName("https://www.asianparagames-2026.org/en/")).toBe("Asian Para Games 2026 — official site");
    expect(watchSourceName("https://sportsboardindia.com/kabaddi/pkl-2026-season-13/")).toBe("Sports Board India");
    expect(watchSourceName("https://www.espn.com/field-hockey/story/_/id/47481609/hockey-india-league-2026-all-need-know-men-hil")).toBe("ESPN");
    expect(watchSourceName("https://www.nst.com.my/sports/cricket/2026/07/1498438/olympics-cricket-iocs-gateway-india")).toBe("New Straits Times");
    expect(watchSourceName("https://www.sportingnews.com/in/tsn/news/watch-asian-games-2026-india-live-stream-tv-channel-time-zone-aichi-nagoya/dfefdd94fedebe35704e7166")).toBe("Sporting News");
    expect(watchSourceName("https://example.com/unknown")).toBe("Momentum India broadcast guide");
  });

  it("derives confidence from the record, not from a guess", () => {
    expect(watchConfidence({ comp: "Indian Super League 2026-27", status: "underway" })).toBe("confirmed");
    expect(watchConfidence({ comp: "Asian Para Games 2026", status: "done" })).toBe("confirmed");
    expect(watchConfidence({ comp: "Pro Kabaddi League Season 13", status: "tbc" })).toBe("previous-season");
    expect(watchConfidence({ comp: "Hockey India League 2027", status: "tbc" })).toBe("previous-season");
    expect(watchConfidence({ comp: "LA 2028 Olympics", status: "tbc" })).toBe("rights-not-awarded");
    expect(WATCH_CONFIDENCE_LABELS["rights-not-awarded"]).toBe("Rights not awarded");
  });

  it("formats the per-record check date in IST", () => {
    expect(fmtCheckDate("2026-10-08")).toBe("8 Oct 2026");
    expect(fmtCheckDate(null)).toBeNull();
    expect(fmtCheckDate("not-a-date")).toBeNull();
  });

  it("names the sport per competition for the sport filter", () => {
    expect(watchSport("Indian Super League 2026-27")).toBe("Football");
    expect(watchSport("Pro Kabaddi League Season 13")).toBe("Kabaddi");
    expect(watchSport("Hockey India League 2027")).toBe("Hockey");
    expect(watchSport("Asian Para Games 2026")).toBe("Para sports");
    expect(watchSport("LA 2028 Olympics")).toBe("Olympic sports");
  });

  it("flags a check older than 30 days as due a recheck", () => {
    const dec7 = new Date("2026-12-07T00:00:00+05:30");
    expect(isRecheckDue("2026-10-08", dec7)).toBe(true);
    expect(isRecheckDue("2026-11-20", dec7)).toBe(false);
    expect(isRecheckDue(null, dec7)).toBe(false);
    expect(isRecheckDue("not-a-date", dec7)).toBe(false);
  });
});

describe("match centre staleness + score templates (agent.tsx)", () => {
  it("the live threshold is 15 minutes", () => {
    expect(STALE_THRESHOLDS_MS.live).toBe(15 * 60 * 1000);
  });

  it("isStaleFor marks a 16-minute-old ingest stale and a 5-minute-old one fresh", () => {
    const now = Date.now();
    expect(isStaleFor("live", new Date(now - 16 * 60 * 1000).toISOString(), now)).toBe(true);
    expect(isStaleFor("live", new Date(now - 5 * 60 * 1000).toISOString(), now)).toBe(false);
    expect(isStaleFor("live", null, now)).toBe(true);
  });

  it("renders a sets score_json through the badminton template", () => {
    expect(
      renderFixtureScore({ status: "final", score_json: JSON.stringify({ format: "sets", sets: [[21, 12], [21, 14]] }) }),
    ).toEqual({ display: "21–12, 21–14", format: "sets" });
  });

  it("falls back to generic home–away when score_json is missing", () => {
    expect(renderFixtureScore({ status: "final", home_score: 2, away_score: 1, score_json: null })).toEqual({
      display: "2–1",
      format: "generic",
    });
  });

  it("reads 'Result reported' for a final with no score at all, never an invented scoreline", () => {
    expect(renderFixtureScore({ status: "final", home_score: null, away_score: null, score_json: null })).toEqual({
      display: "Result reported",
      format: "none",
    });
  });

  it("falls back to generic on invalid score_json instead of crashing", () => {
    expect(renderFixtureScore({ status: "final", home_score: 3, away_score: 2, score_json: "{bad json" })).toEqual({
      display: "3–2",
      format: "generic",
    });
  });
});
