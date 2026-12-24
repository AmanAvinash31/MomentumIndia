/**
 * v1.4.109 — three approved preview articles seeded (top 3 from the
 * preview shortlist, 24 Nov 2026):
 *  1. 2nd Test, New Zealand vs India, Christchurch — dated
 *     2026-11-25. The series decider after the Wellington draw;
 *     India's first Test win in New Zealand since 2009 is on the
 *     line; WTC points with India 4th (50%) and New Zealand 3rd
 *     (66.67%). Dates 27 Nov–1 Dec (BCCI, Wisden, News18 and NZC's
 *     own schedule all say 1 Dec; NZC's squad note says 2 Dec —
 *     the preview uses 1 Dec and never 2 Dec).
 *  2. HSBC BWF World Tour Finals 2026, Hangzhou — dated 2026-11-24
 *     (v1.4.127: corrected from 2026-12-07 — written 24 Nov; the v1.4.109
 *     "2 days before the event" rule dated the preview in the future).
 *     Badminton's season finale; India have TWO entrants — Sindhu
 *     and Lakshya — after a year in which both rebuilt their
 *     seasons. Record US$3.5m prize pool; draw/groups NOT yet
 *     published, so the preview names no groups.
 *  3. Khelo India Youth Games 2026, Telangana — dated 2026-11-24
 *     (v1.4.127: corrected from 2026-12-09, same reason as the Finals).
 *     The flagship under-18 Games, 8th edition, first time hosted
 *     by Telangana; six cities, 27 sports + sailing as a
 *     demonstration event, ~6,000 athletes + 1,800 support staff
 *     (PIB's 8,000 figure includes staff — never used as the
 *     athlete count). No squads or star names published yet.
 * ARTICLES 107 → 110. Model: the Syed Modi preview (v1.4.103) —
 * 10–15 sentences each, preview facts only, verified only.
 *
 * Images: 2nd Test → cricket.webp (new "christchurch" keyword, the
 * same venue pattern as "wellington" for the 1st Test stories);
 * Finals → badminton-rally.webp (NOT badminton.webp, the Sindhu
 * photo — the story is about both Sindhu and Lakshya, and the rally
 * shot is the neutral one; a new "bwf-world-tour-finals-2026-preview"
 * branch sits before the "lakshya" branch); KIYG → crowd.webp (a
 * new "khelo-india-youth-games-2026-preview" branch sits before the
 * "khelo" branch, which would otherwise give it youth-training.webp).
 *
 * Kickers: 2nd Test "CRICKET" (new "christchurch" keyword in
 * sportLabelFor); Finals "BADMINTON" (existing "sindhu"/"lakshya"
 * keywords); KIYG "Momentum India Desk" (no sport keyword matches
 * its slug/title — the preview is multi-sport, so no single-sport
 * kicker would be right).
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
    slug: "new-zealand-vs-india-2nd-test-2026-preview-christchurch",
    date: "2026-11-25",
    ref: "2026-11-25T12:00:00+05:30",
    title:
      "India chase a first Test win in New Zealand since 2009 as the series decider begins in Christchurch",
    dek: "The two-match series is level after the Wellington draw, and India chase a first Test win in New Zealand since 2009 at Hagley Oval from Friday.",
    body: "India head to Hagley Oval in Christchurch for the second Test against New Zealand, with the two-match series level at 0–0 after the drawn first Test in Wellington. The match begins on Friday 27 November and runs for five days to Tuesday 1 December, with play starting at 11am local time, 3:30am IST, each day. The first Test ended with New Zealand on 239 for 5, batting out the final day after India had declared on 720 for 9 — the highest Test total ever recorded on New Zealand soil. A win in Christchurch would give India their first Test victory in New Zealand since 2009, a wait of 17 years. The drawn first Test was India's second successive draw in this World Test Championship cycle. World Test Championship points are also at stake, with India fourth on 50 per cent and New Zealand third on 66.67 per cent after the draw. India are led by captain Shubman Gill, and wicketkeeper-batter Rishabh Pant is fit for the decider. Fast bowler Gurnoor Brar has been added to the Test group for the Christchurch match. New Zealand will be without all-rounder Mitchell Santner, who has fractured his right hand, and Dean Foxcroft has been called up in his place. Fast bowler Blair Tickner is also ruled out with a hamstring injury. The match will be telecast on the Sony Sports Network and streamed on Sony LIV. With the series on the line and 17 years since India's last Test win in New Zealand, the decider is the biggest Indian-sport event of the coming days.",
    img: "/img/cricket.webp",
    sentences: 12,
  },
  {
    slug: "bwf-world-tour-finals-2026-preview-hangzhou",
    date: "2026-11-24",
    ref: "2026-11-24T12:00:00+05:30",
    title:
      "Sindhu and Lakshya carry India's hopes into the World Tour Finals in Hangzhou",
    dek: "Sindhu and Lakshya are both in the season finale in Hangzhou from 9 December, with a record 3.5 million dollar prize pool and the draw still to come.",
    body: "The HSBC BWF World Tour Finals begin in Hangzhou on Wednesday 9 December, bringing badminton's season to a close at the Hangzhou Olympic Sports Centre Gymnasium. India have two entrants in the season finale, with P. V. Sindhu and Lakshya Sen both qualifying through the Race to Finals after a year in which both rebuilt their seasons. The tournament carries a record prize pool of 3.5 million US dollars, with the top eight players and pairs in each discipline playing a round-robin stage before the knockouts. Lakshya sealed his place on 18 November, when Kidambi Srikanth beat Koki Watanabe in Hong Kong. Back-to-back Super 500 titles at the Hylo Open and the Kumamoto Masters lifted Lakshya to sixth in the race. He returns to the Finals for the first time since 2021, when he reached the semi-finals. Sindhu is the only other Indian in the field, having qualified through the Race to Finals as well. The men's singles field includes world champion Alex Lanier and defending champion Christo Popov. The women's singles field includes world champion An Se-young and Akane Yamaguchi. The Hong Kong Open, which ended on 22 November, was the final qualifying event. The 40 qualification places were confirmed by the BWF on 23 November. The draw and the groups have not yet been published, with seedings and groups to follow once the BWF invitation and acceptance process is complete. For Sindhu and Lakshya, the Finals are the last stage of a season both spent rebuilding — and the strongest Indian storyline of December.",
    img: "/img/badminton-rally.webp",
    sentences: 15,
  },
  {
    slug: "khelo-india-youth-games-2026-preview-telangana",
    date: "2026-11-24",
    ref: "2026-11-24T12:00:00+05:30",
    title: "Telangana to host the eighth Khelo India Youth Games in December",
    dek: "Six cities, 27 sports and around 6,000 athletes: the eighth Khelo India Youth Games come to Telangana for the first time.",
    body: "The Khelo India Youth Games return on 11 December, with Telangana hosting India's flagship under-18 multi-sport Games for the first time. The eighth edition runs for 12 days to 22 December, with the opening ceremony at Gachibowli Stadium in Hyderabad on 11 December and the closing ceremony at LB Stadium on 22 December. Six cities will host the Games: Hyderabad, which stages 22 of the 27 sports, plus Khammam for archery, Hanumakonda for athletics, Karimnagar for judo, Nizamabad for table tennis and Mahabubnagar for kabaddi. The programme has 27 competitive sports, with sailing as a demonstration event and softball debuting as a medal sport. Around 6,000 athletes and 1,800 support staff are expected over the 12 days. The programme spans Olympic sports — athletics, swimming, shooting, wrestling, boxing, badminton and hockey — and traditional disciplines including gatka, mallakhamb, kalaripayattu, thang-ta and yogasana. Water sports will be held at Hussain Sagar, with rowing, kayaking and canoeing on the lake, and rowing is the host state's sport. The Games were announced by Sports Minister Mansukh Mandaviya on 9 November 2026. No state squads or star names have been published yet, so the preview is about the Games themselves rather than individuals. As the flagship under-18 Games, they are the grassroots-to-podium pipeline Indian sport is built on, and the eighth edition is the biggest test yet of Telangana's six-city plan.",
    img: "/img/crowd.webp",
    sentences: 10,
  },
];

describe("v1.4.109 — three preview articles seeded verbatim", () => {
  it("each slug is seeded with exact title/dek/body, dated as specified", () => {
    for (const ONE of STORIES) {
      const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
      expect(a, `seeded article missing: ${ONE.slug}`).toBeDefined();
      expect(a.date).toBe(ONE.date);
      expect(a.g).toBe("asian");
      expect(a.title).toBe(ONE.title);
      expect(a.dek).toBe(ONE.dek);
      expect(a.body).toBe(ONE.body);
      // v1.4.11 pattern: paras carry the same sentences as the body —
      // no sentence dropped, none added. Single-paragraph preview, so
      // paras has exactly one entry.
      expect(a.paras.join(" ")).toBe(ONE.body);
      expect(a.paras).toHaveLength(1);
      expect(ONE.body.split(/(?<=[.!?])\s+/).filter(Boolean)).toHaveLength(
        ONE.sentences,
      );
      // In the Desk window on its own date.
      expect(storyWindow(a.date, new Date(ONE.ref))).toBe("desk");
      // No credit line on the card.
      expect(JSON.stringify(a).toLowerCase()).not.toContain("credit");
      // The seeded JSON matches the pinned text exactly.
      const raw = CONTENT.ARTICLES.find((x: any) => x.slug === ONE.slug);
      expect(raw).toBeDefined();
      expect(raw.title).toBe(ONE.title);
      expect(raw.body).toBe(ONE.body);
    }
  });

  it("the three stories sit at content.json positions 186–188, and eightieth, eighty-fourth and eighty-fifth in the date-sorted ARTICLES", () => {
    // content.json keeps seed order: 2nd Test (25 Nov), Finals
    // (24 Nov), KIYG (24 Nov) appended after the Priyansh story.
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series). v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century).; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    expect(CONTENT.ARTICLES[216].slug).toBe(STORIES[0].slug);
    expect(CONTENT.ARTICLES[217].slug).toBe(STORIES[1].slug);
    expect(CONTENT.ARTICLES[218].slug).toBe(STORIES[2].slug);
    // The exported ARTICLES is date-sorted descending (and includes
    // the two BLOGS analysis entries), so the newest stories lead:
    // the two 25 Nov previews in seed order — the 2nd Test first,
    // the U19 women preview second — then the six 24 Nov stories in
    // seed order: Syed Modi, Priyansh, Finals, KIYG, Sooryavanshi,
    // Usha. v1.4.127: the Finals and KIYG previews are dated
    // 2026-11-24 (corrected from 7/9 Dec), so they sit 21st and 22nd,
    // not 1st and 2nd.
    expect(ARTICLES).toHaveLength(224); // v1.4.202: +1 -> 195 (193 seeded + 2 BLOGS analysis entries). // v1.4.196: +20 -> 194 (192 seeded + 2 BLOGS analysis entries). // v1.4.169: +16 → 131 (129 seeded + 2 BLOGS analysis entries). // v1.4.110: +1 preview article → 113. v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204) → 114.; v1.4.120: +1 Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president). // v1.4.190: +43 -> 174 (172 seeded + 2 BLOGS analysis entries).
    // v1.4.169: the sixteen 1–2 Dec stories lead the date-sorted ARTICLES now (positions 1–16), so the stories below sit 16 places lower than before.
    // v1.4.190: the 43 new Desk stories (6–8 Dec) lead now, so the stories below sit 43 places lower than at v1.4.169.
    // v1.4.196: the 20 new Desk stories (9 Dec) lead now, so the stories below sit 20 places lower than at v1.4.190.
    expect(ARTICLES[109].slug).toBe(STORIES[0].slug);
    expect(ARTICLES[110].slug).toBe("india-u19-women-england-u19-t20-series-2026-preview"); // v1.4.110: 25 Nov, seeded after the 2nd Test.
    expect(ARTICLES[111].slug).toBe("syed-modi-international-2026-preview-lucknow");
    expect(ARTICLES[112].slug).toBe("priyansh-arya-181-highest-t20-score-indian-smat-2026");
    expect(ARTICLES[113].slug).toBe(STORIES[1].slug);
    expect(ARTICLES[114].slug).toBe(STORIES[2].slug);
    expect(ARTICLES[115].slug).toBe("vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026"); // v1.4.114: 24 Nov, seeded after the KIYG preview.
    expect(ARTICLES[116].slug).toBe("pt-usha-steps-aside-ioa-president-narang-three-way-race-2026"); // v1.4.120: 24 Nov, seeded last of the six 24 Nov stories.
    expect(ARTICLES[117].slug).toBe("india-new-zealand-draw-wellington-test-2026");
    expect(ARTICLES[118].slug).toBe("india-u19-boys-bronze-ittf-world-youth-championships-2026");
  });

  it("images resolve as specified — and the older stories keep theirs", () => {
    for (const ONE of STORIES) {
      const a = ARTICLES.find((x) => x.slug === ONE.slug)!;
      expect(articleImage(a)).toBe(ONE.img);
      expect(a.img).toBe(ONE.img);
      expect(fs.existsSync(path.join(ROOT, `client/public${ONE.img}`)), `${ONE.img} should exist`).toBe(true);
    }
    // The Finals preview never resolves to the Sindhu photo or to
    // Lakshya's own photo — it is about both of them.
    const finals = ARTICLES.find((x) => x.slug === STORIES[1].slug)!;
    expect(articleImage(finals)).not.toBe("/img/badminton.webp");
    expect(articleImage(finals)).not.toBe("/img/lakshya-sen.webp");
    // The "bwf-world-tour-finals-2026-preview" branch must not steal
    // the Lakshya-qualifies story — it keeps his own photo.
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "lakshya-sen-qualifies-world-tour-finals-srikanth-watanabe-2026")!,
      ),
    ).toBe("/img/lakshya-sen.webp");
    // The "khelo-india-youth-games-2026-preview" branch must not steal
    // the Khelo India funding story — it keeps youth-training.webp.
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "khelo-india-2026-31-outlay")!,
      ),
    ).toBe("/img/youth-training.webp");
    // The "christchurch" keyword now appears in two stories — the new
    // preview and the v1.4.169 Christchurch Test draw (1 Dec), which
    // is newer so it leads.
    const christchurch = ARTICLES.filter((x) =>
      (x.slug + " " + x.title).toLowerCase().includes("christchurch"),
    );
    expect(christchurch).toHaveLength(2);
    expect(christchurch[0].slug).toBe("india-new-zealand-christchurch-test-drawn-series-0-0-2026"); // v1.4.169: the Christchurch Test draw story, dated 1 Dec.
    expect(christchurch[1].slug).toBe(STORIES[0].slug);
  });

  it("each story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const ONE of STORIES) {
      expect(sitemap.get(`/news/${ONE.slug}`)).toBe(ONE.date);
    }
  });

  it("no invented facts: the wrong date, the unpublished draw, the wrong athlete count", () => {
    const test = ARTICLES.find((x) => x.slug === STORIES[0].slug)!;
    // NZC's squad note says 2 Dec; BCCI, Wisden, News18 and NZC's
    // own schedule all say 1 Dec — the preview uses 1 Dec only.
    expect(test.body).toContain("1 December");
    expect(test.body).not.toContain("2 December");
    expect(test.body).not.toContain("2 Dec");
    const finals = ARTICLES.find((x) => x.slug === STORIES[1].slug)!;
    // Draw/groups not yet published — the preview names no groups.
    expect(finals.body).toContain("have not yet been published");
    expect(finals.body).not.toMatch(/Group [A-D]/);
    const kiyg = ARTICLES.find((x) => x.slug === STORIES[2].slug)!;
    // PIB's 8,000 figure includes staff — never the athlete count.
    expect(kiyg.body).toContain("6,000 athletes");
    expect(kiyg.body).not.toContain("8,000");
  });

  it("the 2nd Test kicker says Cricket, not Momentum India Desk (the 'christchurch' keyword)", () => {
    // The slug carries no "cricket"/"mushtaq"/"u19"/"ranji"/"smat",
    // so sportLabelFor returned null and the kicker fell back to
    // "Momentum India Desk". The v1.4.109 "christchurch" keyword
    // joins the cricket branch in home.tsx.
    // (home.tsx imports leaflet, which breaks under vitest's node
    // environment, so the branch is pinned at source level, the way
    // v1.4.18/v1.4.22 pin home.tsx — and verified live in the smoke.)
    const home = fs.readFileSync(
      path.join(ROOT, "client/src/pages/home.tsx"),
      "utf8",
    );
    const fn = home.slice(home.indexOf("export function sportLabelFor"));
    expect(fn).toContain('t.includes("christchurch")');
    expect(fn.indexOf('t.includes("christchurch")')).toBeLessThan(
      fn.indexOf('return "Cricket"'),
    );
    // Keyword proxy, as in v1.4.29: the story carries "christchurch"
    // and no earlier-branch keyword that would label it something else.
    const a = ARTICLES.find((x) => x.slug === STORIES[0].slug)!;
    expect((a.slug + " " + a.title).toLowerCase()).toContain("christchurch");
    expect((a.slug + " " + a.title).toLowerCase()).not.toContain("ittf");
  });

  it("the Finals kicker says Badminton (the 'sindhu'/'lakshya' keywords)", () => {
    // The badminton branch in sportLabelFor matches "sindhu" and
    // "lakshya" — both are in this story's title — and no earlier
    // branch (ittf, cricket, football) matches its slug/title.
    const home = fs.readFileSync(
      path.join(ROOT, "client/src/pages/home.tsx"),
      "utf8",
    );
    const fn = home.slice(home.indexOf("export function sportLabelFor"));
    expect(fn).toContain('t.includes("sindhu")');
    expect(fn.indexOf('t.includes("sindhu")')).toBeLessThan(
      fn.indexOf('return "Badminton"'),
    );
    const a = ARTICLES.find((x) => x.slug === STORIES[1].slug)!;
    const t = (a.slug + " " + a.title).toLowerCase();
    expect(t).toContain("sindhu");
    expect(t).toContain("lakshya");
    expect(t).not.toContain("ittf");
    expect(t).not.toContain("cricket");
    expect(t).not.toContain("u19");
    expect(t).not.toContain("football");
  });

  it("the KIYG kicker falls back to Momentum India Desk (no sport keyword matches)", () => {
    // The preview is multi-sport, so no single-sport kicker would be
    // right. Its slug/title carry no keyword from any sportLabelFor
    // branch — the kicker falls back to "Momentum India Desk".
    const a = ARTICLES.find((x) => x.slug === STORIES[2].slug)!;
    const t = (a.slug + " " + a.title).toLowerCase();
    for (const kw of [
      "ittf", "cricket", "mushtaq", "u19", "ranji", "smat", "christchurch",
      "football", "saff", "iwl", "ifl", "badminton", "lakshya", "sindhu",
      "satwik", "chirag", "hockey", "asian champions trophy", "boxing",
      "shooting", "bhaker", "issf", "archery", "sheetal", "weightlift",
      "mirabai", "kabaddi", "table tennis", "tennis", "chess", "athlet",
      "javelin", "marathon", "steeplechase", "sprinter", "wrestl", "golf",
      "swim", "squash", "triathlon", "ironman", "judo", "gymnast", "cycl",
      "sailing", "rowing", "kho kho", "volleyball", "basketball",
      "fencing", "karate", "taekwondo", "para",
    ]) {
      expect(t, `KIYG slug/title must not contain "${kw}"`).not.toContain(kw);
    }
  });
});
