/**
 * V3.0.1 + v1.4.203–208 integration.
 *
 * Aman's uploaded V3.0.1 tree was the delivered v1.4.202 tree plus
 * his V3 editorial/typography layer and two homepage data-honesty
 * edits. This integration carries the delivered 203–208 feature
 * state onto that base without overwriting his CSS files, import
 * order, route attribute, homepage edits, docs or data.
 */
import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { MENU_ITEMS, TAB_ITEMS } from "../../client/src/lib/tab-bar-203";
import { trendWindow, trendWindowLabel } from "../../client/src/lib/match-centre-board";
import { latestResultCircle } from "../../client/src/lib/latest-result-circle";
import { ARTICLES } from "../../client/src/data";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const md5 = (p: string) =>
  crypto.createHash("md5").update(fs.readFileSync(path.join(ROOT, p))).digest("hex");

describe("V3.0.1 + 203–208 — Aman's typography survives exactly", () => {
  it("keeps both V3 CSS files byte-for-byte and imports them in his order", () => {
    expect(md5("client/src/mi-v3.css")).toBe("c00d4e7c47a14fd03a8ea6b93bfe4220");
    expect(md5("client/src/mi-v3-editorial.css")).toBe("da1c617adde8e2427d355efa91721ad9");

    const main = read("client/src/main.tsx");
    expect(main.indexOf('import "./mi-premium.css";')).toBeLessThan(
      main.indexOf('import "./mi-v3.css";'),
    );
    expect(main.indexOf('import "./mi-v3.css";')).toBeLessThan(
      main.indexOf('import "./mi-v3-editorial.css";'),
    );
    expect(main).toContain(
      "// Momentum India V3.0: unified editorial, interaction and responsive quality layer.",
    );
    expect(main).toContain(
      "// V3.0 editorial refinement: calmer spacing and more legible typography.",
    );
  });

  it("keeps the Satoshi editorial rules and route-scoped page hooks", () => {
    const editorial = read("client/src/mi-v3-editorial.css");
    expect(editorial).toContain('font-family: "Satoshi"');
    expect(editorial).toContain("font-size: 15px");
    expect(editorial).toContain("font-size: clamp(2.15rem, 4.2vw, 4.25rem)");
    expect(editorial).toContain("letter-spacing: .075em");
    expect(editorial).toContain('[data-mi-route="/athletes"] .mi-wrap > h1');
    expect(editorial).toContain('[data-mi-route="/events"] .eh-hero h1');

    const v3 = read("client/src/mi-v3.css");
    expect(v3).toContain("--mi-v3-content: 1320px");
    expect(v3).toContain('[data-mi-route="/legacy"] .legacy-hub');
    expect(v3).toContain('[data-mi-route="/india-sports-vision-2030"] .mi2030-wrap');
    expect(read("client/src/App.tsx")).toContain(
      '<div key={loc} className="mi-page-in" data-mi-route={loc}>',
    );
  });

  it("keeps his homepage data-honesty edits", () => {
    const home = read("client/src/pages/home.tsx");
    expect(home).not.toContain("DEADLINE_NOTES");
    expect(home).not.toContain("hard cutoff 22 Nov");
    expect(home).toContain("Loading verified directory…");
    expect(home).toContain("Loading current participation options…");
    expect(home).toContain("const total = events?.length ?? null;");
  });
});

describe("V3.0.1 + 203–208 — delivered feature state is present", () => {
  it("uses the five-tab pill and six-row menu; the old mobile nav is deleted", () => {
    expect(TAB_ITEMS.map((t) => t.label)).toEqual([
      "Home",
      "Events",
      "News",
      "Search",
      "Menu",
    ]);
    expect(MENU_ITEMS.map((m) => m.label)).toEqual([
      "Legacy",
      "Events",
      "News",
      "Vision2030",
      "Next Major",
      "Fun",
    ]);
    expect(fs.existsSync(path.join(ROOT, "client/src/components/mobile-nav.tsx"))).toBe(false);
    expect(read("client/src/components/tab-bar.tsx")).toContain("Light mode");
    expect(read("client/src/components/unified-search.tsx")).not.toContain(
      ">Popular Destinations<",
    );
  });

  it("keeps the automatic trend window, live circle and 7.5–5.5 lens", () => {
    expect(trendWindow()).toEqual({ start: "2026-12-06", end: "2026-12-12" }); // v4.0.11
    expect(trendWindowLabel()).toBe("6–12 Dec 2026"); // v4.0.11
    expect(latestResultCircle([], ARTICLES)?.article.slug).toBe(
      "northeast-united-beat-inter-kashi-4-0-isl-2026", // v4.0.11
    );
    const board = read("client/src/lib/match-centre-board.ts");
    expect(board).toContain("7.5–5.5");
    expect(board).not.toContain("export const TREND_WINDOW_START");
    expect(board).not.toContain("export const TREND_WINDOW_END");
  });

  it("keeps his shipped story data byte-for-byte", () => {
    // data.db/live_news_archive.json are restored and hash-checked at
    // packaging time; the suite itself mutates both while it runs.
    expect(md5("client/src/data/content.json")).toBe("65206d6fcbcc5a8ac5141e06203363e4"); // v4.0.11: +29 baked stories
  });
});

describe("V3.0.1 + 203–208 — PATCH_NOTES stays cumulative", () => {
  it("prepends the integration record and keeps both histories", () => {
    const notes = read("PATCH_NOTES.md");
    // v4 menu-flash fix prepends its own record above this one; the
    // integration record itself must stay in the cumulative history.
    expect(notes).toContain("## V3.0.1 + v1.4.203–208 — integration record");
    expect(notes).toContain("## §208.0 What changed (summary)");
    expect(notes).toContain("## §203.0 What changed (summary)");
    expect(notes).toContain("## V3.0.1 — Editorial clarity and typography refinement");
  });
});
