/**
 * Brand-film homepage hero (v1.4.78) — ported verbatim from the approved
 * homepage-video-hero-preview (full-bleed treatment, 30-second brand film).
 *
 * - Full-bleed film, headline confined to the top half so the film's own
 *   caption band (lower quarter) is never covered.
 * - Autoplay muted + loop; IntersectionObserver (0.18) pauses when scrolled
 *   past and resumes on return, unless the user paused it; tab-hide pauses.
 * - Sound on / Watch with sound unmutes AND restarts from 0:00 with the
 *   full score; muting again does not restart.
 * - Poster-first: the stadium still loads instantly; reduced-motion gets
 *   the poster + big play button and no autoplay.
 * - The preview's Full-bleed / Framed mode switch is preview chrome and is
 *   NOT shipped — the live site gets the preview's default, Full-bleed.
 * - The preview's EXPLORE EVENTS href (#nextup) does not exist on the real
 *   homepage; it maps to the events directory (/events).
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { Maximize, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import "./brand-film-hero.css";

export const FILM_DURATION = 30;

export const FILM_CHAPTERS = [
  { start: 0, title: "A nation. A billion dreams." },
  { start: 6, title: "Millions of stories. One sporting spirit." },
  { start: 11, title: "From grassroots to global glory." },
  { start: 17, title: "Every athlete. Every event. Every achievement." },
  { start: 23, title: "MOMENTUM INDIA" },
  { start: 26, title: "The pulse of Indian sport." },
] as const;

/** Progress tick positions (percent of the 30s film): 6s, 11s, 17s, 23s, 26s. */
export const FILM_TICKS = [20, 37, 57, 77, 87] as const;

/** Index of the chapter containing time `t` (seconds). */
export function chapterIndexFor(t: number): number {
  let idx = 0;
  for (let i = 0; i < FILM_CHAPTERS.length; i++) {
    if (t >= FILM_CHAPTERS[i].start) idx = i;
  }
  return idx;
}

