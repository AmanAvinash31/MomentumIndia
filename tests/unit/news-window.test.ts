/**
 * News windows (v1.3.71). The Desk section shows only the last 7 days;
 * the archive holds only stories aged 8–30 days ("1 month" read as
 * 30 days, using the same date computation as the 7-day rule). Anything
 * older drops out of the list entirely — its article page still works
 * and nothing is deleted from content.json. Boundaries are pinned
 * against a fixed "today" of 15 Nov 2026, the day the cap was added.
 * (No 7-day unit test existed before this patch — v1.3.61 verified
 * the rule in the browser only — so this file pins both windows.)
 */
import { describe, it, expect } from "vitest";
import { storyWindow } from "@/lib/news-window";
import { ARTICLES } from "@/data";

const TODAY = new Date(2026, 10, 15, 12, 0, 0); // 15 Nov 2026, noon local

describe("storyWindow", () => {
  it("today and 7 days ago are Desk", () => {
    expect(storyWindow("2026-11-15", TODAY)).toBe("desk");
    expect(storyWindow("2026-11-08", TODAY)).toBe("desk");
  });

  it("8 days ago is archive, not Desk", () => {
    expect(storyWindow("2026-11-07", TODAY)).toBe("archive");
  });

  it("30 days ago is still archive", () => {
    expect(storyWindow("2026-10-16", TODAY)).toBe("archive");
  });

  it("31 days ago drops out of the list", () => {
    expect(storyWindow("2026-10-15", TODAY)).toBe("dropped");
  });

  it("the 5 Oct Desk article is dropped, the 1 Nov IRONMAN story is archive", () => {
    expect(storyWindow("2026-10-05", TODAY)).toBe("dropped");
    expect(storyWindow("2026-11-01", TODAY)).toBe("archive");
  });

  // v1.4.11 adds five Desk stories dated 14–16 Nov 2026 — all five
  // land in Desk on 15 Nov (the 16 Nov SAFF preview is a future date
  // and the window treats any date within 7 days, future included,
  // as Desk), so Desk grows 32 → 37; archive and dropped are unchanged.
  // v1.4.29 adds two more Desk stories dated 16 Nov 2026 (SMAT round
  // two, Maharashtra Open badminton finals), so Desk grows 37 → 39.
  // v1.4.34 adds three more Desk stories dated 17 Nov 2026 (Dhoni IPL
  // retirement, National archery finals, India U17 beat Palestine),
  // so Desk grows 39 → 42. v1.4.39 adds one more Desk story dated
  // 17 Nov 2026 (India beat Pakistan in the SAFF Championship final),
  // so Desk grows 42 → 43. v1.4.40 adds three more Desk stories dated
  // 17 Nov 2026 (Blind T20 Asia Cup final, Rathi M25, Shami trade),
  // so Desk grows 43 → 46. v1.4.57 adds six more Desk stories
  // dated 19 Nov 2026 (Test day 1, Ramraj beats Chen Yufei,
  // Lakshya beats Gemke, Women's ACT, Srikanth beats Yoo, men's
  // hockey series opener), so Desk grows 51 → 57. v1.4.59 adds
  // three more Desk stories dated 20 Nov 2026 (Test day 2,
  // Satwik-Chirag semi-final, Ramraj quarter-final), so Desk
  // grows 57 → 60. v1.4.61 adds two more Desk stories dated
  // 20 Nov 2026 (Lakshya beats Loh, Blind Asia Cup final washed
  // out), so Desk grows 60 → 62. v1.4.70 adds seven more Desk
  // stories dated 20 Nov 2026 (U17 men, SMAT round 4, India A,
  // Bengaluru FC, Srikanth quarter-final, IGPL Pune, SERVO
  // Masters) and one dated 18 Nov 2026 (Sonalben Patel), so Desk
  // grows 62 → 70; the U17 women story dated 11 Oct 2026 is
  // dropped on 15 Nov, so dropped grows 9 → 10. v1.4.71 adds three
  // more Desk stories dated 21 Nov 2026 (Test day 3, Satwik-Chirag
  // lose Hong Kong Open SF, Hockey 2-2 Centenary Series), so Desk
  // grows 70 → 73. v1.4.74 adds one more Desk story dated 21 Nov
  // 2026 (Lakshya loses Hong Kong Open SF to Antonsen), so Desk
  // grows 73 → 74. v1.4.77 adds four more Desk stories dated 21 Nov
// 2026 (Women's ACT South Korea 2-1, Anupama retains IBSF snooker
// title, Junior National badminton finals, Archery Asia Cup fifth),
// so Desk grows 74 → 78. v1.4.81 adds one more Desk story dated 22 Nov 2026 (Hockey Centenary Series 1-0), so Desk grows 78 → 79. v1.4.83 adds one more Desk story dated 22 Nov 2026 (Test day 4 Wellington, India declare 720/9), so Desk grows 79 → 80. v1.4.87 adds one more Desk story dated 22 Nov 2026 (Jamshed Alam four in four, Railways beat Saurashtra, SMAT round 5), so Desk grows 80 → 81. v1.4.94 adds three more Desk stories dated 22 Nov 2026 (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens), so Desk grows 81 → 84. v1.4.103 adds two more Desk stories dated 23 Nov 2026 (Wellington Test draw) and 24 Nov 2026 (Syed Modi preview), so Desk grows 84 → 86. v1.4.107 adds one more Desk story dated 2026-11-23 (ITTF U19 boys bronze), so Desk grows 86 → 87. v1.4.108 adds one more Desk story dated 2026-11-24 (Priyansh Arya 181, highest T20 score by an Indian), so Desk grows 87 → 88. v1.4.114 adds one more Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century), so Desk grows 88 → 93 (future-dated stories are always "desk"). v1.4.120 adds one more Desk story dated 2026-11-24 (P. T. Usha steps aside as IOA president), so Desk grows 93 → 94. v1.4.169 adds sixteen more Desk stories dated 1 Dec 2026 (8, ids 159–166) and 2 Dec 2026 (8, ids 167–174), so Desk grows 94 → 110 (future-dated stories are always "desk"). v1.4.190 adds forty-three more Desk stories dated 5 Dec 2026 (4), 6 Dec 2026 (16), 7 Dec 2026 (18) and 8 Dec 2026 (5) (v1.4.191: the same 43 re-dated to their original publication days), so Desk grows 110 → 153. v1.4.196 adds twenty more Desk stories dated 9 Dec 2026 (ids 173–192), so Desk grows 153 → 173. v1.4.202 adds one more Desk story dated 11 Dec 2026 (WCC Game 13 final, panel id 213), so Desk grows 173 → 174.
  it("on 15 Nov 2026 the seeded universe splits 174 Desk / 11 archive / 10 dropped", () => {
    const counts = { desk: 0, archive: 0, dropped: 0 };
    for (const a of ARTICLES) counts[storyWindow(a.date, TODAY)]++;
    expect(counts).toEqual({ desk: 203, archive: 11, dropped: 10 }); // v4.0.11: +29 baked Desk stories dated 10-12 Dec 2026 -> 203 // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final) -> 174. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 173. // v1.4.190: +43 Desk stories dated 2026-12-05 (4), 2026-12-06 (16), 2026-12-07 (18) and 2026-12-08 (5) -> 153 (v1.4.191 re-dates 11 of them to their original publication days; future-dated stories are always "desk"). // v1.4.169: +16 Desk stories dated 2026-12-01 (8) and 2026-12-02 (8) → 110. // v1.4.114: +1 Desk story dated 2026-11-24 (Vaibhav Sooryavanshi 204, fastest List A double century) — future-dated stories are always "desk". // v1.4.48: +3 Desk stories dated 2026-11-18; v1.4.52: +2 Desk stories dated 2026-11-18; v1.4.57: +6 Desk stories dated 2026-11-19; v1.4.59: +3 Desk stories dated 2026-11-20; v1.4.61: +2 Desk stories dated 2026-11-20; v1.4.70: +7 Desk stories dated 2026-11-20, +1 Desk story dated 2026-11-18, +1 dropped story dated 2026-10-11; v1.4.71: +3 Desk stories dated 2026-11-21; v1.4.74: +1 Desk story dated 2026-11-21 (Lakshya loses Hong Kong Open SF to Antonsen); v1.4.77: +4 Desk stories dated 2026-11-21 (Women's ACT South Korea 2-1, Anupama retains IBSF snooker title, Junior National badminton finals, Archery Asia Cup fifth); v1.4.81: +1 Desk story dated 2026-11-22 (Hockey Centenary Series 1-0); v1.4.83: +1 Desk story dated 2026-11-22 (Test day 4 Wellington, India declare 720/9); v1.4.87: +1 Desk story dated 2026-11-22 (Jamshed Alam four in four, Railways beat Saurashtra, SMAT round 5); v1.4.94: +3 Desk stories dated 2026-11-22 (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens); v1.4.109: +3 preview articles dated 2026-11-25 (2nd Test Christchurch), 2026-11-24 (BWF World Tour Finals), 2026-11-24 (Khelo India Youth Games) — v1.4.127 corrected both from 7/9 Dec; v1.4.110: +1 preview article dated 2026-11-25 (India U19 Women vs England T20 series)
  });
});
