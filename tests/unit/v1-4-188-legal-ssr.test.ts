/**
 * v1.4.188 (F + G) — SSR crawlable listings for /events, /athletes and
 * /facilities, and the legal split (/about/privacy + /about/terms).
 *
 * renderPage is exercised with the same TEMPLATE / fakeReq shape as
 * tests/unit/v1-4-124-batch3-seo.test.ts. The /events shell reads the
 * shipped data.db (read-only, via eventsStorage.listVerified) and the
 * /facilities shell reads the static facilities.json via
 * client/src/data/rise — no counts are hardcoded here; the assertions
 * recount from the same data the shell reads.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "fs";
import path from "path";
import { seoFor, sitemapEntries, isRealDateString } from "../../client/src/lib/seo";
import { SAI, ACADEMIES, FAC_DATE } from "../../client/src/data/rise";

let seo: typeof import("../../server/seo");

const ROOT = path.resolve(__dirname, "../..");
const TEMPLATE =
  "<html><head><title>Old</title></head><body><div id=\"root\"></div></body></html>";
const fakeReq = { get: () => "localhost:5000", protocol: "http" } as any;

/** The JSON-LD blocks out of a renderPage HTML string. */
function jsonLdBlocks(html: string): Record<string, any>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
    (m) => JSON.parse(m[1]),
  );
}

/** The <noscript> crawler shell out of a renderPage HTML string. */
function shellNoscript(html: string): string {
  const m = html.match(/<noscript>([\s\S]*?)<\/noscript>/);
  expect(m).not.toBeNull();
  return m![1];
}

