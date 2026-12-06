/**
 * v1.4.51 — Google snippet description fix (Aman, 19 Nov 2026).
 *
 * Aman's Google screenshot showed the homepage snippet as "The pulse of
 * Indian sport. An independent fan publication covering India at the
 * Olympics, Asian Games and Commonwealth Games. Lite modeNo photos or…"
 * Two causes, both fixed here:
 *
 * (a) The run-together "Lite modeNo photos": site.tsx:493 had
 *     <b>Lite mode</b><span>No photos or animation…</span> with no space
 *     between the elements, so Google's stripped-text snippet joined them.
 *     A space is now present between </b> and <span>; the rendered text
 *     reads "Lite mode No photos or animation. Saves data on slow
 *     connections." Visually nothing changes (the <b> is display:block,
 *     so the leading space on the span's line collapses).
 *
 * (b) The homepage meta description was generic
 *     ("Comprehensive tracking, real-time tournament coverage…") and
 *     Google rewrote it for the brand query. It is now the brand-led
 *     text Aman approved: "The pulse of Indian sport. Independent
 *     coverage of India at the Olympics, Asian Games and Commonwealth
 *     Games — news, medals, events, LA 2028." (141 chars, ≤158.)
 *     The matching WebSite JSON-LD description carries the same text.
 *     v1.4.144 (SEO patch, Aman 30 Nov 2026): the description was
 *     tweaked to "… — news, medals, verified events and LA 2028."
 *     (153 chars, still ≤158) to name the verified events directory;
 *     the title is untouched, per the standing rule.
 *
 * Deliberately untouched: the keywords field, the tagline, every other
 * page's description and title. (v1.4.158: the homepage crawler body
 * paragraph WAS corrected — 107 -> 106 medals at Hangzhou, 61 -> 60
 * at Birmingham — so it is no longer "untouched".)
 *
 * Note: Google re-crawls on its own schedule after deployment, so the
 * snippet changes only once the line is deployed and Google revisits.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor } from "../../client/src/lib/seo";

const NEW_DESC =
  "The pulse of Indian sport. Independent coverage of India at the Olympics, Asian Games and Commonwealth Games — news, medals, verified events and LA 2028.";

describe("v1.4.51 Google snippet description", () => {
  it("seoFor('/') description is the approved brand-led text, ≤158 chars", () => {
    const s = seoFor("/");
    expect(s.status).toBe(200);
    expect(s.description).toBe(NEW_DESC);
    expect(NEW_DESC.length).toBeLessThanOrEqual(158);
  });

  it("the WebSite JSON-LD description for '/' carries the same text", () => {
    const s = seoFor("/");
    const site = (s.jsonld ?? []).find(
      (j) => (j as Record<string, unknown>)["@type"] === "WebSite",
    ) as Record<string, unknown> | undefined;
    expect(site).toBeDefined();
    expect(site!.description).toBe(NEW_DESC);
  });

  it("homepage title, h1 and crawler body are unchanged; meta keywords are gone (v1.4.172)", () => {
    const s = seoFor("/");
    expect(s.title).toBe(
      "The Momentum India | Indian Sports, Live Scores & Records",
    );
    expect(s.h1).toBe(
      "The Momentum India | Indian Sports, Live Scores & Records",
    );
    expect(s.body.join(" ")).toContain(
      "India achieved a historic record haul of 106 medals at the Hangzhou Asian Games",
    );
    expect(s.keywords).toBeUndefined();
  });

  it("the old generic homepage descriptions are gone from seo.ts", () => {
    const ROOT = path.resolve(__dirname, "../..");
    const seo = fs.readFileSync(
      path.resolve(ROOT, "client/src/lib/seo.ts"),
      "utf8",
    );
    expect(seo).not.toContain("Comprehensive tracking, real-time");
    expect(seo).not.toContain("Comprehensive tracking, live scores");
  });

  it("no other page's description changed except the approved v1.4.144 rewrites (spot check /news)", () => {
    // v1.4.65 retitled /news to carry the Desk name; v1.4.144 rewrote
    // its title and description again (approved, 30 Nov 2026) — the
    // 1.4.65 description is gone, the new one is pinned here.
    expect(seoFor("/news").description).toBe(
      "The latest Indian sports news from the Momentum India Desk — results, medals and stories from the Olympics, Asian Games, Commonwealth Games and Indian sport, updated daily.",
    );
  });
});

describe("v1.4.51 Lite-mode space in site.tsx", () => {
  const ROOT = path.resolve(__dirname, "../..");
  const tsx = fs.readFileSync(
    path.resolve(ROOT, "client/src/components/site.tsx"),
    "utf8",
  );

  it("a space sits between </b> and the <span> in the Lite mode toggle", () => {
    expect(tsx).toContain("Lite mode</b> <span");
    expect(tsx).not.toContain("Lite mode</b><span");
  });

  it("the toggle text is otherwise unchanged", () => {
    expect(tsx).toContain(
      "No photos or animation. Saves data on slow connections.",
    );
    expect(tsx).toContain('data-testid="button-lite"');
  });
});
