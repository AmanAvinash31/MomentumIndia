/**
 * v1.4.130 — (a) the 89 staged Wikimedia sport images wired into the
 * events page (every event card + the detail modal show their sport's
 * photo, deterministic per event), with the full credits list on the
 * Sources page and one small footer note; (b) "The years, counted"
 * (EventsInsights) restored below the Insights strip, restyled dark.
 *
 * Figures are asserted against the LIVE values Aman screenshotted on
 * 26 Nov 2026 — monthly 2026 bars, top states, top sports, verification
 * 356/33, season 280/97/12, reconciliation 371/348/342 — computed from
 * the real 389-event directory, never hardcoded in the component.
 * v1.4.131 moved the date-driven figures (monthly 374, season 280/99/10,
 * reconciliation 374/348/344, new top-10 tails); the pinned values below
 * are the post-131 figures, each traceable to one of the 11 date changes.
 *
 * The loader mirrors the live pipeline exactly, because the seed JSONs
 * alone do NOT reproduce the live figures: the import scripts
 * (scripts/import-verified-events-2026.ts / -2027.ts) uppercase
 * date_status/date_precision (DAY→EXACT, UNKNOWN→TBA, "Start date
 * only…"→TBA) and fill the documented no-date windows, and the
 * directory endpoint (server/routes-events.ts listVerified) returns
 * rows ORDER BY start_date, event_name — that order breaks the
 * Basketball/Boxing 9–9 tie (Basketball 10th, as screenshotted) and
 * the Madhya Pradesh/Gujarat 13–13 tie (Madhya Pradesh 9th, Gujarat
 * 10th, as screenshotted).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { REGISTRATION_OVERRIDE_SEED } from "../../server/registration-overrides";
import {
  hubEventSportImage,
  hubSportImages,
  type DirectoryPageEvent,
  type HubEvent,
} from "@/components/events/events-hub-model";
import { insightsNumbers, liveStatus } from "@shared/events-directory";
import { buildHubPageEvents as buildPageEvents } from "@/pages/events";
import eventSportImageCredits from "@/data/event-sport-image-credits.json";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const TODAY = "2026-11-26";

/** Documented no-date windows from the import scripts. v1.4.131 dated
 *  v-324 (30 Dec 2026-3 Jan 2027, Dehradun) and v-387 (14-25 Jul 2027,
 *  Mississauga), so their entries are gone; the remaining six still
 *  have no published dates. */
const NO_DATE_WINDOWS: Record<string, { start: string; end: string; precision: string }> = {
  "v-322": { start: "2026-12-01", end: "2027-01-31", precision: "TBA" },
  "v-384": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
  "v-385": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
  "v-386": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
  "v-388": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
  "v-389": { start: "2027-01-01", end: "2027-12-31", precision: "TBA" },
};

/**
 * One seed row as the live API serves it: import-script normalisation
 * (case, DAY/UNKNOWN, "Start date only…"→TBA, missing-date windows).
 * Only the fields insightsNumbers / liveStatus / the hub model read
 * are normalised; the rest pass through untouched.
 */
function normaliseForLive(row: Record<string, unknown>): Record<string, unknown> {
  const e: Record<string, unknown> = { ...row };
  let precision = String(e.date_precision ?? "EXACT").toUpperCase();
  if (precision === "DAY") precision = "EXACT";
  if (precision === "UNKNOWN") precision = "TBA";
  if (!["EXACT", "APPROXIMATE", "MONTH", "TBA"].includes(precision)) precision = "EXACT";
  e.date_precision = precision;
  let dateStatus = String(e.date_status ?? "CONFIRMED").toUpperCase();
  if (dateStatus.startsWith("START DATE ONLY")) dateStatus = "TBA";
  if (!["CONFIRMED", "TENTATIVE", "TBA"].includes(dateStatus)) dateStatus = "CONFIRMED";
  e.date_status = dateStatus;
  let start = (e.start_date as string | null) ?? null;
  let end = (e.end_date as string | null) ?? null;
  if (start && !end) end = start;
  if (end && !start) start = end;
  if (!start || !end) {
    const w = NO_DATE_WINDOWS[String(e.event_id)];
    if (!w) {
      // v4.0.5: a dateless TBA record (v-322, postponed v-315)
      // stores NULL dates, exactly as the 2026 import maps it.
      if (precision !== "TBA") {
        throw new Error(`${e.event_id} has no dates and no documented window`);
      }
      start = null;
      end = null;
    } else {
      start = w.start;
      end = w.end;
      e.date_precision = w.precision;
    }
  }
  e.start_date = start;
  e.end_date = end;
  const statusRaw = String(e.event_status ?? "upcoming").toLowerCase();
  if (statusRaw === "tba") {
    e.event_status = "UPCOMING";
    e.date_status = "TBA";
  } else if (statusRaw === "completed") e.event_status = "COMPLETED";
  else if (statusRaw === "ongoing") e.event_status = "ONGOING";
  else if (statusRaw === "postponed") e.event_status = "POSTPONED";
  else if (statusRaw === "cancelled") e.event_status = "CANCELLED";
  else e.event_status = "UPCOMING";
  e.verification_status = String(e.verification_status ?? "").toUpperCase();
  return e;
}

