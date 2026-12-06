/**
 * v1.4.127 — two wrong preview dates corrected in content.json:
 *  - HSBC BWF World Tour Finals 2026 preview
 *    (bwf-world-tour-finals-2026-preview-hangzhou): 2026-12-07 -> 2026-11-24.
 *  - Khelo India Youth Games 2026 preview
 *    (khelo-india-youth-games-2026-preview-telangana): 2026-12-09 -> 2026-11-24.
 * Both previews were written 24 Nov 2026. The old dates came from the
 * v1.4.109 "2 days before the event" rule, which dated previews in the
 * future; the live site had already re-published both stories dated
 * 25 Nov from the panel, but content.json still carried the wrong
 * dates — a future deploy + re-seed would have brought them back.
 * Nothing else changes: no other article date, no title/dek/body,
 * no image, no code.
 *
 * Covers: both corrected dates; the full 113-article slug->date map
 * (no other article date changed); the new date-sorted top 10 (the
 * 2nd Test preview now leads; the two previews sit 5th and 6th);
 * both sitemap lastmods; both previews in the Desk window on their
 * own date; PATCH_NOTES starts with the v1.4.127 header and holds
 * the full history below it.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES } from "@/data";
import { storyWindow } from "@/lib/news-window";
import { sitemapEntries } from "@/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const CONTENT = JSON.parse(
  fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
);

/** Every seeded article date after the correction — the v1.4.126 map
 *  with exactly the two preview dates moved to 2026-11-24. */
