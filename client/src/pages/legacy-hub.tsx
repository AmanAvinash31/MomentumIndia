// India's Sporting Legacy — hexagon orbit hero, at /legacy.
//
// Port strategy (chosen for exactness over a rewrite, same as v1.3.68): the approved
// preview (entry-i-redesign-1-revised.html, 17 Nov 2026 22:42 SGT — the Redesign 1
// file Aman iterated on: full-bleed flag hero, glassy hexagon orbit with real
// photos, defining moments, 138 champions, sport-wise medals, 155 near misses,
// "And the Quest Continues") is vendored into three files — legacy-hub.css (its
// <style>, selectors scoped under .legacy-hub), legacy-hub-body.ts (its body markup,
// minus the preview's own <nav>/<footer> — the site Header/Footer wrap the page)
// and legacy-hub-runtime.ts (its <script>, $/$$ scoped to this host so the preview's
// generic ids cannot collide with the site shell). This component injects the markup
// and runs the runtime once per mount. All layout, styling, copy, data and
// interactions are the preview's own; no site theme component is reused for the page
// content, and nothing was redesigned. The site Header/Footer/menu around it are untouched.
// One deliberate deviation from the preview (v1.4.62): the four in-page anchors in
// LEGACY_HUB_BODY carry the path — href="/legacy#moments" etc., not href="#moments".
// The server shell injects <base href="/" /> (server/seo.ts), so a bare fragment
// resolves to the site root and the hero CTA was landing on the homepage (/#moments)
// instead of scrolling to Defining Moments. Absolute-path fragments resolve correctly.
// The v1.4.5 chart zoom is gone with the old storyboard hub: the new design has no
// legacy chart to zoom (legacy-hub-zoom.ts deleted in v1.4.35).
import { useEffect, useRef } from "react";
import "./legacy-hub.css";
import { LEGACY_HUB_BODY } from "./legacy-hub-body";
import { LEGACY_HUB_RUNTIME } from "./legacy-hub-runtime";
import { PEOPLE, personalPhoto } from "@/data";
import { avatarSrcSet } from "@/lib/image-fit";

