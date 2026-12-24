/**
 * v1.4.189 (Worker C — pages batch B).
 *
 * Athlete-count regression, SSR first-24 for /athletes, medal-type
 * filter logic, search-index independence from profile photos, pinned
 * medal totals, and source assertions for the six redesigned pages
 * (events, athletes, medals, Games pages, next-major, Ahmedabad 2030).
 *
 * No count is hardcoded except the regression pins themselves (roster
 * 3,619 / merged 3,630), which are the point of the regression test:
 * the directory must not silently lose athletes. The SSR test recounts
 * the first 24 from the same sorted link list the shell renders.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "fs";
import path from "path";
import { ROSTER, MERGED_ATHLETES } from "@/data/athletes-all";
import { displayMedals } from "@/data/athletes-all-core";
import { MEDAL_COUNTS, ALL_TIME_TOTAL_NUMBER } from "@/data/medals-canonical";

let seo: typeof import("../../server/seo");

const ROOT = path.resolve(__dirname, "../..");
const TEMPLATE =
  "<html><head><title>Old</title></head><body><div id=\"root\"></div></body></html>";
const fakeReq = { get: () => "localhost:5000", protocol: "http" } as any;

const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

/** The <noscript> crawler shell out of a renderPage HTML string. */
function shellNoscript(html: string): string {
  const m = html.match(/<noscript>([\s\S]*?)<\/noscript>/);
  expect(m).not.toBeNull();
  return m![1];
}

/** Visible link labels inside the shell's listing <ul> (the LAST <ul>). */
function shellListLabels(html: string): string[] {
  const uls = [...shellNoscript(html).matchAll(/<ul>([\s\S]*?)<\/ul>/g)];
  expect(uls.length).toBeGreaterThan(0);
  const last = uls[uls.length - 1][1];
  return [...last.matchAll(/<li><a href="[^"]+">([^<]+)<\/a><\/li>/g)].map((m) => m[1]);
}

beforeAll(async () => {
  seo = await import("../../server/seo");
}, 60000);

describe("athlete-count regression (v1.4.189)", () => {
  it("roster is 3,619 rows and the merged directory is 3,630", () => {
    expect(ROSTER.length).toBe(3619);
    expect(MERGED_ATHLETES.length).toBe(3630);
    // The merged directory is the roster plus the site-only rows —
    // never fewer than the roster.
    expect(MERGED_ATHLETES.length).toBeGreaterThanOrEqual(ROSTER.length);
  });

  it("roster verification split is intact (verified + needs-check = total)", () => {
    const verified = ROSTER.filter((r) => r.verification_status === "verified").length;
    const needsCheck = ROSTER.filter((r) => r.verification_status === "needs-check").length;
    expect(verified + needsCheck).toBe(ROSTER.length);
    expect(verified).toBeGreaterThan(0);
    expect(needsCheck).toBeGreaterThan(0);
  });
});

describe("medal-type filter logic (v1.4.189)", () => {
  it("displayMedals returns verified splits only — never a 0 presented as verified", () => {
    for (const p of MERGED_ATHLETES) {
      const d = displayMedals(p);
      if (d !== null) expect(d.G + d.S + d.B).toBeGreaterThan(0);
    }
  });

  it("each medal type selects a real, non-empty, proper subset", () => {
    for (const mt of ["G", "S", "B"] as const) {
      const picked = MERGED_ATHLETES.filter((p) => (displayMedals(p)?.[mt] ?? 0) > 0);
      expect(picked.length).toBeGreaterThan(0);
      expect(picked.length).toBeLessThan(MERGED_ATHLETES.length);
    }
  });
});

describe("search index loads independently of profile photos (v1.4.189)", () => {
  it("roster rows carry no photo field — search/filter needs no photo data", () => {
    const file = JSON.parse(read("client/public/athletes-all.json")) as {
      rows: Record<string, unknown>[];
    };
    expect(file.rows.length).toBe(3619);
    for (const row of file.rows) {
      expect(row).not.toHaveProperty("photo");
      expect(row).not.toHaveProperty("image");
      expect(row).not.toHaveProperty("photoUrl");
    }
  });

  it("name search works on the raw roster data alone", () => {
    const hits = ROSTER.filter((r) => r.name.toLowerCase().includes("neeraj"));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((r) => r.name === "Neeraj Chopra")).toBe(true);
  });
});

