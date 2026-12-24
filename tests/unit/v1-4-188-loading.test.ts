/**
 * v1.4.188 (item B) — hero loading gates.
 *
 * /events and /athletes rendered "0" hero counts before their fetches
 * resolved: hubHeroMeta([]) is {0,0,0} and athletesList is [] while the
 * directory is loading. The hero counters must show a skeleton while
 * loading and the exact loaded numbers once data resolves.
 *
 * These are source + model tests (no browser): they pin the gating
 * wiring in each page and the empty-input behaviour that made the
 * "0" flash possible. The rendered check (smoke copy + headless
 * browser) is the evidence that no "0" actually flashes.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { hubHeroMeta, type HubEvent } from "@/components/events/events-hub-model";

const root = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

const eventsSrc = read("client/src/pages/events.tsx");
const athletesSrc = read("client/src/pages/athletes.tsx");
const premiumSrc = read("client/src/components/premium.tsx");

describe("hubHeroMeta on an empty list (why the gate is needed)", () => {
  it("returns all zeros for [] — the exact values the hero used to flash", () => {
    expect(hubHeroMeta([])).toEqual({ total: 0, sports: 0, states: 0 });
  });

  it("returns the real counts once events resolve — the gate must not change loaded numbers", () => {
    const mk = (id: string, sport: string, state: string): HubEvent =>
      ({
        id,
        event_id: id,
        sport,
        state,
        country: "India",
      }) as unknown as HubEvent;
    const events = [
      mk("v-1", "Cricket", "Maharashtra"),
      mk("v-2", "Cricket", "Karnataka"),
      mk("v-3", "Hockey", "Maharashtra"),
    ];
    expect(hubHeroMeta(events)).toEqual({ total: 3, sports: 2, states: 2 });
  });
});

describe("/events hero gate (events.tsx)", () => {
  it("derives its loading signal from the directory useQuery isLoading", () => {
    expect(eventsSrc).toContain(
      "const { data: directoryData, isLoading: directoryLoading, isError: directoryError } = useQuery",
    );
  });

  it("gates the hero sub-line on directoryLoading — no count while loading", () => {
    // Loading branch drops the number; loaded branch keeps it verbatim.
    expect(eventsSrc).toContain("{directoryLoading ? (");
    expect(eventsSrc).toContain(
      "Discover {heroMeta.total} verified competitions across India",
    );
  });

  it("gates the hero meta line on directoryLoading with skeletons, keeping the loaded <b> numbers", () => {
    expect(eventsSrc).toContain('data-testid="hub-hero-meta"');
    expect(eventsSrc).toContain('aria-busy={directoryLoading || undefined}');
    expect(eventsSrc).toContain("<b>{heroMeta.total}</b> events");
    expect(eventsSrc).toContain("<b>{heroMeta.sports}</b> sports");
    expect(eventsSrc).toContain("<b>{heroMeta.states}</b> states");
    // The loading branch renders three skeleton spans and no <b> number.
    const heroIdx = eventsSrc.indexOf('data-testid="hub-hero-meta"');
    const heroBlock = eventsSrc.slice(heroIdx, heroIdx + 2200);
    expect(heroBlock).toContain('className="mi-skeleton"');
    expect(heroBlock).toContain("Loading event counts…");
    expect(heroBlock.match(/className="mi-skeleton"/g)?.length).toBe(3);
  });
});

describe("/athletes hero gate (athletes.tsx)", () => {
  it("uses the existing directory.status loading signal — no invented signal", () => {
    expect(athletesSrc).toContain(
      'const athletesLoading = directory.status === "loading";',
    );
  });

  it("gates the hero intro count on athletesLoading", () => {
    expect(athletesSrc).toContain(
      "{athletesLoading ? heroLoadingValue : athletesList.length} athletes and teams",
    );
  });

  it("gates every Stat-strip value on athletesLoading, and hides the 0-medal sub-line while loading", () => {
    expect(athletesSrc).toContain(
      'value={athletesLoading ? heroLoadingValue : totals.athletes}',
    );
    expect(athletesSrc).toContain(
      'value={athletesLoading ? heroLoadingValue : totals.sports}',
    );
    expect(athletesSrc).toContain(
      'value={athletesLoading ? heroLoadingValue : totals.medals}',
    );
    expect(athletesSrc).toContain(
      'value={athletesLoading ? heroLoadingValue : totals.featured}',
    );
    // Career-medals sub must not render "0 gold · 0 silver · 0 bronze" while loading.
    expect(athletesSrc).toContain(
      "sub={athletesLoading ? undefined : `${totals.gold} gold · ${totals.silver} silver · ${totals.bronze} bronze`}",
    );
  });

  it("gates the list-area results line on athletesLoading — no '0 results' flash above the skeleton grid", () => {
    // Merge fix (v1.4.188): the aria-live results span sat outside the
    // athletesLoading ternary and flashed "0 results" while loading.
    expect(athletesSrc).toContain(
      `{athletesLoading ? "Loading athletes…" : \`\${list.length} \${list.length === 1 ? "result" : "results"}\${featured.length > 0 ? \` · \${featured.length} featured\` : ""}\`}`,
    );
  });

  it("keeps the loaded numbers wired to the same live totals as before", () => {
    expect(athletesSrc).toContain("athletes: athletesList.length,");
    expect(athletesSrc).toContain("medals: split.G + split.S + split.B,");
  });
});

describe("no shared-component change", () => {
  it("Stat still takes a ReactNode value — the gate passes a skeleton element, the component is untouched", () => {
    expect(premiumSrc).toContain("value: ReactNode;");
    // The gate lives in the pages, not in premium.tsx.
    expect(premiumSrc).not.toContain("heroLoadingValue");
    expect(premiumSrc).not.toContain("athletesLoading");
    expect(premiumSrc).not.toContain("directoryLoading");
  });
});
