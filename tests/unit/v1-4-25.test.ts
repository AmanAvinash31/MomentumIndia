/**
 * v1.4.25 tests — news-sitemap.xml lists the recent Desk articles.
 *
 * The defect (verified 16 Nov 2026 on a v1.4.21 smoke copy): sitemap.xml
 * was fine (693 URLs incl. all 5 new Desk articles and all 457 event
 * detail URLs) but news-sitemap.xml returned HTTP 200 with an EMPTY body
 * — 0 URLs, 171 bytes. Root cause: it read only articlesStorage.sitemap()
 * (the DB articles table: 7 rows, newest updated_at 2026-10-05) and
 * filtered to the last 2 days, while the Desk articles live in
 * content.json, not the DB table, so it never saw them. The fix reads the
 * Desk articles from the same source as the main sitemap
 * (sitemapEntries() ← ARTICLES in content.json).
 *
 * v1.4.112 changed the window (the live sitemap was empty AGAIN on
 * 24 Nov 2026 — the live build's newest article is 18 Nov, so the
 * 2-day window excluded everything — and Search Console flags an empty
 * <urlset> as "Missing XML tag"): the window is now 7 days, matching
 * the News page's own "last 7 days" rule (Google ignores items older
 * than 2 days for News; the dates stay true), capped at today so a
 * preview dated tomorrow never claims a future publication_date, and
 * with a newest-10 fallback so the sitemap is never empty while the
 * site has any articles.
 *
 * Pinned here:
 *  1. window — the 7-day window is judged by publication *date* (the
 *     granularity the Desk stores): at noon UTC 16 Nov 2026 the cutoff
 *     is 2026-11-09, so 9 Nov articles are in and 8 Nov are out, and
 *     no article dated after today is in;
 *  2. merge + dedupe — Desk (content.json) and DB rows merge, deduped by
 *     slug with Desk winning; rows with no slug/title/ISO date drop out;
 *     newest first;
 *  3. fallback — when the window is empty the newest 10 articles are
 *     listed with their true dates instead of an empty sitemap;
 *  4. same source — every newsSitemapArticles() slug appears in
 *     sitemapEntries() as /news/<slug> with the same lastmod date, and
 *     the 5 v1.4.11 Desk articles are present with their real titles and
 *     dates; at the fixed "now" the recent list is exactly the 39
 *     articles dated 9–16 Nov 2026;
 *  5. XML — buildNewsSitemapXml emits a valid news-sitemap document:
 *     urlset + news namespace, correct loc / publication_date / title
 *     per item, XML-escaped titles, and a valid-but-empty document for
 *     an empty list.
 */
import { describe, it, expect } from "vitest";
import {
  newsSitemapArticles,
  newsSitemapCutoffDate,
  newsSitemapToday,
  recentNewsItems,
  sitemapEntries,
  type NewsSitemapItem,
} from "@/lib/seo";
import { buildNewsSitemapXml } from "../../server/seo";

// The defect was verified at midday 16 Nov 2026; the smoke server's clock
// is the same day, so the fixed "now" below is the run's real "now".
const NOW = Date.parse("2026-11-16T12:25:00Z");

const item = (slug: string, title: string, date: string): NewsSitemapItem => ({ slug, title, date });

describe("v1.4.25 — the 7-day window is judged by publication date", () => {
  it("cutoff is 2026-11-09 at noon UTC 16 Nov 2026", () => {
    expect(newsSitemapCutoffDate(NOW)).toBe("2026-11-09");
  });

  it("today is 2026-11-16 at noon UTC 16 Nov 2026", () => {
    expect(newsSitemapToday(NOW)).toBe("2026-11-16");
  });

  it("9 Nov is in, 8 Nov is out, 16 Nov is in", () => {
    const got = recentNewsItems(
      [
        item("a-16", "Sixteenth", "2026-11-16"),
        item("a-09", "Ninth", "2026-11-09"),
        item("a-08", "Eighth", "2026-11-08"),
        item("a-02", "Second", "2026-11-02"),
      ],
      [],
      NOW,
    ).map(a => a.slug);
    expect(got).toEqual(["a-16", "a-09"]);
  });

  it("a future-dated article is out until its own date (v1.4.112)", () => {
    // A preview dated tomorrow must not claim a future publication_date:
    // at noon 16 Nov the 17 Nov and 25 Nov items are out, and the 9 Dec
    // preview is out too. They enter on their own dates.
    const got = recentNewsItems(
      [
        item("a-16", "Sixteenth", "2026-11-16"),
        item("a-17", "Seventeenth", "2026-11-17"),
        item("a-25", "Twenty-fifth", "2026-11-25"),
        item("a-dec", "December preview", "2026-12-09"),
      ],
      [],
      NOW,
    ).map(a => a.slug);
    expect(got).toEqual(["a-16"]);
  });

  it("a date-only Desk date is not pushed out by the time of day", () => {
    // Timestamp comparison would drop a 9 Nov article (midnight UTC is
    // more than 7 days before noon 16 Nov); date comparison keeps it.
    const got = recentNewsItems([item("a-09", "Ninth", "2026-11-09")], [], NOW);
    expect(got).toHaveLength(1);
  });
});

