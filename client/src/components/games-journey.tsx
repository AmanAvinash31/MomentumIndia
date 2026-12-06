import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "../lib/utils";
import { prefersReducedMotion } from "../lib/motion";
import { CountUp, SectionHead, StackBar } from "./site";

/* Games journey — v1.4.175 (target 4). The one new section in the patch:
 * a scroll-drawn timeline of India's Games, edition by edition, on the
 * /medals page only. Figures are the verified numbers the site already
 * publishes for each edition — no new claims. The line draws as the
 * section scrolls through the viewport; each stop lights up as the line
 * reaches it. Reduced motion shows the finished line with every stop lit. */
const STOPS = [
  {
    year: "2022",
    games: "Asian Games",
    city: "Hangzhou",
    total: 106,
    g: 28,
    s: 38,
    b: 40,
    note: "India's best Asian Games tally.",
  },
  {
    year: "2024",
    games: "Olympic Games",
    city: "Paris",
    total: 6,
    g: 0,
    s: 1,
    b: 5,
    note: "Six medals in Paris.",
  },
  {
    year: "2026",
    games: "Commonwealth Games",
    city: "Glasgow",
    total: 39,
    g: 13,
    s: 17,
    b: 9,
    note: "4th place — 124 flagged off in Delhi, 122 competed.",
  },
  {
    year: "2026",
    games: "Asian Games",
    city: "Aichi-Nagoya",
    total: 85,
    g: 21,
    s: 27,
    b: 37,
    note: "4th place.",
  },
  {
    year: "2028",
    games: "Olympic Games",
    city: "Los Angeles",
    total: null,
    g: 0,
    s: 0,
    b: 0,
    note: "Next Summer Games.",
  },
];

export function GamesJourney() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) {
      setProgress(1);
      return;
    }
    const el = sectionRef.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight;
        const p = Math.min(1, Math.max(0, (vh - rect.top) / (rect.height + vh * 0.5)));
        setProgress(p);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <section
      ref={sectionRef}
      aria-label="Games journey"
      className="gj"
      style={{ "--gj-p": progress } as CSSProperties}
    >
      <SectionHead kicker="Games journey" title="From Hangzhou to Los Angeles" />
      <div className="gj-track">
        <div className="gj-line" aria-hidden="true">
          <div className="gj-line-fill" />
        </div>
        <ol className="gj-stops">
          {STOPS.map((stop, i) => {
            const lit = progress >= (i + 0.5) / STOPS.length;
            return (
              <li key={`${stop.city}-${stop.games}`} className={cn("gj-stop", lit && "on")}>
                <span className="gj-dot" aria-hidden="true" />
                <span className="gj-year">{stop.year}</span>
                <span className="gj-games">
                  {stop.games} · {stop.city}
                </span>
                {stop.total != null ? (
                  <>
                    <span className="gj-total">
                      <CountUp to={stop.total} /> medals
                    </span>
                    <StackBar g={stop.g} s={stop.s} b={stop.b} />
                  </>
                ) : (
                  <span className="gj-next">Next Summer Games</span>
                )}
                <span className="gj-note">{stop.note}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
