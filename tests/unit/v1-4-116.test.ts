/**
 * v1.4.116 tests — Lighthouse performance fixes (invisible only).
 *
 * 1. Images: right-sized WebP variants + srcset + lazy below the fold.
 *    Same verified photos, never a swap.
 * 2. Unused JS: recharts/radix/motion/leaflet stop shipping on every page.
 * 3. Layout shifts: directory skeleton mirrors the loaded structure;
 *    hero lead seeded from the server; privacy banner docked + gated on
 *    fonts.ready.
 * 4. LCP: per-route preloads (home crowd, /events stadium, /news first
 *    Desk card) + fetchpriority on the LCP imgs.
 * 5. Contrast: smallest shade adjustments that pass 4.5:1.
 * 6. Map a11y: Leaflet markers carry titles; no aria-hidden container.
 *
 * Served-HTML tests run against a throwaway database: DATA_DIR is
 * pointed at a fresh temp dir BEFORE any server module is imported
 * (dynamic imports), so the work tree's data.db is never touched
 * (the v1-4-54 / v1-4-113 pattern).
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-116-test-"));
process.env.DATA_DIR = tmpDir;

import { responsiveSrcSet, avatarSrcSet } from "../../client/src/lib/image-fit";
import { articleImage } from "../../client/src/data/index";
import { recentNewsItems, newsSitemapArticles } from "../../client/src/lib/seo";

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, "../..", p), "utf8");

/* WCAG contrast, so the fixed pairs are pinned by number, not by eye. */
function lum(hex: string): number {
  const h = hex.replace("#", "");
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const [r, g, b] = [0, 2, 4].map((i) => f(parseInt(h.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string): number {
  const [lo, hi] = [lum(a), lum(b)].sort((x, y) => x - y);
  return (hi + 0.05) / (lo + 0.05);
}

describe("v1.4.116 — responsive image variants (same photos, right-sized)", () => {
  it("the three flagged athlete photos have 400/800/1200 variants", () => {
    expect(responsiveSrcSet("/img/real-neeraj-chopra.webp")).toBe(
      "/img/real-neeraj-chopra-400.webp 400w, /img/real-neeraj-chopra-800.webp 800w, /img/real-neeraj-chopra-1200.webp 1200w",
    );
    expect(responsiveSrcSet("/img/real-mirabai-chanu.webp")).toContain("real-mirabai-chanu-800.webp 800w");
    expect(responsiveSrcSet("/img/real-vijay-kumar.webp")).toContain("real-vijay-kumar-1200.webp 1200w");
  });

  it("the flagged stock photos have card-size variants", () => {
    expect(responsiveSrcSet("/img/stadium.webp")).toContain("stadium-1200.webp 1200w");
    expect(responsiveSrcSet("/img/hockey.webp")).toContain("hockey-800.webp 800w");
    expect(responsiveSrcSet("/img/crowd.webp")).toContain("crowd-1200.webp 1200w");
    expect(responsiveSrcSet("/img/badminton-rally.webp")).toContain("badminton-rally-800.webp 800w");
    expect(responsiveSrcSet("/img/cricket.webp")).toBe(
      "/img/cricket-400.webp 400w, /img/cricket-800.webp 800w",
    );
  });

  it("a portrait original narrower than 400px has no card-size variant (the original is already small)", () => {
    expect(responsiveSrcSet("/img/real-abhay-singh.webp")).toBeUndefined();
    expect(responsiveSrcSet("/img/real-aman-sehrawat.webp")).toBeUndefined();
  });

  it("an unknown file has no srcset (callers keep the original as src)", () => {
    expect(responsiveSrcSet("/img/not-a-photo.webp")).toBeUndefined();
    expect(responsiveSrcSet(undefined)).toBeUndefined();
  });

  it("the legacy avatars get the 144w (2x) variant, and only that", () => {
    expect(avatarSrcSet("/img/real-neeraj-chopra.webp")).toBe("/img/real-neeraj-chopra-144.webp 144w");
    expect(avatarSrcSet("/img/real-mirabai-chanu.webp")).toBe("/img/real-mirabai-chanu-144.webp 144w");
    expect(avatarSrcSet("/img/real-nagoya-stadium.webp")).toBeUndefined();
  });

  it("every variant the map lists exists on disk and is non-empty", () => {
    for (const file of ["real-neeraj-chopra", "real-mirabai-chanu", "real-vijay-kumar"]) {
      for (const w of [144, 400, 800, 1200]) {
        const p = path.resolve(__dirname, "../../client/public/img", `${file}-${w}.webp`);
        expect(fs.existsSync(p), `${file}-${w}.webp exists`).toBe(true);
        expect(fs.statSync(p).size, `${file}-${w}.webp non-empty`).toBeGreaterThan(0);
      }
    }
    for (const file of ["stadium", "hockey", "crowd", "relay", "badminton-rally"]) {
      for (const w of [400, 800, 1200]) {
        const p = path.resolve(__dirname, "../../client/public/img", `${file}-${w}.webp`);
        expect(fs.existsSync(p), `${file}-${w}.webp exists`).toBe(true);
        expect(fs.statSync(p).size, `${file}-${w}.webp non-empty`).toBeGreaterThan(0);
      }
    }
  });

  it("the 800w athlete variant is far smaller than the original (the Lighthouse waste)", () => {
    const orig = fs.statSync(path.resolve(__dirname, "../../client/public/img/real-neeraj-chopra.webp")).size;
    const v800 = fs.statSync(path.resolve(__dirname, "../../client/public/img/real-neeraj-chopra-800.webp")).size;
    expect(orig).toBeGreaterThan(400_000);
    expect(v800).toBeLessThan(orig / 4);
  });
});

describe("v1.4.116 — images wired with srcset / lazy / fetchpriority", () => {
  it("the Img component uses the shared variant map (no two-entry local map)", () => {
    const src = read("client/src/components/site.tsx");
    expect(src).toContain("responsiveSrcSet(cleanSrc)");
    expect(src).not.toContain("RESPONSIVE_SRCSET");
  });

  it("news cards use srcset, lazy below the fold, high priority on the first (LCP) card", () => {
    const src = read("client/src/pages/news.tsx");
    // v1.4.189: the newsroom lead card is the LCP image (eager + high)
    // and the date-grouped list rows are lazy — the per-index ternary
    // form is gone, the eager/lazy split is not.
    expect(src).toContain("srcSet={responsiveSrcSet(");
    expect(src).toContain('loading="eager"');
    expect(src).toContain('fetchPriority="high"');
    expect(src).toContain('loading="lazy"');
  });

  it("the home hero background is the LCP: srcset + high fetch priority", () => {
    const src = read("client/src/components/home-f1.tsx");
    expect(src).toContain('srcSet={responsiveSrcSet("/img/crowd.webp")}');
    expect(src).toContain('fetchPriority="high"');
  });

  it("the events hero has no photo LCP: the hub hero is a gold-glow gradient headline, not the stadium image", () => {
    // v1.4.128: the redesign drops the stadium hero photo entirely —
    // the hero is the gradient headline + hero meta, so there is no
    // stadium LCP on /events any more and no fetchPriority image.
    const src = read("client/src/pages/events.tsx");
    expect(src).toContain("Find your next");
    expect(src).toContain("sporting moment.");
    expect(src).toContain("hubHeroMeta(hubEvents)");
    expect(src).not.toContain("/img/stadium.webp");
    expect(src).not.toContain("fetchPriority");
  });

  it("the athlete profile photo is the LCP: srcset + high fetch priority", () => {
    const src = read("client/src/components/athlete-profile.tsx");
    expect(src).toContain("srcSet={responsiveSrcSet(photo)}");
    expect(src).toContain('fetchPriority="high"');
  });

  it("the Golden Moments reel uses srcset + lazy", () => {
    const src = read("client/src/pages/home.tsx");
    expect(src).toContain("srcSet={responsiveSrcSet(srcA)}");
    expect(src).toContain("srcSet={responsiveSrcSet(srcB)}");
  });

  it("the follow-list featured photo uses srcset", () => {
    const src = read("client/src/components/events/events-follow-list.tsx");
    expect(src).toContain("srcSet={responsiveSrcSet(featuredPhoto(featured))}");
  });

  it("the legacy avatar injector uses the 144w variant + lazy", () => {
    const src = read("client/src/pages/legacy-hub.tsx");
    expect(src).toContain("avatarSrcSet(photo)");
    expect(src).toContain('img.loading = "lazy"');
  });

  it("the athletes index avatars use the 144w variant + lazy", () => {
    const src = read("client/src/pages/athletes.tsx");
    expect(src).toContain("srcSet={avatarSrcSet(photo)}");
    expect(src).toContain('loading="lazy"');
  });
});

describe("v1.4.116 — unused JS stops shipping on every page", () => {
  it("clsx + tailwind-merge are pinned to the entry chunk (they dragged recharts-vendor onto every page)", () => {
    const src = read("vite.config.ts");
    expect(src).toContain('id.includes("node_modules/clsx")');
    expect(src).toContain('id.includes("node_modules/tailwind-merge")');
    expect(src).toContain('return "index"');
  });

  it("the @radix-ui single-chunk grouping is gone (Rollup splits radix per usage)", () => {
    const src = read("vite.config.ts");
    expect(src).not.toContain("radix-vendor");
    expect(src).not.toContain('id.includes("node_modules/@radix-ui")');
  });

  it("react / react-dom / scheduler are pinned to the entry chunk (without this, Rollup parked React inside recharts-vendor and the jsx runtime inside motion-vendor, so the entry statically imported both vendor chunks on every page anyway)", () => {
    const src = read("vite.config.ts");
    expect(src).toContain('id.includes("node_modules/react/")');
    expect(src).toContain('id.includes("node_modules/react-dom/")');
    expect(src).toContain('id.includes("node_modules/scheduler/")');
  });

  it("the App shell no longer imports framer-motion or renders MotionConfig", () => {
    const src = read("client/src/App.tsx");
    // (The v1.4.116 comments in App.tsx name the library in prose;
    // pin the import / the rendered element, not the bare word.)
    expect(src).not.toMatch(/from\s+["']framer-motion["']/);
    expect(src).not.toMatch(/<MotionConfig/);
  });

  it("nation.tsx does not import framer-motion at all (its import was unused)", () => {
    // (Same: the v1.4.116 comment names the library in prose.)
    expect(read("client/src/pages/nation.tsx")).not.toMatch(/from\s+["']framer-motion["']/);
  });

  it("the MotionConfig now lives in rise.tsx (the only route that animates), with the lite-pref rule", () => {
    const src = read("client/src/pages/rise.tsx");
    expect(src).toContain("MotionConfig");
    expect(src).toContain('reducedMotion={lite ? "always" : "user"}');
  });

  it("home.tsx no longer statically imports Leaflet; it dynamic-imports it (and its CSS) in the map effect", () => {
    const src = read("client/src/pages/home.tsx");
    expect(src).not.toMatch(/^import L from "leaflet";$/m);
    expect(src).not.toMatch(/^import "leaflet\/dist\/leaflet\.css";$/m);
    expect(src).toContain('import("leaflet")');
    expect(src).toContain('import("leaflet/dist/leaflet.css")');
    expect(src).toContain('import type L from "leaflet"');
  });

  it("the stale hero-javelin preload is gone from the static shell", () => {
    expect(read("client/index.html")).not.toContain('href="/img/hero-javelin.webp"');
  });
});

describe("v1.4.116 — layout shifts", () => {
  it("the directory loading state mirrors the loaded structure (header, filter panel, sort row, grid, pager)", () => {
    const src = read("client/src/components/events/events-directory.tsx");
    const loading = src.slice(src.indexOf("if (loading)"), src.indexOf("const pageNumbers"));
    expect(loading).toContain("h-[44px]");
    expect(loading).toContain("rounded-[14px] border border-[#d8dfe8] bg-white p-[14px]");
    expect(loading).toContain("min-[900px]:grid-cols-[1.4fr_1.7fr_0.9fr_0.9fr_0.9fr_0.9fr]");
    expect(loading).toContain("h-56 rounded-[14px]");
    expect(loading).toContain("h-8 w-8 rounded-xl");
  });

  it("the hero reads the server-embedded next major as its first-render seed", () => {
    const src = read("client/src/pages/home.tsx");
    expect(src).toContain("__MI_HERO__");
    expect(src).toContain("events ?? (heroSeed ? [heroSeed] : undefined)");
  });

  it("the privacy banner docks to the bottom edge and gates on fonts.ready", () => {
    const src = read("client/src/components/cmp-banner.tsx");
    expect(src).toContain("fixed inset-x-0 bottom-0");
    expect(src).not.toContain("bottom-16 sm:bottom-6");
    expect(src).toContain("fonts");
    expect(src).toContain("setTimeout(show, 1500)");
  });
});

describe("v1.4.116 — contrast: the fixed pairs pass 4.5:1", () => {
  it("green pills: --mi-green-text on the soft green bg", () => {
    expect(ratio("#0B6B3A", "#E7F6E9")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("#15803d", "#E7F6E9")).toBeLessThan(4.5);
  });

  it("white text on the dark saffron stop", () => {
    expect(ratio("#ffffff", "#c2410c")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("#ffffff", "#e8590c")).toBeLessThan(4.5);
    expect(ratio("#ffffff", "#9a3412")).toBeGreaterThanOrEqual(4.5);
  });

  it("footer toggle: #f97316 on the dark footer bg", () => {
    expect(ratio("#f97316", "#2b2031")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("#c2410c", "#2b2031")).toBeLessThan(4.5);
  });

  it("navy page: saffron, paper and muted on #081226", () => {
    expect(ratio("#f26a1b", "#081226")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("#fbf8f3", "#081226")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("#a7b3c9", "#081226")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("#0f172a", "#081226")).toBeLessThan(4.5);
    expect(ratio("#c2410c", "#081226")).toBeLessThan(4.5);
  });

  it("the Follow button's unfollowed state passes now", () => {
    expect(ratio("#ffffff", "#c2410c")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("#ffffff", "#ff6712")).toBeLessThan(4.5);
    expect(ratio("#ffffff", "#12805c")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("v1.4.116 — contrast: the fixes are in the code", () => {
  it("green pills use --mi-green-text, not --mi-green-ui", () => {
    const src = read("client/src/components/events/events-ev-card.tsx");
    expect(src).toContain("text-[var(--mi-green-text)]");
    expect(src).not.toContain("text-[var(--mi-green-ui)]");
  });

  it("text-bearing saffron surfaces use --mi-saffron-text", () => {
    for (const [file, needle] of [
      ["client/src/components/events/events-map.tsx", "bg-[var(--mi-saffron-text)] text-white"],
      ["client/src/components/events/events-category-grid.tsx", 'bg-[var(--mi-saffron-text)] text-white'],
      ["client/src/components/events/events-switcher.tsx", 'bg-[var(--mi-saffron-text)] text-white'],
    ] as const) {
      expect(read(file), file).toContain(needle);
    }
    expect(read("client/src/components/events/events-map.tsx")).toContain("bg-[var(--mi-saffron-text)] text-white border-[var(--mi-saffron-text)]");
  });

  it("the restored insights year toggle uses the dark-theme contrast-safe pair (v1.4.130)", () => {
    // The v1.4.116 fix was --mi-saffron-text under white text on a LIGHT
    // card. The v1.4.130 dark restyle puts the toggle on a DARK card, so
    // the selected toggle is the gold accent with DARK text instead —
    // #e8a83e under #171717, higher contrast than the old pair, and the
    // light-theme --mi-saffron-text rule must not leak onto the dark card.
    const src = read("client/src/components/events/events-insights.tsx");
    expect(src).toContain('bg-[var(--eh-accent)] text-[#171717]');
    expect(src).not.toContain("var(--mi-saffron-text)");
  });

  it("the chip count spans use solid white on the active chip", () => {
    const src = read("client/src/components/events/events-category-grid.tsx");
    expect(src).not.toContain('"text-white/85"');
    expect(src).toContain('"text-white"');
  });

  it("the state-explorer count text uses the darker saffron twin (bars keep their colours)", () => {
    const src = read("client/src/components/events/events-state-explorer.tsx");
    expect(src).toContain("BAR_TEXT_COLORS");
    expect(src).toContain('"var(--mi-saffron-text)"');
    expect(src).toContain("style={{ color: textColor }}");
  });

  it("the map pins' text-bearing cores use --mi-saffron-text", () => {
    const src = read("client/src/index.css");
    expect(src).toContain(".pv-pin-next3 .pv-pin-core { position: absolute; inset: 11px; border-radius: var(--mi-radius-pill); background: var(--mi-saffron-text);");
    expect(src).toContain(".pv-pin-cluster { min-width: 34px; height: 34px; padding: 0 6px; border-radius: var(--mi-radius-pill); border: 2px solid var(--mi-surface); background: var(--mi-saffron-text);");
  });

  it("the hero sub-labels use solid white (not white/85) on the saffron/green buttons", () => {
    expect(read("client/src/pages/events.tsx")).not.toContain("leading-snug text-white/85");
  });

  it("the Follow button uses the dark saffron, not #ff6712", () => {
    const src = read("client/src/components/athlete-profile.tsx");
    expect(src).toContain('"bg-[#c2410c] text-white hover:bg-[#9a3412]"');
    // (One decorative use of #ff6712 remains: an aria-hidden 3px skew
    // bar with no text on it. Pin that no TEXT sits on #ff6712.)
    expect(src).not.toContain("bg-[#ff6712] text-white");
  });

  it("the dark newsletter toggle uses #f97316 (light keeps text-primary)", () => {
    const src = read("client/src/components/site.tsx");
    expect(src).toContain('border-[#f97316] bg-[#f97316]/15 text-[#f97316]');
  });

  it("the home navy scope fixes the v18 headings, kickers, notes and white-card titles", () => {
    const src = read("client/src/mi-home-v20.css");
    // Same-element scoping (no space): the root div carries BOTH
    // classes (home.tsx:1916), so the descendant form
    // ".mi-home-v20 .mi-home-v18" never matched and the kickers
    // stayed #c2410c on navy (3.6:1) in the first Lighthouse re-run.
    expect(src).toContain(".mi-home-v20.mi-home-v18 .pv-h2 { color: var(--f1-paper); }");
    expect(src).toContain(".mi-home-v20.mi-home-v18 .pv-kicker { color: var(--f1-saffron); }");
    expect(src).toContain(".mi-home-v20.mi-home-v18 .start-card h3 { color: var(--ink); }");
    expect(src).toContain(".mi-home-v20.mi-home-v18 .mi-cluster-card { color: var(--ink); }");
    expect(src).toContain("background: #c2410c; padding: 4px 10px; clip-path:");
    expect(src).not.toContain(".mi-home-v20 .mi-home-v18 .pv-kicker");
  });

  it("the map rank badge and cluster count use --mi-saffron-text (white on saffron-ui was 3.58:1)", () => {
    expect(read("client/src/components/events/events-map.tsx")).toContain('bg-[var(--mi-saffron-text)] px-2.5 py-1 text-xs font-bold text-white');
    expect(read("client/src/components/events/events-map.tsx")).toContain('background-color: var(--mi-saffron-text); color: #ffffff;');
  });

  it("text on the soft green uses --mi-green-text (green-ui was 4.48:1)", () => {
    expect(read("client/src/components/events/events-follow-list.tsx")).toContain('bg-[var(--mi-green-soft)] text-[var(--mi-green-text)]');
    expect(read("client/src/components/events/event-counters.tsx")).toContain('bg-[var(--mi-green-soft)] px-4 py-2 text-sm font-bold text-[var(--mi-green-text)]');
    expect(read("client/src/components/events/events-participate-list.tsx")).toContain('bg-[var(--mi-green-soft)] text-[var(--mi-green-text)]');
    // The Follow carousel's "On now" pill (follow-carousel.tsx) was
    // the last green-ui-on-soft-green instance the second Lighthouse
    // re-run caught (7 items, all this pill).
    expect(read("client/src/components/events/follow-carousel.tsx")).toContain('bg-[var(--mi-green-soft)] text-[var(--mi-green-text)]');
    expect(read("client/src/components/events/follow-carousel.tsx")).not.toContain('bg-[var(--mi-green-soft)] text-[var(--mi-green-ui)]');
  });
});

describe("v1.4.116 — map accessible names", () => {
  it("every /events marker passes a title (Next 3, On now, cluster pill, level pin)", () => {
    const src = read("client/src/components/events/events-map.tsx");
    expect(src).toContain("title: `Next up #${rank} — ${ev.event_name}, ${ev.city}`");
    expect(src).toContain("title: `On now — ${ev.event_name}, ${ev.city}`");
    expect(src).toContain("zIndexOffset: 500, title }");
    expect(src).toContain("title: `${ev.event_name} — ${ev.sport}, ${ev.city}`");
  });

  it("the home map container is not aria-hidden and its markers carry titles", () => {
    const src = read("client/src/pages/home.tsx");
    expect(src).not.toContain("aria-hidden={!leafletActive}");
    expect(src).toContain("title: markerTitle");
  });
});

/* ---------- served HTML (temp DB) ---------- */

let storage: typeof import("../../server/events-storage");
let seo: typeof import("../../server/seo");

const row = (over: Record<string, unknown> = {}) => ({
  event_id: "v-901",
  event_name: "Test Event",
  official_event_name: null,
  sport: "Athletics",
  discipline: null,
  sport_category: "Marathon & Endurance",
  event_type: null,
  competition_level: "National",
  gender_category: "Open",
  age_category: "Senior",
  para_sport: 0,
  international_or_domestic: "Domestic",
  start_date: "2026-11-15",
  end_date: "2026-11-15",
  date_precision: "EXACT",
  date_status: "CONFIRMED",
  country: "India",
  state_or_union_territory: "Maharashtra",
  city: "Pune",
  district: null,
  venue: null,
  venue_address: null,
  latitude: 18.5,
  longitude: 73.8,
  organizer: null,
  governing_federation: null,
  event_description: null,
  competition_format: null,
  registration_url: null,
  official_event_url: null,
  source_urls: "[]",
  verification_status: "CROSS-VERIFIED",
  last_verified_at: "2026-11-07T00:00:00.000Z",
  event_status: "UPCOMING",
  price_or_registration_fee: null,
  registration_deadline: null,
  follow_or_participate: "follow",
  recurring_event: 1,
  expected_participants: null,
  national_or_international_significance: null,
  data_completeness: 1.0,
  last_updated_at: "2026-11-07T00:00:00.000Z",
  ...over,
});

const TEMPLATE =
  "<html><head><title>Old</title></head><body><div id=\"root\"></div></body></html>";
const fakeReq = { get: () => "localhost:5000", protocol: "http" } as any;

/** IST today, the same rule the server uses for the hero seed. */
function todayIst(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}
function plusDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00+05:30");
  d.setDate(d.getDate() + n);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

beforeAll(async () => {
  storage = await import("../../server/events-storage");
  seo = await import("../../server/seo");
  const today = todayIst();
  // Ended before today (must never be the hero), the next major
  // (earliest start among the live ones), and a later event.
  storage.eventsStorage.upsert(row({ event_id: "v-901", event_name: "Ended Meet", city: "Pune", start_date: plusDays(today, -10), end_date: plusDays(today, -1) }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-902", event_name: "Next Major Meet", city: "Nagpur", start_date: plusDays(today, 1), end_date: plusDays(today, 5) }) as any);
  storage.eventsStorage.upsert(row({ event_id: "v-903", event_name: "Later Meet", city: "Mumbai", start_date: plusDays(today, 10), end_date: plusDays(today, 12) }) as any);
});

describe("v1.4.116 — served HTML: hero seed + LCP preloads", () => {
  it("the homepage shell embeds the next major (earliest live start), not the ended or later event", () => {
    const { html } = seo.renderPage(TEMPLATE, "/", fakeReq);
    const m = html.match(/window\.__MI_HERO__=(\{.*?\})<\/script>/);
    expect(m, "hero seed present").not.toBeNull();
    const hero = JSON.parse(m![1]);
    expect(hero.event_id).toBe("v-902");
    expect(hero.event_name).toBe("Next Major Meet");
    expect(hero.city).toBe("Nagpur");
    expect(hero.start_date).toBe(plusDays(todayIst(), 1));
    expect(hero.end_date).toBe(plusDays(todayIst(), 5));
  });

  it("the homepage preloads the crowd hero image with its srcset", () => {
    const { html } = seo.renderPage(TEMPLATE, "/", fakeReq);
    expect(html).toContain('rel="preload" as="image"');
    expect(html).toContain("/img/crowd-1200.webp");
    expect(html).toContain("/img/crowd-400.webp 400w, /img/crowd-800.webp 800w, /img/crowd-1200.webp 1200w");
  });

  it("/events preloads the stadium hero image with its srcset", () => {
    const { html } = seo.renderPage(TEMPLATE, "/events", fakeReq);
    expect(html).toContain("/img/stadium-1200.webp");
    expect(html).toContain("/img/stadium-400.webp 400w, /img/stadium-800.webp 800w, /img/stadium-1200.webp 1200w");
    expect(html).not.toContain("window.__MI_HERO__");
  });

  it("/news preloads the first Desk card's photo (the newest windowed article, via articleImage)", () => {
    const first = recentNewsItems(newsSitemapArticles(), [])[0];
    expect(first, "a windowed Desk article exists").toBeDefined();
    const img = articleImage({ slug: first!.slug, title: first!.title });
    const { html } = seo.renderPage(TEMPLATE, "/news", fakeReq);
    const m = html.match(/<link rel="preload" as="image" href="([^"]+)"[^>]*>/);
    expect(m, "news preload present").not.toBeNull();
    const srcset = responsiveSrcSet(img);
    if (srcset) {
      expect(m![1]).toBe(srcset.split(",").map((e) => e.trim().split(" ")[0]).pop());
      expect(html).toContain(`imagesrcset="${srcset}"`);
    } else {
      expect(m![1]).toBe(img);
    }
  });
});
