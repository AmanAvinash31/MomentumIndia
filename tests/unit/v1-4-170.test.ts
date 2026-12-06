/**
 * Patch v1.4.170 (on v1.4.169) — Vision 2030: menu flicker fix +
 * "Draft for verification" mark removed.
 * Aman, 2 Dec 2026: (1) ~15:18 SGT "while scrolling page menu is
 * flickering"; (2) ~15:20 SGT remove the "Draft for verification" mark
 * from the Vision 2030 page.
 *
 * Diagnosis (headless Chromium, disposable smoke copy of the 169 tree,
 * Vision page x 1440/390 light — see ~/workspace/v1.4.170-checks/
 * diagnose-170.json): the active pill does NOT oscillate (0 reversals,
 * monotonic change sequence) and the sticky nav top is rock-steady
 * (103px at 390, 63px at 1440 once stuck). The flicker is the nav
 * row's SMOOTH follow animation: every section change re-targeted the
 * in-flight row scrollTo, and the row kept gliding after the page
 * stopped (67 row-scroll events while the page was still in one 390
 * smooth-scroll run; up to 32px of row movement in a single frame
 * while the page was static at 1440; 904px total row travel at 390).
 * Fix: revealNavPill positions the row instantly (behavior "auto") —
 * no in-flight animation to fight or to outlive the page scroll.
 * The visibility no-op, the observer band, the tap path and jump()'s
 * smooth page scroll are all unchanged.
 *
 * Draft mark: every visible instance is removed (hero pill, "About
 * the data" sub-line sentence, "Verification status" paragraph about
 * the pill, footer segment). The open accuracy items behind the mark
 * (P3/P4) stay open as recorded — only the visible mark comes off.
 * The factual lines the mark sat next to (research cut-off, Gates
 * A-F status, footer scenarios line) are kept.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const ROOT = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const PAGE = () => read("client/src/pages/vision2030.tsx");
const NOTES = () => read("PATCH_NOTES.md");

describe("v1.4.170 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.170 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.170 (on v1.4.169)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.169 (on v1.4.168)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.168 (on v1.4.167)");
  });
});

describe("v1.4.170 — (a) the menu flicker fix: instant row follow", () => {
  it("revealNavPill positions the row instantly, never smoothly", () => {
    const page = PAGE();
    expect(page).toContain("row.scrollTo({ left: target, behavior: \"auto\" });");
    expect(page).not.toContain("behavior: reduce ? \"auto\" : \"smooth\"");
    expect(page).not.toContain("window.matchMedia(\"(prefers-reduced-motion: reduce)\")");
  });

  it("the visibility no-op is unchanged: a fully visible pill is left alone", () => {
    const page = PAGE();
    expect(page).toContain("if (pr.left >= rr.left - 1 && pr.right <= rr.right + 1) return;");
    expect(page).toContain("Scroll the ROW only — never the page.");
  });

  it("jump() still smooth-scrolls the page to the section", () => {
    const page = PAGE();
    expect(page).toContain("document.getElementById(id)?.scrollIntoView({ behavior: \"smooth\", block: \"start\" });");
  });

  it("the scroll-spy observer is untouched (stable band, no oscillation)", () => {
    const page = PAGE();
    expect(page).toContain("rootMargin: \"-15% 0px -75% 0px\"");
    expect(page).toContain("for (const en of entries) if (en.isIntersecting) setActive(en.target.id);");
  });

  it("the effect on the active section still reveals the pill, and jump() still calls it", () => {
    const page = PAGE();
    expect(page).toContain("useEffect(() => {\n    revealNavPill(active);\n  }, [active]);");
    expect(page).toContain("revealNavPill(id); // v1.4.155: the tapped pill must stay visible in the row.");
  });
});

describe("v1.4.170 — (b) the draft mark is gone", () => {
  it("no Draft for verification string anywhere in the page file", () => {
    const page = PAGE();
    expect(page).not.toContain("Draft for verification");
    expect(page).not.toContain('"mi2030-pill"'); // the pill class is unused now (mi2030-pillars is a different class)
  });

  it("the pill, the notes sentence and the footer segment are gone", () => {
    const page = PAGE();
    expect(page).not.toContain("<span className=\"mi2030-pill\">");
    expect(page).not.toContain("This is a draft for verification.");
    expect(page).not.toContain("stays marked as a draft");
    expect(page).not.toContain("the pill at the top changes");
  });

  it("the factual lines the mark sat next to are kept", () => {
    const page = PAGE();
    expect(page).toContain("Research cut-off 13 Nov 2026");
    expect(page).toContain("The evidence behind it, shown instead of pointed at.");
    expect(page).toContain("<b>Gates A&ndash;F:</b> not yet passed.");
    expect(page).toContain("All proposed targets are scenarios, not forecasts or commitments.");
  });
});

describe("v1.4.170 — data untouched", () => {
  it("the shipped data.db is the untouched 169 ship (634 rows)", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    try {
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026").get() as { n: number }).n).toBe(634);
    } finally {
      db.close();
    }
  });
});