describe("v1.4.25 — Desk + DB merge and dedupe", () => {
  it("merges both sources, newest first", () => {
    const got = recentNewsItems(
      [item("desk-15", "Desk 15th", "2026-11-15")],
      [item("db-16", "DB 16th", "2026-11-16")],
      NOW,
    ).map(a => a.slug);
    expect(got).toEqual(["db-16", "desk-15"]);
  });

  it("dedupes by slug with the Desk row winning", () => {
    const got = recentNewsItems(
      [item("same", "Desk title", "2026-11-15")],
      [item("same", "DB title", "2026-11-16")],
      NOW,
    );
    expect(got).toHaveLength(1);
    expect(got[0].title).toBe("Desk title");
    expect(got[0].date).toBe("2026-11-15");
  });

  it("a fresh DB-only article still appears (old behaviour kept)", () => {
    const got = recentNewsItems([], [item("db-fresh", "Fresh DB piece", "2026-11-16")], NOW);
    expect(got).toEqual([item("db-fresh", "Fresh DB piece", "2026-11-16")]);
  });

  it("drops rows with no slug, no title or no ISO date", () => {
    const got = recentNewsItems(
      [
        item("", "No slug", "2026-11-16"),
        item("no-title", "", "2026-11-16"),
        item("no-date", "No date", ""),
        item("bad-date", "Bad date", "16 Nov 2026"),
        item("ok", "Fine", "2026-11-16"),
      ],
      [],
      NOW,
    ).map(a => a.slug);
    expect(got).toEqual(["ok"]);
  });

  it("a stale DB table alone yields the newest 10, not an empty feed (v1.4.112)", () => {
    // v1.4.112: the window is empty here (the 7-row DB table's newest
    // row is 2026-10-05), so the fallback lists the newest 10 with
    // their true dates instead of emitting an empty <urlset>, which
    // Search Console flags as an error. The old pin ([]) was the exact
    // behaviour that produced the live empty news sitemap.
    const got = recentNewsItems(
      [],
      [item("old-db", "October piece", "2026-10-05")],
      NOW,
    );
    expect(got).toEqual([item("old-db", "October piece", "2026-10-05")]);
  });

  it("the fallback lists at most 10, newest first, with true dates (v1.4.112)", () => {
    // Far in the future, every article is outside the window: the
    // fallback is the newest 10 Desk articles, dates unadjusted.
    const farFuture = Date.parse("2027-03-01T12:00:00Z");
    const got = recentNewsItems(newsSitemapArticles(), [], farFuture);
    expect(got).toHaveLength(10);
    expect(got.map(a => a.slug)).toEqual([
      "india-golden-double-youth-hockey5s-world-cup-cairo-2026",
      "india-women-draw-one-off-test-south-africa-gqeberha-2026",
      "ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026",
      "kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026",
      "lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026",
      "mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026",
      "northeast-united-beat-inter-kashi-4-0-isl-2026",
      "pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026",
      "sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026",
      "sethu-beat-garhwal-united-1-0-top-iwl-2026",
    ]); // v1.4.190: the 43 new Desk stories (5–8 Dec, as corrected by v1.4.191) take the newest 10 (8 Dec first, then 7 Dec; same-date stories sort by slug) — the sixteen 1–2 Dec stories leave the 10. v1.4.191: the SMAT semi (now 6 Dec) leaves the 10 and the esha-simranpreet story (7 Dec) joins it as the 10th. v1.4.169: the sixteen 1–2 Dec stories take the newest 10 (2 Dec first, then 1 Dec; same-date stories sort by slug) — the 25 Nov U19 preview leaves the 10. v1.4.114: the Sooryavanshi story (24 Nov) joins the newest 10 and the India A loss (22 Nov) drops off it. v1.4.127: the two previews join the 24 Nov group, so the newest item is now the 25 Nov U19 preview. v1.4.196: the 20 new 9 Dec stories take the newest 10 (same-date stories sort by slug); all ten are 9 Dec.
    expect(got[0].date).toBe("2026-12-12"); // v4.0.11 // v1.4.190: was 2026-12-02. // v1.4.196: now 2026-12-09. // v1.4.202: now 2026-12-11 (the Game 13 final).
    expect(got[9].date).toBe("2026-12-12"); // v4.0.11 // v1.4.191: the 10th item is now the esha-simranpreet story (7 Dec); the SMAT semi (now 6 Dec) leaves the 10. // v1.4.196: the 10th item is now the india-drawn story (9 Dec). // v1.4.202: the 10th item is now the india-basketball story (9 Dec).
  });

  it("an empty pool still yields an empty list — there is nothing to list", () => {
    expect(recentNewsItems([], [], NOW)).toEqual([]);
  });
});

