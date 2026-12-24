/**
 * v1.4.111 — the static ticker strip is removed from the HOMEPAGE only,
 * at Aman's instruction (24 Nov 2026).
 *
 * The ticker (static-ticker.tsx, restored in v1.4.96) rendered only on
 * the homepage — directly below the header, above the Stories row —
 * so the component itself is deleted, along with its CSS block in
 * mi-home-v20.css and its own test file (v1-4-96). The homepage now
 * leads with the Stories row; the hero, Next-up and every other
 * section are untouched, and no gap is left where the strip was (the
 * render was a bare element inside the homepage root div, with no
 * wrapper).
 *
 * The Match Centre results strip is a separate thing and stays: the
 * LatestScoresStrip component still renders on the Match Centre page
 * (agent.tsx).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const exists = (p: string) => fs.existsSync(path.join(ROOT, p));

const HOME = () => read("client/src/pages/home.tsx");
const CSS20 = () => read("client/src/mi-home-v20.css");
const AGENT = () => read("client/src/pages/agent.tsx");

describe("v1.4.111 — the static ticker is gone from the homepage", () => {
  it("the component file is deleted", () => {
    expect(exists("client/src/components/static-ticker.tsx")).toBe(false);
  });

  it("the homepage no longer imports or renders it", () => {
    const home = HOME();
    expect(home).not.toContain('from "@/components/static-ticker"');
    expect(home).not.toContain("<StaticTicker");
    expect(home).not.toContain("tickerItems");
  });

  it("its CSS is gone from the homepage stylesheet", () => {
    const css = CSS20();
    expect(css).not.toContain(".static-ticker");
    expect(css).not.toContain(".static-tick");
  });

  it("the Stories row now leads the homepage, directly below the header", () => {
    const home = HOME();
    const render = home.slice(home.indexOf("export default function Home()"));
    expect(render.indexOf("<StoriesRow")).toBeGreaterThan(-1);
    expect(render.indexOf("<StoriesRow")).toBeLessThan(render.indexOf("<F1Hero"));
  });
});

describe("v1.4.111 — the Match Centre results strip is untouched", () => {
  it("v1.4.194 replaced the wire-results board with the Desk board (approved Final design)", () => {
    // v1.4.194: the board is the Desk wire, not the October RSS feed,
    // so the Reported heading is the Desk-board heading now (recomputed
    // at the same strength — the strip and the five tabs are unchanged).
    const agent = AGENT();
    expect(agent).not.toContain("LatestScoresStrip");
    expect(agent).not.toContain('from "@/components/latest-scores-strip"');
    expect(agent).toContain('data-testid="match-centre-strip"');
    for (const [tab, label] of [
      ["live", "Live"],
      ["soon", "Starting soon"],
      ["final", "Final"],
      ["reported", "Reported"],
      ["news", "News"],
    ] as const) {
      expect(agent).toContain(`["${tab}", "${label}"]`);
    }
    // v1.4.200: the board is results only, so the panel sub drops
    // "and fixtures" (the fixtures-feed tabs and the six-days panel
    // keep their own copy elsewhere).
    expect(agent).toContain("Results verified by the Momentum India Desk.");
  });
});
