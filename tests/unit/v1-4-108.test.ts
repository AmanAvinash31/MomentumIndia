/**
 * v1.4.108 — one approved Desk draft seeded verbatim (Aman approved
 * the Priyansh Arya draft, 24 Nov 2026):
 * Delhi captain Priyansh Arya hit 181 off 68 balls against Tamil
 * Nadu in the Syed Mushtaq Ali Trophy in Indore — 19 sixes, the
 * highest individual T20 score by an Indian and the second-highest
 * in men's T20 history, behind Lhuan-dre Pretorius's unbeaten 188.
 * He passed Chris Gayle's 175 not out, Tilak Varma's 151 (previous
 * SMAT best) and KL Rahul's 152 not out (previous highest by an
 * Indian). Delhi finished on 275 for five; Tamil Nadu were set 276
 * to win. Dated 2026-11-24 (match played Tuesday).
 * ARTICLES 106 → 107.
 *
 * Image: cricket.webp via the existing "smat" branch in articleImage
 * (the slug carries "smat"; the branch already maps it to
 * cricket.webp — no new branch needed, verified by the test below).
 *
 * Kicker: the slug carries no "cricket"/"mushtaq"/"u19"/"ranji", so
 * sportLabelFor returned null and the kicker would have fallen back
 * to "Momentum India Desk". A new "smat" keyword joins the cricket
 * branch in home.tsx (v1.4.108) — checked: the five other seeded
 * slugs containing "smat" are all SMAT cricket stories, so nothing
 * else changes. The kicker now reads "CRICKET · 24 NOV 2026"
 * (verified live in the smoke).
 *
 * What is pinned:
 * - The slug seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph draft, so
 *   paras has one entry); it is "desk" on its own date's window.
 * - Sentence count by the same split as v1.4.94/v1.4.107: 16 — the
 *   draft is 15 sentences; the naive split counts one extra at the
 *   "R." initial in "R. Silambarasan".
 * - Image resolution to cricket.webp.
 * - The story is in the sitemap with the right lastmod.
 * - No result — the draft states Tamil Nadu's target (276), not a
 *   result; the chase was still under way at draft time.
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

const STORY = {
  slug: "priyansh-arya-181-highest-t20-score-indian-smat-2026",
  date: "2026-11-24",
  ref: "2026-11-24T12:00:00+05:30",
  title:
    "Priyansh Arya smashes 181 off 68 balls, the highest T20 score by an Indian",
  dek: "Delhi captain Priyansh Arya hit 19 sixes in a record 181 off 68 balls against Tamil Nadu in Indore on Tuesday, the highest individual T20 score by an Indian and the second-highest in men's T20 history.",
  body: "Delhi captain Priyansh Arya rewrote the record books with a breathtaking 181 off 68 balls against Tamil Nadu in the Syed Mushtaq Ali Trophy in Indore on Tuesday. The left-hander's innings, studded with 19 sixes and seven fours, is the highest individual T20 score by an Indian and the second-highest in men's T20 history. Only South Africa's Lhuan-dre Pretorius, who made an unbeaten 188 for Titans against Knights in the CSA Pro20 Cup last month, has scored more in a men's T20 innings. Arya went past Chris Gayle's 175 not out, a record that had stood for close to 13 years, with a four and a six off successive balls from M Siddharth in the 19th over, before the left-arm spinner struck back to end the innings. He was caught by Rithik Easwaran for 181, seven runs short of Pretorius's world record. The 19 sixes equalled the most hit in a men's T20 innings, alongside New Zealand's Finn Allen, and passed Estonia's Sahil Chauhan, who had struck 18. In the tournament's own record books, Arya passed Tilak Varma's 151, the previous best score in the Syed Mushtaq Ali Trophy, and KL Rahul's 152 not out, the previous highest T20 score by an Indian. Sent in to bat after Tamil Nadu won the toss at the Daly College Ground, Delhi lost Yash Dhull for eight in the third over before Arya took charge. He raced to his fifty off just 18 balls and his hundred off 36, reaching three figures with a straight six off Shahrukh Khan. Arya plundered 22 runs apiece off pacer R. Silambarasan and left-arm spinner Sai Kishore in the fourth and fifth overs, and Delhi reached 94 for one at the end of the PowerPlay, with Arya on 78 off 26 balls. He was dropped on 148, when Amith Sathvik put down a chance at long-off off Silambarasan, and he made Tamil Nadu pay. Delhi finished on 275 for five, the joint third-highest total in the tournament's history, with Anuj Rawat unbeaten on 29 and Himmat Singh making 10 off two balls. The innings also made Arya the leading run-scorer of this season's tournament, with 362 runs in six innings at a strike rate of 204.52. Tamil Nadu were set 276 to win the Group B clash, with Delhi second in the group on 12 points heading into the sixth round. The 25-year-old, who opens for Punjab Kings in the Indian Premier League, has now scored three T20 centuries.",
  img: "/img/cricket.webp",
  sentences: 16,
};

describe("v1.4.108 — Priyansh Arya 181 Desk draft seeded verbatim", () => {
  it("the slug is seeded with exact title/dek/body, dated 2026-11-24", () => {
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect(a, `seeded article missing: ${STORY.slug}`).toBeDefined();
    expect(a.date).toBe(STORY.date);
    expect(a.g).toBe("asian");
    expect(a.title).toBe(STORY.title);
    expect(a.dek).toBe(STORY.dek);
    expect(a.body).toBe(STORY.body);
    // v1.4.11 pattern: paras carry the same sentences as the body —
    // no sentence dropped, none added. Single-paragraph draft, so
    // paras has exactly one entry.
    expect(a.paras.join(" ")).toBe(STORY.body);
    expect(a.paras).toHaveLength(1);
    expect(STORY.body.split(/(?<=[.!?])\s+/).filter(Boolean)).toHaveLength(
      STORY.sentences,
    );
    // In the Desk window on its own date.
    expect(storyWindow(a.date, new Date(STORY.ref))).toBe("desk");
    // No credit line on the card.
    expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    // No result — the draft states Tamil Nadu's target (276), not a
    // result; the chase was still under way at draft time.
    expect(a.body.toLowerCase()).not.toContain("won by");
    expect(a.body.toLowerCase()).not.toContain("chased down");
    expect(a.body).toContain("Tamil Nadu were set 276 to win");
    expect(a.body.endsWith("three T20 centuries.")).toBe(true);
    // The seeded JSON matches the pinned text exactly.
    const raw = CONTENT.ARTICLES.find((x: any) => x.slug === STORY.slug);
    expect(raw).toBeDefined();
    expect(raw.title).toBe(STORY.title);
    expect(raw.body).toBe(STORY.body);
  });

  it("the story sits at content.json position 185, and eighty-third in the date-sorted ARTICLES", () => {
    // content.json keeps seed order: Priyansh (24 Nov) appended
    // after the ITTF bronze (23 Nov).
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.109: +3 preview articles → 110. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    expect(CONTENT.ARTICLES[215].slug).toBe(STORY.slug);
    // The exported ARTICLES is date-sorted descending (and includes
    // the two BLOGS analysis entries), so the newest stories lead.
    // Same-date stories keep seed order (stable sort): the Syed Modi
    // preview (seeded v1.4.103) stays ahead of this one, both dated
    // 24 Nov; the Wellington draw (23 Nov) stays ahead of the ITTF
    // bronze (23 Nov).
    expect(ARTICLES).toHaveLength(224); // v1.4.202: +1 -> 195 (193 seeded + 2 BLOGS analysis entries). // v1.4.196: +20 -> 194 (192 seeded + 2 BLOGS analysis entries). // v1.4.169: +16 → 131 (129 seeded + 2 BLOGS analysis entries). // v1.4.109: +3 preview articles → 112. v1.4.110: +1 preview article → 113. v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204) → 114.; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 -> 174 (172 seeded + 2 BLOGS analysis entries).
    // v1.4.169: the sixteen 1–2 Dec stories lead the date-sorted ARTICLES now (positions 1–16), so the stories below sit 16 places lower than before.
    // v1.4.190: the 43 new Desk stories (6–8 Dec) lead now, so the stories below sit 43 places lower than at v1.4.169.
    // v1.4.196: the 20 new Desk stories (9 Dec) lead now, so the stories below sit 20 places lower than at v1.4.190.
    expect(ARTICLES[109].slug).toBe("new-zealand-vs-india-2nd-test-2026-preview-christchurch"); // v1.4.109: 25 Nov. v1.4.169: now 60th — the sixteen 1–2 Dec stories lead, behind the 43 new 6–8 Dec stories. // v1.4.190 // v1.4.196: now 80th — the twenty 9 Dec stories lead. // v1.4.202: now 81st — the 11 Dec story leads.
    expect(ARTICLES[110].slug).toBe("india-u19-women-england-u19-t20-series-2026-preview"); // v1.4.110: 25 Nov, seeded after the 2nd Test.
    expect(ARTICLES[111].slug).toBe("syed-modi-international-2026-preview-lucknow"); // 24 Nov, seed order kept by the stable sort.
    expect(ARTICLES[112].slug).toBe(STORY.slug); // 24 Nov, seeded after the Syed Modi preview.
    expect(ARTICLES[113].slug).toBe("bwf-world-tour-finals-2026-preview-hangzhou"); // v1.4.127: 24 Nov, not 7 Dec.
    expect(ARTICLES[114].slug).toBe("khelo-india-youth-games-2026-preview-telangana"); // v1.4.127: 24 Nov, not 9 Dec.
    expect(ARTICLES[115].slug).toBe("vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026"); // v1.4.114: 24 Nov, seeded after the KIYG preview.
    expect(ARTICLES[116].slug).toBe("pt-usha-steps-aside-ioa-president-narang-three-way-race-2026"); // v1.4.120: 24 Nov, seeded last of the six 24 Nov stories.
    expect(ARTICLES[117].slug).toBe("india-new-zealand-draw-wellington-test-2026"); // 23 Nov.
    expect(ARTICLES[118].slug).toBe("india-u19-boys-bronze-ittf-world-youth-championships-2026"); // 23 Nov.
  });

  it("the story resolves to cricket.webp via the existing 'smat' branch", () => {
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect(articleImage(a)).toBe(STORY.img);
    expect(a.img).toBe(STORY.img);
    expect(fs.existsSync(path.join(ROOT, `client/public${STORY.img}`)), `${STORY.img} should exist`).toBe(true);
    // The "smat" branch must not steal anything else — the other
    // five "smat" stories are all SMAT cricket and keep cricket.webp.
    for (const slug of [
      "sayan-ghosh-4-28-karnataka-smat-2026",
      "patidar-135-madhya-pradesh-smat-round-2-2026",
      "bihar-record-chase-beat-delhi-smat-2026",
      "smat-round-4-wrap-unadkat-hat-trick-2026",
      "jamshed-alam-four-in-four-railways-smat-round-5-2026",
    ]) {
      expect(
        articleImage(ARTICLES.find((x) => x.slug === slug)!),
      ).toBe("/img/cricket.webp");
    }
  });

  it("the story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    expect(sitemap.get(`/news/${STORY.slug}`)).toBe(STORY.date);
  });

  it("the article kicker says Cricket, not Momentum India Desk (the 'smat' keyword)", () => {
    // The slug carries no "cricket"/"mushtaq"/"u19"/"ranji", so
    // sportLabelFor returned null and the kicker fell back to
    // "Momentum India Desk". The v1.4.108 "smat" keyword joins the
    // cricket branch in home.tsx.
    // (home.tsx imports leaflet, which breaks under vitest's node
    // environment, so the branch is pinned at source level, the way
    // v1.4.18/v1.4.22 pin home.tsx — and verified live in the smoke.)
    const home = fs.readFileSync(
      path.join(ROOT, "client/src/pages/home.tsx"),
      "utf8",
    );
    const fn = home.slice(home.indexOf("export function sportLabelFor"));
    expect(fn).toContain('t.includes("smat")');
    expect(fn.indexOf('t.includes("smat")')).toBeLessThan(
      fn.indexOf('return "Cricket"'),
    );
    // Keyword proxy, as in v1.4.29: the story carries "smat" and no
    // earlier-branch keyword that would label it something else.
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect((a.slug + " " + a.title).toLowerCase()).toContain("smat");
    expect((a.slug + " " + a.title).toLowerCase()).not.toContain("ittf");
  });
});