describe("SSR first 24 athletes (v1.4.189)", () => {
  it("the /athletes shell renders the first 24 alphabetically as readable text", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/athletes", fakeReq);
    expect(status).toBe(200);
    const shell = shellNoscript(html);
    const m = shell.match(/The directory opens with: ([\s\S]*?)\. [\d,]+ athletes and teams in all/);
    expect(m).not.toBeNull();
    const first24 = m![1].split("; ");
    expect(first24.length).toBe(24);
    // Same order as the link list, and sorted.
    const labels = shellListLabels(html);
    expect(labels.length).toBeGreaterThanOrEqual(24);
    expect(first24).toEqual(labels.slice(0, 24));
    const sorted = [...first24].sort((a, b) => a.localeCompare(b));
    expect(first24).toEqual(sorted);
  });
});

describe("pinned medal totals (v1.4.189 — no cascade)", () => {
  it("41 / 864 / 602 = 1,507 is untouched", () => {
    const total = (s: { gold: number; silver: number; bronze: number }) =>
      s.gold + s.silver + s.bronze;
    expect(total(MEDAL_COUNTS.olympics.split)).toBe(41);
    expect(total(MEDAL_COUNTS.asianGames.split)).toBe(864);
    expect(total(MEDAL_COUNTS.commonwealthGames.split)).toBe(602);
    expect(ALL_TIME_TOTAL_NUMBER).toBe(1507);
  });
});

describe("events page (v1.4.189)", () => {
  const src = read("client/src/pages/events.tsx");
  it("search box is neutral — no 'AI' label outside Ask the Desk", () => {
    expect(src).toContain('aria-label="Event search"');
    expect(src).not.toContain("AI event search");
  });
  it("featured major events + sources/methodology section exist", () => {
    expect(src).toContain("Featured major events:");
    expect(src).toContain('data-testid="hub-methodology"');
    expect(src).toContain("Sources & methodology");
    expect(src).toContain("How this directory is counted");
  });
});

describe("athletes page (v1.4.189)", () => {
  const src = read("client/src/pages/athletes.tsx");
  it("medal-type filter, verification badge and Games medal split exist", () => {
    expect(src).toContain('data-testid="select-athlete-medal-type"');
    expect(src).toContain("Data still being verified");
    expect(src).toContain("Olympics:");
    expect(src).toContain("Asian/Commonwealth:");
  });
});

describe("medals hub removed (v1.4.189)", () => {
  // /medals removal: medals.tsx (tagline, verified date, hub
  // sections) is deleted; /legacy is the medal-history route and
  // every /medals address redirects there.
  it("the medals page is deleted; /legacy is the route", () => {
    expect(fs.existsSync(path.join(ROOT, "client/src/pages/medals.tsx"))).toBe(false);
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/legacy"');
    expect(app).not.toContain('path="/medals"');
    expect(app).not.toContain("medal history, counted event by event.");
    expect(read("client/src/lib/seo.ts")).toContain('["/medals", "/legacy"]');
  });
  it("progression chart, Games journey and hub components are deleted", () => {
    for (const rel of [
      "client/src/data/medal-progression.ts",
      "client/src/components/games-journey.tsx",
      "client/src/components/tally-hub.tsx",
      "client/src/components/charts.tsx",
    ]) {
      expect(fs.existsSync(path.join(ROOT, rel)), rel).toBe(false);
    }
    const app = read("client/src/App.tsx");
    expect(app).not.toContain("<GamesJourney />");
    expect(app).not.toContain("How the medal count grew");
  });
});

