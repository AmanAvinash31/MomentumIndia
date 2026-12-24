/**
 * v1.4.69 — LEGACY redirects for the four removed pages that 404'd
 * (Aman: "Remove them", 20 Nov 2026 — in reply to the offer to redirect
 * those four so old bookmarks land somewhere instead of the not-found
 * page, after the full internal-link audit on v1.4.68 found zero dead
 * links but noted these four had no LEGACY entries).
 *
 * - /my-momentum → /fan-zone
 * - /clubs → /facilities
 * - /golden-moments → /fan-zone
 * - /medal-story → /medals (now → /legacy, since /medals is removed)
 *
 * Nothing else changes: no route, component, page or link is re-added;
 * none of the four is in PAGES (sitemap untouched).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor, sitemapEntries, LEGACY } from "../../client/src/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const REDIRECTS: [string, string][] = [
  ["/my-momentum", "/fan-zone"],
  ["/clubs", "/facilities"],
  ["/golden-moments", "/fan-zone"],
  ["/medal-story", "/legacy"],
];

describe("v1.4.69 — the four removed pages redirect instead of 404", () => {
  it("LEGACY maps each of the four to its live target", () => {
    const map = new Map(LEGACY);
    for (const [from, to] of REDIRECTS) {
      expect(map.get(from)).toBe(to);
    }
  });

  it("each target is a live route in App.tsx", () => {
    const app = read("client/src/App.tsx");
    for (const [, to] of REDIRECTS) {
      expect(app).toContain(`path="${to}"`);
    }
  });

  it("no page or route is re-added for the four", () => {
    const app = read("client/src/App.tsx");
    for (const [from] of REDIRECTS) {
      expect(app).not.toContain(`path="${from}"`);
    }
    expect(read("client/src/pages/plus.tsx")).not.toContain("MyMomentum");
    expect(read("client/src/pages/community.tsx")).not.toContain("export function Clubs");
    expect(read("client/src/pages/rise.tsx")).not.toContain("export function GoldenMoments");
  });

  it("seoFor still returns 404 for the four (LEGACY 301s at the server/client layer)", () => {
    for (const [from] of REDIRECTS) {
      expect(seoFor(from).status).toBe(404);
    }
  });

  it("the sitemap stays clean of the four", () => {
    const paths = sitemapEntries().map((e) => e.path);
    for (const [from] of REDIRECTS) {
      expect(paths).not.toContain(from);
    }
    // The redirect targets stay indexed.
    expect(paths).toContain("/fan-zone");
    expect(paths).toContain("/facilities");
    expect(paths).toContain("/legacy");
  });

  it("no LEGACY target is itself a removed page", () => {
    const removed = [
      "/my-momentum",
      "/clubs",
      "/golden-moments",
      "/medal-story",
      "/games/events",
      "/sources",
      "/games/glasgow-2026",
      "/games/asian-games-2026",
      "/games/asian-para-games-2026",
    ];
    for (const [, to] of LEGACY) {
      expect(removed).not.toContain(to);
    }
  });

  it("each of the four appears exactly once in seo.ts, as a LEGACY source", () => {
    const seo = read("client/src/lib/seo.ts");
    for (const [from, to] of REDIRECTS) {
      const hits = seo.split(`"${from}"`).length - 1;
      expect(hits).toBe(1);
      expect(seo).toContain(`["${from}", "${to}"]`);
    }
  });
});
