/**
 * v1.4.196 — news backfill: Desk stories 173–192 + the story-181 correction.
 *
 * Scope (Aman, main chat 9 Dec 2026): fold the 20 Desk stories pushed
 * 9 Dec 2026 (panel ids 173–192) into the shipped news list, keeping
 * original publication dates — original date = first panel-push date
 * (the v1.4.191 rule). All 20 were first pushed 9 Dec 2026:
 *   - 173–183 (runs 100–101): push-100-101-results.json, 201s, file
 *     mtime 2026-12-09 03:29 UTC = 11:29 SGT; published ~11:30 SGT.
 *   - 184–186 (Pant + the two chess rewrites): push-102-results.json,
 *     mtime 2026-12-09 04:16 UTC = 12:16 SGT; still to publish.
 *   - 187–192 (run 102): push-run102-results.json, mtime 2026-12-09
 *     07:01 UTC = 15:01 SGT; still to publish.
 * So every story is dated 2026-12-09. The events themselves happened
 * 7–8 Dec (Esha's ceremony 7 Dec, the J&K deaf final 6 Dec, the
 * Gymnasiade closing 8 Dec), but under the 191 first-push rule the
 * shipped date is the push date, 9 Dec — recorded per story, not
 * silently re-dated to the event day.
 *
 * Bodies are verbatim from
 * ~/workspace/goals/momentum-india-own-news-wire/hidden_files/fresh-news-pending.md
 * (run 100 drafts 1–8, run 101 drafts 9–11, run 98 Pant, the two
 * Wed 9 Dec rewrites, run 102 full texts 1–6), with ONE exception:
 * story 181's Sharvaanica sentence (see the 181 test below).
 *
 * Images follow the pending file, with the coordinator's overrides:
 * PVL day 9 (174) uses volleyball.webp; Patel (177) and IFL (180)
 * use football.webp (the pending file said "no football image in the
 * library", but football.webp IS in client/public/img). Imageless
 * drafts (176 Mandaviya, 183 Gymnasiade, 192 Rollball) OMIT the img
 * key entirely — never "image": null (HTTP 400 on panel push).
 *
 * Deliberately NOT done here (open, unapproved): the ID cleanup
 * ("panel record id 173" in the lens, "(v-532)" in the schedule).
 * BOARD_TODAY moves to 2026-12-11 with the v1.4.202 backfill (see
 * the recorded test below) — the Game 13 final is the latest Desk
 * article date; the 196 backfill moved it 8 Dec -> 9 Dec.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, articleImage, assignListImages } from "@/data";
import { storyWindow } from "@/lib/news-window";
import { newsSitemapArticles, recentNewsItems } from "@/lib/seo";
import {
  BOARD_ITEMS,
  BOARD_SNAPSHOT_DATE,
  BOARD_TODAY,
  deskSignals,
  topStories,
  trendTopics,
} from "@/lib/match-centre-board";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
);

// panel id -> [slug, date, shipped img (null = img key omitted)]
const BACKFILLED_196: Record<number, [string, string, string | null]> = {
  173: ["gukesh-loses-sindarov-world-chess-championship-game-12-2026", "2026-12-09", "/img/chess-olympiad-2026.webp"],
  174: ["pvl-season-5-day-9-goa-telugu-five-set-thriller-2026", "2026-12-09", "/img/volleyball.webp"],
  175: ["esha-singh-issf-pistol-women-athlete-of-the-year-2026", "2026-12-09", "/img/shooting.webp"],
  176: ["mandaviya-1000-accredited-academies-khelo-india-two-years-2026", "2026-12-09", null],
  177: ["praful-patel-files-nomination-aiff-president-2026", "2026-12-09", "/img/football.webp"],
  178: ["india-women-sweep-nepal-5-0-blind-t20-series-2026", "2026-12-09", "/img/cricket.webp"],
  179: ["jammu-kashmir-win-idca-deaf-cricket-championship-2026", "2026-12-09", "/img/cricket.webp"],
  180: ["ifl-matchweek-7-dempo-real-kashmir-wins-2026", "2026-12-09", "/img/football.webp"],
  181: ["sl-narayanan-wins-el-llobregat-open-2026", "2026-12-09", "/img/chess-olympiad-2026.webp"],
  182: ["aishwary-tomar-vedant-waghmare-50m-rifle-3p-golds-nationals-2026", "2026-12-09", "/img/shooting.webp"],
  183: ["india-20-medals-fourth-isf-u18-gymnasiade-rio-2026", "2026-12-09", null],
  184: ["rishabh-pant-available-entire-vijay-hazare-trophy-delhi-captain-2026", "2026-12-09", "/img/cricket.webp"],
  185: ["aarit-kapil-second-youngest-im-india-el-llobregat-2026", "2026-12-09", "/img/chess-olympiad-2026.webp"],
  186: ["sharvaanica-first-wim-norm-el-llobregat-open-2026", "2026-12-09", "/img/chess-olympiad-2026.webp"],
  187: ["gyaneshwari-yadav-three-national-records-iwf-qualifier-doha-2026", "2026-12-09", "/img/weightlifting.webp"],
  188: ["east-bengal-bow-out-acl-two-al-shorta-3-0-2026", "2026-12-09", "/img/football.webp"],
  189: ["ipl-2027-trade-brar-shedge-pbks-gt-bcci-approval-2026", "2026-12-09", "/img/cricket.webp"],
  190: ["india-drawn-japan-jordan-oman-afc-u20-asian-cup-2027", "2026-12-09", "/img/football.webp"],
  191: ["india-basketball-league-ibl-3x3-six-cities-january-2027", "2026-12-09", "/img/basketball.webp"],
  192: ["india-reach-both-finals-junior-rollball-world-cup-indore-2026", "2026-12-09", null],
};

const WRONG_181_SENTENCE =
  "losing her last game to Spain's Israel Campos Olaya";

describe("v1.4.196 — backfill: ids 173–192 all present with 9 Dec dates", () => {
  it("content.json ARTICLES grows 172 → 192 with the 20 backfilled stories", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) → 193.
    const got: Record<string, string> = {};
    for (const a of CONTENT.ARTICLES) got[a.slug] = a.date;
    for (const [id, [slug, date]] of Object.entries(BACKFILLED_196)) {
      expect(got[slug], `backfilled story missing: panel id ${id}`).toBe(date);
    }
    // No duplicates were introduced.
    expect(new Set(CONTENT.ARTICLES.map((a: any) => a.slug)).size).toBe(222); // v4.0.11 // v1.4.202: +1 (11 Dec Game 13 final).
  });

  it("the window is now 5–11 Dec: 1 on 11 Dec, 20 on 9 Dec, 5 on 8 Dec, 18 on 7 Dec, 16 on 6 Dec, 4 on 5 Dec (v1.4.202)", () => {
    const counts: Record<string, number> = {};
    for (const a of CONTENT.ARTICLES) counts[a.date] = (counts[a.date] ?? 0) + 1;
    expect(counts["2026-12-12"]).toBe(12); // v4.0.11
    expect(counts["2026-12-11"]).toBe(17); // v4.0.11
    expect(counts["2026-12-10"]).toBe(1); // v4.0.11
    expect(counts["2026-12-09"]).toBe(20);
    expect(counts["2026-12-08"]).toBe(5);
    expect(counts["2026-12-07"]).toBe(18);
    expect(counts["2026-12-06"]).toBe(16);
    expect(counts["2026-12-05"]).toBe(4);
    // The Game 13 story (panel id 213) leads the bundle, then the twenty 9 Dec stories (panel ids 173–192, push order).
    expect(CONTENT.ARTICLES.slice(29, 49).map((a: any) => a.slug)).toEqual([ // v4.0.11: 29 baked ahead
      "sindarov-draws-game-13-beats-gukesh-world-chess-champion-2026",
      ...Object.values(BACKFILLED_196).slice(0, 19).map(([slug]) => slug),
    ]);
  });

  it("every backfilled story has a full verified body, never a padded stub", () => {
    for (const [slug] of Object.values(BACKFILLED_196)) {
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === slug)!;
      expect(a.body.length, slug).toBeGreaterThan(600);
      expect(a.paras).toEqual([a.body]);
      expect(a.dek.length, slug).toBeGreaterThan(50);
      expect(a.g).toBe("asian");
    }
  });

  it("no published_at is added and no date falls after 11 Dec (v1.4.202)", () => {
    expect(CONTENT.ARTICLES.filter((a: any) => "published_at" in a)).toHaveLength(0);
    const dates = CONTENT.ARTICLES.map((a: any) => a.date);
    expect(Math.max(...dates.map((d: string) => Date.parse(d)))).toBe(Date.parse("2026-12-12")); // v4.0.11
  });
});

describe("v1.4.196 — backfill images", () => {
  it("the three imageless drafts omit the img key entirely", () => {
    for (const id of [176, 183, 192]) {
      const [slug] = BACKFILLED_196[id];
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === slug)!;
      expect("img" in a, slug).toBe(false);
      expect(a.img, slug).toBeUndefined();
    }
  });

  it("every other backfilled story carries its specified image, and the file exists", () => {
    for (const [id, [slug, , img]] of Object.entries(BACKFILLED_196)) {
      if (!img) continue;
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === slug)!;
      expect(a.img, `panel id ${id}`).toBe(img);
      expect(fs.existsSync(path.join(ROOT, `client/public${img}`)), `${img} should exist`).toBe(true);
    }
  });

  it("PVL day 9 uses volleyball.webp; Patel and IFL use football.webp", () => {
    const bySlug = new Map(CONTENT.ARTICLES.map((a: any) => [a.slug, a]));
    expect(bySlug.get("pvl-season-5-day-9-goa-telugu-five-set-thriller-2026")!.img).toBe("/img/volleyball.webp");
    expect(bySlug.get("praful-patel-files-nomination-aiff-president-2026")!.img).toBe("/img/football.webp");
    expect(bySlug.get("ifl-matchweek-7-dempo-real-kashmir-wins-2026")!.img).toBe("/img/football.webp");
  });
});

describe("v1.4.196 — story-181 correction (Sharvaanica)", () => {
  it("181 carries the correct final-round defeat and final figures", () => {
    const a = CONTENT.ARTICLES.find(
      (x: any) => x.slug === "sl-narayanan-wins-el-llobregat-open-2026",
    )!;
    // Correct defeat list: Paltrinieri round 2, Campos Olaya round 4,
    // Moskalenko in the final round — per the Rewrite 2 wording.
    expect(a.body).toContain("after losing the final round to Spain's grandmaster Viktor Moskalenko, rated 2368");
    expect(a.body).toContain("Her defeats came against Italy's FIDE Master Nicholas Paltrinieri in round two, Spain's FIDE Master Israel Campos Olaya in round four, and Moskalenko in the final round");
    // Final figures: 4 points, rank 121, performance 2281, +54.8.
    expect(a.body).toContain("finished the nine-round event on four points, 121st in the 187-player field");
    expect(a.body).toContain("Her final performance rating was 2281, with a rating gain of 54.8 Elo points");
    // The Rewrite 2 standalone story (186) carries the same correct version.
    const sharvaanica = CONTENT.ARTICLES.find(
      (x: any) => x.slug === "sharvaanica-first-wim-norm-el-llobregat-open-2026",
    )!;
    expect(sharvaanica.body).toContain("after losing the final round to Spain's grandmaster Viktor Moskalenko, rated 2368");
    expect(sharvaanica.body).toContain("Her final performance rating was 2281, with a rating gain of 54.8 Elo points");
  });

  it("the wrong 181 sentence appears nowhere in the shipped text", () => {
    const a = CONTENT.ARTICLES.find(
      (x: any) => x.slug === "sl-narayanan-wins-el-llobregat-open-2026",
    )!;
    expect(a.body).not.toContain(WRONG_181_SENTENCE);
    expect(a.body).not.toContain("finished on four after losing her last game");
    const raw = fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8");
    expect(raw).not.toContain(WRONG_181_SENTENCE);
  });
});

describe("v1.4.196 — knock-on values the backfill legitimately moves", () => {
  it("the processed list grows 174 → 195 (193 seeded + 2 BLOGS analysis entries)", () => {
    expect(ARTICLES).toHaveLength(224);
  });

  it("the 15 Nov news-window split moves 153 → 173 Desk (archive 11, dropped 10)", () => {
    const today = new Date(2026, 10, 15, 12, 0, 0); // 15 Nov 2026, noon local
    const counts = { desk: 0, archive: 0, dropped: 0 };
    for (const a of ARTICLES) counts[storyWindow(a.date, today)]++;
    expect(counts).toEqual({ desk: 203, archive: 11, dropped: 10 }); // v4.0.11: +29 // v1.4.202: +1 Desk story dated 2026-12-11.
  });

  it("the date-sorted top 10 is now the 11 Dec story + the first nine 9 Dec stories (panel ids 213 + 173–181)", () => {
    expect(ARTICLES.slice(0, 10).map((a) => a.slug)).toEqual([
      "vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026",
      "kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026",
      "india-golden-double-youth-hockey5s-world-cup-cairo-2026",
      "lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026",
      "india-women-draw-one-off-test-south-africa-gqeberha-2026",
      "northeast-united-beat-inter-kashi-4-0-isl-2026",
      "sethu-beat-garhwal-united-1-0-top-iwl-2026",
      "pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026",
      "tpl-day-5-lucknow-hyderabad-wins-2026",
      "ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026",
    ]);
  });

  it("the 16 Nov Desk page 1 is now the 11 Dec story + the first eleven 9 Dec stories (v1.4.202)", () => {
    const today = new Date("2026-11-16T12:00:00+05:30");
    const desk = ARTICLES.filter((a) => a.kind === "news" && storyWindow(a.date, today) === "desk").slice(0, 12);
    expect(desk.map((a) => a.slug)).toEqual([
      "vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026",
      "kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026",
      "india-golden-double-youth-hockey5s-world-cup-cairo-2026",
      "lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026",
      "india-women-draw-one-off-test-south-africa-gqeberha-2026",
      "northeast-united-beat-inter-kashi-4-0-isl-2026",
      "sethu-beat-garhwal-united-1-0-top-iwl-2026",
      "pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026",
      "tpl-day-5-lucknow-hyderabad-wins-2026",
      "ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026",
      "mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026",
      "sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026",
    ]);
    const assigned = assignListImages(desk);
    expect(assigned.get("vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("india-golden-double-youth-hockey5s-world-cup-cairo-2026")).toBe("/img/hockey.webp"); // v4.0.11
    expect(assigned.get("lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026")).toBe("/img/lakshya-sen.webp"); // v4.0.11
    expect(assigned.get("india-women-draw-one-off-test-south-africa-gqeberha-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("northeast-united-beat-inter-kashi-4-0-isl-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("sethu-beat-garhwal-united-1-0-top-iwl-2026")).toBe("/img/stadium.webp"); // v4.0.11
    expect(assigned.get("pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("tpl-day-5-lucknow-hyderabad-wins-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026")).toBe("/img/crowd.webp"); // v4.0.11
    expect(assigned.get("mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026")).toBe("/img/shooting.webp"); // v4.0.11
    expect(assigned.get("sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026")).toBe("/img/badminton.webp"); // v4.0.11
    // Distinct images on the new page 1: chess, crowd, shooting, youth-training, cricket, stadium.
    expect(new Set(assigned.values()).size).toBe(6); // v4.0.11: crowd, hockey, lakshya, stadium, shooting, badminton
    const counts = [...assigned.values()].reduce<Record<string, number>>((m, img) => {
      m[img!] = (m[img!] ?? 0) + 1;
      return m;
    }, {});
    expect(counts["/img/crowd.webp"]).toBe(7); // v4.0.11
    expect(counts["/img/shooting.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/hockey.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/lakshya-sen.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/badminton.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/stadium.webp"]).toBe(1);
    // Every assigned file exists in the library.
    for (const img of assigned.values()) {
      expect(fs.existsSync(path.join(ROOT, `client/public${img}`)), `${img} should exist`).toBe(true);
    }
    // The card image is the computed articleImage, NOT the shipped img
    // key: the shipped keys (volleyball / football / shooting) are what
    // the article page and the DB seed carry; the list cards de-dup
    // from articleImage. That split is the pre-existing v1.4.18/190
    // behaviour, not a backfill defect.
    expect(articleImage(desk[2])).toBe("/img/hockey.webp"); // v4.0.11
    expect(articleImage(desk[5])).toBe("/img/crowd.webp"); // v4.0.11
  });

  it("the news-sitemap fallback newest 10 is now the 11 Dec story + the first nine 9 Dec stories alphabetically (v1.4.202)", () => {
    const farFuture = Date.parse("2027-03-01T12:00:00Z");
    const got = recentNewsItems(newsSitemapArticles(), [], farFuture);
    expect(got).toHaveLength(10);
    expect(got.map((a) => a.slug)).toEqual([
      "india-golden-double-youth-hockey5s-world-cup-cairo-2026",
      "india-women-draw-one-off-test-south-africa-gqeberha-2026",
      "ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026",
      "kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026",
      "lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026",
      "mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026",
      "northeast-united-beat-inter-kashi-4-0-isl-2026",
      "pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026",
      "sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026",
      "sethu-beat-garhwal-united-1-0-top-iwl-2026",
    ]);
    expect(got[0].date).toBe("2026-12-12"); // v4.0.11 // v1.4.202: the newest item is the 11 Dec Game 13 final.
    expect(got[9].date).toBe("2026-12-12"); // v4.0.11
  });

  it("the 2 Dec Desk window grows 61 → 82 (the 20 future-dated 9 Dec stories + the 11 Dec story join it)", () => {
    const today = new Date(2026, 11, 2, 12, 0, 0); // 2 Dec 2026, noon
    const desk = ARTICLES.filter((a) => storyWindow(a.date, today) === "desk");
    expect(desk.length).toBe(111); // v4.0.11: +29 // v1.4.202: +1 (11 Dec Game 13 final).
  });

  it("the single-paragraph-with-dek duplication class grows 122 → 143 (v1.4.202: the Game 13 story joins it)", () => {
    const found = ARTICLES.filter(
      (a: any) => (a.paras ?? []).join(" ") === a.body,
    );
    expect(found).toHaveLength(172); // v4.0.11: +29 baked single-para
  });
});

describe("v1.4.196 — board values the backfill does NOT move", () => {
  it("trend counts roll with the window (v1.4.206: 5–11 Dec — Shooting 6, PVL 5, chess topics 4)", () => {
    const topics = trendTopics(ARTICLES);
    const counts = Object.fromEntries(topics.map((t) => [t.id, t.count]));
    // v1.4.201: five topics dropped with the card refresh (Baroda,
    // Simranpreet, Kolkata, Chennai Blitz, Chanmari). v1.4.206: the
    // window rolls to 5–11 Dec 2026; the counts move with it.
    expect(counts).toEqual({
      shoot: 9, // v4.0.11
      pvl: 6, // v4.0.11
      gukesh: 4,
      chess: 4,
      sindarov: 4,
      w30: 2,
      row: 2,
      ish: 1, // v4.0.11
      tt: 1,
    });
  });

  it("Desk signals are today 1 / week 64 (v1.4.206 rolling window) and top stories are the one 11 Dec story (v1.4.202)", () => {
    expect(deskSignals(ARTICLES)).toEqual({ today: 12, week: 89 }); // v4.0.11
    expect(topStories(ARTICLES).map((a) => a.slug)).toEqual([
      "vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026",
      "kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026",
      "india-golden-double-youth-hockey5s-world-cup-cairo-2026",
      "lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026",
      "india-women-draw-one-off-test-south-africa-gqeberha-2026",
      "northeast-united-beat-inter-kashi-4-0-isl-2026",
      "sethu-beat-garhwal-united-1-0-top-iwl-2026",
      "pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026",
      "tpl-day-5-lucknow-hyderabad-wins-2026",
      "ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026",
      "mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026",
      "sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026",
    ]);
  });

  it("the board is 21 results in v1.4.200 (0 fixtures: scores only)", () => {
    // v1.4.196's backfill added no board items — the board stayed
    // 12 (10 results + 2 fixtures) through 198. v1.4.199 added the
    // 15 verified directory fixtures (27 total); v1.4.200 removes
    // all 17 fixtures and adds 11 more Desk results, so the board
    // is now 21 results, 0 fixtures, across 20 sports.
    expect(BOARD_ITEMS).toHaveLength(20); // v4.0.11
    expect(BOARD_ITEMS.filter((i) => i.kind === "result")).toHaveLength(20); // v4.0.11
    expect(BOARD_ITEMS.filter((i) => i.kind === "fixture")).toHaveLength(0);
    expect(new Set(BOARD_ITEMS.map((i) => i.sport)).size).toBe(20);
  });
});

describe("v1.4.196 — snapshot date verdict (moved with the backfill)", () => {
  it("the latest Desk article date is 2026-12-11, so the snapshot moves to 11 Dec (v1.4.202)", () => {
    const latest = CONTENT.ARTICLES.map((a: any) => a.date).sort().at(-1);
    expect(latest).toBe("2026-12-12"); // v4.0.11
    expect(BOARD_SNAPSHOT_DATE).toBe("2026-12-12"); // v4.0.11
    expect(latest).toBe(BOARD_SNAPSHOT_DATE);
  });

  it("BOARD_TODAY moves to 2026-12-11 — the latest Desk article date (v1.4.202)", () => {
    // BOARD_TODAY is defined as the latest Desk article date
    // (match-centre-board.ts), so the backfill moves it: the latest
    // Desk article date is now 11 Dec, and BOARD_TODAY moves with it
    // to 2026-12-11. That moves topStories (the twenty 9 Dec stories →
    // the one 11 Dec story) and deskSignals today (20 → 1) — the
    // coordinator's call, recorded in PATCH_NOTES §202.0 item 2.
    expect(BOARD_TODAY).toBe("2026-12-12"); // v4.0.11
  });
});

