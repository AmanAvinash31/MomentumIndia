/**
 * v1.4.137 — on v1.4.136. A small, filter-scoped patch: every sport
 * row in the /events sports filter (Popular row + all carousel pages)
 * gains a small inline-SVG icon tagged to its sport name, sitting
 * between the checkbox box and the name. One consistent style:
 * 24x24 viewBox, stroke-based, `currentColor`, decorative
 * (`aria-hidden`). Any sport value with no entry falls back to the
 * "medal" glyph — never a broken icon.
 *
 * Nothing else changes: no hero, grid, map, Insights, "The years,
 * counted", data, event cards, sort control, pagination, year
 * toggle, other filter sections, or carousel behaviour.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  SPORT_ICON_BY_SPORT,
  SPORT_ICON_FALLBACK_GLYPH,
  SPORT_ICON_GLYPHS,
  SportIcon,
  sportIconGlyph,
  sportIconGlyphId,
} from "@/components/events/sport-icons";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");

/** The 82 sport values with an explicit glyph entry, in count order,
 * verified against the shipped inventory 27 Nov 2026. Distinct
 * values that share a glyph are listed separately on purpose.
 * v1.4.146: the 4 fold sports (Korfball, Roll Ball, Soft Tennis,
 * Wheelchair Rugby) have NO explicit entry — they fall back to the
 * medal glyph (see the last test in this file). */
const ALL_SPORTS: [string, string][] = [
  ["Cricket", "cricket"],
  ["Athletics", "runner"],
  ["Chess", "chess-pawn"],
  ["Football", "soccer-ball"],
  ["Running", "runner"],
  ["Badminton", "shuttlecock"],
  ["Hockey", "hockey-stick"],
  ["Tennis", "tennis-racquet"],
  ["Wrestling", "dumbbell"],
  ["Basketball", "basketball"],
  ["Boxing", "boxing-glove"],
  ["Handball", "ball-arc"],
  ["Shooting", "target"],
  ["Archery", "bow-arrow"],
  ["Cycling", "bicycle"],
  ["Kabaddi", "person"],
  ["Multi-sport", "trophy"],
  ["Motorsport", "flag"],
  ["Netball", "ball-hoop"],
  ["Rugby", "rugby-ball"],
  ["Table Tennis", "table-paddle"],
  ["Triathlon", "stopwatch"],
  ["Functional fitness", "kettlebell"],
  ["Judo", "belt"],
  ["Squash", "squash-racquet"],
  ["Volleyball", "volleyball"],
  ["Ice Hockey", "ice-hockey"],
  ["Powerlifting", "barbell"],
  ["Softball", "softball-bat"],
  ["Taekwondo", "fist"],
  ["Weightlifting", "barbell"],
  ["Winter sports", "snowflake"],
  ["Bodybuilding", "dumbbell"],
  ["Golf", "golf-flag"],
  ["Gymnastics", "rings"],
  ["Karate", "fist"],
  ["Obstacle course racing", "hurdle"],
  ["Para Athletics", "runner"],
  ["Sailing", "sailboat"],
  ["Skateboarding", "skateboard"],
  ["Ball Badminton", "ball"],
  ["Baseball", "softball-bat"],
  ["Billiards and Snooker", "eight-ball"],
  ["Esports", "gamepad"],
  ["Fencing", "foil"],
  ["Kalaripayattu", "fist"],
  ["Kho Kho", "runner"],
  ["Kho-Kho", "runner"],
  ["Pencak Silat", "fist"],
  ["Polo", "mallet"],
  ["Roller Sports", "roller-skate"],
  ["Rowing", "row-boat"],
  ["Swimming", "swimmer"],
  ["Thang-Ta", "swords"],
  ["Wushu", "fist"],
  ["Aquatics", "swimmer"],
  ["Arm Wrestling", "dumbbell"],
  ["Bridge", "cards"],
  ["Canoeing", "paddle-boat"],
  ["Canoeing and Kayaking", "paddle-boat"],
  ["Gatka", "swords"],
  ["Gilli-Danda", "sticks"],
  ["Indigenous Games", "torch"],
  ["Ju-Jitsu", "belt"],
  ["Kickboxing", "fist"],
  ["Mallakhamb", "pole"],
  ["Muaythai", "fist"],
  ["Multi-sport (beach sports)", "beach-ball"],
  ["Multi-sport (para)", "trophy"],
  ["Multi-sport (school)", "trophy"],
  ["Open-water swimming", "swimmer"],
  ["Para Swimming", "swimmer"],
  ["Para-sports", "trophy"],
  ["Pickleball", "pickle-paddle"],
  ["Sepak Takraw", "rattan-ball"],
  ["Sport Climbing", "mountain"],
  ["Surfing", "surf"],
  ["Tug of War", "rope"],
  ["Water Polo", "ball-waves"],
  ["Windsurfing", "windsurf"],
  ["Woodball", "mallet"],
  ["Yoga", "lotus"],
];

