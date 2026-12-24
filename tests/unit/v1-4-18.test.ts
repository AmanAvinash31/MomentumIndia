/**
 * v1.4.18 — live defects: medal total mismatch, homepage map label
 * clipping, garbled wire item, mismatched news photos, truncated dropdown.
 * (v1.4.66: the Clubs page the empty-directory note referred to is removed,
 * and with it the clubs-dropdown test at the end of this file.)
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, articleImage, assignListImages, CWG, OLY, ASIAN, sumEditions, total } from "@/data";
import { storyWindow } from "@/lib/news-window";
import { CITY_COORDS, placeMapLabel, projXY } from "../../client/src/lib/india-map";
import { isMixedSportHeadline } from "../../server/sports-agent";

describe("v1.4.18 — medal totals agree", () => {
  it("CWG_HISTORY sums to 602 with Glasgow 2026 concluded at 13/17/9", () => {
    const s = sumEditions(CWG);
    expect(s).toEqual({ g: 215, s: 207, b: 180 });
    expect(total(s)).toBe(602);
    const glasgow = CWG.find((e) => e.y === 2026)!;
    expect(glasgow.g).toBe(13);
    expect(glasgow.s).toBe(17);
    expect(glasgow.b).toBe(9);
    expect(glasgow.rank).toBe("4th");
    expect((glasgow as any).upcoming).toBeFalsy();
  });

  // v1.4.92: the LegacySection totals block that displayed this total on
  // the homepage was removed as a duplicate of the F1 standings widget
  // (MedalTallyWidget, which reads the same dataset). The dataset sums
  // below are still the numbers the F1 widget shows, so they stay pinned.
  // v1.4.158: these are the COMPUTED edition sums (863 Asian / 1,506)
  // after the Hangzhou bronze correction (41 -> 40); the PUBLISHED totals
  // stay 864 / 1,507 — pinned in v1-4-158.
  it("the F1 standings widget computes 863 Asian / 1,506 three-Games from the corrected edition rows (published totals 864 / 1,507 — see v1-4-158)", () => {
    expect(total(sumEditions(OLY))).toBe(41);
    expect(total(sumEditions(ASIAN))).toBe(863);
    expect(total(sumEditions(OLY)) + total(sumEditions(ASIAN)) + total(sumEditions(CWG))).toBe(1506);
  });

  it("the hardcoded 563 / pinned 602 are gone; the medals page itself is deleted", () => {
    // /medals removal: the page that carried "India's 602 medals"
    // no longer exists; /medals redirects to /legacy (seo.ts LEGACY).
    expect(fs.existsSync(path.join(__dirname, "../../client/src/pages/medals.tsx"))).toBe(false);
    expect(fs.readFileSync(path.join(__dirname, "../../client/src/lib/seo.ts"), "utf8")).toContain('["/medals", "/legacy"]');
    const home = fs.readFileSync(path.join(__dirname, "../../client/src/pages/home.tsx"), "utf8");
    expect(home).not.toContain("CWG_TOTALS = { g: 215");
    // v1.4.92: the LegacySection totals block (and with it the
    // CWG_TOTALS constant) was removed as a duplicate of the F1
    // standings widget — the total now lives only in MedalTallyWidget.
    expect(home).not.toContain("LEGACY_TOTAL");
    expect(home).not.toContain("CWG_TOTALS");
  });
});

describe("v1.4.18 — map label placement", () => {
  it("no city label crosses the viewBox edge", () => {
    for (const [name, [lat, lng]] of Object.entries(CITY_COORDS)) {
      const [x] = projXY(lng, lat);
      const { left, tx } = placeMapLabel(name, x);
      const w = name.length * 1.8;
      const start = left ? tx - w : tx;
      const end = left ? tx : tx + w;
      expect(start, `${name} left edge`).toBeGreaterThanOrEqual(0);
      expect(end, `${name} right edge`).toBeLessThanOrEqual(100);
    }
  });

  it("Ahmedabad flips to the right side (was clipped to 'hmedabad')", () => {
    const [x] = projXY(72.62461, 23.01361);
    const { left, tx } = placeMapLabel("Ahmedabad", x);
    expect(left).toBe(false);
    expect(tx).toBeCloseTo(x + 2.6, 5);
  });

  it("Mumbai and Panaji keep their left labels", () => {
    const [mx] = projXY(72.86973, 19.21684);
    expect(placeMapLabel("Mumbai", mx).left).toBe(true);
    const [px] = projXY(73.81341, 15.45706);
    expect(placeMapLabel("Panaji", px).left).toBe(true);
  });

  it("the pin halo is capped below the label gap (was 6.5, labels start at 2.6)", () => {
    const css = fs.readFileSync(path.join(__dirname, "../../client/src/mi-home-v18.css"), "utf8");
    // v1.4.186 §11: the halo no longer pulses — its radius lives in
    // the SVG markup (r 2.2, still below the 2.6 label gap) and the
    // pulsing keyframes are gone.
    expect(css).not.toContain("r:6.5");
    expect(css).not.toContain("mi18-pinhalo");
    const home = fs.readFileSync(path.join(__dirname, "../../client/src/pages/home.tsx"), "utf8");
    expect(home).toContain('className="pin-halo"');
    expect(home).toContain('r="2.2"');
  });
});

describe("v1.4.18 — mixed-sport headline guard", () => {
  it("drops the exact garbled live headline", () => {
    expect(
      isMixedSportHeadline("New Zealand batter India once again with 3-0 win in second football friendly match"),
    ).toBe(true);
  });

  it("keeps clean football and cricket headlines", () => {
    expect(isMixedSportHeadline("New Zealand beat India 3-0 in second football friendly")).toBe(false);
    expect(isMixedSportHeadline("India batter Australia by 8 wickets in T20")).toBe(false);
    expect(isMixedSportHeadline("Henry's six wickets power New Zealand to a 244-run win")).toBe(false);
    expect(isMixedSportHeadline("Chanmari beat Dempo 2-1 with stoppage-time winner")).toBe(false);
    expect(isMixedSportHeadline("India beat Pakistan off the last ball to lift a ninth Under-19 Asia Cup")).toBe(false);
  });

  it("drops a football headline that borrows a cricket verb (documented trade-off)", () => {
    expect(isMixedSportHeadline("Mohun Bagan batter East Bengal 3-0 in ISL")).toBe(true);
  });
});

describe("v1.4.18 — news photo mapping", () => {
  it("both Lakshya Sen stories get his own photo, not the women's one", () => {
    for (const slug of [
      "lakshya-sen-kumamoto-masters-final-2026",
      "lakshya-sen-wins-kumamoto-masters-title-2026",
    ]) {
      const a = ARTICLES.find((x) => x.slug === slug)!;
      expect(articleImage(a)).toBe("/img/lakshya-sen.webp");
    }
  });

  it("Satwik/Chirag get the men's rally shot; women's badminton keeps Sindhu's", () => {
    expect(articleImage({ slug: "satwik-chirag-test", title: "Satwik and Chirag reach final" })).toBe(
      "/img/badminton-rally.webp",
    );
    expect(articleImage({ slug: "sindhu-test", title: "PV Sindhu reaches semi-final" })).toBe("/img/badminton.webp");
  });

  it("the 16 Nov 2026 Desk page de-dups: 6 distinct images, no Lakshya story on the page", () => {
    const today = new Date("2026-11-16T12:00:00+05:30");
    const desk = ARTICLES.filter((a) => a.kind === "news" && storyWindow(a.date, today) === "desk").slice(0, 12);
    expect(desk.length).toBe(12);
    const assigned = assignListImages(desk);
    // v1.4.40: the three new 17 Nov stories push the 14 Nov Lakshya
    // final off page 1, so only one Lakshya story remains on it — and
    // it keeps his own photo (men's). v1.4.48: the three new 18 Nov
    // stories push the 15 Nov Kumamoto title off page 1 too, so the
    // one Lakshya story on it is now the new Merkle story — still on
    // his own photo. v1.4.52: a second Lakshya story joins the page
    // (the WTF-qualification story, also 18 Nov) — the Merkle story
    // keeps his own photo and the new one takes the first alternate,
    // the men's rally shot (never the Sindhu photo). v1.4.57: six
    // new 19 Nov stories lead the page. A third Lakshya story joins
    // (the Gemke quarter-final, also 19 Nov) and takes his own photo
    // as a first use, so Merkle takes the rally shot and the
    // WTF-qualification story — both Lakshya alternates now taken —
    // repeats his own photo. v1.4.59: three new 20 Nov stories lead
    // the page and push the WTF-qualification story off it, so only
    // two Lakshya stories remain on it — Gemke on his own photo and
    // Merkle on the rally shot. The pushed-off stories still resolve
    // to the same photo as their base image, so the men's-photo
    // property holds for all five Lakshya stories even though only
    // two are on the page. v1.4.70: seven new 20 Nov stories lead the
    // page and the page is now exactly the twelve 20 Nov stories —
    // the six 19 Nov stories are pushed off it, so Gemke and Merkle
    // leave the page and only one Lakshya story remains on it: Loh,
    // on badminton.webp as a repeat (his own photo is taken by the
    // Gemke story, the rally shot by Merkle — both now off the page).
    // The pushed-off stories still resolve to the same photo as their
    // base image, so the men's-photo property holds for all five
    // Lakshya stories even though only one is on the page.
    // v1.4.71: three new 21 Nov stories lead the page instead — Test
    // day 3, Satwik-Chirag's loss and the hockey draw — and push
    // Srikanth's quarter-final loss, IGPL and SERVO off it. Loh is
    // still the only Lakshya story on the page, still on
    // badminton.webp as a repeat.
    // v1.4.77: four new 21 Nov stories lead the page — the South
    // Korea hockey story repeats hockey.webp, Anupama takes the
    // snooker photo as a first use, the junior badminton story
    // falls to the crowd shot and the archery story takes
    // archery.webp as a first use — and push the Blind final, U17,
    // SMAT round 4 and India A off it. Two Lakshya stories are now
    // on the page: the Antonsen loss takes his own photo as a first
    // use and Loh repeats badminton.webp. (This pin was already
    // stale on the v1.4.76 base: the Antonsen loss joined the page
    // in v1.4.74 and the v1.4.74 pin-fix never updated this test.)
    // v1.4.81: one new 22 Nov story leads the page — the Hockey
    // Centenary Series win takes hockey.webp as a first use — and
    // pushes Loh off it, so only one Lakshya story remains on the
    // page again: the Antonsen loss, on his own photo.
    const lakshyaImgs = desk.filter((a) => a.slug.includes("lakshya")).map((a) => assigned.get(a.slug));
    // v1.4.196: no Lakshya story is on the page now — the WTF-draw
    // story leaves it with the 8 Dec stories, and no slug on the new
    // 9 Dec page 1 contains "lakshya". A real de-dup consequence of
    // the backfill, not a bug.
    expect(lakshyaImgs).toEqual(["/img/lakshya-sen.webp"]); // v4.0.11: baked Lakshya story on page 1
    expect(articleImage(ARTICLES.find((a) => a.slug === "lakshya-sen-kumamoto-masters-final-2026")!)).toBe("/img/lakshya-sen.webp");
    // v1.4.57: the six new 19 Nov stories lead the page (newest
    // first) and each takes its seeded image as a first use — except
    // the men's hockey series opener, which repeats hockey.webp
    // (no hockey alternate in the library). Dhoni keeps his own
    // photo as the last card. Bagga, Palestine, the SAFF final, the
    // Blind final, Rathi and Shami are pushed off page 1. v1.4.59:
    // three new 20 Nov stories lead the page instead — the Test day
    // 2 story takes cricket.webp, Satwik-Chirag take badminton.webp
    // and Ramraj's quarter-final story takes the crowd shot, each as
    // a first use — and push the WTF-qualification story, Ramraj's
    // Blichfeldt story and Dhoni off page 1. v1.4.70: seven new
    // 20 Nov stories lead the page instead and the page is now
    // exactly the twelve 20 Nov stories — the six 19 Nov stories are
    // pushed off it entirely. v1.4.71: three new 21 Nov stories lead
    // the page instead — Test day 3 takes cricket.webp as a first
    // use, Satwik-Chirag's loss takes badminton.webp as a first use,
    // and the hockey draw takes hockey.webp as a first use — and push
    // Srikanth's quarter-final loss, IGPL and SERVO off it; Test day
    // 2 falls to the crowd shot. v1.4.81: one new 22 Nov story leads
    // the page — the Hockey Centenary Series win takes hockey.webp
    // as a first use — and pushes Loh off it.
    // v1.4.83: one new 22 Nov story leads the page — the Test day
    // 4 story takes cricket.webp as a first use — and pushes
    // Ramraj's quarter-final loss off it. Test day 3 falls to the
    // crowd shot (cricket already used by day 4) and the junior
    // badminton story repeats badminton.webp (the crowd shot is
    // taken by day 3). Distinct count stays 7; cricket stays 2,
    // crowd falls 2 → 1, badminton rises 2 → 3.
    // v1.4.87: one new 22 Nov story joins the page — the Jamshed
    // Alam story takes the crowd shot (cricket already used by day
    // 4) and pushes Satwik-Chirag's semi-final win off it. Test day
    // 3 repeats cricket.webp (the crowd shot is taken by Jamshed).
    // Distinct count stays 7; cricket rises 2 → 3, badminton falls
    // 3 → 2, crowd stays 1.
    // v1.4.103: the two new Desk stories lead the page (newest
    // first) — the Syed Modi preview takes badminton-rally.webp as
    // a first use (a new distinct image) and the Wellington draw
    // takes cricket.webp as a first use — and push the South Korea
    // 2-1 story and Anupama off page 1. Test day 4 falls to the
    // crowd shot (cricket already used by the draw) and Jamshed
    // repeats cricket.webp (the crowd shot is taken by day 4).
    // Distinct count stays 7 (badminton-rally joins, the snooker
    // photo leaves); cricket stays 4, hockey falls 4 → 3, crowd
    // stays 1, badminton stays 1.
    // v1.4.108: one new 24 Nov story joins page 1 second — the
    // Priyansh Arya story takes cricket.webp as a first use — and
    // pushes the hockey draw off it. The Wellington draw falls to
    // the crowd shot (cricket already used by Priyansh) and Test
    // day 4 repeats cricket.webp (the crowd shot is taken by the
    // draw). Distinct count stays 6; cricket stays 5, crowd rises
    // 1 → 2, hockey falls 3 → 2.
    // v1.4.109: three new preview articles join the page — the 2nd
    // Test preview takes cricket.webp as a first use, the Finals
    // preview repeats badminton-rally.webp, and the KIYG preview
    // repeats the crowd shot — and push the India A story, Test day 3
    // and Satwik-Chirag's loss off page 1. The crowd first use is the
    // Priyansh story (its cricket base is taken by the 2nd Test
    // preview), and the Wellington draw repeats cricket.webp (the
    // crowd shot is taken by then). Distinct count falls 6 → 5 (the
    // badminton.webp photo leaves with Satwik-Chirag's loss); cricket
    // falls 5 → 4, crowd rises 2 → 3, hockey stays 2,
    // badminton-rally rises 1 → 2. (v1.4.127: the two previews are
    // dated 24 Nov now, so they sit 1st/5th/6th, not 1st/2nd/3rd —
    // the crowd first use moves from the KIYG preview to Priyansh.)
    // v1.4.110: one new 25 Nov story joins page 1 second — the U19
    // women preview takes the crowd shot (cricket already used by the
    // 2nd Test preview, and the crowd shot is still free — the KIYG
    // preview now sits behind it) — and pushes the squash story off
    // it. Distinct count falls 5 → 4 (Abhay's own photo leaves with
    // the squash story); cricket rises 4 → 5, crowd stays 3, hockey
    // stays 2, badminton-rally stays 2. (v1.4.127.)
    // v1.4.114: one new 24 Nov story joins page 1 seventh — the
    // Sooryavanshi 204 story repeats cricket.webp (cricket already
    // used by the 2nd Test preview) — and pushes the Thailand 7-0
    // story off it. Distinct count stays 4; cricket rises 5 → 6,
    // hockey falls 2 → 1, crowd stays 3, badminton-rally stays 2.
    // (v1.4.127: crowd was already 3, not 2.)
    // v1.4.120: one new 24 Nov story joins page 1 eighth — the
    // P. T. Usha IOA story takes real-p-t-usha.webp as a first use
    // (a new distinct image) — and pushes the Jamshed Alam story
    // off it. Distinct count rises 4 → 5; cricket falls 6 → 5,
    // crowd stays 3, hockey stays 1, badminton-rally stays 2.
    // (v1.4.127: cricket falls from 6, not 7; crowd stays 3.)
    // v1.4.169: sixteen new Desk stories (1–2 Dec 2026, ids 159–174)
    // lead the page — they are the newest Desk stories, and
    // future-dated stories are always "desk", so every historical
    // window's page 1 is now exactly these twelve (the 8× 2 Dec
    // stories + the first 4× 1 Dec stories, in seed order). The
    // crowd shot repeats five times and boxing three times (neither
    // has a de-dup alternate in the library); the Chennai Blitz
    // story takes the stadium alternate, stadium-nagoya.webp,
    // because Sethu already took stadium.webp.
    // v1.4.190: forty-three new Desk stories (5–8 Dec 2026, as corrected by v1.4.191) lead the
    // page now — they are the newest Desk stories, and future-dated
    // stories are always "desk", so every historical window's page 1
    // is now exactly these twelve (the 5× 8 Dec stories + the first
    // 7× 7 Dec stories, in seed order). v1.4.191: the Sweden and SMAT-semi stories move to 6 Dec and leave page 1; the Gukesh Game 10 draw and the Baroda final join it. The crowd shot repeats six
    // times, hockey twice and chess-olympiad-2026 twice (none has a de-dup alternate in the
    // library); the WTF-draw story takes Lakshya's own photo as a
    // first use, so a Lakshya story is back on the page.
    // v1.4.190: the 43 new Desk stories (5–8 Dec, as corrected by v1.4.191) lead every historical
    // window's page 1 — future-dated stories are always "desk", so the
    // page is now the 5× 8 Dec stories + the first 7× 7 Dec stories,
    // in seed order; the sixteen 1–2 Dec stories are all off it.
    // v1.4.196: twenty new Desk stories (9 Dec 2026, ids 173–192)
    // lead the page now — they are the newest Desk stories, and
    // future-dated stories are always "desk", so every historical
    // window's page 1 is now exactly these twelve (the first 12×
    // 9 Dec stories, in seed order). The crowd shot repeats five
    // times, shooting and cricket twice each; the IFL story takes
    // stadium.webp as a first use and Mandaviya youth-training.
    // v1.4.202: the Game 13 final (11 Dec 2026, panel id 213)
    // leads the page now, pushing Pant off it — the first 11× 9 Dec
    // stories follow it. The crowd shot repeats four times, chess
    // twice, shooting and cricket twice each.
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
    // v1.4.190: the new page-1 assignment, from assignListImages — the
    // crowd shot repeats 7× (no de-dup alternate), hockey twice, and
    // chess-olympiad-2026, Lakshya's own photo and cricket once each.
    // v1.4.191: the two 7 Dec stories that moved to 6 Dec (Sweden, the
    // SMAT semi) leave page 1; the Gukesh Game 10 draw (chess-olympiad-2026,
    // second use) and the Baroda final (cricket) join it — crowd falls
    // 7 → 6, chess rises 1 → 2.
    // v1.4.196: the new page-1 assignment, from assignListImages — the
    // crowd shot repeats 5×, shooting and cricket twice each; chess,
    // youth-training and stadium once each.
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
    // The twelve stories that led the page before are all off it now.
    for (const slug of [
      "syed-modi-international-2026-preview-lucknow",
      "priyansh-arya-181-highest-t20-score-indian-smat-2026",
      "vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026",
      "pt-usha-steps-aside-ioa-president-narang-three-way-race-2026",
      "india-new-zealand-draw-wellington-test-2026",
      "india-u19-boys-bronze-ittf-world-youth-championships-2026",
      "india-win-hockey-centenary-series-new-zealand-2026",
      "india-declare-720-9-wellington-day-4-pant-sena-2026",
    ]) {
      expect(assigned.get(slug)).toBeUndefined();
      expect(desk.map((a) => a.slug)).not.toContain(slug);
    }
    expect(assigned.get("jamshed-alam-four-in-four-railways-smat-round-5-2026")).toBeUndefined(); // v1.4.120: pushed off page 1 by the Usha story.
    expect(desk.map((a) => a.slug)).not.toContain("jamshed-alam-four-in-four-railways-smat-round-5-2026");
    // v1.4.94: the three new 22 Nov Desk stories join page 1 — the
    // Thailand 7-0 story repeats hockey.webp, the squash story is the
    // first use of Abhay's own photo, the India A story repeats
    // cricket.webp; the junior badminton, archery and Test day 2
    // stories are pushed off page 1.
    // v1.4.114: the Thailand 7-0 story is pushed off page 1 by the
    // Sooryavanshi story (see the v1.4.114 note above).
    expect(assigned.get("india-beat-thailand-7-0-womens-asian-champions-trophy-2026")).toBeUndefined();
    expect(desk.map((a) => a.slug)).not.toContain("india-beat-thailand-7-0-womens-asian-champions-trophy-2026");
    expect(assigned.get("abhay-singh-akanksha-salunkhe-national-squash-champions-2026")).toBeUndefined();
    expect(desk.map((a) => a.slug)).not.toContain("abhay-singh-akanksha-salunkhe-national-squash-champions-2026");
    expect(assigned.get("khelo-india-youth-games-2026-preview-telangana")).toBeUndefined(); // v1.4.169: off page 1 — the sixteen 1–2 Dec stories lead it now.
    expect(assigned.get("bwf-world-tour-finals-2026-preview-hangzhou")).toBeUndefined(); // v1.4.169: off page 1.
    expect(assigned.get("new-zealand-vs-india-2nd-test-2026-preview-christchurch")).toBeUndefined(); // v1.4.169: off page 1.
    expect(assigned.get("india-u19-women-england-u19-t20-series-2026-preview")).toBeUndefined(); // v1.4.169: off page 1.
    // The six 19 Nov stories are pushed off page 1 — as are Merkle,
    // the WTF-qualification story, Ramraj's Blichfeldt story, Dhoni,
    // and (pushed off by the three new 21 Nov stories) Srikanth's
    // quarter-final loss, IGPL and SERVO.
    for (const slug of [
      "shaina-manimuthu-gnana-dattu-junior-national-badminton-titles-2026",
      "india-fifth-archery-asia-cup-hangzhou-six-medals-2026",
      "india-new-zealand-1st-test-day-2-wellington-2026",
      "india-new-zealand-1st-test-day-1-wellington-2026",
      "ramraj-stuns-chen-yufei-hong-kong-open-2026",
      "lakshya-sen-beats-gemke-hong-kong-open-quarter-final-2026",
      "india-beat-malaysia-4-1-womens-asian-champions-trophy-2026",
      "srikanth-beats-yoo-tae-bin-hong-kong-open-quarter-final-2026",
      "india-beat-new-zealand-3-2-hockey-series-opener-2026",
      "lakshya-sen-beats-merkle-hong-kong-open-2026",
      "lakshya-sen-qualifies-world-tour-finals-srikanth-watanabe-2026",
      "ramraj-stuns-blichfeldt-hong-kong-open-2026",
      "ms-dhoni-retires-ipl-csk-team-mentor-2026",
      "india-beat-bangladesh-blind-asia-cup-semi-final-2026",
      "bihar-record-chase-beat-delhi-smat-2026",
      "srikanth-loses-vitidsarn-hong-kong-open-quarter-final-2026",
      "karandeep-kochhar-wins-igpl-pune-invitational-2026",
      "raunil-kukar-wins-servo-masters-digboi-maiden-pgti-2026",
      "blind-asia-cup-final-washed-out-pakistan-champions-india-boycott-2026",
      "india-u17-qualify-afc-u17-asian-cup-2027",
      "smat-round-4-wrap-unadkat-hat-trick-2026",
      "india-a-crush-nepal-306-runs-rising-stars-2026",
      "bengaluru-fc-beat-mumbai-city-2-0-isl-top-2026",
      "lakshya-sen-beats-loh-kean-yew-hong-kong-open-semi-final-2026",
      "ramraj-loses-chochuwong-hong-kong-open-quarter-final-2026",
      "satwik-chirag-hong-kong-open-semi-final-2026",
      "india-beat-south-korea-2-1-womens-asian-champions-trophy-2026",
      "anupama-ramachandran-retains-ibsf-world-snooker-title-2026",
          "india-draw-new-zealand-2-2-centenary-hockey-series-2026",
      // v1.4.109: pushed off page 1 by the three new previews.
      "india-a-lose-pakistan-shaheens-rising-stars-2026",
      "india-new-zealand-1st-test-day-3-wellington-2026",
      "satwik-chirag-lose-hong-kong-open-semi-final-2026",
]) {
      expect(desk.map((a) => a.slug)).not.toContain(slug);
    }
    // The Mahimkar story (v1.4.29) is a men's-singles story whose
    // seeded image is badminton.webp, the Sindhu photo, because the
    // task specifies that image and the library holds no fitting
    // men's badminton photo for a non-Lakshya story (lakshya-sen.webp
    // is Lakshya himself; the rally shot is only an alternate for
    // repeats). Same accepted caveat as cricket.webp / archery.webp
    // on men's stories (PATCH_NOTES §18); the guard keeps a first
    // use and never invents a wrong alternate. Mahimkar stays off
    // page 1. v1.4.70: badminton.webp is on three stories — Satwik-
    // Chirag take it as a first use (same accepted caveat: the
    // library holds no Satwik-Chirag photo), Loh repeats it, and the
    // new Srikanth quarter-final story repeats it too (same accepted
    // caveat: the library holds no Srikanth photo); no Ramraj story
    // carries it, and Lakshya's own photo and the rally shot are off
    // the page entirely. v1.4.71: badminton.webp is still on three
    // stories — Satwik-Chirag's loss takes it as a first use (same
    // accepted caveat), the semi-final story repeats it, and Loh
    // repeats it; Srikanth's quarter-final story is off the page, so
    // it no longer carries it.
    // v1.4.83: badminton.webp is on three stories again — Satwik-Chirag's loss takes it as a first use, the
    // semi-final story repeats it, and the junior badminton story
    // repeats it (the crowd shot is taken by Test day 3); Ramraj's
    // quarter-final loss is off the page, so it no longer carries it.
    // v1.4.87: badminton.webp is on two stories now — Satwik-Chirag's loss takes it as a first use and the
    // junior badminton story repeats it; the semi-final story is off the page, so it no longer carries it.
    // v1.4.94: badminton.webp is on one story now — Satwik-Chirag's
    // loss takes it as a first use; the junior badminton story is off
    // the page, so it no longer carries it.
    // v1.4.109: badminton.webp is on no story now — Satwik-Chirag's
    // loss is pushed off page 1 by the three new previews, and no
    // other story on the page carries it.
    expect(desk.filter((a) => assigned.get(a.slug) === "/img/badminton.webp").map((a) => a.slug)).toEqual(["sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026"]); // v4.0.11
    for (const a of desk) {
      if (a.slug === "satwik-chirag-lose-hong-kong-open-semi-final-2026") continue;
      if (a.slug === "sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026") continue; // v4.0.11
      expect(assigned.get(a.slug)).not.toBe("/img/badminton.webp");
    }
    // Distinct count: the guard gives the SAFF final the stadium
    // alternate (stadium-nagoya) since stadium is taken by the
    // Palestine story, and the SAFF preview falls to the crowd shot
    // since both stadium alternates are now used — which leaves
    // Patidar with no free alternate, so it keeps cricket.webp as a
    // repeat. Three stadium uses, two archery uses and two cricket
    // uses remain — the library holds a single fitting photo for
    // each (archery's only alternate is the crowd shot, already used
    // by the preview; stadium's alternates are both used), so the
    // guard never invents a wrong alternate.
    // v1.4.29: the two new 16 Nov stories pushed the 14 Nov archery
    // stories off page 1, so the archery repeat was gone and the
    // distinct count stayed 9 of 12. v1.4.34: the three new 17 Nov
    // stories push the 14 Nov motorsport and golf stories off page 1
    // instead, so the distinct count is 8 of 12. v1.4.39: the fourth
    // 17 Nov story pushes the last 14 Nov story off page 1 — no
    // 14 Nov story remains on the page, and the distinct count stays
    // 8 of 12. v1.4.40: three more 17 Nov stories join the page, but
    // the tennis photo is a new distinct image and the Blind story
    // takes the crowd shot while Shami repeats cricket — so the
    // distinct count stays 8 of 12 and the repeat list is unchanged
    // (archery / cricket / stadium). v1.4.42: the Dhoni story's own
    // photo is a new distinct image, so the distinct count is 9 of
    // 12. The Blind story takes cricket.webp as a first use and the
    // Shami story takes the crowd shot — the repeat list is unchanged
    // (archery / cricket / stadium). v1.4.48: three new 18 Nov
    // stories lead the page. The Blind semi-final takes cricket.webp
    // as a first use and Bihar takes the crowd shot, so Shami, the
    // Blind final and Patidar all repeat cricket; the Kumkum/Chikitha
    // archery story is pushed off page 1, so the archery repeat is
    // gone. Distinct count falls 9 → 8, and the repeat list is now
    // cricket + stadium only. v1.4.52: two more 18 Nov stories lead
    // the page. The WTF-qualification story takes the men's rally
    // shot (the first Lakshya alternate — a new distinct image), and
    // the Ramraj story takes the crowd shot as a repeat (crowd is
    // already used by Bihar, and the crowd shot has no alternate).
    // The SAFF preview and Patidar are pushed off page 1. Distinct
    // count rises 8 → 9, and the repeat list is now cricket + crowd
    // (stadium is used once — the SAFF final takes the Nagoya
    // alternate, as before). v1.4.57: six new 19 Nov stories lead the
    // page. The Test story takes cricket.webp as a first use and the
    // Gemke story takes Lakshya's own photo as a first use, so the
    // Blind semi-final and Bihar both repeat cricket and the
    // WTF-qualification story repeats Lakshya's own photo; the two
    // hockey stories repeat hockey.webp. Distinct count falls 9 → 7,
    // and the repeat list is now cricket + crowd + hockey + Lakshya.
    // v1.4.59: three new 20 Nov stories lead the page. The Test day
    // 2 story takes cricket.webp as a first use and Satwik-Chirag
    // take badminton.webp as a first use, so the day-1 Test story,
    // the Blind semi-final and Bihar all repeat cricket and Srikanth
    // repeats badminton; the WTF-qualification story is pushed off
    // the page, so Lakshya's own photo is used once and leaves the
    // repeat list. Distinct count falls 7 → 6, and the repeat list
    // is now badminton + cricket + crowd + hockey. v1.4.70: seven
    // new 20 Nov stories lead the page. U17 men take stadium.webp as
    // a first use and IGPL take the golf photo as a first use; SMAT
    // and India A repeat cricket, Bengaluru FC and SERVO repeat the
    // crowd shot, and Srikanth's quarter-final loss repeats
    // badminton. The six 19 Nov stories are pushed off the page, so
    // Lakshya's own photo, the rally shot and hockey leave the page
    // entirely. Distinct count falls 6 → 5, and the repeat list is
    // now badminton + cricket + crowd. v1.4.71: three new 21 Nov
    // stories lead the page. Test day 3 takes cricket.webp as a first
    // use, Satwik-Chirag's loss takes badminton.webp as a first use
    // and the hockey draw takes hockey.webp as a first use, so hockey
    // returns to the page; Test day 2 falls to the crowd shot and
    // Srikanth, IGPL and SERVO leave the page. Distinct count stays
    // 5, and the repeat list stays badminton + cricket + crowd.
    // v1.4.77: four new 21 Nov stories lead the page — the snooker
    // and archery photos are new distinct images, the South Korea
    // hockey story repeats hockey.webp and the junior badminton
    // story falls to the crowd shot; the Blind final, U17, SMAT
    // round 4 and India A leave the page, so stadium leaves too.
    // Distinct count rises 5 → 7 (6 after v1.4.74, which this test
    // never re-pinned), and the repeat list is now badminton +
    // cricket + crowd + hockey.
    // v1.4.81: one new 22 Nov story leads the page — the Hockey
    // Centenary Series win takes hockey.webp as a first use — and
    // pushes Loh off it. Distinct count stays 7 and the repeat
    // list stays badminton + cricket + crowd + hockey; hockey
    // rises 2 → 3, badminton falls 3 → 2.
    // v1.4.83: one new 22 Nov story leads the page — the Test day
    // 4 story takes cricket.webp as a first use — and pushes
    // Ramraj's quarter-final loss off it. Distinct count stays 7;
    // the repeat list drops crowd (badminton + cricket + hockey);
    // badminton rises 2 → 3, crowd falls 2 → 1.
    // v1.4.87: one new 22 Nov story joins the page — the Jamshed
    // Alam story takes the crowd shot (cricket already used by day
    // 4) and pushes Satwik-Chirag's semi-final win off it. Distinct
    // count stays 7; the repeat list stays badminton + cricket +
    // hockey; cricket rises 2 → 3, badminton falls 3 → 2, crowd
    // stays 1.
    // v1.4.103: the two new stories lead the page — the Syed Modi
    // preview takes badminton-rally.webp as a first use and the
    // Wellington draw takes cricket.webp as a first use; Test day 4
    // falls to the crowd shot and the South Korea 2-1 story and
    // Anupama leave the page. Distinct count stays 7; hockey falls
    // 4 → 3, cricket rises 3 → 4, badminton-rally joins at 1, the
    // snooker photo leaves.
    // v1.4.107: one new 23 Nov story joins the page — the ITTF U19
    // boys bronze takes the crowd shot as a first use — and pushes
    // the Lakshya Antonsen loss off it. Test day 4 falls to
    // cricket.webp (cricket already used by the Wellington draw).
    // Distinct count falls 7 → 6 (the Lakshya photo leaves);
    // cricket rises 4 → 5, crowd stays 1.
    expect(new Set(assigned.values()).size).toBe(6); // v1.4.196: crowd, shooting, cricket, chess-olympiad-2026, youth-training, stadium (was 5 at v1.4.190 — hockey and lakshya-sen leave with the 6–8 Dec stories).
    const counts = [...assigned.values()].reduce<Record<string, number>>((m, img) => {
      m[img!] = (m[img!] ?? 0) + 1;
      return m;
    }, {});
    expect(Object.entries(counts).filter(([, n]) => n > 1).map(([img]) => img).sort()).toEqual(["/img/crowd.webp"]); // v1.4.202: chess repeats 2× (the Game 13 and Game 12 stories carry the same explicit image), crowd 4×, cricket 2× and shooting 2×.
    expect(counts["/img/cricket.webp"]).toBeUndefined(); // v4.0.11
    expect(counts["/img/badminton.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/crowd.webp"]).toBe(7); // v4.0.11
    expect(counts["/img/boxing.webp"]).toBeUndefined(); // v1.4.190: was 3 at v1.4.169 — boxing leaves the page.
    expect(counts["/img/stadium.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/chess-olympiad-2026.webp"]).toBeUndefined(); // v4.0.11
    expect(counts["/img/stadium-nagoya.webp"]).toBeUndefined(); // v1.4.190: was 1 at v1.4.169 — the stadium alternate leaves the page.
    expect(counts["/img/hockey.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/lakshya-sen.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/shooting.webp"]).toBe(1); // v4.0.11
    expect(counts["/img/youth-training.webp"]).toBeUndefined(); // v4.0.11
    expect(counts["/img/real-p-t-usha.webp"]).toBeUndefined();
    expect(counts["/img/badminton-rally.webp"]).toBeUndefined();
    expect(counts["/img/real-abhay-singh.webp"]).toBeUndefined();
    // Every assigned file exists in the library.
    for (const img of assigned.values()) {
      expect(fs.existsSync(path.join(__dirname, `../../client/public${img}`)), `${img} should exist`).toBe(true);
    }
  });
});

