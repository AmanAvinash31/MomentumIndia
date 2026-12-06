/**
 * v1.4.24 tests — port of the approved "People's Verdict" poll page
 * (~/workspace/polls-redesign/preview.html + plan.md + concept-note.md,
 * 16 Nov 2026) into the site as /polls.
 *
 * Pinned here:
 *  1. share maths — featured whole shares sum to 100; the LA28 poll's
 *     rounded whole shares sum to 101, so the page prints one decimal
 *     place and they sum to 100.0;
 *  2. real vs demo — the hero real-votes total is the two site polls
 *     only (543 + 494 = 1,037); demo totals are flagged and never in it;
 *  3. lifecycle — an event poll is open on its end date and closed the
 *     morning after; standing polls (featured, LA28) never close here;
 *  4. filters — the plan's mapping, plus the new Badminton / Hockey /
 *     Athletics filters; no card uses Multi-sport;
 *  5. exclusions — no poll on v-347 (National Games, dates TBA) or
 *     v-362 (FIFA Women's WC, India's qualification unverified);
 *  6. archive — 3 rows, verified event outcomes, DEMO fan results,
 *     rows 1–2 link to /medal-story, row 3 to /events/v-244, "Punjab";
 *  7. the render bug — Aman's HTML threw on first run because render()
 *     set .leading-label text on every option while only option 1 had
 *     that span, so Submit never enabled. The port renders a
 *     .leading-label span on EVERY option, declaratively, with no
 *     imperative querySelector render;
 *  8. wiring — /polls route, SEO entry (+ sitemap), Fan Zone link.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  ARCHIVE_ROWS,
  EVENT_POLLS,
  FEATURED_POLL,
  LA28_GRID_CARD,
  LA28_POLL,
  POLL_FILTERS,
  activePollCount,
  formatClosedDate,
  formatShareOneDecimal,
  isEventPollClosed,
  istToday,
  matchesFilter,
  realVotesTotal,
  shareOneDecimal,
  shareWhole,
} from "@/data/polls";
import { seoFor, sitemapEntries } from "@/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

/* Seed counts (server/dynamic-sync.ts syncFanInteractive): the page reads
   these live from /api/fan/polls — they are test fixtures here, never
   copied into the page as display values. */
const FEATURED_SEED = [182, 154, 97, 110]; // total 543
const LA28_SEED = [42, 118, 245, 89]; // total 494

const ist = (s: string) => new Date(`${s}T12:00:00+05:30`);

describe("share maths", () => {
  it("featured whole shares are 34/28/18/20 and sum to 100", () => {
    const total = FEATURED_SEED.reduce((a, b) => a + b, 0);
    expect(total).toBe(543);
    expect(FEATURED_SEED.map((c) => shareWhole(c, total))).toEqual([34, 28, 18, 20]);
    expect(FEATURED_SEED.reduce((a, c) => a + shareWhole(c, total), 0)).toBe(100);
  });

  it("LA28 whole shares sum to 101 — the rounding quirk the fix addresses", () => {
    const total = LA28_SEED.reduce((a, b) => a + b, 0);
    expect(total).toBe(494);
    expect(LA28_SEED.map((c) => shareWhole(c, total))).toEqual([9, 24, 50, 18]);
    expect(LA28_SEED.reduce((a, c) => a + shareWhole(c, total), 0)).toBe(101);
  });

  it("LA28 one-decimal shares are 8.5/23.9/49.6/18.0 and sum to 100.0", () => {
    const total = 494;
    expect(LA28_SEED.map((c) => shareOneDecimal(c, total))).toEqual([8.5, 23.9, 49.6, 18.0]);
    expect(LA28_SEED.map((c) => formatShareOneDecimal(c, total))).toEqual([
      "8.5",
      "23.9",
      "49.6",
      "18.0",
    ]);
    const sum = LA28_SEED.reduce((a, c) => a + shareOneDecimal(c, total), 0);
    expect(sum).toBeCloseTo(100.0, 10);
  });

  it("zero total shares are 0, never NaN", () => {
    expect(shareWhole(5, 0)).toBe(0);
    expect(shareOneDecimal(5, 0)).toBe(0);
    expect(formatShareOneDecimal(5, 0)).toBe("0.0");
  });
});

