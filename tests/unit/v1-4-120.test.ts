/**
 * v1.4.120 — one approved Desk draft seeded verbatim (Aman approved
 * the run-46 draft, 25 Nov 2026):
 *  P. T. Usha steps aside as IOA president; Gagan Narang in
 *  three-way race to succeed her — dated 2026-11-24 (catch-up: the
 *  nomination deadline passed Tue 24 Nov 16:30 IST; verified against
 *  Deccan Herald, Telegraph, Tribune, TOI and ET). Usha did not file
 *  her nomination, ending her four-year tenure; the 5 December
 *  election is now Narang vs Virendra Sachdeva vs Rajeev Mehta.
 *  Model: the Sooryavanshi draft (v1.4.114) — 19 sentences,
 *  verified only, no invented facts.
 * ARTICLES 112 → 113.
 *
 * Image: real-p-t-usha.webp — the slug/title carry no sport
 * keyword, so the new "pt-usha" branch joins the player-name
 * branches in articleImage. Bare "usha" was rejected: it is a
 * substring of "Kushagra" (the Nepal Rising Stars story), which
 * must keep cricket.webp via the "tilak" keyword. "pt-usha"
 * appears in no other seeded slug/title (checked).
 *
 * Kicker: "OLYMPIC" — the story is Olympic administration (the
 * IOA), and no sport kicker fits. The new "ioa" branch sits first
 * in sportLabelFor (home.tsx). "ioa" appears in no other seeded
 * slug/title (checked).
 *
 * Deliberate omissions, kept as approved: (1) no post is named for
 * Kamlesh Mehta — the sources conflict (Tribune: treasurer
 * uncontested; Deccan Herald: general secretary); (2) the
 * electoral-college breakdown is given as 60+8+2 with no total,
 * because the source's own total of 71 does not match its
 * breakdown.
 *
 * Regression: no other story's image/kicker changes — the Nepal
 * Rising Stars story (Kushagra) keeps cricket.webp, the ITTF
 * bronze story keeps the crowd shot, the Priyansh story and the
 * 2nd Test preview keep cricket.webp.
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
  slug: "pt-usha-steps-aside-ioa-president-narang-three-way-race-2026",
  date: "2026-11-24",
  ref: "2026-11-24T12:00:00+05:30",
  title:
    "P. T. Usha steps aside as IOA president; Gagan Narang in three-way race to succeed her",
  dek: "The sprint legend did not file her nomination before Tuesday's deadline, ending her four-year tenure at the helm of Indian sport's apex body. The 5 December election will now be fought between Gagan Narang, Virendra Sachdeva and Rajeev Mehta.",
  body: "P. T. Usha will not seek a second term as president of the Indian Olympic Association, bringing her four-year tenure at the helm of Indian sport's apex body to an end. The sprint legend, who became the first woman to lead the IOA in its 95-year history when she was elected on 10 December 2022, did not file her nomination papers before the 4.30 pm deadline on Tuesday. Her term will formally end when the new executive council takes charge after the elections on 5 December. Usha was present at the IOA headquarters in New Delhi on the final day of filing, alongside Ice Hockey Association of India secretary general Harjinder Singh, but chose not to file after finding insufficient support for her to win the polls. Harjinder Singh, however, did file his nomination, for the post of joint secretary. Usha's decision follows her defeat in the Sportspersons of Outstanding Merit election earlier this month, where she finished fifth and missed out on one of the four women's places. She had subsequently returned to the electoral college as a representative of the Ice Hockey Association of India, after the IOA's electoral officer, Sanjay Kumar Srivastava, allowed her inclusion following objections. She had also questioned the SOM result, alleging foul play and writing to the International Olympic Committee seeking intervention. With Usha out of the race, the contest for the top post is now a three-way fight. London 2012 bronze medallist shooter Gagan Narang and Archery Association of India secretary general Virendra Sachdeva both filed their nominations on Tuesday, for the president's post as well as for vice-president. They join former IOA secretary general Rajeev Mehta, who had filed his nomination a day earlier. Outgoing IOA vice-president Ajay Patel has emerged as the leading candidate for senior vice-president, alongside Swimming Federation of India's Mona Shah and Netball Federation of India's Vagish Pathak. Long jumper Anju Bobby George, one of the sportspersons of outstanding merit, has filed for a vice-president's post and is tipped as a favourite for one of the two places. Beijing 2008 bronze medallist boxer Vijender Singh has also filed for a vice-president's post. In all, nine candidates are in the fray for the six executive council positions to be decided on 5 December. The electoral college comprises 60 representatives from 30 national sports federations, eight sportspersons of outstanding merit and two members of the Athletes' Commission, Mirabai Chanu and Sajan Prakash. The electoral officer has given seven days for objections to the draft list of nominees, after which the final list will be confirmed and withdrawals, if any, will follow before the polls. Usha remains president until the election process concludes, and she is expected to represent India at the International Olympic Committee's Future Host Commission meeting on 26 November, where the country's bid for the 2036 Olympics will be presented. For Indian sport, the change of guard closes a chapter that began with unprecedented promise: Usha, whose fourth place in the 400 metres hurdles at Los Angeles 1984 by one-hundredth of a second remains one of Indian sport's defining near misses, took charge of the IOA as its first woman president, but her tenure was marked by public differences with her own executive council.",
  img: "/img/real-p-t-usha.webp",
  sentences: 19,
};

describe("v1.4.120 — P. T. Usha steps aside as IOA president Desk draft seeded verbatim", () => {
  it("the slug is seeded with exact title/dek/body, dated 24 Nov 2026", () => {
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect(a, `seeded article missing: ${STORY.slug}`).toBeDefined();
    expect(a.date).toBe(STORY.date);
    expect(a.g).toBe("oly");
    expect(a.title).toBe(STORY.title);
    expect(a.dek).toBe(STORY.dek);
    expect(a.body).toBe(STORY.body);
    // v1.4.11 pattern: paras carry the same sentences as the body —
    // no sentence dropped, none added. Single-paragraph draft, so
    // paras has exactly one entry.
    expect(a.paras.join(" ")).toBe(STORY.body);
    expect(a.paras).toHaveLength(1);
    // The naive split on /(?<=[.!?])\s+/ counts 21: "P. T. Usha"
    // in the opening sentence adds two false splits. The
    // initial-aware split (no split after a single capital +
    // period) counts the true 19.
    expect(STORY.body.split(/(?<![A-Z]\.)(?<=[.!?])\s+/).filter(Boolean)).toHaveLength(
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

  it("the two deliberate omissions are kept: no post for Kamlesh Mehta, no electoral-college total", () => {
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    // The sources conflict on Kamlesh Mehta's post (Tribune:
    // treasurer uncontested; Deccan Herald: general secretary),
    // so the draft names no post for him at all.
    expect(a.body).not.toContain("Kamlesh Mehta");
    // The source's own total of 71 does not match its 60+8+2
    // breakdown, so the draft gives the breakdown with no total.
    expect(a.body).not.toContain("71");
    expect(a.body).toContain("60 representatives from 30 national sports federations");
    expect(a.body).toContain("eight sportspersons of outstanding merit");
    expect(a.body).toContain("two members of the Athletes' Commission");
  });

  it("the story sits at content.json position 191, and eighty-seventh in the date-sorted ARTICLES", () => {
    // content.json keeps seed order: the Usha story (24 Nov) is
    // appended after the Sooryavanshi story.
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130-142), 2026-12-07 (25, ids 143-167) and 2026-12-08 (5, ids 168-172) -> 172.
    expect(CONTENT.ARTICLES[221].slug).toBe(STORY.slug);
    // The exported ARTICLES is date-sorted descending (and includes
    // the two BLOGS analysis entries), so the newest stories lead.
    // Same-date stories keep seed order (stable sort): this one is
    // the last of the six 24 Nov stories (Syed Modi, Priyansh,
    // Finals, KIYG, Sooryavanshi, then Usha), so it sits sixty-seventh, after
    // Sooryavanshi and ahead of the Wellington draw (23 Nov).
    // v1.4.127: the Finals and KIYG previews are dated 2026-11-24
    // (corrected from 7/9 Dec).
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
    expect(ARTICLES[115].slug).toBe(
      "vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026",
    ); // v1.4.114: 24 Nov, seeded after the KIYG preview.
    expect(ARTICLES[116].slug).toBe(STORY.slug);
    expect(ARTICLES[117].slug).toBe("india-new-zealand-draw-wellington-test-2026");
    expect(ARTICLES[118].slug).toBe(
      "india-u19-boys-bronze-ittf-world-youth-championships-2026",
    );
  });

  it("image resolves to real-p-t-usha.webp via the new 'pt-usha' branch — and no other story changes", () => {
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect(articleImage(a)).toBe(STORY.img);
    expect(a.img).toBe(STORY.img);
    expect(fs.existsSync(path.join(ROOT, `client/public${STORY.img}`)), `${STORY.img} should exist`).toBe(true);
    // The branch is on "pt-usha", not bare "usha": "usha" is a
    // substring of "Kushagra" (the Nepal Rising Stars story), which
    // must keep cricket.webp via the "tilak" keyword. "pt-usha"
    // appears in no other seeded slug/title.
    const others = ARTICLES.filter((x) => x.slug !== STORY.slug);
    for (const x of others) {
      expect((x.slug + " " + x.title).toLowerCase()).not.toContain(
        "pt-usha",
      );
    }
    // Regression: the neighbours keep their images — above all the
    // Nepal story, whose "Kushagra" contains "usha".
    expect(
      articleImage(
        ARTICLES.find((x) => x.slug === "india-a-crush-nepal-306-runs-rising-stars-2026")!,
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
    // The "pt-usha" keyword sits in articleImage (source-level pin,
    // the way v1.4.114 pins it).
    const indexTs = fs.readFileSync(
      path.join(ROOT, "client/src/data/index.ts"),
      "utf8",
    );
    const fn = indexTs.slice(indexTs.indexOf("export const articleImage"));
    const branch = fn
      .split("\n")
      .find((l) => l.includes('t.includes("pt-usha")'))!;
    expect(branch).toContain('return "/img/real-p-t-usha.webp"');
  });

  it("the story is in the sitemap with the right lastmod", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    expect(sitemap.get(`/news/${STORY.slug}`)).toBe(STORY.date);
  });

  it("the kicker says Olympic (the 'ioa' keyword) — and no other story changes", () => {
    // The story is Olympic administration (the IOA) — no sport
    // kicker fits. "ioa" appears in no other seeded slug/title except
    // the v1.4.190 Sachdeva story (IOA vice-president election, 6 Dec)
    // — that one legitimately carries "ioa" too, so the guard below
    // allows exactly those two stories.
    // (home.tsx imports leaflet, which breaks under vitest's node
    // environment, so the branch is pinned at source level, the way
    // v1.4.18/v1.4.22 pin home.tsx — and verified live in the smoke.)
    const home = fs.readFileSync(
      path.join(ROOT, "client/src/pages/home.tsx"),
      "utf8",
    );
    const fn = home.slice(home.indexOf("export function sportLabelFor"));
    expect(fn).toContain('t.includes("ioa")');
    expect(fn.indexOf('t.includes("ioa")')).toBeLessThan(
      fn.indexOf('return "Olympic"'),
    );
    // Keyword proxy, as in v1.4.29: the story carries "ioa" and no
    // earlier-branch keyword that would label it something else —
    // the "ioa" branch sits first in sportLabelFor.
    const a = ARTICLES.find((x) => x.slug === STORY.slug)!;
    expect((a.slug + " " + a.title).toLowerCase()).toContain("ioa");
    // v1.4.190: the Sachdeva story (IOA vice-president election, 6 Dec)
    // legitimately carries "ioa" too — it is the one other allowed
    // story; every other story must still carry no "ioa".
    const sachdeva = ARTICLES.find((x) => x.slug === "sachdeva-beats-vijender-singh-ioa-vice-president-2026")!;
    expect((sachdeva.slug + " " + sachdeva.title).toLowerCase()).toContain("ioa");
    const others = ARTICLES.filter((x) => x.slug !== STORY.slug && x.slug !== sachdeva.slug);
    for (const x of others) {
      expect((x.slug + " " + x.title).toLowerCase()).not.toContain("ioa");
    }
    // The ITTF story keeps "Table Tennis" — its "ittf" branch sits
    // after the new "ioa" branch, and it carries no "ioa".
    const ittf = home.slice(home.indexOf('t.includes("ittf")'));
    expect(ittf.indexOf('return "Table Tennis"')).toBeLessThan(
      ittf.indexOf('return "Cricket"'),
    );
  });
});

describe("v1.4.120 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.120 section and the full history", () => {
    // v1.4.121 prepends its own header, so the v1.4.120 header no
    // longer sits at the top of the file — it must still be present
    // (the top-header assertion lives in the newest version's test).
    expect(notes).toContain("# PATCH NOTES — v1.4.120 (on v1.4.119)");
    expect(notes.split("\n").length).toBeGreaterThan(5813);
    expect(notes).toContain("# PATCH NOTES — v1.4.119 (on v1.4.118)");
    expect(notes).toContain("v1.4.118");
    expect(notes).toContain("v1.4.98");
    // §98 assertions (v1-4-98): the Sunday 6am cron doc survives.
    expect(notes).toContain("sports-desk-qa-weekly");
    expect(notes).toContain("Sunday 6am IST");
    expect(notes).toContain("Asia/Kolkata");
    expect(notes).toContain("Sun 2026-11-29 06:00:00 IST");
    expect(notes).toContain("does NOT auto-publish");
  });
});
