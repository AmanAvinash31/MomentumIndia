/**
 * v1.4.196 — mobile nav logic (Worker C), pruned in v1.4.203.
 *
 * The v1.4.203 tab bar (client/src/lib/tab-bar-203.ts +
 * client/src/components/tab-bar.tsx) replaced the floating pill,
 * the + FAB quick menu, the long-press shortcuts and the push-over
 * drawer. What survives from 196: the shrinking-header threshold,
 * the header mini-title rule, and the Match Centre board-tab swipe
 * helpers (client/src/pages/agent.tsx inlines the same rule).
 *
 * Breakpoint: everything here applies below the lg breakpoint
 * (1024px). Desktop keeps the existing top nav.
 */

/** Minimum horizontal swipe distance to change a board tab. */
export const SWIPE_MIN_PX = 50;

/** Scroll distance after which the header compacts, as in the preview. */
export const SCROLL_SHRINK_PX = 24;

/**
 * Swipe between board tabs (preview rule): >50px horizontal movement
 * that dominates the vertical movement. Swipe left -> next tab,
 * swipe right -> previous tab. Returns the new index, or null when
 * the gesture is not a tab swipe (too short, vertical, or at the end).
 */
export function swipeNextTabIndex(
  current: number,
  tabCount: number,
  dx: number,
  dy: number,
): number | null {
  if (Math.abs(dx) <= SWIPE_MIN_PX) return null;
  if (Math.abs(dx) <= Math.abs(dy)) return null;
  const next = dx < 0 ? current + 1 : current - 1;
  if (next < 0 || next >= tabCount) return null;
  return next;
}

/** Short header mini-title for a route (seoFor(loc).h1, shortened). */
export function miniTitleForLocation(loc: string, h1: string): string {
  const path = (loc.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  if (path === "/") return "Home";
  if (path === "/fan-zone") return "Fun Zone";
  if (path === "/match-centre") return "Match Centre";
  return h1;
}
