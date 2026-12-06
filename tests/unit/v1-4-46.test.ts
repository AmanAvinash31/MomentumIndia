import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

// v1.4.46: white-stripe fix — while on /legacy the body behind the
// page-to-footer gap is the page's own dark tone (#070b17, the
// .legacy-hub --ink) in both themes, so the light theme's cream body
// (#FBF8F3) no longer shows through the 128px transparent gap (84px
// .pb-safe-bottom padding + 44px footer margin-top) as a white band.
// Same option-(a) pattern as v1.4.32's /next-major fix, scoped to
// /legacy only.
//
// What is pinned:
// - The page adds the legacy-page body class on mount and removes it
//   on unmount (scoped to this page only).
// - The legacy-page rule paints the body #070b17 with no background
//   image, and every selector in it outranks its theme-body rule in
//   both modes.
// - The spacing that makes the gap is untouched: the 84px
//   .pb-safe-bottom padding and the 44px footer margin-top stay as-is.
describe("v1.4.46 — /legacy white-stripe fix", () => {
  const ROOT = path.resolve(__dirname, "../..");
  const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
  const page = read("client/src/pages/legacy-hub.tsx");
  const css = read("client/src/pages/legacy-hub.css");
  const indexCss = read("client/src/index.css");
  const siteCss = read("client/src/mi-site-v18.css");

  it("the page adds the legacy-page body class on mount and removes it on unmount", () => {
    expect(page).toContain('document.body.classList.add("legacy-page")');
    expect(page).toContain('document.body.classList.remove("legacy-page")');
    const addAt = page.indexOf('document.body.classList.add("legacy-page")');
    const removeAt = page.indexOf('document.body.classList.remove("legacy-page")');
    expect(addAt).toBeGreaterThan(-1);
    expect(removeAt).toBeGreaterThan(addAt);
    // Add and cleanup-remove live in the same mount effect.
    const effectHead = page.lastIndexOf("useEffect(() => {", addAt);
    expect(effectHead).toBeGreaterThan(-1);
    const effect = page.slice(effectHead, removeAt + 'document.body.classList.remove("legacy-page")'.length);
    expect(effect).toContain('document.body.classList.add("legacy-page")');
    expect(effect).toContain('return () => document.body.classList.remove("legacy-page")');
  });

  it("the legacy-page rule paints the body the page's dark tone in both themes", () => {
    expect(css).toContain(".dark body.legacy-page,");
    expect(css).toContain('html[data-theme="dark"] body.legacy-page,');
    expect(css).toContain('html[data-theme="light"] body.legacy-page,');
    expect(css).toContain("html:not(.dark) body.legacy-page {");
    expect(css).toContain("background-color: #070b17;");
    expect(css).toContain("background-image: none;");
    // The tone is the page's own --ink, not an invented colour.
    expect(css).toContain("--ink:#070b17;");
  });

  it("the gap spacing is untouched: 84px safe-bottom padding and 44px footer margin", () => {
    expect(indexCss).toContain(".pb-safe-bottom {");
    expect(indexCss).toContain("padding-bottom: calc(5.25rem + env(safe-area-inset-bottom, 0px));");
    expect(siteCss).toContain("footer.mi-site-v18.site{margin-top:44px;");
    // The fix does not touch App.tsx's wrapper or the footer markup.
    const app = read("client/src/App.tsx");
    expect(app).toContain('<div className="pb-safe-bottom">');
    expect(app).toContain("<Footer />");
  });
});
