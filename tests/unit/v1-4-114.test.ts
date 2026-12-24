/**
 * v1.4.114 — one approved Desk draft seeded verbatim (Aman approved
 * the Vaibhav Sooryavanshi draft, 24 Nov 2026):
 *  Vaibhav Sooryavanshi smashes 204 off 53 balls, the fastest double
 *  century in List A history — dated 2026-11-24. India A beat the UAE
 *  by seven wickets in the Asia Cup Rising Stars in Doha; Sooryavanshi
 *  hit 28 sixes at a strike rate of 384.90, reaching his double
 *  century off 52 balls. Model: the Priyansh Arya draft (v1.4.108) —
 *  16 sentences, verified only, no invented facts.
 * ARTICLES 111 → 112.
 *
 * Image: cricket.webp — the slug/title carry no "cricket", so the new
 * "sooryavanshi" branch joins the cricket branch in articleImage.
 * "sooryavanshi" appears in no other seeded slug/title (checked);
 * "uae" and "list-a" were rejected as keywords — both are unique now
 * but would collide with future UAE matches and List A stories.
 *
 * Kicker: "CRICKET" — the same "sooryavanshi" keyword joins the
 * cricket branch in sportLabelFor (home.tsx).
 *
 * Regression: no other story's image/kicker changes — the two India A
 * Rising Stars stories, the ITTF bronze story, the Priyansh story
 * and the 2nd Test preview all keep theirs.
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
  slug: "vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026",
  date: "2026-11-24",
  ref: "2026-11-24T12:00:00+05:30",
  title:
    "Vaibhav Sooryavanshi smashes 204 off 53 balls, the fastest double century in List A history",
  dek: "Fifteen-year-old Vaibhav Sooryavanshi hit a record 28 sixes in a 53-ball 204 as India A chased down 250 in 14.2 overs to beat the UAE by seven wickets in Doha and reach the Asia Cup Rising Stars semi-finals.",
  body: "Fifteen-year-old Vaibhav Sooryavanshi produced one of the most extraordinary innings in List A cricket, smashing 204 off just 53 balls as India A beat the United Arab Emirates by seven wickets in the Asia Cup Rising Stars in Doha on Tuesday. Chasing 250 in a must-win group match, India A reached 254 for three in only 14.2 overs, with 214 balls to spare, to seal their place in the semi-finals. Sooryavanshi struck 28 sixes and seven fours, meaning 196 of his 204 runs came in boundaries, and he batted at a strike rate of 384.90. He reached his century off 28 balls, his 150 off 40 and his double century off 52, the fastest hundred and the fastest double hundred in List A history. The century broke the previous List A record of 29 balls, held by Australia's Jake Fraser-McGurk since 2023. The 28 sixes were also the most hit by any batter in a List A innings. It was Sooryavanshi's second List A hundred, and he already held the record for the fastest List A fifty. He began the chase with two dot balls before exploding into life, taking Zahid Ali for three successive sixes and racing to a fifty off just 16 balls. India A reached 100 in only five overs, a List A record for the fastest team hundred, and Sooryavanshi was given a life on 76 when UAE wicketkeeper Aftab Alam missed a stumping chance. He made the reprieve count, hammering the next ball down the ground, and by the time he fell in the 13th over he had scored 204 of the 245 runs India A had made. He was dismissed aiming for one more six to finish the game, caught at long-off off UAE captain Basil Hameed with only five runs needed. Rinku Singh, unbeaten on 27, finished the chase with a six off Hameed, with Kumar Kushagra unbeaten on one at the other end. Earlier, the UAE had won the toss and chosen to bat, reaching 249 for eight in their 50 overs. Harpreet Singh Bhatia anchored their innings with 130 off 144 balls, including 12 fours and four sixes, while Hameed finished unbeaten on 36 off 36 balls. Arshad Khan was the pick of the India A bowlers with four for 43 in his 10 overs. The win completed a recovery for India A in Group B after their 48-run defeat to Pakistan Shaheens, following their 306-run crushing of Nepal in the tournament opener, and India A now join Sri Lanka A, Bangladesh A and Pakistan A in the semi-finals.",
  img: "/img/cricket.webp",
  sentences: 16,
};

describe("v1.4.114 — Vaibhav Sooryavanshi 204 Desk draft seeded verbatim", () => {
  it("the slug is seeded with exact title/dek/body, dated 24 Nov 2026", () => {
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
    // The seeded JSON matches the pinned text exactly.
    const raw = CONTENT.ARTICLES.find((x: any) => x.slug === STORY.slug);
    expect(raw).toBeDefined();
    expect(raw.title).toBe(STORY.title);
    expect(raw.body).toBe(STORY.body);
  });

  it("the story sits at content.json position 190, and eighty-sixth in the date-sorted ARTICLES", () => {
    // content.json keeps seed order: the Sooryavanshi story (24 Nov)
    // is appended after the U19 women preview.
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    expect(CONTENT.ARTICLES[220].slug).toBe(STORY.slug);
    // The exported ARTICLES is date-sorted descending (and includes
    // the two BLOGS analysis entries), so the newest stories lead.
    // Same-date stories keep seed order (stable sort): this one is
    // the fifth of the six 24 Nov stories (Syed Modi, Priyansh,
    // Finals, KIYG, then Sooryavanshi), so it sits sixty-sixth, after the
    // KIYG preview and ahead of the Usha story. v1.4.127: the Finals
    // and KIYG previews are dated 2026-11-24 (corrected from 7/9 Dec).
    expect(ARTICLES).toHaveLength(224); // v1.4.202: +1 -> 195 (193 seeded + 2 BLOGS analysis entries). // v1.4.196: +20 -> 194 (192 seeded + 2 BLOGS analysis entries). // v1.4.169: +16 → 131 (129 seeded + 2 BLOGS analysis entries). // v1.4.190: +43 -> 174 (172 seeded + 2 BLOGS analysis entries).
    // v1.4.169: the sixteen 1–2 Dec stories lead the date-sorted ARTICLES now (positions 1–16), so the stories below sit 16 places lower than before.
    // v1.4.190: the 43 new Desk stories (6–8 Dec) lead now, so the stories below sit 43 places lower than at v1.4.169.
    // v1.4.196: the 20 new Desk stories (9 Dec) lead now, so the stories below sit 20 places lower than at v1.4.190.
    expect(ARTICLES[109].slug).toBe(
      "new-zealand-vs-india-2nd-test-2026-preview-christchurch",
    ); // v1.4.109: 25 Nov. v1.4.169: now 60th — the sixteen 1–2 Dec stories lead, behind the 43 new 6–8 Dec stories. // v1.4.190 // v1.4.196: now 80th — the twenty 9 Dec stories lead. // v1.4.202: now 81st — the 11 Dec story leads.
    expect(ARTICLES[110].slug).toBe(
      "india-u19-women-england-u19-t20-series-2026-preview",
    ); // v1.4.110: 25 Nov, seeded after the 2nd Test.
    expect(ARTICLES[111].slug).toBe("syed-modi-international-2026-preview-lucknow"); // 24 Nov, seed order kept by the stable sort.
    expect(ARTICLES[112].slug).toBe(
      "priyansh-arya-181-highest-t20-score-indian-smat-2026",
    ); // 24 Nov.
    expect(ARTICLES[113].slug).toBe("bwf-world-tour-finals-2026-preview-hangzhou"); // v1.4.127: 24 Nov, not 7 Dec.
    expect(ARTICLES[114].slug).toBe(
      "khelo-india-youth-games-2026-preview-telangana",
    ); // v1.4.127: 24 Nov, not 9 Dec.
    expect(ARTICLES[115].slug).toBe(STORY.slug);
    expect(ARTICLES[116].slug).toBe("pt-usha-steps-aside-ioa-president-narang-three-way-race-2026"); // v1.4.120: 24 Nov, seeded last of the six 24 Nov stories.
    expect(ARTICLES[117].slug).toBe("india-new-zealand-draw-wellington-test-2026");
    expect(ARTICLES[118].slug).toBe(
      "india-u19-boys-bronze-ittf-world-youth-championships-2026",
    );
  });

  it("image resolves to cricket.webp via the new 'sooryavanshi' branch — and no other story changes", () => {
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect(articleImage(a)).toBe(STORY.img);
    expect(a.img).toBe(STORY.img);
    expect(fs.existsSync(path.join(ROOT, `client/public${STORY.img}`)), `${STORY.img} should exist`).toBe(true);
    // The branch is on the player's name, not "uae" or "list-a":
    // "sooryavanshi" appears in no other seeded slug/title.
    const others = ARTICLES.filter((x) => x.slug !== STORY.slug);
    for (const x of others) {
      expect((x.slug + " " + x.title).toLowerCase()).not.toContain(
        "sooryavanshi",
      );
    }
    // Regression: the neighbours keep their images.
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "india-a-crush-nepal-306-runs-rising-stars-2026")!,
      ),
    ).toBe("/img/cricket.webp");
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "india-a-lose-pakistan-shaheens-rising-stars-2026")!,
      ),
    ).toBe("/img/cricket.webp");
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "india-u19-boys-bronze-ittf-world-youth-championships-2026")!,
      ),
    ).toBe("/img/crowd.webp");
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "priyansh-arya-181-highest-t20-score-indian-smat-2026")!,
      ),
    ).toBe("/img/cricket.webp");
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "new-zealand-vs-india-2nd-test-2026-preview-christchurch")!,
      ),
    ).toBe("/img/cricket.webp");
    // The "sooryavanshi" keyword sits in the cricket branch in
    // articleImage (source-level pin, the way v1.4.107 pins it).
    // Note: "return IMG.cricket" also appears earlier in the function
    // (the "nicholls" branch), so the pin is on the cricket branch's
    // own condition line, not on the first return.
    const indexTs = fs.readFileSync(
      path.join(ROOT, "client/src/data/index.ts"),
      "utf8",
    );
    const fn = indexTs.slice(indexTs.indexOf("export const articleImage"));
    const cricketLine = fn
      .split("\n")
      .find((l) => l.includes('t.includes("cricket")'))!;
    expect(cricketLine).toContain('t.includes("sooryavanshi")');
    expect(cricketLine).toContain("return IMG.cricket");
  });

  it("the story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    expect(sitemap.get(`/news/${STORY.slug}`)).toBe(STORY.date);
  });

  it("the kicker says Cricket (the 'sooryavanshi' keyword) — and the neighbours keep theirs", () => {
    // The slug/title carry no "cricket", so sportLabelFor matches the
    // player's name in the cricket branch. "uae" and "list-a" were
    // rejected as keywords — both are unique now but would collide
    // with future UAE matches and List A stories.
    // (home.tsx imports leaflet, which breaks under vitest's node
    // environment, so the branch is pinned at source level, the way
    // v1.4.18/v1.4.22 pin home.tsx — and verified live in the smoke.)
    const home = fs.readFileSync(
      path.join(ROOT, "client/src/pages/home.tsx"),
      "utf8",
    );
    const fn = home.slice(home.indexOf("export function sportLabelFor"));
    expect(fn).toContain('t.includes("sooryavanshi")');
    expect(fn.indexOf('t.includes("sooryavanshi")')).toBeLessThan(
      fn.indexOf('return "Cricket"'),
    );
    // Keyword proxy, as in v1.4.29: the story carries "sooryavanshi"
    // and no earlier-branch keyword that would label it something else.
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect((a.slug + " " + a.title).toLowerCase()).toContain("sooryavanshi");
    expect((a.slug + " " + a.title).toLowerCase()).not.toContain("ittf");
    // The ITTF story keeps "Table Tennis" — its "ittf" branch sits
    // before the cricket branch — and the U19 Asia Cup final story
    // keeps "Cricket" via the existing "u19" keyword.
    const ittf = home.slice(home.indexOf('t.includes("ittf")'));
    expect(ittf.indexOf('return "Table Tennis"')).toBeLessThan(
      ittf.indexOf('return "Cricket"'),
    );
  });
});