const EXPECTED_DATES: Record<string, string> = {
  "biten-singh-ironman-703-goa-course-record": "2026-11-01",
  "hangzhou-2022-historic-107-medals-benchmark": "2023-10-08",
  "khelo-india-2026-31-outlay": "2026-08-23",
  "road-to-los-angeles-2028": "2026-06-15",
  "asian-para-games-2026-preview": "2026-10-05",
  "tactical-metamorphosis-indian-hockey": "2026-10-02",
  "satwik-chirag-badminton-doubles-dynasty": "2026-09-15",
  "sheetal-devi-para-archery-phenomenon": "2026-09-08",
  "lakshya-sen-wins-kumamoto-masters-title-2026": "2026-11-15",
  "lakshya-sen-kumamoto-masters-final-2026": "2026-11-14",
  "india-beat-bhutan-saff-championship-final-2026": "2026-11-14",
  "syed-mushtaq-ali-trophy-opening-day-2026": "2026-11-14",
  "india-beat-pakistan-u19-asia-cup-final-2026": "2026-11-14",
  "atiqa-mir-fia-girls-on-track-rising-stars-2026": "2026-11-14",
  "jasmine-shekar-wins-wpgt-jaipur-second-title-2026": "2026-11-14",
  "pratibha-kandara-gursehaj-sandhu-indian-round-golds-shillong": "2026-11-14",
  "six-indians-advance-ibsf-world-snooker-championships-indore": "2026-11-14",
  "augustine-boby-beats-shetty-0032-fmsci-round-2-coimbatore": "2026-11-14",
  "assam-sahana-begum-krishna-das-para-swimming-medals-bhopal": "2026-11-13",
  "ladakh-marathon-siachen-ultra-180km-announced": "2026-11-13",
  "bhullar-wins-phoenix-invitational-hyderabad-playoff": "2026-11-13",
  "senior-national-archery-championships-shillong-compound-events": "2026-11-13",
  "national-para-swimming-championships-bhopal-racing-begins": "2026-11-13",
  "henry-six-wickets-new-zealand-244-run-win-cricket": "2026-11-13",
  "india-issf-world-championships-2026-13-medals-three-olympic-quotas": "2026-11-13",
  "india-dakar-youth-olympics-2026-10-medals": "2026-11-13",
  "east-bengal-beat-gokulam-kerala-iwl-opener-fazila": "2026-11-13",
  "shillong-lajong-beat-sreenidi-deccan-2-1-ifl": "2026-11-13",
  "priyansh-parneet-top-compound-qualification-national-archery": "2026-11-13",
  "womens-under-23-t20-trophy-2026-squads-named-cricket": "2026-11-13",
  "india-to-miss-sultan-azlan-shah-cup-2026-hockey": "2026-11-13",
  "india-boxing-golden-double-dakar-youth-olympics": "2026-11-12",
  "india-lose-5-0-new-zealand-football-friendly-auckland": "2026-11-12",
  "rishabh-pant-cleared-joins-india-test-squad-new-zealand-cricket": "2026-11-12",
  "saptak-talwar-lone-indian-dp-world-tour-2027": "2026-11-11",
  "rain-washes-out-third-odi-hamilton-cricket": "2026-11-10",
  "manu-bhaker-esha-singh-divya-25m-pistol-team-gold-issf-worlds": "2026-11-10",
  "india-womens-hockey-squad-asian-champions-trophy-bhopal-2026": "2026-11-10",
  "linette-beats-tjen-chennai-open-singles-final": "2026-11-09",
  "monduro-6-0-flags-off-tawang-25-riders": "2026-11-09",
  "india-beat-new-zealand-2nd-odi-four-runs-cricket": "2026-11-07",
  "adkar-bhosale-first-all-indian-pair-wta-doubles-final": "2026-11-07",
  "pranesh-wins-chola-chess-open-chennai": "2026-11-07",
  "maaya-rajeshwaran-chennai-open-quarter-final": "2026-11-06",
  "pro-kabaddi-league-season-13-skip-2026": "2026-11-06",
  "india-japan-asian-champions-trophy-final-sixth-title": "2026-11-05",
  "ranji-trophy-round-4-tripura-stun-saurashtra-cricket": "2026-11-05",
  "bihar-win-senior-womens-t20-trophy-plate-final-cricket": "2026-11-04",
  "velavan-senthilkumar-wins-czech-open-squash-title": "2026-11-03",
  "manav-thakkar-wins-wtt-feeder-chennai-maiden-title": "2026-11-01",
  "kumkum-chikitha-national-archery-finals-shillong-2026": "2026-11-15",
  "sayan-ghosh-4-28-karnataka-smat-2026": "2026-11-14",
  "chanmari-beat-dempo-stoppage-time-winner-ifl-2026": "2026-11-15",
  "india-u20-women-bronze-asia-rugby-sevens-2026": "2026-11-15",
  "india-pakistan-saff-championship-final-preview-2026": "2026-11-16",
  "patidar-135-madhya-pradesh-smat-round-2-2026": "2026-11-16",
  "mahimkar-double-crown-maharashtra-open-badminton-2026": "2026-11-16",
  "ms-dhoni-retires-ipl-csk-team-mentor-2026": "2026-11-17",
  "dhruv-bagga-beats-dhiraj-national-archery-finals-shillong-2026": "2026-11-17",
  "india-beat-palestine-4-1-afc-u17-asian-cup-qualifiers-2026": "2026-11-17",
  "india-beat-pakistan-saff-championship-final-2026": "2026-11-17",
  "pakistan-beat-india-blind-t20-asia-cup-final-2026": "2026-11-17",
  "arjun-rathi-stuns-karan-singh-m25-bhubaneswar-2026": "2026-11-17",
  "shami-traded-rajasthan-royals-curran-lucknow-2026": "2026-11-17",
  "lakshya-sen-beats-merkle-hong-kong-open-2026": "2026-11-18",
  "india-beat-bangladesh-blind-asia-cup-semi-final-2026": "2026-11-18",
  "bihar-record-chase-beat-delhi-smat-2026": "2026-11-18",
  "lakshya-sen-qualifies-world-tour-finals-srikanth-watanabe-2026": "2026-11-18",
  "ramraj-stuns-blichfeldt-hong-kong-open-2026": "2026-11-18",
  "india-new-zealand-1st-test-day-1-wellington-2026": "2026-11-19",
  "ramraj-stuns-chen-yufei-hong-kong-open-2026": "2026-11-19",
  "lakshya-sen-beats-gemke-hong-kong-open-quarter-final-2026": "2026-11-19",
  "india-beat-malaysia-4-1-womens-asian-champions-trophy-2026": "2026-11-19",
  "srikanth-beats-yoo-tae-bin-hong-kong-open-quarter-final-2026": "2026-11-19",
  "india-beat-new-zealand-3-2-hockey-series-opener-2026": "2026-11-19",
  "india-new-zealand-1st-test-day-2-wellington-2026": "2026-11-20",
  "satwik-chirag-hong-kong-open-semi-final-2026": "2026-11-20",
  "ramraj-loses-chochuwong-hong-kong-open-quarter-final-2026": "2026-11-20",
  "lakshya-sen-beats-loh-kean-yew-hong-kong-open-semi-final-2026": "2026-11-20",
  "blind-asia-cup-final-washed-out-pakistan-champions-india-boycott-2026": "2026-11-20",
  "india-u17-qualify-afc-u17-asian-cup-2027": "2026-11-20",
  "smat-round-4-wrap-unadkat-hat-trick-2026": "2026-11-20",
  "india-a-crush-nepal-306-runs-rising-stars-2026": "2026-11-20",
  "bengaluru-fc-beat-mumbai-city-2-0-isl-top-2026": "2026-11-20",
  "srikanth-loses-vitidsarn-hong-kong-open-quarter-final-2026": "2026-11-20",
  "karandeep-kochhar-wins-igpl-pune-invitational-2026": "2026-11-20",
  "raunil-kukar-wins-servo-masters-digboi-maiden-pgti-2026": "2026-11-20",
  "india-u17-women-qualify-afc-u17-womens-asian-cup-2027": "2026-10-11",
  "sonalben-patel-first-india-medal-world-para-table-tennis-2026": "2026-11-18",
  "india-new-zealand-1st-test-day-3-wellington-2026": "2026-11-21",
  "satwik-chirag-lose-hong-kong-open-semi-final-2026": "2026-11-21",
  "india-draw-new-zealand-2-2-centenary-hockey-series-2026": "2026-11-21",
  "lakshya-sen-loses-antonsen-hong-kong-open-semi-final-2026": "2026-11-21",
  "india-beat-south-korea-2-1-womens-asian-champions-trophy-2026": "2026-11-21",
  "anupama-ramachandran-retains-ibsf-world-snooker-title-2026": "2026-11-21",
  "shaina-manimuthu-gnana-dattu-junior-national-badminton-titles-2026": "2026-11-21",
  "india-fifth-archery-asia-cup-hangzhou-six-medals-2026": "2026-11-21",
  "india-declare-720-9-wellington-day-4-pant-sena-2026": "2026-11-22",
  "india-win-hockey-centenary-series-new-zealand-2026": "2026-11-22",
  "jamshed-alam-four-in-four-railways-smat-round-5-2026": "2026-11-22",
  "india-beat-thailand-7-0-womens-asian-champions-trophy-2026": "2026-11-22",
  "abhay-singh-akanksha-salunkhe-national-squash-champions-2026": "2026-11-22",
  "india-a-lose-pakistan-shaheens-rising-stars-2026": "2026-11-22",
  "india-new-zealand-draw-wellington-test-2026": "2026-11-23",
  "syed-modi-international-2026-preview-lucknow": "2026-11-24",
  "india-u19-boys-bronze-ittf-world-youth-championships-2026": "2026-11-23",
  "priyansh-arya-181-highest-t20-score-indian-smat-2026": "2026-11-24",
  "new-zealand-vs-india-2nd-test-2026-preview-christchurch": "2026-11-25",
  "bwf-world-tour-finals-2026-preview-hangzhou": "2026-11-24",
  "khelo-india-youth-games-2026-preview-telangana": "2026-11-24",
  "india-u19-women-england-u19-t20-series-2026-preview": "2026-11-25",
  "vaibhav-sooryavanshi-204-fastest-list-a-double-century-uae-2026": "2026-11-24",
  "pt-usha-steps-aside-ioa-president-narang-three-way-race-2026": "2026-11-24",
  "minakshi-rishi-jugnoo-bronze-world-boxing-cup-finals-2026": "2026-12-01",
  "gukesh-loses-sindarov-world-chess-championship-game-6-2026": "2026-12-01",
  "chennai-blitz-beat-ahmedabad-defenders-pvl-season-5-opener-2026": "2026-12-01",
  "smat-super-league-opening-day-rajasthan-vidarbha-andhra-baroda-2026": "2026-12-01",
  "india-beat-singapore-8-3-ittf-mixed-team-world-cup-2026": "2026-12-01",
  "ketan-kushwaha-captain-india-youth-hockey5s-world-cup-2026": "2026-12-01",
  "mohammedan-sporting-withdraw-ifl-financial-crisis-2026": "2026-12-01",
  "india-new-zealand-christchurch-test-drawn-series-0-0-2026": "2026-12-01",
  "hong-kong-beat-india-8-4-ittf-mixed-team-world-cup-2026": "2026-12-02",
  "northeast-united-beat-punjab-fc-3-0-isl-2026": "2026-12-02",
  "sethu-fc-beat-juba-sangha-6-0-iwl-sushmita-hat-trick-2026": "2026-12-02",
  "jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026": "2026-12-02",
  "korea-republic-beat-india-8-5-ittf-mixed-team-world-cup-2026": "2026-12-02",
  "pvl-season-5-day-2-goa-delhi-wins-2026": "2026-12-02",
  "naina-harsh-choudhary-bronze-world-boxing-cup-finals-2026": "2026-12-02",
  "samara-shankar-tianna-crasto-youth-gymnastics-nationals-grade-10-2026": "2026-12-02",
};

