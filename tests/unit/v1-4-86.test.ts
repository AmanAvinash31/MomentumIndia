/**
 * v1.4.86 — F1-style athlete ID card on every profile.
 * Chips come from the site's own personMedals data (never invented);
 * the preview's three verified records are pinned here. Sport icons
 * come from the site's category-icon mapping; racquet & cue sports
 * and golf keep the plain sport label. The 16 photos whose raw
 * originals exceed 1200px ship at full resolution (WebP q82) instead
 * of the v1.4.82 1200px cap; Sindhu's file is already her full
 * verified original (1080x793) and stays as-is.
 */
import fs from "node:fs";
import path from "node:path";
import { Bike, Brain, Dumbbell, Flag, Footprints, Target, Trophy, Waves, Zap } from "lucide-react";
import { mergeAthletes, personMedals } from "@/data";
import { cardSportIcon, cardTint } from "@/components/athlete-profile";
import { sportHeroColor } from "@/components/events/event-detail-helpers";

const imgPath = (f: string) => path.resolve(__dirname, "../../client/public/img", f);

// The 16 photos whose raw originals exceed the v1.4.82 1200px cap,
// with the raw originals' dimensions (verified with PIL, 22 Nov 2026).
const HD_DIMS: Record<string, [number, number]> = {
  "aditi-ashok": [2184, 1456],
  "elavenil-valarivan": [1792, 2688],
  "joshana-chinappa": [2048, 4328],
  "leander-paes": [2428, 3648],
  "mairaj-ahmad-khan": [1765, 3117],
  "manpreet-kaur": [2038, 1456],
  "manu-bhaker": [2200, 1578],
  "mirabai-chanu": [2200, 1920],
  "neeraj-chopra": [2845, 2998],
  "rajesh-ramesh": [3438, 4527],
  "saina-nehwal": [1900, 1860],
  "tajinderpal-singh-toor": [3560, 4526],
  "vijay-kumar": [2200, 2014],
  "women-s-cricket-t20-team": [3264, 2448],
  "women-s-kabaddi-team": [2200, 1411],
  "yogeshwar-dutt": [2078, 1272],
};

/** Width/height of a plain (lossy VP8) WebP from its frame header. */
function webpDims(buf: Buffer): [number, number] {
  expect(buf.subarray(0, 4).toString("latin1")).toBe("RIFF");
  expect(buf.subarray(8, 12).toString("latin1")).toBe("WEBP");
  return [(buf[26] | (buf[27] << 8)) & 0x3fff, (buf[28] | (buf[29] << 8)) & 0x3fff];
}

describe("v1.4.86 F1 athlete ID card", () => {
  it("the preview's three verified chip records come from personMedals", () => {
    const bySlug = new Map(mergeAthletes([]).map((p) => [p.slug, p]));
    const check = (slug: string, g: number, s: number, b: number) => {
      const p = bySlug.get(slug);
      expect(p).toBeDefined();
      const m = personMedals(p!);
      expect([m.G, m.S, m.B, m.G + m.S + m.B]).toEqual([g, s, b, g + s + b]);
    };
    check("vijay-kumar", 6, 3, 3);
    check("neeraj-chopra", 5, 3, 0); // v1.4.164: Glasgow 2026 javelin silver
    check("pv-sindhu", 3, 6, 5);
  });

  it("card tints match the preview for the three preview sports, site colours elsewhere", () => {
    expect(cardTint("Shooting")).toEqual(["#1d4ed8", "#3b82f6"]);
    expect(cardTint("Shooting, trap")).toEqual(["#1d4ed8", "#3b82f6"]);
    expect(cardTint("Athletics")).toEqual(["#eb600f", "#ff9832"]);
    expect(cardTint("Athletics, javelin")).toEqual(["#eb600f", "#ff9832"]);
    expect(cardTint("Badminton")).toEqual(["#15803d", "#16a34a"]);
    expect(cardTint("Cricket")).toEqual(sportHeroColor("Cricket"));
    expect(cardTint("Wrestling")).toEqual(sportHeroColor("Wrestling"));
  });

  it("sport icons follow the site mapping; racquet sports and golf keep the plain label", () => {
    expect(cardSportIcon("Shooting")).toBe(Target);
    expect(cardSportIcon("Shooting, trap")).toBe(Target);
    expect(cardSportIcon("Archery")).toBe(Target);
    expect(cardSportIcon("Athletics")).toBe(Zap);
    expect(cardSportIcon("Athletics, javelin")).toBe(Zap);
    expect(cardSportIcon("Badminton")).toBeNull();
    expect(cardSportIcon("Tennis")).toBeNull();
    expect(cardSportIcon("Squash")).toBeNull();
    expect(cardSportIcon("Table tennis")).toBeNull();
    expect(cardSportIcon("Golf")).toBeNull();
    expect(cardSportIcon("Wrestling")).toBe(Dumbbell);
    expect(cardSportIcon("Boxing")).toBe(Dumbbell);
    expect(cardSportIcon("Weightlifting")).toBe(Dumbbell);
    expect(cardSportIcon("Cricket")).toBe(Trophy);
    expect(cardSportIcon("Hockey")).toBe(Trophy);
    expect(cardSportIcon("Swimming")).toBe(Waves);
    expect(cardSportIcon("Sailing")).toBe(Waves);
    expect(cardSportIcon("Chess")).toBe(Brain);
    expect(cardSportIcon("Kabaddi")).toBe(Flag);
    expect(cardSportIcon("Cycling")).toBe(Bike);
    expect(cardSportIcon("Marathon")).toBe(Footprints);
    expect(cardSportIcon("Para Athletics")).toBe(Zap);
    expect(cardSportIcon("Para Shooting")).toBe(Target);
  });

  it("card tint and icon resolve for every athlete without throwing", () => {
    for (const p of mergeAthletes([])) {
      const [from, to] = cardTint(p.sport);
      expect(from).toMatch(/^#[0-9a-f]{6}$/);
      expect(to).toMatch(/^#[0-9a-f]{6}$/);
      const icon = cardSportIcon(p.sport);
      expect(icon === null || typeof icon === "object" || typeof icon === "function").toBe(true);
    }
  });

  it("the 16 HD photos ship at their raw originals' dimensions as WebP", () => {
    for (const [slug, dims] of Object.entries(HD_DIMS)) {
      const buf = fs.readFileSync(imgPath(`real-${slug}.webp`));
      expect(buf.length).toBeGreaterThan(1000);
      expect(webpDims(buf)).toEqual(dims);
    }
  });

  it("Sindhu's photo stays at her full verified original (1080x793)", () => {
    expect(webpDims(fs.readFileSync(imgPath("real-pv-sindhu.webp")))).toEqual([1080, 793]);
  });

  it("the old white ID card is gone; the F1 card renders with the photo testid", () => {
    const src = fs.readFileSync(path.resolve(__dirname, "../../client/src/components/athlete-profile.tsx"), "utf8");
    expect(src).toContain('data-testid="athlete-id-card"');
    expect(src).toContain('data-testid="athlete-photo"');
    expect(src).toContain("AthleteIdCard");
    // the old gradient name panel is gone (min-h-[150px] still lives
    // legitimately in the Moments rail below, so pin the panel itself)
    expect(src).not.toContain("linear-gradient(135deg,#0b1226_0%,#1b2a5e_55%,#ff6712_130%)");
    // the removed label's rendered text (the word survives only in
    // code comments explaining that it must never come back)
    expect(src).not.toContain("DRIVER-STYLE ID");
    expect(src).not.toContain("F1 INSPIRATION");
    expect(src).not.toContain("rotate-[1.2deg]");
  });
});
