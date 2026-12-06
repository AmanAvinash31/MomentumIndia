/**
 * v1.4.88 tests — F1-inspired homepage redesign (v20).
 *
 * The approved f1-inspired-homepage-preview (v3) is ported into the
 * site as the new homepage: live ticker, six Stories bubbles, photo
 * hero, two-column countdown, medal standings, Follow India carousel,
 * For-you picker, text Desk news, Play teaser, Athletes to Watch,
 * then the kept v18 sections, the Start-here hub, the AI Desk and
 * the closing. The film hero and the masthead are gone.
 *
 * Pins, in the order the brief lists them:
 *  - no film hero import in home.tsx (BrandFilmHero is unimported);
 *  - the Stories bubbles are circular in the site CSS (the v20 fit
 *    fix: aspect-ratio:1/1, display:grid, flex-shrink:0, overflow:hidden
 *    on ring and face);
 *  - the standings totals are the computed 1,506 = 41 + 863 + 602
 *    (v1.4.158: the Hangzhou bronze correction 41 -> 40 moves the
 *    edition sums; the PUBLISHED totals stay 864 / 1,507 — see v1-4-158),
 *    and the What-If is 1,506 + 155 = 1,661 as computed;
 *  - home.tsx never touches the agent feed (/api/agent/news, /api/agent/results);
 *  - Ask Momentum refuses a prediction ("Who will win gold at LA 2028?")
 *    and answers a factual medal question from the verified data.
 * Plus the render order and the Desk-news sort (Jamshed Alam first
 * among the 22 Nov 2026 stories).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

import { ARTICLES, OLY, ASIAN, CWG, sumEditions, total } from "../../client/src/data";
import { canonSport } from "../../shared/events-directory";
import { askAnswer } from "../../client/src/components/home-f1-ai";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const HOME = () => read("client/src/pages/home.tsx");
const CSS20 = () => read("client/src/mi-home-v20.css");

describe("v1.4.88 homepage — no film hero, no agent feed", () => {
  it("home.tsx does not import the film hero", () => {
    const src = HOME();
    expect(src).not.toContain("BrandFilmHero");
    expect(src).not.toContain("brand-film-hero");
  });

  it("home.tsx never touches the agent feed", () => {
    const src = HOME();
    expect(src).not.toContain("/api/agent/news");
    expect(src).not.toContain("/api/agent/results");
  });

  it("home.tsx loads the v20 design system and marks the dark page", () => {
    const src = HOME();
    expect(src).toContain('import "../mi-home-v20.css"');
    expect(src).toContain('document.body.classList.add("mi-home-page")');
    expect(src).toContain('document.body.classList.remove("mi-home-page")');
    expect(src).toContain('className="mi-home-v18 mi-home-v20"');
  });

  it("the kept v18 sections and their pinned strings survive", () => {
    const src = HOME();
    expect(src).toContain('isTentative(e) ? " (Tentative)" : ""');
    expect(src).toContain('f.tentative ? " (Tentative)" : ""');
    expect(src).toContain("GOLDEN = MOMENTS.filter");
    // v1.4.92: the two totals pins that lived here (PARA_TOTALS and
    // CWG_TOTALS) were removed with the LegacySection totals block,
    // which duplicated the F1 standings widget.
  });
});

describe("v1.4.88 homepage — render order", () => {
  it("the F1 modules lead, the kept v18 sections follow, the AI Desk closes", () => {
    const src = HOME();
    const home = src.slice(src.indexOf("export default function Home()"));
    const order = [
      // v1.4.111: the static ticker ("<StaticTicker", v1.4.96 prep)
      // was removed at Aman's instruction — the Stories row now leads
      // the homepage, directly below the header. The old scrolling
      // strip ("<F1Ticker") and "<CountdownStrip" are still gone —
      // the first was removed at Aman's instruction in v1.4.93, the
      // second folded into the standings bento.
      "<StoriesRow",
      "<F1Hero",
      // v1.4.99: "<F1Marquee" was removed at Aman's instruction
      // ("Remove the orange ticker") — the hero is followed directly
      // by the standings.
      "<MedalTallyWidget",
      "<FollowIndiaCarousel",
      "<ForYou",
      "<DeskNews",
      "<PlayTeaser",
      "<AthletesWatch",
      "<EventCentre",
      "<FeaturedMajors",
      "<DeadlinesCalendar",
      "<RoadToLACluster",
      // v1.4.99: "<LegacySection" was removed at Aman's instruction
      // ("Remove", 23 Nov 2026) with the near-miss section — the
      // Road to LA 2028 cluster is followed directly by Golden Moments.
      "<GoldenMoments",
      "<GrassrootsSection",
      "<StartHere",
      "<AiDesk",
      "<F1Closing",
    ];
    let prev = -1;
    for (const tag of order) {
      const idx = home.indexOf(tag);
      expect(idx, `${tag} is rendered`).toBeGreaterThan(-1);
      expect(idx, `${tag} comes after the previous section`).toBeGreaterThan(prev);
      prev = idx;
    }
  });

  it("v1.4.111: the static ticker is gone from the homepage render", () => {
    const src = HOME();
    const home = src.slice(src.indexOf("export default function Home()"));
    expect(home).not.toContain("<StaticTicker");
    expect(src).not.toContain('from "@/components/static-ticker"');
  });
});

describe("v1.4.88 homepage — Stories bubbles are circular", () => {
  it("the v20 fit fix is in the site CSS (ring and face)", () => {
    const css = CSS20();
    // The main rule, not the :hover rule (which only scales the ring).
    const ruleFor = (sel: string) => {
      const start = css.indexOf(`.mi-home-v20 ${sel} {`);
      expect(start, `${sel} has a main rule`).toBeGreaterThan(-1);
      const end = css.indexOf("}", start);
      return css.slice(start, end);
    };
    const ring = ruleFor(".f1-story-ring");
    expect(ring, "ring keeps a 1:1 aspect ratio").toContain("aspect-ratio: 1 / 1");
    expect(ring, "ring is a grid").toContain("display: grid");
    expect(ring, "ring never shrinks").toContain("flex-shrink: 0");
    expect(ring, "ring clips its content").toContain("overflow: hidden");
    expect(ring, "ring is round").toContain("border-radius: 50%");
    const face = ruleFor(".f1-story-face");
    expect(face, "face keeps a 1:1 aspect ratio").toContain("aspect-ratio: 1 / 1");
    expect(face, "face is a grid").toContain("display: grid");
    expect(face, "face fills the ring").toContain("width: 100%");
    expect(face, "face clips its content").toContain("overflow: hidden");
    expect(face, "face is round").toContain("border-radius: 50%");
  });

  it("the stories row renders six bubbles with two-line labels", () => {
    const src = read("client/src/components/stories-row.tsx");
    for (const key of ["tally", "today", "yday", "quiz", "live", "athletes"]) {
      expect(src).toContain(`key: "${key}"`);
    }
    expect(src).toContain("f1-story-bubble");
    expect(src).toContain("f1-story-ring");
    expect(src).toContain("f1-story-face");
  });
});

describe("v1.4.88 homepage — standings totals", () => {
  it("the computed standings sums are 863 Asian / 1,506 three-Games", () => {
    expect(total(sumEditions(OLY))).toBe(41);
    expect(total(sumEditions(ASIAN))).toBe(863);
    expect(total(sumEditions(CWG))).toBe(602);
    expect(total(sumEditions(OLY)) + total(sumEditions(ASIAN)) + total(sumEditions(CWG))).toBe(1506);
  });

  it("the computed What-If is 1,506 + 155 near misses = 1,661", () => {
    const src = read("client/src/components/medal-tally-widget.tsx");
    expect(src).toContain("NEAR_MISSES = 155");
    expect(src).toContain("Milkha Singh (Rome 1960");
    expect(src).toContain("P. T. Usha (Los Angeles 1984");
    expect(src).toContain("whatIf = grand + NEAR_MISSES");
    // No movement arrows are rendered — none are verified. (The header
    // comment says so in words; the render must not carry the glyphs.)
    expect(src).not.toContain("▲");
    expect(src).not.toContain("▼");
    expect(src).not.toContain("f1-move");
  });

  it("the standings table shows the Asian share at 57.3%", () => {
    const asian = total(sumEditions(ASIAN));
    const grand = total(sumEditions(OLY)) + asian + total(sumEditions(CWG));
    expect(((asian / grand) * 100).toFixed(1)).toBe("57.3");
  });

  it("all four medal leaders render — Sindhu is found by slug, not name", () => {
    // The seed spells Sindhu "PV Sindhu" (no periods), so a name lookup
    // silently drops her; the widget looks leaders up by slug.
    const src = read("client/src/components/medal-tally-widget.tsx");
    expect(src).toContain('slug: "pv-sindhu"');
    expect(src).toContain("PEOPLE.find((p) => p.slug === l.slug)");
    for (const slug of ["neeraj-chopra", "manu-bhaker", "pv-sindhu", "mirabai-chanu"]) {
      expect(src).toContain(`slug: "${slug}"`);
    }
  });

  it("the sports count is canonical (79), not the raw 82", () => {
    const src = read("client/src/components/medal-tally-widget.tsx");
    expect(src).toContain("canonSport(e.sport)");
    expect(src).toContain("canonSport");
    // The variants that inflate the raw count collapse to one sport.
    expect(canonSport("Multi-sport (beach sports)")).toBe("Multi-Sport");
    expect(canonSport("Multi-sport (para)")).toBe("Multi-Sport");
    expect(canonSport("Canoeing")).toBe("Canoeing & Kayak");
    expect(canonSport("Cricket")).toBe("Cricket");
  });
});

describe("v1.4.88 homepage — Desk news sort", () => {
  it("India A leads among the 22 Nov 2026 stories (date desc, index desc)", () => {
    const sorted = [...ARTICLES]
      .map((a, i) => ({ a, i }))
      .filter(({ a }) => a.date === "2026-11-22")
      .sort((x, y) => y.a.date.localeCompare(x.a.date) || y.i - x.i)
      .map(({ a }) => a.slug);
    expect(sorted[0]).toBe("india-a-lose-pakistan-shaheens-rising-stars-2026"); // v1.4.94: the newest 22 Nov story (last in the ARTICLES array) leads
    expect(sorted).toContain("india-win-hockey-centenary-series-new-zealand-2026");
    expect(sorted).toContain("india-declare-720-9-wellington-day-4-pant-sena-2026");
    expect(sorted).toContain("india-beat-thailand-7-0-womens-asian-champions-trophy-2026");
    expect(sorted).toContain("abhay-singh-akanksha-salunkhe-national-squash-champions-2026");
    expect(sorted).toContain("jamshed-alam-four-in-four-railways-smat-round-5-2026");
  });
});

describe("v1.4.88 homepage — Ask Momentum", () => {
  it("refuses a prediction about LA 2028 gold", () => {
    expect(askAnswer("Who will win gold at LA 2028?", undefined, "2026-11-22")).toBeNull();
    expect(askAnswer("Will India win the next World Cup?", undefined, "2026-11-22")).toBeNull();
    expect(askAnswer("Predict the medal tally for LA 2028", undefined, "2026-11-22")).toBeNull();
  });

  it("answers a factual medal question from the verified data", () => {
    const ans = askAnswer("How many medals has India won?", undefined, "2026-11-22");
    expect(ans).not.toBeNull();
    expect(ans!.text).toContain("1,507");
    expect(ans!.text).toContain("41");
    expect(ans!.text).toContain("864");
    expect(ans!.text).toContain("602");
  });
});