describe("real vs demo votes", () => {
  it("hero real-votes total is the two site polls only: 543 + 494 = 1,037", () => {
    expect(realVotesTotal(543, 494)).toBe(1037);
  });

  it("demo totals are flagged on every event poll and never in the real total", () => {
    expect(EVENT_POLLS.every((p) => p.isDemo === true)).toBe(true);
    const demoSum = EVENT_POLLS.reduce((a, p) => a + p.demoVotes, 0);
    expect(demoSum).toBe(186 + 214 + 158 + 203 + 341);
    expect(demoSum).toBe(1102);
    expect(realVotesTotal(543, 494)).not.toBe(1037 + demoSum);
  });

  it("active poll count is featured + LA28 + open event polls (7 at launch)", () => {
    expect(activePollCount(5)).toBe(7);
    expect(activePollCount(4)).toBe(6);
    expect(activePollCount(0)).toBe(2);
  });
});

describe("lifecycle — date-driven close (concept-note.md)", () => {
  it("an event poll is still open on its end date", () => {
    expect(isEventPollClosed("2026-11-28", ist("2026-11-28"))).toBe(false);
    expect(isEventPollClosed("2026-12-20", ist("2026-12-20"))).toBe(false);
  });

  it("an event poll is closed the morning after its end date", () => {
    expect(isEventPollClosed("2026-11-28", ist("2026-11-29"))).toBe(true);
    expect(isEventPollClosed("2026-12-20", ist("2026-12-21"))).toBe(true);
  });

  it("an event poll is open before it starts", () => {
    expect(isEventPollClosed("2026-11-28", ist("2026-11-16"))).toBe(false);
  });

  it("istToday reads the Asia/Kolkata date, not the sandbox clock", () => {
    // 2026-11-28 23:30 UTC is already 29 Nov in Kolkata.
    expect(istToday(new Date("2026-11-28T23:30:00Z"))).toBe("2026-11-29");
    expect(istToday(new Date("2026-11-28T12:00:00Z"))).toBe("2026-11-28");
  });

  // v1.4.72: splitEventPolls is deleted (no app caller — the live/archived
  // split is computed by the page from /api/fan/polls). The per-poll close
  // rule it relied on is still pinned via isEventPollClosed in this file.
  it("standing polls never enter the event lifecycle", () => {
    expect(EVENT_POLLS.some((p) => p.id === "la28-medals")).toBe(false);
    expect(EVENT_POLLS.some((p) => p.id === "featured")).toBe(false);
    expect(LA28_GRID_CARD.isDemo).toBe(false);
  });

  it("formatClosedDate prints '28 Nov 2026'", () => {
    expect(formatClosedDate("2026-11-28")).toBe("28 Nov 2026");
    expect(formatClosedDate("2027-02-07")).toBe("7 Feb 2027");
  });
});

describe("event poll content matches the verified directory", () => {
  it("the five event polls are exactly v-267, v-272, v-314, v-345, v-377", () => {
    expect(EVENT_POLLS.map((p) => p.eventId)).toEqual([
      "v-267",
      "v-272",
      "v-314",
      "v-345",
      "v-377",
    ]);
  });

  it("end dates match the verified-events directory (the close rule's source)", () => {
    const dir: Record<string, string> = {};
    for (const f of ["server/data/verified-events-2026.json", "server/data/verified-events-2027.json"]) {
      const data = JSON.parse(read(f));
      const events = Array.isArray(data) ? data : data.events;
      for (const e of events) dir[e.event_id] = e.end_date;
    }
    for (const p of EVENT_POLLS) {
      expect(dir[p.eventId], p.eventId).toBe(p.endDate);
    }
  });

  it("every event poll has four options, a close line and a demo total", () => {
    for (const p of EVENT_POLLS) {
      expect(p.options).toHaveLength(4);
      expect(p.closeLine).toMatch(/Closes when/);
      expect(p.demoVotes).toBeGreaterThan(0);
    }
  });

  it("no poll names a player, seed, draw or scoreline", () => {
    const text = EVENT_POLLS.map((p) => [p.question, ...p.options].join(" ")).join(" ");
    for (const name of ["Sindhu", "Sen", "Neeraj", "Manu", "Satwik", "Chirag"]) {
      expect(text).not.toContain(name);
    }
  });

  it("exclusions: no poll on v-347 (National Games, TBA) or v-362 (FIFA Women's WC)", () => {
    const ids = EVENT_POLLS.map((p) => p.eventId);
    expect(ids).not.toContain("v-347");
    expect(ids).not.toContain("v-362");
    // The ids appear in polls.ts only inside the EXCLUSIONS comment that
    // records why there is no poll on them — never as a poll's eventId.
    const src = read("client/src/data/polls.ts");
    expect(src).not.toMatch(/eventId: "v-34[7]"/);
    expect(src).not.toMatch(/eventId: "v-362"/);
  });
});

