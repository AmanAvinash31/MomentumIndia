import { useEffect, useRef, useState } from "react";
import { cn } from "../lib/utils";
import { prefersReducedMotion } from "../lib/motion";

export type MomentSlide = { img: string; alt: string; caption: string };

/** Winning moments slideshow — v1.4.175 (target 5). Crossfade + slow
 * Ken Burns zoom. Auto-advances every 3.8s, pauses on hover/touch, and
 * under prefers-reduced-motion shows the first slide, static. Slides
 * must only use photos that genuinely depict the captioned moment (or,
 * failing that, the Games hero images with captions that match what the
 * photo actually shows) — never one athlete's photo for another athlete.
 *
 * v1.4.181 — the hover pause is gated to fine-pointer devices. On a
 * touch phone a tap fires a synthesised mouseenter with NO matching
 * mouseleave (the emulated hover sticks at the tap point), so an
 * ungated onMouseEnter stranded the slideshow paused: measured on a
 * smoke copy at 390px, a tap on the stage froze the slide for 12s+
 * (3/3 trials), while the touch pause/resume stayed balanced. The
 * gate leaves desktop hover pause untouched. */
export function GamesMomentsSlideshow({
  slides,
  total,
}: {
  slides: MomentSlide[];
  total: number;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useRef(prefersReducedMotion());
  // v1.4.181: true only where a real hover pointer exists. Touch
  // devices report a coarse primary pointer, so a tap's synthesised
  // mouseenter is ignored there (its matching mouseleave never
  // fires) while the touch pause/resume below still applies.
  const finePointer = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  useEffect(() => {
    if (reduced.current || paused || slides.length < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % slides.length), 3800);
    return () => clearInterval(t);
  }, [paused, slides.length]);
  return (
    <section
      aria-label="Winning moments"
      className="dd-moments"
      onMouseEnter={() => {
        if (finePointer()) setPaused(true);
      }}
      onMouseLeave={() => {
        if (finePointer()) setPaused(false);
      }}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <div className="dd-moments-head">
        <p className="dd-kicker">The Games in pictures</p>
        <h2>Winning moments</h2>
        <p className="dd-moments-dek">
          Scenes from the Games — the venues, the sprinters and the medallists
          behind the {total} medals.
        </p>
      </div>
      <div className="dd-moments-stage">
        {slides.map((s, i) => (
          <figure
            key={s.img}
            className={cn("dd-moment", i === index && "is-active")}
            aria-hidden={i !== index}
          >
            <img src={s.img} alt={s.alt} loading={i === 0 ? "eager" : "lazy"} />
            <figcaption>{s.caption}</figcaption>
          </figure>
        ))}
      </div>
      <div className="dd-moments-nav">
        <button
          type="button"
          aria-label="Previous moment"
          onClick={() => setIndex((index - 1 + slides.length) % slides.length)}
        >
          ‹
        </button>
        <span aria-live="polite">
          {index + 1} / {slides.length}
        </span>
        <button
          type="button"
          aria-label="Next moment"
          onClick={() => setIndex((index + 1) % slides.length)}
        >
          ›
        </button>
      </div>
    </section>
  );
}
