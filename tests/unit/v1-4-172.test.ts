/**
 * Patch v1.4.172 (on v1.4.171) — Aman's approved 8 safe invisible fixes
 * from the outside deep-analysis review of v1.4.171 (approved 3 Dec 2026
 * ~17:48 SGT, "Yes, build the safe fixes"): (1) "Draft for verification"
 * removed from the last 4 public places; (2) llms.txt 389 → 566 events
 * and /road-to-la-2028 → /next-major; (3) Commonwealth description
 * distinguishes 124 flagged off from 122 competed; (4) meta keywords
 * removed from the home page; (5) the Defining Days second h1 → h2;
 * (6) image dimensions on the 2 static <img> tags + a loading attribute
 * on every raw <img>; (7) one global prefers-reduced-motion rule;
 * (8) arrow-key navigation in the header dropdowns; (9) URL-synced
 * athletes and news filters (replaceState, mirroring /events).
 *
 * Nothing else changes: no title rewrites, no hub-title change, no
 * LA28/nav/menu changes, no new pages, no design changes, no filter
 * redesigns. data.db is untouched (634 rows).
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor, LEGACY } from "../../client/src/lib/seo";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const SEO = () => read("client/src/lib/seo.ts");
const SITE = () => read("client/src/components/site.tsx");
const DD = () => read("client/src/pages/games-2026-defining-days.tsx");

/** All .tsx files under client/src, recursively. */
const tsxFiles = (): string[] => {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".tsx")) out.push(p);
    }
  };
  walk(path.join(ROOT, "client/src"));
  return out;
};

describe("v1.4.172 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.172 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.172 (on v1.4.171)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.171 (on v1.4.170)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.170 (on v1.4.169)");
    expect(notes).toContain("## §172.0 What changed (summary)");
    expect(notes).toContain("Eight invisible fixes, no visible change anywhere");
  });
});

describe("v1.4.172 — 'Draft for verification' is gone from every public place", () => {
  it("no occurrence in any served source file", () => {
    for (const rel of [
      "client/src/lib/seo.ts",
      "client/src/components/site.tsx",
      "client/src/pages/vision2030.tsx",
      "client/public/llms.txt",
    ]) {
      expect(read(rel).toLowerCase()).not.toContain("draft for verification");
    }
  });

  it("the Vision title, description and Report JSON-LD carry the plain wording", () => {
    const s = seoFor("/india-sports-vision-2030");
    expect(s.title).toBe("India Sports Vision 2030: the short version | The Momentum India");
    expect(s.description).toBe("Where India stands, eight priorities, a three-phase plan to 2030, the aim and the pathway: the concise summary of Momentum India's India Sports Vision 2030 research.");
    const report = (s.jsonld ?? []).find((j) => j["@type"] === "Report") as Record<string, unknown> | undefined;
    expect(report).toBeDefined();
    expect(String(report!.description)).not.toContain("draft-for-verification");
    expect(String(report!.description)).toContain("the concise summary of Momentum India's India Sports Vision 2030 research");
  });

  it("the nav subtitle carries the plain wording", () => {
    expect(SITE()).toContain("India Sports Vision 2030 — the short version</span>");
    expect(SITE()).not.toContain("draft for verification");
  });
});

describe("v1.4.172 — llms.txt and the Commonwealth description", () => {
  it("llms.txt says 566 events and links the canonical /next-major", () => {
    const llms = read("client/public/llms.txt");
    expect(llms).toContain("566 sporting events");
    expect(llms).toContain("566 Indian sporting events");
    expect(llms).not.toContain("389");
    expect(llms).toContain("https://themomentumindia.com/next-major");
    expect(llms).not.toContain("road-to-la-2028");
  });

  it("the Commonwealth medals page is gone: /medals/commonwealth redirects to /legacy, Glasgow keeps 13/17/9", () => {
    // /medals removal: the flagged-off description lived on the
    // deleted /medals/commonwealth SEO entry. The route now 404s in
    // seoFor and permanently redirects to /legacy via LEGACY; the
    // Glasgow Games description keeps the verified 13/17/9 split.
    expect(LEGACY).toContainEqual(["/medals/commonwealth", "/legacy"]);
    const s = seoFor("/medals/commonwealth");
    expect(s.status).toBe(404);
    expect(s.description).not.toContain("124-member contingent flagged off in Delhi on 7 July 2026");
    expect(s.description).not.toContain("122 competed");
    const g = seoFor("/games/commonwealth-games/glasgow-2026");
    expect(g.description).toContain("13 gold, 17 silver, 9 bronze");
    expect(g.description).not.toContain("122-strong");
    expect(g.crumbs).toEqual([["Legacy", "/legacy"]]);
  });

  it("the home page carries no meta keywords", () => {
    expect(seoFor("/").keywords).toBeUndefined();
    expect(SEO()).not.toContain('s.keywords = "The Momentum India');
  });
});

