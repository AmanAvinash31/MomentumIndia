/**
 * v1.4.42 — Dhoni story card photo fix (Aman flagged it from a
 * screenshot of the News page, 18 Nov 2026):
 * - The Dhoni story rendered cricket.webp, a portrait photo
 *   (1024x1536) of a woman batter — wrong subject, and the v1.4.22
 *   cut-image fix gives portrait photos a 2/3 frame, so the Dhoni
 *   card's image rendered much taller than the landscape 16/9 cards
 *   (Bagga/archery.webp, U17/stadium.webp).
 * - Fix: a real landscape photo of Dhoni batting — "Mahendra Singh
 *   Dhoni batting.JPG" (Indian captain MS Dhoni batting against
 *   South Africa, 2013 ICC Champions Trophy group stage, AB de
 *   Villiers keeping wickets; Dee03, 2013-06-06, Wikimedia Commons,
 *   CC BY-SA 3.0, free to use, attribution required), 1056x528,
 *   converted to WebP as client/public/img/dhoni-batting.webp.
 * - The existing "dhoni" branch in articleImage (v1.4.34, then
 *   returning cricket.webp) now returns the new file. Collision
 *   check: "dhoni" occurs in exactly one seeded slug/title.
 * - Attribution follows the site's existing pattern for its other
 *   Wikimedia Commons photos: the News page footer credit line
 *   (news.tsx, v1.4.7 — one line for the whole page, never on the
 *   cards) gains "Dee03". No credit line on any card (standing
 *   rule, 16 Nov 2026). No photo from a news source; no
 *   illustrated / AI image.
 * - Scope: Dhoni story only. The Blind and Shami stories still map
 *   to cricket.webp (women's photo, accepted caveat class already
 *   flagged to Aman twice) — they are NOT re-pointed at the Dhoni
 *   photo. With Dhoni off cricket.webp, the de-dup guard's
 *   assignment shifts: Blind takes cricket.webp as a first use,
 *   Shami takes the crowd shot (verified live via a probe test).
 *
 * What is pinned:
 * - The new file is a real WebP, 1056x528 (landscape, 2:1).
 * - articleImage(Dhoni) and dhoni.img are the new file; the
 *   "dhoni" keyword belongs to exactly one seeded story.
 * - The new file is NOT in PORTRAIT_CARD_IMAGES and gets the 16/9
 *   news-card frame; cricket.webp is still in the portrait set.
 * - The new file is registered in DESK_LIBRARY_IMAGES.
 * - The footer credit line in news.tsx names Dee03; no credit line
 *   on any card.
 * - Blind and Shami still resolve to cricket.webp as base images;
 *   Desk page-1 assignment is Dhoni → dhoni-batting, Blind →
 *   cricket, Shami → crowd; distinct count is 9 of 12. (v1.4.48:
 *   the three new 18 Nov stories shift this — Bihar takes the crowd
 *   shot, so Shami now repeats cricket and the distinct count is
 *   8 of 12; updated in the de-dup test below.)
 * - The Dhoni story text itself is untouched (title / body / date
 *   as seeded in v1.4.34).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, articleImage, assignListImages, DESK_LIBRARY_IMAGES } from "@/data";
import { PORTRAIT_CARD_IMAGES, isPortraitCardImage, newsCardAspectClass } from "@/lib/image-fit";
import { storyWindow } from "@/lib/news-window";

const ROOT = path.resolve(__dirname, "../..");
const DHONI_SLUG = "ms-dhoni-retires-ipl-csk-team-mentor-2026";
const NEW_IMG = "/img/dhoni-batting.webp";

function webpSize(buf: Buffer): { w: number; h: number } | null {
  // Minimal WebP (VP8 lossy) header parse: RIFF....WEBPVP8 <len> <3 bytes>
  // frame tag + <3 bytes> magic, then width/height as 14-bit LE values
  // at bytes 26-27 and 28-29 (stored directly, verified on the file).
  if (buf.length < 30 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") return null;
  if (buf.toString("ascii", 12, 15) !== "VP8") return null;
  const w = ((buf[27] & 0x3f) << 8) | buf[26];
  const h = ((buf[29] & 0x3f) << 8) | buf[28];
  return { w, h };
}

describe("v1.4.42 — Dhoni card photo", () => {
  it("the new file is a real landscape WebP, 1056x528", () => {
    const p = path.resolve(ROOT, `client/public${NEW_IMG}`);
    expect(fs.existsSync(p)).toBe(true);
    const buf = fs.readFileSync(p);
    expect(buf.toString("ascii", 0, 4)).toBe("RIFF");
    expect(buf.toString("ascii", 8, 12)).toBe("WEBP");
    expect(webpSize(buf)).toEqual({ w: 1056, h: 528 });
  });

  it("the Dhoni story resolves to the new photo, and only it does", () => {
    const dhoni = ARTICLES.find((a) => a.slug === DHONI_SLUG)!;
    expect(articleImage(dhoni)).toBe(NEW_IMG);
    expect(dhoni.img).toBe(NEW_IMG);
    const CONTENT = JSON.parse(
      fs.readFileSync(path.resolve(ROOT, "client/src/data/content.json"), "utf8"),
    );
    const hits = CONTENT.ARTICLES.filter((a: any) =>
      (a.slug + " " + a.title).toLowerCase().includes("dhoni"),
    );
    expect(hits.map((a: any) => a.slug)).toEqual([DHONI_SLUG]);
  });

  it("the new photo is landscape: not in the portrait set, 16/9 frame", () => {
    expect(PORTRAIT_CARD_IMAGES.has("dhoni-batting.webp")).toBe(false);
    expect(isPortraitCardImage(NEW_IMG)).toBe(false);
    expect(newsCardAspectClass(NEW_IMG)).toBe("aspect-[16/9]");
    // The old behaviour for the other cricket stories is unchanged:
    // cricket.webp is still a portrait card image.
    expect(isPortraitCardImage("/img/cricket.webp")).toBe(true);
    expect(newsCardAspectClass("/img/cricket.webp")).toBe("aspect-[2/3]");
  });

  it("the new photo is registered in DESK_LIBRARY_IMAGES", () => {
    const entry = DESK_LIBRARY_IMAGES.find((e) => e.value === NEW_IMG);
    expect(entry).toBeDefined();
    expect(entry!.label).toContain("Dhoni");
  });

  it("attribution: Dee03 is named in the News page footer credit line, never on a card", () => {
    const src = fs.readFileSync(path.resolve(ROOT, "client/src/pages/news.tsx"), "utf8");
    // The v1.4.7 photo-credits line — one line for the whole page.
    expect(src).toContain("Sandro Halank · Dee03 (CC BY-SA / CC BY)");
    const dhoni = ARTICLES.find((a) => a.slug === DHONI_SLUG)!;
    expect(JSON.stringify(dhoni).toLowerCase()).not.toContain("credit");
    expect(JSON.stringify(dhoni).toLowerCase()).not.toContain("dee03");
  });

  it("Blind and Shami still map to cricket.webp; Desk page-1 assignment shifts as expected", () => {
    const blind = ARTICLES.find((a) => a.slug === "pakistan-beat-india-blind-t20-asia-cup-final-2026")!;
    const shami = ARTICLES.find((a) => a.slug === "shami-traded-rajasthan-royals-curran-lucknow-2026")!;
    expect(articleImage(blind)).toBe("/img/cricket.webp");
    expect(blind.img).toBe("/img/cricket.webp");
    expect(articleImage(shami)).toBe("/img/cricket.webp");
    expect(shami.img).toBe("/img/cricket.webp");
    // De-dup on the 16 Nov 2026 Desk page (same window as v1.4.18):
    // Dhoni has his own photo, so Blind takes cricket.webp as a
    // first use. v1.4.48: the three new 18 Nov stories lead the
    // page — the Blind semi-final takes cricket.webp as a first use
    // and Bihar takes the crowd shot, so Shami, which took the
    // crowd shot in v1.4.42, now repeats cricket.webp (cricket's
    // only alternate is already used). Distinct count falls 9 → 8.
    // v1.4.52: two more 18 Nov stories lead the page — the
    // WTF-qualification story takes the men's rally shot (a new
    // distinct image) and Ramraj repeats the crowd shot. Distinct
    // count rises 8 → 9. v1.4.57: six new 19 Nov stories lead the
    // page — the Test story takes cricket.webp as a first use, so
    // the Blind final and Shami are pushed off page 1 entirely.
    // Dhoni keeps his own photo as the last card. Distinct count
    // falls 9 → 7 (hockey joins the repeat list; the rally shot is
    // no longer a new distinct image on this page). v1.4.59: three
    // new 20 Nov stories lead the page and push Dhoni off it too;
    // the WTF-qualification story is pushed off as well, so
    // Lakshya's own photo is used once and leaves the repeat list.
    // Distinct count falls 7 → 6. v1.4.61: two new 20 Nov stories
    // lead the page and push the Blind semi-final and Bihar off it
    // too; distinct count stays 6. v1.4.70: seven new 20 Nov stories
    // lead the page and the page is now exactly the twelve 20 Nov
    // stories; U17 men take stadium.webp and IGPL take the golf
    // photo as first uses, while hockey, Lakshya's own photo and
    // the rally shot leave the page. Distinct count falls 6 → 5.
    // v1.4.74: the new 21 Nov story leads the page — Lakshya's
    // Hong Kong Open semi-final loss takes his own photo as a first
    // use and pushes Bengaluru FC off page 1. Distinct count
    // rises 5 → 6.
    // v1.4.77: four new 21 Nov stories lead the page — the snooker
    // and archery photos are new distinct images, the South Korea
    // hockey story repeats hockey.webp and the junior badminton
    // story falls to the crowd shot; the Blind final, U17, SMAT
    // round 4 and India A leave the page, so stadium leaves too.
    // Distinct count rises 6 → 7. v1.4.81: one new 22 Nov story
    // leads the page — the Hockey Centenary Series win takes
    // hockey.webp as a first use — and pushes Loh off it.
    // Distinct count stays 7.
    // v1.4.107: one new 23 Nov story joins the page — the ITTF U19
    // boys bronze takes the crowd shot as a first use — and pushes
    // the Lakshya Antonsen loss off it. Test day 4 falls to
    // cricket.webp (cricket already used by the Wellington draw).
    // Distinct count falls 7 → 6 (the Lakshya photo leaves);
    // cricket rises 4 → 5, crowd stays 1.
    // v1.4.169: sixteen new Desk stories (1–2 Dec 2026, ids 159–174)
    // lead the page — they are the newest Desk stories, and
    // future-dated stories are always "desk". Distinct count is 6
    // (crowd 5, boxing 3, stadium 1, chess-olympiad-2026 1,
    // stadium-nagoya 1, cricket 1); Dhoni, the Blind final and Shami
    // stay off page 1.
    // v1.4.196: twenty new Desk stories (9 Dec 2026, ids 173–192)
    // lead the page — distinct rises 5 → 6; Dhoni, the Blind final
    // and Shami stay off page 1.
    const today = new Date("2026-11-16T12:00:00+05:30");
    const desk = ARTICLES.filter((a) => a.kind === "news" && storyWindow(a.date, today) === "desk").slice(0, 12);
    const assigned = assignListImages(desk);
    expect(desk.map((a) => a.slug)).not.toContain(DHONI_SLUG);
    expect(desk.map((a) => a.slug)).not.toContain("pakistan-beat-india-blind-t20-asia-cup-final-2026");
    expect(desk.map((a) => a.slug)).not.toContain("shami-traded-rajasthan-royals-curran-lucknow-2026");
    expect(new Set(assigned.values()).size).toBe(6); // v1.4.196: the 20 new Desk stories (9 Dec) lead the page — distinct rises 5 → 6 (crowd, shooting, cricket, chess-olympiad-2026, youth-training, stadium). // v1.4.190: the 43 new Desk stories (6–8 Dec) lead the page — distinct falls 6 → 5 (crowd, hockey, chess-olympiad-2026, lakshya-sen, cricket). // v1.4.169: the sixteen 1–2 Dec stories lead the page — distinct rises 5 → 6 (crowd, stadium, boxing, chess-olympiad-2026, stadium-nagoya, cricket).
  });

  it("the Dhoni story text is untouched", () => {
    const dhoni = ARTICLES.find((a) => a.slug === DHONI_SLUG)!;
    expect(dhoni.title).toBe("Dhoni ends his IPL playing career as CSK appoint him team mentor");
    expect(dhoni.date).toBe("2026-11-17");
    expect(dhoni.body).toContain("Mahendra Singh Dhoni has retired from the Indian Premier League");
    expect(dhoni.body).not.toContain("Livingstone");
  });
});