describe("v1.4.25 — news sitemap reads the same source as the main sitemap", () => {
  it("every Desk article in the news source is in sitemapEntries() with the same lastmod", () => {
    const main = new Map(sitemapEntries().map(e => [e.path, e.lastmod]));
    for (const a of newsSitemapArticles()) {
      expect(main.get(`/news/${a.slug}`)).toBe(a.date);
    }
  });

  it("the 5 v1.4.11 Desk articles are present with their real titles and dates", () => {
    const bySlug = new Map(newsSitemapArticles().map(a => [a.slug, a]));
    expect(bySlug.get("kumkum-chikitha-national-archery-finals-shillong-2026")).toEqual(
      item("kumkum-chikitha-national-archery-finals-shillong-2026", "Kumkum and Chikitha reach National archery finals in Shillong", "2026-11-15"),
    );
    expect(bySlug.get("sayan-ghosh-4-28-karnataka-smat-2026")).toEqual(
      item("sayan-ghosh-4-28-karnataka-smat-2026", "Sayan Ghosh takes 4 for 28 days after father's death as Bengal lose to Karnataka", "2026-11-14"),
    );
    expect(bySlug.get("chanmari-beat-dempo-stoppage-time-winner-ifl-2026")).toEqual(
      item("chanmari-beat-dempo-stoppage-time-winner-ifl-2026", "Chanmari beat Dempo 2-1 with stoppage-time winner", "2026-11-15"),
    );
    expect(bySlug.get("india-u20-women-bronze-asia-rugby-sevens-2026")).toEqual(
      item("india-u20-women-bronze-asia-rugby-sevens-2026", "India U20 women beat Sri Lanka 27-0 to take rugby bronze", "2026-11-15"),
    );
    expect(bySlug.get("india-pakistan-saff-championship-final-preview-2026")).toEqual(
      item("india-pakistan-saff-championship-final-preview-2026", "India face Pakistan in SAFF Championship final on Tuesday", "2026-11-16"),
    );
  });

  it("at noon 16 Nov 2026 the recent list is exactly the 39 articles dated 9–16 Nov", () => {
    const got = recentNewsItems(newsSitemapArticles(), [], NOW);
    expect(got).toHaveLength(39); // v1.4.112: window 2 days → 7 days, capped at today — the old pin was 70 articles dated 14 Nov–9 Dec (no upper bound, so the 7/9 Dec previews and the 25 Nov stories were in even though NOW is noon 16 Nov); the new list is the 39 articles dated 9–16 Nov.
    expect(got.map(a => a.slug)).toEqual([
      "india-pakistan-saff-championship-final-preview-2026",
      "mahimkar-double-crown-maharashtra-open-badminton-2026",
      "patidar-135-madhya-pradesh-smat-round-2-2026",
      "chanmari-beat-dempo-stoppage-time-winner-ifl-2026",
      "india-u20-women-bronze-asia-rugby-sevens-2026",
      "kumkum-chikitha-national-archery-finals-shillong-2026",
      "lakshya-sen-wins-kumamoto-masters-title-2026",
      "atiqa-mir-fia-girls-on-track-rising-stars-2026",
      "augustine-boby-beats-shetty-0032-fmsci-round-2-coimbatore",
      "india-beat-bhutan-saff-championship-final-2026",
      "india-beat-pakistan-u19-asia-cup-final-2026",
      "jasmine-shekar-wins-wpgt-jaipur-second-title-2026",
      "lakshya-sen-kumamoto-masters-final-2026",
      "pratibha-kandara-gursehaj-sandhu-indian-round-golds-shillong",
      "sayan-ghosh-4-28-karnataka-smat-2026",
      "six-indians-advance-ibsf-world-snooker-championships-indore",
      "syed-mushtaq-ali-trophy-opening-day-2026",
      "assam-sahana-begum-krishna-das-para-swimming-medals-bhopal",
      "bhullar-wins-phoenix-invitational-hyderabad-playoff",
      "east-bengal-beat-gokulam-kerala-iwl-opener-fazila",
      "henry-six-wickets-new-zealand-244-run-win-cricket",
      "india-dakar-youth-olympics-2026-10-medals",
      "india-issf-world-championships-2026-13-medals-three-olympic-quotas",
      "india-to-miss-sultan-azlan-shah-cup-2026-hockey",
      "ladakh-marathon-siachen-ultra-180km-announced",
      "national-para-swimming-championships-bhopal-racing-begins",
      "priyansh-parneet-top-compound-qualification-national-archery",
      "senior-national-archery-championships-shillong-compound-events",
      "shillong-lajong-beat-sreenidi-deccan-2-1-ifl",
      "womens-under-23-t20-trophy-2026-squads-named-cricket",
      "india-boxing-golden-double-dakar-youth-olympics",
      "india-lose-5-0-new-zealand-football-friendly-auckland",
      "rishabh-pant-cleared-joins-india-test-squad-new-zealand-cricket",
      "saptak-talwar-lone-indian-dp-world-tour-2027",
      "india-womens-hockey-squad-asian-champions-trophy-bhopal-2026",
      "manu-bhaker-esha-singh-divya-25m-pistol-team-gold-issf-worlds",
      "rain-washes-out-third-odi-hamilton-cricket",
      "linette-beats-tjen-chennai-open-singles-final",
      "monduro-6-0-flags-off-tawang-25-riders",
    ]);
    // Newest first, and within a day alphabetical (the sort's tiebreak).
    expect(got[0].date).toBe("2026-11-16");
    expect(got[2].date).toBe("2026-11-16");
    expect(got.slice(0, 3).every(a => a.date === "2026-11-16")).toBe(true);
    expect(got.slice(3, 7).every(a => a.date === "2026-11-15")).toBe(true);
    expect(got.slice(7, 17).every(a => a.date === "2026-11-14")).toBe(true);
    expect(got.slice(17, 30).every(a => a.date === "2026-11-13")).toBe(true);
    expect(got.slice(30, 33).every(a => a.date === "2026-11-12")).toBe(true);
    expect(got.slice(33, 34).every(a => a.date === "2026-11-11")).toBe(true);
    expect(got.slice(34, 37).every(a => a.date === "2026-11-10")).toBe(true);
    expect(got.slice(37).every(a => a.date === "2026-11-09")).toBe(true);
    // Nothing dated after today is in, however new the seed is.
    expect(got.every(a => a.date <= "2026-11-16")).toBe(true);
  });
});

