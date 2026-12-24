/** Shared motion utilities — v1.4.175.
 *
 * All motion on the site is transform/opacity only, and it is switched
 * off under prefers-reduced-motion: CSS-driven animation via the global
 * catch-all at the tail of index.css, JS-driven animation via the gates
 * in this file. Nothing here changes content, data or layout. */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    !!window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Reactive reduced-motion flag (mirrors home.tsx's local hook). */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => prefersReducedMotion());
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** True once the element has scrolled into view (once).
 * `scrolledIn` is true only when the element was NOT in view on mount and
 * became visible by scrolling — the distinction CountUp needs so an
 * above-the-fold total renders its final value immediately (no flicker
 * next to its breakdown) while a below-the-fold total counts up.
 * Falls back to in-view immediately when IntersectionObserver is
 * unavailable (SSR/jsdom) or motion is reduced, so content always
 * renders in its final state. */
export function useInViewOnce<T extends HTMLElement = HTMLDivElement>(
  threshold = 0.15,
): [RefObject<T>, boolean, boolean] {
  const ref = useRef<T>(null);
  const [state, setState] = useState({ inView: false, scrolledIn: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined" || prefersReducedMotion()) {
      setState({ inView: true, scrolledIn: false });
      return;
    }
    let first = true;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setState({ inView: true, scrolledIn: !first });
          io.disconnect();
        }
        first = false;
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, state.inView, state.scrolledIn];
}

/** Imperative one-shot in-view class: observe el, add `className` once it
 * enters the viewport (immediately when IO is unavailable or motion is
 * reduced). Returns a cleanup. Use for elements inside .map loops, where
 * a hook per row is not possible. */
export function observeOnce(
  el: HTMLElement | null,
  className = "mi-inview",
  threshold = 0.15,
): () => void {
  if (!el) return () => {};
  if (typeof IntersectionObserver === "undefined" || prefersReducedMotion()) {
    el.classList.add(className);
    return () => {};
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        el.classList.add(className);
        io.disconnect();
      }
    },
    { threshold },
  );
  io.observe(el);
  return () => io.disconnect();
}

/** FLIP list animation — v1.4.175: children carrying `data-flip-key`
 * glide to their new position when the list re-orders or re-filters;
 * newly mounted items fade in. No animation on first render, and none
 * under prefers-reduced-motion. `signature` must change whenever the
 * rendered set changes (ids in order + page). */
export function useFlipList<T extends HTMLElement = HTMLDivElement>(
  signature: string,
): RefObject<T> {
  const ref = useRef<T>(null);
  const prev = useRef<Map<string, DOMRect> | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const next = new Map<string, DOMRect>();
    el.querySelectorAll<HTMLElement>("[data-flip-key]").forEach((node) => {
      const key = node.getAttribute("data-flip-key");
      if (key) next.set(key, node.getBoundingClientRect());
    });
    const old = prev.current;
    prev.current = next;
    if (!old || old.size === 0) return; // first render: no animation
    if (prefersReducedMotion()) return;
    const escape =
      typeof CSS !== "undefined" && CSS.escape ? CSS.escape : (k: string) => k;
    next.forEach((rect, key) => {
      const node = el.querySelector<HTMLElement>(`[data-flip-key="${escape(key)}"]`);
      if (!node) return;
      const prevRect = old.get(key);
      if (prevRect) {
        const dx = prevRect.left - rect.left;
        const dy = prevRect.top - rect.top;
        if (dx !== 0 || dy !== 0) {
          node.animate(
            [
              { transform: `translate(${dx}px, ${dy}px)` },
              { transform: "translate(0, 0)" },
            ],
            { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" },
          );
        }
      } else {
        node.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 300,
          easing: "ease-out",
        });
      }
    });
  }, [signature]);
  return ref;
}

/** Scroll reveal (v1.4.186 §2/§8/§9): observe every `.mi-reveal`
 * descendant of the scoped root and add `.mi-in` once it enters the
 * viewport (the CSS in mi-premium.css does the fade/rise). The root
 * itself may carry `.mi-reveal` too. Reveals at once when
 * IntersectionObserver is unavailable or motion is reduced, and a
 * 1500 ms safety net adds `.mi-in` to everything so content can
 * never stay hidden if the observer stalls. Pass `deps` when the
 * revealed content renders after data loads (e.g. the athletes
 * featured grid) so the scan re-runs once it exists. The Lite
 * switch is honoured in CSS (html.lite forces .mi-reveal visible),
 * so Lite visitors never depend on this hook. */
export function useRevealScope<T extends HTMLElement = HTMLDivElement>(
  deps: unknown[] = [],
): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>(".mi-reveal"));
    if (root.classList.contains("mi-reveal")) els.unshift(root);
    if (els.length === 0) return;
    if (
      typeof IntersectionObserver === "undefined" ||
      prefersReducedMotion()
    ) {
      els.forEach((el) => el.classList.add("mi-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (en.isIntersecting) {
            (en.target as HTMLElement).classList.add("mi-in");
            io.unobserve(en.target);
          }
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px 80px 0px" },
    );
    els.forEach((el) => io.observe(el));
    const safety = window.setTimeout(
      () => els.forEach((el) => el.classList.add("mi-in")),
      1500,
    );
    return () => {
      io.disconnect();
      window.clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}
