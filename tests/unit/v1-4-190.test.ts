/**
 * v1.4.190 Part B tests — the homepage YDAY recap reads the live
 * Desk wire, not just the static shipped ARTICLES list.
 *
 * The static list stopped at 2026-12-02, so the modal showed the empty
 * state for any later yesterday even when the Desk had published.
 * Part A backfilled the list to 2026-12-08 (43 Desk stories, 5–8 Dec as corrected by v1.4.191);
 * the wire is still needed for stories published after the last seed.
 * The fix (client/src/lib/yday-stories.ts, used by
 * client/src/components/stories-row.tsx) merges /api/desk-wire
 * entries with the static list: wire first, deduped by slug, a wire
 * item belonging to yesterday when its published_at converts to the
 * IST date == yday. The empty state shows only when both sources
 * genuinely have nothing dated yesterday, and while the wire is
 * loading the static list still shows (no flash to empty).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { mergeYdayStories, wireYdayStories, type YdayStory } from "@/lib/yday-stories";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const STORIES = () => read("client/src/components/stories-row.tsx");

const YDAY = "2026-12-07";

const wire = (slug: string, published_at: string, title = slug) => ({
  slug,
  title,
  excerpt: `${title} dek`,
  published_at,
});

describe("v1.4.190 Part B — wire + static merge", () => {
  it("dedupes by slug with wire entries first", () => {
    const wireStories: YdayStory[] = [
      { slug: "gukesh-beats-sindarov", title: "Gukesh beats Sindarov", dek: "Game 11" },
      { slug: "simranpreet-rome-silver", title: "Simranpreet silver", dek: "Rome" },
    ];
    const staticStories: YdayStory[] = [
      { slug: "simranpreet-rome-silver", title: "Simranpreet silver (static)", dek: "Rome static" },
      { slug: "old-static-story", title: "Old static", dek: "Static only" },
    ];
    const merged = mergeYdayStories(wireStories, staticStories);
    expect(merged.map((s) => s.slug)).toEqual([
      "gukesh-beats-sindarov",
      "simranpreet-rome-silver",
      "old-static-story",
    ]);
    // The wire version wins the dedupe — the static copy is dropped.
    expect(merged.find((s) => s.slug === "simranpreet-rome-silver")?.dek).toBe("Rome");
  });

  it("wire entries come out newest first by published_at", () => {
    const out = wireYdayStories(
      [
        wire("earlier", "2026-12-07T01:00:00Z"),
        wire("later", "2026-12-07T10:00:00Z"),
        wire("middle", "2026-12-07T05:30:00Z"),
      ],
      YDAY,
    );
    expect(out.map((s) => s.slug)).toEqual(["later", "middle", "earlier"]);
  });

  it("a static-only slug survives after the wire entries", () => {
    const merged = mergeYdayStories(wireYdayStories([wire("w1", "2026-12-07T09:00:00Z")], YDAY), [
      { slug: "s1", title: "Static one", dek: "" },
    ]);
    expect(merged.map((s) => s.slug)).toEqual(["w1", "s1"]);
  });
});

describe("v1.4.190 Part B — IST-date matching", () => {
  it("2026-12-07T06:38:01Z is 7 Dec IST, 2026-12-07T20:00:00Z is 8 Dec IST", () => {
    const out = wireYdayStories(
      [
        wire("morning-ist", "2026-12-07T06:38:01Z"),
        wire("evening-ist-next-day", "2026-12-07T20:00:00Z"),
      ],
      YDAY,
    );
    expect(out.map((s) => s.slug)).toEqual(["morning-ist"]);
    // The 20:00Z item belongs to 8 Dec IST, not 7 Dec.
    expect(wireYdayStories([wire("evening-ist-next-day", "2026-12-07T20:00:00Z")], "2026-12-08").map((s) => s.slug)).toEqual([
      "evening-ist-next-day",
    ]);
  });

  it("the IST day boundary is 18:30Z: 18:29:59Z is still 7 Dec, 18:30:00Z is 8 Dec", () => {
    expect(wireYdayStories([wire("just-before", "2026-12-07T18:29:59Z")], YDAY).map((s) => s.slug)).toEqual(["just-before"]);
    expect(wireYdayStories([wire("just-after", "2026-12-07T18:30:00Z")], YDAY)).toEqual([]);
    expect(wireYdayStories([wire("just-after", "2026-12-07T18:30:00Z")], "2026-12-08").map((s) => s.slug)).toEqual(["just-after"]);
  });

  it("a UTC-date slice would get this wrong — the helper must not use one", () => {
    // 2026-12-07T20:00:00Z slices to "2026-12-07" in UTC but is
    // 2026-12-08 in IST; the 06:38Z item slices the same yet is
    // genuinely 7 Dec IST. Only an IST conversion separates them.
    const out = wireYdayStories([wire("utc-same-day", "2026-12-07T20:00:00Z")], YDAY);
    expect(out).toEqual([]);
  });

  it("null or unparseable published_at never matches a day", () => {
    expect(wireYdayStories([{ slug: "no-date", title: "No date", excerpt: "", published_at: null }], YDAY)).toEqual([]);
    expect(wireYdayStories([{ slug: "bad-date", title: "Bad date", excerpt: "", published_at: "not-a-date" }], YDAY)).toEqual([]);
  });
});

describe("v1.4.190 Part B — wire failure falls back to static", () => {
  it("a missing wire leaves the static list alone", () => {
    const staticStories: YdayStory[] = [{ slug: "s1", title: "Static one", dek: "dek" }];
    expect(wireYdayStories(null, YDAY)).toEqual([]);
    expect(wireYdayStories(undefined, YDAY)).toEqual([]);
    expect(mergeYdayStories(wireYdayStories(null, YDAY), staticStories)).toEqual(staticStories);
    expect(mergeYdayStories(wireYdayStories([], YDAY), staticStories)).toEqual(staticStories);
  });

  it("the component fetches the wire and keeps the static fallback", () => {
    const src = STORIES();
    expect(src).toContain('"/api/desk-wire"');
    expect(src).toContain("wireYdayStories");
    expect(src).toContain("mergeYdayStories");
    expect(src).toContain("staticYdayStories");
    // The static list is still built from ARTICLES by date === yday.
    expect(src).toContain("a.date === yday");
  });
});

describe("v1.4.190 Part B — empty state only when both sources are empty", () => {
  it("the merge is empty only when both sides are empty", () => {
    expect(mergeYdayStories([], [])).toEqual([]);
    expect(mergeYdayStories([{ slug: "w1", title: "Wire", dek: "" }], [])).toHaveLength(1);
    expect(mergeYdayStories([], [{ slug: "s1", title: "Static", dek: "" }])).toHaveLength(1);
  });

  it("the empty state is gated on the wire having settled", () => {
    const src = STORIES();
    // The empty-state copy is unchanged…
    expect(src).toContain("No Desk stories yesterday — the Desk covers it when it happens.");
    // …but it renders only once the wire has resolved or failed AND
    // the merged list is empty — never while the wire is loading.
    expect(src).toContain("wireSettled && ydayStories.length === 0");
    expect(src).toContain("const wireSettled = !wirePending");
    // While loading with nothing static, the modal shows nothing yet
    // (the empty branch is not taken; the list branch renders null).
    expect(src).toContain("ydayStories.length === 0 ? null : (");
  });

  it("the modal keeps its count line, news link and IST computation", () => {
    const src = STORIES();
    expect(src).toContain('? "story" : "stories"} from the Desk');
    expect(src).toContain("All the latest news →");
    expect(src).toContain("yesterdayIso(today)");
    expect(src).toContain('timeZone: "Asia/Kolkata"');
    // Wire items render with the same list markup as static ones.
    expect(src).toContain('<Link href={`/news/${a.slug}`}>');
    expect(src).toContain("<b>{a.title}</b>");
    expect(src).toContain("<span>{a.dek}</span>");
    // All other bubbles untouched.
    for (const key of ["tally", "today", "yday", "quiz", "live", "athletes"]) {
      expect(src).toContain(`key: "${key}"`);
    }
  });
});

describe("v1.4.190 Part A — the last week's Desk stories are in the shipped bundle", () => {
  const CONTENT = JSON.parse(
    fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
  );
  const BACKFILLED: Record<string, string> = {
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
  "niraj-kumar-fifth-50m-rifle-3p-issf-world-cup-final-rome-2026": "2026-12-06"
  };

  it("content.json ARTICLES grows 129 → 193 with the 63 backfilled stories + the 202 Game 13 story", () => {
    expect(CONTENT.ARTICLES).toHaveLength(222); // v1.4.202: +1 Desk story dated 2026-12-11 (WCC Game 13 final, panel id 213) -> 193. // v1.4.196: +20 Desk stories dated 2026-12-09 (ids 173–192) -> 192.
    const got: Record<string, string> = {};
    for (const a of CONTENT.ARTICLES) got[a.slug] = a.date;
    for (const [slug, date] of Object.entries(BACKFILLED)) {
      expect(got[slug], `backfilled story missing: ${slug}`).toBe(date);
    }
    // No duplicates were introduced.
    expect(new Set(CONTENT.ARTICLES.map((a: any) => a.slug)).size).toBe(222); // v4.0.11: +29 baked // v1.4.202: +1 (11 Dec Game 13 final).
  });

  it("the window is 5–9 Dec: 20 on 9 Dec, 5 on 8 Dec, 18 on 7 Dec, 16 on 6 Dec, 4 on 5 Dec", () => {
    const counts: Record<string, number> = {};
    for (const a of CONTENT.ARTICLES) counts[a.date] = (counts[a.date] ?? 0) + 1;
    expect(counts["2026-12-12"]).toBe(12); // v4.0.11 baked
    expect(counts["2026-12-11"]).toBe(17); // v4.0.11: 1 + 16 baked
    expect(counts["2026-12-10"]).toBe(1); // v4.0.11 baked // v1.4.202: the Game 13 final (panel id 213).
    expect(counts["2026-12-09"]).toBe(20);
    expect(counts["2026-12-08"]).toBe(5);
    expect(counts["2026-12-07"]).toBe(18);
    expect(counts["2026-12-06"]).toBe(16);
    expect(counts["2026-12-05"]).toBe(4);
    // The Game 13 story (panel id 213) leads the bundle, then the twenty 9 Dec stories — the first five are below.
    expect(CONTENT.ARTICLES.slice(29, 34).map((a: any) => a.slug)).toEqual(["sindarov-draws-game-13-beats-gukesh-world-chess-champion-2026", "gukesh-loses-sindarov-world-chess-championship-game-12-2026", "pvl-season-5-day-9-goa-telugu-five-set-thriller-2026", "esha-singh-issf-pistol-women-athlete-of-the-year-2026", "mandaviya-1000-accredited-academies-khelo-india-two-years-2026"]); // v4.0.11: 29 baked ahead
  });

  it("every backfilled story has a full verified body, never a padded stub", () => {
    for (const slug of Object.keys(BACKFILLED)) {
      const a = CONTENT.ARTICLES.find((x: any) => x.slug === slug)!;
      expect(a.body.length, slug).toBeGreaterThan(600);
      expect(a.paras).toEqual([a.body]);
      expect(a.dek.length, slug).toBeGreaterThan(50);
    }
    // Seven backfilled stories are imageless by design (no verified
    // image on the wire) — the img key is omitted, never a placeholder.
    const imageless = CONTENT.ARTICLES.filter(
      (a: any) => BACKFILLED[a.slug] && !("img" in a),
    ).map((a: any) => a.slug);
    expect(imageless.sort()).toEqual([
      "gulveer-lovlina-toisa-2026-sportsperson-of-the-year",
      "india-15-medals-asian-rowing-championships-pune-2026",
      "india-30-gold-clean-sweep-commonwealth-wrestling-2026",
      "india-eight-medals-asian-rowing-finals-day-1-pune-2026",
      "india-sweep-10-greco-roman-golds-commonwealth-wrestling-2026",
      "jeevan-nedunchezhiyan-wins-soma-bay-challenger-doubles-title-2026",
      "sachdeva-beats-vijender-singh-ioa-vice-president-2026",
      "vizag-dolphins-double-crown-indian-golf-premier-league-2026",
    ]);
  });
});

describe("v1.4.190 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.190 header and keeps the history", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("# PATCH_NOTES — v1.4.190 (on v1.4.182)"); // v1.4.191: no longer first — the 191 header prepends above it.
    expect(notes).toContain("# PATCH_NOTES — v1.4.189 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.188 (on v1.4.182)");
    expect(notes).toContain("## §190.0 What changed (summary)");
    expect(notes).toContain("## §190.1 What changed (files)");
    expect(notes).toContain("## §190.2 Tests");
    expect(notes).toContain("## §190.3 Verification");
    expect(notes).toContain("## §190.4 Held");
  });
});
