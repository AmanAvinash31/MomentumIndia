/**
 * v4 menu-flash fix — the crawler shell must not paint for JS visitors.
 *
 * Aman, 12 Dec 2026 ~20:28 SGT: "loading of homepage and other pages
 * shows a menu for split second..fix that". Root cause: the server
 * injects a crawler shell (header, breadcrumb, H1, primary nav menu)
 * into #root on every page (server/seo.ts shell()), and a JS browser
 * painted that menu before React mounted and replaced it. The fix is
 * in client/index.html only: the existing inline head script adds
 * .js to <html> before first paint, and the critical CSS hides
 * .seo-shell under html.js. No-JS visitors and crawlers that do not
 * run JS still receive the full shell; the shell markup itself is
 * untouched. If the app bundle fails, the boot fallback replaces
 * #root with the honest error screen, as before.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

describe("v4 menu-flash fix — shell hidden at first paint for JS visitors", () => {
  it("critical CSS hides .seo-shell only under html.js", () => {
    const html = read("client/index.html");
    expect(html).toContain("html.js .seo-shell { display: none !important; }");
    // The rule must live in the head critical-CSS block, before </head>,
    // so it applies at first paint rather than after the main stylesheet.
    const ruleAt = html.indexOf("html.js .seo-shell");
    expect(ruleAt).toBeGreaterThan(-1);
    expect(ruleAt).toBeLessThan(html.indexOf("</head>"));
    // No unconditional hiding: the shell stays visible without JS.
    expect(html).not.toMatch(/(^|\n)\s*\.seo-shell\s*\{[^}]*display:\s*none/);
  });

  it("the inline head script adds .js before the theme work", () => {
    const html = read("client/index.html");
    const addJs = html.indexOf('document.documentElement.classList.add("js")');
    expect(addJs).toBeGreaterThan(-1);
    expect(addJs).toBeLessThan(html.indexOf("</head>"));
    expect(addJs).toBeLessThan(html.indexOf('localStorage.getItem("momentum_theme")'));
  });

  it("the server still injects the full crawler shell into #root", () => {
    const seo = read("server/seo.ts");
    expect(seo).toContain('<div class="seo-shell"');
    expect(seo).toContain('<nav aria-label="Primary"');
    expect(seo).toContain("html.replace(/<div id=\"root\"><\\/div>/, `<div id=\"root\">${shell(s, extraHtml)}</div>`)");
  });

  it("PATCH_NOTES prepends the v4 record and keeps the earlier history", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## v4 — menu-flash fix");
    expect(notes).toContain("## V3.0.1 + v1.4.203–208 — integration record");
    expect(notes).toContain("## §208.0 What changed (summary)");
  });
});
