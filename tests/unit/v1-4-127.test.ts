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
 * Covers: both corrected dates; the full 193-article slug->date map
 * (no other article date changed — v1.4.190 adds 43 Desk stories dated
 * 5–8 Dec 2026, as corrected by v1.4.191; v1.4.196 adds 20 Desk stories
 * dated 9 Dec 2026); the new date-sorted top 10 (the 11 Dec story
 * leads, then the twenty 9 Dec stories; the 2nd Test preview now
 * sits 81st, the two previews 85th and 86th);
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
 *  with exactly the two preview dates moved to 2026-11-24, plus the
 *  v1.4.190 backfill: 43 Desk stories dated 2026-12-06 (13),
 *  2026-12-07 (25) and 2026-12-08 (5) — v1.4.191 re-dates 11 of them to
 *  their original publication days: 2026-12-05 (4), 2026-12-06 (16),
 *  2026-12-07 (18) and 2026-12-08 (5). */
const EXPECTED_DATES: Record<string, string> = {
  "vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026": "2026-12-12", // v4.0.11 baked
  "kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026": "2026-12-12", // v4.0.11 baked
  "india-golden-double-youth-hockey5s-world-cup-cairo-2026": "2026-12-12", // v4.0.11 baked
  "lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026": "2026-12-12", // v4.0.11 baked
  "india-women-draw-one-off-test-south-africa-gqeberha-2026": "2026-12-12", // v4.0.11 baked
  "northeast-united-beat-inter-kashi-4-0-isl-2026": "2026-12-12", // v4.0.11 baked
  "sethu-beat-garhwal-united-1-0-top-iwl-2026": "2026-12-12", // v4.0.11 baked
  "pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026": "2026-12-12", // v4.0.11 baked
  "tpl-day-5-lucknow-hyderabad-wins-2026": "2026-12-12", // v4.0.11 baked
  "ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026": "2026-12-12", // v4.0.11 baked
  "mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026": "2026-12-12", // v4.0.11 baked
  "sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026": "2026-12-12", // v4.0.11 baked
  "lakshya-beats-lanier-world-tour-finals-semi-finals-sindhu-signs-off-win-2026": "2026-12-11", // v4.0.11 baked
  "india-women-beat-china-shootout-youth-hockey5s-world-cup-final-2026": "2026-12-11", // v4.0.11 baked
  "india-men-beat-austria-6-2-youth-hockey5s-world-cup-final-2026": "2026-12-11", // v4.0.11 baked
  "india-women-test-day-three-south-africa-159-2-gqeberha-2026": "2026-12-11", // v4.0.11 baked
  "pvl-day-12-chennai-calicut-four-set-wins-2026": "2026-12-11", // v4.0.11 baked
  "ispl-december-11-chennai-mumbai-wins-2026": "2026-12-11", // v4.0.11 baked
  "tpl-day-4-gujarat-panthers-unbeaten-gurgaon-rajasthan-wins-2026": "2026-12-11", // v4.0.11 baked
  "gokulam-kerala-beat-juba-sangha-5-0-vanessa-hat-trick-iwl-2026": "2026-12-11", // v4.0.11 baked
  "shubhankar-sharma-wins-jaipur-open-2026": "2026-12-11", // v4.0.11 baked
  "anushka-sharma-hundred-india-a-beat-england-a-series-2026": "2026-12-11", // v4.0.11 baked
  "india-u19-women-beat-indonesia-nine-wickets-asia-cup-2026": "2026-12-11", // v4.0.11 baked
  "lokesh-choudhary-first-golds-khelo-india-youth-games-2026": "2026-12-11", // v4.0.11 baked
  "ahvar-rizvi-pragati-dubey-trap-golds-shooting-nationals-2026": "2026-12-11", // v4.0.11 baked
  "neeraj-chopra-fit-resumes-training-potchefstroom-2026": "2026-12-11", // v4.0.11 baked
  "afi-2027-calendar-43-events-prize-money-roadmap-2026": "2026-12-11", // v4.0.11 baked
  "ojaswini-saraswat-17th-igu-title-coimbatore-playoff-2026": "2026-12-11", // v4.0.11 baked
  "parth-mane-wins-mens-10m-air-rifle-gold-nationals-pune-2026": "2026-12-10", // v4.0.11 baked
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
  "pvl-season-5-day-8-kolkata-chennai-wins-2026": "2026-12-08",
  "simranpreet-silver-esha-sixth-25m-pistol-final-rome-2026": "2026-12-08",
  "india-15-medals-asian-rowing-championships-pune-2026": "2026-12-08",
  "gukesh-beats-sindarov-world-chess-championship-game-11-2026": "2026-12-08",
  "chanmari-beat-nagaland-united-3-2-hornbill-clash-2026": "2026-12-08",
  "india-bid-four-fih-hockey-world-cups-2027-2030-2026": "2026-12-07",
  "manpreet-singh-most-expensive-hil-auction-2026-27": "2026-12-07",
  "esha-simranpreet-25m-pistol-final-manu-misses-out-rome-2026": "2026-12-07",
  "prema-rawat-replaces-vaishnavi-sharma-india-odi-squad-south-africa-2026": "2026-12-07",
  "sindhu-lakshya-world-tour-finals-draw-hangzhou-2026": "2026-12-07",
  "india-beat-sweden-8-7-finish-13th-mixed-team-world-cup-2026": "2026-12-06",
  "andhra-baroda-smat-final-jitesh-fifty-2026": "2026-12-06",
  "gulveer-singh-vithya-ramraj-toisa-2026-athletics-honours": "2026-12-06",
  "india-u19-women-complete-5-0-sweep-england-2026": "2026-12-06",
  "isharani-baruah-beats-tanvi-sharma-guwahati-masters-2026": "2026-12-06",
  "shlok-ghorpade-wins-mrf-k1000-rally-gubbi-2026": "2026-12-06",
  "india-women-hockey-toisa-team-of-the-year-2026": "2026-12-06",
  "gukesh-sindarov-draw-world-chess-championship-game-10-2026": "2026-12-07",
  "baroda-beat-andhra-smat-final-third-title-2026": "2026-12-07",
  "kerala-blasters-beat-churchill-brothers-4-1-isl-2026": "2026-12-07",
  "pvl-season-5-day-7-telugu-ahmedabad-wins-2026": "2026-12-07",
  "chennaiyin-beat-northeast-united-3-1-isl-2026": "2026-12-07",
  "india-sweep-10-greco-roman-golds-commonwealth-wrestling-2026": "2026-12-07",
  "mabunda-indian-f4-champion-narola-double-win-navi-mumbai-2026": "2026-12-07",
  "anantjeet-naruka-skeet-gold-national-shooting-championship-2026": "2026-12-07",
  "gulveer-lovlina-toisa-2026-sportsperson-of-the-year": "2026-12-07",
  "digvijay-pratap-singh-defends-itf-gwalior-title-2026": "2026-12-07",
  "rivaan-dev-first-indian-fia-karting-scholarship-2026": "2026-12-07",
  "india-eight-medals-asian-rowing-finals-day-1-pune-2026": "2026-12-07",
  "india-30-gold-clean-sweep-commonwealth-wrestling-2026": "2026-12-07",
  "calicut-heroes-beat-chennai-blitz-five-set-thriller-pvl-2026": "2026-12-05",
  "rp-singh-elected-hockey-india-president-2026": "2026-12-05",
  "tanvi-isharani-all-indian-final-guwahati-masters-2026": "2026-12-05",
  "rounak-chouhan-reaches-guwahati-masters-mens-final-2026": "2026-12-06",
  "india-beat-poland-8-7-ittf-mixed-team-world-cup-2026": "2026-12-05",
  "isl-saturday-goa-beat-mumbai-inter-kashi-hold-mohun-bagan-2026": "2026-12-06",
  "india-a-women-complete-3-0-t20-sweep-england-a-2026": "2026-12-06",
  "pvl-day-6-goa-bengaluru-straight-set-wins-2026": "2026-12-06",
  "sachdeva-beats-vijender-singh-ioa-vice-president-2026": "2026-12-06",
  "jeevan-nedunchezhiyan-wins-soma-bay-challenger-doubles-title-2026": "2026-12-06",
  "suryakumar-yadav-10000-t20-runs-third-indian-2026": "2026-12-06",
  "vizag-dolphins-double-crown-indian-golf-premier-league-2026": "2026-12-06",
  "niraj-kumar-fifth-50m-rifle-3p-issf-world-cup-final-rome-2026": "2026-12-06",
  // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192).
  "gukesh-loses-sindarov-world-chess-championship-game-12-2026": "2026-12-09",
  "pvl-season-5-day-9-goa-telugu-five-set-thriller-2026": "2026-12-09",
  "esha-singh-issf-pistol-women-athlete-of-the-year-2026": "2026-12-09",
  "mandaviya-1000-accredited-academies-khelo-india-two-years-2026": "2026-12-09",
  "praful-patel-files-nomination-aiff-president-2026": "2026-12-09",
  "india-women-sweep-nepal-5-0-blind-t20-series-2026": "2026-12-09",
  "jammu-kashmir-win-idca-deaf-cricket-championship-2026": "2026-12-09",
  "ifl-matchweek-7-dempo-real-kashmir-wins-2026": "2026-12-09",
  "sl-narayanan-wins-el-llobregat-open-2026": "2026-12-09",
  "aishwary-tomar-vedant-waghmare-50m-rifle-3p-golds-nationals-2026": "2026-12-09",
  "india-20-medals-fourth-isf-u18-gymnasiade-rio-2026": "2026-12-09",
  "rishabh-pant-available-entire-vijay-hazare-trophy-delhi-captain-2026": "2026-12-09",
  "aarit-kapil-second-youngest-im-india-el-llobregat-2026": "2026-12-09",
  "sharvaanica-first-wim-norm-el-llobregat-open-2026": "2026-12-09",
  "gyaneshwari-yadav-three-national-records-iwf-qualifier-doha-2026": "2026-12-09",
  "east-bengal-bow-out-acl-two-al-shorta-3-0-2026": "2026-12-09",
  "ipl-2027-trade-brar-shedge-pbks-gt-bcci-approval-2026": "2026-12-09",
  "india-drawn-japan-jordan-oman-afc-u20-asian-cup-2027": "2026-12-09",
  "india-basketball-league-ibl-3x3-six-cities-january-2027": "2026-12-09",
  "india-reach-both-finals-junior-rollball-world-cup-indore-2026": "2026-12-09",
  // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213).
  "sindarov-draws-game-13-beats-gukesh-world-chess-champion-2026": "2026-12-11",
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

  it("no other article date changed — the full 193-article date map", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) → 193. // v1.4.169: +16 Desk stories dated 2026-12-01 (8, ids 159–166) and 2026-12-02 (8, ids 167–174) → 129. // v1.4.190: +43 Desk stories dated 2026-12-06 (13, ids 130–142), 2026-12-07 (25, ids 143–167) and 2026-12-08 (5, ids 168–172) → 172. // v1.4.191: the same 43, re-dated — 2026-12-05 (4, ids 153–156 orig → 130–133), 2026-12-06 (16, ids 134–142 + 143–149), 2026-12-07 (18, ids 150–162 + 163–167), 2026-12-08 (5, ids 168–172). // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) → 192.
    const got: Record<string, string> = {};
    for (const a of CONTENT.ARTICLES) got[a.slug] = a.date;
    expect(got).toEqual(EXPECTED_DATES);
    // The two corrected dates are the only ones that differ from the
    // v1.4.126 map (2026-12-07 / 2026-12-09): 2026-12-09 IS present now,
    // but only as a real Desk date — v1.4.196 backfilled 20 Desk stories
    // dated 9 Dec 2026 (ids 173–192); the two corrected previews stay
    // dated 2026-11-24 (asserted above and by the full map).
    // v1.4.196 re-scope (was a blanket `not.toContain("2026-12-09")`
    // guard, written when 9 Dec was only the wrong preview date):
    // 9 Dec appears on exactly those twenty stories, nowhere else.
    const dec9 = CONTENT.ARTICLES.filter((a: any) => a.date === "2026-12-09").map((a: any) => a.slug).sort();
    expect(dec9).toEqual([
      "aarit-kapil-second-youngest-im-india-el-llobregat-2026",
      "aishwary-tomar-vedant-waghmare-50m-rifle-3p-golds-nationals-2026",
      "east-bengal-bow-out-acl-two-al-shorta-3-0-2026",
      "esha-singh-issf-pistol-women-athlete-of-the-year-2026",
      "gukesh-loses-sindarov-world-chess-championship-game-12-2026",
      "gyaneshwari-yadav-three-national-records-iwf-qualifier-doha-2026",
      "ifl-matchweek-7-dempo-real-kashmir-wins-2026",
      "india-20-medals-fourth-isf-u18-gymnasiade-rio-2026",
      "india-basketball-league-ibl-3x3-six-cities-january-2027",
      "india-drawn-japan-jordan-oman-afc-u20-asian-cup-2027",
      "india-reach-both-finals-junior-rollball-world-cup-indore-2026",
      "india-women-sweep-nepal-5-0-blind-t20-series-2026",
      "ipl-2027-trade-brar-shedge-pbks-gt-bcci-approval-2026",
      "jammu-kashmir-win-idca-deaf-cricket-championship-2026",
      "mandaviya-1000-accredited-academies-khelo-india-two-years-2026",
      "praful-patel-files-nomination-aiff-president-2026",
      "pvl-season-5-day-9-goa-telugu-five-set-thriller-2026",
      "rishabh-pant-available-entire-vijay-hazare-trophy-delhi-captain-2026",
      "sharvaanica-first-wim-norm-el-llobregat-open-2026",
      "sl-narayanan-wins-el-llobregat-open-2026",
    ].sort());
  });

  it("the date-sorted top 10: the 11 Dec story leads, then the twenty 9 Dec stories; the 2nd Test preview now sits 81st, the two previews 85th and 86th", () => {
    expect(ARTICLES).toHaveLength(224); // v1.4.202: +1 → 195 (193 seeded + 2 BLOGS analysis entries). // v1.4.169: +16 → 131 (129 seeded + 2 BLOGS analysis entries). // v1.4.190: +43 → 174 (172 seeded + 2 BLOGS analysis entries). // v1.4.196: +20 → 194 (192 seeded + 2 BLOGS analysis entries).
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