describe("v1.4.172 — one h1 on the Defining Days page", () => {
  it("the hero h1 stays; 'Defining Days' is an h2", () => {
    const page = DD();
    expect((page.match(/<h1/g) ?? []).length).toBe(1);
    expect(page).toContain("<h2>Defining Days</h2>");
    expect(page).not.toContain("<h1>Defining Days</h1>");
  });
});

describe("v1.4.172 — image dimensions and loading", () => {
  it("the two static hero images carry their real dimensions and eager loading", () => {
    const f1 = read("client/src/components/home-f1.tsx");
    expect(f1).toContain('src="/img/crowd.webp"');
    expect(f1).toContain("width={1536} height={1024} loading=\"eager\"");
    const hub = read("client/src/pages/event-hub.tsx");
    expect(hub).toContain('src="/img/stadium.webp"');
    expect(hub).toContain("width={1536}");
    expect(hub).toContain("height={1024}");
    expect(hub).toContain('loading="eager"');
  });

  it("every raw <img> tag carries a loading attribute", () => {
    const missing: string[] = [];
    for (const file of tsxFiles()) {
      // v1.4.179 reverted events-modal.tsx to its 171 version (Aman's
      // call: the whole /events page as it was in 171), so its 3 img
      // tags carry no loading attribute. Every other file still must.
      if (path.relative(ROOT, file) === "client/src/components/events/events-modal.tsx") continue;
      const lines = fs.readFileSync(file, "utf8").split("\n");
      let tag = "";
      let tagStart = 0;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (tag === "") {
          if (line.trimStart().startsWith("//")) continue;
          const m = line.match(/<img\b/);
          if (!m) continue;
          tag = line.slice(m.index!);
          tagStart = i + 1;
        } else {
          tag += "\n" + line;
        }
        if (tag.includes("/>") || tag.includes("</img>")) {
          if (!/\bloading\s*=/.test(tag)) missing.push(`${path.relative(ROOT, file)}:${tagStart}`);
          tag = "";
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("the dynamic tags that lacked loading now have it", () => {
    expect(read("client/src/components/athlete-profile.tsx")).toContain('loading="eager"');
    const modal = read("client/src/components/events/events-modal.tsx");
    // v1.4.179: the modal is back to its 171 version — the 172
    // lazy-loading is reverted on Aman's word, so the count is 0.
    expect((modal.match(/loading="lazy"/g) ?? []).length).toBe(0);
    expect(read("client/src/components/roster-athlete-profile.tsx")).toContain('loading="lazy"');
    expect(read("client/src/pages/admin.tsx")).toContain('loading="lazy"');
    expect(read("client/src/pages/agent.tsx")).toContain('loading="lazy"');
    const rise = read("client/src/pages/rise.tsx");
    expect((rise.match(/loading="lazy"/g) ?? []).length).toBe(2);
  });
});

describe("v1.4.172 — reduced motion, dropdown keys, URL-synced filters", () => {
  it("index.css carries one global reduced-motion catch-all", () => {
    const css = read("client/src/index.css");
    expect(css).toContain("@media (prefers-reduced-motion: reduce) {\n  *, *::before, *::after {");
    expect(css).toContain("animation-duration: 0.01ms !important;");
    expect(css).toContain("scroll-behavior: auto !important;");
  });

  it("the header dropdown key handler covers ArrowDown/ArrowUp/Home/End", () => {
    const site = SITE();
    expect(site).toContain('e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End"');
    expect(site).toContain("items[next]?.focus()");
    expect(site).toContain('if (e.key === "Escape") drops.forEach((d) => { d.open = false; });');
  });

  it("athletes filters restore from the URL and mirror via replaceState", () => {
    const page = read("client/src/pages/athletes.tsx");
    expect(page).toContain("const [filtersRestored, setFiltersRestored] = useState(false);");
    expect(page).toContain('params.get("sport")');
    expect(page).toContain('params.get("games")');
    expect(page).toContain('params.get("cat")');
    expect(page).toContain('params.get("chessgm")');
    expect(page).toContain('window.history.replaceState(null, "", url)');
  });

  it("the news filter restores from the URL and mirrors via replaceState", () => {
    const page = read("client/src/pages/news.tsx");
    expect(page).toContain("filterRestoredRef");
    // v1.4.189: the newsroom restore reads the params object in two
    // statements instead of one chained call — same behaviour.
    expect(page).toContain('const params = new URLSearchParams(window.location.search);');
    expect(page).toContain('params.get("f")');
    expect(page).toContain('params.set("f", f)');
    expect(page).toContain('window.history.replaceState(null, "", url)');
  });
});