describe("Games pages — chapter rail + disputed wording (v1.4.189)", () => {
  const data = read("client/src/data/games-2026-defining-days.ts");
  const page = read("client/src/pages/games-2026-defining-days.tsx");
  it("no 're-check before publishing' string remains in the data file", () => {
    expect(data).not.toContain("Re-check before publishing.");
    expect(data).not.toContain("re-check before publishing.");
  });
  it("the Shaili Singh dispute is public wording with a last-checked date", () => {
    expect(data).toContain(
      "Disputed: the Indian camp says officials measured the wrong mark. The Athletics Federation of India appealed to the Court of Arbitration for Sport; the appeal was pending on 9 Oct 2026. Tan Mengyi took bronze at 6.46 m and Huang Yingying gold at 6.55 m. Status last checked 9 Oct 2026.",
    );
    expect(data).toContain(
      "The Shaili Singh result is disputed: the Indian camp challenged the measurement and the Athletics Federation of India appealed to the Court of Arbitration for Sport. The appeal was pending on 9 Oct 2026 and no outcome had been found by then. Status last checked 9 Oct 2026.",
    );
  });
  it("chapter rail, lazy visualisations and Glasgow archive link exist", () => {
    for (const chapter of ["Overview", "Defining days", "Sports", "Gender split", "Records", "Medal table", "Near misses", "Athlete explorer"]) {
      expect(page).toContain(chapter);
    }
    expect(page).toContain("ChapterRail");
    expect(page).toContain("LazyViz");
    expect(page).toContain("Completed archive");
    // /medals removal: the archive link points at /legacy now.
    expect(page).toContain('href="/legacy">India’s medal legacy</Link>');
    expect(page).not.toContain("/medals/commonwealth");
  });
});

describe("next-major campaign hub (v1.4.189)", () => {
  const src = read("client/src/pages/next-major.tsx");
  it("six numbered sections in review order, with confidence badges + per-section verified dates", () => {
    const order = ["What is confirmed", "India qualification tracker", "Athletes and teams to watch", "Competition centre", "Programme changes", "Medal tracker"];
    const idxs = order.map((t) => src.indexOf(t));
    for (const [t, i] of order.map((t, k) => [t, idxs[k]] as const)) {
      expect(i, t).toBeGreaterThan(-1);
    }
    expect(idxs).toEqual([...idxs].sort((a, b) => a - b));
    expect(src.match(/sec-num/g)?.length).toBe(6);
    expect(src).toContain("Confirmed by IOC");
    expect(src).toContain("Federation-published");
    expect(src).toContain("Watchlist");
    expect(src).toContain("Locked until the Games start");
    expect(src.match(/Last verified: 16 Nov 2026/g)?.length).toBeGreaterThanOrEqual(7);
    expect(src).not.toContain("TBA Countries");
  });
});

describe("Ahmedabad 2030 civic hub (v1.4.189)", () => {
  const src = read("client/src/pages/games.tsx");
  it("sections in review order, with source-confidence labels", () => {
    const order = ["ahm-confirmed", "ahm-centenary", "ahm-timeline", "ahm-programme", "ahm-org-panel", "ahm-venues", "ahm-tickets", "ahm-india", "ahm-faq"];
    const idxs = order.map((t) => src.indexOf(t));
    for (const [t, i] of order.map((t, k) => [t, idxs[k]] as const)) {
      expect(i, t).toBeGreaterThan(-1);
    }
    expect(idxs).toEqual([...idxs].sort((a, b) => a - b));
    expect(src).toContain("What is confirmed");
    expect(src).toContain("Official — Commonwealth Sport");
    expect(src).toContain("Government — Gujarat");
    expect(src).toContain("Reported — media");
    expect(src).toContain("Background — Wikipedia");
  });
  it("structured timeline data + alert-preference storage disclosure", () => {
    expect(src).toContain("<time dateTime={iso}>");
    expect(src).toContain("Your email is stored only to send Ahmedabad 2030 ticket and volunteer alerts.");
    expect(src).toContain("A manage token is saved in this browser.");
  });
});
