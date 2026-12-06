import { describe, it, expect } from "vitest";
import { seoFor, sitemapEntries, CRAWL_NAV } from "../../client/src/lib/seo";

describe("v1.4.15 launch checklist — SEO entries", () => {
  it("/privacy has a 200 SEO entry with title and description", () => {
    const s = seoFor("/privacy");
    expect(s.status).toBe(200);
    expect(s.title).toContain("Privacy policy");
    expect(s.description.length).toBeGreaterThan(20);
  });

  it("/contact has a 200 SEO entry with title and description", () => {
    const s = seoFor("/contact");
    expect(s.status).toBe(200);
    expect(s.title).toContain("Contact");
    expect(s.description.length).toBeGreaterThan(20);
  });

  it("/privacy and /contact are in the sitemap entries", () => {
    const paths = sitemapEntries().map(e => e.path);
    expect(paths).toContain("/privacy");
    expect(paths).toContain("/contact");
  });

  it("/privacy and /contact are in the crawler nav", () => {
    const paths = CRAWL_NAV.map(([, p]) => p);
    expect(paths).toContain("/privacy");
    expect(paths).toContain("/contact");
  });
});