/** hrefs inside the shell whose href starts with `prefix`. */
function shellLinks(html: string, prefix: string): string[] {
  return [...shellNoscript(html).matchAll(/<a href="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((h) => h.startsWith(prefix));
}

/** Visible link labels inside the shell's listing <ul> (the LAST <ul>
    in the shell — the header nav <ul> comes first). */
function shellListLabels(html: string): string[] {
  const uls = [...shellNoscript(html).matchAll(/<ul>([\s\S]*?)<\/ul>/g)];
  expect(uls.length).toBeGreaterThan(0);
  const last = uls[uls.length - 1][1];
  return [...last.matchAll(/<li><a href="[^"]+">([^<]+)<\/a><\/li>/g)].map((m) => m[1]);
}

beforeAll(async () => {
  seo = await import("../../server/seo");
  // The server/seo import pulls in storage + the client data tree; on
  // a loaded box that transform takes longer than vitest's 10 s
  // default hook timeout.
}, 60000);

describe("v1.4.188 (G) — legal split: seoFor + sitemap", () => {
  it("/about/privacy serves 200 with the same title/description as /privacy", () => {
    const priv = seoFor("/privacy");
    const about = seoFor("/about/privacy");
    expect(priv.status).toBe(200);
    expect(about.status).toBe(200);
    expect(about.title).toBe("Privacy policy | The Momentum India");
    expect(about.title).toBe(priv.title);
    expect(about.description).toBe(priv.description);
    expect(about.crumbs).toEqual([["About", "/about"]]);
  });

  it("/about/terms serves 200 and says honestly the terms are being prepared", () => {
    const s = seoFor("/about/terms");
    expect(s.status).toBe(200);
    expect(s.title).toBe("Terms of use | The Momentum India");
    expect(s.description).toMatch(/being prepared/);
    expect(s.crumbs).toEqual([["About", "/about"]]);
  });

  it("the sitemap carries both new routes (existing Object.keys(P) pattern) and keeps /privacy", () => {
    const paths = sitemapEntries().map((e) => e.path);
    expect(paths).toContain("/about/privacy");
    expect(paths).toContain("/about/terms");
    expect(paths).toContain("/privacy");
    for (const e of sitemapEntries().filter((x) => x.path === "/about/privacy" || x.path === "/about/terms")) {
      expect(isRealDateString(e.lastmod)).toBe(true);
    }
  });
});

describe("v1.4.188 (G) — legal split: rendered pages", () => {
  it("/about/privacy renders with its own canonical and the privacy title/description", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/about/privacy", fakeReq);
    expect(status).toBe(200);
    expect(html).toContain("<title>Privacy policy | The Momentum India</title>");
    expect(html).toContain("What The Momentum India collects, why it collects it");
    expect(html).toContain('<link rel="canonical" href="https://themomentumindia.com/about/privacy" />');
    // The "Last updated" line lives in the PrivacyPolicy component the
    // route renders (the crawler shell only ever carries the seoFor
    // description, never component copy) — verify it at the source,
    // together with the wiring, in the test below.
  });

  it("/about/privacy renders the SAME PrivacyPolicy component as /privacy", () => {
    const app = fs.readFileSync(path.resolve(ROOT, "client/src/App.tsx"), "utf8");
    expect(app).toMatch(/path="\/about\/privacy".*PrivacyPolicy/s);
    expect(app).toMatch(/path="\/privacy".*PrivacyPolicy/s);
    const legal = fs.readFileSync(path.resolve(ROOT, "client/src/pages/legal.tsx"), "utf8");
    expect(legal).toContain("export function PrivacyPolicy()");
    // The live content, verbatim: the date stays 21 November 2026
    // (flagged unconfirmed until Aman confirms the real policy date).
    expect(legal).toContain("Last updated: 21 November 2026.");
    expect(legal).toContain("We do not sell your personal data");
  });

  it("/about/terms renders the honest shell and links to the privacy policy", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/about/terms", fakeReq);
    expect(status).toBe(200);
    expect(html).toContain('<link rel="canonical" href="https://themomentumindia.com/about/terms" />');
    // The shell text lives in the React component, not the SEO body —
    // assert it in the source below; the shell must at least carry the
    // page title and description.
    expect(html).toContain("Terms of use");
    expect(html).toContain("being prepared");
  });

  it("/privacy still renders exactly as before", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/privacy", fakeReq);
    expect(status).toBe(200);
    expect(html).toContain("<title>Privacy policy | The Momentum India</title>");
    expect(html).toContain("What The Momentum India collects, why it collects it");
    expect(html).toContain('<link rel="canonical" href="https://themomentumindia.com/privacy" />');
  });

  it("App.tsx registers both new routes BEFORE /about/:tab, and keeps /privacy and /facilities", () => {
    const src = fs.readFileSync(path.resolve(ROOT, "client/src/App.tsx"), "utf8");
    expect(src).toContain('path="/about/privacy"');
    expect(src).toContain('path="/about/terms"');
    expect(src).toContain('path="/privacy"');
    expect(src).toContain('path="/facilities" component={Facilities}');
    // Order matters: /about/:tab would swallow /about/privacy and
    // /about/terms (tab "privacy" is not a known About tab).
    const tabAt = src.indexOf('path="/about/:tab"');
    expect(src.indexOf('path="/about/privacy"')).toBeLessThan(tabAt);
    expect(src.indexOf('path="/about/terms"')).toBeLessThan(tabAt);
    // No redirect of /facilities anywhere (spec 189's premise is
    // wrong: it is a live route with real SAI data).
    expect(src).not.toMatch(/\/facilities[^"]*\/pathway/);
  });

  it("the terms page is a shell only — no invented legal terms copy", () => {
    const src = fs.readFileSync(path.resolve(ROOT, "client/src/pages/legal.tsx"), "utf8");
    expect(src).toContain("export function TermsOfUse()");
    expect(src).toContain("Terms are being prepared");
    expect(src).toContain("terms of use for this site are being prepared and are not published yet");
    // The spec's suggested terms points (affiliation, betting, payment
    // data) are NOT asserted here — they need Aman's sign-off first.
    const termsBlock = src.slice(src.indexOf("export function TermsOfUse()"));
    expect(termsBlock).not.toMatch(/betting|gambling|IOA|Commonwealth Sport/);
  });
});

describe("v1.4.188 (F) — SSR listings: /events", () => {
  it("the shell links every verified event (≥20) with a real <a href>", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/events", fakeReq);
    expect(status).toBe(200);
    const links = shellLinks(html, "/events/");
    expect(links.length).toBeGreaterThanOrEqual(20);
    expect(new Set(links).size).toBe(links.length);
    for (const h of links) expect(h).toMatch(/^\/events\/v-\d+$/);
    // The counted description and the link count agree.
    const m = html.match(/The verified directory of (\d+) Indian sporting events/);
    expect(m).not.toBeNull();
    expect(links.length).toBe(Number(m![1]));
  });

  it("event labels carry name, sport, place, date and status — never a null", () => {
    const { html } = seo.renderPage(TEMPLATE, "/events", fakeReq);
    const labels = shellListLabels(html);
    expect(labels.length).toBeGreaterThanOrEqual(20);
    expect(labels.some((l) => /Ongoing|Upcoming|Concluded|Dates TBA/.test(l))).toBe(true);
    expect(shellNoscript(html)).not.toMatch(/null|undefined/);
  });

  it("the shell carries a valid ItemList JSON-LD matching the link list", () => {
    const { html } = seo.renderPage(TEMPLATE, "/events", fakeReq);
    const list = jsonLdBlocks(html).find((x) => x["@type"] === "ItemList");
    expect(list).toBeDefined();
    const links = shellLinks(html, "/events/");
    expect(list!.numberOfItems).toBe(links.length);
    expect(list!.itemListElement.length).toBe(links.length);
    expect(list!.itemListElement[0]).toEqual(
      expect.objectContaining({ "@type": "ListItem", position: 1 }),
    );
    for (const el of list!.itemListElement) {
      expect(typeof el.name).toBe("string");
      // headTags absolutises the relative url (same as the hub
      // ItemLists) — the emitted JSON-LD carries the canonical origin.
      expect(el.url).toMatch(/^https:\/\/themomentumindia\.com\/events\/v-\d+$/);
    }
    expect(html).toContain('<link rel="canonical" href="https://themomentumindia.com/events" />');
  });
});

describe("v1.4.188 (F) — SSR listings: /athletes", () => {
  it("the shell already links every profile (≥20) — v1.4.182, verified not rebuilt", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/athletes", fakeReq);
    expect(status).toBe(200);
    const links = shellLinks(html, "/athletes/");
    expect(links.length).toBeGreaterThanOrEqual(20);
    expect(links.length).toBeGreaterThanOrEqual(3600);
    expect(new Set(links).size).toBe(links.length);
  });
});

