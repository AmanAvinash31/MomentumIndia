/**
 * v1.4.207 — the homepage essentials circle goes live.
 *
 * Aman, 11 Dec 2026 ~18:18 SGT, chose "Make the circle live
 * (latest result)" over removing it. The circle was hardcoded to
 * the Wellington Test (19–23 Nov 2026) and had sat static on
 * "TEST RESULT / Wellington result" since 23 Nov. It now derives
 * from the merged Desk wire + shipped set with the v1.4.206 board
 * classifier, result detector and shipped-date guard: newest
 * qualifying result wins, non-results never qualify, a
 * re-published shipped story counts on its shipped date, the
 * shipped set is the wire-empty fallback, and no qualifying
 * result hides the circle. Today it resolves to the Sindarov
 * world-title story (11 Dec).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, type Article } from "@/data";
import { latestResultStory } from "../../client/src/lib/match-centre-board";
import { latestResultCircle } from "../../client/src/lib/latest-result-circle";
import type { BoardWireRow } from "../../client/src/lib/match-centre-wire";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const STORIES = () => read("client/src/components/stories-row.tsx");

const story = (slug: string, title: string, date: string, dek = ""): Article => ({
  slug, title, dek, date, g: "asian", img: "", body: "", paras: [], kind: "news",
});

const wireRow = (slug: string, title: string, published_at: string, excerpt = ""): BoardWireRow => ({
  slug, title, excerpt, published_at,
});

describe("v1.4.207 — the circle derives the latest result", () => {
  it("today's shipped set resolves to the Sindarov world-title story", () => {
    const circle = latestResultCircle(undefined, ARTICLES)!;
    expect(circle).not.toBeNull();
    expect(circle.article.slug).toBe(
      "northeast-united-beat-inter-kashi-4-0-isl-2026", // v4.0.11
    );
    expect(circle.sport).toBe("football"); // v4.0.11
    expect(circle.date).toBe("2026-12-12"); // v4.0.11
    expect(circle.line1).toBe("FOOTBALL"); // v4.0.11
    // No scoreline in the title itself — the 7.5–5.5 in the dek is
    // never mined for the face.
    expect(circle.line2).toBe("RESULT"); // v4.0.11: no scoreline mined
    expect(circle.sub).toContain("NorthEast"); // v4.0.11
  });

  it("a newer wire result takes the circle, with its title scoreline", () => {
    const circle = latestResultCircle(
      [
        wireRow(
          "lakshya-sen-beats-lanier-world-tour-finals-2026",
          "Lakshya Sen beats Alex Lanier 21-14, 21-16 to reach World Tour Finals semi-finals",
          "2026-12-12T10:00:00Z",
          "Lakshya Sen beat Alex Lanier in straight games in Hangzhou.",
        ),
      ],
      ARTICLES,
    )!;
    expect(circle.article.slug).toBe("lakshya-sen-beats-lanier-world-tour-finals-2026");
    expect(circle.sport).toBe("badminton");
    expect(circle.date).toBe("2026-12-12");
    expect(circle.line1).toBe("BADMINTON");
    expect(circle.line2).toBe("21–14");
    expect(circle.sub).toBe("Lakshya Sen beats Alex Lanier…");
  });

  it("non-results never take the circle, however new", () => {
    const junk = [
      wireRow("rp-singh-elected-hockey-india-president-2027", "RP Singh elected Hockey India president in a 48-2 vote", "2026-12-12T10:00:00Z"),
      wireRow("esha-singh-issf-pistol-athlete-of-the-year-2027", "Esha Singh named ISSF pistol shooter of the year", "2026-12-12T11:00:00Z"),
      wireRow("india-squad-announced-hockey-world-cup-2027", "India squad announced for the Hockey World Cup", "2026-12-12T12:00:00Z"),
      wireRow("sindhu-lakshya-world-tour-finals-draw-2027", "Sindhu drawn with Yamaguchi; Lakshya grouped with Vitidsarn", "2026-12-12T13:00:00Z"),
      wireRow("india-20-medals-gymnasiade-2027", "India finish fourth at the Gymnasiade with 20 medals", "2026-12-12T14:00:00Z"),
    ];
    const circle = latestResultCircle(junk, ARTICLES)!;
    expect(circle.article.slug).toBe(
      "northeast-united-beat-inter-kashi-4-0-isl-2026", // v4.0.11
    );
  });

  it("wire-empty fallback: shipped set alone; no result anywhere hides the circle", () => {
    expect(latestResultCircle([], ARTICLES)!.article.slug).toBe(
      "northeast-united-beat-inter-kashi-4-0-isl-2026", // v4.0.11
    );
    expect(latestResultCircle(null, ARTICLES)!.sport).toBe("football"); // v4.0.11
    expect(latestResultCircle(undefined, [])).toBeNull();
    expect(latestResultCircle([], [])).toBeNull();
    expect(
      latestResultCircle(
        [wireRow("india-squad-announced-hockey-2027", "India squad announced for hockey", "2026-12-12T10:00:00Z")],
        [],
      ),
    ).toBeNull();
    expect(latestResultStory([])).toBeNull();
  });

  it("a re-published shipped story cannot outrank a newer result (shipped date wins)", () => {
    // The PVL Day 6 story re-published on the wire dated 12 Dec
    // counts on its shipped date (6 Dec), so the 11 Dec chess
    // final keeps the circle.
    const shipped = ARTICLES.find(
      (a) => a.slug === "pvl-day-6-goa-bengaluru-straight-set-wins-2026",
    )!;
    const circle = latestResultCircle(
      [wireRow(shipped.slug, shipped.title, "2026-12-12T10:00:00Z", shipped.dek ?? "")],
      ARTICLES,
    )!;
    expect(circle.article.slug).toBe(
      "northeast-united-beat-inter-kashi-4-0-isl-2026", // v4.0.11
    );
    // And in a bare set, the guard is what decides the order.
    const republished: Article = { ...shipped, date: "2026-12-12", body: "", paras: [] };
    const newer = story(
      "india-beat-iran-kabaddi-final-2026",
      "India beat Iran 38-32 to win the Asian Kabaddi Championship",
      "2026-12-11",
    );
    expect(latestResultStory([republished, newer])!.article.slug).toBe(newer.slug);
  });

  it("long sport labels shorten to fit the ring", () => {
    const circle = latestResultCircle(
      [
        wireRow(
          "india-beat-japan-ittf-world-cup-2026",
          "India beat Japan 3-1 at the ITTF World Cup",
          "2026-12-12T10:00:00Z",
        ),
      ],
      ARTICLES,
    )!;
    expect(circle.sport).toBe("table-tennis");
    expect(circle.sportLabel).toBe("Table tennis");
    expect(circle.line1).toBe("TABLE TENNIS");
    expect(circle.line2).toBe("3–1");
  });
});

describe("v1.4.207 — no Wellington hardcode remains in the circle", () => {
  it("stories-row carries no event slug, test window or frozen label", () => {
    const src = STORIES();
    expect(src).not.toContain("WELLINGTON_SLUG");
    expect(src).not.toContain("india-declare-720-9-wellington");
    expect(src).not.toContain("TEST_START");
    expect(src).not.toContain("TEST_END");
    expect(src).not.toContain("Wellington result");
    expect(src).not.toContain("Live Wellington");
    expect(src).not.toContain("f1-story-live-dot");
    // The circle derives live, hides when nothing qualifies, and
    // keeps the same tap-to-overlay interaction.
    expect(src).toContain("latestResultCircle(wireData?.articles, ARTICLES)");
    expect(src).toContain('data-testid="story-bubble-live"');
    expect(src).toContain('aria-label="Latest result"');
    expect(src).toContain("latestCircle.article.slug");
    // The other five circles and the Badminton reorder are intact.
    for (const key of ["tally", "today", "yday", "quiz", "live", "athletes"]) {
      expect(src).toContain(`key: "${key}"`);
    }
    expect(src).toContain('identity?.favourite_sport.toLowerCase() === "badminton"');
  });
});

describe("v1.4.207 — PATCH_NOTES stays cumulative", () => {
  it("prepends the §207 header and keeps the history", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## §207.0 What changed (summary)"); // v1.4.208: §208 prepends, history kept
    expect(notes).toContain("## §206.0 What changed (summary)");
    expect(notes).toContain("## §205.0 What changed (summary)");
    expect(notes).toContain("circle live");
  });
});
