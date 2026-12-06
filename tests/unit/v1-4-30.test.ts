import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

// v1.4.30: /next-major "New and returning sports" becomes the preview's
// filterable list (as in the preview's latest build, inspection
// e7daa8ee-ecec-4686-a3ca-6708e53270f5).
//
// What is pinned:
// - The 8-card grid is gone; the Programme card carries the filterable
//   list: pills All / Debut / Returns / Para and eight rows with exact
//   names, detail lines, badges and categories (4 returns / 3 debut /
//   1 para), Boxing tile "X".
// - The Breaking note, the Women's football line and the IOC source line
//   stay under the list; the Results card above is unchanged.
// - The list styles are scoped under .nm with the preview's badge colours.
describe("v1.4.30 — /next-major new-and-returning list", () => {
  const ROOT = path.resolve(__dirname, "../..");
  const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
  const page = read("client/src/pages/next-major.tsx");
  const css = read("client/src/pages/next-major.css");

  it("the 8-card grid is gone and the filterable list is in its place", () => {
    expect(page).not.toContain("nr-grid");
    expect(page).not.toContain("nm-nr");
    expect(page).not.toContain("Returns after 128 years");
    expect(page).toContain("nr-filters");
    expect(page).toContain("nr-list");
    expect(page).toContain("nrFilter");
    expect(page).toContain('aria-label="Filter new and returning sports"');
    for (const label of ["All", "Debut", "Returns", "Para"]) {
      expect(page).toContain(`"${label}"`);
    }
    expect(css).not.toContain("nr-grid");
    expect(css).not.toContain(".nm-nr");
    expect(css).toContain(".nr-filters");
    expect(css).toContain(".nr-list");
    expect(css).toContain(".nr-row");
    expect(css).toContain(".nr-tile");
    expect(css).toContain(".nr-badge");
  });

  it("all eight rows carry the exact preview names, details and badges", () => {
    const expected: Array<[string, string, string]> = [
      ["Cricket", "T20 · Fairplex, Pomona · India\u2019s big one", "128YR"],
      ["Squash", "Singles, 16 players each · Universal Studios", "DEBUT"],
      ["Compound archery", "India already holds the mixed team place", "DEBUT"],
      ["Flag football", "5-a-side · BMO Stadium", "DEBUT"],
      ["Lacrosse", "Fast sixes · BMO Stadium", "120YR"],
      ["Baseball & softball", "Dodger Stadium; Oklahoma City", "BACK"],
      ["Boxing", "Confirmed by the IOC Session, Mar 2025", "BACK"],
      ["Para climbing", "15–27 Aug 2028", "PARA"],
    ];
    for (const [name, detail, badge] of expected) {
      expect(page).toContain(`name: "${name}"`);
      expect(page).toContain(`detail: "${detail}"`);
      expect(page).toContain(`badge: "${badge}"`);
    }
    expect((page.match(/cat: "returns"/g) ?? []).length).toBe(4);
    expect((page.match(/cat: "debut"/g) ?? []).length).toBe(3);
    expect((page.match(/cat: "para"/g) ?? []).length).toBe(1);
    expect(page).toContain('tile: "X", name: "Boxing"');
  });

  it("the notes under the list and the Results card are unchanged", () => {
    expect(page).toContain("Breaking, which debuted at Paris 2024, is not on the LA28 programme.");
    expect(page).toContain("Women\u2019s football: 16 teams to the men\u2019s 12 — larger for the first time");
    expect(page).toContain("<h3>Results</h3>");
    expect(page).toContain("competition has not begun.");
  });

  it("the list styles use the preview's badge colours, scoped under .nm", () => {
    expect(css).toContain(".nr-badge.returns");
    expect(css).toContain("#7db4f0");
    expect(css).toContain(".nr-badge.debut");
    expect(css).toContain(".nr-badge.para");
    expect(css).toContain("#5eead4");
    expect(css).toContain("background: var(--gold);");
    expect(css).not.toContain("nr-grid");
  });
});
