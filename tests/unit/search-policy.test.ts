import { ARTICLES } from "../../client/src/data";
import { editorialImage } from "../../client/src/lib/editorial";

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { articleDate, contentTimestamp, indexEvent, protectedPages, searchHubs, sitemapEvents } from "../../shared/search-policy";
import { coveredSeo, deskArticleSeo, LEGACY, seoFor } from "../../client/src/lib/seo";
import { eventSchema } from "../../shared/event-schema";
import type { CoveredEvent } from "../../shared/coverage";
import { discovery } from "../../worker/discovery";
import { renderPage } from "../../worker/pages";
import type { Env } from "../../worker/types";

const today = "2026-12-20";
const event: CoveredEvent = {
  event_id: "v-fixture", event_name: "Open tournament", sport: "Chess", country: "India",
  city: "Bengaluru", state_or_union_territory: "Karnataka", venue: null,
  start_date: "2026-11-01", end_date: "2026-11-02", date_status: "CONFIRMED", date_precision: "EXACT",
  event_status: "UPCOMING", event_description: "The draw and registration schedule.", competition_level: "National",
};
const template = readFileSync("client/index.html", "utf8");

describe("search and discovery", () => {
  it("keeps the directory and ranking pages, including the undated Para Games, indexable", () => {
    const redirects = new Map(LEGACY);
    for (const path of [...protectedPages, "/athletes"]) {
      expect(redirects.has(path)).toBe(false);
      expect(seoFor(path).status).toBe(200);
      expect(seoFor(path).noindex).toBeFalsy();
    }
    expect(redirects.get("/sports/yoga")).toBe("/sports/yogasana");
    const para = { ...event, event_name: "Khelo India Para Games 2026", date_precision: "TBA",
      date_status: "TBA", start_date: null, end_date: null };
    expect(coveredSeo(para, today).noindex).toBeFalsy();
    expect(eventSchema(para, "/img/hockey.webp")).toBeNull();
  });

  it("keeps qualified athlete profiles indexed and gates thin stubs with noindex, follow", () => {
    const starPath = "/athletes/neeraj-chopra";
    const starPage = seoFor(starPath);
    expect(starPage.status).toBe(200);
    expect(starPage.noindex).toBe(false);
    expect(renderPage(template, starPath, starPage)).toContain('name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"');
  });

  it("drops expired schedules even with a venue and a stale status, while preserving actual results", () => {
    expect(indexEvent(event, today)).toBe(false);
    expect(coveredSeo(event, today).noindex).toBe(true);
    expect(indexEvent({ ...event, event_description: "Delhi beat Mumbai in the final." }, today)).toBe(true);
    const scored = { ...event, coverage_json: JSON.stringify({ result: "Delhi won 4–2." }) };
    const live = { ...event, end_date: today, city: null };
    expect(sitemapEvents([event, scored, live], today)).toEqual([scored, live]);
    expect(indexEvent({ ...event, start_date: null, end_date: null, date_precision: "YEAR" }, today)).toBe(true);
  });

  it("counts only active hosts, merges aliases, and never substitutes foreign or district rows", () => {
    const events = Array.from({ length: 5 }, (_, i) => ({ ...event, event_id: "v-" + i, end_date: today,
      sport: i % 2 ? "Yoga" : "Yogasana" }));
    const thin = searchHubs([...events.slice(0, 2), event, event, event], today);
    expect(thin.sports).toEqual([]);
    expect(thin.places).toEqual([]);
    const hubs = searchHubs(events, today);
    expect(hubs.sports).toEqual([["Yogasana", "/sports/yogasana"]]);
    expect(hubs.places).toHaveLength(2);
    expect(searchHubs(events.map(e => ({ ...e, country: "Japan" })), today).places).toEqual([]);
    expect(searchHubs(events.map(e => ({ ...e, city: null, district: "Bengaluru" })), today).places).toHaveLength(1);
  });

  it("requires an actual calendar day and a physical host for SportsEvent", () => {
    expect(eventSchema(event, "/img/hockey.webp")).toHaveProperty("startDate", `${event.start_date}T00:00:00+05:30`);
    for (const changes of [{ city: "TBA" }, { city: "Online" }, { date_status: "TENTATIVE" }, { start_date: "2026-02-30" }])
      expect(eventSchema({ ...event, ...changes }, "/img/hockey.webp")).toBeNull();
  });

  it("converts recorded UTC instants to IST and never manufactures edit times", () => {
    expect(articleDate("2025-12-31 20:00:00")).toBe("2026-01-01T01:30:00.000+05:30");
    expect(articleDate("2025-12-31")).toBe("2025-12-31");
    for (const t of [undefined, "2025-12-31", "not a time", "2025-02-31 20:00:00", "2999-01-01T00:00:00Z"])
      expect(contentTimestamp(t)).toBeUndefined();
  });

  it("emits one canonical URL, consistent article markup, a large hero and only safe source links", () => {
    const page = deskArticleSeo("/news/report", { slug: "report", title: "A hockey final", image: "/favicon.svg",
      published_at: "2025-12-31 20:00:00", updated_at: "2025-12-31 22:00:00", body: "Report",
      sources: [{ name: "FIH", url: "https://www.fih.hockey/" }, { url: "javascript:bad()" }] });
    const html = renderPage(template, page.path, page);
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).toContain('<h1>A hockey final</h1>');
    expect(html).toContain('"headline":"A hockey final"');
    expect(html).toContain('"dateModified":"2026-01-01T03:30:00.000+05:30"');
    expect(html).toContain('fetchpriority="high"');
    expect(html).toContain('href="https://www.fih.hockey/"');
    expect(html).not.toContain('javascript:bad()');
    expect(html).toContain('property="og:image" content="https://themomentumindia.com/img/hockey-1200.webp"');
  });

  it("emits canonical sitemap entries with news-sitemap in robots.txt and no fabricated lastmod", async () => {
    const env = { DB: { prepare(sql: string) {
      expect(sql).toMatch(/^SELECT /);
      return { all: async () => ({ results: sql.includes("events_2026") ? [{ ...event, end_date: "2099-12-31" }] : [] }) };
    } } } as unknown as Env;
    const xml = await (await discovery("/sitemap.xml", env))!.text();
    expect(xml).toContain("/events/open-tournament</loc></url>");
    expect(xml).not.toMatch(/\/events\/v-|\/submit-event|\/funzone|<priority>|<changefreq>/);
    expect(xml).toContain("/athletes/neeraj-chopra</loc></url>");
    expect(xml).not.toContain("/athletes/p-b-a-saleh");
    const robots = await (await discovery("/robots.txt", env))!.text();
    expect(robots.match(/Sitemap: .+/g)).toEqual([
      "Sitemap: https://themomentumindia.com/sitemap.xml",
      "Sitemap: https://themomentumindia.com/news-sitemap.xml",
    ]);
    expect(robots).not.toContain("/athletes");
  });
});

function webpSize(path: string) {
  const b = readFileSync("client/public" + path);
  expect(b.toString("ascii", 8, 12)).toBe("WEBP");
  switch (b.toString("ascii", 12, 16)) {
    case "VP8 ": return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    case "VP8X": return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    case "VP8L": return [1 + (b.readUInt16LE(21) & 0x3fff), 1 + ((b.readUInt32LE(21) >>> 14) & 0x3fff)];
    default: throw Error("Unknown WebP chunk in " + path);
  }
}

it("uses measured, large local images for all archived NewsArticle pages and missing photos", () => {
  const images = new Set(ARTICLES.map(a => editorialImage(a.title, a.img)));
  images.add(editorialImage("No assigned photo", "/favicon.svg"));
  for (const path of images) {
    const [width, height] = webpSize(path);
    expect(width, path).toBeGreaterThanOrEqual(1200);
    expect(width * height, path).toBeGreaterThan(300000);
  }
});
