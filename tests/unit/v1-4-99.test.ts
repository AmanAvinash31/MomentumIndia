/**
 * v1.4.99 — three homepage removals, all at Aman's instruction from
 * photos he sent on 23 Nov 2026:
 *
 * 1. The orange facts marquee ("Remove the orange ticker") — the
 *    infinite scrolling saffron strip of verified facts (v1.4.93,
 *    preview element 2) that ran after the hero. Component, facts,
 *    CSS and render slot are all gone.
 * 2. The "width of a medal" near-miss section ("Remove") — the
 *    homepage LegacySection ("What today is built on" + the Usha /
 *    Kusale cards + the "See every near miss" link). The heading
 *    only introduced that block, so it went with it. The full
 *    near-miss list stays on /legacy — only the homepage section goes.
 * 3. The AI-summary disclosures on the Desk news cards ("Remove AI
 *    summary from news section") — the expandable "AI summary" on
 *    each card (v1.4.97). The cards keep their stories, the saffron
 *    hover edge and the tilt.
 *
 * Untouched: the static navy ticker below the header (v1.4.96),
 * the bento standings, the filmstrip, the kinetic hero, scroll-reveal,
 * card spotlight + progress bar, and the "Ask Momentum AI" layer
 * (AiDesk) — the AI summary removal touches only the Desk news cards.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const HOME = () => read("client/src/pages/home.tsx");
const CSS20 = () => read("client/src/mi-home-v20.css");
const CSS18 = () => read("client/src/mi-home-v18.css");
const F1 = () => read("client/src/components/home-f1.tsx");

describe("v1.4.99 — the orange facts marquee is gone", () => {
  it("no marquee component, facts, CSS or render slot remains", () => {
    expect(F1()).not.toContain("function F1Marquee");
    expect(F1()).not.toContain("MARQUEE_FACTS");
    expect(F1()).not.toContain("mi-marquee");
    expect(F1()).not.toContain("mi-m-item");
    expect(HOME()).not.toContain("<F1Marquee");
    expect(HOME()).not.toContain("F1Marquee");
    expect(CSS20()).not.toContain("mi-marquee");
    expect(CSS20()).not.toContain("mi20-scrollx");
    expect(CSS20()).not.toContain("mi-m-set");
    expect(CSS20()).not.toContain("mi-m-star");
  });

  it("the hero is followed directly by the standings — no gap slot left", () => {
    const body = HOME().slice(HOME().indexOf("export default function Home()"));
    const heroAt = body.indexOf("<F1Hero");
    const tallyAt = body.indexOf("<MedalTallyWidget");
    expect(heroAt).toBeGreaterThan(-1);
    expect(tallyAt).toBeGreaterThan(heroAt);
    // Nothing renders between the hero and the standings.
    expect(body.slice(heroAt, tallyAt)).not.toContain("<F1Marquee");
  });
});

describe("v1.4.99 — the near-miss section is gone from the homepage", () => {
  it("no LegacySection, MARGINS or near-miss copy remains on the homepage", () => {
    const home = HOME();
    expect(home).not.toContain("function LegacySection");
    expect(home).not.toContain("<LegacySection");
    expect(home).not.toContain("const MARGINS = [");
    expect(home).not.toContain("What today is built on");
    expect(home).not.toContain("The width of a medal");
    expect(home).not.toContain("Fourth place, by the smallest margins");
    expect(home).not.toContain("See every near miss");
    expect(home).not.toContain("P. T. Usha");
    expect(home).not.toContain("Swapnil Kusale");
    expect(home).not.toContain('id="width-grid"');
    expect(home).not.toContain("nmgrid");
    expect(home).not.toContain("nm-more");
  });

  it("the near-miss CSS is gone from the homepage stylesheets", () => {
    const css18 = CSS18();
    expect(css18).not.toContain(".lhub");
    expect(css18).not.toContain(".nmgrid");
    expect(css18).not.toContain(".nmcard");
    expect(css18).not.toContain(".nm-more");
    expect(css18).not.toContain(".width-head");
    expect(css18).not.toContain(".width-grid");
    expect(css18).not.toContain(".margin-card");
  });

  it("the Road to LA 2028 cluster is followed directly by Golden Moments", () => {
    const body = HOME().slice(HOME().indexOf("export default function Home()"));
    expect(body.indexOf("<GoldenMoments")).toBeGreaterThan(body.indexOf("<RoadToLACluster"));
  });
});

describe("v1.4.99 — the AI summary is gone from the Desk news cards", () => {
  it("no AI-summary disclosure remains on the news cards", () => {
    const home = HOME();
    expect(home).not.toContain("f1-ai-summary");
    expect(home).not.toContain("AI summary");
    expect(CSS20()).not.toContain("f1-ai-summary");
    // The shared AI tag (used by the For-you picker and the AI Desk)
    // is untouched — only the news-card disclosure goes.
    expect(CSS20()).toContain(".f1-ai-tag");
  });

  it("the news cards keep their stories, saffron edge and tilt", () => {
    const home = HOME();
    expect(home).toContain("f1-news-card");
    expect(home).toContain("f1-news-dek");
    expect(home).toContain("f1-news-more");
    expect(home).toContain("data-ai-tilt");
    expect(CSS20()).toContain(".f1-news-card::after");
    expect(CSS20()).toContain(".f1-news-card:hover::after");
  });

  it("the Ask Momentum AI layer is untouched", () => {
    const home = HOME();
    expect(home).toContain("<AiDesk");
    expect(home).toContain("home-f1-ai");
  });
});

describe("v1.4.99 — Ahmedabad venue photos are no longer cropped", () => {
  it("the venue image box matches the photos (3:2) and shows them whole", () => {
    const games = read("client/src/pages/games.tsx");
    // The old fixed-height cover box (h-40 + object-cover) cropped ~60%
    // of every 3:2 photo and ~80% of the portrait badminton shot.
    expect(games).not.toContain('<div className="h-40 overflow-hidden"><img src={img}');
    expect(games).toContain("aspect-[3/2]");
    expect(games).toContain("object-contain");
    // The venue photos themselves and the card text are unchanged.
    expect(games).toContain("IMG.relay");
    expect(games).toContain("IMG.stadium");
    expect(games).toContain("IMG.crowd");
    expect(games).toContain("IMG.badminton");
    expect(games).toContain("Naranpura Sports Complex");
    expect(games).toContain("Gujarat Police Academy, Karai");
  });
});

describe("v1.4.99 — the rest of the homepage is intact", () => {
  it("v1.4.111: the static navy ticker is gone — the Stories row leads below the header", () => {
    const home = HOME();
    expect(home).not.toContain("<StaticTicker");
    expect(home.indexOf("<StoriesRow")).toBeGreaterThan(-1);
    expect(home.indexOf("<StoriesRow")).toBeLessThan(home.indexOf("<F1Hero"));
  });

  it("the bento, filmstrip and hero modules still render", () => {
    const home = HOME();
    for (const tag of ["<F1Hero", "<MedalTallyWidget", "<FollowIndiaCarousel", "<AthletesWatch", "<DeskNews", "<GoldenMoments"]) {
      expect(home, `${tag} is rendered`).toContain(tag);
    }
  });
});
