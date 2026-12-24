/* ================================================================== */
/* Homepage v20 — F1-inspired modules (v1.4.88).                      */
/* Ported from the approved f1-inspired-homepage-preview (v3).        */
/*                                                                    */
/* HARD RULES (Aman, standing): only 100% verified information.      */
/* No invented score, date, result, medal total, movement figure,    */
/* quote or percentage. Only the two New Zealand Tests are ever LIVE, */
/* and only while each is actually in progress — Wellington 19-23 Nov */
/* 2026, Christchurch 27 Nov-1 Dec 2026. The hero,                   */
/* ticker and countdown are LIVE-DATE driven — they roll with the     */
/* visitor's current date, never the preview's fixed 22 Nov anchor.  */
/* No F1 logo, name or branding. No video/film, no live feed, no     */
/* ticket/merch shop.                                                 */
/* ================================================================== */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import { ARTICLES, PEOPLE, personMedals, personalPhoto } from "@/data";
import type { DirectoryPageEvent } from "@/components/events/events-types";
import { pickOngoingMajor, pickNextMajor } from "@shared/hero-lead";
import { eventCanonicalPath } from "@shared/events-directory";
import { eventDateLine } from "@/components/events/events-directory";
import { responsiveSrcSet } from "@/lib/image-fit";

/* ------------------------------------------------------------------ */
/* shared helpers                                                      */
/* ------------------------------------------------------------------ */

type Article = (typeof ARTICLES)[number];