describe("v1.4.25 — news-sitemap XML", () => {
  it("emits loc, publication_date and title per item, under the news namespace", () => {
    const xml = buildNewsSitemapXml([
      item("india-pakistan-saff-championship-final-preview-2026", "India face Pakistan in SAFF Championship final on Tuesday", "2026-11-16"),
      item("sayan-ghosh-4-28-karnataka-smat-2026", "Sayan Ghosh takes 4 for 28 days after father's death as Bengal lose to Karnataka", "2026-11-14"),
    ]);
    expect(xml).toContain('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"');
    expect(xml).toContain("<loc>https://themomentumindia.com/news/india-pakistan-saff-championship-final-preview-2026</loc>");
    expect(xml).toContain("<news:publication_date>2026-11-16T00:00:00.000Z</news:publication_date>");
    expect(xml).toContain("<news:publication_date>2026-11-14T00:00:00.000Z</news:publication_date>");
    expect(xml).toContain("<news:title>India face Pakistan in SAFF Championship final on Tuesday</news:title>");
    expect(xml).toContain("<news:name>The Momentum India</news:name>");
    expect(xml).toContain("<news:language>en</news:language>");
    expect((xml.match(/<url>/g) ?? []).length).toBe(2);
  });

  it("escapes XML characters in titles", () => {
    const xml = buildNewsSitemapXml([item("x", "A & B <C> \"quoted\"", "2026-11-16")]);
    expect(xml).toContain("<news:title>A &amp; B &lt;C&gt; &quot;quoted&quot;</news:title>");
    expect(xml).not.toContain("A & B");
  });

  it("an empty list is still a valid, empty news sitemap (not an error)", () => {
    const xml = buildNewsSitemapXml([]);
    expect(xml).toContain("<urlset");
    expect(xml).not.toContain("<url>");
  });
});
