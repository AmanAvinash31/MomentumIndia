import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { layoutMasonry, masonryColumnCount } from "@/lib/masonry";
import { cn } from "@/lib/utils";

/**
 * Order-preserving masonry grid (v1.4.55) — News Desk cards.
 *
 * The Desk grid was a CSS grid, so every card in a row stretched to
 * the tallest card in that row; a portrait-photo card made its row
 * ~75% taller and left ~250px of empty space in its siblings. This
 * component keeps the same grid classes for the first paint (and for
 * no-JS, where the plain grid renders), then positions each child in
 * the shortest column, in DOM order — see @/lib/masonry for the
 * order guarantee. Cards are only as tall as their own content, so
 * there is no row stretching and no empty gap. Images are untouched:
 * the 16/9 and 2/3 frames from @/lib/image-fit stand, no cropping.
 *
 * Heights are measured AFTER the children are taken out of the grid
 * flow: in grid mode a child's offsetHeight is the stretched row
 * height, not its natural height, so measuring first would reproduce
 * the very gaps this removes. The whole layout runs in
 * useLayoutEffect (before paint), so the switch is not visible.
 * Re-layout happens after every render (pagination changes the
 * children), on container resize, on window resize, and once web
 * fonts settle.
 */
export function MasonryGrid({
  children,
  gap = 24,
  className,
  style,
  testId,
}: {
  children: ReactNode;
  /** Gap in px, both ways. 24 matches the old grid's gap-6. */
  gap?: number;
  className?: string;
  style?: CSSProperties;
  testId?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const layout = () => {
      const width = el.clientWidth;
      if (width <= 0) return;
      const cols = masonryColumnCount(width);
      const colWidth = (width - gap * (cols - 1)) / cols;
      const kids = Array.from(el.children) as HTMLElement[];
      // Out of the grid flow first: absolute children report their
      // natural height; in-flow they report the stretched row height.
      for (const k of kids) {
        k.style.position = "absolute";
        k.style.width = `${colWidth}px`;
        k.style.left = "0px";
        k.style.top = "0px";
      }
      const heights = kids.map((k) => k.offsetHeight);
      const { placements, containerHeight } = layoutMasonry(
        heights,
        cols,
        gap,
        colWidth,
      );
      kids.forEach((k, i) => {
        k.style.left = `${placements[i].left}px`;
        k.style.top = `${placements[i].top}px`;
      });
      el.style.height = `${containerHeight}px`;
    };

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(el);
    window.addEventListener("resize", layout);
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(layout);
    }
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", layout);
    };
  });

  return (
    <div ref={ref} className={cn("relative", className)} style={style} data-testid={testId}>
      {children}
    </div>
  );
}
