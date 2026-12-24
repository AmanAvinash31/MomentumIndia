import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

// v1.4.75 QA fixes — four defects from the compiled 50-tester sweep
// (QA-REPORT.md): B56, B46, B54, M16. Source-grep style, as in
// v1-4-32.test.ts: each fix is pinned where a render cannot run here.
//
// What is pinned:
// - B56: Schedule() calls no hook inside comingEvents.map(...); the
//   countdown lives in the ComingUpCard child (same pattern as Row),
//   so the hook count no longer changes when /api/calendar/coming-up
//   resolves (0 hooks -> 5 hooks was React error #310, blank /schedule).
// - B46: /polls adds the polls-page body class on mount and removes it
//   on unmount; the rule paints the body the page's own dark tone
//   (#081426) in both themes; the gap spacing is untouched.
// - B54: the site footer carries bottom padding below lg (where the
//   56px fixed MobileTabBar shows) and none at lg+, so the Lite mode
//   toggle clears the bottom nav at max scroll.
// - M16: /india-sports-vision-2030 renders no footer element of its
//   own — exactly one footer on the page (the standard site footer) —
//   and the research cut-off / disclaimer text survives verbatim as
//   plain page content.
describe("v1.4.75 — 50-tester QA fixes (B56, B46, B54, M16)", () => {
  const ROOT = path.resolve(__dirname, "../..");
  const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");

  it("B56: no hook is called inside Schedule's comingEvents.map; the countdown lives in a child card", () => {
    const page = read("client/src/pages/explore.tsx");
    // The child card exists, calls the hook at its own top level, and
    // renders the same card the map used to render inline.
    expect(page).toContain("function ComingUpCard({ ev }: { ev: ComingUpEvent }) {");
    expect(page).toContain("const cd = useCountdown(`${ev.startDate}T00:00:00+05:30`);");
    expect(page).toContain("{comingEvents.map(ev => <ComingUpCard key={ev.id} ev={ev} />)}");
    // The map body is a plain element render — no hook call inside it.
    const scheduleHead = page.indexOf("export function Schedule()");
    const mapAt = page.indexOf("comingEvents.map(", scheduleHead);
    expect(scheduleHead).toBeGreaterThan(-1);
    expect(mapAt).toBeGreaterThan(scheduleHead);
    const mapLine = page.slice(mapAt, page.indexOf("\n", mapAt));
    expect(mapLine).not.toContain("useCountdown");
    expect(mapLine).not.toContain("useState");
    expect(mapLine).not.toContain("useEffect");
    // Only two useCountdown call sites remain in the file, both at the
    // top level of a component (Row and ComingUpCard) — none in a loop.
    expect(page.match(/const cd = useCountdown\(/g)?.length).toBe(2);
  });

  it("B46: /polls adds the polls-page body class on mount and removes it on unmount", () => {
    const page = read("client/src/pages/polls.tsx");
    expect(page).toContain('document.body.classList.add("polls-page")');
    expect(page).toContain('document.body.classList.remove("polls-page")');
    const addAt = page.indexOf('document.body.classList.add("polls-page")');
    const removeAt = page.indexOf('document.body.classList.remove("polls-page")');
    expect(addAt).toBeGreaterThan(-1);
    expect(removeAt).toBeGreaterThan(addAt);
    const effectHead = page.lastIndexOf("useEffect(() => {", addAt);
    expect(effectHead).toBeGreaterThan(-1);
    const effect = page.slice(effectHead, removeAt + 'document.body.classList.remove("polls-page")'.length);
    expect(effect).toContain('document.body.classList.add("polls-page")');
    expect(effect).toContain('return () => document.body.classList.remove("polls-page")');
  });

  it("B46: the polls-page rule paints the body the page's own dark tone in both themes", () => {
    // Page-scoped rule lives in polls.css (parity with next-major.css /
    // legacy-hub.css), not in index.css.
    const css = read("client/src/pages/polls.css");
    expect(css).toContain(".dark body.polls-page,");
    expect(css).toContain('html[data-theme="dark"] body.polls-page,');
    expect(css).toContain('html[data-theme="light"] body.polls-page,');
    expect(css).toContain("html:not(.dark) body.polls-page {");
    expect(css).toContain("background-color: #081426;");
    expect(css).toContain("background-image: none;");
    // The tone is the polls page's own root background — never legacy's
    // #070b17 or next-major's #04091a.
    const page = read("client/src/pages/polls.tsx");
    expect(page).toContain("bg-[#081426]");
    const ruleHead = css.indexOf(".dark body.polls-page,");
    const rule = css.slice(ruleHead, css.indexOf("}", ruleHead));
    expect(rule).not.toContain("#070b17");
    expect(rule).not.toContain("#04091a");
    // The gap spacing is untouched (still in index.css).
    expect(read("client/src/index.css")).toContain("padding-bottom: calc(5.25rem + env(safe-area-inset-bottom, 0px));");
    expect(read("client/src/mi-site-v18.css")).toContain("footer.mi-site-v18.site{margin-top:44px;");
  });

  it("B54: the site footer clears the bottom nav below lg and adds no padding at lg+ (v1.4.203: 96px for the tab bar)", () => {
    const site = read("client/src/components/site.tsx");
    // Only the footer's bottom spacing is touched: the footer element
    // carries 96px bottom padding below lg (v1.4.203 tab bar: 68px
    // tall at a 14px offset = 82px, + 14px clearance).
    expect(site).toContain('<footer className="site mi-site-v18 pb-[96px] lg:pb-0">');
    // The breakpoint matches the tab bar, which renders lg:hidden.
    const nav = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    expect(nav).toContain("lg:hidden");
    expect(nav).toContain("mi-203-pill");
    // The toggle itself and the header/nav are untouched.
    expect(site).toContain('data-testid="button-lite"');
    expect(site).toContain("<b className=\"block\">Lite mode</b>");
  });

  it("M16: Vision 2030 renders no footer of its own; the note survives verbatim as page content", () => {
    const page = read("client/src/pages/vision2030.tsx");
    expect(page).not.toContain("<footer");
    expect(page).not.toContain("</footer>");
    // v1.4.170: the "· Draft for verification" segment was removed from
    // this line on Aman's call; the rest of the note is unchanged.
    expect(page).toContain(
      '<div className="mi2030-foot"><div className="mi2030-wrap">Momentum India Research &amp; Intelligence · Research cut-off 13 November 2026 · All proposed targets are scenarios, not forecasts or commitments.</div></div>',
    );
    // The standard site footer is untouched and still the page's one footer.
    expect(read("client/src/components/site.tsx")).toContain('<footer className="site mi-site-v18 pb-[96px] lg:pb-0">');
  });
});
