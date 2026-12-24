/**
 * v1.4.189 §E — design system (CTO/designer review, items 4–6) +
 * Follow India local system.
 *
 * Brand tokens as CSS custom properties; ten shared components
 * (StatusTag, SourceBadge, StatCard, SectionHeader, DirectoryCard,
 * FixtureCard, MedalBar, MethodologyDrawer, CorrectionCTA,
 * EmptyState); Follow India local-only storage (pick sports, follow
 * athletes, save events, export/clear) built on the existing
 * mi_followed_athletes key.
 *
 * Source-level assertions follow the house convention (node env, no
 * jsdom): component contracts are asserted on the exported props and
 * render branches. The Follow India store is exercised at runtime
 * against a stubbed localStorage.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const CSS = () => read("client/src/index.css");
const COMP = (name: string) => read(`client/src/components/${name}`);

const TEN = [
  "status-tag.tsx",
  "source-badge.tsx",
  "stat-card.tsx",
  "section-header.tsx",
  "directory-card.tsx",
  "fixture-card.tsx",
  "medal-bar.tsx",
  "methodology-drawer.tsx",
  "correction-cta.tsx",
  "empty-state.tsx",
];

describe("v1.4.189 §E1 — brand tokens", () => {
  it("defines the review's usable identity as custom properties", () => {
    const css = CSS();
    expect(css).toContain("--mi-brand-bg: var(--mi-paper)");
    expect(css).toContain("--mi-brand-primary: var(--mi-saffron)");
    expect(css).toContain("--mi-brand-accent: var(--mi-green)");
    expect(css).toContain("--mi-brand-text: #070A14");
    expect(css).toContain("--mi-brand-font-display: var(--font-serif)");
    expect(css).toContain("--mi-brand-font-body: var(--font-sans)");
    expect(css).toContain("--mi-brand-font-mono: var(--font-mono)");
  });

  it("aliases the already-correct canonical values (paper/saffron/green/fonts)", () => {
    const css = CSS();
    expect(css).toContain("--mi-paper: #FBF8F3");
    expect(css).toContain("--mi-saffron: #FF9933");
    expect(css).toContain("--mi-green: #138808");
    expect(css).toContain('--font-sans: "Satoshi"');
    expect(css).toContain('--font-serif: "Clash Display"');
    expect(css).toContain('--font-mono: "JetBrains Mono"');
  });

  it("does NOT re-point the canonical ink or any existing page background", () => {
    const css = CSS();
    expect(css).toContain("--mi-ink: #0F172A");
    expect(css).toContain("--mi-night: #0A0F1E");
    // The brand block must not touch the homepage / Games dark tones.
    expect(css).not.toMatch(/--mi-brand-bg:\s*#04091a/i);
    expect(css).not.toMatch(/--mi-brand-bg:\s*#070b17/i);
  });
});

describe("v1.4.189 §E2 — the ten shared components exist and are wired", () => {
  it("all ten files exist and export their component", () => {
    const expected: Record<string, string> = {
      "status-tag.tsx": "export function StatusTag",
      "source-badge.tsx": "export function SourceBadge",
      "stat-card.tsx": "export function StatCard",
      "section-header.tsx": "export function SectionHeader",
      "directory-card.tsx": "export function DirectoryCard",
      "fixture-card.tsx": "export function FixtureCard",
      "medal-bar.tsx": "export function MedalBar",
      "methodology-drawer.tsx": "export function MethodologyDrawer",
      "correction-cta.tsx": "export function CorrectionCTA",
      "empty-state.tsx": "export function EmptyState",
    };
    for (const f of TEN) expect(COMP(f)).toContain(expected[f]);
  });

  it("the barrel re-exports all ten plus the Follow India panel", () => {
    const barrel = COMP("design-system.ts");
    for (const name of [
      "StatusTag",
      "SourceBadge",
      "StatCard",
      "SectionHeader",
      "DirectoryCard",
      "FixtureCard",
      "MedalBar",
      "MethodologyDrawer",
      "CorrectionCTA",
      "EmptyState",
      "FollowIndiaPanel",
    ]) {
      expect(barrel).toContain(name);
    }
  });

  it("SectionHeader reuses the live SectionHead instead of duplicating it", () => {
    const src = COMP("section-header.tsx");
    expect(src).toContain('import { SectionHead } from "./site"');
    expect(src).toContain("<SectionHead");
  });

  it("StatusTag covers all five statuses and dots green only for live", () => {
    const src = COMP("status-tag.tsx");
    for (const s of ["live", "final", "reported", "verified", "provisional"]) {
      expect(src).toContain(`"${s}"`);
    }
    expect(src).toContain('status === "live"');
    expect(src).toContain("bg-[var(--mi-green-ui)]");
    // Verified uses a check mark, never a dot.
    expect(src).toContain("ShieldCheck");
    expect(src).not.toMatch(/status === "verified"[\s\S]{0,200}rounded-full bg-/);
  });

  it("CorrectionCTA links to the corrections route built in 185", () => {
    expect(COMP("correction-cta.tsx")).toContain('href="/about/corrections"');
  });

  it("MethodologyDrawer is built on the existing shadcn Drawer and ends in a CorrectionCTA", () => {
    const src = COMP("methodology-drawer.tsx");
    expect(src).toContain('@/components/ui/drawer');
    expect(src).toContain("<CorrectionCTA />");
    expect(src).toContain("Counting rules");
  });
});

describe("v1.4.189 §E3 — hierarchy rules, enforced in code", () => {
  it("StatCard requires a source or verified date (type-level union)", () => {
    const src = COMP("stat-card.tsx");
    expect(src).toContain("({ source: string; verifiedAt?: string } | { verifiedAt: string; source?: string })");
    expect(src).toContain("<SourceBadge");
  });

  it("FixtureCard and MedalBar carry the same source-or-verified requirement", () => {
    for (const f of ["fixture-card.tsx", "medal-bar.tsx"]) {
      expect(COMP(f)).toContain(
        "({ source: string; verifiedAt?: string } | { verifiedAt: string; source?: string })",
      );
      expect(COMP(f)).toContain("<SourceBadge");
    }
  });

  it("StatCard and DirectoryCard cap top-level facts at three (tuple type)", () => {
    for (const f of ["stat-card.tsx", "directory-card.tsx"]) {
      const src = COMP(f);
      expect(src).toContain("readonly [");
      expect(src).toContain("readonly [");
      // No fourth-fact tuple shape exists.
      expect(src).not.toMatch(/readonly \[[^\]]*,[^\]]*,[^\]]*,[^\]]*\]/);
    }
  });

  it("EmptyState never renders a count while loading", () => {
    const src = COMP("empty-state.tsx");
    const start = src.indexOf('if (state === "loading")');
    expect(start).toBeGreaterThan(-1);
    const end = src.indexOf("const Icon", start);
    const loadingBranch = src.slice(start, end);
    expect(loadingBranch).toContain("Loading");
    expect(loadingBranch).not.toContain("count");
    expect(loadingBranch).not.toContain("{0}");
    expect(loadingBranch).not.toContain(">0<");
    // The loading branch renders skeleton bars only — no numeric text.
    expect(loadingBranch).not.toMatch(/>\s*\d+\s*</);
  });

  it("StatCard and MedalBar loading states render skeletons, never a number", () => {
    for (const f of ["stat-card.tsx", "medal-bar.tsx"]) {
      const src = COMP(f);
      expect(src).toContain("animate-pulse");
      expect(src).toContain('aria-label="Loading"');
    }
  });

  it("no new design-system file labels a verified fact with the standalone AI token", () => {
    for (const f of [...TEN, "follow-india-panel.tsx"]) {
      expect(COMP(f)).not.toMatch(/\bAI\b/);
    }
  });

  it("error states use the destructive red, never saffron", () => {
    expect(COMP("empty-state.tsx")).toContain("text-[var(--mi-alert)]");
  });
});

describe("v1.4.189 §E4 — Follow India local system", () => {
  const store = new Map<string, string>();
  const stub = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  };

  beforeEach(() => {
    store.clear();
    (globalThis as any).window = { localStorage: stub };
  });

  afterEach(() => {
    delete (globalThis as any).window;
    store.clear();
  });

  it("reuses the existing mi_followed_athletes key (same key, same shape)", async () => {
    const lib = await import("@/lib/follow-india");
    expect(lib.FOLLOWED_ATHLETES_KEY).toBe("mi_followed_athletes");
    lib.toggleAthleteFollow("neeraj-chopra");
    expect(JSON.parse(store.get("mi_followed_athletes")!)).toEqual(["neeraj-chopra"]);
    expect(lib.isAthleteFollowed("neeraj-chopra")).toBe(true);
    lib.toggleAthleteFollow("neeraj-chopra");
    expect(lib.getFollowedAthletes()).toEqual([]);
  });

  it("picks sports, saves events, and round-trips them", async () => {
    const lib = await import("@/lib/follow-india");
    lib.toggleSportFollow("Hockey");
    lib.toggleSportFollow("Badminton");
    expect(lib.getFollowedSports()).toEqual(["Hockey", "Badminton"]);
    lib.saveEvent({ id: "v-390", label: "Test Event" });
    expect(lib.isEventSaved("v-390")).toBe(true);
    expect(lib.getSavedEvents()).toEqual([{ id: "v-390", label: "Test Event" }]);
    lib.toggleEventSaved({ id: "v-390", label: "Test Event" });
    expect(lib.getSavedEvents()).toEqual([]);
  });

  it("exports everything as one JSON object and clears only the three follow keys", async () => {
    const lib = await import("@/lib/follow-india");
    store.set("mi_visitor_id", "00000000-0000-4000-8000-000000000000");
    lib.toggleAthleteFollow("p-v-sindhu");
    lib.toggleSportFollow("Cricket");
    lib.saveEvent({ id: "v-391", label: "Saved Event" });
    const out = lib.exportFollowIndia();
    expect(out.version).toBe(1);
    expect(out.athletes).toEqual(["p-v-sindhu"]);
    expect(out.sports).toEqual(["Cricket"]);
    expect(out.events).toEqual([{ id: "v-391", label: "Saved Event" }]);
    expect(typeof out.exportedAt).toBe("string");
    const cleared = lib.clearFollowIndia();
    expect(cleared).toEqual({ athletes: 1, sports: 1, events: 1 });
    expect(store.has("mi_followed_athletes")).toBe(false);
    expect(store.has("mi_followed_sports")).toBe(false);
    expect(store.has("mi_saved_events")).toBe(false);
    // The visitor UUID is identity, not follow data — clearing leaves it alone.
    expect(store.get("mi_visitor_id")).toBe("00000000-0000-4000-8000-000000000000");
  });

  it("the panel labels the data as saved on this device and offers export + clear", () => {
    const src = COMP("follow-india-panel.tsx");
    expect(src).toContain("SAVED_ON_THIS_DEVICE");
    expect(src).toContain("Export my data (.json)");
    expect(src).toContain("Clear all");
    expect(src).not.toContain("fetch(");
    expect(src).not.toContain("/api/");
  });

  it("the Follow India lib makes no server calls", () => {
    const src = read("client/src/lib/follow-india.ts");
    expect(src).not.toContain("fetch(");
    expect(src).not.toContain("/api/");
    expect(src).toContain('SAVED_ON_THIS_DEVICE = "Saved on this device"');
  });
});
