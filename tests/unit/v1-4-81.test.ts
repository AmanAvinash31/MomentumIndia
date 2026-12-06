/**
 * v1.4.81 — one approved Desk draft seeded verbatim (Aman approved it,
 * 22 Nov 2026, 14:00 SGT):
 * - Hockey Centenary Series 1-0: India drew the Auckland decider 2-2
 *   to take the series (played 3, won 1, drew 2, 7-6 on goals);
 *   captain Sanjay scored in all three matches.
 * Dated 2026-11-22; ARTICLES 97 → 98.
 *
 * Wire re-check at build time (STEP 0): a Sportstar report on the
 * decider was indexed by then ("India seals hockey Test series 1-0
 * vs New Zealand, draws 2-2 in final match") and it AGREES with the
 * draft on every scorer and minute — Thomas 9' penalty corner,
 * Sanjay 16' penalty corner, Karthi 18' field goal, Culhane 55'
 * field goal — EXCEPT one name: the draft as approved said "Sam
 * Culhane", but the wire calls him "Benji Culhane" (Wikipedia's
 * squad list: Benjamin Culhane). "Sam" was a carry-over from Sam
 * Hiha, who scored in matches 1 and 2. The seeded body therefore
 * says "Benji Culhane", corrected to the wire and reported plainly;
 * everything else is verbatim as approved. Matches 1 and 2 were
 * already wire-verified and are unchanged.
 *
 * Image: hockey.webp via the existing "hockey" branch — no new
 * keyword, no collision (checked: "centenary" appears in no other
 * seeded slug/title).
 *
 * De-dup shift (verified via the temporary probe-81 test, deleted
 * after use): the new 22 Nov story leads Desk page 1 on every
 * window 16–21 Nov and pushes Loh off it. Distinct stays 7 of 12;
 * hockey rises 2 → 3, badminton falls 3 → 2. The 15 Nov window
 * split grows 78 → 79 Desk (archive 11, dropped 10 unchanged);
 * the recent list at noon 16 Nov grows 56 → 57; the duplication
 * class grows 47 → 48.
 *
 * What is pinned:
 * - The slug seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph draft, so
 *   paras has one entry); it is "desk" on the 22 Nov window.
 * - Image resolution (hockey.webp) — and the two earlier Centenary
 *   Series stories keep theirs.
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
  slug: "india-win-hockey-centenary-series-new-zealand-2026",
  date: "2026-11-22",
  title: "India win the hockey Centenary Series 1-0 after 2-2 draw in Auckland decider",
  dek: "Captain Sanjay scored in all three matches as India drew the decider 2-2 in Auckland to take the series, a draw proving enough after the 3-2 win and the first 2-2.",
  body: "India won the men's hockey Centenary Series 1-0 after the third and final match against New Zealand finished 2-2 at the Lloyd Elsmore Hockey Stadium in Auckland on Sunday. Dylan Thomas gave the hosts the lead in the ninth minute, but captain Sanjay equalised in the 16th and Karthi Selvam put India ahead two minutes later. Benji Culhane levelled for New Zealand in the 55th minute, and the 2-2 scoreline held to the final hooter. The draw was enough for India, who had won the opener 3-2 on Thursday and drawn the second match 2-2 on Saturday. Across the three matches India won one and drew two, outscoring New Zealand 7-6 on goals. Sanjay scored in every match of the series, finding the net in the opener, the second match and the decider. India had opened the series with a fightback win on 19 November, coming from behind after Jonty Elmes put New Zealand ahead from a penalty corner in the 25th minute. Uttam Singh equalised in the same minute, Shardanand Tiwari put India ahead in the 38th, and Sanjay extended the lead from a penalty corner in the 43rd before Sam Hiha pulled one back in the 55th. The second match on Saturday followed a similar pattern, with India twice coming from behind to draw 2-2. Dylan Thomas opened the scoring in the 25th minute and Angad Bir Singh levelled in the 35th, before Sam Hiha restored New Zealand's lead in the 56th and Sanjay converted a penalty corner a minute later. All three matches were played at the Lloyd Elsmore Hockey Stadium in Auckland. The series was played as the 2026 India–New Zealand Century of Sporting Unity Event, marking 100 years of sporting ties between the two countries. Those ties date back to the 1926 tour of New Zealand by an Indian Army team featuring Major Dhyan Chand. India went into the decider knowing a draw would take the series, while only a win would have levelled it for the hosts. The result means India finished the tour unbeaten, having never lost a match across the three games.",
  img: "/img/hockey.webp",
};

describe("v1.4.81 — Hockey Centenary Series win seeded", () => {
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
    // paras has exactly one entry. 15 sentences, inside the 15–20
    // rule from 20 Nov 2026.
    expect(a.paras.join(" ")).toBe(ONE.body);
    expect(a.paras).toHaveLength(1);
    expect(ONE.body.split(/(?<=[.!?])\s+/).filter(Boolean)).toHaveLength(15);
    // In the Desk window on 22 Nov 2026.
    expect(storyWindow(a.date, new Date("2026-11-22T12:00:00+05:30"))).toBe("desk");
    // No credit line on the card.
    expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    // The wire correction is in: Benji, not Sam, Culhane.
    expect(a.body).toContain("Benji Culhane");
    expect(a.body).not.toContain("Sam Culhane");
  });

  it("image resolves to hockey.webp — and the two earlier Centenary Series stories keep theirs", () => {
    const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
    expect(articleImage(a)).toBe(ONE.img);
    expect(a.img).toBe(ONE.img);
    expect(fs.existsSync(path.join(ROOT, `client/public${ONE.img}`)), `${ONE.img} should exist`).toBe(true);
    for (const slug of [
      "india-beat-new-zealand-3-2-hockey-series-opener-2026",
      "india-draw-new-zealand-2-2-centenary-hockey-series-2026",
    ]) {
      expect(articleImage(ARTICLES.find((x) => x.slug === slug)!)).toBe("/img/hockey.webp");
    }
    // "centenary" is unique to the two decider-era stories.
    const centenaryHits = CONTENT.ARTICLES.filter((x: any) =>
      (x.slug + " " + x.title).toLowerCase().includes("centenary"),
    ).map((x: any) => x.slug);
    expect(centenaryHits).toEqual([
      "india-draw-new-zealand-2-2-centenary-hockey-series-2026",
      "india-win-hockey-centenary-series-new-zealand-2026",
    ]);
  });

  it("the story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    expect(sitemap.get(`/news/${ONE.slug}`)).toBe(ONE.date);
  });
});