/** The real 389-event directory, as the live endpoint serves it. */
function loadLiveDirectory(): DirectoryPageEvent[] {
  const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as Record<string, unknown>[];
  const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as Record<string, unknown>[];
  const overrides = new Map(REGISTRATION_OVERRIDE_SEED.map((o) => [o.event_id, o]));
  const directory = [...rows2026, ...rows2027]
    .map(normaliseForLive)
    .map((row) => {
      const override = overrides.get(String(row.event_id));
      return {
        ...row,
        effective_registration_deadline:
          override?.deadline ?? (row.registration_deadline as string | null) ?? null,
      } as unknown as DirectoryPageEvent;
    })
    // listVerified(): ORDER BY start_date ASC, event_name ASC.
    .sort((a, b) =>
      a.start_date < b.start_date
        ? -1
        : a.start_date > b.start_date
          ? 1
          : a.event_name < b.event_name
            ? -1
            : a.event_name > b.event_name
              ? 1
              : 0,
    );
  return directory;
}

function loadLiveHubEvents(): HubEvent[] {
  return buildPageEvents(loadLiveDirectory(), TODAY);
}

describe("v1.4.130 — every directory sport has a photo", () => {
  const IMG_DIR = path.join(ROOT, "client/public/img");

  it("82 of the 86 directory sports resolve to a real image file", () => {
    const hubEvents = loadLiveHubEvents();
    expect(hubEvents).toHaveLength(566);
    const sports = [...new Set(hubEvents.map((e) => e.sport))].sort();
    expect(sports).toHaveLength(86);
    const covered = sports.filter((sport) => hubEventSportImage(sport, "v-001") !== null);
    expect(covered).toHaveLength(82);
    for (const sport of covered) {
      const img = hubEventSportImage(sport, "v-001");
      expect(img, sport).not.toBeNull();
      expect(fs.existsSync(path.join(IMG_DIR, path.basename(img as string)))).toBe(true);
    }
  });

  it("the graphic fallback is reached only for the 4 v1.4.146 fold sports (no photos researched in this patch)", () => {
    const fallbackSports = ["Korfball", "Roll Ball", "Soft Tennis", "Wheelchair Rugby"];
    for (const sport of fallbackSports) {
      expect(hubEventSportImage(sport, "v-001"), sport).toBeNull();
    }
    const fallbackEvents = loadLiveHubEvents().filter((e) => fallbackSports.includes(e.sport));
    expect(fallbackEvents).toHaveLength(13);
    for (const e of fallbackEvents) {
      expect(hubEventSportImage(e.sport, e.id), `${e.id} ${e.sport}`).toBeNull();
    }
    for (const e of loadLiveHubEvents().filter((e) => !fallbackSports.includes(e.sport))) {
      expect(hubEventSportImage(e.sport, e.id), `${e.id} ${e.sport}`).not.toBeNull();
    }
  });

  it("the manifest's 89 files are all present in the shipped image library", () => {
    const credits = (eventSportImageCredits as { credits: { file: string }[] }).credits;
    expect(credits).toHaveLength(89);
    const files = new Set(credits.map((c) => c.file));
    expect(files.size).toBe(89);
    for (const file of files) {
      const p = path.join(ROOT, "client/public", file.slice(1));
      expect(fs.existsSync(p), file).toBe(true);
      expect(fs.statSync(p).size, file).toBeGreaterThan(0);
    }
  });

  it("the shipped images are byte-identical to the staged files (when staged files are present)", () => {
    const stagedDir = path.resolve(ROOT, "..", "event-sport-images", "img");
    if (!fs.existsSync(stagedDir)) {
      // The staged research dir is not part of the repo; the check runs
      // wherever it is present (this workspace) and is skipped elsewhere.
      return;
    }
    const credits = (eventSportImageCredits as { credits: { file: string }[] }).credits;
    let checked = 0;
    for (const c of credits) {
      const staged = path.join(stagedDir, path.basename(c.file));
      const shipped = path.join(ROOT, "client/public", c.file.slice(1));
      expect(fs.existsSync(staged), c.file).toBe(true);
      const a = fs.readFileSync(staged);
      const b = fs.readFileSync(shipped);
      expect(crypto.createHash("md5").update(b).digest("hex"), c.file).toBe(
        crypto.createHash("md5").update(a).digest("hex"),
      );
      checked += 1;
    }
    expect(checked).toBe(89);
  });
});

