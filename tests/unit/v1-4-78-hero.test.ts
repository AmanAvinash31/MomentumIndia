/**
 * v1.4.78 — brand-film homepage hero (30-second film): chapter ranges and
 * time labels, ported verbatim from the approved homepage-video-hero-preview.
 */
import { describe, expect, it } from "vitest";
import {
  chapterIndexFor,
  formatFilmTime,
  FILM_CHAPTERS,
  FILM_DURATION,
  FILM_TICKS,
} from "@/components/brand-film-hero";

describe("brand-film hero (v1.4.78)", () => {
  it("pins the 30-second film and its six chapters", () => {
    expect(FILM_DURATION).toBe(30);
    expect(FILM_CHAPTERS.map((c) => c.start)).toEqual([0, 6, 11, 17, 23, 26]);
    expect(FILM_CHAPTERS[0].title).toBe("A nation. A billion dreams.");
    expect(FILM_CHAPTERS[4].title).toBe("MOMENTUM INDIA");
    expect(FILM_CHAPTERS[5].title).toBe("The pulse of Indian sport.");
    // Progress ticks: 6s, 11s, 17s, 23s, 26s of 30s.
    expect(FILM_TICKS).toEqual([20, 37, 57, 77, 87]);
  });

  it("maps a playback time to its chapter", () => {
    expect(chapterIndexFor(0)).toBe(0);
    expect(chapterIndexFor(5.9)).toBe(0);
    expect(chapterIndexFor(6)).toBe(1);
    expect(chapterIndexFor(10.9)).toBe(1);
    expect(chapterIndexFor(11)).toBe(2);
    expect(chapterIndexFor(16.9)).toBe(2);
    expect(chapterIndexFor(17)).toBe(3);
    expect(chapterIndexFor(22.9)).toBe(3);
    expect(chapterIndexFor(23)).toBe(4);
    expect(chapterIndexFor(25.9)).toBe(4);
    expect(chapterIndexFor(26)).toBe(5);
    expect(chapterIndexFor(30)).toBe(5);
  });

  it("formats the deck time label as m:ss", () => {
    expect(formatFilmTime(0)).toBe("0:00");
    expect(formatFilmTime(7.4)).toBe("0:07");
    expect(formatFilmTime(26)).toBe("0:26");
    expect(formatFilmTime(30)).toBe("0:30");
    expect(formatFilmTime(30.08)).toBe("0:30");
  });
});
