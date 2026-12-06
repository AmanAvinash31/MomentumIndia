/**
 * AI Magic homepage styling tests (v1.4.97) — the approved
 * ai-magic-homepage-styling-preview layered onto the modern design.
 *
 * Port rule (binding): LAYER the preview's unique additions onto the
 * modern design (v1.4.93 modern elements + v1.4.96 static ticker) —
 * do NOT replace the modern layout the sections share. So these tests
 * pin the additions AND the layout they layer onto:
 *
 * - Hero: pointer-follow saffron glow, two extra ambient glows, the
 *   tricolour bar, the gold-rim scorecard wrapper, deeper shade,
 *   glowing accent words — the 3.6rem headline cap stays, the LIVE
 *   pill text stays date-driven, the kinetic word stagger stays.
 * - Standings: the gradient tally numeral, the glowing split bars
 *   with their fill animation, the What-If lights-up state — the
 *   bento layout, the count-up and the switch themselves stay.
 * - Desk news: the saffron edge on hover and the tilt hookup — the
 *   AI-summary disclosures were already in the modern design.
 * - Athletes to Watch: the rank numbers, the gold hairline, the
 *   photo bloom, the gold-chip rule — the snap filmstrip stays, the
 *   Lakshya photo-pending panel stays.
 * - Untouched: the static ticker (first below the header). (The
 *   facts marquee was removed in v1.4.99, and the AI-summary
 *   disclosures on the Desk news cards were removed in v1.4.99 too —
 *   see the updated tests below.)
 *
 * Same verified data throughout — no invented scores, dates, totals
 * or predictions. The preview's fixed 22 Nov anchor (Day 4, 119/2)
 * is NOT ported: the hero stays date-driven.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const HOME = () => read("client/src/pages/home.tsx");
const CSS20 = () => read("client/src/mi-home-v20.css");
const F1 = () => read("client/src/components/home-f1.tsx");
const WIDGET = () => read("client/src/components/medal-tally-widget.tsx");

describe("v1.4.97 — hero AI magic (layered on the modern hero)", () => {
  it("the pointer-follow glow, extra glows and tricolour bar are rendered", () => {
    const f1 = F1();
    expect(f1).toContain("f1-hero-pointer");
    expect(f1).toContain("f1-hero-glow-b");
    expect(f1).toContain("f1-hero-glow-c");
    expect(f1).toContain("f1-hero-tri");
    // The glow tracks the pointer on the hero itself, fine pointers
    // only, never under prefers-reduced-motion.
    expect(f1).toContain("pointer: fine");
    expect(f1).toContain("prefers-reduced-motion: reduce");
    expect(f1).toContain("glow.style.left");
    expect(f1).toContain("glow.style.top");
  });

  it("the scorecard sits inside the gold gradient rim wrapper", () => {
    expect(F1()).toContain('<div className="f1-scorecard-rim">{card}</div>');
    const css = CSS20();
    expect(css).toContain(".f1-scorecard-rim");
    expect(css).toContain("linear-gradient(150deg, rgba(233, 161, 59, 0.65)");
    expect(css).toContain(".f1-scorecard-rim .f1-scorecard");
  });

  it("the hero shade is the preview's deeper three-layer gradient", () => {
    expect(CSS20()).toContain("rgba(8, 18, 38, 0.94) 0%, rgba(8, 18, 38, 0.78) 44%");
  });

  it("the headline keeps the 3.6rem cap and the accent words glow", () => {
    const css = CSS20();
    expect(css).toContain("clamp(2.1rem, 1.8rem + 3vw, 3.6rem)");
    expect(css).toContain(".f1-hero-h1 .mi-w-accent");
    expect(css).toContain("text-shadow: 0 0 34px rgba(242, 106, 27, 0.45)");
  });

  it("the hero stays date-driven — the preview's fixed 22 Nov anchor is not pinned", () => {
    const f1 = F1();
    // The lead is computed from the visitor's date through the shared
    // Wellington window; the day-4 scorecard only shows from 22 Nov,
    // when it is verified (TEST_SCORE_FROM).
    expect(f1).toContain("heroLead(events, today)");
    expect(f1).toContain("TEST_SCORE_FROM");
    // No literal "Day 4" pill: the pill reads the live day.
    expect(f1).not.toContain("Live · Day 4 of 5");
    expect(f1).toContain("Live · Day {day} of 5");
  });
});

describe("v1.4.97 — standings AI magic (layered on the bento)", () => {
  it("the tally numeral is a gradient with a gold drop-shadow", () => {
    const css = CSS20();
    expect(css).toContain(".mi-tally-big");
    expect(css).toContain("linear-gradient(92deg, #fff 20%, var(--f1-gold) 78%, var(--f1-saffron))");
    expect(css).toContain("background-clip: text");
    expect(css).toContain("drop-shadow(0 10px 34px rgba(233, 161, 59, 0.22))");
  });

  it("the split bars glow and fill when the split is shown", () => {
    const css = CSS20();
    expect(css).toContain(".mi-split-bar span");
    expect(css).toContain("box-shadow: 0 0 12px rgba(242, 106, 27, 0.55)");
    expect(css).toContain("@keyframes mi20-barfill");
    expect(css).toContain(".mi-tally-split.show-split .mi-split-bar span");
  });

  it("the What-If tile lights up gold when the switch is on", () => {
    expect(WIDGET()).toContain('whatif-on');
    expect(WIDGET()).toContain("mi-bento-whatif${whatIfOn ? \" whatif-on\" : \"\"}");
    const css = CSS20();
    expect(css).toContain(".mi-bento-whatif.whatif-on .mi-whatif-total");
    expect(css).toContain("text-shadow: 0 0 26px rgba(233, 161, 59, 0.4)");
  });

  it("the bento layout, count-up and switch are untouched", () => {
    const w = WIDGET();
    expect(w).toContain("mi-bento-tally");
    expect(w).toContain("mi-bento-leaders");
    expect(w).toContain("mi-bento-count");
    expect(w).toContain("mi-bento-dir");
    expect(w).toContain("mi-bento-whatif");
    expect(w).toContain("requestAnimationFrame(tick)");
    expect(w).toContain("NEAR_MISSES = 155");
    expect(w).toContain("grand + NEAR_MISSES");
  });
});

describe("v1.4.97 — Desk news AI magic (edge + tilt)", () => {
  it("the cards carry the tilt hookup and the delegated handler tilts them", () => {
    const home = HOME();
    expect(home).toContain("data-ai-tilt");
    expect(home).toContain('closest?.("[data-ai-tilt]")');
    expect(home).toContain("perspective(900px) rotateX(");
    expect(home).toContain("rotateY(");
    // Tilt is gated: fine pointers only, never reduced motion.
    expect(home).toContain('window.matchMedia("(pointer: fine)")');
    expect(home).toContain("tiltOK");
    // The last tilted card is reset when the pointer moves on.
    expect(home).toContain("lastTilt.style.transform = \"\"");
  });

  it("the saffron edge draws down the card's left side on hover", () => {
    const css = CSS20();
    expect(css).toContain(".f1-news-card::after");
    expect(css).toContain("linear-gradient(180deg, var(--f1-saffron), var(--f1-gold))");
    expect(css).toContain("transform: scaleY(0)");
    expect(css).toContain(".f1-news-card:hover::after");
    expect(css).toContain("transform: scaleY(1)");
  });

  it("the AI-summary disclosures are gone (removed in v1.4.99)", () => {
    expect(HOME()).not.toContain("f1-ai-summary");
    expect(HOME()).not.toContain("AI summary");
    // The cards keep their stories, the saffron hover edge and the tilt.
    expect(HOME()).toContain("f1-news-card");
    expect(CSS20()).toContain(".f1-news-card::after");
  });
});

describe("v1.4.97 — Athletes to Watch AI magic (rank, hairline, bloom)", () => {
  it("each card carries its outlined rank number 01–05", () => {
    const f1 = F1();
    expect(f1).toContain("f1-ath-rank");
    expect(f1).toContain('String(i + 1).padStart(2, "0")');
    expect(CSS20()).toContain(".f1-ath-rank");
    expect(CSS20()).toContain("-webkit-text-stroke: 1.2px rgba(251, 248, 243, 0.65)");
  });

  it("a gold hairline separates photo from record and the photo blooms on hover", () => {
    const css = CSS20();
    expect(css).toContain(".f1-ath-body::before");
    expect(css).toContain("linear-gradient(90deg, rgba(233, 161, 59, 0.5), transparent 75%)");
    expect(css).toContain(".f1-ath-photo::after");
    expect(css).toContain(".f1-ath-card:hover .f1-ath-photo img");
    expect(css).toContain("transform: scale(1.06)");
  });

  it("the gold chip marks the prestige chip — GOLD or CHAMPION, never Lakshya's", () => {
    const f1 = F1();
    expect(f1).toContain("/GOLD|CHAMPION/i.test(c)");
    expect(f1).toContain("f1-gold-chip");
  });

  it("the filmstrip stays and Lakshya keeps the photo-pending panel", () => {
    const f1 = F1();
    expect(f1).toContain("f1-film");
    expect(f1).toContain("Photo pending verification");
    expect(f1).toContain("data-ai-tilt");
  });
});

describe("v1.4.97 — the marquee is gone (removed in v1.4.99); the ticker followed in v1.4.111", () => {
  it("v1.4.111: the static ticker is gone — the Stories row leads below the header", () => {
    const home = HOME();
    expect(home).not.toContain("<StaticTicker");
    expect(home).not.toContain('from "@/components/static-ticker"');
    expect(home.indexOf("<StoriesRow")).toBeGreaterThan(-1);
    expect(home.indexOf("<StoriesRow")).toBeLessThan(home.indexOf("<F1Hero"));
  });

  it("the facts marquee is gone (removed in v1.4.99)", () => {
    expect(CSS20()).not.toContain("@keyframes mi20-scrollx");
    expect(CSS20()).not.toContain("mi-marquee-band");
    expect(F1()).not.toContain("F1Marquee");
  });

  it("no AI-look / Current-look toggle was ported — the AI look IS the look", () => {
    expect(HOME()).not.toContain("AI look");
    expect(F1()).not.toContain("Current look");
    expect(WIDGET()).not.toContain("Current look");
  });
});