describe("v1.4.130 — multi-image distribution is deterministic", () => {
  it("the same event always gets the same image; a sport's events spread across its images", () => {
    const hubEvents = loadLiveHubEvents();
    for (const e of hubEvents) {
      expect(hubEventSportImage(e.sport, e.id)).toBe(hubEventSportImage(e.sport, e.id));
    }
    // Football (18 events, 3 images) uses all three.
    const football = hubEvents.filter((e) => e.sport === "Football");
    expect(football.length).toBe(18);
    const footballImgs = new Set(football.map((e) => hubEventSportImage(e.sport, e.id)));
    expect(footballImgs).toEqual(
      new Set(["/img/football.webp", "/img/football-2.webp", "/img/football-3.webp"]),
    );
    // Every 3-image sport spreads across at least 2 images.
    for (const sport of [
      "Running",
      "Basketball",
      "Handball",
      "Multi-sport",
      "Table Tennis",
      "Netball",
      "Rugby",
      "Motorsport",
      "Volleyball",
      "Squash",
      "Judo",
      "Functional fitness",
    ]) {
      const imgs = new Set(
        hubEvents.filter((e) => e.sport === sport).map((e) => hubEventSportImage(e.sport, e.id)),
      );
      expect(imgs.size, sport).toBeGreaterThanOrEqual(2);
      expect([...imgs].every((i) => hubSportImages(sport).includes(i as string))).toBe(true);
    }
    // Single-image sports never vary.
    const yoga = hubEvents.filter((e) => e.sport === "Yoga");
    expect(yoga.length).toBe(1);
    expect(hubEventSportImage("Yoga", yoga[0].id)).toBe("/img/yoga.webp");
  });
});

describe("v1.4.130 — credits: Sources list + footer note, no per-card lines", () => {
  it("the credits JSON carries all 89 images with licence + author + file page", () => {
    const credits = (eventSportImageCredits as {
      credits: { sport: string; file: string; file_url: string; licence: string; author: string; also_covers?: string[] }[];
    }).credits;
    expect(credits).toHaveLength(89);
    const sportsCovered = new Set<string>();
    for (const c of credits) {
      expect(c.sport).toBeTruthy();
      expect(c.file).toMatch(/^\/img\/.*\.webp$/);
      expect(c.file_url).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(c.licence).toBeTruthy();
      expect(c.author).toBeTruthy();
      sportsCovered.add(c.sport);
      for (const extra of c.also_covers ?? []) sportsCovered.add(extra);
    }
    // 63 manifest sports + Kho-Kho + Canoeing and Kayaking via also_covers.
    expect(sportsCovered.size).toBe(65);
  });

  it("the Sources page renders the full event-sport credits list", () => {
    const page = read("client/src/pages/sources.tsx");
    expect(page).toContain("event-sport-image-credits.json");
    expect(page).toContain("Event Sport Photo Credits");
    expect(page).toContain("eventCreditsDek");
    expect(page).toContain("eventCredits.map");
  });

  it("the /events page carries one small footer note and no per-card credit", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("Event photos: Wikimedia Commons");
    expect(page).toContain('href="/about/sources"');
    expect(page).toContain("full photo credits");
    // The card renders the photo with no credit line.
    expect(page).not.toContain("photoCredit");
    expect(page).not.toContain("credit_line");
  });

  it("the detail modal shows the same per-event image as the card", () => {
    const modal = read("client/src/components/events/events-modal.tsx");
    expect(modal).toContain("hubEventSportImage(event.sport, event.event_id)");
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("hubEventSportImage(event.sport, event.id)");
  });
});

