import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

// v1.4.32: white-stripe fix — while on /next-major the body behind the
// page-to-footer gap is the page's own dark tone (#04091a) in both
// themes, so the light theme's cream body (#FBF8F3) no longer shows
// through the 128px transparent gap (84px .pb-safe-bottom padding +
// 44px footer margin-top) as a white band.
//
// What is pinned:
// - The page adds the nm-page body class on mount and removes it on
//   unmount (scoped to this page only).
// - The nm-page rule paints the body #04091a with no background image,
//   and every selector in it outranks its theme-body rule in both modes.
// - The spacing that makes the gap is untouched: the 84px
//   .pb-safe-bottom padding and the 44px footer margin-top stay as-is.
describe("v1.4.32 — /next-major white-stripe fix", () => {
  const ROOT = path.resolve(__dirname, "../..");
  const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
  const page = read("client/src/pages/next-major.tsx");
  const css = read("client/src/pages/next-major.css");
  const indexCss = read("client/src/index.css");
  const siteCss = read("client/src/mi-site-v18.css");

  it("the page adds the nm-page body class on mount and removes it on unmount", () => {
    expect(page).toContain('document.body.classList.add("nm-page")');
    expect(page).toContain('document.body.classList.remove("nm-page")');
    const addAt = page.indexOf('document.body.classList.add("nm-page")');
    const removeAt = page.indexOf('document.body.classList.remove("nm-page")');
    expect(addAt).toBeGreaterThan(-1);
    expect(removeAt).toBeGreaterThan(addAt);
    // Add and cleanup-remove live in the same mount effect.
    const effectHead = page.lastIndexOf("useEffect(() => {", addAt);
    expect(effectHead).toBeGreaterThan(-1);
    const effect = page.slice(effectHead, removeAt + 'document.body.classList.remove("nm-page")'.length);
    expect(effect).toContain('document.body.classList.add("nm-page")');
    expect(effect).toContain('return () => document.body.classList.remove("nm-page")');
  });

  it("the nm-page rule paints the body the page's dark tone in both themes", () => {
    expect(css).toContain(".dark body.nm-page,");
    expect(css).toContain('html[data-theme="dark"] body.nm-page,');
    expect(css).toContain('html[data-theme="light"] body.nm-page,');
    expect(css).toContain("html:not(.dark) body.nm-page {");
    expect(css).toContain("background-color: #04091a;");
    expect(css).toContain("background-image: none;");
    // The tone is the page's own --bg, not an invented colour.
    expect(css).toContain("--bg: #04091a;");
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