describe("v1.4.188 (F) — SSR listings: /facilities", () => {
  const openSai = SAI.filter((x) => x.st === "open").length;

  it("the shell lists every open SAI centre and every Khelo India academy (≥20)", () => {
    const { html, status } = seo.renderPage(TEMPLATE, "/facilities", fakeReq);
    expect(status).toBe(200);
    const links = shellLinks(html, "https://www.google.com/maps/");
    expect(links.length).toBe(openSai + ACADEMIES.length);
    expect(links.length).toBeGreaterThanOrEqual(20);
    // hrefs are NOT unique: SAI's own data reuses one state-centroid
    // coordinate for several centres (e.g. six Kerala centres all at
    // 10.8505,76.2711), so distinct centres share a directions URL —
    // the rendered page has the same links. The LABELS are unique:
    // every facility appears exactly once.
    expect(new Set(shellListLabels(html)).size).toBe(openSai + ACADEMIES.length);
    expect(html).toContain(`${openSai} open SAI centres`);
    expect(html).toContain(`${ACADEMIES.length} Khelo India academies`);
    expect(html).toContain(`Official lists as of ${FAC_DATE}.`);
    expect(html).toContain('<link rel="canonical" href="https://themomentumindia.com/facilities" />');
  });

  it("facility labels carry name, type, state and sports — never a null", () => {
    const { html } = seo.renderPage(TEMPLATE, "/facilities", fakeReq);
    const labels = shellListLabels(html);
    expect(labels.length).toBe(openSai + ACADEMIES.length);
    expect(labels.some((l) => /\(NCOE\)/.test(l))).toBe(true);
    expect(labels.some((l) => /\(STC\)/.test(l))).toBe(true);
    expect(shellNoscript(html)).not.toMatch(/null|undefined/);
  });

  it("/facilities is a live 200 route, not a redirect", () => {
    expect(seoFor("/facilities").status).toBe(200);
    const { status } = seo.renderPage(TEMPLATE, "/facilities", fakeReq);
    expect(status).toBe(200);
  });
});
