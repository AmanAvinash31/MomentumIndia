/**
 * v1.4.184 §5 — medal provenance: 41 / 864 / 602 = 1,507, pinned.
 * No cascade to 1,506 / 863 / 1,661. Para is separate, per-edition
 * only: the checklist's "para 187" was found nowhere in the tree,
 * so no all-time para total is published here.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  ALL_TIME_TOTAL,
  ALL_TIME_TOTAL_NUMBER,
  MEDAL_COUNTS,
  PARA_COUNTS,
  RECONCILIATION_NOTES,
} from "@/data/medals-canonical";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

describe("v1.4.184 — medal provenance is pinned at 41 / 864 / 602 = 1,507", () => {
  it("names the three counts with gold / silver / bronze splits that sum to each total", () => {
    expect(MEDAL_COUNTS.olympics.split).toEqual({ gold: 10, silver: 10, bronze: 21, total: 41 });
    expect(MEDAL_COUNTS.asianGames.split).toEqual({ gold: 204, silver: 266, bronze: 394, total: 864 });
    expect(MEDAL_COUNTS.commonwealthGames.split).toEqual({ gold: 215, silver: 207, bronze: 180, total: 602 });
  });

  it("sums to 1,507 across the three Games, with the split adding up too", () => {
    expect(ALL_TIME_TOTAL_NUMBER).toBe(1507);
    expect(
      MEDAL_COUNTS.olympics.split.total +
        MEDAL_COUNTS.asianGames.split.total +
        MEDAL_COUNTS.commonwealthGames.split.total,
    ).toBe(1507);
    expect(ALL_TIME_TOTAL).toEqual({ gold: 429, silver: 483, bronze: 595, total: 1507 });
  });

  it("states the reconciliation note: the Asian edition rows sum to 863, one bronze short of 864", () => {
    expect(RECONCILIATION_NOTES.join(" ")).toContain("863");
    expect(RECONCILIATION_NOTES.join(" ")).toContain("864");
    expect(RECONCILIATION_NOTES.join(" ")).toContain("1,506 vs 1,507");
  });

  it("keeps para separate and per-edition only — no invented all-time para total", () => {
    expect(PARA_COUNTS).toEqual([
      expect.objectContaining({ edition: expect.stringContaining("2026"), split: { gold: 30, silver: 35, bronze: 49, total: 114 } }),
      expect.objectContaining({ edition: expect.stringContaining("2022"), split: { gold: 29, silver: 31, bronze: 51, total: 111 } }),
    ]);
    // The checklist's "para 187" appears nowhere as a published
    // figure: it is only named in a comment explaining it was searched
    // for and not found. No para entry totals 187.
    const src = read("client/src/data/medals-canonical.ts");
    expect(src).not.toContain("187 medals");
    expect(PARA_COUNTS.every((p) => p.split.total !== 187)).toBe(true);
  });

  it("never applies the 1,506 cascade — the pinned totals stay 1,507 / 864", () => {
    // The file names the open wrinkle in its notes (that's honesty,
    // not a cascade); the data itself must stay on the published
    // figures, so assert values, not the absence of the digits.
    expect(ALL_TIME_TOTAL_NUMBER).toBe(1507);
    expect(MEDAL_COUNTS.asianGames.split.total).toBe(864);
    expect(ALL_TIME_TOTAL.total).toBe(1507);
  });
});
