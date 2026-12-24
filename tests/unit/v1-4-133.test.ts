/**
 * v1.4.133 — on v1.4.132. The /events filter drawer's SPORTS filter is
 * rebuilt as a scannable row list (Aman's 8-point spec, 27 Nov 2026):
 *
 * 1. Search box at the top, placeholder "Search 82 sports" (computed
 *    from the live vocabulary — Aman wrote "40" but the directory has
 *    82 sports; 40 matches no subset).
 * 2. Popular row first: Cricket 30, Athletics 29, Chess 20, Football
 *    18, Badminton 13 — Aman's five, in count order. (Running, 17, is
 *    5th by count but is NOT in his list; it sits in the Main list.)
 * 3. The rest as a 2-column grid of rows: checkbox left, name, count
 *    right-aligned — at desktop AND mobile.
 * 4. Grouping: A–Z WITH LETTER DIVIDERS (sticky). Category grouping
 *    (Team / Racquet / Combat / Mind / Water / Strength) was offered
 *    and deliberately not chosen — 82 sports do not sort cleanly into
 *    those six, and a wrong grouping is worse than none.
 * 5. Selected state: gold-filled row with a checkmark; an "N selected"
 *    summary with a clear (×) above the list.
 * 6. Apply button reads "Show N events" with the live filtered count.
 * 7. Zero-count sports (facet count 0 under other filters) stay
 *    visible but greyed out, never hidden.
 * 8. The 27 count-1 sports collapse under "Other sports · 27" at the
 *    bottom; search matches and selected count-1 sports stay visible.
 *
 * The old letter-badge chip tiles are GONE (asserted, not silently
 * deleted). Nothing else on the page changes: no hero, grid, map,
 * Insights, "The years, counted", data or other filters.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { REGISTRATION_OVERRIDE_SEED } from "../../server/registration-overrides";
import {
  buildHubVocabulary,
  emptyHubFilters,
  hubSportFacetCounts,
  hubSportNameMatches,
  hubSportRankPages,
  type HubEvent,
  type DirectoryPageEvent,
} from "@/components/events/events-hub-model";
import { buildHubPageEvents } from "@/pages/events";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
const md5 = (rel: string) =>
  crypto.createHash("md5").update(fs.readFileSync(path.resolve(ROOT, rel))).digest("hex");
const TODAY = "2026-11-26";

/** The real 389-event directory, as the live endpoint serves it. */
function loadRealHubEvents(): HubEvent[] {
  const rows2026 = JSON.parse(read("server/data/verified-events-2026.json")) as Record<string, unknown>[];
  const rows2027 = JSON.parse(read("server/data/verified-events-2027.json")) as Record<string, unknown>[];
  const overrides = new Map(REGISTRATION_OVERRIDE_SEED.map((o) => [o.event_id, o]));
  const directory = [...rows2026, ...rows2027].map((row) => {
    const override = overrides.get(String(row.event_id));
    return {
      ...row,
      effective_registration_deadline:
        override?.deadline ?? (row.registration_deadline as string | null) ?? null,
    } as unknown as DirectoryPageEvent;
  });
  return buildHubPageEvents(directory, TODAY);
}

function hubEvent(partial: Partial<HubEvent> & { name: string }): HubEvent {
  return {
    id: partial.id ?? partial.name,
    name: partial.name,
    sport: partial.sport ?? "Cricket",
    city: partial.city ?? "Mumbai",
    state: partial.state ?? "Maharashtra",
    gender: partial.gender ?? "Men",
    status: partial.status ?? "Upcoming",
    registration: partial.registration ?? "Not published",
    month: partial.month ?? "November",
    date: partial.date ?? "26 November 2026",
    start: partial.start ?? null,
    end: partial.end ?? null,
    type: partial.type ?? "National championship",
    deadline: partial.deadline ?? null,
    competition_level: partial.competition_level ?? null,
    age_category: partial.age_category ?? null,
    organizer: partial.organizer ?? null,
    latitude: partial.latitude ?? null,
    longitude: partial.longitude ?? null,
    country: partial.country ?? null,
  };
}

describe("v1.4.133 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.133 header in history (v1.4.135 is now on top)", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.133 (on v1.4.132)");
    expect(notes).toContain("# PATCH NOTES — v1.4.132 (on v1.4.131)");
    expect(notes).toContain("# PATCH NOTES — v1.4.131 (on v1.4.130)");
    expect(notes).toContain("# PATCH NOTES — v1.4.130 (on v1.4.129)");
    expect(notes.split("\n").length).toBeGreaterThan(8200);
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
    expect(notes).toContain("25871c2ee91e6cbe1e058ad48e7784e2");
    expect(notes).toContain("98cc64a7391c62b659f0f4d6c4c7fed9");
  });
});

describe("v1.4.133 — the Popular-5 / Main-50 / Other-27 partition is GONE (v1.4.135 carousel)", () => {
  const model = read("client/src/components/events/events-hub-model.ts");
  const page = read("client/src/pages/events.tsx");

  it("the partition helpers and the curated Popular five no longer exist", () => {
    // The model keeps a doc comment naming the deleted helpers (accurate
    // history), so assert the exports are gone, not the bare names.
    expect(model).not.toContain("export function hubSportFilterSections");
    expect(model).not.toContain("export function hubSportLetterGroups");
    expect(model).not.toContain("HUB_POPULAR_SPORTS =");
    expect(page).not.toContain("hubSportFilterSections(sportCounts)");
    expect(page).not.toContain("hubSportLetterGroups");
  });

  it("the carousel helper pages the same 86 sports 8 at a time, count order", () => {
    const counts = new Map<string, number>();
    for (const e of loadRealHubEvents()) {
      counts.set(e.sport, (counts.get(e.sport) ?? 0) + 1);
    }
    const pages = hubSportRankPages(counts);
    expect(pages).toHaveLength(11);
    expect(pages.flat()).toHaveLength(86);
    expect(pages[0].map((r) => `${r.name} ${r.count}`)).toEqual([
      "Athletics 124", // v4.0.12
      "Running 43", // v4.0.12
      "Cricket 30",
      "Chess 20",
      "Football 18",
      "Cycling 16",
      "Kabaddi 16",
      "Badminton 13",
    ]);
    expect(pages[10]).toHaveLength(6);
  });
});