const CORRECTED = [
  "bwf-world-tour-finals-2026-preview-hangzhou",
  "khelo-india-youth-games-2026-preview-telangana",
] as const;

describe("v1.4.127 — the two preview dates are 24 Nov 2026", () => {
  it("both previews are dated 2026-11-24, in content.json and in ARTICLES", () => {
    for (const slug of CORRECTED) {
      const raw = CONTENT.ARTICLES.find((x: any) => x.slug === slug);
      expect(raw, `seeded article missing: ${slug}`).toBeDefined();
      expect(raw.date).toBe("2026-11-24");
      const a = ARTICLES.find((x) => x.slug === slug)!;
      expect(a.date).toBe("2026-11-24");
      expect(a.date).not.toBe("2026-12-07");
      expect(a.date).not.toBe("2026-12-09");
    }
  });

  it("no other article date changed — the full 129-article date map", () => {
    expect(CONTENT.ARTICLES).toHaveLength(129); // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129.
    const got: Record<string, string> = {};
    for (const a of CONTENT.ARTICLES) got[a.slug] = a.date;
    expect(got).toEqual(EXPECTED_DATES);
    // The two corrected dates are the only ones that differ from the
    // v1.4.126 map (2026-12-07 / 2026-12-09): neither old date survives
    // anywhere in content.json.
    const raw = fs.readFileSync(
      path.join(ROOT, "client/src/data/content.json"),
      "utf8",
    );
    expect(raw).not.toContain("2026-12-07");
    expect(raw).not.toContain("2026-12-09");
  });

  it("the date-sorted top 10: the sixteen 1–2 Dec stories lead; the 2nd Test preview now sits 17th, the two previews 21st and 22nd", () => {
    expect(ARTICLES).toHaveLength(131); // v1.4.169: +16 → 131 (129 seeded + 2 BLOGS analysis entries).
    expect(ARTICLES.slice(0, 10).map((a) => a.slug)).toEqual([
      "hong-kong-beat-india-8-4-ittf-mixed-team-world-cup-2026",
      "northeast-united-beat-punjab-fc-3-0-isl-2026",
      "sethu-fc-beat-juba-sangha-6-0-iwl-sushmita-hat-trick-2026",
      "jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026",
      "korea-republic-beat-india-8-5-ittf-mixed-team-world-cup-2026",
      "pvl-season-5-day-2-goa-delhi-wins-2026",
      "naina-harsh-choudhary-bronze-world-boxing-cup-finals-2026",
      "samara-shankar-tianna-crasto-youth-gymnastics-nationals-grade-10-2026",
      "minakshi-rishi-jugnoo-bronze-world-boxing-cup-finals-2026",
      "gukesh-loses-sindarov-world-chess-championship-game-6-2026",
    ]);
  });

  it("both stories are in the sitemap with lastmod 2026-11-24, and in the Desk window on 24 Nov", () => {
    const sitemap = new Map(sitemapEntries().map((e) => [e.path, e.lastmod]));
    for (const slug of CORRECTED) {
      expect(sitemap.get(`/news/${slug}`)).toBe("2026-11-24");
      expect(storyWindow("2026-11-24", new Date("2026-11-24T12:00:00+05:30"))).toBe("desk");
    }
  });
});

describe("v1.4.127 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.127 header in history and holds the full history", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.127 (on v1.4.126)");
    expect(notes).toContain("# PATCH NOTES — v1.4.126 (on v1.4.125)");
    expect(notes).toContain("# PATCH NOTES — v1.4.125 (on v1.4.124)");
    expect(notes.split("\n").length).toBeGreaterThan(6902);
    expect(notes).toContain("bwf-world-tour-finals-2026-preview-hangzhou");
    expect(notes).toContain("khelo-india-youth-games-2026-preview-telangana");
    expect(notes).toContain("2026-12-07");
    expect(notes).toContain("2026-12-09");
  });
});
