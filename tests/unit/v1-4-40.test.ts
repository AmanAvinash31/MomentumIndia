/**
 * v1.4.40 — three missed Desk drafts from Tue 17 Nov 2026 seeded
 * verbatim in content.json (approved by Aman, 18 Nov 2026):
 * - Pakistan beat India off the last ball to reach Blind T20 Asia Cup final
 * - Rathi stuns top seed Karan Singh as ten Indians reach second round in Bhubaneswar
 * - Shami joins Rajasthan Royals in three-player trade as Curran moves to Lucknow
 *
 * What is pinned:
 * - Each slug is present in content.json with the exact approved
 *   title / body, dated 2026-11-17, group "asian" (the Desk
 *   sports-story convention), and paras that reproduce the body
 *   sentence-for-sentence (v1.4.11 pattern: body == paras.join(" ")).
 * - No dek on any of the three: the approved drafts carry none, the
 *   schema allows it (6 existing ARTICLES have none), and the News
 *   page falls back to paras[0] (news.tsx:226) — no copy was added
 *   beyond the approved text.
 * - Blind final: Durga Rao 61* (IANS brief score) — the Geo.tv
 *   figure 62 is NOT used.
 * - Rathi: text exactly as drafted from the single specialist source
 *   (Indian Tennis Daily, 18 Nov 00:01 IST) — Aman approved it
 *   knowing that; nothing padded or "improved".
 * - Shami: a separate story — the Dhoni draft is untouched and
 *   carries none of the trade names (Shami, Curran, Siddharth).
 * - Images resolve through minimal branches in the established
 *   pattern (collision-checked against every seeded slug/title):
 *   "blind" and "shami" extend the cricket branch (neither story
 *   carries "cricket" in slug/title); "rathi" extends the existing
 *   tennis branch. The tennis photo is the Montevideo Open 2021 WTA
 *   match shot — a women's photo on a men's story, the same accepted
 *   caveat class as cricket.webp / archery.webp on men's stories
 *   (PATCH_NOTES §18); no men's tennis photo exists in the library.
 *   The tasking said no tennis image was known, but the library does
 *   hold tennis-montevideo-2021.webp (IMG.tennis since v1.4.7) with
 *   an existing tennis branch — the Rathi story's slug/title carry
 *   none of that branch's keywords, so the player-name keyword was
 *   added rather than leaving the story on the crowd shot.
 * - The stories land in the Desk window on 17 Nov 2026 (last 7
 *   days, newest first) and are in the sitemap as /news/<slug>.
 * - No credit line on any card.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, articleImage } from "@/data";
import { storyWindow } from "@/lib/news-window";
import { sitemapEntries } from "../../client/src/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.resolve(ROOT, "client/src/data/content.json"), "utf8"),
);

const STORIES = [
  {
    slug: "pakistan-beat-india-blind-t20-asia-cup-final-2026",
    date: "2026-11-17",
    title: "Pakistan beat India off the last ball to reach Blind T20 Asia Cup final",
    body: "Pakistan beat defending champions India by one wicket off the final ball in the T20 Asia Cup of the Blind in Dhaka on Tuesday 17 November, booking their place in Friday's final. India, batting first, posted 179 for six in 20 overs, with T. Durga Rao unbeaten on 61 and Sanjay Kumar Shah making 30. Pakistan chased 180, led by captain Nisar Ali's 64 off 51 balls and Muhammad Safdar's 31, but needed seven runs from the last two deliveries with one wicket in hand. Niamat Ullah, unbeaten on 17 off eight balls, struck a six and then a four off the final two balls to seal the win at 180 for nine. India now face Bangladesh on Wednesday for the other place in Friday's final against Pakistan.",
  },
  {
    slug: "arjun-rathi-stuns-karan-singh-m25-bhubaneswar-2026",
    date: "2026-11-17",
    title: "Rathi stuns top seed Karan Singh as ten Indians reach second round in Bhubaneswar",
    body: "Arjun Rathi stunned top seed Karan Singh 6-7(2), 6-3, 6-4 in the first round of the ITF M25 in Bhubaneswar on Tuesday 17 November. Rathi lost the opening-set tiebreak before winning the next two sets to knock out the tournament's top seed. Qualifier Aashravya Mehra earned his maiden ATP point with a 6-0, 6-4 win over compatriot Svarmanyu Singh. Ten Indians advanced to the second round of the singles main draw at the Kalinga Stadium. The $30,000 tournament continues with the second round.",
  },
  {
    slug: "shami-traded-rajasthan-royals-curran-lucknow-2026",
    date: "2026-11-17",
    title: "Shami joins Rajasthan Royals in three-player trade as Curran moves to Lucknow",
    body: "Mohammed Shami has been traded from Lucknow Super Giants to Rajasthan Royals ahead of IPL 2027, in a three-player deal confirmed on Tuesday 17 November. Shami joins Rajasthan at a revised fee of Rs 8 crore, after Lucknow had acquired him for Rs 10 crore ahead of IPL 2026, a Rs 2 crore pay cut. Left-arm spinner M. Siddharth also moves from Lucknow to Rajasthan, at his existing fee of Rs 75 lakh. England all-rounder Sam Curran moves in the opposite direction to Lucknow, at his existing fee of Rs 2.4 crore. The trade was confirmed on the IPL retention deadline day, with the trading window open until 9 December ahead of the mini-auction on 16 December in Goa.",
  },
];

describe("v1.4.40 — three missed 17 Nov Desk stories seeded verbatim", () => {
  it("all three slugs are seeded in content.json with exact title/body, dated 2026-11-17", () => {
    for (const s of STORIES) {
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === s.slug);
      expect(a, `seeded article missing: ${s.slug}`).toBeDefined();
      expect(a.date).toBe("2026-11-17");
      expect(a.g).toBe("asian");
      expect(a.title).toBe(s.title);
      expect(a.body).toBe(s.body);
      // v1.4.11 pattern: paras carry the same sentences as the body —
      // no sentence dropped, none added.
      expect(a.paras.join(" ")).toBe(s.body);
      expect(a.paras).toHaveLength(3);
      // The approved drafts carry no dek; none was added. The News
      // page falls back to paras[0] (news.tsx:226).
      expect("dek" in a).toBe(false);
      // No credit line on the card.
      expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    }
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian); v1.4.107: +1 Desk story dated 2026-11-23 (ITTF U19 boys bronze); v1.4.103: +2 Desk stories dated 2026-11-23 (Wellington Test draw) and 2026-11-24 (Syed Modi preview); v1.4.48: +3 Desk stories dated 2026-11-18 (Lakshya Merkle, Blind Asia Cup semi, Bihar SMAT chase); v1.4.52: +2 Desk stories dated 2026-11-18 (Lakshya WTF qualification, Ramraj stuns Blichfeldt); v1.4.57: +6 Desk stories dated 2026-11-19; v1.4.59: +3 Desk stories dated 2026-11-20; v1.4.61: +2 Desk stories dated 2026-11-20; v1.4.70: +7 Desk stories dated 2026-11-20, +1 dated 2026-11-18 (Sonalben Patel), +1 dated 2026-10-11 (U17 women); v1.4.71: +3 Desk stories dated 2026-11-21 (Test day 3 Wellington, Satwik-Chirag lose Hong Kong Open SF, Hockey 2-2 Centenary Series); v1.4.74: +1 Desk story dated 2026-11-21 (Lakshya loses Hong Kong Open SF to Antonsen); v1.4.77: +4 Desk stories dated 2026-11-21 (Women's ACT South Korea 2-1, Anupama retains IBSF snooker title, Junior National badminton finals, Archery Asia Cup fifth); v1.4.81: +1 Desk story dated 2026-11-22 (Hockey Centenary Series 1-0); v1.4.83: +1 Desk story dated 2026-11-22 (Test day 4 Wellington, India declare 720/9); v1.4.87: +1 Desk story dated 2026-11-22 (Jamshed Alam four in four, Railways beat Saurashtra, SMAT round 5); v1.4.94: +3 Desk stories dated 2026-11-22 (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens); v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
  });

  it("Blind final: Durga Rao 61* (IANS brief score), never 62", () => {
    const a = CONTENT.ARTICLES.find(
      (x: any) => x.slug === "pakistan-beat-india-blind-t20-asia-cup-final-2026",
    );
    expect(a.body).toContain("T. Durga Rao unbeaten on 61");
    expect(a.body).not.toContain("62");
    for (const fact of [
      "beat defending champions India by one wicket off the final ball",
      "179 for six in 20 overs",
      "Nisar Ali's 64 off 51 balls",
      "needed seven runs from the last two deliveries",
      "Niamat Ullah, unbeaten on 17 off eight balls",
      "seal the win at 180 for nine",
      "India now face Bangladesh on Wednesday",
    ]) {
      expect(a.body).toContain(fact);
    }
  });

  it("Rathi: text exactly as drafted; ten Indians through, Mehra's maiden ATP point", () => {
    const a = CONTENT.ARTICLES.find(
      (x: any) => x.slug === "arjun-rathi-stuns-karan-singh-m25-bhubaneswar-2026",
    );
    for (const fact of [
      "Arjun Rathi stunned top seed Karan Singh 6-7(2), 6-3, 6-4",
      "lost the opening-set tiebreak",
      "Aashravya Mehra earned his maiden ATP point",
      "6-0, 6-4 win over compatriot Svarmanyu Singh",
      "Ten Indians advanced to the second round",
      "The $30,000 tournament continues with the second round",
    ]) {
      expect(a.body).toContain(fact);
    }
  });

  it("Shami: a separate story — the Dhoni draft is untouched and carries none of the trade names", () => {
    const a = CONTENT.ARTICLES.find(
      (x: any) => x.slug === "shami-traded-rajasthan-royals-curran-lucknow-2026",
    );
    for (const fact of [
      "Mohammed Shami has been traded from Lucknow Super Giants to Rajasthan Royals",
      "revised fee of Rs 8 crore",
      "Rs 10 crore ahead of IPL 2026, a Rs 2 crore pay cut",
      "M. Siddharth also moves from Lucknow to Rajasthan",
      "existing fee of Rs 75 lakh",
      "Sam Curran moves in the opposite direction to Lucknow",
      "existing fee of Rs 2.4 crore",
      "trading window open until 9 December",
      "mini-auction on 16 December in Goa",
    ]) {
      expect(a.body).toContain(fact);
    }
    // The Dhoni draft deliberately excluded these trades (v1.4.34) —
    // the Shami story was seeded separately, not merged into it.
    const dhoni = CONTENT.ARTICLES.find(
      (x: any) => x.slug === "ms-dhoni-retires-ipl-csk-team-mentor-2026",
    );
    for (const name of ["Shami", "Curran", "Siddharth", "Rajasthan Royals"]) {
      expect(dhoni.body).not.toContain(name);
    }
  });

  it("images resolve through the minimal branches (no new image files)", () => {
    const blind = ARTICLES.find((a) => a.slug === "pakistan-beat-india-blind-t20-asia-cup-final-2026")!;
    const rathi = ARTICLES.find((a) => a.slug === "arjun-rathi-stuns-karan-singh-m25-bhubaneswar-2026")!;
    const shami = ARTICLES.find((a) => a.slug === "shami-traded-rajasthan-royals-curran-lucknow-2026")!;
    // Neither the Blind nor the Shami story carries "cricket" in
    // slug/title, so the cricket branch matches the tournament
    // ("blind", checked: no other seeded slug/title contains it)
    // and the player name ("shami", checked likewise).
    expect(articleImage(blind)).toBe("/img/cricket.webp");
    expect(blind.img).toBe("/img/cricket.webp");
    expect(articleImage(shami)).toBe("/img/cricket.webp");
    expect(shami.img).toBe("/img/cricket.webp");
    // The Rathi story carries no "tennis" in slug/title, so the
    // existing tennis branch matches the player name ("rathi",
    // checked: no other seeded slug/title contains it). The photo
    // is the Montevideo Open 2021 WTA match shot — a women's photo
    // on a men's story, the same accepted caveat class as
    // cricket.webp / archery.webp on men's stories (PATCH_NOTES §18);
    // no men's tennis photo exists in the library.
    expect(articleImage(rathi)).toBe("/img/tennis-montevideo-2021.webp");
    expect(rathi.img).toBe("/img/tennis-montevideo-2021.webp");
    for (const img of ["/img/cricket.webp", "/img/tennis-montevideo-2021.webp"]) {
      expect(fs.existsSync(path.resolve(ROOT, `client/public${img}`))).toBe(true);
    }
  });

  it("all three stories are in the Desk window on 17 Nov 2026 and in the sitemap", () => {
    const today = new Date(2026, 10, 17, 12, 0, 0); // 17 Nov 2026, noon local
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const s of STORIES) {
      expect(storyWindow(s.date, today)).toBe("desk");
      expect(sitemap.get(`/news/${s.slug}`)).toBe("2026-11-17");
    }
  });
});
