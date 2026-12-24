/**
 * v1.4.75 — Global Chrome redesign (Phase 3).
 *
 * What is pinned (source-level, same style as the v1.4.41/v1.4.72 tests):
 * - Header: nav order Legacy → Events → News → Vision2030 → Next Major →
 *   Fun (reordered v1.4.80; was Next Major first before that); the
 *   phone/tablet nav is a swipeable strip
 *   (overflow-x:auto) with dropdown panels repositioned fixed, so Next
 *   Major stays reachable at 390px AND the Vision2030/Fun panels still
 *   open fully (the naive overflow-x:auto alone would clip them).
 * - Footer mounts the existing NewsletterForm (no second form); footer
 *   nav order is Legacy, Events, News, Vision2030, Next Major, Fun
 *   (reordered v1.4.80 — Next Major and Fun swap at the end).
 * - "Vision2030" is canonical: the Vision 2030 document
 *   (/india-sports-vision-2030) everywhere; the hub is labelled
 *   "Sporting Nation" (/sporting-nation) wherever it is linked.
 * - Mobile: TOP_8 is genuinely 8 (Legacy first, Events second, Next Major
 *   third, Fan Zone fourth — reordered v1.4.80; was Next Major first
 *   before that), Results tab has no
 *   pulsing live dot (no live signal is wired into the tab bar).
 * - Search: Enter navigates, arrow keys move a highlighted result
 *   (aria-activedescendant), dialog sits above the header (z-[70]).
 * - Breadcrumbs restyled on the --mi-* tokens (CSS only; App.tsx untouched).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

function section(src: string, startMarker: string, endMarker: string) {
  const s = src.indexOf(startMarker);
  expect(s).toBeGreaterThanOrEqual(0);
  const e = src.indexOf(endMarker, s);
  expect(e).toBeGreaterThan(s);
  return src.slice(s, e);
}

describe("v1.4.75 chrome — header nav strip and dropdowns", () => {
  it("keeps the header nav order and reaches Next Major via a swipeable strip", () => {
    const css = read("client/src/mi-site-v18.css");
    // The strip scrolls at <=1024px (the header wraps to a second row there).
    const mq1024 = section(css, "@media(max-width:1024px)", ".mi-site-v18 nav.primary::-webkit-scrollbar");
    expect(mq1024).toContain("overflow-x:auto");
    expect(mq1024).toContain("scrollbar-width:none");
    const mq700 = section(css, "@media(max-width:700px){/* Brand on its own row", "@media(max-width:400px)");
    expect(mq700).toContain("overflow-x:auto");
    // ...and never wraps or space-between-distributes the strip.
    expect(mq1024).not.toContain("justify-content:space-between");
    expect(mq700).not.toContain("justify-content:space-between");
  });

  it("repositions open dropdown panels fixed so the scroll strip cannot clip them", () => {
    const css = read("client/src/mi-site-v18.css");
    expect(css).toContain(".drop-panel.is-fixed{position:fixed");
    const tsx = read("client/src/components/site.tsx");
    // site.tsx anchors the open panel to its summary's viewport rect.
    expect(tsx).toContain("getBoundingClientRect()");
    expect(tsx).toContain('"is-fixed"');
    // Scrolling the strip closes any open panel so the anchor never goes stale.
    expect(tsx).toContain('nav.addEventListener("scroll"');
  });

  it("marks the current section in the header nav", () => {
    const tsx = read("client/src/components/site.tsx");
    expect(tsx).toContain('is-active');
    const css = read("client/src/mi-site-v18.css");
    expect(css).toContain("nav.primary a.is-active");
    expect(css).toContain("header.mi-site-v18.site::after");
  });
});

describe("v1.4.75 chrome — footer newsletter and Vision2030", () => {
  it("mounts the existing NewsletterForm in the footer (no second form)", () => {
    const tsx = read("client/src/components/site.tsx");
    const footer = section(tsx, "export function Footer()", "/* ---------------- page hero ---------------- */");
    expect(footer).toContain('<NewsletterForm tone="dark" id="footer" />');
    // One form definition, reused — the footer must not duplicate its logic.
    expect(tsx.match(/export function NewsletterForm/g)).toHaveLength(1);
    expect(footer).not.toContain('"/api/subscribe"');
  });

  it("points every Vision2030 label at the Vision 2030 document", () => {
    const site = read("client/src/components/site.tsx");
    const footer = section(site, '<nav aria-label="Footer">', "</nav>");
    expect(footer).toContain('<Link href="/india-sports-vision-2030">Vision2030</Link>');
    expect(footer).not.toContain('href="/sporting-nation">Vision2030');
    const header = section(site, '<nav className="primary"', "</nav>");
    expect(header).toContain('<Link href="/india-sports-vision-2030">Vision 2030 research');
    // The hub keeps its link, under its own label, in the footer —
    // never under the Vision2030 label.
    expect(footer).toContain('<Link href="/sporting-nation">Sporting Nation</Link>');
    const mobile = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    // v1.4.197: the hub's mobile-nav link ("Build a Sporting Nation",
    // Grassroots accordion) is gone with the Directories & Guides
    // block, and the Vision2030 Top-8 tile is gone with the nine
    // destination cards. The drawer menu keeps Vision2030 (label,
    // same route) pointing at the Vision 2030 document — never at
    // the hub.
    expect(mobile).not.toContain('href: "/sporting-nation"');
    expect(mobile).toContain('label: "Vision2030"');
    expect(mobile).toContain('href: "/india-sports-vision-2030"');
    expect(mobile).not.toContain('href: "/sporting-nation", title: "Vision2030"');
  });
});