describe("v1.4.133 — letter groups are gone; name search stays", () => {
  it("no A–Z letter divider markup or styles remain", () => {
    const page = read("client/src/pages/events.tsx");
    const css = read("client/src/pages/events-hub.css");
    expect(page).not.toContain("hub-sport-letter");
    expect(page).not.toContain("hubSportLetterGroups");
    expect(css).not.toContain(".eh-sport-letter");
    expect(css).not.toContain(".eh-sport-lettergroup");
  });

  it("name search is a case-insensitive substring match; empty matches all", () => {
    expect(hubSportNameMatches("Cricket", "crick")).toBe(true);
    expect(hubSportNameMatches("Cricket", "CRICK")).toBe(true);
    expect(hubSportNameMatches("Ball Badminton", "badminton")).toBe(true);
    expect(hubSportNameMatches("Cricket", "foot")).toBe(false);
    expect(hubSportNameMatches("Cricket", "")).toBe(true);
    expect(hubSportNameMatches("Cricket", "   ")).toBe(true);
  });
});

describe("v1.4.133 — facet counts (a sport narrowed to 0 greys out)", () => {
  it("facet counts exclude the sport dimension: toggling a sport never zeroes the others", () => {
    const events = [
      hubEvent({ name: "e1", sport: "Cricket", state: "Maharashtra" }),
      hubEvent({ name: "e2", sport: "Football", state: "Maharashtra" }),
      hubEvent({ name: "e3", sport: "Chess", state: "Karnataka" }),
    ];
    const filters = { ...emptyHubFilters(), sport: ["Cricket"], state: ["Maharashtra"] };
    const counts = hubSportFacetCounts(events, filters, TODAY);
    // Sport is excluded from the facet set, so Cricket still reads 1
    // (its Maharashtra event) and Football reads 1 too.
    expect(counts.get("Cricket")).toBe(1);
    expect(counts.get("Football")).toBe(1);
    expect(counts.get("Chess") ?? 0).toBe(0);
  });

  it("another filter can zero a sport's facet count (greyed, not hidden)", () => {
    const events = [
      hubEvent({ name: "e1", sport: "Cricket", state: "Maharashtra" }),
      hubEvent({ name: "e2", sport: "Football", state: "Maharashtra" }),
      hubEvent({ name: "e3", sport: "Chess", state: "Karnataka" }),
    ];
    const filters = { ...emptyHubFilters(), state: ["Karnataka"] };
    const counts = hubSportFacetCounts(events, filters, TODAY);
    expect(counts.get("Chess")).toBe(1);
    expect(counts.get("Cricket") ?? 0).toBe(0);
    expect(counts.get("Football") ?? 0).toBe(0);
    // The zero-count rows stay in the vocabulary — the page greys them
    // out instead of removing them.
    const vocab = buildHubVocabulary(events);
    expect(vocab.sports).toContain("Cricket");
    expect(vocab.sports).toContain("Football");
  });
});

describe("v1.4.133 — the chip tiles are gone; the row list is in", () => {
  const page = read("client/src/pages/events.tsx");
  const css = read("client/src/pages/events-hub.css");

  it("no chip tile markup or styles remain", () => {
    expect(page).not.toContain("eh-sport-tile");
    expect(page).not.toContain("eh-tile-badge");
    expect(page).not.toContain("eh-tile-name");
    expect(page).not.toContain("eh-tile-count");
    expect(page).not.toContain("vocab.sports.map");
    expect(css).not.toContain(".eh-sport-tile");
    expect(css).not.toContain(".eh-tile-badge");
    expect(css).not.toContain(".eh-tile-name");
    expect(css).not.toContain(".eh-tile-count");
  });

  it("the sports filter renders the search box, rows and carousel — no letter dividers, no Other section", () => {
    expect(page).toContain("hub-sport-search");
    // Placeholder is computed from the live vocabulary (82 sports),
    // never hardcoded — Aman wrote "40" but the directory has 82.
    expect(page).toContain("Search ${vocab.sports.length} sports");
    expect(page).toContain("hubSportRankPages(sportCounts)");
    expect(page).toContain("hub-sport-carousel");
    expect(page).toContain("hub-sport-more");
    expect(page).toContain("hub-sport-back");
    expect(page).toContain("hub-sport-page-indicator");
    expect(page).toContain("hub-sport-row");
    expect(page).not.toContain("hub-sport-letter");
    expect(page).not.toContain("hub-sport-other-toggle");
    expect(page).not.toContain("Other sports ·");
    expect(page).toContain("hub-sport-selected-summary");
    expect(page).toContain("hub-sport-clear");
    expect(page).toContain("eh-sport-zero");
    expect(page).toContain("eh-sport-selected");
  });

  it("the Apply button shows the live draft count (mobile only; desktop applies instantly)", () => {
    expect(page).not.toContain("Apply filters");
    expect(page).toContain("Show {draftFilteredCount}");
    expect(page).toContain('data-testid="hub-apply"');
    expect(page).toContain("{!isDesktop && (");
  });
});