export function LegacyHub() {
  const hostRef = useRef<HTMLDivElement>(null);

  // White-stripe fix (v1.4.46, same option-(a) pattern as v1.4.32's
  // /next-major fix): while on /legacy the body behind the
  // page-to-footer gap is the page's own dark tone (#070b17, the
  // .legacy-hub --ink) in both themes. The gap is 84px .pb-safe-bottom
  // padding + 44px footer margin-top; both are transparent, so the
  // light theme's cream body (#FBF8F3) showed through as a white band.
  // Spacing is untouched; the class is removed on unmount so no other
  // page is affected. This effect is separate from the markup-injection
  // effect below and does not touch the hero counts code.
  useEffect(() => {
    document.body.classList.add("legacy-page");
    return () => document.body.classList.remove("legacy-page");
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // 1. Inject the preview's static markup, then 2. run its runtime against it.
    host.innerHTML = LEGACY_HUB_BODY;
    const script = document.createElement("script");
    script.textContent = LEGACY_HUB_RUNTIME;
    host.appendChild(script);
    // 3. What-If toggle (v1.4.74, B26). The toggle markup lives in
    // LEGACY_HUB_BODY and its styles in legacy-hub.css; the wiring lives
    // HERE, not in the vendored runtime — legacy-hub-runtime.ts is a 438KB
    // vendored string the sandbox write throttle cannot safely edit (a
    // surgical edit truncated it to 0 bytes; it was restored byte-identical
    // from v1.4.73-full.zip). Counting the 155 near misses as medals lifts
    // the verified hero total 1,507 to 1,662 (Aman's call: keep 155 / 1,662;
    // the 154-vs-155 question stays open). Gold, silver and bronze are
    // unchanged — a fourth place is not a medal.
    const toggle = host.querySelector<HTMLInputElement>("#witoggle");
    if (toggle) {
      const applyWhatIf = (on: boolean) => {
        const hero = host.querySelector("#tot");
        if (hero) hero.textContent = on ? "1,662" : ((Number(1507) ?? 0) || 0).toLocaleString("en-IN");
        const big = host.querySelector("#witotal");
        if (big) big.textContent = on ? "1,662" : ((Number(1507) ?? 0) || 0).toLocaleString("en-IN");
        const sub = host.querySelector("#wisub");
        if (sub) {
          sub.innerHTML = on
            ? "Counting all <b>155</b> near misses as medals: <b>1,507 to 1,662</b>. Gold, silver and bronze are unchanged — a fourth place is not a medal."
            : "155 near misses would lift the total from <b>1,507</b> to <b>1,662</b>.";
        }
      };
      toggle.addEventListener("change", () => applyWhatIf(toggle.checked));
      // The runtime animates #tot from 0 to 1,507 over ~1.4s after mount;
      // if the visitor toggles during that window the animation would
      // overwrite the flipped total, so re-assert the toggle state once
      // the animation has finished.
      window.setTimeout(() => {
        if (toggle.checked) applyWhatIf(true);
      }, 1600);
    }
    // 4. Runtime patches (v1.4.74, M30/M32/M33). The vendored runtime cannot
    // be edited (see §3), so these three label/link fixes are applied to the
    // live DOM by one MutationObserver. It runs as a microtask after each
    // runtime re-render — before the next paint, so nothing flashes:
    //   M32: append a "Full athlete profile →" link to an athlete detail
    //        sheet (#sh, one reused overlay) when the athlete has a profile
    //        page (PEOPLE lookup by name; team entries and profile-less
    //        athletes get no link). Keyed on the sheet's h3 so the reused
    //        overlay is re-evaluated on every open.
    //   M33: the explorer counts "champions" even for zero-medal athletes
    //        (Shafali Verma, Srihari Nataraj) — relabel to "athletes".
    //   M30: the "Show all sports" button already collapses (its label
    //        swaps to "Show top 12"); make its state explicit with
    //        aria-expanded.
    const patchLegacyDom = () => {
      // M33 — count + pager labels.
      for (const id of ["acount", "apgtxt"]) {
        const el = host.querySelector(`#${id}`);
        if (el && el.textContent?.includes("champions")) {
          el.textContent = el.textContent.replace(/champions/g, "athletes");
        }
      }
      // M30 — toggle state.
      const bm = host.querySelector<HTMLButtonElement>("#bm");
      if (bm) {
        const expanded = bm.textContent?.trim() === "Show top 12";
        if (bm.getAttribute("aria-expanded") !== String(expanded)) {
          bm.setAttribute("aria-expanded", String(expanded));
        }
      }
      // M32 — athlete sheet profile link.
      const sh = host.querySelector<HTMLElement>("#sh");
      if (sh) {
        const name = sh.querySelector("h3")?.textContent?.trim() ?? "";
        if (sh.dataset.miAthlete !== name) {
          sh.dataset.miAthlete = name;
          sh.querySelectorAll("a.wi-plink[data-mi-profile]").forEach(n => n.closest("p")?.remove());
          const person = name ? PEOPLE.find(p => p.name.toLowerCase() === name.toLowerCase()) : undefined;
          if (person) {
            const p = document.createElement("p");
            const a = document.createElement("a");
            a.className = "wi-plink";
            a.setAttribute("data-mi-profile", "1");
            a.href = `/athletes/${person.slug}`;
            a.textContent = "Full athlete profile →";
            p.appendChild(a);
            sh.appendChild(p);
          }
        }
      }
      // v1.4.82 — athlete photos in the explorer. The vendored runtime
      // renders initials avatars and cannot be edited (see §3), so swap in
      // the verified personal photo where one exists (1,100 library photos
      // = 1,097 athletes + 3 teams). The photo
      // shows whole — object-contain inside the circle, never cropped —
      // and athletes without a verified photo keep their initials. The
      // runtime re-renders #ag on every filter/page change, so this runs
      // on every observer tick; the data-mi-photo guard stops re-work.
      const ag = host.querySelector("#ag");
      if (ag) {
        ag.querySelectorAll<HTMLButtonElement>("button.ath").forEach((b) => {
          const av = b.querySelector<HTMLSpanElement>("span.av");
          if (!av || av.querySelector("img[data-mi-photo]")) return;
          const name = b.dataset.n ?? "";
          // The vendored runtime spells team names with a curly apostrophe
          // (U+2019 — "Women’s hockey team"); PEOPLE uses a straight one.
          // Normalise both sides or the women's hockey/kabaddi/cricket
          // teams (all three have a verified photo) never match.
          const normName = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'");
          const person = name ? PEOPLE.find((x) => normName(x.name) === normName(name)) : undefined;
          const photo = person ? personalPhoto(person.slug) : null;
          if (!photo || !person) return;
          av.textContent = "";
          const img = document.createElement("img");
          img.setAttribute("data-mi-photo", "1");
          img.src = photo;
          /* v1.4.116: the 72px avatars used to download the full 200–700 KiB
             originals with no lazy loading (1,358 KiB offscreen on this
             page). The 144w variant (2x DPR) is the right size, and they
             load lazy. Same verified photos. */
          const ss = avatarSrcSet(photo);
          if (ss) {
            img.srcset = ss;
            img.sizes = "144px";
          }
          img.loading = "lazy";
          img.alt = person.name;
          img.style.cssText = "width:100%;height:100%;object-fit:contain;border-radius:50%;";
          av.appendChild(img);
        });
      }
    };
    const legacyObserver = new MutationObserver(patchLegacyDom);
    legacyObserver.observe(host, { childList: true, subtree: true, characterData: true });
    patchLegacyDom();
    return () => {
      legacyObserver.disconnect();
      // Remove the runtime and its DOM. If the medal-list overlay was open,
      // the runtime's body scroll lock must not survive the unmount.
      script.remove();
      host.innerHTML = "";
      document.body.style.overflow = "";
    };
  }, []);

  return <div className="legacy-hub" ref={hostRef} />;
}