describe("v1.4.137 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.137 header in history (v1.4.138 is now on top)", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.137 (on v1.4.136)");
    expect(notes).toContain("# PATCH NOTES — v1.4.136 (on v1.4.135)");
    expect(notes).toContain("# PATCH NOTES — v1.4.135 (on v1.4.133)");
    expect(notes).toContain("# PATCH NOTES — v1.4.133 (on v1.4.132)");
    expect(notes).toContain("v1.4.134");
    expect(notes.split("\n").length).toBeGreaterThan(9000);
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
    expect(notes).toContain("25871c2ee91e6cbe1e058ad48e7784e2");
    expect(notes).toContain("98cc64a7391c62b659f0f4d6c4c7fed9");
    expect(notes).toContain("sportIconGlyphId");
  });
});

describe("v1.4.137 — sport icon coverage (82 explicit entries + 4 medal fallbacks)", () => {
  it("lists exactly 82 sports", () => {
    expect(ALL_SPORTS.length).toBe(82);
    expect(new Set(ALL_SPORTS.map(([s]) => s)).size).toBe(82);
  });

  it("every sport resolves to its expected glyph", () => {
    for (const [sport, glyph] of ALL_SPORTS) {
      expect(sportIconGlyphId(sport)).toBe(glyph);
      expect(SPORT_ICON_GLYPHS[glyph]).toBeDefined();
    }
  });

  it("both Kho Kho spellings resolve (two distinct values)", () => {
    expect(SPORT_ICON_BY_SPORT["Kho Kho"]).toBe("runner");
    expect(SPORT_ICON_BY_SPORT["Kho-Kho"]).toBe("runner");
    expect(Object.keys(SPORT_ICON_BY_SPORT)).toContain("Kho Kho");
    expect(Object.keys(SPORT_ICON_BY_SPORT)).toContain("Kho-Kho");
  });

  it("all four Multi-sport values resolve", () => {
    expect(SPORT_ICON_BY_SPORT["Multi-sport"]).toBe("trophy");
    expect(SPORT_ICON_BY_SPORT["Multi-sport (beach sports)"]).toBe("beach-ball");
    expect(SPORT_ICON_BY_SPORT["Multi-sport (para)"]).toBe("trophy");
    expect(SPORT_ICON_BY_SPORT["Multi-sport (school)"]).toBe("trophy");
  });

  it("Canoeing and Canoeing and Kayaking resolve separately", () => {
    expect(SPORT_ICON_BY_SPORT["Canoeing"]).toBe("paddle-boat");
    expect(SPORT_ICON_BY_SPORT["Canoeing and Kayaking"]).toBe("paddle-boat");
  });

  it("every glyph id referenced by the map exists in the glyph set", () => {
    for (const [sport, glyph] of Object.entries(SPORT_ICON_BY_SPORT)) {
      expect(SPORT_ICON_GLYPHS[glyph]).toBeDefined();
      expect(SPORT_ICON_GLYPHS[glyph].length).toBeGreaterThan(0);
    }
  });

  it("an unknown sport falls back to the medal glyph — never undefined", () => {
    expect(sportIconGlyphId("No Such Sport")).toBe(SPORT_ICON_FALLBACK_GLYPH);
    expect(sportIconGlyphId("No Such Sport")).toBe("medal");
    expect(sportIconGlyph("No Such Sport")).toBe(SPORT_ICON_GLYPHS.medal);
    expect(sportIconGlyph("")).toBe(SPORT_ICON_GLYPHS.medal);
  });
});

