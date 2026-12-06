/**
 * v1.4.49 — "Read our story" duplication: the news was coming twice,
 * once above the image and once below it (Aman, 19 Nov 2026).
 *
 * Root cause: ArticlePage rendered `body` as the standfirst above the
 * photo and then rendered `paras` below it. For the 39 seeds whose
 * `paras` joined are the `body` (the v1.4.29+ Desk seeds), the whole
 * story appeared twice. The standfirst is the `dek`; when there is no
 * dek and the body IS the paras joined, there is no standfirst to
 * show — the story already renders below the image.
 *
 * The "Read our story" link itself was never duplicated: /news shows
 * exactly one per Desk card (12 links / 12 cards) and the homepage
 * exactly one per desk card (4 / 4), verified live in the pre-fix
 * smoke. The duplication was on the article page the link opens.
 */
import { describe, it, expect } from "vitest";
import { ARTICLES } from "@/data";
import { articleStandfirst } from "@/lib/article-standfirst";

// The 79 stories whose paras joined are the body — the duplication
// class. Verified against content.json; if a future seed joins this
// class, the standfirst rule below still holds for it. (v1.4.52: the
// two new 18 Nov stories join it — Lakshya WTF qualification and
// Ramraj stuns Blichfeldt — both single-paragraph drafts with a dek.
// v1.4.57: the six new 19 Nov stories join it — all single-paragraph
// drafts with a dek. v1.4.59: the three new 20 Nov stories join it —
// all single-paragraph drafts with a dek. v1.4.61: the two new
// 20 Nov stories join it — both single-paragraph drafts with a dek.
// v1.4.70: the nine new stories join it — seven dated 20 Nov 2026
// (U17 men, SMAT round 4, India A, Bengaluru FC, Srikanth
// quarter-final, IGPL Pune, SERVO Masters), Sonalben Patel dated
// 18 Nov 2026, and the U17 women dated 11 Oct 2026 — all
// single-paragraph drafts with a dek. v1.4.71: the three new 21 Nov
// stories join it — Test day 3, Satwik-Chirag lose Hong Kong Open
// SF, Hockey 2-2 — all single-paragraph drafts with a dek.
// v1.4.74: the one new 21 Nov story joins it — Lakshya loses Hong
// Kong Open SF to Antonsen — a single-paragraph draft with a dek.)
// v1.4.77: the four new 21 Nov stories join it — Women's ACT South
// Korea 2-1, Anupama retains IBSF snooker title, Junior National
// badminton finals, Archery Asia Cup fifth — all single-paragraph
// drafts with a dek.
// v1.4.81: the one new 22 Nov story joins it — Hockey Centenary
// Series 1-0 — a single-paragraph draft with a dek.
// v1.4.83: the one new 22 Nov story joins it — Test day 4
// Wellington, India declare 720/9 — a single-paragraph draft with
// a dek.
// v1.4.87: the one new 22 Nov story joins it — Jamshed Alam four
// in four, Railways beat Saurashtra, SMAT round 5 — a
// single-paragraph draft with a dek.
// v1.4.103: the two new stories join it — Wellington Test draw
// dated 23 Nov 2026 and Syed Modi preview dated 24 Nov 2026 —
// both single-paragraph drafts with a dek.
// v1.4.107: the one new story joins it — ITTF U19 boys bronze
// dated 23 Nov 2026 — a single-paragraph draft with a dek.
// v1.4.108: the one new story joins it — Priyansh Arya 181 dated
// 24 Nov 2026 — a single-paragraph draft with a dek.
// v1.4.109: the three new stories join it — 2nd Test preview
// dated 25 Nov 2026, BWF World Tour Finals preview dated 7 Dec 2026
// and Khelo India Youth Games preview dated 9 Dec 2026 — all
// single-paragraph drafts with a dek.
// v1.4.110: the one new story joins it — India U19 Women vs England
// T20 series preview dated 25 Nov 2026 — a single-paragraph draft
// with a dek.
// v1.4.169: the sixteen new stories join it — ids 159–174 dated
// 1–2 Dec 2026 — all single-paragraph drafts with a dek.
const DUPLICATED_SLUGS = [
  "kumkum-chikitha-national-archery-finals-shillong-2026",
  "sayan-ghosh-4-28-karnataka-smat-2026",
  "chanmari-beat-dempo-stoppage-time-winner-ifl-2026",
  "india-u20-women-bronze-asia-rugby-sevens-2026",
  "india-pakistan-saff-championship-final-preview-2026",
  "patidar-135-madhya-pradesh-smat-round-2-2026",
  "mahimkar-double-crown-maharashtra-open-badminton-2026",
  "ms-dhoni-retires-ipl-csk-team-mentor-2026",
  "dhruv-bagga-beats-dhiraj-national-archery-finals-shillong-2026",
  "india-beat-palestine-4-1-afc-u17-asian-cup-qualifiers-2026",
  "india-beat-pakistan-saff-championship-final-2026",
  "pakistan-beat-india-blind-t20-asia-cup-final-2026",
  "arjun-rathi-stuns-karan-singh-m25-bhubaneswar-2026",
  "shami-traded-rajasthan-royals-curran-lucknow-2026",
  "lakshya-sen-beats-merkle-hong-kong-open-2026",
  "india-beat-bangladesh-blind-asia-cup-semi-final-2026",
  "bihar-record-chase-beat-delhi-smat-2026",
  "lakshya-sen-qualifies-world-tour-finals-srikanth-watanabe-2026",
  "ramraj-stuns-blichfeldt-hong-kong-open-2026",
  "india-new-zealand-1st-test-day-1-wellington-2026",
  "ramraj-stuns-chen-yufei-hong-kong-open-2026",
  "lakshya-sen-beats-gemke-hong-kong-open-quarter-final-2026",
  "india-beat-malaysia-4-1-womens-asian-champions-trophy-2026",
  "srikanth-beats-yoo-tae-bin-hong-kong-open-quarter-final-2026",
  "india-beat-new-zealand-3-2-hockey-series-opener-2026",
  "india-new-zealand-1st-test-day-2-wellington-2026",
  "satwik-chirag-hong-kong-open-semi-final-2026",
  "ramraj-loses-chochuwong-hong-kong-open-quarter-final-2026",
  "lakshya-sen-beats-loh-kean-yew-hong-kong-open-semi-final-2026",
  "blind-asia-cup-final-washed-out-pakistan-champions-india-boycott-2026",
  "india-u17-qualify-afc-u17-asian-cup-2027",
  "smat-round-4-wrap-unadkat-hat-trick-2026",
  "india-a-crush-nepal-306-runs-rising-stars-2026",
  "bengaluru-fc-beat-mumbai-city-2-0-isl-top-2026",
  "srikanth-loses-vitidsarn-hong-kong-open-quarter-final-2026",
  "karandeep-kochhar-wins-igpl-pune-invitational-2026",
  "raunil-kukar-wins-servo-masters-digboi-maiden-pgti-2026",
  "india-u17-women-qualify-afc-u17-womens-asian-cup-2027",
  "sonalben-patel-first-india-medal-world-para-table-tennis-2026",
  "india-new-zealand-1st-test-day-3-wellington-2026",
  "satwik-chirag-lose-hong-kong-open-semi-final-2026",
  "india-draw-new-zealand-2-2-centenary-hockey-series-2026",
  "lakshya-sen-loses-antonsen-hong-kong-open-semi-final-2026",
  "india-beat-south-korea-2-1-womens-asian-champions-trophy-2026",
  "anupama-ramachandran-retains-ibsf-world-snooker-title-2026",
  "shaina-manimuthu-gnana-dattu-junior-national-badminton-titles-2026",
  "india-fifth-archery-asia-cup-hangzhou-six-medals-2026",
  "india-win-hockey-centenary-series-new-zealand-2026",
  "india-declare-720-9-wellington-day-4-pant-sena-2026",
  "jamshed-alam-four-in-four-railways-smat-round-5-2026",
  "india-beat-thailand-7-0-womens-asian-champions-trophy-2026",
  "abhay-singh-akanksha-salunkhe-national-squash-champions-2026",
  "india-a-lose-pakistan-shaheens-rising-stars-2026",
  "india-new-zealand-draw-wellington-test-2026",
  "syed-modi-international-2026-preview-lucknow",
  "india-u19-boys-bronze-ittf-world-youth-championships-2026",
  "priyansh-arya-181-highest-t20-score-indian-smat-2026",
  "new-zealand-vs-india-2nd-test-2026-preview-christchurch",
  "bwf-world-tour-finals-2026-preview-hangzhou",
  "khelo-india-youth-games-2026-preview-telangana",
  "india-u19-women-england-u19-t20-series-2026-preview",
  "vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026", // v1.4.114: paras carries the same text as the body.
  "pt-usha-steps-aside-ioa-president-narang-three-way-race-2026", // v1.4.120: paras carries the same text as the body.
  "minakshi-rishi-jugnoo-bronze-world-boxing-cup-finals-2026", // v1.4.169: paras carries the same text as the body.
  "gukesh-loses-sindarov-world-chess-championship-game-6-2026", // v1.4.169: paras carries the same text as the body.
  "chennai-blitz-beat-ahmedabad-defenders-pvl-season-5-opener-2026", // v1.4.169: paras carries the same text as the body.
  "smat-super-league-opening-day-rajasthan-vidarbha-andhra-baroda-2026", // v1.4.169: paras carries the same text as the body.
  "india-beat-singapore-8-3-ittf-mixed-team-world-cup-2026", // v1.4.169: paras carries the same text as the body.
  "ketan-kushwaha-captain-india-youth-hockey5s-world-cup-2026", // v1.4.169: paras carries the same text as the body.
  "mohammedan-sporting-withdraw-ifl-financial-crisis-2026", // v1.4.169: paras carries the same text as the body.
  "india-new-zealand-christchurch-test-drawn-series-0-0-2026", // v1.4.169: paras carries the same text as the body.
  "hong-kong-beat-india-8-4-ittf-mixed-team-world-cup-2026", // v1.4.169: paras carries the same text as the body.
  "northeast-united-beat-punjab-fc-3-0-isl-2026", // v1.4.169: paras carries the same text as the body.
  "sethu-fc-beat-juba-sangha-6-0-iwl-sushmita-hat-trick-2026", // v1.4.169: paras carries the same text as the body.
  "jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026", // v1.4.169: paras carries the same text as the body.
  "korea-republic-beat-india-8-5-ittf-mixed-team-world-cup-2026", // v1.4.169: paras carries the same text as the body.
  "pvl-season-5-day-2-goa-delhi-wins-2026", // v1.4.169: paras carries the same text as the body.
  "naina-harsh-choudhary-bronze-world-boxing-cup-finals-2026", // v1.4.169: paras carries the same text as the body.
  "samara-shankar-tianna-crasto-youth-gymnastics-nationals-grade-10-2026", // v1.4.169: paras carries the same text as the body.
];