/** "0:07" / "0:30" time label. */
export function formatFilmTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function BrandFilmHero() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const seekingRef = useRef(false);
  const userPausedRef = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [userPaused, setUserPaused] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(FILM_DURATION);
  const [reducedMotion, setReducedMotion] = useState(false);

  const activeChapter = chapterIndexFor(currentTime);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const setUserPausedBoth = (v: boolean) => {
    userPausedRef.current = v;
    setUserPaused(v);
  };

  const play = () => {
    const video = videoRef.current;
    if (!video) return;
    setUserPausedBoth(false);
    void video.play().catch(() => undefined);
  };

  const pause = () => {
    videoRef.current?.pause();
    setUserPausedBoth(true);
  };

  const seekTo = (t: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.max(0, Math.min(duration, t));
    setCurrentTime(video.currentTime);
    play();
  };

  /** Sound on (or Watch with sound): restart from 0:00 with the full score. */
  const watchWithSound = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    video.muted = false;
    setMuted(false);
    play();
  };

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.muted) {
      watchWithSound();
    } else {
      video.muted = true;
      setMuted(true);
    }
  };

  const replay = () => seekTo(0);

  const toggleFullscreen = () => {
    const stage = stageRef.current;
    const video = videoRef.current;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (stage?.requestFullscreen) {
      void stage.requestFullscreen().catch(() => undefined);
    } else if (video) {
      (video as unknown as { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
    }
  };

  const seekFromPointer = (clientX: number) => {
    const track = progressRef.current;
    const video = videoRef.current;
    if (!track || !video) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    video.currentTime = ratio * duration;
    setCurrentTime(video.currentTime);
  };

  // Autoplay muted on load — unless reduced motion (poster + big play).
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReducedMotion(reduced);
    const video = videoRef.current;
    if (!video || reduced) return;
    void video.play().catch(() => undefined);
  }, []);

  // Pause when scrolled past; resume on return (unless the user paused it).
  useEffect(() => {
    const stage = stageRef.current;
    const video = videoRef.current;
    if (!stage || !video) return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (!entry.isIntersecting) {
          video.pause();
        } else if (!userPausedRef.current && !reducedMotion) {
          void video.play().catch(() => undefined);
        }
      },
      { threshold: 0.18 },
    );
    io.observe(stage);
    return () => io.disconnect();
  }, [reducedMotion]);

  // Pause when the tab is hidden; resume on return (same conditions).
  useEffect(() => {
    const onVisibility = () => {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) {
        video.pause();
      } else if (!userPausedRef.current && !reducedMotion) {
        void video.play().catch(() => undefined);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [reducedMotion]);

  return (
    <section className="bf-hero" data-mode="full" aria-label="Momentum India brand film">
      <div className="bf-stage" ref={stageRef}>
        <div className="bf-frame">
          <video
            ref={videoRef}
            className="bf-video"
            muted
            loop
            playsInline
            preload="metadata"
            poster="/brand-film-poster.jpg"
            src="/brand-film-30s.mp4"
            aria-label="Momentum India brand film: A nation. A billion dreams."
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || FILM_DURATION)}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          />
          <div className="bf-scrim" aria-hidden="true" />
          <div className="bf-copy">
            <div className="bf-wrap">
              <p className="bf-kicker">
                <span className="bf-dot" aria-hidden="true" />
                The Momentum India brand film · 0:30
              </p>
              <h1 className="bf-h1">
                The pulse of <span>Indian sport.</span>
              </h1>
              <p className="bf-sub">
                Sport as a lifestyle — <strong>from grassroots to global glory.</strong> Every
                athlete, every event, every achievement, in one place.
              </p>
              <div className="bf-ctas">
                <Link href="/events" className="bf-cta bf-cta-solid">
                  Explore events
                </Link>
                <button type="button" className="bf-cta bf-cta-ghost" onClick={watchWithSound}>
                  Watch with sound
                </button>
              </div>
            </div>
          </div>
          {!playing && (
            <button type="button" className="bf-bigplay" onClick={play} aria-label="Play the film">
              <span className="bf-bigplay-disc" aria-hidden="true">
                <Play size={38} fill="currentColor" aria-hidden="true" />
              </span>
            </button>
          )}
          <div className="bf-deck">
            <div className="bf-deck-wrap">
              <div
                ref={progressRef}
                className="bf-progress"
                role="slider"
                aria-label="Film progress"
                aria-valuemin={0}
                aria-valuemax={FILM_DURATION}
                aria-valuenow={Math.floor(currentTime)}
                tabIndex={0}
                onPointerDown={(e) => {
                  seekingRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  seekFromPointer(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (seekingRef.current) seekFromPointer(e.clientX);
                }}
                onPointerUp={() => {
                  seekingRef.current = false;
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    seekTo(currentTime - 2);
                  } else if (e.key === "ArrowRight") {
                    e.preventDefault();
                    seekTo(currentTime + 2);
                  }
                }}
              >
                <div className="bf-progress-track">
                  <div className="bf-progress-fill" style={{ width: `${progressPct}%` }} />
                  <span className="bf-progress-knob" style={{ left: `${progressPct}%` }} />
                  {FILM_TICKS.map((left) => (
                    <span key={left} className="bf-progress-tick" style={{ left: `${left}%` }} />
                  ))}
                </div>
              </div>
              <div className="bf-deck-row">
                <button
                  type="button"
                  className="bf-deck-btn"
                  onClick={playing ? pause : play}
                  aria-label={playing ? "Pause the film" : "Play the film"}
                >
                  {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                  {playing ? "Pause" : "Play"}
                </button>
                <button
                  type="button"
                  className="bf-deck-btn bf-deck-btn-primary"
                  onClick={toggleSound}
                  aria-label={muted ? "Sound on" : "Sound off"}
                >
                  {muted ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
                  {muted ? "Sound on" : "Sound off"}
                </button>
                <button
                  type="button"
                  className="bf-deck-btn"
                  onClick={replay}
                  aria-label="Replay the film"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  Replay
                </button>
                <button
                  type="button"
                  className="bf-deck-btn"
                  onClick={toggleFullscreen}
                  aria-label="Full screen"
                >
                  <Maximize size={16} aria-hidden="true" />
                  Full screen
                </button>
                <span className="bf-time">
                  {formatFilmTime(currentTime)} / {formatFilmTime(duration)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="bf-chapters">
        <div className="bf-wrap bf-chapters-inner">
          <span className="bf-chapters-label">In the film</span>
          {FILM_CHAPTERS.map((chapter, i) => (
            <button
              key={chapter.start}
              type="button"
              className={cn("bf-chip", i === activeChapter && "bf-chip-active")}
              onClick={() => seekTo(chapter.start)}
              aria-label={`Jump to ${chapter.title}`}
            >
              <span className="bf-chip-time">{formatFilmTime(chapter.start)}</span>
              {chapter.title}
            </button>
          ))}
        </div>
      </div>
      <div className="bf-triband" aria-hidden="true" />
    </section>
  );
}
