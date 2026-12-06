/**
 * v1.4.50 — Footer "Primary data sources" link points at the site's own
 * Sources page instead of Wikipedia (Aman, 19 Nov 2026).
 *
 * The link audit (v1.4.49 line) found the site-wide footer carried an
 * off-site link to https://en.wikipedia.org/wiki/India_at_the_Olympics
 * on every page, including /news — against the standing rule that news
 * carries no links to other websites. Aman approved repointing it to
 * the site's own Sources page, /about/sources (a real page, confirmed
 * by the audit). The link was an internal wouter <Link> with no
 * target="_blank" and no external-link icon.
 *
 * v1.4.66 (Aman: "remove them all"): the bottom-bar "Primary data
 * sources" link itself is removed — the footer nav's "Data Sources"
 * link was the only link to /about/sources in the footer then. The
 * no-Wikipedia-in-the-footer rule and the MEDAL_SOURCES citation
 * carve-out below are unchanged.
 *
 * v1.4.82: the athlete-photo attribution note adds a second
 * /about/sources link ("Full photo credits"); the count pin is 2.
 *
 * Deliberately untouched: the Wikipedia URL still appears as a listed
 * source citation inside MEDAL_SOURCES in content.json — that IS the
 * Sources page's own content (its purpose is listing sources), so it
 * stays. The Esri map attribution and the Leaflet zoom controls also
 * stay, as agreed.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

describe("v1.4.50 footer Primary data sources link", () => {
  const tsx = read("client/src/components/site.tsx");

  it("links to the site's own Sources page twice, in the footer nav and the photo-credits note — no Wikipedia", () => {
    expect(tsx).toContain('href="/about/sources">Data Sources</Link>');
    // v1.4.82: the athlete-photo attribution note links to /about/sources a
    // second time ("Full photo credits" — the per-photo credits live there).
    expect(tsx).toContain('href="/about/sources" className="underline hover:text-white">Full photo credits</Link>');
    expect((tsx.match(/href="\/about\/sources"/g) ?? []).length).toBe(2);
    // No anchor to Wikipedia anywhere in the footer component file.
    expect(tsx).not.toContain("https://en.wikipedia.org");
    expect(tsx).not.toContain("India_at_the_Olympics");
  });

  it("the bottom-bar 'Primary data sources' link is gone (v1.4.66 removal)", () => {
    expect(tsx).not.toContain("Primary data sources");
  });

  it("keeps the footer nav 'Data Sources' link to /about/sources", () => {
    expect(tsx).toContain('href="/about/sources">Data Sources</Link>');
  });

  it("leaves the MEDAL_SOURCES Wikipedia citation in content.json alone", () => {
    const content = read("client/src/data/content.json");
    expect(content).toContain("Wikipedia: India at the Olympics");
    expect(content).toContain(
      "https://en.wikipedia.org/wiki/India_at_the_Olympics",
    );
  });
});