describe("filters (plan.md §3 + per-sport filters)", () => {
  it("filter list is All / Olympics / Cricket / Indian athletes / Badminton / Hockey / Athletics", () => {
    expect(POLL_FILTERS.map((f) => f.id)).toEqual([
      "All",
      "Olympics",
      "Cricket",
      "Athletes",
      "Badminton",
      "Hockey",
      "Athletics",
    ]);
    expect(POLL_FILTERS.some((f) => f.label === "Multi-sport")).toBe(false);
  });

  it("cards 1–4 are Indian athletes + their sport; card 5 Cricket; card 6 Olympics", () => {
    expect(EVENT_POLLS[0].filters).toEqual(["Athletes", "Hockey"]);
    expect(EVENT_POLLS[1].filters).toEqual(["Athletes", "Badminton"]);
    expect(EVENT_POLLS[2].filters).toEqual(["Athletes", "Athletics"]);
    expect(EVENT_POLLS[3].filters).toEqual(["Athletes", "Badminton"]);
    expect(EVENT_POLLS[4].filters).toEqual(["Cricket"]);
    expect(LA28_GRID_CARD.filters).toEqual(["Olympics"]);
  });

  it("Badminton shows Syed Modi + India Open only; Hockey shows the Women's ACT only", () => {
    const badminton = EVENT_POLLS.filter((p) => matchesFilter(p.filters, "Badminton"));
    expect(badminton.map((p) => p.eventId)).toEqual(["v-272", "v-345"]);
    expect(EVENT_POLLS.filter((p) => matchesFilter(p.filters, "Hockey")).map((p) => p.eventId)).toEqual(["v-267"]);
    expect(EVENT_POLLS.filter((p) => matchesFilter(p.filters, "Athletics")).map((p) => p.eventId)).toEqual(["v-314"]);
    expect(EVENT_POLLS.filter((p) => matchesFilter(p.filters, "Cricket")).map((p) => p.eventId)).toEqual(["v-377"]);
  });

  it("no card uses Multi-sport", () => {
    expect(EVENT_POLLS.every((p) => !p.filters.includes("Multi-sport" as never))).toBe(true);
  });
});

describe("archive rows (plan.md §4)", () => {
  it("three rows, in order: Asian Games, Asian Para Games, Men's ACT", () => {
    expect(ARCHIVE_ROWS.map((r) => r.id)).toEqual([
      "asian-games-2026",
      "asian-para-games-2026",
      "mens-act-2026",
    ]);
  });

  it("event results are the verified outcomes", () => {
    expect(ARCHIVE_ROWS[0].eventResult).toContain("85 medals — 21 gold, 27 silver, 37 bronze — 4th place");
    expect(ARCHIVE_ROWS[1].eventResult).toContain("114 medals — 30 gold, 35 silver, 49 bronze — 4th place, a record haul");
    expect(ARCHIVE_ROWS[2].eventResult).toContain("India beat Japan 4–1 in the final — 6th title, third in a row");
  });

  it("fan results are DEMO on every row", () => {
    for (const r of ARCHIVE_ROWS) {
      expect(r.fanResult).toContain("demo votes");
    }
    expect(ARCHIVE_ROWS[0].fanResult).toContain("'70–84 medals' led");
    expect(ARCHIVE_ROWS[1].fanResult).toContain("'100+ medals' led");
    expect(ARCHIVE_ROWS[2].fanResult).toContain("'Yes — champions' led");
  });

  it("rows 1–2 link to /medals (not in the directory); row 3 to the v-244 event", () => {
    expect(ARCHIVE_ROWS[0].href).toBe("/medals");
    expect(ARCHIVE_ROWS[1].href).toBe("/medals");
    expect(ARCHIVE_ROWS[2].href).toBe("/events/v-244");
    expect(ARCHIVE_ROWS[2].eventId).toBe("v-244");
  });

  it("row 3 says Punjab, not Jalandhar (the final was in Mohali)", () => {
    expect(ARCHIVE_ROWS[2].question).toContain("Punjab");
    expect(ARCHIVE_ROWS[2].question).not.toContain("Jalandhar");
  });

  it("closed dates are 4 Oct, 24 Oct and 5 Nov 2026", () => {
    expect(ARCHIVE_ROWS.map((r) => r.closedDate)).toEqual(["4 Oct 2026", "24 Oct 2026", "5 Nov 2026"]);
  });
});

