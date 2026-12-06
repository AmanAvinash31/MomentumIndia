/**
 * v1.4.83 — one approved Desk draft seeded verbatim (Aman approved it,
 * 22 Nov 2026, 14:49 SGT):
 * - Wellington Test day 4: India declare on 720 for 9 — the highest
 *   Test total ever made on New Zealand soil, third-highest in
 *   India's Test history; Pant 128 completes his SENA set (first
 *   Indian wicketkeeper with Test hundreds in all four SENA
 *   countries, sixth Indian batter overall); New Zealand 119 for 2
 *   at stumps, still 233 behind.
 * Dated 2026-11-22; ARTICLES 98 → 99.
 *
 * Distinct from the run-30 day-3 draft already in the site (v1.4.71,
 * 486/4 at stumps) — a new day with new events, a different slug,
 * no overlap. No wire re-check was needed: the facts were verified
 * across CNA/Reuters, TOI, Indian Express and ANI at draft time and
 * the match is complete for the day.
 *
 * Deliberate omission (pinned below): boundary counts for Pant's
 * innings are NOT in the body — sources conflict (Asianet 10
 * fours/6 sixes vs Daily Pioneer 12 fours/8 sixes) and they were
 * left out rather than guessed.
 *
 * Image: cricket.webp via the existing "wellington" branch — no new
 * keyword, no collision (checked: the day-3 Wellington story keeps
 * cricket.webp too).
 *
 * What is pinned:
 * - The slug seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph draft, so
 *   paras has one entry); it is "desk" on the 22 Nov window.
 * - Image resolution (cricket.webp) — and the day-3 story keeps
 *   its image.
 * - The story is in the sitemap with the right lastmod.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, articleImage } from "@/data";
import { storyWindow } from "@/lib/news-window";
import { sitemapEntries } from "@/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
);

const ONE = {
  slug: "india-declare-720-9-wellington-day-4-pant-sena-2026",
  date: "2026-11-22",
  title: "India declare on a record 720 for 9 as Pant completes his SENA set in Wellington",
  dek: "Rishabh Pant's 128 took India to 720 for 9 declared — the highest Test total ever made on New Zealand soil — before New Zealand closed day four on 119 for 2, still 233 runs behind.",
  body: "India declared their first innings on 720 for 9 on day four of the first Test against New Zealand in Wellington on Sunday, taking a commanding 352-run lead. It is the highest total ever recorded in a Test innings on New Zealand soil, and the third-highest total in India's Test history. The previous best by an Indian side in New Zealand was 520 all out in Hamilton in 2009. Resuming on 486 for 4, India added 234 runs before the declaration came an hour before tea. Rishabh Pant was the star of the day, resuming on 55 and racing to his ninth Test hundred off 135 balls. He moved to 99 with an audacious reverse sweep off Glenn Phillips and brought up the century with a booming six over mid-off. Pant was eventually caught on the boundary for 128 off 153 balls. The century made Pant the first Indian wicketkeeper to score Test hundreds in all four SENA countries — South Africa, England, New Zealand and Australia. He is only the sixth Indian batter to complete the set, joining Mohammad Azharuddin, Sachin Tendulkar, Rahul Dravid, Virat Kohli and KL Rahul, who had entered the list a day earlier. Pant's nine Test hundreds as a designated wicketkeeper put him third on the all-time list, behind Adam Gilchrist on 17 and Andy Flower on 12. His sixes in the innings also took him to 108 career Test sixes, past Brendon McCullum's 107 and second only to Ben Stokes on 138. KL Rahul had already set the tone with 136, and every one of India's top five passed 80 — Yashasvi Jaiswal 85, Devdutt Padikkal 80, Shubman Gill 98 and Pant 128. Dhruv Jurel added 78, becoming the sixth batter to reach fifty in the innings, before he was caught in the deep and the declaration followed. Nightwatchman Anshul Kamboj chipped in with a brisk 38 off 42 balls. Glenn Phillips took 3 for 154, while Jacob Duffy finished with 1 for 201 from 33 overs. New Zealand's second innings began badly, with captain Tom Latham edging Jasprit Bumrah's second ball behind to complete a pair. First-innings centurion Henry Nicholls fell for 31, edging Prasidh Krishna to Dhruv Jurel at short leg. Devon Conway, unbeaten on 59, and Rachin Ravindra, on 27, saw New Zealand to 119 for 2 at stumps, still 233 runs from making India bat again. The hosts must bat through most of the final day to save the match, with India needing eight wickets and chasing the World Test Championship points that keep them in the race for the final.",
  img: "/img/cricket.webp",
};

describe("v1.4.83 — Wellington Test day 4, India declare 720/9, seeded", () => {
  it("the slug is seeded with exact title/dek/body, dated 2026-11-22", () => {
    const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
    expect(a, `seeded article missing: ${ONE.slug}`).toBeDefined();
    expect(a.date).toBe(ONE.date);
    expect(a.g).toBe("asian");
    expect(a.title).toBe(ONE.title);
    expect(a.dek).toBe(ONE.dek);
    expect(a.body).toBe(ONE.body);
    // v1.4.11 pattern: paras carry the same sentences as the body —
    // no sentence dropped, none added. Single-paragraph draft, so
    // paras has exactly one entry. 19 sentences, inside the 15–20
    // rule from 20 Nov 2026.
    expect(a.paras.join(" ")).toBe(ONE.body);
    expect(a.paras).toHaveLength(1);
    expect(ONE.body.split(/(?<=[.!?])\s+/).filter(Boolean)).toHaveLength(19);
    // In the Desk window on 22 Nov 2026.
    expect(storyWindow(a.date, new Date("2026-11-22T12:00:00+05:30"))).toBe("desk");
    // No credit line on the card.
    expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    // Deliberate omission: boundary counts conflict across sources,
    // so neither figure is in the body.
    expect(a.body).not.toContain("10 fours");
    expect(a.body).not.toContain("12 fours");
    // Distinct from the day-3 draft: different slug, different story.
    expect(ARTICLES.find((x) => x.slug === "india-new-zealand-1st-test-day-3-wellington-2026")).toBeDefined();
    expect(ONE.slug).not.toBe("india-new-zealand-1st-test-day-3-wellington-2026");
  });

  it("image resolves to cricket.webp — and the day-3 story keeps its image", () => {
    const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
    expect(articleImage(a)).toBe(ONE.img);
    expect(a.img).toBe(ONE.img);
    expect(fs.existsSync(path.join(ROOT, `client/public${ONE.img}`)), `${ONE.img} should exist`).toBe(true);
    expect(
      articleImage(ARTICLES.find((x) => x.slug === "india-new-zealand-1st-test-day-3-wellington-2026")!),
    ).toBe("/img/cricket.webp");
  });

  it("the story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    expect(sitemap.get(`/news/${ONE.slug}`)).toBe(ONE.date);
  });
});
