import { useEffect, useState } from "react";
import { BarChart3, CalendarDays, List, MapPin, type LucideIcon } from "lucide-react";

// Mobile section switcher for the /events page (restored from the
// dashboard preview, which the v1.3.46 port deliberately removed).
// A sticky pill bar with four equal segments — Map, Calendar,
// Directory, Analytics — visible on phone/tablet widths only and
// hidden at desktop widths (900px+), where the full page scrolls.
//
// Icon style — the HOMEPAGE's soft-glossy menu discs (site.tsx
// `PosterDisc`, v1.3.31 "poster-style glossy menu discs", the discs
// beside the Games / Athletes / News / Explore titles in the header
// nav — the icons the user sees at the top of the homepage). Exact
// treatment, read from the code (not guessed):
//   disc: round, h-7 w-7 (28px) in the header, sm:h-8 sm:w-8;
//   background: radial-gradient(circle at 32% 28%,
//     rgba(255,255,255,.55), rgba(255,255,255,0) 45%) layered over a
//     135deg linear gradient per colour;
//   box-shadow: inset 0 1px 0 rgba(255,255,255,.6),
//     inset 0 -3px 6px rgba(0,0,0,.25), 0 2px 8px rgba(0,0,0,.35);
//   icon: h-4 w-4 white, filter drop-shadow(0 1px 1px rgba(0,0,0,.4)).
//   gradients: gold linear-gradient(135deg,#f6c453,#d97706),
//     saffron linear-gradient(135deg,#ff9933,#e76f00),
//     blue linear-gradient(135deg,#60a5fa,#1d4ed8),
//     green linear-gradient(135deg,#34d399,#15803d).
// The switcher disc is the same recipe scaled down to 20px (icon 11px)
// so it fits a 390px phone segment. Measured label widths at 13px
// (Map 27 / Calendar 69 / Directory 70 / Analytics 71) sum to 381px
// against a 348px inner bar — a 22px disc OVERFLOWS at 390px (the
// "Analytics" label was cut off, caught by the rendered check). At
// 20px disc + 4px gap + 12px labels + 4px button padding the total is
// ~332px, inside the 348px bar. The previous flat 14px lucide icon is
// gone — the user called it "not attractive and soft glossy like the
// homepage icons".
// Per-segment colour (the PosterDisc palette): Map saffron, Calendar
// blue, Directory green, Analytics gold.
// Active segment: the button bg is saffron, so a coloured disc would
// vanish on it (saffron on saffron) — the active disc is a WHITE glossy
// disc (same highlight/shadow recipe, white gradient) with the icon in
// the segment's deep colour, so the colour identity survives in both
// states. Inactive: coloured glossy disc, white icon, navy label.

const GLOSS_HIGHLIGHT =
  "radial-gradient(circle at 32% 28%, rgba(255,255,255,.55), rgba(255,255,255,0) 45%)";
const DISC_SHADOW =
  "inset 0 1px 0 rgba(255,255,255,.6), inset 0 -3px 6px rgba(0,0,0,.25), 0 2px 8px rgba(0,0,0,.35)";

const SEGMENTS: { id: string; label: string; icon: LucideIcon; bg: string; deep: string }[] = [
  { id: "map", label: "Map", icon: MapPin, bg: "linear-gradient(135deg,#ff9933,#e76f00)", deep: "#e76f00" },
  { id: "calendar", label: "Calendar", icon: CalendarDays, bg: "linear-gradient(135deg,#60a5fa,#1d4ed8)", deep: "#1d4ed8" },
  { id: "directory", label: "Directory", icon: List, bg: "linear-gradient(135deg,#34d399,#15803d)", deep: "#15803d" },
  { id: "insights", label: "Analytics", icon: BarChart3, bg: "linear-gradient(135deg,#f6c453,#d97706)", deep: "#d97706" },
];

export function EventsSwitcher() {
  const [active, setActive] = useState<string>("map");

  // Highlight the section currently in view as the user scrolls.
  // The root margin clears the sticky site header (59px mobile,
  // 67px at md+) plus this bar, so the active segment tracks the
  // section under the bar rather than the one at the viewport top.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        }
      },
      { rootMargin: "-130px 0px -55% 0px" },
    );
    for (const s of SEGMENTS) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const jump = (id: string) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="sticky top-[59px] z-40 min-[900px]:hidden md:top-[67px]">
      <div className="pv-wrap py-2">
        <div
          className="flex rounded-full border border-[var(--mi-events-line)] bg-white p-1 shadow-[0_4px_16px_rgba(var(--mi-navy-rgb),0.12)]"
          role="tablist"
          aria-label="Jump to section"
        >
          {SEGMENTS.map((s) => {
            const Ic = s.icon;
            const isActive = active === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => jump(s.id)}
                /* v1.4.116 (contrast): the active tab's --mi-saffron-ui bg
                   was 3.58:1 under white text; --mi-saffron-text is 5.18:1. */
                className={`inline-flex flex-1 items-center justify-center gap-1 rounded-full px-0.5 py-2 font-['Barlow_Condensed'] text-xs font-bold uppercase tracking-wide transition-colors ${
                  isActive
                    ? "bg-[var(--mi-saffron-text)] text-white"
                    : "bg-transparent text-[var(--mi-ink)] hover:bg-[var(--mi-events-bg)]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                  style={
                    isActive
                      ? {
                          background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,1), rgba(255,255,255,0) 45%), linear-gradient(135deg,#ffffff,#e6ebf1)`,
                          boxShadow:
                            "inset 0 1px 0 rgba(255,255,255,.9), inset 0 -2px 4px rgba(0,0,0,.15), 0 1px 4px rgba(0,0,0,.3)",
                        }
                      : {
                          background: `${GLOSS_HIGHLIGHT}, ${s.bg}`,
                          boxShadow: DISC_SHADOW,
                        }
                  }
                >
                  <Ic
                    className="h-[11px] w-[11px] shrink-0"
                    style={{
                      color: isActive ? s.deep : "#ffffff",
                      filter: isActive
                        ? "drop-shadow(0 1px 1px rgba(0,0,0,.25))"
                        : "drop-shadow(0 1px 1px rgba(0,0,0,.4))",
                    }}
                    aria-hidden="true"
                  />
                </span>
                <span className="whitespace-nowrap">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
