/**
 * v1.4.110 — one approved preview article seeded (India U19 Women vs
 * England, five-match T20 series, 24 Nov 2026):
 *  Bhavika Ahire leads India U19 women into five-match T20 series
 *  against England — dated 2026-11-25. The Muthoot FinCorp T20
 *  series runs 26 Nov–6 Dec in Vadodara and Surat, as both sides
 *  build towards the ICC Under-19 Women's T20 World Cup in
 *  January 2027. Model: the Syed Modi preview (v1.4.103) — 12
 *  sentences, preview facts only, verified only.
 * ARTICLES 110 → 111.
 *
 * Image: cricket.webp — the slug carries "u19", which sits in the
 * cricket branch of articleImage (the "ittf" branch sits before it,
 * so the ITTF World Youth Championships bronze story keeps
 * crowd.webp). No new branch needed.
 *
 * Kicker: "CRICKET" — "u19" sits in the cricket branch of
 * sportLabelFor in home.tsx (the "ittf" branch sits before it, so
 * the ITTF story keeps "Table Tennis").
 *
 * Guardrails: venue is city-only (Vadodara / Surat) — no ground
 * names invented; no "defending champions" line (India's U19 World
 * Cup record was not re-verified); times are IST as published by
 * BCCI; England's squad was not verified — no England player is
 * named anywhere. The 15-member India squad is reference only —
 * only Ahire (captain) and Tagde (vice-captain) are named in the
 * body.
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
  slug: "india-u19-women-england-u19-t20-series-2026-preview",
  date: "2026-11-25",
  ref: "2026-11-25T12:00:00+05:30",
  title:
    "Bhavika Ahire leads India U19 women into five-match T20 series against England",
  dek: "The Muthoot FinCorp T20 series runs from 26 November to 6 December in Vadodara and Surat, as both sides build towards the ICC Under-19 Women's T20 World Cup in January 2027.",
  body: "India's Under-19 women host England Under-19 in a five-match T20 series from Thursday, 26 November to Sunday, 6 December. The Muthoot FinCorp T20 series will be played in Vadodara and Surat, with the first two matches in Vadodara and the remaining three in Surat. The BCCI Women's Selection Committee has named a 15-member India squad for the series, with Bhavika Ahire as captain and Anaadi Tagde as vice-captain. Ahire, a wicketkeeper, leads a young group that will be tested across five matches in eleven days. The series is preparation for the ICC Under-19 Women's T20 World Cup in January 2027, for which both sides are building their combinations. The opening match is on Thursday, 26 November at 6pm IST in Vadodara. The second match follows on Saturday, 28 November at 1pm IST, again in Vadodara. The teams then move to Surat for the third match on Tuesday, 1 December at 6pm IST. The fourth match is on Thursday, 3 December at 6pm IST in Surat. The series concludes with the fifth match on Sunday, 6 December at 1pm IST in Surat. With two venues, two start times and five matches in eleven days, the series gives India's young side a full workout before the World Cup build-up sharpens. England arrive as fellow World Cup preparers, making this a meeting of two sides with the same January target in mind.",
  img: "/img/cricket.webp",
  sentences: 12,
};

// The other 13 members of the 15-member India squad (BCCI, verbatim
// order). Reference only — only the captain and vice-captain are
// named in the body, so none of these may appear in it.
const SQUAD_REST = [
  "Ira Jadhav",
  "Nidhi Mahto",
  "Purva Siwach",
  "Mehek Narwase",
  "Maitri Maniar",
  "Ishwari Awsare",
  "Deeya Yadav",
  "Shreya S Chawan",
  "Samaira Raghav",
  "Kumari Palak",
  "Uma Kashvi",
  "Achsah Parmar",
  "Palak Singh",
];

describe("v1.4.110 — India U19 Women vs England preview seeded verbatim", () => {
  it("the slug is seeded with exact title/dek/body, dated 25 Nov 2026", () => {
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect(a, `seeded article missing: ${STORY.slug}`).toBeDefined();
    expect(a.date).toBe(STORY.date);
    expect(a.g).toBe("asian");
    expect(a.title).toBe(STORY.title);
    expect(a.dek).toBe(STORY.dek);
    expect(a.body).toBe(STORY.body);
    // v1.4.11 pattern: paras carry the same sentences as the body —
    // no sentence dropped, none added. Single-paragraph preview, so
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

  it("the story sits at content.json position 189, and eighty-first in the date-sorted ARTICLES, right after the other 25 Nov story", () => {
    // content.json keeps seed order: the U19 women preview (25 Nov)
    // is appended after the KIYG preview.
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. //v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    expect(CONTENT.ARTICLES[219].slug).toBe(STORY.slug);
    // The exported ARTICLES is date-sorted descending (and includes
    // the two BLOGS analysis entries), so the newest stories lead:
    // the two 25 Nov previews in seed order — the 2nd Test first,
    // the U19 women preview second — then the six 24 Nov stories in
    // seed order: Syed Modi, Priyansh, Finals, KIYG, Sooryavanshi,
    // Usha. v1.4.127: the Finals and KIYG previews are dated
    // 2026-11-24 (corrected from 7/9 Dec), so they sit 21st and 22nd,
    // not 1st and 2nd.
    expect(ARTICLES).toHaveLength(224); // v1.4.202: +1 -> 195 (193 seeded + 2 BLOGS analysis entries). // v1.4.196: +20 -> 194 (192 seeded + 2 BLOGS analysis entries). // v1.4.169: +16 → 131 (129 seeded + 2 BLOGS analysis entries). // v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204) → 114.; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 -> 174 (172 seeded + 2 BLOGS analysis entries).
    // v1.4.169: the sixteen 1–2 Dec stories lead the date-sorted ARTICLES now (positions 1–16), so the stories below sit 16 places lower than before.
    // v1.4.190: the 43 new Desk stories (6–8 Dec) lead now, so the stories below sit 43 places lower than at v1.4.169.
    // v1.4.196: the 20 new Desk stories (9 Dec) lead now, so the stories below sit 20 places lower than at v1.4.190.
    expect(ARTICLES[109].slug).toBe(
      "new-zealand-vs-india-2nd-test-2026-preview-christchurch",
    ); // v1.4.109: 25 Nov. v1.4.169: now 60th — the sixteen 1–2 Dec stories lead, behind the 43 new 6–8 Dec stories. // v1.4.190 // v1.4.196: now 80th — the twenty 9 Dec stories lead. // v1.4.202: now 81st — the 11 Dec story leads.
    expect(ARTICLES[110].slug).toBe(STORY.slug); // v1.4.110: 25 Nov, seeded after the 2nd Test.
    expect(ARTICLES[111].slug).toBe("syed-modi-international-2026-preview-lucknow"); // 24 Nov, seed order kept by the stable sort.
    expect(ARTICLES[112].slug).toBe(
      "priyansh-arya-181-highest-t20-score-indian-smat-2026",
    ); // 24 Nov.
    expect(ARTICLES[113].slug).toBe("bwf-world-tour-finals-2026-preview-hangzhou"); // v1.4.127: 24 Nov, not 7 Dec.
    expect(ARTICLES[114].slug).toBe(
      "khelo-india-youth-games-2026-preview-telangana",
    ); // v1.4.127: 24 Nov, not 9 Dec.
    expect(ARTICLES[115].slug).toBe(
      "vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026",
    ); // v1.4.114: 24 Nov, seeded after the KIYG preview.
    expect(ARTICLES[116].slug).toBe("pt-usha-steps-aside-ioa-president-narang-three-way-race-2026"); // v1.4.120: 24 Nov, seeded last of the six 24 Nov stories.
    expect(ARTICLES[117].slug).toBe("india-new-zealand-draw-wellington-test-2026");
    expect(ARTICLES[118].slug).toBe(
      "india-u19-boys-bronze-ittf-world-youth-championships-2026",
    );
  });

  it("image resolves to cricket.webp — and the older 'u19' stories keep theirs", () => {
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect(articleImage(a)).toBe(STORY.img);
    expect(a.img).toBe(STORY.img);
    expect(fs.existsSync(path.join(ROOT, `client/public${STORY.img}`)), `${STORY.img} should exist`).toBe(true);
    // The U19 Asia Cup final story still shows cricket.webp.
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "india-beat-pakistan-u19-asia-cup-final-2026")!,
      ),
    ).toBe("/img/cricket.webp");
    // The ITTF bronze story keeps the crowd shot — the "ittf"
    // branch sits before the cricket branch, so this story's "u19"
    // never steals it.
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "india-u19-boys-bronze-ittf-world-youth-championships-2026")!,
      ),
    ).toBe("/img/crowd.webp");
    // The "ittf" branch comes before the cricket branch in
    // articleImage (source-level pin, the way v1.4.107 pins it).
    const indexTs = fs.readFileSync(
      path.join(ROOT, "client/src/data/index.ts"),
      "utf8",
    );
    const fn = indexTs.slice(indexTs.indexOf("export const articleImage"));
    expect(fn.indexOf('t.includes("ittf")')).toBeLessThan(
      fn.indexOf('t.includes("u19")'),
    );
  });

  it("the story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    expect(sitemap.get(`/news/${STORY.slug}`)).toBe(STORY.date);
  });

  it("no invented facts: city-only venues, no defending-champions line, IST times, no England player named", () => {
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    // Venue is city-only in the BCCI schedule — no ground names.
    expect(a.body).toContain("Vadodara");
    expect(a.body).toContain("Surat");
    expect(a.body).not.toContain("Kotambi");
    expect(a.body).not.toContain("CB Patel");
    expect(a.body).not.toContain("BCA Stadium");
    // India's U19 World Cup record was not re-verified — no
    // defending-champions line.
    expect(a.body.toLowerCase()).not.toContain("defending champion");
    // Times are IST as published by BCCI — never converted.
    expect(a.body).toContain("6pm IST");
    expect(a.body).toContain("1pm IST");
    expect(a.body).not.toMatch(/\b(6pm|1pm) (?!IST)/);
    // England's squad was not verified — no England player is named.
    // The body names only the two Indian leaders.
    expect(a.body).toContain("Bhavika Ahire");
    expect(a.body).toContain("Anaadi Tagde");
    // The rest of the India squad is reference only — none of the
    // other 13 names may appear in the body.
    for (const name of SQUAD_REST) {
      expect(a.body).not.toContain(name);
    }
  });

  it("the kicker says Cricket (the 'u19' keyword) — and the ITTF story keeps Table Tennis", () => {
    // The slug carries "u19", which sits in the cricket branch of
    // sportLabelFor; the "ittf" branch sits before it, so the ITTF
    // story keeps "Table Tennis".
    // (home.tsx imports leaflet, which breaks under vitest's node
    // environment, so the branch is pinned at source level, the way
    // v1.4.18/v1.4.22 pin home.tsx — and verified live in the smoke.)
    const home = fs.readFileSync(
      path.join(ROOT, "client/src/pages/home.tsx"),
      "utf8",
    );
    const fn = home.slice(home.indexOf("export function sportLabelFor"));
    expect(fn).toContain('t.includes("u19")');
    expect(fn.indexOf('t.includes("u19")')).toBeLessThan(
      fn.indexOf('return "Cricket"'),
    );
    expect(fn.indexOf('t.includes("ittf")')).toBeLessThan(
      fn.indexOf('t.includes("u19")'),
    );
    // Keyword proxy, as in v1.4.29: the story carries "u19" and no
    // earlier-branch keyword that would label it something else.
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    const t = (a.slug + " " + a.title).toLowerCase();
    expect(t).toContain("u19");
    expect(t).not.toContain("ittf");
  });
});