describe("v1.4.130 — 'The years, counted' computes the screenshotted figures", () => {
  const directory = loadLiveDirectory();
  const n = insightsNumbers(directory);

  it("monthly bars: 2026 + 2027, total 552 (5 pre-2026, 9 no fixed start; v4.0.8 v-347 dated)", () => {
    expect(n.years).toEqual([2026, 2027]);
    // v4.0.5 directory corrections (Dec 43, Jan 17, Sep 2027 8).
    expect(n.monthly.slice(0, 12)).toEqual([48, 52, 62, 36, 25, 26, 11, 38, 29, 42, 52, 44]); // v4.0.12 // v4.0.11: v-165 May 2026 -> Jul 2027 // v4.0.10
    expect(n.monthly.slice(12)).toEqual([23, 18, 7, 4, 3, 5, 3, 5, 10, 8, 0, 1]); // v4.0.12 // v4.0.11: v-165 Jul 2027 // v4.0.10 roll-forward // v4.0.8: v-358 Jan, v-347 Mar fixed
    expect(n.monthlyTotal).toBe(552); // v4.0.8: v-347 fixed start
    expect(n.pre2026Starts).toBe(5);
    expect(n.noFixedStart).toBe(9); // v4.0.8: v-347 MONTH fixed
  });

  it("state totals total 516 (50 nationwide) with the v1.4.146 top 10 (v4.0.12)", () => {
    expect(n.stateTotal).toBe(516); // v4.0.12 // v4.0.11: v-165 South Korea // v4.0.9: v-203
    expect(n.nationwide).toBe(50); // v4.0.12 // v4.0.11 // v4.0.9: v-203
    const topStates = [...n.stateTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    expect(topStates).toEqual([
      ["Karnataka", 55], // v4.0.12
      ["Maharashtra", 54], // v4.0.12
      ["Tamil Nadu", 44], // v4.0.12
      ["Uttar Pradesh", 34],
      ["Punjab", 29],
      ["Delhi", 28],
      ["Rajasthan", 24],
      ["Haryana", 22], // v4.0.5: v-298 Meghalaya -> Haryana
      ["Odisha", 21],
      ["Madhya Pradesh", 20],
    ]);
  });

  it("top sports: Athletics 124 leads (v4.0.12); Kabaddi before Cycling on the 16–16 tie, Hockey before Badminton on the 13–13 tie", () => {
    const sportCounts = new Map<string, number>();
    for (const e of directory) sportCounts.set(e.sport, (sportCounts.get(e.sport) ?? 0) + 1);
    const topSports = [...sportCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    expect(topSports).toEqual([
      ["Athletics", 124], // v4.0.12 // v4.0.10: v-034 Running
      ["Running", 43], // v4.0.12
      ["Cricket", 30],
      ["Chess", 20],
      ["Football", 18],
      ["Kabaddi", 16],
      ["Cycling", 16],
      ["Hockey", 13],
      ["Badminton", 13],
      ["Tennis", 11],
    ]);
  });

  it("verification 272/294 and season status 398 completed / 158 to come / 8 TBA / 2 postponed (v4.0.12)", () => {
    const crossVerified = directory.filter((e) => e.verification_status === "CROSS-VERIFIED").length;
    const confirmed = directory.filter((e) => e.verification_status === "CONFIRMED").length;
    // v1.4.141 re-tag (rubric: two independent sources AND an official URL).
    expect(crossVerified).toBe(272); // v4.0.12 // v4.0.11 downgrades // v4.0.7: v-561 downgraded
    expect(confirmed).toBe(294); // v4.0.12 // v4.0.11
    const completed = directory.filter((e) => liveStatus(e, TODAY) === "completed").length;
    const stillToCome = directory.filter((e) => {
      const s = liveStatus(e, TODAY);
      return s === "upcoming" || s === "ongoing";
    }).length;
    const tba = directory.filter((e) => liveStatus(e, TODAY) === "tba").length;
    expect(completed).toBe(398); // v4.0.12 // v4.0.11: v-165 // v4.0.10 roll-forward
    expect(stillToCome).toBe(158); // v4.0.12 // v4.0.11 // v4.0.10 roll-forward
    expect(tba).toBe(8); // v4.0.8: v-347 dated
  });

  it("heatmap totals 513 with the v1.4.146 top rows (v4.0.12)", () => {
    expect(n.heatmapTotal).toBe(513); // v4.0.12 // v4.0.11: v-165 // v4.0.9: v-203
    const heatStates = [...n.heatmap.entries()]
      .sort((a, b) => {
        const ta = a[1].reduce((x, y) => x + y, 0);
        const tb = b[1].reduce((x, y) => x + y, 0);
        return tb - ta || a[0].localeCompare(b[0]);
      })
      .slice(0, 10);
    expect(heatStates.map(([s, row]) => [s, row.reduce((x, y) => x + y, 0)])).toEqual([
      ["Karnataka", 55], // v4.0.12
      ["Maharashtra", 54], // v4.0.12
      ["Tamil Nadu", 44], // v4.0.12
      ["Uttar Pradesh", 34],
      ["Punjab", 29],
      ["Delhi", 26],
      ["Rajasthan", 24],
      ["Haryana", 21],
      ["Odisha", 21],
      ["Madhya Pradesh", 20],
    ]);
    // Maharashtra Jan–Jul 2026 now reads 6, 7, 2, 4, 2, 2, 1 (the
    // fold adds one Maharashtra event in each of Jan, Feb, May and Jun).
    const maharashtra = n.heatmap.get("Maharashtra")!;
    expect(maharashtra.slice(0, 7)).toEqual([6, 7, 1, 4, 2, 2, 1]); // v4.0.10: v-114 Mar 2026 -> Feb 2027
  });
});

describe("v1.4.130 — 'The years, counted' wiring + dark restyle", () => {
  it("the section sits below the Insights strip at the bottom of the page", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("<EventsInsights events={rawEvents} today={today} />");
    const insightsAt = page.indexOf('data-testid="hub-insights"');
    const yearsAt = page.indexOf("<EventsInsights events={rawEvents} today={today} />");
    const footAt = page.indexOf('className="eh-foot"');
    expect(insightsAt).toBeGreaterThan(-1);
    expect(yearsAt).toBeGreaterThan(insightsAt);
    expect(footAt).toBeGreaterThan(yearsAt);
  });

  it("the restored component keeps all four parts, the note, and the year toggle", () => {
    const comp = read("client/src/components/events/events-insights.tsx");
    expect(comp).toContain("The years, counted");
    expect(comp).toContain("2026–27 in numbers");
    expect(comp).toContain("Monthly bars total");
    expect(comp).toContain("Events by month");
    expect(comp).toContain("Top states &amp; UTs");
    expect(comp).toContain("Top sports");
    expect(comp).toContain("Verification");
    expect(comp).toContain("Season status");
    expect(comp).toContain("Heatmap — events by state and month");
    expect(comp).toContain("aria-label=\"Year\"");
    expect(comp).toContain("setMonthYear");
    expect(comp).toContain("insightsNumbers(events)");
    expect(comp).toContain("liveStatus(e, today)");
    expect(comp).toContain('data-testid="hub-years-counted"');
  });

  it("the restyle is dark (hub tokens) with plain-text names and no hub links", () => {
    const comp = read("client/src/components/events/events-insights.tsx");
    expect(comp).toContain("var(--eh-panel)");
    expect(comp).toContain("var(--eh-accent)");
    expect(comp).toContain("var(--eh-text)");
    expect(comp).toContain("var(--eh-muted)");
    expect(comp).not.toContain("var(--mi-");
    expect(comp).not.toContain("bg-white");
    expect(comp).not.toContain("focusedHubPath");
    expect(comp).not.toContain("hubSportOf");
    expect(comp).not.toContain("<Link");
    // State names stay plain text (v1.4.60 shelving, kept in v1.4.130).
    expect(comp).toContain("plain text");
  });
});

describe("v1.4.130 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.130 header and the full history (startsWith moved to v1-4-131)", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.130 (on v1.4.129)");
    expect(notes).toContain("# PATCH NOTES — v1.4.129 (on v1.4.128)");
    expect(notes).toContain("# PATCH NOTES — v1.4.128 (on v1.4.127)");
    expect(notes.split("\n").length).toBeGreaterThan(7499);
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
    expect(notes).toContain("hubEventSportImage");
    expect(notes).toContain("event-sport-image-credits");
    expect(notes).toContain("The years, counted");
    expect(notes).toContain("371");
  });
});
