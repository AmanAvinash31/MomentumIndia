import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

// v1.4.31: /next-major roadmap shows the first 5 entries with a More/Less
// button (as in the preview's latest build).
//
// What is pinned:
// - The button markup: id roadmapMoreBtn, aria-controls="roadmapSteps",
//   aria-expanded toggling with the roadmapExpanded state, labels More/Less.
// - ROADMAP_VISIBLE = 5 and the hidden logic: entries from index 5 onward
//   are hidden until expanded.
// - The button styles carry the preview's exact values, scoped under .nm.
// - The Next-up card and the 12 roadmap entries are unchanged.
describe("v1.4.31 — /next-major roadmap More/Less", () => {
  const ROOT = path.resolve(__dirname, "../..");
  const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
  const page = read("client/src/pages/next-major.tsx");
  const css = read("client/src/pages/next-major.css");

  it("the More/Less button markup is wired to the roadmap list", () => {
    expect(page).toContain('id="roadmapMoreBtn"');
    expect(page).toContain('id="roadmapMoreWrap"');
    expect(page).toContain('aria-controls="roadmapSteps"');
    expect(page).toContain('aria-expanded={roadmapExpanded ? "true" : "false"}');
    expect(page).toContain('onClick={() => setRoadmapExpanded(v => !v)}');
    expect(page).toContain('{roadmapExpanded ? "Less" : "More"}');
    expect(page).toContain("const [roadmapExpanded, setRoadmapExpanded] = useState(false);");
    expect(page).toContain("const ROADMAP_VISIBLE = 5;");
    expect(page).toContain("hidden={!roadmapExpanded && i >= ROADMAP_VISIBLE}");
    expect(page).toContain("hidden={ROADMAP.length <= ROADMAP_VISIBLE}");
    expect(page).toContain('<ol className="steps" id="roadmapSteps">');
  });

  it("the 12 roadmap entries are unchanged and in order, first 5 first", () => {
    const titles = [
      "Hockey golds — and the first LA28 places",
      "Three shooting quota places at Doha",
      "Qualification windows open",
      "Men’s cricket rankings cut-off",
      "World Championships season",
      "Final qualifiers and ranking windows close",
      "Table tennis Mixed Team World Cup, Chengdu",
      "Cricket’s last places decided",
      "Rankings decide the final fields",
      "Sport entries deadline",
      "Opening ceremony",
      "Paralympic Games",
    ];
    let prev = -1;
    for (const t of titles) {
      const idx = page.indexOf(`title: "${t}"`);
      expect(idx).toBeGreaterThan(prev);
      prev = idx;
    }
    const roadmap = page.slice(page.indexOf("const ROADMAP = ["), page.indexOf("];", page.indexOf("const ROADMAP = [")));
    expect((roadmap.match(/title: "/g) ?? []).length).toBe(12);
  });

  it("the button styles carry the preview's exact values, scoped under .nm", () => {
    expect(css).toContain(".nm .steps li[hidden] { display: none; }");
    expect(css).toContain(".nm .roadmap-more-wrap { margin-top: 14px; }");
    expect(css).toContain(".nm .roadmap-more-btn");
    expect(css).toContain("background: var(--gold);");
    expect(css).toContain("color: #221a04;");
    expect(css).toContain("border-radius: 999px;");
    expect(css).toContain("padding: 9px 26px;");
    expect(css).toContain("min-height: 44px;");
    expect(css).toContain(".nm .roadmap-more-btn:hover");
    expect(css).toContain("background: var(--gold-2);");
    expect(css).toContain(".nm .roadmap-more-btn:focus-visible");
  });

  it("the Next-up card above the timeline is unchanged", () => {
    expect(page).toContain('<div className="next-up" aria-label="Next up">');
    expect(page).toContain("★ Next up — nearest date ahead");
    expect(page).toContain('<span className="next-up-chip qual">Qualification Event</span>');
    expect(page).toContain('<span className="next-up-chip sport">Cricket</span>');
    expect(page).toContain('<span className="next-up-date">31 Dec 2026</span>');
    expect(page).toContain('<div className="next-up-title">Men’s T20I rankings cut-off</div>');
    expect(page).toContain('<div className="next-up-text">Decides Asia’s men’s place at LA28</div>');
    expect(page).toContain('id="nextUpDays"');
    expect(page).toContain("const NEXT_UP_TARGET = Date.UTC(2026, 11, 31);");
  });
});