describe("featured poll copy (plan.md §1)", () => {
  it("the fake countdown is gone — the standing-poll line names LA 2028, no date", () => {
    expect(FEATURED_POLL.closeLine).toContain("Standing poll — open until the LA 2028 Games begin");
    expect(FEATURED_POLL.closeLine).toContain("The Desk reviews it each quarter");
    expect(FEATURED_POLL.closeLine).not.toMatch(/\d{2}d \d{2}h|closes in/i);
  });

  it("the LA28 card prints no end date", () => {
    expect(LA28_POLL.closeLine).toBe("Standing poll — closes when the LA 2028 Games end.");
    // No end date printed (no month/day) — "2028" is the Games' name, not a date.
    expect(LA28_POLL.closeLine).not.toMatch(/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/);
  });

  it("questions are verbatim from the plan", () => {
    expect(FEATURED_POLL.question).toBe(
      "Which sport has the highest potential to produce India's next Olympic gold medallist?",
    );
    expect(LA28_POLL.question).toBe(
      "How many medals will India win at the Los Angeles 2028 Olympic Games?",
    );
  });
});

describe("the broken-render bug is absent (v1.4.24)", () => {
  it("every featured option renders its own .leading-label span", () => {
    const src = read("client/src/pages/polls.tsx");
    // The span lives inside the FEATURED_OPTION_LABELS map — one per option.
    expect(src).toContain('className="leading-label');
    // And it is rendered unconditionally (empty string when not leading),
    // not only on the leading option.
    expect(src).toContain('{isLeading ? "LEADING" : ""}');
  });

  it("no imperative querySelector render that could throw on a missing span", () => {
    const src = read("client/src/pages/polls.tsx");
    expect(src).not.toContain("querySelector('.leading-label')");
    expect(src).not.toContain('querySelector(".leading-label")');
    expect(src).not.toContain("querySelector('.pct')");
    expect(src).not.toContain("querySelector('.votes')");
  });

  it("the Submit vote button enables only once an option is selected", () => {
    const src = read("client/src/pages/polls.tsx");
    expect(src).toContain("disabled={selected < 0 || hasVoted");
  });

  it("a vote shows immediately: the cached GET (max-age=10) must not hide it", () => {
    const src = read("client/src/pages/polls.tsx");
    // Optimistic +1 on the chosen option until the fetched totals catch up.
    expect(src).toContain("voteBase");
    expect(src).toContain("featuredCountShown");
    expect(src).toContain("featuredTotalShown");
    expect(src).toContain("voteCountedInFetch");
  });

  it("the leading option reads orange like the preview (name + share), votes inline", () => {
    const src = read("client/src/pages/polls.tsx");
    // Preview mechanism: the button carries .leading, whose #ff9a65 colour
    // is inherited by the name and the share. Tailwind has no bare
    // .leading rule, so the port colours them explicitly.
    expect(src).toContain('isLeading && "text-[#ff9a65]"');
    expect(src).toContain("items-baseline gap-2");
  });

  it("the page reads real counts from the API — no hardcoded vote totals", () => {
    const src = read("client/src/pages/polls.tsx");
    for (const n of [182, 154, 110, 494, 543]) {
      // Word-boundary: "110deg" in a CSS gradient is not a vote total.
      expect(src).not.toMatch(new RegExp(`\\b${n}\\b`));
    }
    expect(src).toContain('"/api/fan/polls"');
    expect(src).toContain("`/api/fan/polls/${pollId}/vote`");
  });
});

describe("wiring — route, SEO, Fan Zone link", () => {
  it("/polls is a route in App.tsx", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/polls"');
    expect(app).toContain("PollsPage");
  });

  it("SEO entry: title, H1 and Fan Zone crumb; the page is in the sitemap", () => {
    const seo = seoFor("/polls");
    expect(seo.h1).toBe("The People's Verdict");
    expect(seo.title).toContain("People's Verdict");
    expect(seo.crumbs).toEqual([["Fan zone", "/fan-zone"]]);
    expect(sitemapEntries().some((e) => e.path === "/polls")).toBe(true);
  });

  it("the Fan Zone links to /polls and keeps its two real polls", () => {
    const fan = read("client/src/pages/fan.tsx");
    expect(fan).toContain('href="/polls"');
    expect(fan).toContain("The People");
    // CommunityPolls still fetches and votes through the same API.
    expect(fan).toContain('"/api/fan/polls"');
    expect(fan).toContain("`/api/fan/polls/${pollId}/vote`");
  });

  it("the page carries the preview's copy lines and DEMO labels", () => {
    const src = read("client/src/pages/polls.tsx");
    expect(src).toContain("Polls refresh from upcoming events — each live poll closes when its event ends.");
    expect(src).toContain("New polls go up before every big event and move to the archive when the event ends.");
    expect(src).toContain("Poll responses represent community opinion, not verified sporting predictions.");
    expect(src).toContain("Vote counts marked DEMO are illustrative.");
    expect(src).toContain("demo votes");
    expect(src).toContain("real votes");
  });
});