describe("v1.4.137 — sport icon glyphs are valid SVG primitives", () => {
  it("every glyph has at least one element and all coordinates stay in the 24x24 viewBox", () => {
    for (const [id, glyph] of Object.entries(SPORT_ICON_GLYPHS)) {
      expect(glyph.length).toBeGreaterThan(0);
      for (const el of glyph) {
        if (el.k === "path") {
          expect(el.d.length).toBeGreaterThan(0);
          expect(el.d.startsWith("M")).toBe(true);
          const nums = el.d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
          expect(nums.length).toBeGreaterThan(0);
          for (const n of nums) {
            expect(n).toBeGreaterThanOrEqual(0);
            expect(n).toBeLessThanOrEqual(24);
          }
        } else if (el.k === "circle") {
          expect(el.r).toBeGreaterThan(0);
          expect(el.cx).toBeGreaterThanOrEqual(0);
          expect(el.cx).toBeLessThanOrEqual(24);
          expect(el.cy).toBeGreaterThanOrEqual(0);
          expect(el.cy).toBeLessThanOrEqual(24);
        } else {
          for (const v of [el.x1, el.y1, el.x2, el.y2]) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(24);
          }
        }
      }
    }
  });

  it("the Popular 8 glyphs are the right shape for their sports", () => {
    // Cricket: bat blade path + ball circle.
    expect(SPORT_ICON_GLYPHS.cricket.some((e) => e.k === "circle" && e.r === 2.5)).toBe(true);
    // Badminton: shuttlecock cork + feather arc.
    expect(SPORT_ICON_GLYPHS.shuttlecock.some((e) => e.k === "path" && e.d.includes("Q12 4.5"))).toBe(true);
    // Chess: pawn head circle.
    expect(SPORT_ICON_GLYPHS["chess-pawn"].some((e) => e.k === "circle" && e.cx === 12 && e.cy === 6)).toBe(true);
    // Football: soccer ball with pentagon.
    expect(SPORT_ICON_GLYPHS["soccer-ball"].some((e) => e.k === "path" && e.d.includes("L15 10.7"))).toBe(true);
    // Tennis: racquet head + ball; Squash: racquet head, no ball.
    expect(SPORT_ICON_GLYPHS["tennis-racquet"].some((e) => e.k === "circle" && e.r === 1.8)).toBe(true);
    expect(SPORT_ICON_GLYPHS["squash-racquet"].some((e) => e.k === "circle" && e.r === 1.8)).toBe(false);
  });
});

describe("v1.4.137 — SportIcon renders", () => {
  it("renders a decorative svg with the right glyph for the sport", () => {
    const cricket = renderToStaticMarkup(createElement(SportIcon, { name: "Cricket" }));
    expect(cricket).toContain("<svg");
    expect(cricket).toContain('aria-hidden="true"');
    expect(cricket).toContain('data-testid="hub-sport-icon"');
    expect(cricket).toContain('viewBox="0 0 24 24"');
    expect(cricket).toContain("M15.5 2.5"); // cricket bat blade
    const badminton = renderToStaticMarkup(createElement(SportIcon, { name: "Badminton" }));
    expect(badminton).toContain("Q12 4.5"); // shuttlecock feather arc
    expect(badminton).not.toContain("M15.5 2.5");
  });

  it("an unknown sport renders the medal fallback", () => {
    const unknown = renderToStaticMarkup(createElement(SportIcon, { name: "No Such Sport" }));
    expect(unknown).toContain("<svg");
    // The medal's outer circle (cx 12, cy 14.5, r 5.5) is unique to it.
    expect(unknown).toContain('cx="12" cy="14.5" r="5.5"');
  });
});

describe("v1.4.137 — real directory sports all resolve", () => {
  it("82 of the 86 distinct sports in the 566-event directory have an explicit icon entry; the 4 fold sports fall back to the medal glyph", () => {
    const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as { sport: string }[];
    const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as { sport: string }[];
    expect(rows2026.length + rows2027.length).toBe(566);
    const sports = [...new Set([...rows2026, ...rows2027].map((r) => r.sport))];
    expect(sports.length).toBe(86);
    const explicit = sports.filter((sport) => SPORT_ICON_BY_SPORT[sport] !== undefined);
    expect(explicit).toHaveLength(82);
    const fallbackSports = ["Korfball", "Roll Ball", "Soft Tennis", "Wheelchair Rugby"];
    for (const sport of fallbackSports) {
      expect(sports).toContain(sport);
      expect(SPORT_ICON_BY_SPORT[sport]).toBeUndefined();
      expect(sportIconGlyphId(sport)).toBe(SPORT_ICON_FALLBACK_GLYPH);
    }
    for (const sport of explicit) {
      expect(SPORT_ICON_BY_SPORT[sport]).toBeDefined();
      expect(sportIconGlyphId(sport)).not.toBe(SPORT_ICON_FALLBACK_GLYPH);
    }
  });
});
