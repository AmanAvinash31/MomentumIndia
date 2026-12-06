import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { LEGACY_HUB_RUNTIME } from "../../client/src/pages/legacy-hub-runtime";

// v1.4.47: /legacy hero counts read 0 and the whole runtime-rendered page
// went blank on the second visit in one tab session. Root cause (diagnosed
// and reproduced on the v1.4.45 build): LegacyHub injects the preview's whole
// JavaScript as an inline <script>, and that script declared ~79 top-level
// const/let bindings (76 at v1.4.47; 79 from v1.4.84 — the mosaic/river
// port removed 7 functions and added 10 declarations), which live in the
// tab's shared global lexical environment. Navigating away and back re-appended the identical script and
// the browser rejected it at parse time ("Identifier 'spf' has already been
// declared"), so nothing in it ran — counts stayed 0, bars / athletes /
// near misses / drought cards / Defining Moments all stayed empty. A reload
// healed it (fresh global environment).
//
// Fix: the whole runtime string is wrapped in an IIFE, so its declarations
// are function-scoped and remounts run cleanly. The shared rAF loop also
// bails out when #pg is gone (after unmount), so the orphaned loop cannot
// throw on the detached host.
//
// What is pinned:
// - The exported runtime string is IIFE-wrapped, parses, and still holds
//   all 79 declarations (now function-scoped, not top-level). The count
//   moved 76 -> 79 in v1.4.84: the mosaic/river port removed barHTML,
//   bars, renderTop3, drRows, drPill, drCard, renderDrought (7) and
//   added let mosExpanded/mosSel/mosBP plus mosList, squarify, mosaic,
//   fitMosaicLabels, renderMosDetail, rvRows, rvValTxt, river,
//   rvDetailHTML (10).
// - The cross-remount mechanisms that must stay global are intact:
//   window.__lh* assignments and document.currentScript scoping.
// - The #pg guard is present in the shared rAF loop and the bare
//   $("#pg").style form is gone.
// - The hero totals source is untouched (edition-table totals
//   41/864/602/1,507, including the 4 unnamed bronzes).
// - The injection mechanism in legacy-hub.tsx is unchanged.
describe("v1.4.47 — /legacy counts-0 / page-blank fix (IIFE-wrapped runtime)", () => {
  const ROOT = path.resolve(__dirname, "../..");
  const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");
  const tsx = read("client/src/pages/legacy-hub.tsx");

  it("the runtime string is wrapped in an IIFE, so remounts cannot redeclare its bindings", () => {
    expect(LEGACY_HUB_RUNTIME.startsWith("(function(){")).toBe(true);
    expect(LEGACY_HUB_RUNTIME.endsWith("})();\n")).toBe(true);
    // The script still parses as a function body.
    expect(() => new Function(LEGACY_HUB_RUNTIME)).not.toThrow();
    // All 89 declarations survive the wrap — now function-scoped.
    // (79 at v1.4.47, +10 in v1.4.105: the Sport-wise Race state + its
    // nine functions — raceList, raceDecades, raceCum, raceFinalMax,
    // raceBtn, renderRace, raceStop, racePlay, setRace.)
    const decls = LEGACY_HUB_RUNTIME.match(/^(const|let|var|function)\s/mg) || [];
    expect(decls.length).toBe(89);
    expect(LEGACY_HUB_RUNTIME).toContain('let spf="all",allSp=false;');
    expect(LEGACY_HUB_RUNTIME).toContain("const D={");
    // No declaration can sit outside the IIFE: the string's first code
    // after the open is the data block, and the last code is the IIFE close.
    expect(LEGACY_HUB_RUNTIME.indexOf("const D=")).toBeGreaterThan("(function(){".length);
  });

  it("the cross-remount globals are intact: window.__lh* and document.currentScript", () => {
    // The Escape-key listener keeps one instance across remounts
    // (window.__lhKeyBound) while always calling the current mount's
    // hide() (window.__lhHide) — both assignments must still be global.
    for (const name of ["__lhHide", "__lhKeyBound", "__lhHideTip", "__lhCellNums", "__lhTipScroll", "__lhResizeBound"]) {
      expect(LEGACY_HUB_RUNTIME).toContain(`window.${name}`);
    }
    // $/$$ are still scoped to the script's host element.
    expect(LEGACY_HUB_RUNTIME).toContain("document.currentScript.parentNode");
  });

  it("the shared rAF loop bails out when #pg is gone (after unmount)", () => {
    // The guard returns without rescheduling, so the orphaned loop dies
    // silently instead of throwing on the detached host.
    expect(LEGACY_HUB_RUNTIME).toContain('const pg=$("#pg");if(!pg)return;');
    expect(LEGACY_HUB_RUNTIME).toContain("pg.style.width");
    // The bare form that threw "Cannot read properties of null (reading
    // 'style')" after unmount is gone — #pg is dereferenced once, via pg.
    expect(LEGACY_HUB_RUNTIME).not.toContain('$("#pg").style');
    expect(LEGACY_HUB_RUNTIME.match(/\$\("#pg"\)/g)?.length).toBe(1);
  });

  it("the hero totals source is untouched (edition-table totals 41/864/602/1,507)", () => {
    // Counts are written by the runtime's count-up from the edition
    // totals; the 4 unnamed bronzes sit in the edition totals, so the
    // hero reads 864/602 (not the roster's 863/599). No data changed.
    expect(LEGACY_HUB_RUNTIME).toContain('count($("#tot"),TT)');
    expect(LEGACY_HUB_RUNTIME).toContain('$("#tg").textContent=TG');
    expect(LEGACY_HUB_RUNTIME).toContain('$("#ts").textContent=TS');
    expect(LEGACY_HUB_RUNTIME).toContain('$("#tb").textContent=TB');
    expect(LEGACY_HUB_RUNTIME).toContain('"ED":{"oly"');
  });

  it("the injection mechanism in legacy-hub.tsx is unchanged", () => {
    expect(tsx).toContain("host.innerHTML = LEGACY_HUB_BODY;");
    expect(tsx).toContain('script.textContent = LEGACY_HUB_RUNTIME;');
    expect(tsx).toContain("host.appendChild(script);");
    expect(tsx).toContain("script.remove();");
    // The v1.4.46 stripe fix (legacy-page body class) is untouched.
    expect(tsx).toContain('document.body.classList.add("legacy-page")');
    expect(tsx).toContain('document.body.classList.remove("legacy-page")');
  });
});