function sortedArticles(): Article[] {
  // Date desc, array-index desc as the tiebreak — so the newest story
  // on a shared date (Jamshed Alam, 22 Nov 2026) sorts first.
  return [...ARTICLES].map((a, i) => ({ a, i })).sort((x, y) =>
    y.a.date.localeCompare(x.a.date) || y.i - x.i,
  ).map(({ a }) => a);
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** "24 Nov" / "20 Dec" style date chip from an ISO date. */
function shortDate(iso: string): string {
  const d = new Date(iso + "T00:00:00+05:30");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

/* ------------------------------------------------------------------ */
/* Wellington Test window — live-date driven. Only a Test actually in  */
/* progress is ever the in-progress item — Wellington 19-23 Nov 2026, */
/* then Christchurch 27 Nov-1 Dec 2026 (see the Christchurch window   */
/* below). The hero reads these; the static ticker that used to share  */
/* them was removed in v1.4.111 at Aman's instruction, so the          */
/* windows' remaining consumer is the hero.                           */
/* ------------------------------------------------------------------ */

export const TEST_START = "2026-11-19";
export const TEST_END = "2026-11-23";
export const TEST_SCORE_FROM = "2026-11-22"; // day-4 score is verified from 22 Nov

export function testDay(today: string): number {
  const start = new Date(TEST_START + "T00:00:00+05:30").getTime();
  const now = new Date(today + "T00:00:00+05:30").getTime();
  return Math.floor((now - start) / 864e5) + 1;
}

/* ------------------------------------------------------------------ */
/* Christchurch Test window — live-date driven, mirroring Wellington. */
/* 2nd Test, India tour of New Zealand, Hagley Oval, Christchurch,    */
/* 27 Nov-1 Dec 2026. The lunch day-4 score is verified from 30 Nov   */
/* (Reuters/AFP/IANS/Cricbuzz: NZ 356 & 257/4, India 246, lead 367;   */
/* Ravindra 120, Mitchell 51 not out). After 1 Dec the hero rolls to  */
/* the next major automatically, exactly as it did after 23 Nov.      */
/* ------------------------------------------------------------------ */

export const CHCH_TEST_START = "2026-11-27";
export const CHCH_TEST_END = "2026-12-01";
export const CHCH_TEST_SCORE_FROM = "2026-11-30"; // lunch day-4 score verified 30 Nov

export function christchurchTestDay(today: string): number {
  const start = new Date(CHCH_TEST_START + "T00:00:00+05:30").getTime();
  const now = new Date(today + "T00:00:00+05:30").getTime();
  return Math.floor((now - start) / 864e5) + 1;
}

/* ------------------------------------------------------------------ */
/* v1.4.99: the modern-elements facts marquee (v1.4.93, preview        */
/* element 2) was removed at Aman's instruction ("Remove the orange   */
/* ticker", 23 Nov 2026, from a photo of the homepage) — the          */
/* component, its facts, its CSS and its render slot are gone. The    */
/* static navy ticker (v1.4.96) below the header was a different      */
/* element and stayed then; it was removed in v1.4.111 at Aman's      */
/* instruction — the component, its CSS and its render slot are gone. */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Hero — Wellington Test lead while 19-23 Nov 2026, Christchurch     */
/* Test lead while 27 Nov-1 Dec 2026, then the v1.4.192 rule (Aman,   */
/* 8 Dec 2026: the hero ALWAYS features an ongoing major): an ongoing */
/* major by tier (shared/hero-lead.ts), else the next upcoming major  */
/* (EXACT-date rows only), then the latest Desk story. The Test       */
/* windows are kept exactly as-is — they simply never fire now. Each  */
/* Test's day-4 scorecard is shown only from the day its score is     */
/* verified (Wellington 22 Nov, Christchurch 30 Nov).                 */
/* ------------------------------------------------------------------ */

type HeroLead =
  | { kind: "test-fixture"; day: number }
  | { kind: "test-score"; day: number }
  | { kind: "chch-fixture"; day: number }
  | { kind: "chch-score"; day: number }
  | { kind: "ongoing-major"; event: DirectoryPageEvent }
  | { kind: "major"; event: DirectoryPageEvent }
  | { kind: "story"; story: Article };

export function heroLead(events: DirectoryPageEvent[] | undefined, today: string): HeroLead {
  if (today >= TEST_START && today <= TEST_END) {
    return today >= TEST_SCORE_FROM
      ? { kind: "test-score", day: testDay(today) }
      : { kind: "test-fixture", day: testDay(today) };
  }
  if (today >= CHCH_TEST_START && today <= CHCH_TEST_END) {
    return today >= CHCH_TEST_SCORE_FROM
      ? { kind: "chch-score", day: christchurchTestDay(today) }
      : { kind: "chch-fixture", day: christchurchTestDay(today) };
  }
  // v1.4.192: the hero ALWAYS features an ongoing major when one
  // exists — tier-ranked pick first, else the next upcoming major
  // (EXACT-date rows only — the twin guard), else the newest Desk
  // story. Same rule as the server seed (shared/hero-lead.ts).
  const ongoing = pickOngoingMajor(events, today);
  if (ongoing) return { kind: "ongoing-major", event: ongoing };
  const next = pickNextMajor(events, today);
  if (next) return { kind: "major", event: next };
  return { kind: "story", story: sortedArticles()[0] };
}

export function F1Hero({ events, today }: { events: DirectoryPageEvent[] | undefined; today: string }) {
  const lead = useMemo(() => heroLead(events, today), [events, today]);

  // v1.4.97 (AI magic): the pointer-follow saffron glow — a 460px radial
  // glow that tracks the pointer inside the hero (fine pointers only,
  // never under prefers-reduced-motion).
  const heroRef = useRef<HTMLElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const hero = heroRef.current;
    const glow = glowRef.current;
    if (!hero || !glow) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      const r = hero.getBoundingClientRect();
      glow.style.left = `${e.clientX - r.left}px`;
      glow.style.top = `${e.clientY - r.top}px`;
    };
    hero.addEventListener("pointermove", onMove);
    return () => hero.removeEventListener("pointermove", onMove);
  }, []);

  let kicker: React.ReactNode;
  // v1.4.93 (kinetic typography, preview element 5): the headline is a
  // word list, not a node — each word staggers in on load via .mi-w
  // (animation-delay calc(var(--i) * 70ms)), accent words in saffron.
  let h1Words: { t: string; accent?: boolean }[];
  let dek: string;
  let actions: React.ReactNode;
  let card: React.ReactNode;

  if (lead.kind === "test-score" || lead.kind === "test-fixture") {
    const day = lead.day;
    kicker = (
      <>
        <span className="f1-live-pill"><span className="f1-live-dot" /> Live · Day {day} of 5</span>
        <span className="f1-hero-meta">India tour of New Zealand · Wellington</span>
        <span className="f1-ai-tag">LIVE COVERAGE</span>
      </>
    );
    if (lead.kind === "test-score") {
      h1Words = [
        { t: "720", accent: true }, { t: "for" }, { t: "9.", accent: true }, { t: "India" },
        { t: "declare" }, { t: "on" }, { t: "a" }, { t: "record" }, { t: "in" }, { t: "Wellington." },
      ];
      dek = "The highest Test total ever made on New Zealand soil. Pant 128 completed his SENA set, Rahul 136, Gill 98 — New Zealand trail by 233 with a day to play.";
      actions = (
        <>
          <Link href="/news/india-declare-720-9-wellington-day-4-pant-sena-2026" className="f1-btn f1-btn-solid">Read the story</Link>
          <Link href="/news" className="f1-btn f1-btn-ghost">All the latest news</Link>
        </>
      );
      card = (
        <div className="f1-scorecard" data-spotlight aria-label="Wellington Test scorecard">
          <div className="f1-scorecard-head"><b>Wellington Test</b><span>India tour of New Zealand · Day {day} of 5 · Basin Reserve</span></div>
          <div className="f1-scorecard-line"><span className="f1-team">India</span><span className="f1-score">720/9 <span className="f1-dec">DEC</span></span></div>
          <div className="f1-scorecard-line"><span className="f1-team">New Zealand</span><span className="f1-score">368 &amp; 119/2</span></div>
          <p className="f1-scorecard-note"><b>Pant 128 · Rahul 136 · Gill 98</b> — New Zealand trail by 233 runs at the close of day 4. Stumps, day 4 · 22 Nov 2026.</p>
        </div>
      );
    } else {
      h1Words = [
        { t: "India's" }, { t: "Test" }, { t: "in" }, { t: "Wellington", accent: true },
        { t: "is" }, { t: "under" }, { t: "way." },
      ];
      dek = `Day ${day} of 5 at Basin Reserve, Wellington — India tour of New Zealand. The Desk story lands with the day's play; the scorecard below updates when the verified score is in.`;
      actions = (
        <>
          <Link href="/news" className="f1-btn f1-btn-solid">Follow the tour</Link>
          <Link href="/next-major" className="f1-btn f1-btn-ghost">Next Major page</Link>
        </>
      );
      card = (
        <div className="f1-scorecard" data-spotlight aria-label="Wellington Test fixture">
          <div className="f1-scorecard-head"><b>Wellington Test</b><span>India tour of New Zealand · Day {day} of 5 · Basin Reserve</span></div>
          <p className="f1-scorecard-note">Match in progress. Scores appear here only once verified — the Desk story carries the day&apos;s play as it lands.</p>
        </div>
      );
    }
  } else if (lead.kind === "chch-score" || lead.kind === "chch-fixture") {
    const day = lead.day;
    kicker = (
      <>
        <span className="f1-live-pill"><span className="f1-live-dot" /> Live · Day {day} of 5</span>
        <span className="f1-hero-meta">India tour of New Zealand · Christchurch</span>
        <span className="f1-ai-tag">LIVE COVERAGE</span>
      </>
    );
    if (lead.kind === "chch-score") {
      h1Words = [
        { t: "Ravindra", accent: true }, { t: "120.", accent: true }, { t: "New" },
        { t: "Zealand" }, { t: "367", accent: true }, { t: "ahead" }, { t: "in" }, { t: "Christchurch." },
      ];
      dek = "Ravindra's sixth Test hundred — 120 off 174 balls — and Mitchell 51 not out have New Zealand 257/4 at lunch on day 4, leading India by 367 at Hagley Oval. India made 246 in reply to New Zealand's 356.";
      actions = (
        <>
          <Link href="/news" className="f1-btn f1-btn-solid">Follow the tour</Link>
          <Link href="/next-major" className="f1-btn f1-btn-ghost">Next Major page</Link>
        </>
      );
      card = (
        <div className="f1-scorecard" data-spotlight aria-label="Christchurch Test scorecard">
          <div className="f1-scorecard-head"><b>Christchurch Test</b><span>India tour of New Zealand · Day {day} of 5 · Hagley Oval</span></div>
          <div className="f1-scorecard-line"><span className="f1-team">New Zealand</span><span className="f1-score">356 &amp; 257/4</span></div>
          <div className="f1-scorecard-line"><span className="f1-team">India</span><span className="f1-score">246</span></div>
          <p className="f1-scorecard-note"><b>Ravindra 120 · Mitchell 51*</b> — New Zealand lead by 367 runs. Lunch, day 4 · 30 Nov 2026.</p>
        </div>
      );
    } else {
      h1Words = [
        { t: "India's" }, { t: "Test" }, { t: "in" }, { t: "Christchurch", accent: true },
        { t: "is" }, { t: "under" }, { t: "way." },
      ];
      dek = `Day ${day} of 5 at Hagley Oval, Christchurch — India tour of New Zealand. The Desk story lands with the day's play; the scorecard below updates when the verified score is in.`;
      actions = (
        <>
          <Link href="/news" className="f1-btn f1-btn-solid">Follow the tour</Link>
          <Link href="/next-major" className="f1-btn f1-btn-ghost">Next Major page</Link>
        </>
      );
      card = (
        <div className="f1-scorecard" data-spotlight aria-label="Christchurch Test fixture">
          <div className="f1-scorecard-head"><b>Christchurch Test</b><span>India tour of New Zealand · Day {day} of 5 · Hagley Oval</span></div>
          <p className="f1-scorecard-note">Match in progress. Scores appear here only once verified — the Desk story carries the day&apos;s play as it lands.</p>
        </div>
      );
    }
  } else if (lead.kind === "major" || lead.kind === "ongoing-major") {
    // v1.4.192: the ongoing-major lead reuses the "major" render
    // layout, actions and dek exactly — ONLY the kicker pill and the
    // scorecard head change from "Next Major" to "Ongoing". Never
    // "Live". No invented score, result or live claim.
    const e = lead.event;
    const label = lead.kind === "ongoing-major" ? "Ongoing" : "Next Major";
    kicker = (
      <>
        <span className="f1-live-pill">{label}</span>
        <span className="f1-hero-meta">{titleCase(e.sport)} · {e.city}</span>
        <span className="f1-ai-tag">VERIFIED</span>
      </>
    );
    h1Words = e.event_name.split(" ").map((t) => ({ t }));
    dek = `${titleCase(e.sport)} · ${eventDateLine(e, today)} · ${e.venue ? `${e.venue}, ` : ""}${e.city}.`;
    actions = (
      <>
        <Link href={eventCanonicalPath(e)} className="f1-btn f1-btn-solid">View the event</Link>
        <Link href="/events" className="f1-btn f1-btn-ghost">Full calendar</Link>
      </>
    );
    card = (
      <div className="f1-scorecard" data-spotlight aria-label="Next major facts">
        <div className="f1-scorecard-head"><b>{label}</b><span>{titleCase(e.sport)}</span></div>
        <div className="f1-scorecard-line"><span className="f1-team">Dates</span><span className="f1-score" style={{ fontSize: "1rem" }}>{eventDateLine(e, today)}</span></div>
        <div className="f1-scorecard-line"><span className="f1-team">Venue</span><span className="f1-score" style={{ fontSize: "1rem" }}>{e.venue ?? e.city}</span></div>
        <p className="f1-scorecard-note">{e.city}, {e.state_or_union_territory}.</p>
      </div>
    );
  } else {
    const s = lead.story;
    kicker = (
      <>
        <span className="f1-live-pill">Latest from the Desk</span>
        <span className="f1-hero-meta">{shortDate(s.date)} · {titleCase(s.g || "")}</span>
        <span className="f1-ai-tag">VERIFIED</span>
      </>
    );
    h1Words = s.title.split(" ").map((t) => ({ t }));
    dek = s.dek ?? "";
    actions = (
      <>
        <Link href={`/news/${s.slug}`} className="f1-btn f1-btn-solid">Read the story</Link>
        <Link href="/news" className="f1-btn f1-btn-ghost">All the latest news</Link>
      </>
    );
    card = (
      <div className="f1-scorecard" data-spotlight aria-label="Latest Desk story">
        <div className="f1-scorecard-head"><b>Latest from the Desk</b><span>{shortDate(s.date)}</span></div>
        <p className="f1-scorecard-note">{s.dek}</p>
      </div>
    );
  }

  return (
    <section className="f1-hero" id="hero" aria-label="Lead story" ref={heroRef}>
      {/* v1.4.116: the hero background is the LCP — right-sized variant
          (the full 78 KiB crowd file for a ~1388px frame) + high fetch
          priority; the server also preloads it (see server/seo.ts). */}
      <img className="f1-hero-bg" src="/img/crowd.webp" srcSet={responsiveSrcSet("/img/crowd.webp")} sizes="100vw" width={1536} height={1024} loading="eager" fetchPriority="high" alt="Stadium crowd waving Indian flags at night" />
      <div className="f1-hero-shade" aria-hidden="true" />
      <div className="f1-hero-glow" aria-hidden="true" />
      <div className="f1-hero-glow f1-hero-glow-b" aria-hidden="true" />
      <div className="f1-hero-glow f1-hero-glow-c" aria-hidden="true" />
      <div className="f1-hero-pointer" ref={glowRef} aria-hidden="true" />
      <div className="f1-hero-tri" aria-hidden="true" />
      <div className="f1-hero-in">
        <div>
          <div className="f1-hero-kicker">{kicker}</div>
          <h1 className="f1-hero-h1">
            {h1Words.map((w, i) => (
              <span key={i} className="mi-w-wrap">
                {i > 0 ? " " : null}
                <span className={w.accent ? "mi-w mi-w-accent" : "mi-w"} style={{ "--i": i } as CSSProperties}>
                  {w.t}
                </span>
              </span>
            ))}
          </h1>
          <p className="f1-hero-dek">{dek}</p>
          <div className="f1-hero-actions">{actions}</div>
        </div>
        <div className="f1-scorecard-rim">{card}</div>
      </div>
      <div className="f1-hero-strip">
        <span className="f1-strip-line">India&apos;s next sporting era <span className="f1-gold-word">starts here.</span></span>
        <span className="f1-strip-sub">The pulse of Indian sport</span>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Follow India carousel — the schedule strip, reframed as a           */
/* swipeable carousel from the 389-event directory. Merged with the    */
/* existing strip, not duplicated: the old strip is not rendered.      */
/* ------------------------------------------------------------------ */

export function FollowIndiaCarousel({ events, today }: { events: DirectoryPageEvent[] | undefined; today: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const rounds = useMemo(() => {
    return (events ?? [])
      .filter((e) => e.live_status === "upcoming" || ((e.end_date ?? "") >= today && (e.start_date ?? "") >= today))
      .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name))
      .slice(0, 7);
  }, [events, today]);

  const scrollBy = (dx: number) => trackRef.current?.scrollBy({ left: dx, behavior: "smooth" });

  return (
    <section className="f1-block mi-reveal" id="schedule" aria-label="Follow India — upcoming rounds">
      <div className="f1-wrap">
        <div className="f1-carousel-head">
          <div>
            <p className="f1-kicker"><span className="f1-slash" />Follow India</p>
            <h2 className="f1-h2">The road ahead, <em>round by round.</em></h2>
          </div>
          <div className="f1-carousel-arrows">
            <button type="button" className="f1-arrow" aria-label="Previous rounds" onClick={() => scrollBy(-560)}>←</button>
            <button type="button" className="f1-arrow" aria-label="Next rounds" onClick={() => scrollBy(560)}>→</button>
          </div>
        </div>
        {rounds.length === 0 ? (
          <div className="f1-glass f1-carousel-empty">
            No upcoming events in the directory right now. <Link href="/events">Browse the full calendar →</Link>
          </div>
        ) : (
          <div className="f1-carousel" ref={trackRef}>
            {rounds.map((e, i) => (
              <Link key={e.event_id} href={`/events/${e.event_id}`} className="f1-glass f1-round-card">
                <span className="f1-round-num">Round {i + 1}</span>
                <span className="f1-round-sport">{titleCase(e.sport)}</span>
                <h3>{e.event_name}</h3>
                <span className="f1-round-venue">{e.venue ? `${e.venue} · ` : ""}{e.city}</span>
                <span className="f1-round-when">{eventDateLine(e, today)} · IST</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Athletes to watch — driver-style cards with verified photos.       */
/* Lakshya Sen has no verified free photo anywhere: he gets the       */
/* "PHOTO PENDING VERIFICATION" panel, never a borrowed picture.      */
/* ------------------------------------------------------------------ */

const WATCH: { slug: string; code: string; name: string; sport: string; record: string; chips: "medals" | string[] }[] = [
  { slug: "neeraj-chopra", code: "NC", name: "Neeraj Chopra", sport: "Athletics", record: "Tokyo 2020 gold · Paris 2024 silver", chips: "medals" },
  { slug: "pv-sindhu", code: "PVS", name: "P. V. Sindhu", sport: "Badminton", record: "Rio 2016 silver · Tokyo 2020 bronze · 2019 World Champion", chips: ["OLY SILVER", "OLY BRONZE", "WORLD CHAMPION"] },
  { slug: "manu-bhaker", code: "MB", name: "Manu Bhaker", sport: "Shooting", record: "Two bronzes at Paris 2024", chips: "medals" },
  { slug: "mirabai-chanu", code: "MC", name: "Mirabai Chanu", sport: "Weightlifting", record: "Tokyo 2020 silver · Commonwealth golds 2018, 2022, 2026", chips: ["OLY SILVER", "3× CWG GOLD"] },
  { slug: "lakshya-sen", code: "LS", name: "Lakshya Sen", sport: "Badminton", record: "13-match winning run ended in the Hong Kong Open semi-final", chips: ["HK OPEN SEMI-FINALIST"] },
];

function medalChips(p: (typeof PEOPLE)[number]): string[] {
  const m = personMedals(p);
  const out: string[] = [];
  if (m.G) out.push(`${m.G} GOLD`);
  if (m.S) out.push(`${m.S} SILVER`);
  if (m.B) out.push(`${m.B} BRONZE`);
  return out;
}

export function AthletesWatch() {
  // v1.4.93 (snap carousel / filmstrip, preview element 3): the five
  // cards scroll-snap in a draggable filmstrip with arrow buttons.
  // The cards keep their verified photos (4 of 5) and the Lakshya
  // "Photo pending verification" panel.
  const filmRef = useRef<HTMLDivElement>(null);
  const movedRef = useRef(false);
  const dragRef = useRef<{ x: number; left: number } | null>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const updateBtns = () => {
    const el = filmRef.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  };
  useEffect(() => {
    updateBtns();
    window.addEventListener("resize", updateBtns);
    return () => window.removeEventListener("resize", updateBtns);
  }, []);
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const step = () => {
    const card = filmRef.current?.querySelector<HTMLElement>(".f1-ath-card");
    return card ? card.offsetWidth + 16 : 320;
  };
  const scrollBy = (dx: number) =>
    filmRef.current?.scrollBy({ left: dx, behavior: reduced() ? "auto" : "smooth" });

  return (
    <section className="f1-block mi-reveal" id="athletes" aria-label="Athletes to watch">
      <div className="f1-wrap">
        <div className="f1-sec-head">
          <div>
            <p className="f1-kicker"><span className="f1-slash" />Athletes to watch</p>
            <h2 className="f1-h2">The names carrying <em>India.</em></h2>
          </div>
          <div className="f1-film-nav">
            <button type="button" className="f1-arrow" aria-label="Previous athletes" disabled={atStart} onClick={() => scrollBy(-step())}>←</button>
            <button type="button" className="f1-arrow" aria-label="Next athletes" disabled={atEnd} onClick={() => scrollBy(step())}>→</button>
            <Link href="/athletes" className="f1-sec-link">All athletes →</Link>
          </div>
        </div>
        <div
          className="f1-film"
          ref={filmRef}
          onScroll={updateBtns}
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse") return;
            dragRef.current = { x: e.clientX, left: filmRef.current?.scrollLeft ?? 0 };
            filmRef.current?.classList.add("dragging");
          }}
          onPointerMove={(e) => {
            const d = dragRef.current;
            const el = filmRef.current;
            if (!d || !el) return;
            const dx = e.clientX - d.x;
            if (Math.abs(dx) > 3) movedRef.current = true;
            el.scrollLeft = d.left - dx;
          }}
          onPointerUp={() => {
            dragRef.current = null;
            filmRef.current?.classList.remove("dragging");
          }}
          onPointerLeave={() => {
            dragRef.current = null;
            filmRef.current?.classList.remove("dragging");
          }}
          onClickCapture={(e) => {
            if (movedRef.current) {
              movedRef.current = false;
              e.preventDefault();
              e.stopPropagation();
            }
          }}
        >
          {WATCH.map((w, i) => {
            const person = PEOPLE.find((p) => p.slug === w.slug);
            // Lakshya Sen has no PEOPLE record (no profile page), so the
            // card renders from the WATCH entry itself — name, sport and
            // record are the verified facts above — with the photo-pending
            // panel and a link to the athletes index, never a dead
            // profile link and never a borrowed photo.
            const photo = personalPhoto(w.slug);
            const chips = person && w.chips === "medals" ? medalChips(person) : w.chips === "medals" ? [] : w.chips;
            const href = person ? `/athletes/${w.slug}` : "/athletes";
            return (
              <Link key={w.slug} href={href} className="f1-glass f1-ath-card" data-ai-tilt>
                <span className="f1-ath-photo">
                  {photo ? (
                    <img src={photo} alt={person?.name ?? w.name} loading="lazy" />
                  ) : (
                    <span className="f1-ath-pending">Photo pending verification</span>
                  )}
                  <span className="f1-ath-code">{w.code}</span>
                  <span className="f1-ath-rank" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                </span>
                <span className="f1-ath-body">
                  <span className="f1-ath-sport">{person?.sport ?? w.sport}</span>
                  <h3>{person?.name ?? w.name}</h3>
                  <span className="f1-ath-record">{w.record}</span>
                  <span className="f1-ath-chips">
                    {chips.map((c) => (
                      <span key={c} className={`f1-ath-chip${/GOLD|CHAMPION/i.test(c) ? " f1-gold-chip" : ""}`}>{c}</span>
                    ))}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
        <div className="f1-glass f1-hof">
          <p><b>Hall of Fame —</b> All India&apos;s Olympic medallists, and the 155 fourth places that nearly were. The full legacy lives on the Legacy page.</p>
          <Link href="/legacy" className="f1-btn f1-btn-ghost">Explore the legacy →</Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Closing                                                             */
/* ------------------------------------------------------------------ */

export function F1Closing() {
  return (
    <section className="f1-closing mi-reveal" aria-label="Closing">
      <div className="f1-wrap">
        <div className="f1-tricolour" aria-hidden="true"><i /><i /><i /></div>
        <h2>The future of Indian sport is being <em>written today.</em></h2>
        <p>From 1,507 medals of history to the current events calendar — explore the legacy, follow the athletes, and find your event.</p>
        <div className="f1-closing-actions">
          <Link href="/legacy" className="f1-btn f1-btn-solid">Explore the legacy</Link>
          <Link href="/athletes" className="f1-btn f1-btn-ghost">Meet the athletes</Link>
          <Link href="/events" className="f1-btn f1-btn-ghost">Find an event</Link>
          <Link href="/fan-zone" className="f1-btn f1-btn-ghost">Fan Zone</Link>
        </div>
      </div>
    </section>
  );
}
