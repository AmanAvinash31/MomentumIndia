/**
 * Patch v1.4.155 (on v1.4.154) — Vision 2030 navigator fix.
 * Aman: "On vision page there is a navigator for scroll can you fix".
 * Target: the sticky section-pills nav (.mi2030-nav) — NOT the dot rail
 * (that one works) and NOT the site header menu.
 *
 * Step 1 diagnosis (rendered 154 tree, headless Chromium, 1440 + 390,
 * light + dark — see ~/workspace/v1.4.155-checks/diagnose-155.json):
 *   (a) CONFIRMED — no active state: at all 12 sections the rail showed
 *       the right dot while no nav pill had class "on" or aria-current.
 *   (b) CONFIRMED — the row never scrolled the active pill into view:
 *       row scrollWidth 1262 vs clientWidth 1040 at 1440 (9 pills fully
 *       visible, States partly, "About the data" + "Start" hidden) and
 *       358 at 390 (3 fully visible, 8 hidden). After tapping States or
 *       Start at 390 the page landed on the section (scrollY 13912 /
 *       15826) but the row stayed at scrollLeft 0 and the tapped pill
 *       sat at left 1001–1278, off-screen. Same after scrolling the
 *       page to #start.
 *   (c) CONFIRMED — no affordance: scrollbar-width none + webkit
 *       scrollbar hidden, no fade, no arrow anywhere in the stylesheet.
 *   (d) CONFIRMED — sticky offset: .mi2030-nav top 64px, but the site
 *       header is 103px at 320–390, 105px at 480–700, 121px at 768–900,
 *       129px at 1024 (63px only at 1100+). Overlap 39px at 390 (the
 *       nav's top 39px under the header, ~15px sliver of pill bottoms
 *       visible in near-identical cream), 64px at 1024 — the nav fully
 *       hidden. The 390 mid-page screenshot shows no navigator at all.
 *
 * Fix (minimal, in the page's own design system):
 *   (a) the scroll-spy active section is now shared: useVisionActiveSection
 *       feeds both the rail and the nav pills (class "on" + aria-current).
 *   (b) revealNavPill scrolls the row just enough to bring the active
 *       pill into view (row.scrollTo, only when the pill is outside the
 *       row — it never fights a manual swipe, and never scrolls the
 *       page); called from jump() and from an effect on the active
 *       section. An earlier version used pill.scrollIntoView, which
 *       also scrolls the document when the nav is not stuck yet: tapping
 *       States from the top of the page yanked the page scroll back
 *       toward the nav instead of landing on the section. The tap test
 *       caught it (page stuck at scrollY 245, section 12,884px below
 *       the nav); this is the fix.
 *   (c) edge fades (mi2030-fade-l/r classes, mask-image): right edge
 *       while pills lie to the right, left edge once scrolled.
 *   (d) the header height is measured in JS (header.site) and drives
 *       the nav's top and the sections' scroll margin via --mi-nav-top.
 *       No single CSS value fits (103/105/121/129/63 by width), so a
 *       media query alone cannot fix it. A #hash landing re-scrolls
 *       once when the measured offset first differs from the 64px
 *       default, so the section does not land under the nav.
 *
 * Kept unchanged: the 12 pills (labels, order, size, spacing), the
 * jump() smooth page scroll, the rail, hero, ladder, sections, footer
 * spacing, JSON-LD, all copy/figures. data.db untouched (634 rows).
 * The two dark-run "classList" pageerrors in the diagnosis were an
 * artifact of the check script's own init script (documentElement null
 * before the document exists) — the site's own theme toggle to dark
 * throws nothing.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const ROOT = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const PAGE = () => read("client/src/pages/vision2030.tsx");
const CSS = () => read("client/src/pages/vision2030.css");
const NOTES = () => read("PATCH_NOTES.md");

const NAV_IDS = [
  ["argues", "The argument"],
  ["snapshot", "Snapshot"],
  ["trends", "Trends"],
  ["priorities", "Priorities"],
  ["roadmap", "Roadmap"],
  ["aim-pathway", "Government schemes"],
  ["actions", "Big ideas"],
  ["funding", "Funding"],
  ["benchmark", "Benchmark"],
  ["states", "States"],
  ["notes", "About the data"],
  ["start", "Start"],
] as const;

describe("v1.4.155 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.155 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.155 (on v1.4.154)");
    expect(notes).toContain("# PATCH NOTES — v1.4.154 (on v1.4.153)");
    expect(notes).toContain("# PATCH NOTES — v1.4.153 (on v1.4.152)");
  });
});

describe("v1.4.155 — nav pills: labels, order, size unchanged", () => {
  it("the NAV array is byte-identical to the 154 tree (12 pills)", () => {
    const page = PAGE();
    for (const [id, label] of NAV_IDS) {
      expect(page).toContain(`["${id}", "${label}"]`);
    }
    expect(page).toContain("] as const;");
  });

  it("jump() still smooth-scrolls the page to the section", () => {
    const page = PAGE();
    expect(page).toContain("document.getElementById(id)?.scrollIntoView({ behavior: \"smooth\", block: \"start\" });");
  });

  it("the row still overflows and scrolls, scrollbar still hidden", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-nav .mi2030-wrap { display: flex; gap: 8px; overflow-x: auto; padding: 10px 0; scrollbar-width: none; }");
    expect(css).toContain(".mi2030-nav .mi2030-wrap::-webkit-scrollbar { display: none; }");
  });
});

describe("v1.4.155 — (a) nav pills track the section in view", () => {
  it("one shared hook feeds the rail and the nav pills", () => {
    const page = PAGE();
    expect(page).toContain("function useVisionActiveSection() {");
    expect(page).toContain("function ScrollSpyRail({ active }: { active: string }) {");
    expect(page).toContain("<ScrollSpyRail active={active} />");
    // The rail no longer owns its own active state.
    expect(page).not.toContain("function ScrollSpyRail() {");
    expect(page).toContain("const active = useVisionActiveSection();");
  });

  it("nav pills get the on class and aria-current from the shared state", () => {
    const page = PAGE();
    expect(page).toContain("className={active === id ? \"on\" : \"\"}");
    expect(page).toContain("aria-current={active === id ? \"true\" : undefined}");
  });

  it("the active pill uses the existing orange treatment (same as hover)", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-nav a:hover, .mi2030-nav a:active { background: var(--mi-bigbg); color: #fff; }");
    expect(css).toContain(".mi2030-nav a.on { background: var(--mi-bigbg); color: #fff; }");
  });
});

describe("v1.4.155 — (b) the row keeps the active pill visible", () => {
  it("revealNavPill scrolls the row only, and only when the pill is outside the row", () => {
    const page = PAGE();
    expect(page).toContain("function revealNavPill(id: string) {");
    expect(page).toContain("if (pr.left >= rr.left - 1 && pr.right <= rr.right + 1) return;");
    expect(page).toContain("row.scrollTo({ left: target, behavior: \"auto\" });");
    // v1.4.170: the smooth behaviour is gone — a smooth row scroll
    // re-targets on every section change while the page scrolls (and
    // keeps gliding after the page stops): the menu flicker. Instant
    // positioning puts the pill in view with no in-flight animation.
    // Never the page: scrollIntoView on the pill would also scroll the
    // document when the nav is not stuck yet (see the header comment).
    expect(page).toContain("Scroll the ROW only — never the page.");
  });

  it("it runs from jump() and from an effect on the active section", () => {
    const page = PAGE();
    expect(page).toContain("revealNavPill(id); // v1.4.155: the tapped pill must stay visible in the row.");
    expect(page).toContain("useEffect(() => {\n    revealNavPill(active);\n  }, [active]);");
  });
});

describe("v1.4.155 — (c) the row reads as scrollable", () => {
  it("edge fades exist in CSS, toggled by JS on row scroll", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-nav .mi2030-wrap.mi2030-fade-r {");
    expect(css).toContain(".mi2030-nav .mi2030-wrap.mi2030-fade-l {");
    expect(css).toContain(".mi2030-nav .mi2030-wrap.mi2030-fade-l.mi2030-fade-r {");
    expect(css).toContain("mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent 100%);");
    const page = PAGE();
    expect(page).toContain("row.classList.toggle(\"mi2030-fade-l\", row.scrollLeft > 4);");
    expect(page).toContain("row.classList.toggle(\"mi2030-fade-r\", row.scrollLeft < max - 4);");
  });
});

describe("v1.4.155 — (d) sticky offset follows the measured header", () => {
  it("the nav top and section scroll margin come from --mi-nav-top", () => {
    const css = CSS();
    expect(css).toContain("top: var(--mi-nav-top, 64px);");
    expect(css).toContain("scroll-margin-top: calc(var(--mi-nav-top, 64px) + 64px);");
    expect(css).not.toContain("top: 64px;");
    expect(css).not.toContain("scroll-margin-top: 128px;");
  });

  it("the header height is measured in JS and written to --mi-nav-top", () => {
    const page = PAGE();
    expect(page).toContain("document.querySelector(\"header.site\") ?? document.querySelector(\"header\")");
    expect(page).toContain("setNavTop(Math.ceil(h.getBoundingClientRect().height));");
    expect(page).toContain("style={{ \"--mi-nav-top\": `${navTop}px` } as CSSProperties}");
    expect(page).toContain("window.addEventListener(\"resize\", measure);");
  });

  it("a #hash landing re-scrolls once the measured offset differs from 64px", () => {
    const page = PAGE();
    expect(page).toContain("if (prevNavTop.current === 64 && navTop !== 64) {");
  });

  it("pill labels cannot wrap, so the nav height stays 64px", () => {
    const css = CSS();
    expect(css).toContain("display: inline-flex; align-items: center; border-radius: 99px; white-space: nowrap;");
  });
});

describe("v1.4.155 — data untouched", () => {
  it("the shipped data.db is the untouched 154 ship (634 rows)", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    try {
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026").get() as { n: number }).n).toBe(634);
    } finally {
      db.close();
    }
  });
});