describe("v1.4.49 article standfirst (no story twice)", () => {
  it("the duplication class is exactly these 79 stories", () => {
    const found = ARTICLES.filter(
      (a: any) => (a.paras ?? []).join(" ") === a.body,
    ).map((a: any) => a.slug);
    expect(found.sort()).toEqual([...DUPLICATED_SLUGS].sort());
  });

  it("stories with a dek show the dek as the standfirst, not the body", () => {
    for (const slug of DUPLICATED_SLUGS) {
      const a = ARTICLES.find((x: any) => x.slug === slug) as any;
      if (a.dek) {
        expect(articleStandfirst(a)).toBe(a.dek.trim());
        expect(articleStandfirst(a)).not.toBe(a.body);
      }
    }
    // The three new run-19 stories, by name: dek above the image, full
    // story below it — never the full story twice.
    const lakshya = ARTICLES.find(
      (x: any) => x.slug === "lakshya-sen-beats-merkle-hong-kong-open-2026",
    ) as any;
    expect(articleStandfirst(lakshya)).toBe(
      "Lakshya Sen came from a game down to beat France's Arnaud Merkle 14-21, 21-16, 25-23 in a 69-minute thriller at the Hong Kong Open on Wednesday, keeping his bid for the season-ending finals in Hangzhou on track.",
    );
  });

  it("stories with no dek and body == paras joined show no standfirst", () => {
    // Blind final, Rathi, Shami: the story renders once, below the
    // image, as the article paragraphs.
    for (const slug of [
      "pakistan-beat-india-blind-t20-asia-cup-final-2026",
      "arjun-rathi-stuns-karan-singh-m25-bhubaneswar-2026",
      "shami-traded-rajasthan-royals-curran-lucknow-2026",
    ]) {
      const a = ARTICLES.find((x: any) => x.slug === slug) as any;
      expect(a.dek).toBeFalsy();
      expect(articleStandfirst(a)).toBeNull();
    }
  });

  it("every other story keeps its standfirst (dek, else body)", () => {
    for (const a of ARTICLES as any[]) {
      if (DUPLICATED_SLUGS.includes(a.slug)) continue;
      const want = ((a.dek && a.dek.trim()) || a.body || "").trim() || null;
      expect(articleStandfirst(a)).toBe(want);
    }
  });

  it("helper edge cases", () => {
    expect(articleStandfirst({ body: "Only text", paras: ["Only text"] })).toBeNull();
    expect(articleStandfirst({ body: "Intro", paras: ["Intro", "More"] })).toBe("Intro");
    expect(articleStandfirst({ dek: "Short dek", body: "Long body", paras: ["Long body"] })).toBe("Short dek");
    expect(articleStandfirst({ dek: "  ", body: "", paras: [] })).toBeNull();
    expect(articleStandfirst({})).toBeNull();
  });
});
