/**
 * v1.4.22 tests — the cut-photo fix (repro 16 Nov 2026, v1.4.21 build).
 *
 * Defect 1 (/events "Follow the big stage" featured card): the frame
 * is 1206x300 at 1440 (4.02:1) while all three photos the card can
 * show are 1.5:1, so `object-cover` showed only 37.3% of the photo's
 * height and sliced through the player. Fixed with `object-contain`
 * over a blurred copy of the same photo filling the frame — the
 * photo renders whole, the banner stays full-bleed, the frame
 * height (210px / 300px) is unchanged.
 *
 * Defect 2 (news / Desk cards): portrait photos (0.67:1) in the
 * fixed 16/9 `object-cover` frame showed only 37.5% of their width
 * and sliced through the subject (cricket batter: helmet crown,
 * bat, stumps, legs, boots). Fixed with an orientation-aware frame:
 * portrait sources get a 2/3 frame (the stock portraits are
 * exactly 1024x1536, so they render whole); landscape sources keep
 * 16/9 (news) / 16/10 (StoryCard), where the crop is ~16% and
 * subjects stay whole. The same frame is used by the homepage Desk
 * rail (.desk-media--portrait) and by StoryCard (news archive,
 * article "Keep reading", athlete / Games grids).
 *
 * Golden Moments is deliberately NOT fixed here: its 2.38:1 stage
 * shows 63% of a 1.5:1 photo's height (hockey heads cropped) and
 * 28% of a portrait slide's width, and no crop or object-position
 * can fit a whole subject in that band — fixing it would redesign
 * the slideshow. It is recorded as a follow-up in PATCH_NOTES §22.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  PORTRAIT_CARD_IMAGES,
  isPortraitCardImage,
  newsCardAspectClass,
  storyCardAspectClass,
  deskMediaPortraitClass,
} from "@/lib/image-fit";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

// v1.4.72: coverVisibleFraction is deleted (no app caller — it only
// pinned the defect geometry for these tests). The fix it measured
// (object-contain / orientation-aware frames) is still pinned by the
// aspect-class tests below, which assert the shipped behaviour.
describe("isPortraitCardImage", () => {
  it("every portrait stock photo is portrait", () => {
    for (const f of ["cricket.webp", "boxing.webp", "weightlifting.webp", "wrestling.webp", "badminton.webp", "celebration.webp"]) {
      expect(isPortraitCardImage(`/img/${f}`)).toBe(true);
    }
  });
  it("portrait athlete photos and hub posters are portrait", () => {
    for (const f of ["real-neeraj-chopra.webp", "real-poovamma-action.webp", "real-pramod-bhagat.webp", "real-sheetal-devi.webp", "real-sumit-antil.webp", "hub-asian-games-2026.webp", "hub-glasgow-2026.webp", "hub-la28.webp"]) {
      expect(isPortraitCardImage(`/img/${f}`)).toBe(true);
    }
  });
  it("landscape photos are not portrait", () => {
    for (const f of ["hockey.webp", "stadium.webp", "archery.webp", "shooting.webp", "relay.webp", "crowd.webp", "lakshya-sen.webp", "badminton-rally.webp", "chess-olympiad-2026.webp"]) {
      expect(isPortraitCardImage(`/img/${f}`)).toBe(false);
    }
  });
  it("unknown, empty and missing sources fall back to landscape (no regression)", () => {
    expect(isPortraitCardImage("/img/some-future-photo.webp")).toBe(false);
    expect(isPortraitCardImage("")).toBe(false);
    expect(isPortraitCardImage(undefined)).toBe(false);
    expect(isPortraitCardImage(null)).toBe(false);
  });
  it("tolerates ./ prefix and query strings", () => {
    expect(isPortraitCardImage("./img/cricket.webp")).toBe(true);
    expect(isPortraitCardImage("/img/cricket.webp?v=2")).toBe(true);
  });
  it("the portrait set matches the measured files on disk", () => {
    for (const f of PORTRAIT_CARD_IMAGES) {
      const p = path.join(ROOT, "client/public/img", f);
      expect(fs.existsSync(p), `${f} must exist`).toBe(true);
    }
  });
});

describe("card frame aspects", () => {
  it("news Desk cards: portrait -> 2/3, landscape -> 16/9", () => {
    expect(newsCardAspectClass("/img/cricket.webp")).toBe("aspect-[2/3]");
    expect(newsCardAspectClass("/img/boxing.webp")).toBe("aspect-[2/3]");
    expect(newsCardAspectClass("/img/stadium.webp")).toBe("aspect-[16/9]");
    expect(newsCardAspectClass("/img/hockey.webp")).toBe("aspect-[16/9]");
    expect(newsCardAspectClass("/img/unknown.webp")).toBe("aspect-[16/9]");
  });
  it("StoryCard: portrait -> 2/3, landscape -> the existing 16/10", () => {
    expect(storyCardAspectClass("/img/cricket.webp")).toBe("aspect-[2/3]");
    expect(storyCardAspectClass("/img/wrestling.webp")).toBe("aspect-[2/3]");
    expect(storyCardAspectClass("/img/archery.webp")).toBe("aspect-[16/10]");
    expect(storyCardAspectClass("/img/crowd.webp")).toBe("aspect-[16/10]");
  });
  it("homepage Desk rail: portrait -> desk-media--portrait, else no class", () => {
    expect(deskMediaPortraitClass("/img/cricket.webp")).toBe("desk-media--portrait");
    expect(deskMediaPortraitClass("/img/lakshya-sen.webp")).toBe("");
    expect(deskMediaPortraitClass(undefined)).toBe("");
  });
});

describe("the fix is wired into the rendered surfaces", () => {
  it("news.tsx Desk cards use the orientation-aware frame, not a bare 16/9", () => {
    const src = read("client/src/pages/news.tsx");
    // v1.4.189: the newsroom lead card still uses the orientation-aware
    // frame — the call takes the desk-images lookup now, not a bare `img`.
    expect(src).toContain("newsCardAspectClass(");
    expect(src).toContain("newsCardAspectClass(deskImages.get(leadStory.slug)");
    // The article hero keeps its own 16/9 frame (left alone per brief).
    expect(src).toContain('className="aspect-[16/9] overflow-hidden rounded-lg"');
  });
  it("home.tsx StoryCard keeps the orientation-aware frame; the Desk rail is text-only (v1.4.88)", () => {
    const src = read("client/src/pages/home.tsx");
    expect(src).toContain("storyCardAspectClass(a.img)");
    // v1.4.88: the approved F1 homepage redesign makes the Desk news
    // text cards with no photos, so the Desk rail no longer renders a
    // photo frame at all — the orientation-aware Desk frame is retired
    // from the homepage (the helper itself is still unit-tested above).
    expect(src).not.toContain("deskMediaPortraitClass");
    expect(src).not.toContain("desk-media");
    expect(src).toContain("f1-news-card");
  });
  it("mi-home-v18.css defines the portrait Desk media frame", () => {
    const css = read("client/src/mi-home-v18.css");
    expect(css).toContain(".desk-media--portrait{aspect-ratio:2/3}");
    expect(css).toContain(".desk-media{aspect-ratio:16/9;");
  });
  it("events featured card: foreground is object-contain, backdrop fills the frame, height unchanged", () => {
    const src = read("client/src/components/events/events-follow-list.tsx");
    expect(src).toContain("h-[210px] sm:h-[300px]");
    expect(src).toContain("object-contain");
    expect(src).toContain("blur-md");
    // The foreground photo (alt = event name) must not be object-cover.
    // (v1.4.116 added srcSet/sizes/loading between src and alt, so the
    // match allows attributes in between.)
    const fg = src.match(/<img\s+src=\{featuredPhoto\(featured\)\}[\s\S]*?alt=\{featured\.event_name\}[\s\S]*?className="([^"]*)"/);
    expect(fg, "featured foreground img").not.toBeNull();
    expect(fg![1]).toContain("object-contain");
    expect(fg![1]).not.toContain("object-cover");
  });
  it("Golden Moments is untouched (follow-up, PATCH_NOTES §22)", () => {
    const css = read("client/src/mi-home-v18.css");
    expect(css).toContain("object-fit:cover");
    expect(read("client/src/pages/home.tsx")).toContain('className={cn("gm-bg"');
  });
});
