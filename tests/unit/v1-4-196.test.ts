/**
 * v1.4.196 — cumulative notes, sport slider, timezone selector,
 * mobile nav integration, trend-web label fix, news backfill 173–192
 * + story-181 correction, BOARD_TODAY 8 Dec -> 9 Dec.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");

describe("v1.4.196 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.196 header and keeps the history", () => {
    const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");
    // v1.4.197: the 196 header is history now (contains, not startsWith).
    expect(notes).toContain("# PATCH_NOTES — v1.4.196 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.195 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.194 (on v1.4.182)");
    expect(notes).toContain("## §196.0 What changed (summary)");
    expect(notes).toContain("## §196.1 What changed (files)");
    expect(notes).toContain("## §196.2 Tests");
    expect(notes).toContain("## §196.3 Verification");
    expect(notes).toContain("Sport slider");
    expect(notes).toContain("Timezone selector");
    expect(notes).toContain("Mobile nav integration");
    expect(notes).toContain("story-181");
    expect(notes).toContain("BOARD_TODAY");
  });
});
