/**
 * v1.4.103 — two approved Desk drafts seeded verbatim (Aman approved
 * both, 23 Nov 2026 ~13:31 SGT, "Approve both"; proactive drafts,
 * verified ~13:00 SGT):
 * 1. Wellington Test draw: Mitchell and Phillips bat New Zealand to a
 *    draw as India's record 720 sets up a near-miss in Wellington.
 *    NZ 239/5 (Mitchell 49*, Phillips 26*), 120 overs, 75 on the
 *    final day; India 720/9 declared, highest Test total on NZ soil.
 *    Rahul 136, Pant 128 (both complete SENA-set hundreds); Gill 98.
 *    Draw: 4 WTC points each — India 4th on 50%, NZ 3rd on 66.66%;
 *    second draw in succession, first time in 11 years; no Test win
 *    in New Zealand since 2009 (17 years). 2nd Test starts Friday.
 *    Dated 2026-11-23.
 * 2. Syed Modi International preview: Sindhu out, Prannoy leads
 *    India's challenge as the Syed Modi International opens in
 *    Lucknow. Super 300, 24–29 Nov, $250,000; Sindhu (2024 champion)
 *    withdrawn; Tanvi Sharma 2nd seed, Unnati Hooda 3rd; Gunji top
 *    seed; Prannoy 3rd seed behind Teh and Lee Zii Jia; Lakshya
 *    absent (Hangzhou Finals 9–13 Dec); Treesa/Gayatri defend the
 *    women's doubles crown. Play begins 9am IST Tuesday.
 *    Dated 2026-11-24. ARTICLES 103 → 105.
 *
 * Images: cricket.webp via the existing "wellington" branch; the
 * Syed Modi preview via the NEW "syed-modi" branch in articleImage
 * (v1.4.103) — without it the "sindhu" keyword in its title would
 * have given it badminton.webp, the Sindhu photo, on a story whose
 * point is her absence. It takes the neutral rally shot instead.
 * The "syed-modi" keyword is collision-checked: bare "syed" would
 * hit the Syed Mushtaq Ali Trophy stories, which keep cricket.webp.
 *
 * What is pinned:
 * - Each slug seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph drafts, so
 *   paras has one entry); each is "desk" on its own date's window.
 * - Sentence counts by the same split as v1.4.94: 13 / 15. The
 *   Syed Modi draft is truly 10 sentences — the split counts 15
 *   because the initials P. V., H. S. and S. each end in a period
 *   followed by a space. Both are under the 15–20 range from the
 *   20 Nov 2026 length rule, not padded: the drafted material only.
 * - Image resolution for both — and the older stories keep theirs.
 * - Each story is in the sitemap with the right lastmod.
 * - The Syed Modi story never resolves to badminton.webp.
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

const STORIES = [
  {
    slug: "india-new-zealand-draw-wellington-test-2026",
    date: "2026-11-23",
    ref: "2026-11-23T12:00:00+05:30",
    title: "Mitchell and Phillips bat New Zealand to a draw as India's record 720 sets up a near-miss in Wellington",
    dek: "New Zealand finished on 239 for 5 after batting out the final day at the Basin Reserve, denying India a first Test win in New Zealand since 2009.",
    body: "India's bid for a first Test win in New Zealand since 2009 ended in a draw at the Basin Reserve in Wellington on Monday, as the hosts batted out the final day to finish on 239 for 5. New Zealand resumed on 119 for 2, still 233 runs behind, and lost both overnight batters in the morning session, Devon Conway for 65 to Washington Sundar and Rachin Ravindra for 37 to Prasidh Krishna. At lunch the hosts were 157 for 4, still 195 short of making India bat again, with India needing six more wickets. Only one wicket fell after the break, and Daryl Mitchell and Glenn Phillips then shut the door, batting through the afternoon until the players shook hands at the start of the final hour. New Zealand faced 120 overs in the second innings, 75 of them on the final day, to save a match India had dominated since the first morning. India had bowled the hosts out for 368 in the first innings, with Jasprit Bumrah taking four for 92 and captain Tom Latham falling to Bumrah's second ball of the match to complete a pair. Henry Nicholls, unbeaten on 175, and Phillips, who made 118, had lifted New Zealand from 70 for 5 to 368. India replied with 720 for 9 declared, the highest Test total ever made on New Zealand soil and the third-highest in India's Test history. KL Rahul made 136 and Rishabh Pant 128, each completing Test hundreds in all four SENA countries — Rahul the first Indian opener to do it, Pant the first Indian wicketkeeper and only the sixth Indian batter overall. Shubman Gill fell two short of a hundred on 98, while Yashasvi Jaiswal made 85, Devdutt Padikkal 80 and Dhruv Jurel 78, and nightwatchman Anshul Kamboj chipped in with 38 on debut. The draw gives each side four World Test Championship points, leaving India fourth on exactly 50 percent and New Zealand third on 66.66, with Australia moving up to second. It was India's second draw in succession in this championship cycle, the first time that has happened in 11 years, and the wait for a Test win in New Zealand now stretches to 17 years. The second Test starts on Friday, with India still chasing the win that would keep their final hopes alive.",
    img: "/img/cricket.webp",
    sentences: 13,
  },
  {
    slug: "syed-modi-international-2026-preview-lucknow",
    date: "2026-11-24",
    ref: "2026-11-24T12:00:00+05:30",
    title: "Sindhu out, Prannoy leads India's challenge as the Syed Modi International opens in Lucknow",
    dek: "The Super 300 event runs from Tuesday at the UP Badminton Academy, with Tanvi Sharma and Unnati Hooda leading the women's singles and Treesa and Gayatri defending their doubles crown.",
    body: "The Syed Modi India International opens in Lucknow on Tuesday, and India go into their home Super 300 without their biggest star. P. V. Sindhu, the 2024 women's singles champion and two-time Olympic medallist, has withdrawn from the tournament at the UP Badminton Academy, which runs from 24 to 29 November with a prize purse of 250,000 US dollars. Her absence leaves the women's singles to the next generation, led by second seed Tanvi Sharma and third seed Unnati Hooda. Japan's Riko Gunji is the top seed in the women's singles, while Ashmita Chaliha, Devika Sihag and Isharani Baruah are also seeded. In the men's singles, H. S. Prannoy is India's biggest hope as the third seed, behind Singapore's top seed Jason Teh and Malaysia's Lee Zii Jia. France's Arnaud Merklé, whom Lakshya Sen beat in the opening round in Hong Kong last week, is also in the field, along with Indonesia's Richie Duta Richardo and Malaysia's Justin Hoh. Lakshya himself is not in Lucknow, having secured his place at the World Tour Finals in Hangzhou from 9 to 13 December. Behind Prannoy, the home crowd has plenty to follow, with Kiran George, Mithun Manjunath, Tharun Mannepalli, Tushar Suveer, Saneeth Dayanand and S. Sankar Muthusamy all in the draw. India's strongest title contenders may be in the women's doubles, where defending champions Treesa Jolly and Gayatri Gopichand return to the event they won last year. Play begins at 9am IST on Tuesday at the UP Badminton Academy.",
    img: "/img/badminton-rally.webp",
    sentences: 15,
  },
];

describe("v1.4.103 — two approved Desk drafts seeded verbatim", () => {
  it.each(STORIES)("the slug $slug is seeded with exact title/dek/body, dated $date", (ONE) => {
    const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
    expect(a, `seeded article missing: ${ONE.slug}`).toBeDefined();
    expect(a.date).toBe(ONE.date);
    expect(a.g).toBe("asian");
    expect(a.title).toBe(ONE.title);
    expect(a.dek).toBe(ONE.dek);
    expect(a.body).toBe(ONE.body);
    // v1.4.11 pattern: paras carry the same sentences as the body —
    // no sentence dropped, none added. Single-paragraph draft, so
    // paras has exactly one entry.
    expect(a.paras.join(" ")).toBe(ONE.body);
    expect(a.paras).toHaveLength(1);
    expect(ONE.body.split(/(?<=[.!?])\s+/).filter(Boolean)).toHaveLength(ONE.sentences);
    // In the Desk window on its own date.
    expect(storyWindow(a.date, new Date(ONE.ref))).toBe("desk");
    // No credit line on the card.
    expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
    // The seeded JSON matches the pinned text exactly.
    const raw = CONTENT.ARTICLES.find((x: any) => x.slug === ONE.slug);
    expect(raw).toBeDefined();
    expect(raw.title).toBe(ONE.title);
    expect(raw.body).toBe(ONE.body);
  });

  it("the two stories sit at content.json positions 183–184, and eighty-third and eighty-ninth in the date-sorted ARTICLES", () => {
    // content.json keeps seed order: Wellington (23 Nov) appended
    // before Syed Modi (24 Nov).
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian).; v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    expect(CONTENT.ARTICLES[212].slug).toBe("india-new-zealand-draw-wellington-test-2026");
    expect(CONTENT.ARTICLES[213].slug).toBe("syed-modi-international-2026-preview-lucknow");
    // The exported ARTICLES is date-sorted descending (and includes
    // the two BLOGS analysis entries), so the newest stories lead.
    expect(ARTICLES).toHaveLength(224); // v1.4.202: +1 -> 195 (193 seeded + 2 BLOGS analysis entries). // v1.4.196: +20 -> 194 (192 seeded + 2 BLOGS analysis entries). // v1.4.169: +16 → 131 (129 seeded + 2 BLOGS analysis entries). // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181). v1.4.109: +3 preview articles → 112. v1.4.110: +1 preview article → 113. v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204) → 114.; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 -> 174 (172 seeded + 2 BLOGS analysis entries).
    // v1.4.169: the sixteen 1–2 Dec stories lead the date-sorted ARTICLES now (positions 1–16), so the stories below sit 16 places lower than before.
    // v1.4.190: the 43 new Desk stories (6–8 Dec) lead now, so the stories below sit 43 places lower than at v1.4.169.
    // v1.4.196: the 20 new Desk stories (9 Dec) lead now, so the stories below sit 20 places lower than at v1.4.190.
    expect(ARTICLES[109].slug).toBe("new-zealand-vs-india-2nd-test-2026-preview-christchurch"); // v1.4.109: 25 Nov. v1.4.169: now 60th — the sixteen 1–2 Dec stories lead, behind the 43 new 6–8 Dec stories. // v1.4.190 // v1.4.196: now 80th — the twenty 9 Dec stories lead. // v1.4.202: now 81st — the 11 Dec story leads.
    expect(ARTICLES[110].slug).toBe("india-u19-women-england-u19-t20-series-2026-preview"); // v1.4.110: 25 Nov, seeded after the 2nd Test.
    expect(ARTICLES[111].slug).toBe("syed-modi-international-2026-preview-lucknow"); // 24 Nov, seed order kept by the stable sort.
    expect(ARTICLES[112].slug).toBe("priyansh-arya-181-highest-t20-score-indian-smat-2026"); // 24 Nov.
    expect(ARTICLES[113].slug).toBe("bwf-world-tour-finals-2026-preview-hangzhou"); // v1.4.127: 24 Nov, not 7 Dec.
    expect(ARTICLES[114].slug).toBe("khelo-india-youth-games-2026-preview-telangana"); // v1.4.127: 24 Nov, not 9 Dec.
    expect(ARTICLES[115].slug).toBe("vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026"); // v1.4.114: 24 Nov, seeded after the KIYG preview.
    expect(ARTICLES[116].slug).toBe("pt-usha-steps-aside-ioa-president-narang-three-way-race-2026"); // v1.4.120: 24 Nov, seeded last of the six 24 Nov stories.
    expect(ARTICLES[117].slug).toBe("india-new-zealand-draw-wellington-test-2026"); // 23 Nov.
    expect(ARTICLES[118].slug).toBe("india-u19-boys-bronze-ittf-world-youth-championships-2026"); // 23 Nov.
  });

  it("images resolve as specified — and the older stories keep theirs", () => {
    for (const ONE of STORIES) {
      const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
      expect(articleImage(a)).toBe(ONE.img);
      expect(a.img).toBe(ONE.img);
      expect(fs.existsSync(path.join(ROOT, `client/public${ONE.img}`)), `${ONE.img} should exist`).toBe(true);
    }
    expect(
      articleImage(ARTICLES.find((x) => x.slug === "india-declare-720-9-wellington-day-4-pant-sena-2026")!),
    ).toBe("/img/cricket.webp");
    expect(
      articleImage(ARTICLES.find((x) => x.slug === "india-win-hockey-centenary-series-new-zealand-2026")!),
    ).toBe("/img/hockey.webp");
    expect(
      articleImage(ARTICLES.find((x) => x.slug === "abhay-singh-akanksha-salunkhe-national-squash-champions-2026")!),
    ).toBe("/img/real-abhay-singh.webp");
    // The "syed-modi" branch must not steal the Syed Mushtaq Ali
    // Trophy stories — bare "syed" would have collided with them.
    expect(
      articleImage(ARTICLES.find((x) => x.slug === "sayan-ghosh-4-28-karnataka-smat-2026")!),
    ).toBe("/img/cricket.webp");
  });

  it("each story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const ONE of STORIES) {
      expect(sitemap.get(`/news/${ONE.slug}`)).toBe(ONE.date);
    }
  });

  it("the Syed Modi preview never resolves to the Sindhu photo", () => {
    const a = ARTICLES.find((x) => x.slug === "syed-modi-international-2026-preview-lucknow")!;
    // The title carries "sindhu" (her withdrawal is the story), so
    // without the v1.4.103 branch this would have been badminton.webp.
    expect(a.title).toContain("Sindhu out");
    expect(a.body).toContain("has withdrawn from the tournament");
    expect(articleImage(a)).not.toBe("/img/badminton.webp");
    expect(articleImage(a)).toBe("/img/badminton-rally.webp");
  });
});