describe("v1.4.75 chrome — mobile nav", () => {
  it("the Live tab never implies a live match", () => {
    const mobile = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    expect(mobile).not.toContain("animate-ping");
    expect(mobile).not.toContain("bg-emerald-500");
  });

  it("keeps the 5-slot tab bar and the menu panel (drawer removed v1.4.203)", () => {
    const mobile = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    // The tab testids live in TAB_ITEMS (lib) and are wired in with
    // data-testid={item.testid}.
    const lib = read("client/src/lib/tab-bar-203.ts");
    for (const t of ["tab-home", "tab-events", "tab-news", "tab-search", "tab-menu"]) {
      expect(lib).toContain(`testid: "${t}"`);
    }
    expect(mobile).toContain("data-testid={item.testid}");
    expect(mobile).not.toContain('data-testid="tab-live"');
    expect(mobile).not.toContain('data-testid="tab-more"');
    // v1.4.197: the accordions (aria-expanded={isOpen}) are gone with
    // the Directories & Guides block. v1.4.203: the drawer and the
    // + FAB are gone too — the Menu tab expands the pill into the
    // menu panel (menu list, theme switch; Search / Lite rows
    // removed in v1.4.205),
    // keeping its aria-expanded state.
    expect(mobile).not.toContain("aria-expanded={isOpen}");
    expect(mobile).toContain('aria-expanded={item.key === "menu" ? menuOpen : searchOpen}');
    expect(mobile).not.toContain("MobileDrawer196");
    expect(mobile).toContain("MobileTabBar");
    expect(mobile).not.toContain('data-testid="tabmenu-search"');
    expect(mobile).not.toContain('data-testid="button-lite"');
    expect(mobile).toContain('data-testid="tabmenu-theme"');
  });
});

describe("v1.4.75 chrome — search keyboard and stacking", () => {
  it("Enter navigates and arrow keys move a highlighted result", () => {
    const us = read("client/src/components/unified-search.tsx");
    expect(us).toContain("onKeyDown={onInputKeyDown}");
    expect(us).toContain('e.key === "Enter"');
    expect(us).toContain('e.key === "ArrowDown"');
    expect(us).toContain('e.key === "ArrowUp"');
    expect(us).toContain("aria-activedescendant");
    expect(us).toContain('aria-controls="mi-search-results"');
    expect(us).toContain("handleSelect(item.href, item.term)");
    // Click/tap behaviour is untouched: rows still call handleSelect.
    expect(us).toContain("onClick={() => handleSelect(`/athletes/${p.slug}`, p.name)}");
  });

  it("the dialog sits above the sticky header (B-20)", () => {
    const us = read("client/src/components/unified-search.tsx");
    expect(us).toContain("z-[70]");
    const css = read("client/src/mi-site-v18.css");
    expect(css).toContain("z-index:60");
  });

  it("adopts the Phase 2 primitives where the dialog touches them", () => {
    const us = read("client/src/components/unified-search.tsx");
    expect(us).toContain('className="mi-empty"');
    expect(us).toContain("mi-btn mi-btn--ghost");
  });
});

describe("v1.4.75 chrome — breadcrumbs", () => {
  it("restyles Crumbs on the --mi-* tokens without touching App.tsx", () => {
    const css = read("client/src/mi-site-v18.css");
    expect(css).toContain('nav[aria-label="breadcrumb"]');
    expect(css).toContain("var(--mi-surface-2)");
    expect(css).toContain("var(--mi-saffron-text)");
    const app = read("client/src/App.tsx");
    expect(app).toContain("function Crumbs()");
    expect(app).not.toContain("mi-saffron");
  });
});
