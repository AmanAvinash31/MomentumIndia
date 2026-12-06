/**
 * Patch v1.4.154 (on v1.4.153) — India Sports Vision 2030 page improvement.
 * Aman approved the preview (~/workspace/vision-preview.html, 30 Nov 2026)
 * and said "Lets build the vision page". This ports that approved preview
 * into the site code exactly — no redesign, no rewording of verified figures.
 *
 * What changed (all nine preview items, nothing else):
 *   1. Hero states the vision: h1 "India: a sporting nation.", dark navy
 *      goal band (Top 10 by 2036, Top 5 by 2047 — ministry-stated goals,
 *      Draft v0.3 Ch. 1 / Exec Summary v0.2), and the 5-step ladder
 *      (2027 Measure → 2028 Switch on → 2030 Prove it → 2036 Top 10 →
 *      2047 Top 5), 2030 highlighted.
 *   2. New "The argument" section first in the nav: the five points from
 *      "What this report argues" (Draft v0.3 Ch. 1), verbatim.
 *   3. Roadmap phase aims, in the draft's own words (Draft v0.3 §7.3).
 *   4. New "States & UTs" section: honest empty state — no map, no state
 *      data, no invented figures.
 *   5. About the data redesigned: the four evidence-register cards with
 *      "full report PDF to be published" status; the "Where is the rest?"
 *      dead-end is gone; a third details block (verification status).
 *   6. New closing "What you can do" section: three cards (/pathway,
 *      /events, /news) + the Cheer / Compete / Climb pillar chips.
 *   7. Bottom gap trimmed for this page only (.mi2030-foot margin/padding).
 *   8. "Last checked" labels on the two ageing figures (WHO 2022, SAI
 *      Apr 2026) — labels only, no new facts.
 *   9. Report JSON-LD on the served page (datePublished 2026-11-13).
 *
 * Kept unchanged: every existing verified figure, chart and copy block —
 * the SVG charts (inactivity line, Khelo allocation/spend bars) are the
 * live page's own; the preview's bar simplification of the inactivity
 * chart was preview shorthand, NOT a design change. The served title and
 * meta description are exactly as they were. The "Draft for verification"
 * pill was removed in v1.4.170 on Aman's call (2 Dec 2026) — see
 * §170.2; the last of the label (title, description, JSON-LD, nav
 * subtitle) was removed in v1.4.172. No PDF is published (none exists);
 * data.db is untouched (634 rows).
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { seoFor } from "../../client/src/lib/seo";

const ROOT = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const PAGE = () => read("client/src/pages/vision2030.tsx");
const CSS = () => read("client/src/pages/vision2030.css");
const NOTES = () => read("PATCH_NOTES.md");

describe("v1.4.154 — PATCH_NOTES stays cumulative", () => {
  it("the v1.4.154 header is in the history (v1.4.155 now leads)", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.154 (on v1.4.153)");
    expect(notes).toContain("# PATCH NOTES — v1.4.153 (on v1.4.152)");
    expect(notes).toContain("# PATCH NOTES — v1.4.152 (on v1.4.150)");
  });
});

describe("v1.4.154 — hero states the vision", () => {
  it("h1 is the approved line, with the orange span", () => {
    const page = PAGE();
    expect(page).toContain('<h1>India: a <span>sporting nation.</span></h1>');
    expect(page).not.toContain("India Sports<br />");
    expect(page).toContain("India Sports Vision 2030 · The short version");
  });

  it("goal band carries Top 10 by 2036 and Top 5 by 2047, ministry-stated", () => {
    const page = PAGE();
    expect(page).toContain("The vision, in two numbers");
    expect(page).toContain("Top 10");
    expect(page).toContain("sporting nation in the world by 2036");
    expect(page).toContain("Top 5");
    expect(page).toContain("by 2047");
    expect(page).toContain("Stated national goals — ministry statements, in the research (Chapter 1).");
    expect(page).toContain("2030 is the deadline that proves it:");
    expect(page).toContain("Ahmedabad hosts the centenary Commonwealth Games in 2030");
  });

  it("ladder has all five steps, 2030 highlighted", () => {
    const page = PAGE();
    for (const step of ["Measure first", "Switch on", "Prove it", "Top 10", "Top 5"]) {
      expect(page).toContain(step);
    }
    expect(page).toContain('className="mi2030-step hot"');
    expect(page).toContain("Ahmedabad Commonwealth Games. Show results.");
    expect(page).toContain("Centenary of independence. Top five.");
    expect(page).toContain("Baselines, governance, data systems.");
    expect(page).toContain("Systems live, delivery widens, LA 2028.");
    expect(page).toContain("Olympic bid; top-10 sporting nation.");
  });
});

describe("v1.4.154 — nav and rail cover all twelve sections", () => {
  it("NAV lists the three new sections in order, existing labels byte-identical", () => {
    const page = PAGE();
    const nav = page.match(/const NAV = \[([\s\S]*?)\] as const;/)![1];
    const ids = [...nav.matchAll(/\["([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual([
      "argues", "snapshot", "trends", "priorities", "roadmap", "aim-pathway",
      "actions", "funding", "benchmark", "states", "notes", "start",
    ]);
    for (const label of ["Snapshot", "Trends", "Priorities", "Roadmap", "Government schemes", "Big ideas", "Funding", "Benchmark", "About the data"]) {
      expect(nav).toContain(`"${label}"`);
    }
    expect(nav).toContain('"The argument"');
    expect(nav).toContain('"States"');
    expect(nav).toContain('"Start"');
  });

  it("every nav id has a matching section in the page", () => {
    const page = PAGE();
    for (const id of ["argues", "snapshot", "trends", "priorities", "roadmap", "aim-pathway", "actions", "funding", "benchmark", "states", "notes", "start"]) {
      // v1.4.156: three sections carry a band className, so match the
      // opening tag without assuming it closes right after the id.
      expect(page).toContain(`<section id="${id}"`);
    }
  });
});

describe("v1.4.154 — the argument: five points verbatim from the draft", () => {
  const POINTS = [
    "Turning the Khelo India Mission into measurable grassroots and pathway outcomes",
    "Making integrity, safeguarding and athlete welfare a visible foundation",
    "Closing the gender and access gap in participation",
    "Managing and tracking facilities, coaches and data through a single national platform",
    "Delivering Ahmedabad 2030 as a legacy project, not a one-off event",
  ];
  it("all five draft clauses render, numbered 1–5", () => {
    const page = PAGE();
    expect(page).toContain("Funding is ahead of delivery. The next four years are about proving it.");
    expect(page).toContain("What the research argues — five things to get right before 2030.");
    for (const p of POINTS) expect(page).toContain(p);
    expect(page).toContain("{i + 1}");
  });
});

describe("v1.4.154 — roadmap phase aims in the draft's own words", () => {
  it("each phase card carries its Aim line", () => {
    const page = PAGE();
    expect(page).toContain("Aim: measure first, fix governance and integrity, and build the systems every later step depends on.");
    expect(page).toContain("Aim: switch the systems on and widen delivery, while preparing for Los Angeles and the 2036 dialogue.");
    expect(page).toContain("Aim: show results at Ahmedabad 2030, close the vision period with evidence, and set the post-2030 horizon.");
    expect(page).toContain('<p className="mi2030-aim">{ph.a}</p>');
  });
});

describe("v1.4.154 — States section is an honest empty state", () => {
  it("says why the section is empty, with the 36 / 0 / 2028 stat line", () => {
    const page = PAGE();
    expect(page).toContain("Why this section is empty — for now.");
    expect(page).toContain("No state rankings are published yet.");
    expect(page).toContain("The 36 states and union territories data matrix has no validated cells.");
    expect(page).toContain("State Sports Development Index");
    expect(page).toContain("a pilot in Phase 2 (2028), with the full composite index in Phase 3 (2029–30)");
    expect(page).toContain("states &amp; UTs in the matrix");
    expect(page).toContain("validated cells so far");
    expect(page).toContain("Index pilot (Phase 2)");
  });

  it("has no map and no invented state data", () => {
    const page = PAGE();
    expect(page).not.toContain("Leaflet");
    expect(page).not.toContain("MapContainer");
    expect(page).not.toContain("Where is the rest?");
  });
});

describe("v1.4.154 — About the data: registers shown, dead-end gone", () => {
  it("four evidence-register cards, each marked to be published", () => {
    const page = PAGE();
    for (const card of ["Recommendation register", "Chart register", "Source list", "Evidence-gap register"]) {
      expect(page).toContain(card);
    }
    expect(page).toContain("Register · 42 items");
    expect(page).toContain("Register · 39 figures");
    expect(page).toContain("Register · 33 sources");
    expect(page).toContain("A number of the 42 still carry a costing flag — count under reconciliation.");
    expect(page.match(/full report PDF to be published\./g)?.length).toBe(4);
    expect(page).not.toContain("They remain in the full research page.");
  });

  it("keeps the two existing details blocks and adds verification status", () => {
    const page = PAGE();
    expect(page).toContain("How to read the evidence tags");
    expect(page).toContain("Known open questions");
    expect(page).toContain("Glasgow 2026:");
    expect(page).toContain("Doha Asian Games:");
    expect(page).toContain("Verification status — what&rsquo;s still being checked");
    expect(page).toContain("Research cut-off:</b> 13 November 2026.");
    expect(page).toContain("Gates A&ndash;F:</b> not yet passed.");
    expect(page).toContain("Figures re-verified:</b> 30 Nov 2026.");
    expect(page).not.toContain("Open disclosures");
    expect(page).not.toContain("Until the gates pass, this page stays marked as a draft."); // v1.4.170: the draft-mark paragraph is removed on Aman's call; the factual line above stays.
  });
});

describe("v1.4.154 — What you can do closes the page", () => {
  it("three cards link to the real routes, pillars in Aman's words", () => {
    const page = PAGE();
    expect(page).toContain("The vision starts where you are.");
    expect(page).toContain("Cheer, Compete, Climb — pick up sport as a lifestyle, play with passion and respect, and build a sporting culture.");
    expect(page).toContain('<Link href="/pathway">');
    expect(page).toContain('<Link href="/events">');
    expect(page).toContain('<Link href="/news">');
    expect(page).toContain("See the pathway");
    expect(page).toContain("Find sport near you");
    expect(page).toContain("566 verified events across 86 sports and 36 states &amp; UTs");
    expect(page).toContain("Follow the story");
    expect(page).toContain("Cheer — celebrate the sweat, the sacrifices and the grit");
    expect(page).toContain("Compete — pick up sport as a lifestyle");
    expect(page).toContain("Climb — grassroots to podium");
  });
});

describe("v1.4.154 — last-checked labels, draft pill, kept charts", () => {
  it("the two ageing figures carry explicit last-checked labels", () => {
    const page = PAGE();
    // v1.4.157: the WHO figure was re-verified in Nov 2026, and the
    // coach stat is now the vacancy framing with its as-on date and
    // Parliament reference (accuracy report claim 40).
    expect(page).toContain("WHO estimate, 2022 · last checked Nov 2026");
    expect(page).toContain("554 of 1,174 · 251 regular in position, 369 on contract · as on 1 Apr 2026 (Rajya Sabha UQ 2231, 6 Aug 2026)");
  });

  it("the draft pill is gone (v1.4.170), and the live SVG charts are untouched", () => {
    const page = PAGE();
    expect(page).not.toContain("Draft for verification");
    // Inactivity line chart (live SVG, not the preview's bar shorthand).
    expect(page).toContain('points="30,108.6 80,98.6 130,87.4 180,75.5 230,63.1 243.3,58.3"');
    // Khelo India allocation/spend bar chart.
    expect(page).toContain('aria-label="Khelo India allocation versus spend by year');
    expect(page).toContain("103%");
  });
});

describe("v1.4.154 — Report JSON-LD on the served page", () => {
  it("seoFor returns a Report block with the research cut-off, headline = served title", () => {
    const s = seoFor("/india-sports-vision-2030");
    // Title and meta description are the v1.4.172 wording (the
    // "draft for verification" label was removed from all four public
    // places in v1.4.172; v1.4.170 had removed it from the page body).
    expect(s.title).toBe("India Sports Vision 2030: the short version | The Momentum India");
    expect(s.description).toBe("Where India stands, eight priorities, a three-phase plan to 2030, the aim and the pathway: the concise summary of Momentum India's India Sports Vision 2030 research.");
    const report = (s.jsonld ?? []).find((j) => j["@type"] === "Report") as Record<string, unknown> | undefined;
    expect(report).toBeDefined();
    expect(report!["@context"]).toBe("https://schema.org");
    expect(report!["datePublished"]).toBe("2026-11-13");
    expect(report!["headline"]).toBe(s.title);
    expect(report!["url"]).toBe("/india-sports-vision-2030");
    expect(String(report!["description"])).toContain("top-10 sporting nation by 2036 and top 5 by 2047");
    const crumbs = (s.jsonld ?? []).find((j) => j["@type"] === "BreadcrumbList") as Record<string, unknown> | undefined;
    expect(crumbs).toBeDefined();
  });
});

describe("v1.4.154 — CSS: new classes exist, foot trimmed, no banned names", () => {
  it("all new classes are defined, scoped under .mi2030", () => {
    const css = CSS();
    for (const cls of ["mi2030-goalband", "mi2030-goalnums", "mi2030-gnum", "mi2030-gold", "mi2030-ladder", "mi2030-step", "mi2030-aitem", "mi2030-aim", "mi2030-empty", "mi2030-statline", "mi2030-evgrid", "mi2030-ev", "mi2030-evst", "mi2030-cta", "mi2030-go", "mi2030-pillars", "mi2030-src"]) {
      expect(css).toContain(`.${cls}`);
    }
    expect(css).toContain(".mi2030-step.hot");
    expect(css).toContain(".mi2030-ladder { display: grid; grid-template-columns: repeat(5, 1fr);");
  });

  it("the foot is trimmed for this page only, and no new class uses a banned substring", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-foot { margin-top: 12px; padding: 18px 0 20px;");
    expect(css).not.toContain("margin-top: 50px");
    const added = css.split("/* v1.4.154")[1];
    expect(added).not.toMatch(/mi2030-[a-z-]*card/);
    expect(added).not.toMatch(/mi2030-[a-z-]*rounded-/);
    expect(added).not.toMatch(/mi2030-[a-z-]*border-/);
  });

  it("the States empty box uses an outline, not a border — the global rule strips border colors to transparent", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-empty { outline: 2px dashed var(--mi-line); outline-offset: -2px;");
    expect(css).not.toContain(".mi2030-empty { border:");
  });
});

describe("v1.4.154 — data untouched", () => {
  it("the shipped data.db is the untouched 153 ship (634 rows)", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    try {
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026").get() as { n: number }).n).toBe(634);
    } finally {
      db.close();
    }
  });
});
