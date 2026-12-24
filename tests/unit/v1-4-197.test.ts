/**
 * v1.4.197 — cumulative notes, drawer three-block removal.
 *
 * Aman, 9 Dec 2026, "Remove 1,2,3": the mobile drawer loses its
 * three More-sheet blocks — the four top links, the nine destination
 * cards (Top 8 + Archives) and the Directories & Guides accordions.
 * The drawer itself, its header menu-button trigger, the menu list,
 * the search entry and the theme / Lite toggles stay: the drawer
 * still holds the menu list, so it is NOT empty (see §197.4) and the
 * drawer-removal question goes back to Aman.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");

describe("v1.4.197 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.197 header and keeps the history", () => {
    const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");
    expect(notes).toContain("# PATCH_NOTES — v1.4.197 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.196 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.195 (on v1.4.182)");
    expect(notes).toContain("## §197.0 What changed (summary)");
    expect(notes).toContain("## §197.1 What changed (files)");
    expect(notes).toContain("## §197.2 Tests");
    expect(notes).toContain("## §197.3 Verification");
    expect(notes).toContain("## §197.4 Open item — the drawer stays");
    expect(notes).toContain("## §197.5 Zips");
    expect(notes).toContain("Remove 1,2,3");
    expect(notes).toContain("TOP_8_DESTINATIONS");
    expect(notes).toContain("Directories & Guides");
    expect(notes).toContain("MobileDrawer196");
  });
});
