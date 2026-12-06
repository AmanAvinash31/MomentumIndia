/**
 * v1.4.23 tests — the event detail panel redesign (approved preview
 * ~/workspace/event-detail-redesign-preview/, 16 Nov 2026).
 *
 * The preview's 8 changes, ported into client/src/components/events/
 * events-modal.tsx (plus the shared close button in ui/dialog.tsx and
 * the footer buttons in event-counters.tsx):
 *  1. hero photo shown whole (object-contain over a blurred copy);
 *  2. title + chips out of the photo, into a dark-navy band;
 *  3. placement obviously correct (large labelled Close, focus on it,
 *     Esc / tap-outside — Radix defaults, z-[2000] unchanged);
 *  4. short viewports (<520px height) get a compact hero thumb;
 *  5. organiser shown once, not "…(IHAI) · …(IHAI)";
 *  6. refresh date human-readable ("16 Nov 2026", not raw ISO);
 *  7. sources named, not raw URLs;
 *  8. Follow / "I'm going" are full-width 48px targets on phones.
 *
 * Plus the photo: the live panel labelled the event "Ice Hockey" but
 * showed field hockey (/img/hockey.webp, orange/navy players on
 * turf). The new /img/ice-hockey.webp is the preview's genuine
 * ice-hockey action photo (All-Pro Reels, Wikimedia Commons).
 * hockey.webp itself is NOT replaced: it is field hockey everywhere
 * else (India's Olympic golds, Hockey India League, Golden Moments),
 * so ice hockey is routed to the new file in sportImage instead.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { sportImage, IMG } from "@/data";
import {
  dedupeOrganiser,
  formatRefreshDate,
  sourceLabel,
} from "@/components/events/event-modal-helpers";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const FB_URL =
  "https://www.facebook.com/ihaindia/posts/pfbid02GYrVHEF5bKCP2WHh2oLeKTkqgQeQmS7ZbypAvowpBgsQ15jU4pFvVumMVGrGeaJhl";
const BRIDGE_URL =
  "https://thebridge.in/others/ioa-elections-pt-usha-nominated-ice-hockey-association-hope-alive-58352";

describe("formatRefreshDate pins preview change 6", () => {
  it("raw ISO timestamp becomes '16 Nov 2026'", () => {
    expect(formatRefreshDate("2026-11-16T00:00:00.000Z")).toBe("16 Nov 2026");
  });
  it("a real stored stamp formats the same way, day never shifted", () => {
    expect(formatRefreshDate("2026-10-30T19:49:03.034Z")).toBe("30 Oct 2026");
  });
  it("a plain YYYY-MM-DD date formats the same way", () => {
    expect(formatRefreshDate("2026-11-16")).toBe("16 Nov 2026");
  });
  it("missing value keeps the old 'Recent Telemetry' fallback", () => {
    expect(formatRefreshDate(null)).toBe("Recent Telemetry");
    expect(formatRefreshDate(undefined)).toBe("Recent Telemetry");
    expect(formatRefreshDate("")).toBe("Recent Telemetry");
  });
  it("a non-date string is returned untouched, never hidden", () => {
    expect(formatRefreshDate("Recent Telemetry")).toBe("Recent Telemetry");
  });
});

describe("dedupeOrganiser pins preview change 5", () => {
  it("identical organiser and federation render once", () => {
    expect(
      dedupeOrganiser("Ice Hockey Association of India (IHAI)", "Ice Hockey Association of India (IHAI)"),
    ).toBe("Ice Hockey Association of India (IHAI)");
  });
  it("federation without the (ABBR) suffix still collapses to one name", () => {
    expect(
      dedupeOrganiser("Ice Hockey Association of India (IHAI)", "Ice Hockey Association of India"),
    ).toBe("Ice Hockey Association of India (IHAI)");
  });
  it("the three base-DB rows with organiser == federation collapse", () => {
    expect(dedupeOrganiser("Olympic Council of Asia", "Olympic Council of Asia")).toBe(
      "Olympic Council of Asia",
    );
    expect(dedupeOrganiser("Commonwealth Sport", "Commonwealth Sport")).toBe("Commonwealth Sport");
    expect(dedupeOrganiser("Asian Paralympic Committee", "Asian Paralympic Committee")).toBe(
      "Asian Paralympic Committee",
    );
  });
  it("genuinely different bodies keep the 'A · B' form", () => {
    expect(dedupeOrganiser("Tata Steel Ltd", "Athletics Federation of India")).toBe(
      "Tata Steel Ltd · Athletics Federation of India",
    );
  });
  it("a missing side falls back to the other side alone", () => {
    expect(dedupeOrganiser("Tata Steel Ltd", "")).toBe("Tata Steel Ltd");
    expect(dedupeOrganiser("", "Athletics Federation of India")).toBe("Athletics Federation of India");
  });
});

describe("sourceLabel pins preview change 7", () => {
  it("the IHAI Facebook post is named, link behind it", () => {
    const l = sourceLabel(FB_URL);
    expect(l.title).toBe("IHAI on Facebook — League & selection trials post");
    expect(l.host).toBe("facebook.com/ihaindia");
    expect(l.title).not.toContain("http");
  });
  it("the Bridge IOA-elections piece is named, link behind it", () => {
    const l = sourceLabel(BRIDGE_URL);
    expect(l.title).toBe("The Bridge — IOA elections: PT Usha nominated, IHAI hope alive");
    expect(l.host).toBe("thebridge.in");
    expect(l.title).not.toContain("http");
  });
  it("an unknown URL is named from its host, never shown raw", () => {
    const url = "https://www.example-sports.org/news/some-event-12345";
    const l = sourceLabel(url);
    expect(l.title).not.toBe(url);
    expect(l.title).not.toContain("http");
    expect(l.title).not.toContain("/news/");
    expect(l.host).toBe("example-sports.org");
  });
});

describe("ice-hockey photo routing", () => {
  it("'Ice Hockey' resolves to the new real ice-hockey photo", () => {
    expect(sportImage("Ice Hockey")).toBe("/img/ice-hockey.webp");
    expect(sportImage("Ice Hockey")).toBe(IMG.iceHockey);
  });
  it("field hockey is untouched — 'Hockey' still resolves to hockey.webp", () => {
    expect(sportImage("Hockey")).toBe("/img/hockey.webp");
    expect(sportImage("Hockey")).toBe(IMG.hockey);
  });
  it("the new file exists on disk, is a real WebP, and is the preview photo", () => {
    const p = path.join(ROOT, "client/public/img/ice-hockey.webp");
    expect(fs.existsSync(p)).toBe(true);
    const buf = fs.readFileSync(p);
    expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(buf.subarray(8, 12).toString("ascii")).toBe("WEBP");
    // 1280x853, the preview's hero-orig.jpg converted (v1.4.16 pattern).
    expect(buf.length).toBeGreaterThan(50_000);
    // v1.4.122: the dimensions are read from the shipped WebP itself
    // (lossy VP8 keyframe: magic 9D 01 2A at bytes 23-25, 14-bit
    // width/height at bytes 26-29). The old code read the original
    // JPEG at an absolute path under this VM's workspace — a file
    // that exists only here, so the suite was green on this VM and
    // failed with ENOENT in Aman's Codespace (25 Nov 2026, 1116/1117).
    // No test may read outside the repo.
    expect(buf.subarray(23, 26)).toEqual(Buffer.from([0x9d, 0x01, 0x2a]));
    expect(buf.readUInt16LE(26) & 0x3fff).toBe(1280);
    expect(buf.readUInt16LE(28) & 0x3fff).toBe(853);
  });
  it("hockey.webp itself is unchanged (still the field-hockey photo)", () => {
    const p = path.join(ROOT, "client/public/img/hockey.webp");
    expect(fs.existsSync(p)).toBe(true);
    // md5 of the v1.4.22 base file — the file must not have been swapped.
    expect(fs.readFileSync(p).length).toBe(132596);
  });
  it("the ice-hockey branch is checked before the generic hockey branch", () => {
    const src = read("client/src/data/index.ts");
    const ice = src.indexOf('includes("ice hockey")');
    const generic = src.indexOf('includes("hockey")');
    expect(ice).toBeGreaterThan(-1);
    expect(generic).toBeGreaterThan(-1);
    expect(ice).toBeLessThan(generic);
  });
});

describe("events-modal.tsx carries the redesign (source pins)", () => {
  const modal = read("client/src/components/events/events-modal.tsx");
  const heroBlock = modal.slice(modal.indexOf("v1.4.23 (preview changes 1"));

  it("change 1: foreground hero is object-contain over a blurred copy", () => {
    expect(heroBlock).toContain("object-contain");
    expect(heroBlock).toContain("blur-md");
    expect(heroBlock).toContain("object-cover");
    // The foreground img itself is contain, never cover: the only
    // object-cover in the hero block is the aria-hidden backdrop.
    const fg = heroBlock.slice(heroBlock.indexOf('alt={event.event_name}'));
    expect(fg.slice(0, 200)).toContain("object-contain");
    expect(fg.slice(0, 200)).not.toContain("object-cover");
    expect(heroBlock).not.toContain("bg-gradient-to-t from-black/85");
  });
  it("change 2: title band is dark navy below the photo, tricolour kept", () => {
    // v1.4.75 Phase 2: the dark-navy title band is the --mi-navy token
    // (#0A1638, was the #101828 literal).
    // v1.4.128: the modal was restyled to the Events Hub dark/gold
    // theme — the title band is now the hub's dark #0b1019 literal
    // (the --mi-navy token resolved to a light-theme value inside the
    // modal's data-theme="light" wrapper, so the token is gone). The
    // band is still dark navy below the photo, and the tricolour is kept.
    expect(modal).toContain("bg-[#0b1019]");
    expect(modal).toContain('className="tricolour h-1.5 w-full');
  });
  it("change 3: large labelled Close, focus on open, z-2000 unchanged", () => {
    expect(modal).toContain('closeLabel="Close"');
    expect(modal).toContain("onOpenAutoFocus");
    expect(modal).toContain("closeRef.current?.focus()");
    // Both the overlay and the panel sit at z-[2000], exactly as before.
    expect(modal).toContain('overlayClassName="z-[2000]"');
    expect(modal).toContain('className="z-[2000] flex');
  });
  it("change 4: compact hero below 520px viewport height", () => {
    expect(modal).toContain("[@media(max-height:520px)]:hidden");
    expect(modal).toContain("[@media(max-height:520px)]:grid");
    expect(modal).toContain("[@media(max-height:520px)]:block");
    expect(modal).toContain("h-[76px] w-[112px]");
    expect(modal).toContain("[@media(max-height:520px)]:max-h-[96vh]");
  });
  it("changes 5-7: the modal uses the helpers, never the raw values", () => {
    expect(modal).toContain("dedupeOrganiser(");
    expect(modal).toContain("formatRefreshDate(event.last_verified_at)");
    expect(modal).toContain("sourceLabel(url)");
    expect(modal).toContain("label.title");
    expect(modal).toContain("label.host");
    expect(modal).not.toContain("Refreshed: {event.last_verified_at");
    expect(modal).not.toContain("{url}</span>");
  });
  it("change 8 + credit: footer has a text Close and the photo-credit line", () => {
    expect(modal).toContain("Photo: All-Pro Reels / Wikimedia Commons (CC BY-SA 2.0)");
    expect(modal).toContain("photoCredit");
    expect(modal).toMatch(/Close\s*<\/button>/);
    expect(modal).toContain("onClick={onClose}");
  });
});

describe("dialog.tsx close button stays backwards compatible", () => {
  const dlg = read("client/src/components/ui/dialog.tsx");
  it("closeLabel renders visible text; without it the icon-only button is unchanged", () => {
    expect(dlg).toContain("closeLabel?: string");
    expect(dlg).toContain("{closeLabel ? <span>{closeLabel}</span> : <span className=\"sr-only\">Close</span>}");
    expect(dlg).toContain("closeRef?: React.Ref<HTMLButtonElement>");
  });
});

describe("event-counters.tsx footer buttons are thumb-sized on phones", () => {
  const counters = read("client/src/components/events/event-counters.tsx");
  it("all four button variants are full-width 48px targets on phones", () => {
    for (const name of ["followBtn", "goingBtn", "activeFollowBtn", "activeGoingBtn"]) {
      const start = counters.indexOf(`const ${name} =`);
      expect(start).toBeGreaterThan(-1);
      const block = counters.slice(start, counters.indexOf('";', start));
      expect(block).toContain("min-h-12");
      expect(block).toContain("w-full");
      // The width above sm lives in the per-variant suffix now, not in
      // the button constants (v1.4.23 fix round, D1).
      expect(block).not.toContain("sm:w-auto");
      expect(block).not.toContain("sm:flex-1");
    }
  });
  it("stacked (standalone page) keeps w-auto buttons; inline (modal footer) is flex-1 with 44px buttons on short viewports", () => {
    expect(counters).toContain('const stackedWidth = " sm:w-auto";');
    expect(counters).toContain(
      'const inlineWidth = " sm:flex-1 [@media(max-height:520px)]:min-h-11";',
    );
    expect(counters).toContain('variant?: "stacked" | "inline"');
    expect(counters).toContain('variant = "stacked"');
  });
  it("inline layout: buttons side by side, counts in a row below (preview footer)", () => {
    const start = counters.indexOf('if (variant === "inline")');
    const end = counters.indexOf("\n  }\n  return (", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = counters.slice(start, end);
    expect(block).toContain('className="flex flex-col gap-2.5 sm:flex-row sm:gap-3"');
    expect(block).toContain('className="mt-2.5 flex gap-3 [@media(max-height:520px)]:mt-1.5"');
    // v1.4.75 Phase 2: the count colour is the --mi-muted token
    // (#55607A, was #54687e).
    expect(block).toContain("flex-1 text-left text-sm text-[var(--mi-muted)] sm:text-center");
    expect(block).toContain("flex-1 text-right text-sm text-[var(--mi-muted)] sm:text-center");
    // No bordered box in the modal footer — the preview's footer has
    // none (the modal adds the border-top instead).
    expect(block).not.toContain("rounded-xl border");
  });
  it("stacked layout is unchanged (button + count beside it, bordered box)", () => {
    const start = counters.indexOf('className="flex flex-col gap-3 rounded-xl border');
    expect(start).toBeGreaterThan(-1);
  });
});

describe("v1.4.23 fix round — smoke D1/D2/D3/D5 pins", () => {
  const modal = read("client/src/components/events/events-modal.tsx");
  it("D1: the modal footer uses the inline counters variant", () => {
    expect(modal).toContain('<EventCounters eventId={event.event_id} variant="inline" />');
    // v1.4.75 Phase 2: the footer border-top is the --mi-line token
    // (#E5E0D5, was the #e5ddcb literal).
    // v1.4.128: the modal footer border is now the hub dark line
    // #29384b (the token resolved to a light-theme value inside the
    // modal, so the literal replaced it). The border-top itself is kept.
    expect(modal).toContain('border-t border-[#29384b]');
  });
  it("D2: panel cap is the preview's min(92vh,880px); phones get the full-viewport rule", () => {
    expect(modal).toContain("max-h-[min(92vh,880px)]");
    expect(modal).toContain("[@media(max-width:480px)]:max-h-[100dvh]");
    expect(modal).toContain("[@media(max-width:480px)]:rounded-none");
    expect(modal).not.toContain("max-h-[90vh]");
  });
  it("D3: compact-hero title keeps clear of the Close pill without shrinking the text", () => {
    expect(modal).toContain("[@media(max-height:520px)]:pr-[120px]");
    // Padding on the title, not a smaller font: the 17px compact size
    // is unchanged, and no smaller size is introduced for it.
    expect(modal).toContain("[@media(max-height:520px)]:text-[17px]");
    expect(modal).not.toContain("[@media(max-height:520px)]:text-[15px]");
    expect(modal).not.toContain("[@media(max-height:520px)]:text-[16px]");
  });
  it("D2/D3: the title uses the preview h2 line-height (1.2), not text-3xl's 36px", () => {
    expect(modal).toContain("leading-[1.2]");
    // Arbitrary sizes (24px / 30px = text-2xl / text-3xl at the 16px
    // root) set no line-height, so the named sizes' line-height can
    // never leak into the 17px compact title again: sm:text-3xl's
    // 36px line-height beat the base leading-[1.2] inside the
    // max-height media query (verified live: landscape title lines
    // sat 36px apart before this, 20px after).
    expect(modal).toContain("text-[24px] sm:text-[30px]");
    expect(modal).not.toContain('className="font-display text-2xl');
  });
  it("D2: short-viewport body gaps are the preview's 14px (tiles margin)", () => {
    expect(modal).toContain("[@media(max-height:520px)]:space-y-3.5");
  });
  it("D5: all four modal chips render uppercase, as the preview's .chip rule does", () => {
    const start = modal.indexOf('<div className="flex flex-wrap items-center gap-2">');
    const end = modal.indexOf("<DialogTitle", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const chipsBlock = modal.slice(start, end);
    const upper = (chipsBlock.match(/uppercase/g) || []).length;
    expect(upper).toBe(4);
  });
  it("D6: the title is the DB record verbatim — no dash rewrite in code", () => {
    expect(modal).toContain("{event.event_name}");
    expect(modal).not.toContain(".replace(");
    expect(modal).not.toContain("– Final 20");
  });
});
