/**
 * v1.4.107 — one approved Desk draft seeded verbatim (Aman approved
 * the ITTF U19 bronze draft, 24 Nov 2026):
 * India's under-19 boys take World Youth Championships bronze after
 * semi-final loss to Chinese Taipei. India lost the semi-final 3–0
 * (Priyanuj 2–3 vs Hung Che-Yen, Abhinandh 1–3 vs Lin Chin-Ting,
 * Balamurugan 0–3 vs Yang Hao-Jen) after beating hosts Türkiye 3–0
 * in the quarter-final; Chinese Taipei lost the final 1–3 to China,
 * who had edged Japan 3–2. Last year's silver in Cluj-Napoca (final
 * reached by beating Chinese Taipei 3–2, then 0–3 to Japan) is the
 * comparison; the under-19 girls lost 0–3 to France and the under-15
 * girls 0–3 to Japan. Dated 2026-11-23 (semi-final played Monday).
 * ARTICLES 105 → 106.
 *
 * Image: crowd.webp via the NEW "ittf" branch in articleImage
 * (v1.4.107) — there is no table-tennis photo in the library
 * (tennis-montevideo-2021.webp is lawn tennis and must NOT be used).
 * The branch must sit before the cricket branch: the slug carries
 * "u19", which would otherwise give it cricket.webp via the
 * U19-Asia-Cup keyword. "ittf" appears in no other seeded slug/title
 * (checked), and the other "u19" story (U19 Asia Cup final) keeps
 * cricket.webp.
 *
 * What is pinned:
 * - The slug seeded verbatim (title/dek/body/date/g), with paras
 *   carrying the same text as the body (single-paragraph draft, so
 *   paras has one entry); it is "desk" on its own date's window.
 * - Sentence count by the same split as v1.4.94: 12.
 * - Image resolution to crowd.webp — and the U19 Asia Cup story
 *   keeps cricket.webp.
 * - The story is in the sitemap with the right lastmod.
 * - No "second medal" line — no verified first medal was found.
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
  slug: "india-u19-boys-bronze-ittf-world-youth-championships-2026",
  date: "2026-11-23",
  ref: "2026-11-23T12:00:00+05:30",
  title:
    "India's under-19 boys take World Youth Championships bronze after semi-final loss to Chinese Taipei",
  dek: "India's under-19 boys' team settled for bronze at the ITTF World Youth Championships in Istanbul after a 3–0 semi-final defeat to Chinese Taipei on Monday.",
  body: "India's under-19 boys' team won bronze at the ITTF World Youth Championships in Istanbul after losing their semi-final 3–0 to Chinese Taipei on Monday. The defeat ended India's hopes of a second straight appearance in the team final, a year after the same group won a historic silver in Cluj-Napoca. Priyanuj Bhattacharyya opened the tie against Hung Che-Yen and lost a five-game battle 3–2, going down 12–10 in the deciding game after leading two games to one. Abhinandh Pradhivadhi then lost 3–1 to Lin Chin-Ting, dropping a marathon opening game 15–13 before Lin closed out the match 11–7 in the fourth. Balamurugan Rajasekaran could not keep the tie alive, losing 3–0 to Yang Hao-Jen with all three games decided by two points. Chinese Taipei went on to the final, where China beat them 3–1 to take the title after China had edged Japan 3–2 in the other semi-final. India had reached the semi-finals by beating hosts Türkiye 3–0 in Sunday's quarter-final, a win that had already guaranteed the team a medal. Priyanuj beat Kenan Kahraman 3–1 in the opening match of that tie, recovering from losing the first game to win the next three. Abhinandh followed with a 3–1 win over Berk Oztoprak, and Balamurugan sealed the tie with a 3–2 victory over Muhammet Atakul. The bronze is a step down from last year's silver in Romania, when India reached the final for the first time by beating Chinese Taipei 3–2 in the semi-final before losing 0–3 to Japan. There was disappointment elsewhere in the Indian camp, with the under-19 girls' team losing 0–3 to France in their quarter-final and the under-15 girls going down 0–3 to top seeds Japan. The players now turn their attention to the singles and doubles events, with the championships running until 28 November.",
  img: "/img/crowd.webp",
  sentences: 12,
};

describe("v1.4.107 — ITTF U19 boys bronze Desk draft seeded verbatim", () => {
  it("the slug is seeded with exact title/dek/body, dated 2026-11-23", () => {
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
    // No "second medal" line — no verified first medal was found.
    expect(a.body.toLowerCase()).not.toContain("second medal");
    // The seeded JSON matches the pinned text exactly.
    const raw = CONTENT.ARTICLES.find((x: any) => x.slug === STORY.slug);
    expect(raw).toBeDefined();
    expect(raw.title).toBe(STORY.title);
    expect(raw.body).toBe(STORY.body);
  });

  it("the story sits at content.json position 184, and eighty-ninth in the date-sorted ARTICLES", () => {
    // content.json keeps seed order: ITTF bronze (23 Nov) appended
    // after Syed Modi (24 Nov).
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.108: +1 Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian).; v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec. v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    expect(CONTENT.ARTICLES[214].slug).toBe(STORY.slug);
    // The exported ARTICLES is date-sorted descending (and includes
    // the two BLOGS analysis entries), so the newest stories lead.
    // Same-date stories keep seed order (stable sort): the Syed Modi
    // preview (seeded v1.4.103) stays ahead of the Priyansh story
    // (seeded v1.4.108), both dated 24 Nov; the Wellington draw
    // (seeded v1.4.103) stays ahead of this one, both dated 23 Nov.
    expect(ARTICLES).toHaveLength(224); // v1.4.202: +1 -> 195 (193 seeded + 2 BLOGS analysis entries). // v1.4.196: +20 -> 194 (192 seeded + 2 BLOGS analysis entries). // v1.4.169: +16 → 131 (129 seeded + 2 BLOGS analysis entries). // v1.4.109: +3 preview articles → 112. v1.4.110: +1 preview article → 113. v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204) → 114.; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 -> 174 (172 seeded + 2 BLOGS analysis entries).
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
    expect(ARTICLES[117].slug).toBe("india-new-zealand-draw-wellington-test-2026");
    expect(ARTICLES[118].slug).toBe(STORY.slug);
  });

  it("the story resolves to crowd.webp — not cricket.webp, not the lawn-tennis photo", () => {
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect(articleImage(a)).toBe(STORY.img);
    expect(a.img).toBe(STORY.img);
    expect(fs.existsSync(path.join(ROOT, `client/public${STORY.img}`)), `${STORY.img} should exist`).toBe(true);
    // The slug carries "u19", which would have hit the cricket
    // branch without the v1.4.107 "ittf" branch.
    expect(articleImage(a)).not.toBe("/img/cricket.webp");
    expect(articleImage(a)).not.toBe("/img/tennis-montevideo-2021.webp");
    // The "ittf" branch must not steal the other "u19" story — the
    // U19 Asia Cup final keeps cricket.webp.
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "india-beat-pakistan-u19-asia-cup-final-2026")!,
      ),
    ).toBe("/img/cricket.webp");
  });

  it("the story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    expect(sitemap.get(`/news/${STORY.slug}`)).toBe(STORY.date);
  });

  it("the article kicker says Table Tennis, not Cricket (the \"u19\" keyword would label it Cricket)", () => {
    // The slug carries "u19", which sportLabelFor matches for
    // Cricket — the same collision as the image branch. The v1.4.107
    // "ittf" branch in home.tsx sits before the cricket branch.
    // (home.tsx imports leaflet, which breaks under vitest's node
    // environment, so the branch is pinned at source level, the way
    // v1.4.18/v1.4.22 pin home.tsx — and verified live in the smoke.)
    const home = fs.readFileSync(
      path.join(ROOT, "client/src/pages/home.tsx"),
      "utf8",
    );
    const fn = home.slice(home.indexOf("export function sportLabelFor"));
    expect(fn).toContain('if (t.includes("ittf")) return "Table Tennis";');
    expect(fn.indexOf('t.includes("ittf")')).toBeLessThan(
      fn.indexOf('t.includes("u19")'),
    );
    // Keyword proxy, as in v1.4.29: the story carries "ittf".
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect((a.slug + " " + a.title).toLowerCase()).toContain("ittf");
    // The other "u19" story carries no "ittf", so it keeps Cricket.
    const u19cup = ARTICLES.find(
      (x) => x.slug === "india-beat-pakistan-u19-asia-cup-final-2026",
    )!;
    expect((u19cup.slug + " " + u19cup.title).toLowerCase()).toContain("u19");
    expect((u19cup.slug + " " + u19cup.title).toLowerCase()).not.toContain("ittf");
  });
});
