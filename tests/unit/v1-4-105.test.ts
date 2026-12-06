/**
 * v1.4.105 — six approved widgets (Aman, 24 Nov 2026: "except 2 and 8
 * implement all", plus the Medal Race on /legacy as a separate button).
 *
 * v1.4.106 REMOVED two of them at Aman's direction ("Remove 1 and 6",
 * 24 Nov 2026): the Medal Race (#1) and the News carousel rail (#6).
 * Their tests are gone with them — the race-frames block and the two
 * wiring tests below were deleted, not weakened. What stays: the
 * Compare slider, Timeline stepper, Athlete spotlight, Scroll-spy
 * rail, and the /legacy Race button.
 *
 * Built: Medal Race on /medals, Compare slider on /sporting-nation,
 * Timeline stepper on /next-major, Athlete spotlight flip cards on
 * /athletes, Scroll-spy progress rail on /india-sports-vision-2030,
 * News carousel rail (Top stories) on /news, and the Sport-wise Race
 * button on /legacy. NOT built: #2 the "Updated X min ago" badge,
 * #8 the sticky sport switcher, Versus, Stat Leaders, the Defining
 * Moments story reel, the Year in Sport heatmap, the Width of a Medal
 * scale, the Pathway stepper, or any of the five rejected ideas.
 * The homepage is untouched.
 *
 * Guardrails — the facts these widgets must not get wrong:
 * - Compare slider is Paris 2024 medal metrics only. Medals per 100m
 *   exist for four nations only (Australia 198, Great Britain 95,
 *   Japan 37, India 0.4) and are shown only where published.
 * - Spotlight cards have NO sparkline (no per-athlete time-series
 *   exists) and show age only where the verified extras carry it
 *   (Manu Bhaker's "22 — Age at Paris double"); no other age is shown.
 * - The /legacy Race animates ONLY the decade heatmap data
 *   (DC.agg / DC.pill_decades) — nothing is invented for it.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PEOPLE } from "@/data";
import { COMPARE_NATIONS, INDIA, compareMetrics } from "@/components/compare-slider";
import { topSpotlight } from "@/components/athlete-spotlight";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("v1.4.105 — Compare slider is Paris 2024 medal metrics only", () => {
  it("covers the eight nations Aman chose, plus India", () => {
    expect(COMPARE_NATIONS.map((n) => n.code)).toEqual(["CHN", "USA", "GBR", "AUS", "JPN", "GER", "KOR", "SGP"]);
    expect([INDIA.g, INDIA.s, INDIA.b]).toEqual([0, 1, 5]);
  });

  it("India vs China: 0/1/5 vs 40/27/24, totals 6 vs 91, no per-100m row", () => {
    const chn = COMPARE_NATIONS.find((n) => n.code === "CHN")!;
    expect([chn.g, chn.s, chn.b]).toEqual([40, 27, 24]);
    const rows = compareMetrics(INDIA, chn);
    expect(rows.map((r) => r.key)).toEqual(["gold", "silver", "bronze", "total"]);
    expect(rows.find((r) => r.key === "total")).toEqual({ key: "total", label: "Total", a: 6, b: 91 });
  });

  it("India vs USA totals 6 vs 126", () => {
    const usa = COMPARE_NATIONS.find((n) => n.code === "USA")!;
    expect(compareMetrics(INDIA, usa).find((r) => r.key === "total")).toEqual({ key: "total", label: "Total", a: 6, b: 126 });
  });

  it("per-100m appears only where published: Australia 198 vs India 0.4, never for China", () => {
    const aus = COMPARE_NATIONS.find((n) => n.code === "AUS")!;
    const rows = compareMetrics(INDIA, aus);
    expect(rows.find((r) => r.key === "per100m")).toEqual({ key: "per100m", label: "Medals per 100m people", a: 0.4, b: 198 });
    const gbr = COMPARE_NATIONS.find((n) => n.code === "GBR")!;
    expect(compareMetrics(INDIA, gbr).find((r) => r.key === "per100m")?.b).toBe(95);
    const jpn = COMPARE_NATIONS.find((n) => n.code === "JPN")!;
    expect(compareMetrics(INDIA, jpn).find((r) => r.key === "per100m")?.b).toBe(37);
  });
});

describe("v1.4.105 — Athlete spotlight picks the six biggest career hauls", () => {
  it("returns the six profiled champions, ranked by career medals then gold", () => {
    const top = topSpotlight(PEOPLE, 6);
    expect(top.map((p) => p.name)).toEqual([
      "PV Sindhu",
      "Bajrang Punia",
      "Manu Bhaker",
      "Mirabai Chanu",
      "Neeraj Chopra",
      "Lovlina Borgohain",
    ]);
  });
});

describe("v1.4.105 — the six widgets (plus the /legacy button) are wired in", () => {
  it("Compare slider lives on /sporting-nation, in the Benchmark section", () => {
    const src = read("client/src/pages/nation.tsx");
    expect(src).toContain('import { CompareSlider } from "@/components/compare-slider"');
    expect(src).toContain("<CompareSlider />");
  });

  it("Timeline stepper lives on /next-major, driven by the ROADMAP array", () => {
    const src = read("client/src/pages/next-major.tsx");
    expect(src).toContain("const [activeStep, setActiveStep] = useState");
    expect(src).toContain('className="nm-panel pad" data-stepper');
    expect(src).toContain('<ol className="steps" id="roadmapSteps">');
    expect(src).toContain("stepper-progress");
  });

  it("Spotlight flip cards live on /athletes, after the totals and before the filter bar", () => {
    const src = read("client/src/pages/athletes.tsx");
    expect(src).toContain('import { AthleteSpotlight } from "@/components/athlete-spotlight"');
    expect(src).toContain("<AthleteSpotlight people={athletesList} />");
  });

  it("Scroll-spy rail lives on /india-sports-vision-2030 and is desktop-only", () => {
    const src = read("client/src/pages/vision2030.tsx");
    // v1.4.155: the rail now receives the shared active section as a prop
    // (useVisionActiveSection feeds both the rail and the nav pills).
    expect(src).toContain("<ScrollSpyRail active={active} />");
    expect(src).toContain("IntersectionObserver");
    const css = read("client/src/pages/vision2030.css");
    expect(css).toContain(".mi2030-rail { display: none; }");
    expect(css).toContain("@media (min-width: 1100px)");
  });

  it("/legacy Sport-wise Contribution gains a separate Race button and race logic", () => {
    const body = read("client/src/pages/legacy-hub-body.ts");
    expect(body).toContain('id=\\"racetoggle\\"');
    expect(body).toContain('id=\\"race-ui\\"');
    expect(body).toContain('id=\\"raceplay\\"');
    expect(body).toContain('id=\\"racescrub\\"');
    const runtime = read("client/src/pages/legacy-hub-runtime.ts");
    expect(runtime).toContain("function renderRace()");
    expect(runtime).toContain("function setRace(on)");
    expect(runtime).toContain("function raceCum(sport,upto)");
    // The race uses ONLY the decade heatmap data — no invented series.
    expect(runtime).toContain("DC.pill_decades[spf]");
    expect(runtime).toContain("aggCell(sport,spf,ds[i])");
  });
});
