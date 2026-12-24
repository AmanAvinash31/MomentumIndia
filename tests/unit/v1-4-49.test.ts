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

// The 143 stories whose paras joined are the body — the duplication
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
// v1.4.190: the forty-three new stories join it — ids 130–172 dated
// 5–8 Dec 2026 — all single-paragraph drafts with a dek.
// v1.4.196: the twenty new stories join it — ids 173–192 dated
// 9 Dec 2026 — all single-paragraph drafts with a dek.
// v1.4.202: the one new story joins it — the Game 13 final dated
// 11 Dec 2026 (panel id 213) — a single-paragraph draft with a dek.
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
  "pvl-season-5-day-8-kolkata-chennai-wins-2026", // v1.4.190: 2026-12-08, single-paragraph draft with a dek.
  "simranpreet-silver-esha-sixth-25m-pistol-final-rome-2026", // v1.4.190: 2026-12-08, single-paragraph draft with a dek.
  "india-15-medals-asian-rowing-championships-pune-2026", // v1.4.190: 2026-12-08, single-paragraph draft with a dek.
  "gukesh-beats-sindarov-world-chess-championship-game-11-2026", // v1.4.190: 2026-12-08, single-paragraph draft with a dek.
  "chanmari-beat-nagaland-united-3-2-hornbill-clash-2026", // v1.4.190: 2026-12-08, single-paragraph draft with a dek.
  "india-bid-four-fih-hockey-world-cups-2027-2030-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "manpreet-singh-most-expensive-hil-auction-2026-27", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "esha-simranpreet-25m-pistol-final-manu-misses-out-rome-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "prema-rawat-replaces-vaishnavi-sharma-india-odi-squad-south-africa-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "sindhu-lakshya-world-tour-finals-draw-hangzhou-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "india-beat-sweden-8-7-finish-13th-mixed-team-world-cup-2026", // v1.4.191: 2026-12-06 (was 2026-12-07 at v1.4.190), single-paragraph draft with a dek.
  "andhra-baroda-smat-final-jitesh-fifty-2026", // v1.4.191: 2026-12-06 (was 2026-12-07 at v1.4.190), single-paragraph draft with a dek.
  "gulveer-singh-vithya-ramraj-toisa-2026-athletics-honours", // v1.4.191: 2026-12-06 (was 2026-12-07 at v1.4.190), single-paragraph draft with a dek.
  "india-u19-women-complete-5-0-sweep-england-2026", // v1.4.191: 2026-12-06 (was 2026-12-07 at v1.4.190), single-paragraph draft with a dek.
  "isharani-baruah-beats-tanvi-sharma-guwahati-masters-2026", // v1.4.191: 2026-12-06 (was 2026-12-07 at v1.4.190), single-paragraph draft with a dek.
  "shlok-ghorpade-wins-mrf-k1000-rally-gubbi-2026", // v1.4.191: 2026-12-06 (was 2026-12-07 at v1.4.190), single-paragraph draft with a dek.
  "india-women-hockey-toisa-team-of-the-year-2026", // v1.4.191: 2026-12-06 (was 2026-12-07 at v1.4.190), single-paragraph draft with a dek.
  "gukesh-sindarov-draw-world-chess-championship-game-10-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "baroda-beat-andhra-smat-final-third-title-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "kerala-blasters-beat-churchill-brothers-4-1-isl-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "pvl-season-5-day-7-telugu-ahmedabad-wins-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "chennaiyin-beat-northeast-united-3-1-isl-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "india-sweep-10-greco-roman-golds-commonwealth-wrestling-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "mabunda-indian-f4-champion-narola-double-win-navi-mumbai-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "anantjeet-naruka-skeet-gold-national-shooting-championship-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "gulveer-lovlina-toisa-2026-sportsperson-of-the-year", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "digvijay-pratap-singh-defends-itf-gwalior-title-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "rivaan-dev-first-indian-fia-karting-scholarship-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "india-eight-medals-asian-rowing-finals-day-1-pune-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "india-30-gold-clean-sweep-commonwealth-wrestling-2026", // v1.4.190: 2026-12-07, single-paragraph draft with a dek.
  "calicut-heroes-beat-chennai-blitz-five-set-thriller-pvl-2026", // v1.4.191: 2026-12-05 (was 2026-12-06 at v1.4.190), single-paragraph draft with a dek.
  "rp-singh-elected-hockey-india-president-2026", // v1.4.191: 2026-12-05 (was 2026-12-06 at v1.4.190), single-paragraph draft with a dek.
  "tanvi-isharani-all-indian-final-guwahati-masters-2026", // v1.4.191: 2026-12-05 (was 2026-12-06 at v1.4.190), single-paragraph draft with a dek.
  "rounak-chouhan-reaches-guwahati-masters-mens-final-2026", // v1.4.190: 2026-12-06, single-paragraph draft with a dek.
  "india-beat-poland-8-7-ittf-mixed-team-world-cup-2026", // v1.4.191: 2026-12-05 (was 2026-12-06 at v1.4.190), single-paragraph draft with a dek.
  "isl-saturday-goa-beat-mumbai-inter-kashi-hold-mohun-bagan-2026", // v1.4.190: 2026-12-06, single-paragraph draft with a dek.
  "india-a-women-complete-3-0-t20-sweep-england-a-2026", // v1.4.190: 2026-12-06, single-paragraph draft with a dek.
  "pvl-day-6-goa-bengaluru-straight-set-wins-2026", // v1.4.190: 2026-12-06, single-paragraph draft with a dek.
  "sachdeva-beats-vijender-singh-ioa-vice-president-2026", // v1.4.190: 2026-12-06, single-paragraph draft with a dek.
  "jeevan-nedunchezhiyan-wins-soma-bay-challenger-doubles-title-2026", // v1.4.190: 2026-12-06, single-paragraph draft with a dek.
  "suryakumar-yadav-10000-t20-runs-third-indian-2026", // v1.4.190: 2026-12-06, single-paragraph draft with a dek.
  "vizag-dolphins-double-crown-indian-golf-premier-league-2026", // v1.4.190: 2026-12-06, single-paragraph draft with a dek.
  "niraj-kumar-fifth-50m-rifle-3p-issf-world-cup-final-rome-2026", // v1.4.190: 2026-12-06, single-paragraph draft with a dek.
  "gukesh-loses-sindarov-world-chess-championship-game-12-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "pvl-season-5-day-9-goa-telugu-five-set-thriller-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "esha-singh-issf-pistol-women-athlete-of-the-year-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "mandaviya-1000-accredited-academies-khelo-india-two-years-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "praful-patel-files-nomination-aiff-president-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "india-women-sweep-nepal-5-0-blind-t20-series-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "jammu-kashmir-win-idca-deaf-cricket-championship-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "ifl-matchweek-7-dempo-real-kashmir-wins-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "sl-narayanan-wins-el-llobregat-open-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "aishwary-tomar-vedant-waghmare-50m-rifle-3p-golds-nationals-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "india-20-medals-fourth-isf-u18-gymnasiade-rio-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "rishabh-pant-available-entire-vijay-hazare-trophy-delhi-captain-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "aarit-kapil-second-youngest-im-india-el-llobregat-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "sharvaanica-first-wim-norm-el-llobregat-open-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "gyaneshwari-yadav-three-national-records-iwf-qualifier-doha-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "east-bengal-bow-out-acl-two-al-shorta-3-0-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "ipl-2027-trade-brar-shedge-pbks-gt-bcci-approval-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "india-drawn-japan-jordan-oman-afc-u20-asian-cup-2027", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "india-basketball-league-ibl-3x3-six-cities-january-2027", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "india-reach-both-finals-junior-rollball-world-cup-indore-2026", // v1.4.196: 2026-12-09, single-paragraph draft with a dek.
  "sindarov-draws-game-13-beats-gukesh-world-chess-champion-2026", // v1.4.202: 2026-12-11, single-paragraph draft with a dek.
  "vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026", // v4.0.11 baked 2026-12-12
  "kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026", // v4.0.11 baked 2026-12-12
  "india-golden-double-youth-hockey5s-world-cup-cairo-2026", // v4.0.11 baked 2026-12-12
  "lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026", // v4.0.11 baked 2026-12-12
  "india-women-draw-one-off-test-south-africa-gqeberha-2026", // v4.0.11 baked 2026-12-12
  "northeast-united-beat-inter-kashi-4-0-isl-2026", // v4.0.11 baked 2026-12-12
  "sethu-beat-garhwal-united-1-0-top-iwl-2026", // v4.0.11 baked 2026-12-12
  "pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026", // v4.0.11 baked 2026-12-12
  "tpl-day-5-lucknow-hyderabad-wins-2026", // v4.0.11 baked 2026-12-12
  "ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026", // v4.0.11 baked 2026-12-12
  "mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026", // v4.0.11 baked 2026-12-12
  "sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026", // v4.0.11 baked 2026-12-12
  "lakshya-beats-lanier-world-tour-finals-semi-finals-sindhu-signs-off-win-2026", // v4.0.11 baked 2026-12-11
  "india-women-beat-china-shootout-youth-hockey5s-world-cup-final-2026", // v4.0.11 baked 2026-12-11
  "india-men-beat-austria-6-2-youth-hockey5s-world-cup-final-2026", // v4.0.11 baked 2026-12-11
  "india-women-test-day-three-south-africa-159-2-gqeberha-2026", // v4.0.11 baked 2026-12-11
  "pvl-day-12-chennai-calicut-four-set-wins-2026", // v4.0.11 baked 2026-12-11
  "ispl-december-11-chennai-mumbai-wins-2026", // v4.0.11 baked 2026-12-11
  "tpl-day-4-gujarat-panthers-unbeaten-gurgaon-rajasthan-wins-2026", // v4.0.11 baked 2026-12-11
  "gokulam-kerala-beat-juba-sangha-5-0-vanessa-hat-trick-iwl-2026", // v4.0.11 baked 2026-12-11
  "shubhankar-sharma-wins-jaipur-open-2026", // v4.0.11 baked 2026-12-11
  "anushka-sharma-hundred-india-a-beat-england-a-series-2026", // v4.0.11 baked 2026-12-11
  "india-u19-women-beat-indonesia-nine-wickets-asia-cup-2026", // v4.0.11 baked 2026-12-11
  "lokesh-choudhary-first-golds-khelo-india-youth-games-2026", // v4.0.11 baked 2026-12-11
  "ahvar-rizvi-pragati-dubey-trap-golds-shooting-nationals-2026", // v4.0.11 baked 2026-12-11
  "neeraj-chopra-fit-resumes-training-potchefstroom-2026", // v4.0.11 baked 2026-12-11
  "afi-2027-calendar-43-events-prize-money-roadmap-2026", // v4.0.11 baked 2026-12-11
  "ojaswini-saraswat-17th-igu-title-coimbatore-playoff-2026", // v4.0.11 baked 2026-12-11
  "parth-mane-wins-mens-10m-air-rifle-gold-nationals-pune-2026", // v4.0.11 baked 2026-12-10
];

describe("v1.4.49 article standfirst (no story twice)", () => {
  it("the duplication class is exactly these 143 stories (v1.4.202: the Game 13 story joins it)", () => {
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
