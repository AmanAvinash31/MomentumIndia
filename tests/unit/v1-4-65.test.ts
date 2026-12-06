/**
 * v1.4.65 — SEO fix from the Search Console performance export (last 3
 * months, Web: 6 clicks, 59 impressions) + the Glasgow 2026 results-hub
 * rebuild (queued as v1.4.64; the rollback took that number, so the
 * rebuild lands here — see PATCH_NOTES §64.2 / §65).
 *
 * The homepage is the best page (4 clicks, 27 impressions, position
 * 3.33) — its title and description are NOT touched. The Khelo India
 * Para Games event page (2 clicks, 66.7% CTR) is left alone.
 *
 * What is pinned:
 * - (REMOVED in v1.4.68, 20 Nov 2026) The Asian Para Games page was
 *   removed at Aman's instruction — its three tests below are gone
 *   with it. The 114-medal result still surfaces on /para (pinned in
 *   tests/unit/v1-4-68.test.ts). The Hangzhou 111-vs-108 question
 *   goes with the page's seo.ts entry.
 * - Glasgow 2026 page: rebuilt as a results hub — final-result hero,
 *   6-row sport medal table (13/17/9 = 39), verified headline
 *   performers only, `?? 602` fallback, no "Real-time Telemetry".
 * - Asian Games 2026 page: seo.ts retitle only — no "guide and
 *   roadmap" wording; the page content itself is untouched.
 * - /news page: title carries the Desk name.
 *
 * NOTE (v1.4.67, 20 Nov 2026): the Glasgow 2026 and Asian Games 2026
 * pages were removed at Aman's instruction — the Glasgow results-hub
 * describe and the Asian Games retitle test below are gone with them.
 * The removal itself is pinned in tests/unit/v1-4-67.test.ts.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor } from "../../client/src/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const GLASGOW_ROWS: [string, number, number, number, number][] = [
  ["Boxing", 7, 3, 0, 10],
  ["Athletics", 0, 5, 5, 10],
  ["Weightlifting", 1, 6, 1, 8],
  ["Para Athletics", 3, 2, 1, 6],
  ["Judo", 2, 1, 1, 4],
  ["Para Powerlifting", 0, 0, 1, 1],
];

describe("v1.4.65 — /news retitle", () => {
  it("/news title carries the Desk name", () => {
    const s = seoFor("/news");
    // v1.4.144 rewrote the /news title and description (approved,
    // 30 Nov 2026); the 1.4.65 title is superseded, the Desk name stays.
    expect(s.title).toBe("Indian sports news, updated daily: results, medals and stories | The Momentum India");
    expect(s.description).toBe(
      "The latest Indian sports news from the Momentum India Desk — results, medals and stories from the Olympics, Asian Games, Commonwealth Games and Indian sport, updated daily.",
    );
  });

  it("homepage title and /events title are untouched; their descriptions are the approved v1.4.144 texts", () => {
    const home = seoFor("/");
    expect(home.title).toBe("The Momentum India | Indian Sports, Live Scores & Records");
    expect(home.description).toBe(
      "The pulse of Indian sport. Independent coverage of India at the Olympics, Asian Games and Commonwealth Games — news, medals, verified events and LA 2028.",
    );
    const events = seoFor("/events");
    expect(events.title).toBe("India Sports Events 2026–27: National Calendar, Map & Directory | The Momentum India");
    expect(events.description).toBe(
      "India's verified sports events directory for 2026–27 — national championships, marathons, Khelo India Games and multi-sport Games across all 28 states and 8 Union Territories, with an interactive map, calendar and entries to follow or join.",
    );
  });
});
