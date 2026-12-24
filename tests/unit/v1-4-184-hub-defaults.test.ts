/**
 * v1.4.184 §9–§10 — the events hub defaults to Upcoming + Live, and
 * the empty state names the active filters and offers a reset.
 *
 * Defaults apply only when no saved state exists: the restore effect
 * in pages/events.tsx (URL params first, then the eh-hub-filters
 * localStorage key) still overwrites them, and clear-all still resets
 * to empty — those are pinned by source assertions here.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  defaultHubFilters,
  emptyHubFilters,
  hubStatusChipLabel,
} from "@/components/events/events-hub-model";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

describe("v1.4.184 — hub defaults are Upcoming + Live, and only when nothing is saved", () => {
  it("defaultHubFilters returns Upcoming + Live and nothing else", () => {
    const d = defaultHubFilters();
    expect(d.status).toEqual(["Upcoming", "Live"]);
    expect(d.lane).toEqual([]);
    expect(d.sport).toEqual([]);
    expect(d.state).toEqual([]);
    expect(d.city).toEqual([]);
    expect(d.registration).toEqual([]);
    expect(d.gender).toEqual([]);
    expect(d.type).toEqual([]);
    expect(d.month).toEqual([]);
    expect(d.level).toEqual([]);
    expect(d.cost).toEqual([]);
    expect(d.dateRange).toEqual([]);
    expect(d.international).toEqual([]);
    expect(d.when).toEqual([]);
  });

  it("emptyHubFilters is still empty — clear-all resets to empty, not to the defaults", () => {
    const e = emptyHubFilters();
    expect(e.status).toEqual([]);
    expect(e.lane).toEqual([]);
  });

  it("the default statuses display as Ongoing and Upcoming", () => {
    // "Live" displays as "Ongoing" (decided 27 Nov 2026). The chip
    // label itself is "Status" (hubFilterChips in pages/events.tsx
    // builds the chips from these displays).
    expect(hubStatusChipLabel("Live")).toBe("Ongoing");
    expect(hubStatusChipLabel("Upcoming")).toBe("Upcoming");
    expect(hubStatusChipLabel("Completed")).toBe("Completed");
  });
});

describe("v1.4.184 — the hub page applies the defaults only when nothing is saved", () => {
  it("initialises state from defaultHubFilters and restores saved state over it", () => {
    const events = read("client/src/pages/events.tsx");
    expect(events).toContain("useState<HubFilterState>(() => defaultHubFilters())");
    // Saved state still wins: URL params first, then localStorage.
    expect(events).toContain("hubFiltersFromParams(window.location.search");
    expect(events).toContain("localStorage.getItem(HUB_FILTERS_STORAGE_KEY)");
  });

  it("the empty state names the active filters and offers the reset", () => {
    const events = read("client/src/pages/events.tsx");
    expect(events).toContain('data-testid="hub-empty-summary"');
    expect(events).toContain("activeFilters={chips.map((c) => `${c.label}: ${c.display}`)}");
    expect(events).toContain("activeFilters?: string[]");
    expect(events).toContain("Active filters: {activeFilters.join(\" · \")}");
  });
});
