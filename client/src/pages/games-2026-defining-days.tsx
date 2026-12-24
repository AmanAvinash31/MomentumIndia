/* v1.4.167 — "Defining Days" port of Aman's design
 * (~/workspace/user/files/Momentum_India_Defining_Days_0_5sva.html)
 * for BOTH 2026 Games pages, replacing the v1.4.162–165 page system
 * (day-ring slideshow, fixed-coordinate constellation, scroll story,
 * separate medal lists) in full. Their functionality is subsumed by
 * the design's sections: the day ring carries the medal lists, the
 * spiral constellation carries the sport medal lists, and the athlete
 * explorer carries every medallist.
 *
 * v1.4.171 — the hero is rebuilt LA28-style from the approved preview
 * (~/workspace/games-heroes-redesign/index.html): stadium photo
 * behind, eyebrow, huge title, medal-split bar, Games Overview card;
 * no timer (past events); the scroll story is deleted (all 4 story
 * files gone, see PATCH_NOTES §171). Page order: hero → ring.
 *
 * What is NOT ported from the design (same rule as v1.4.162): its
 * standalone header chrome — the site Header provides the chrome.
 *
 * Design lineage: the glass theme was superseded by the LA28-template
 * pages, then the Claude design, then the ring + constellation, then
 * the medal lists and the Aichi scroll story — all replaced by this port.
 *
 * Data: ./games-2026-defining-days (generated from the 2026 medallist
 * inventory + the design, with the consolidated corrections from the
 * three v1.4.167 verification reports — see that file's header).
 * Server-rendered React: data as constants, rendered with .map.
 * No client-side raw-HTML injection, no runtime JS dependency for
 * content. Barlow + Barlow Condensed are self-hosted woff2 (already
 * in client/public/fonts/, declared in fonts.css) — never hotlinked.
 *
 * Body tone: the design's bg is #070c24; the site's Games pages use
 * #070b12 (see games-2026-defining-days.css). The site tone is kept —
 * no second dark tone is introduced. Component/panel colours are the
 * design's.
 *
 * FORBIDDEN on these pages: 864 / 1,507 / 1,662 anywhere; 107 / 61
 * as medal totals. (The only "61" is the honest corrected-basis
 * note "not 61" in the Glasgow sources line.)
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import "./games-2026-defining-days.css";
import { GamesMomentsSlideshow, type MomentSlide } from "../components/games-moments-slideshow";
import { observeOnce, useInViewOnce } from "../lib/motion";
import {
  AICHI,
  GLASGOW,
  type EditionDefiningDays,
  type MedalAthlete,
  type MedalKind,
  type MedalRow,
} from "../data/games-2026-defining-days";

function useGamesBody(cls: string) {
  useEffect(() => {
    document.body.classList.add(cls);
    return () => {
      document.body.classList.remove(cls);
    };
  }, [cls]);
}

const KIND_LABEL: Record<MedalKind, string> = {
  g: "Gold",
  s: "Silver",
  b: "Bronze",
};

/** First sentence of a text (the hero note is the intro's first
 * sentence, verbatim — v1.4.171, approved preview). */
function firstSentence(text: string): string {
  const i = text.indexOf(". ");
  return i === -1 ? text : text.slice(0, i + 1);
}

/** Display name for an athlete, disambiguating same-name athletes. */
function displayName(a: MedalAthlete): string {
  return a.tag ? `${a.name} (${a.tag})` : a.name;
}

/* v1.4.189 — lazy deep visualisations (review): the constellation SVG,
 * the trend table and the gender donut render only once scrolled into
 * view. The static summary fallback is always rendered — a crawler or
 * a no-JS visitor reads the same numbers the chart shows. useInViewOnce
 * falls back to in-view when IntersectionObserver is unavailable, so
 * the content always renders in its final state. */
function LazyViz({ fallback, children, label }: { fallback: ReactNode; children: ReactNode; label: string }) {
  const [ref, inView] = useInViewOnce<HTMLDivElement>(0.05);
  return (
    <div ref={ref} data-testid={`lazy-viz-${label}`}>
      {inView ? children : fallback}
    </div>
  );
}

/* v1.4.189 — in-page chapter rail (review): anchor nav for the eight
 * chapters, sticky on desktop with a scroll-spy active state, a
 * dropdown on mobile. The Medal table chapter exists only for Aichi
 * (Glasgow carries no nations table — the data says so). */
const CHAPTERS = [
  { id: "overview", label: "Overview" },
  { id: "ring", label: "Defining days" },
  { id: "constellation", label: "Sports" },
  { id: "gender", label: "Gender split" },
  { id: "records", label: "Records" },
  { id: "table", label: "Medal table" },
  { id: "near", label: "Near misses" },
  { id: "who", label: "Athlete explorer" },
];

function ChapterRail({ hasMedalTable }: { hasMedalTable: boolean }) {
  const chapters = CHAPTERS.filter((c) => c.id !== "table" || hasMedalTable);
  const [active, setActive] = useState(chapters[0].id);
  // v1.4.189 — while a rail/dropdown jump is in flight, the scroll-spy
  // must not fight it: sections swept past mid-scroll would otherwise
  // steal `active` from the chapter the visitor chose.
  const navScrolling = useRef(false);
  const navTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // A manual wheel/touch scroll cancels a pending re-assert, so the
  // rail never yanks the page back from under the visitor.
  useEffect(() => {
    const cancel = () => {
      navTimers.current.forEach(clearTimeout);
      navTimers.current = [];
      navScrolling.current = false;
    };
    window.addEventListener("wheel", cancel, { passive: true });
    window.addEventListener("touchmove", cancel, { passive: true });
    return () => {
      window.removeEventListener("wheel", cancel);
      window.removeEventListener("touchmove", cancel);
      cancel();
    };
  }, []);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (navScrolling.current) return;
        for (const e of entries) {
          if (e.isIntersecting) setActive(e.target.id);
        }
      },
      { rootMargin: "-25% 0px -65% 0px" },
    );
    chapters.forEach((c) => {
      const el = document.getElementById(c.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMedalTable]);
  const go = (id: string) => {
    // v1.4.189 — land exactly on the chapter. The smooth scroll first,
    // then instant re-asserts, because the lazy visualisations above
    // the target mount as they enter the viewport and push the target
    // down mid-scroll — a single scrollIntoView undershoots (on Aichi
    // it stopped at the medal table instead of the near misses), and
    // the mounts can still be settling after the first correction.
    // The 130px offset clears the sticky site header (67px) + the
    // sticky chapter rail (52px). A re-assert that finds nothing moved
    // is invisible; a manual scroll cancels the pending ones.
    const land = (behavior: ScrollBehavior) => {
      const el = document.getElementById(id);
      if (!el) return;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 130, behavior });
    };
    navTimers.current.forEach(clearTimeout);
    navTimers.current = [];
    navScrolling.current = true;
    land("smooth");
    setActive(id);
    for (const delay of [700, 1200]) {
      navTimers.current.push(
        setTimeout(() => {
          land("instant");
          setActive(id);
          if (delay === 1200) navScrolling.current = false;
        }, delay),
      );
    }
  };
  return (
    <nav className="chapter-rail" aria-label="Page chapters" data-testid="chapter-rail">
      <div className="wrap chapter-rail-in">
        <div className="chapter-rail-links">
          {chapters.map((c) => (
            <a key={c.id} href={`#${c.id}`} aria-current={active === c.id ? "true" : undefined} className={active === c.id ? "on" : ""} onClick={(e) => { e.preventDefault(); go(c.id); }}>{c.label}</a>
          ))}
        </div>
        <label className="chapter-rail-select">
          <select aria-label="Jump to a chapter" value={active} onChange={(e) => go(e.target.value)}>
            {chapters.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
      </div>
    </nav>
  );
}

/** Identity key for an athlete (people, not name-strings). */
function athleteKey(a: MedalAthlete): string {
  return `${a.name}‖${a.tag ?? ""}`;
}

function monogram(name: string): string {
  const w = name.split(" ").filter((x) => /^[A-Za-z]/.test(x));
  return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
}

type AthleteInfo = {
  key: string;
  display: string;
  slug: string | null;
  medals: MedalRow[];
  sports: string[];
  counts: { g: number; s: number; b: number };
  best: MedalKind;
};

function buildAthletes(medals: MedalRow[]): AthleteInfo[] {
  const map = new Map<string, AthleteInfo>();
  for (const m of medals) {
    for (const a of m.athletes) {
      const key = athleteKey(a);
      let info = map.get(key);
      if (!info) {
        info = {
          key,
          display: displayName(a),
          slug: a.slug,
          medals: [],
          sports: [],
          counts: { g: 0, s: 0, b: 0 },
          best: m.kind,
        };
        map.set(key, info);
      }
      info.medals.push(m);
      info.counts[m.kind]++;
      if (!info.sports.includes(m.sport)) info.sports.push(m.sport);
      if (m.kind === "g") info.best = "g";
      else if (m.kind === "s" && info.best !== "g") info.best = "s";
    }
  }
  return [...map.values()];
}

/** Gender split computed from the data (event-name prefixes), never hardcoded.
 * v1.4.168: returns all three genders, including a 0 (Glasgow Mixed)
 * — the donut legend needs it. The cards filter the 0 out, so the
 * card row is unchanged. */
function genderSplit(medals: MedalRow[]): [string, number, number, number][] {
  const rows: Record<string, { g: number; s: number; b: number }> = {};
  for (const m of medals) {
    const g = m.event.startsWith("Women")
      ? "Women"
      : m.event.startsWith("Men")
        ? "Men"
        : "Mixed";
    rows[g] = rows[g] ?? { g: 0, s: 0, b: 0 };
    rows[g][m.kind]++;
  }
  return (["Women", "Men", "Mixed"] as const).map((g) => [
    g,
    rows[g]?.g ?? 0,
    rows[g]?.s ?? 0,
    rows[g]?.b ?? 0,
  ]);
}

/** Render a slider-outcome string that carries one <em>…</em> span,
 *  without raw HTML: split on the em tags and render real nodes. */
function emParts(html: string): ReactNode {
  const parts = html.split(/<em>(.*?)<\/em>/);
  return parts.map((p, i) =>
    i % 2 === 1 ? <em key={i}>{p}</em> : <span key={i}>{p}</span>,
  );
}

function AthleteChips({
  athletes,
  onOpen,
}: {
  athletes: MedalAthlete[];
  onOpen: (a: MedalAthlete) => void;
}) {
  if (athletes.length === 1) {
    const a = athletes[0];
    return (
      <div className="chs">
        <AthleteChip a={a} onOpen={onOpen} />
      </div>
    );
  }
  return (
    <details className="sq">
      <summary>Squad · {athletes.length} players</summary>
      <div className="chs">
        {athletes.map((a) => (
          <AthleteChip key={athleteKey(a)} a={a} onOpen={onOpen} />
        ))}
      </div>
    </details>
  );
}

function AthleteChip({
  a,
  onOpen,
}: {
  a: MedalAthlete;
  onOpen: (a: MedalAthlete) => void;
}) {
  return (
    <button type="button" className="ch" onClick={() => onOpen(a)}>
      {displayName(a)}
    </button>
  );
}

/** v1.4.168 — one pager UI for every paginated list on these pages:
 * prev/next + "Page n of m", in the design's tokens. Renders nothing
 * when there is a single page. The athlete explorer keeps the
 * design's "Show more" 24-at-a-time instead (already in the port). */
const LIST_PAGE_SIZE = 10;

function Pager({
  page,
  pages,
  onPage,
  label,
}: {
  page: number;
  pages: number;
  onPage: (p: number) => void;
  label: string;
}) {
  if (pages <= 1) return null;
  return (
    <nav className="pg" aria-label={label}>
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
        aria-label="Previous page"
      >
        ‹ Prev
      </button>
      <span aria-live="polite">
        Page {page + 1} of {pages}
      </span>
      <button
        type="button"
        disabled={page === pages - 1}
        onClick={() => onPage(page + 1)}
        aria-label="Next page"
      >
        Next ›
      </button>
    </nav>
  );
}

/** v1.4.168 — donut chart for the "Women, men, mixed" section.
 * Slices come from the same gender data as the cards below it. A
 * 0-medal gender (Glasgow Mixed) appears in the legend as 0 with no
 * slice — never an invented slice. Slice colours (recorded in
 * PATCH_NOTES §168): Women = orange #ff9a2e, Men = gold #f4bd4f,
 * Mixed = silver #d7e0ec. The legend carries the numbers in text,
 * so nothing is readable by colour alone. */
const GENDER_DONUT_COLORS: Record<string, string> = {
  Women: "#ff9a2e",
  Men: "#f4bd4f",
  Mixed: "#d7e0ec",
};

function GenderDonut({
  split,
  total,
}: {
  split: [string, number, number, number][];
  total: number;
}) {
  const R = 80;
  const C = 2 * Math.PI * R;
  let off = 0;
  const slices = split
    .filter(([, g, s, b]) => g + s + b > 0)
    .map(([label, g, s, b]) => {
      const v = g + s + b;
      const len = (v / total) * C;
      const el = (
        <circle
          key={label}
          r={R}
          cx="100"
          cy="100"
          fill="none"
          stroke={GENDER_DONUT_COLORS[label]}
          strokeWidth="26"
          strokeDasharray={`${Math.max(len - 1.5, 0.1)} ${C}`}
          strokeDashoffset={-off}
          transform="rotate(-90 100 100)"
        />
      );
      off += len;
      return el;
    });
  return (
    <div className="gd-chart">
      <svg
        viewBox="0 0 200 200"
        role="img"
        aria-label={`Medals by gender: ${split
          .map(([l, g, s, b]) => `${l} ${g + s + b}`)
          .join(", ")}`}
      >
        <circle
          r={R}
          cx="100"
          cy="100"
          fill="none"
          stroke="#ffffff14"
          strokeWidth="26"
        />
        {slices}
        <text x="100" y="97" textAnchor="middle" className="gd-total">
          {total}
        </text>
        <text x="100" y="119" textAnchor="middle" className="gd-total-sub">
          medals
        </text>
      </svg>
      <ul className="gd-legend">
        {split.map(([label, g, s, b]) => (
          <li key={label}>
            <i
              style={{ background: GENDER_DONUT_COLORS[label] }}
              aria-hidden="true"
            />
            <b>{label}</b>
            <span>
              {g + s + b} · {g}G · {s}S · {b}B
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MedalListItem({
  m,
  showSport,
  onOpen,
}: {
  m: MedalRow;
  showSport: boolean;
  onOpen: (a: MedalAthlete) => void;
}) {
  return (
    <li>
      <i className={`md ${m.kind}`} />
      <div>
        <b>
          {m.event}
          {showSport ? ` · ${m.sport}` : ""}
        </b>
        <small>
          {KIND_LABEL[m.kind]} · {m.date}
        </small>
        <AthleteChips athletes={m.athletes} onOpen={onOpen} />
      </div>
    </li>
  );
}

/** v1.4.168 — ring auto-advance, restored from v1.4.163 (§163.4).
 * The Defining Days ring's bubbles sit at fixed calendar positions
 * around the circle, so the ring does NOT physically spin — the
 * ACTIVE DAY auto-advances (the highlight moves, the centre date +
 * day card follow), exactly as the 163 ring's slide advanced.
 * Interval 5,200 ms (same as Golden Moments); the timer is a
 * setTimeout chain, so a manual jump reschedules the full interval.
 * Hover pauses with a 400 ms floor (on mouse-leave the ring waits
 * at least 400 ms before advancing); hidden tabs and
 * prefers-reduced-motion never auto-advance. There is no progress
 * bar in this design, so the timer has no visual bar.
 *
 * v1.4.181 — pause while the ring is off-screen. The day card
 * (#dc, key={cur}, no min-height) changes height per day, so an
 * advance while the user reads below the ring shoves everything
 * under them up/down (measured 390px: Glasgow 302–2,252px,
 * Aichi 445–1,349px per day). An IntersectionObserver on #ringw
 * (the circle — small enough to be fully visible on a phone when
 * the user is looking at the ring) clears the timer while no part
 * of the circle intersects the viewport and reschedules with the
 * remaining time when it comes back. No min-height on #dc: the
 * tallest Glasgow day is 2,252px, which would leave a huge empty
 * gap on quiet days. */
const RING_MS = 5200;
const RING_HOVER_FLOOR_MS = 400;

function DefiningDaysPage({ data }: { data: EditionDefiningDays }) {
  useGamesBody(data.bodyClass);
  const N = data.days.length;
  /* ---- constellation (golden-angle spiral, from the design) ---- */
  const sortedSports = useMemo(
    () =>
      [...data.trends].sort(
        (a, b) =>
          b.g + b.s + b.b - (a.g + a.s + a.b) || a.name.localeCompare(b.name),
      ),
    [data.trends],
  );
  const [cur, setCur] = useState(3);
  /* ---- ring auto-advance (v1.4.168, from v1.4.163) ---- */
  const curRef = useRef(3);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAtRef = useRef(0);
  const remainingRef = useRef(RING_MS);
  // v1.4.181: the ring circle, observed so the auto-advance pauses
  // while the ring is off-screen (see the header comment).
  const ringwRef = useRef<HTMLDivElement | null>(null);

  function schedule(ms: number) {
    if (timerRef.current) clearTimeout(timerRef.current);
    remainingRef.current = ms;
    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      show(curRef.current + 1);
    }, ms);
  }

  /** Pause the timer, keeping at least the 400 ms floor of the
   * remaining interval for when the user stops interacting. */
  function pauseTimer() {
    if (timerRef.current) clearTimeout(timerRef.current);
    remainingRef.current = Math.max(
      RING_HOVER_FLOOR_MS,
      remainingRef.current - (Date.now() - startedAtRef.current),
    );
  }

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!mq.matches && !document.hidden) schedule(RING_MS);
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        if (timerRef.current) clearTimeout(timerRef.current);
      } else if (!document.hidden) {
        schedule(RING_MS);
      }
    };
    const onVis = () => {
      if (!document.hidden && !mq.matches) schedule(remainingRef.current);
    };
    mq.addEventListener("change", onChange);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      mq.removeEventListener("change", onChange);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // v1.4.181 — pause the auto-advance while the ring is off-screen.
  // #ringw is the circle itself: threshold 0, so the timer runs while
  // any part of the circle intersects the viewport and stops the
  // moment it leaves entirely. Leaving keeps the remaining time
  // (same pauseTimer as hover); re-entering reschedules with it.
  // schedule() clears any previous timer first, so a re-entry
  // reschedule can never double-schedule. Without
  // IntersectionObserver (very old browsers) the previous behaviour
  // stands: the timer runs as before.
  useEffect(() => {
    const el = ringwRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        if (!mq.matches && !document.hidden) schedule(remainingRef.current);
      } else {
        pauseTimer();
      }
    });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // First paint matches the design: the top sport's detail panel
  // (mini-cards + medal list) is open, not the "tap a star" hint.
  const [selectedSport, setSelectedSport] = useState<string | null>(
    sortedSports[0]?.name ?? null,
  );
  const [topThree, setTopThree] = useState(false);
  const [sheetKey, setSheetKey] = useState<string | null>(null);
  const touchXRef = useRef<number | null>(null);

  const athletes = useMemo(() => buildAthletes(data.medals), [data.medals]);
  const athleteByKey = useMemo(
    () => new Map(athletes.map((a) => [a.key, a])),
    [athletes],
  );
  const sheetAthlete = sheetKey ? athleteByKey.get(sheetKey) : undefined;

  const dayMedals = (i: number) => data.medals.filter((m) => m.day === i);
  const dayCounts = (i: number) => {
    const c = { g: 0, s: 0, b: 0 };
    dayMedals(i).forEach((m) => c[m.kind]++);
    return c;
  };
  const cum: number[] = [];
  {
    let acc = 0;
    for (let i = 0; i < N; i++) {
      acc += dayMedals(i).length;
      cum.push(acc);
    }
  }
  const show = (i: number) => {
    const next = ((i % N) + N) % N;
    curRef.current = next;
    setCur(next);
    schedule(RING_MS);
  };
  const openAthlete = (a: MedalAthlete) => setSheetKey(athleteKey(a));

  const nodes = useMemo(() => {
    const lit = sortedSports.map((s) => ({
      name: s.name,
      total: s.g + s.s + s.b,
      g: s.g,
      s: s.s,
      b: s.b,
      dark: false,
    }));
    const dark = data.darkSports.map((name) => ({
      name,
      total: 0,
      g: 0,
      s: 0,
      b: 0,
      dark: true,
    }));
    return [...lit, ...dark];
  }, [sortedSports, data.darkSports]);
  const nodePos = (k: number) => {
    const r = k ? 66 * Math.sqrt(k) + 8 : 0;
    const a = k * 2.39996;
    return { x: 380 + r * Math.cos(a), y: 380 + r * Math.sin(a) };
  };
  const nodeR = (n: (typeof nodes)[number]) =>
    n.dark ? 15 : 12 + Math.sqrt(n.total) * 5.2;
  const topThreeTotal = sortedSports
    .slice(0, 3)
    .reduce((acc, s) => acc + s.g + s.s + s.b, 0);
  const selSport = selectedSport
    ? sortedSports.find((s) => s.name === selectedSport)
    : undefined;
  const selDark = selectedSport
    ? data.darkSports.includes(selectedSport)
    : false;
  /* v1.4.168: the constellation sport medal list paginates at 10 per
   * page when the selected sport has more than 10 medals (Athletics
   * 24 on Aichi, 16 on Glasgow); changing sport resets to page 1. */
  const [sportPage, setSportPage] = useState(0);
  const selectSport = (name: string | null) => {
    setSelectedSport(name);
    setSportPage(0);
  };
  const selSportRows = useMemo(() => {
    if (!selSport) return [];
    return data.medals
      .filter((m) => m.sport === selSport.name)
      .slice()
      .sort(
        (a, b) =>
          "gsb".indexOf(a.kind) - "gsb".indexOf(b.kind) || a.day - b.day,
      );
  }, [data.medals, selSport]);
  const sportPages = Math.max(
    1,
    Math.ceil(selSportRows.length / LIST_PAGE_SIZE),
  );
  const sportPageRows = selSportRows.slice(
    sportPage * LIST_PAGE_SIZE,
    sportPage * LIST_PAGE_SIZE + LIST_PAGE_SIZE,
  );

  /* ---- daily haul ---- */
  const medalDays = data.days
    .map((d, i) => ({ ...d, i, n: dayMedals(i).length }))
    .filter((d) => d.n > 0);
  const maxDay = Math.max(...medalDays.map((d) => d.n));
  const lastFour = medalDays.slice(-4);
  const lastFourGold = lastFour.reduce((acc, d) => acc + dayCounts(d.i).g, 0);
  const biggest = medalDays.reduce((a, b) => (b.n > a.n ? b : a), medalDays[0]);

  /* ---- trend table ---- */
  const [sortKey, setSortKey] = useState<"g" | "s" | "b" | "t">("t");
  const [sortDir, setSortDir] = useState(-1);
  /* v1.4.168: the trend table paginates at 10 rows per page; the
   * sort is preserved across pages and any sort change resets to
   * page 1. The "All sports" totals row stays outside the pages. */
  const [trendPage, setTrendPage] = useState(0);
  const applyTrendSort = (k: "g" | "s" | "b" | "t") => {
    if (sortKey === k) setSortDir(-sortDir);
    else {
      setSortKey(k);
      setSortDir(-1);
    }
    setTrendPage(0);
  };
  const trendRows = useMemo(() => {
    const rows = sortedSports.map((sp) => ({
      ...sp,
      t: sp.g + sp.s + sp.b,
    }));
    const key = sortKey === "t" ? "t" : sortKey;
    return [...rows].sort(
      (a, b) => sortDir * (a[key] - b[key]) || b.t - a.t || a.name.localeCompare(b.name),
    );
  }, [sortedSports, sortKey, sortDir]);
  const trendCell = (n: number, p: number | null) => {
    if (p == null)
      return (
        <td>
          <b>{n}</b>
          <span className="ar na">–</span>
        </td>
      );
    const d = n - p;
    const cls = d > 0 ? "up" : d < 0 ? "dn" : "eq";
    const arrow = d > 0 ? `↑${d}` : d < 0 ? `↓${-d}` : "→";
    return (
      <td className={cls}>
        <b>{n}</b>
        <span className="ar">{arrow}</span>
      </td>
    );
  };

  const split = genderSplit(data.medals);
  const s = data.slider;

  /* ---- near-miss slider ---- */
  const [slideVal, setSlideVal] = useState(s.value);
  const slidePct = (v: number) => ((v - s.min) / (s.max - s.min)) * 100;
  const slideGap = Math.round((s.bronze - slideVal) * 100);
  const slideOut =
    slideVal >= s.gold - 0.001
      ? s.goldTerritory
      : slideGap > 0
        ? `<em>${slideGap} cm</em> short of the bronze-winning mark.`
        : slideGap === 0
          ? s.atMark
          : s.pastBronze.replace("{gap}", String(-slideGap));  /* ---- near-miss roll-call filter ---- */
  const [fpFilter, setFpFilter] = useState("All");
  /* v1.4.168: the roll call paginates at 10 per page; a filter
   * change resets to page 1. */
  const [fpPage, setFpPage] = useState(0);
  const fpSports = [...new Set(data.nearMisses.map((x) => x.sport))];
  const fpSegments = [
    "All",
    ...fpSports.filter(
      (sp) => data.nearMisses.filter((x) => x.sport === sp).length >= 2,
    ),
    "Other",
  ];
  const fpShown = data.nearMisses.filter((x) =>
    fpFilter === "All"
      ? true
      : fpFilter === "Other"
        ? !fpSegments.slice(1, -1).includes(x.sport)
        : x.sport === fpFilter,
  );

  /* ---- explorer ---- */
  const [q, setQ] = useState("");
  const [medalFilter, setMedalFilter] = useState("");
  const [sportFilter, setSportFilter] = useState("");
  const [sortMode, setSortMode] = useState<"top" | "az">("top");
  const [lim, setLim] = useState(24);
  /* v1.4.175 — medal gleam, once, on the explorer monograms as they
     scroll into view (observeOnce: the rows render in a .map loop). */
  const explorerRef = useRef<HTMLDivElement | null>(null);
  const explorerRows = useMemo(() => {
    const query = q.trim().toLowerCase();
    const rows = athletes.filter(
      (x) =>
        x.display.toLowerCase().includes(query) &&
        (!medalFilter || x.counts[medalFilter as MedalKind] > 0) &&
        (!sportFilter || x.sports.includes(sportFilter)),
    );
    rows.sort((a, b) =>
      sortMode === "az"
        ? a.display.localeCompare(b.display)
        : b.medals.length - a.medals.length ||
            b.counts.g - a.counts.g ||
            b.counts.s - a.counts.s ||
            a.display.localeCompare(b.display),
    );
    return rows;
  }, [athletes, q, medalFilter, sportFilter, sortMode]);

  useEffect(() => {
    const root = explorerRef.current;
    if (!root) return;
    const cleanups = Array.from(root.querySelectorAll<HTMLElement>(".mono")).map((el) =>
      observeOnce(el),
    );
    return () => cleanups.forEach((fn) => fn());
  }, [lim, explorerRows]);

  /* v1.4.175 — Winning moments slideshow. Only photos that genuinely
     depict the caption: the two hero images are venue shots, the
     Vithya portrait is captioned as the athlete and her medal (never
     as the race), and the hub images are captioned as the sprinters
     they show. No photo exists of Kumkum Mohod's gold or of Vithya
     Ramraj's race, and Mirabai Chanu's only library photo is from
     2016 — none of those moments is captioned as a photo. */
  const moments: MomentSlide[] =
    data.page === "aichi"
      ? [
          { img: "/img/real-nagoya-stadium-1200.webp", alt: "Paloma Mizuho Stadium, Nagoya", caption: "Paloma Mizuho Stadium, Nagoya — the main stadium" },
          { img: "/img/real-vithya-ramraj.webp", alt: "Vithya Ramraj", caption: "Vithya Ramraj — 400m hurdles bronze medallist" },
          { img: "/img/hub-asian-games-2026.webp", alt: "Indian sprinter at Aichi-Nagoya 2026", caption: "India's sprinters at Aichi-Nagoya 2026" },
        ]
      : [
          { img: "/img/ovo-hydro-glasgow-1200.webp", alt: "The OVO Hydro, Glasgow", caption: "The OVO Hydro, Glasgow" },
          { img: "/img/real-glasgow-hampden.webp", alt: "Hampden Park, Glasgow", caption: "Hampden Park, Glasgow" },
          { img: "/img/hub-glasgow-2026.webp", alt: "Indian sprinter at Glasgow 2026", caption: "India's sprinters at Glasgow 2026" },
        ];

  const day = data.days[cur];
  const c = dayCounts(cur);
  const ms = dayMedals(cur);
  const n = ms.length;

  return (
    <div className="dd">
      {/* v1.4.171 — LA28-style hero (approved preview): stadium photo
          behind, eyebrow, huge title, medal-split bar, note, button,
          Games Overview card. No timer (past events), no scroll story.
          Page order: hero → ring. */}
      <section
        className="dd-hero-new"
        style={{ "--hero-photo": `url(${data.heroImage})` } as CSSProperties}
        aria-label={`${data.page === "aichi" ? "Aichi-Nagoya 2026 Asian Games" : "Glasgow 2026 Commonwealth Games"} hero`}
      >
        <div className="dd-hero-grid">
          <div>
            <p className="dd-hero-kicker">{data.heroKicker}</p>
            <h1>
              {data.total} medals.
              <br />
              One nation.
              <br />
              <span className="grad">One campaign.</span>
              <span className="status-badge completed">Completed</span>
            </h1>
            <div
              className="dd-cd-bar"
              role="group"
              aria-label={`India's medal split at ${data.page === "aichi" ? "Aichi-Nagoya" : "Glasgow"}`}
            >
              <div className="dd-cd-cell">
                <span className="num gold">{data.gold}</span>
                <span className="unit">Gold</span>
              </div>
              <div className="dd-cd-cell">
                <span className="num silver">{data.silver}</span>
                <span className="unit">Silver</span>
              </div>
              <div className="dd-cd-cell">
                <span className="num bronze">{data.bronze}</span>
                <span className="unit">Bronze</span>
              </div>
            </div>
            <p className="dd-cd-note">{firstSentence(data.intro)}</p>
            <a className="dd-btn-follow" href="#ring">
              Explore the Defining Days
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 4v15M6 13l6 6 6-6" /></svg>
            </a>
          </div>
          <div className="dd-overview" id="overview">
            <h2>Games Overview</h2>
            <div className="dd-ov-row">
              <span className="dd-ov-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg></span>
              <div>
                <div className="dd-ov-label">{data.overviewGames}</div>
                <div className="dd-ov-value">{data.overviewDates}</div>
              </div>
            </div>
            <div className="dd-ov-row">
              <span className="dd-ov-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0z" /><circle cx="12" cy="10" r="3" /></svg></span>
              <div>
                <div className="dd-ov-label">Host City</div>
                <div className="dd-ov-value">{data.overviewHost}</div>
              </div>
            </div>
            <div className="dd-ov-row">
              <span className="dd-ov-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M9 17h1M14 17h1" /></svg></span>
              <div>
                <div className="dd-ov-label">Venue</div>
                <div className="dd-ov-value">{data.heroCaption}</div>
              </div>
            </div>
            <div className="dd-ov-row">
              <span className="dd-ov-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><path d="M4 22v-7" /></svg></span>
              <div>
                <div className="dd-ov-label">Indian Athletes</div>
                <div className="dd-ov-value">
                  {data.overviewAthletes}
                  <small>{data.overviewAthletesSub}</small>
                </div>
              </div>
            </div>
          </div>
        </div>
        <p className="dd-hero-caption">{data.heroCaption}</p>
      </section>
      <main>
        {/* v1.4.189 — chapter rail (review), sticky on desktop, dropdown
            on mobile. Sits between the hero and the slideshow. */}
        <ChapterRail hasMedalTable={!!data.medalTable} />
        {/* v1.4.175 — Winning moments slideshow, first in <main>, before the ring. */}
        <GamesMomentsSlideshow slides={moments} total={data.total} />
        <section
          className="panel"
          id="ring"
          aria-label="Defining days"
          onMouseEnter={pauseTimer}
          onMouseLeave={() => schedule(remainingRef.current)}
        >
          <div className="pt">
            <div>
              <h2>Defining Days</h2>
              <p>
                The {N} days that shaped India’s {data.total} medals at{" "}
                {data.page === "aichi" ? "Aichi-Nagoya" : "Glasgow"}
              </p>
            </div>
            <div className="nv">
              <span>
                {cur + 1} / {N}
              </span>
              <button type="button" aria-label="Previous day" onClick={() => show(cur - 1)}>
                ‹
              </button>
              <button type="button" aria-label="Next day" onClick={() => show(cur + 1)}>
                ›
              </button>
            </div>
          </div>
          <div
            id="ringw"
            ref={ringwRef}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") show(cur + 1);
              if (e.key === "ArrowLeft") show(cur - 1);
            }}
          >
            <svg className="orb" viewBox="0 0 100 100" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="none"
                stroke="#ff9a2e66"
                strokeWidth=".45"
                strokeDasharray="1 2.4"
              />
            </svg>
            {data.days.map((d, i) => {
              const a = -Math.PI / 2 + (i * 2 * Math.PI) / N;
              return (
                <button
                  key={d.date}
                  type="button"
                  className={`bub${dayCounts(i).g ? " hg" : ""}${i === cur ? " on" : ""}`}
                  style={{
                    left: `${50 + 40 * Math.cos(a)}%`,
                    top: `${50 + 40 * Math.sin(a)}%`,
                  }}
                  data-i={i}
                  aria-label={`${d.date} — ${d.label}`}
                  onClick={() => show(i)}
                >
                  {d.date.split(" ")[0]}
                </button>
              );
            })}
            <div className="ctr">
              <div className="bg">{day.date.toUpperCase().replace(" ", " ")}</div>
              <small>
                {n ? `${day.label} · ${n} medal${n > 1 ? "s" : ""}` : day.label}
              </small>
              {n ? (
                <div className="tl">
                  <span className="g">{c.g}G</span>
                  <span className="s">{c.s}S</span>
                  <span className="b">{c.b}B</span>
                </div>
              ) : null}
            </div>
          </div>
          <div
            id="dc"
            key={cur}
            aria-live="polite"
            onTouchStart={(e) => {
              touchXRef.current = e.touches[0].clientX;
              pauseTimer();
            }}
            onTouchEnd={(e) => {
              if (touchXRef.current === null) return;
              const dx = e.changedTouches[0].clientX - touchXRef.current;
              touchXRef.current = null;
              if (Math.abs(dx) > 60) show(cur + (dx < 0 ? 1 : -1));
              else schedule(remainingRef.current);
            }}
          >
            <div className="k">{day.story.kick}</div>
            <h3>{day.story.title}</h3>
            <p>{day.story.text}</p>
            {n ? (
              <>
                <ul className="ml">
                  {ms.map((m, i) => (
                    <MedalListItem
                      key={`${m.event}‖${m.kind}‖${i}`}
                      m={m}
                      showSport={false}
                      onOpen={openAthlete}
                    />
                  ))}
                </ul>
                <p style={{ margin: "14px 0 0", fontSize: 15, color: "#9fa9cc" }}>
                  {n} medal{n > 1 ? "s" : ""} today. India’s total after this day: {cum[cur]}.
                </p>
              </>
            ) : null}
          </div>
        </section>

        <section className="sec" id="daily">
          <h2>Daily haul</h2>
          <p>Medals won on each day of the Games. Tap a bar to open that day.</p>
          <div className="dh">
            {medalDays.map((d) => {
              const cc = dayCounts(d.i);
              const u = 170 / maxDay;
              return (
                <button
                  key={d.date}
                  type="button"
                  className="dcol"
                  aria-label={`${d.date}: ${d.n} medals, ${cc.g} gold, ${cc.s} silver, ${cc.b} bronze`}
                  onClick={() => {
                    show(d.i);
                    document.getElementById("ring")?.scrollIntoView();
                  }}
                >
                  <b>{d.n}</b>
                  <div className="br">
                    {(["g", "s", "b"] as const).map((k) =>
                      cc[k] ? <i key={k} className={k} style={{ height: `${cc[k] * u}px` }} /> : null,
                    )}
                  </div>
                  <small>{d.date.split(" ")[0]}</small>
                </button>
              );
            })}
          </div>
          <div className="dn">
            <b>
              {lastFourGold} of India’s {data.gold} golds
            </b>{" "}
            came in the last four medal days ({lastFour[0].date} to{" "}
            {lastFour[lastFour.length - 1].date}). The biggest day was {biggest.date}:{" "}
            {dayCounts(biggest.i).g} golds and {biggest.n} medals.
          </div>
        </section>

        <section className="sec" id="constellation">
          <h2>Sport constellation</h2>
          <p>
            {sortedSports.length} sports lit up and {data.darkSports.length} went dark. Each
            star is a sport, sized by its {data.page === "aichi" ? "2026" : "2026"} medals and
            ringed in gold, silver and bronze. Tap a star and its medal list opens right below,
            with every athlete.
          </p>
          <div className="cons">
            <LazyViz
              label="constellation"
              fallback={
                <p className="n2">
                  {sortedSports.slice(0, 3).map((sp) => `${sp.name} (${sp.g + sp.s + sp.b})`).join(", ")} together contributed {topThreeTotal} of India’s {data.total} medals.
                </p>
              }
            >
            <svg id="sv" viewBox="0 0 760 760" role="group" aria-label="Sports constellation">
              {nodes.map((o, k) => {
                const { x, y } = nodePos(k);
                const R = nodeR(o);
                const rr = R * 0.72;
                const C = 2 * Math.PI * rr;
                let off = 0;
                const rings = (["g", "s", "b"] as const).map((ty) => {
                  const v = o[ty];
                  if (!v) return null;
                  const L = (v / o.total) * C;
                  const col = { g: "#f4bd4f", s: "#d7e0ec", b: "#c77a50" }[ty];
                  const el = (
                    <circle
                      key={ty}
                      r={rr}
                      fill="none"
                      stroke={col}
                      strokeWidth={R * 0.56}
                      strokeDasharray={`${Math.max(L - 1.5, 0.1)} ${C}`}
                      strokeDashoffset={-off}
                      transform="rotate(-90)"
                    />
                  );
                  off += L;
                  return el;
                });
                return (
                  <g
                    key={o.name}
                    className={`nd${o.dark ? " dark" : ""}${topThree && k > 2 ? " dim" : ""}${selectedSport === o.name ? " sel" : ""}`}
                    data-k={k}
                    tabIndex={0}
                    role="button"
                    aria-label={o.name}
                    transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
                    onClick={() => {
                      setTopThree(false);
                      selectSport(o.name);
                      document.getElementById("ci")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setTopThree(false);
                        selectSport(o.name);
                      }
                    }}
                  >
                    <circle className="h" r={R + 4} />
                    {rings}
                    <text y={R + 24}>{o.name}</text>
                  </g>
                );
              })}
            </svg>
            </LazyViz>
            <div className="ci" id="ci">
              {topThree ? (
                <>
                  <h3>
                    {topThreeTotal} of {data.total}
                  </h3>
                  <div className="t">{topThreeTotal}</div>
                  <p>
                    {sortedSports
                      .slice(0, 3)
                      .map((sp) => `${sp.name} (${sp.g + sp.s + sp.b})`)
                      .join(", ")}{" "}
                    together contributed more than half of India’s medals.
                  </p>
                </>
              ) : selDark ? (
                <>
                  <h3>{selectedSport}</h3>
                  <div className="t">0</div>
                  <p>
                    Won medals at {data.prevFull}, but none in 2026.
                  </p>
                </>
              ) : selSport ? (
                <>
                  <h3>{selSport.name}</h3>
                  <div className="t">{selSport.g + selSport.s + selSport.b}</div>
                  <p>
                    {selSport.g} gold · {selSport.s} silver · {selSport.b} bronze
                  </p>
                  <div className="mvr">
                    {(
                      [
                        ["Gold", selSport.g, selSport.prev[0]],
                        ["Silver", selSport.s, selSport.prev[1]],
                        ["Bronze", selSport.b, selSport.prev[2]],
                        ["Total", selSport.g + selSport.s + selSport.b, selSport.prevTotal],
                      ] as [string, number, number | null][]
                    ).map(([label, now, prev]) => {
                      if (prev == null)
                        return (
                          <div key={label}>
                            <span>{label}</span>
                            <b>{now}</b>
                            <em>no {data.prevFull.split(" ")[1]} split</em>
                          </div>
                        );
                      const d = now - prev;
                      const cls = d > 0 ? "up" : d < 0 ? "dn" : "";
                      return (
                        <div key={label} className={cls}>
                          <span>{label}</span>
                          <b>
                            {now}
                            <i>{d > 0 ? `↑${d}` : d < 0 ? `↓${-d}` : "→"}</i>
                          </b>
                          <em>
                            {prev} in {data.prevFull.split(" ")[1]}
                          </em>
                        </div>
                      );
                    })}
                  </div>
                  <ul className="ml">
                    {sportPageRows.map((m, i) => (
                      <MedalListItem
                        key={`${m.event}‖${m.kind}‖${i}`}
                        m={m}
                        showSport={false}
                        onOpen={openAthlete}
                      />
                    ))}
                  </ul>
                  <Pager
                    page={sportPage}
                    pages={sportPages}
                    onPage={setSportPage}
                    label={`${selSport.name} medal list pages`}
                  />
                  {selSport.note ? <p className="n2">{selSport.note}</p> : null}
                </>
              ) : (
                <>
                  <h3>{sortedSports[0].name}</h3>
                  <div className="t">
                    {sortedSports[0].g + sortedSports[0].s + sortedSports[0].b}
                  </div>
                  <p>
                    {sortedSports[0].g} gold · {sortedSports[0].s} silver ·{" "}
                    {sortedSports[0].b} bronze
                  </p>
                  <p className="n2">Tap a star to open its medal list.</p>
                </>
              )}
            </div>
            <button
              type="button"
              className="tg"
              aria-pressed={topThree}
              onClick={() => {
                const on = !topThree;
                setTopThree(on);
                if (on) selectSport(null);
              }}
            >
              Show the three that carried the field
            </button>
          </div>
        </section>

        <section className="sec" id="trend">
          <h2>Up or down?</h2>
          <p>
            Every sport’s gold, silver, bronze and total medals in 2026, with the change against{" "}
            {data.prevFull}. Tap a column to sort, or tap a sport to open it in the constellation.
          </p>
          <LazyViz
            label="trend"
            fallback={
              <p className="n2">
                India won {data.total} medals ({data.gold} gold, {data.silver} silver, {data.bronze} bronze) at {data.page === "aichi" ? "Aichi-Nagoya" : "Glasgow"}, against {data.prevTotals[0] + data.prevTotals[1] + data.prevTotals[2]} at {data.prevFull}.
              </p>
            }
          >
          <div className="tw">
            <table className="tt">
              <thead>
                <tr>
                  <th>Sport</th>
                  {(["g", "s", "b", "t"] as const).map((k) => (
                    <th
                      key={k}
                      aria-sort={
                        sortKey === k ? (sortDir < 0 ? "descending" : "ascending") : "none"
                      }
                    >
                      <button
                        type="button"
                        data-k={k}
                        onClick={() => applyTrendSort(k)}
                      >
                        {k === "t" ? "Total" : k.toUpperCase()}
                        {sortKey === k ? (sortDir < 0 ? " ▼" : " ▲") : ""}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {trendRows
                  .slice(
                    trendPage * LIST_PAGE_SIZE,
                    trendPage * LIST_PAGE_SIZE + LIST_PAGE_SIZE,
                  )
                  .map((x) => (
                    <tr key={x.name}>
                      <td>
                        <button
                          type="button"
                          className="sl"
                          onClick={() => {
                            selectSport(x.name);
                            setTopThree(false);
                            document
                              .getElementById("constellation")
                              ?.scrollIntoView({ behavior: "smooth" });
                          }}
                        >
                          {x.name}
                        </button>
                      </td>
                      {trendCell(x.g, x.prev[0])}
                      {trendCell(x.s, x.prev[1])}
                      {trendCell(x.b, x.prev[2])}
                      {trendCell(x.t, x.prevTotal)}
                    </tr>
                  ))}
                <tr className="tot">
                  <td>All sports</td>
                  {trendCell(data.gold, data.prevTotals[0])}
                  {trendCell(data.silver, data.prevTotals[1])}
                  {trendCell(data.bronze, data.prevTotals[2])}
                  {trendCell(data.total, data.prevTotals[0] + data.prevTotals[1] + data.prevTotals[2])}
                </tr>
              </tbody>
            </table>
          </div>
          <Pager
            page={trendPage}
            pages={Math.max(1, Math.ceil(trendRows.length / LIST_PAGE_SIZE))}
            onPage={setTrendPage}
            label="Trend table pages"
          />
          </LazyViz>
          <p className="n2">
            A dash means the {data.prevFull} gold, silver or bronze split for that sport is not
            in the recap’s source; its total still compares. {data.prevFull} totals follow the
            recap ({data.prevTotals[0] + data.prevTotals[1] + data.prevTotals[2]} medals; one
            outlet lists {data.page === "aichi" ? "107" : "61"}).{" "}
            {data.page === "aichi"
              ? "Tennis, equestrian and canoeing won medals at Hangzhou but none in 2026."
              : "Wrestling, table tennis, badminton, hockey, squash and cricket won medals at Birmingham but are not on the Glasgow programme; bowls was retained and won no medals."}
          </p>
        </section>

        <section className="sec" id="gender">
          <h2>Women, men, mixed</h2>
          <p>
            {data.page === "aichi"
              ? "India’s medals split almost perfectly in two, and the women won the most golds."
              : "The women won the most golds — 8 of India’s 13 — while the men won the most medals."}
          </p>
          <LazyViz
            label="gender"
            fallback={
              <p className="n2">
                {split.filter(([, g, s, b]) => g + s + b > 0).map(([label, g, s, b]) => `${label}: ${g + s + b} medals (${g} gold, ${s} silver, ${b} bronze)`).join(" · ")}
              </p>
            }
          >
            <GenderDonut split={split} total={data.total} />
          </LazyViz>
          <div className="gt">
            {split
              .filter(([, g, s, b]) => g + s + b > 0)
              .map(([label, g, s, b], i) => (
                <div key={label} className={`gc${i === 0 ? " hl" : ""}`}>
                  <small>{label}</small>
                  <div className="n">{g + s + b}</div>
                  <div className="pl">
                    <i className="g">{g}G</i>
                    <i className="s">{s}S</i>
                    <i className="b">{b}B</i>
                  </div>
                </div>
              ))}
          </div>
        </section>

        <section className="sec" id="records">
          <h2>Records</h2>
          <p>Marks flagged as Asian records (AsR) or Games records (GR) in the published results tables.</p>
          <div className="rcs">
            {data.records.map((r) => (
              <div key={r.name + r.value} className="rc">
                <span className={`tag${r.tag === "GR" ? " gr" : ""}`}>{r.tag}</span>
                <div>
                  <b>{r.name}</b>
                  <small>{r.note}</small>
                </div>
                <span className="v">{r.value}</span>
              </div>
            ))}
          </div>
        </section>

        {data.medalTable ? (
          <section className="sec" id="table">
            <h2>The medal table</h2>
            <p>{data.medalTableNote}</p>
            <div className="tw">
              <table className="mt2">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Nation</th>
                    <th>G</th>
                    <th>S</th>
                    <th>B</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.medalTable.map((r, i) => (
                    <tr key={r[0]} className={r[0] === "India" ? "in" : undefined}>
                      <td>{i + 1}</td>
                      <td>{r[0]}</td>
                      <td>{r[1]}</td>
                      <td>{r[2]}</td>
                      <td>{r[3]}</td>
                      <td>{r[1] + r[2] + r[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section className="sec" id="stars">
          <h2>{data.starsHeading}</h2>
          <p>{data.starsIntro}</p>
          <div className="stc">
            {data.stars.map((st) => {
              const info = athletes.find((x) => x.display === st.name);
              const counts = info?.counts ?? { g: 0, s: 0, b: 0 };
              return (
                <button
                  key={st.name}
                  type="button"
                  className="st1 ch"
                  onClick={() => {
                    if (info) setSheetKey(info.key);
                  }}
                >
                  <b>{st.name}</b>
                  <div className="pl">
                    {counts.g ? <i className="g">{counts.g}G</i> : null}
                    {counts.s ? <i className="s">{counts.s}S</i> : null}
                    {counts.b ? <i className="b">{counts.b}B</i> : null}
                  </div>
                  <span>{st.copy}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="sec" id="near">
          <h2>Near misses</h2>
          <p>{data.nearIntro}</p>
          <div className="rw">
            <div className="k">The closest of all</div>
            <h3>
              {data.page === "aichi" ? "Four centimetres" : "Thirty-eight centimetres"}
            </h3>
            <p className="rp">{s.intro}</p>
            <div className="run">
              <div className="rl" />
              <div
                className="gapb"
                style={{
                  left: `${slidePct(Math.min(slideVal, s.bronze))}%`,
                  width: `${Math.abs(slidePct(s.bronze) - slidePct(slideVal))}%`,
                }}
              />
              <div className="mk tan" style={{ left: `${slidePct(s.bronze)}%` }}>
                <b>
                  Bronze {s.bronze.toFixed(2)}
                  {s.unit}
                </b>
                <i />
              </div>
              <div className="mk gd2" style={{ left: `${slidePct(s.gold)}%` }}>
                <b>
                  Gold {s.gold.toFixed(2)}
                  {s.unit}
                </b>
                <i />
              </div>
              <div
                className={`mk me${slideVal >= s.bronze ? " won" : ""}`}
                style={{ left: `${slidePct(slideVal)}%` }}
              >
                <i />
                <b>
                  {s.name.split(" ")[0]} {slideVal.toFixed(2)}
                  {s.unit}
                </b>
              </div>
              <span className="ax l">
                {s.min.toFixed(2)}
                {s.unit}
              </span>
              <span className="ax r">
                {s.max.toFixed(2)}
                {s.unit}
              </span>
            </div>
            <input
              className="rng"
              type="range"
              min={s.min}
              max={s.max}
              step={s.step}
              value={slideVal}
              aria-label={`${s.name}’s mark in ${s.unit.trim()}`}
              onChange={(e) => setSlideVal(+e.target.value)}
            />
            <div className="out" aria-live="polite">
              {emParts(slideOut)}
            </div>
            <p className="warn">{s.warn}</p>
          </div>
          <h3 className="sh2">Decided by a whisker</h3>
          <div className="dec">
            {data.whiskers.map((d) => (
              <article key={d.name} className="dc">
                <span className={`tg2 ${d.kept ? "ok" : "no"}`}>{d.tag}</span>
                <div className="sc">{d.score}</div>
                <b>{d.name}</b>
                <small>{d.event}</small>
                <small>{d.detail}</small>
              </article>
            ))}
          </div>
          <h3 className="sh2">Fourth-place roll call</h3>
          <div className="sg" role="group" aria-label="Filter by sport">
            {fpSegments.map((k) => (
              <button
                key={k}
                type="button"
                data-k={k}
                aria-pressed={fpFilter === k}
                onClick={() => {
                  setFpFilter(k);
                  setFpPage(0);
                }}
              >
                {k}
              </button>
            ))}
          </div>
          <ul className="fp">
            {fpShown
              .slice(
                fpPage * LIST_PAGE_SIZE,
                fpPage * LIST_PAGE_SIZE + LIST_PAGE_SIZE,
              )
              .map((x) => (
                <li key={`${x.name}‖${x.event}`}>
                  <span className="fn">4</span>
                  <div>
                    <b>{x.name}</b>
                    <small>
                      {x.event} · {x.sport}
                      {x.note ? ` — ${x.note}` : ""}
                    </small>
                  </div>
                  <span className="fv">{x.mark}</span>
                </li>
              ))}
          </ul>
          <Pager
            page={fpPage}
            pages={Math.max(1, Math.ceil(fpShown.length / LIST_PAGE_SIZE))}
            onPage={setFpPage}
            label="Fourth-place roll call pages"
          />
          <p className="n2">{data.nearFooter}</p>
          {data.nearNote ? <p className="n2">{data.nearNote}</p> : null}
        </section>

        {data.para ? (
          <section className="sec" id="para">
            <h2>What came next</h2>
            <p>
              A month later India returned to Aichi-Nagoya for the Asian Para Games, 18 to 24
              October 2026.
            </p>
            <div className="pg">
              <div className="gc w">
                <small>India at the 2026 Asian Para Games</small>
                <div className="n">{data.para.total}</div>
                <small>
                  medals · fourth in the table · India’s best haul at the Games
                </small>
              </div>
              <div className="gc">
                <small>Gold</small>
                <div className="n">{data.para.g}</div>
              </div>
              <div className="gc">
                <small>Silver</small>
                <div className="n">{data.para.s}</div>
              </div>
              <div className="gc">
                <small>Bronze</small>
                <div className="n">{data.para.b}</div>
              </div>
              <div className="gc">
                <small>Athletes</small>
                <div className="n">{data.para.athletes}</div>
                <small>in {data.para.sports} sports</small>
              </div>
              <div
                className="gc w"
                style={{ background: "#ffffff0a", borderColor: "var(--ln)" }}
              >
                <small>
                  First gold: {data.para.firstGold} {data.para.flags}
                </small>
              </div>
            </div>
          </section>
        ) : null}

        <section className="sec" id="who">
          <h2>Athlete explorer</h2>
          <p>
            {data.medalsIntro} Every medallist and squad member, {athletes.length} names.
            Search, filter by medal or sport, then tap anyone for their full medal story.
          </p>
          <input
            className="srch"
            type="search"
            placeholder="Search an athlete…"
            aria-label="Search athletes"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLim(24);
            }}
          />
          <div className="fl">
            <div className="sg" role="group" aria-label="Filter by medal">
              {[
                ["", "All"],
                ["g", "Gold"],
                ["s", "Silver"],
                ["b", "Bronze"],
              ].map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  data-v={v}
                  aria-pressed={medalFilter === v}
                  onClick={() => {
                    setMedalFilter(v);
                    setLim(24);
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
            <select
              className="fsel"
              aria-label="Filter by sport"
              value={sportFilter}
              onChange={(e) => {
                setSportFilter(e.target.value);
                setLim(24);
              }}
            >
              <option value="">All sports</option>
              {[...new Set(data.medals.map((m) => m.sport))]
                .sort()
                .map((sp) => (
                  <option key={sp}>{sp}</option>
                ))}
            </select>
            <div className="sg" role="group" aria-label="Sort">
              {[
                ["top", "Most medals"],
                ["az", "A–Z"],
              ].map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  data-v={v}
                  aria-pressed={sortMode === v}
                  onClick={() => {
                    setSortMode(v as "top" | "az");
                    setLim(24);
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="cnt" aria-live="polite">
            {explorerRows.length} athlete{explorerRows.length === 1 ? "" : "s"}
          </div>
          <div className="ag" ref={explorerRef}>
            {explorerRows.slice(0, lim).map((x) => (
              <button
                key={x.key}
                type="button"
                className="ac ch"
                onClick={() => setSheetKey(x.key)}
              >
                <span className={`mono ${x.best} mi-gleam`}>{monogram(x.display)}</span>
                <div>
                  <b>{x.display}</b>
                  <small>
                    {x.sports.slice(0, 2).join(" · ")}
                    {x.sports.length > 2 ? ` +${x.sports.length - 2}` : ""}
                  </small>
                </div>
                <span className="mdl">
                  {x.medals
                    .slice()
                    .sort((a, b) => "gsb".indexOf(a.kind) - "gsb".indexOf(b.kind))
                    .map((m, i) => (
                      <i key={i} className={m.kind} />
                    ))}
                </span>
              </button>
            ))}
            {explorerRows.length === 0 ? (
              <p style={{ color: "#9fa9cc", gridColumn: "1/-1" }}>No athlete found.</p>
            ) : null}
          </div>
          <button
            type="button"
            className="more"
            hidden={explorerRows.length <= lim}
            onClick={() => setLim(lim + 24)}
          >
            Show more
          </button>
        </section>
      </main>
      <div className="pagefoot">
        <div className="wrap footerline">
          <b>MOMENTUM INDIA · THE SPORTING STORY, IN FULL.</b>
          {/* v1.4.189 — Glasgow is a completed archive (review): the
              Games-page side of the fix — the homepage note is H1-held
              and untouched. Links the page to its medal-history home. */}
          {data.page === "glasgow" ? (
            <span>
              Completed archive — <Link href="/legacy">India’s medal legacy</Link>
            </span>
          ) : null}
          <span>{data.sources}</span>
          {data.paraSources ? <span>{data.paraSources}</span> : null}
        </div>
      </div>
      <div id="ov" className={sheetAthlete ? "on" : ""} onClick={() => setSheetKey(null)} />
      <div
        id="sh"
        className={sheetAthlete ? "on" : ""}
        role="dialog"
        aria-modal="true"
        aria-label="Athlete medals"
      >
        <button type="button" className="x" aria-label="Close" onClick={() => setSheetKey(null)}>
          ✕
        </button>
        {sheetAthlete ? (
          <div id="shc">
            <div className="sht">
              <span className={`mono big ${sheetAthlete.best}`}>
                {monogram(sheetAthlete.display)}
              </span>
              <div>
                <h3>
                  {sheetAthlete.slug ? (
                    <Link href={`/athletes/${sheetAthlete.slug}`}>{sheetAthlete.display}</Link>
                  ) : (
                    sheetAthlete.display
                  )}
                </h3>
                <div className="pl">
                  {sheetAthlete.counts.g ? (
                    <i className="g">{sheetAthlete.counts.g} gold</i>
                  ) : null}
                  {sheetAthlete.counts.s ? (
                    <i className="s">{sheetAthlete.counts.s} silver</i>
                  ) : null}
                  {sheetAthlete.counts.b ? (
                    <i className="b">{sheetAthlete.counts.b} bronze</i>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="tags">
              {sheetAthlete.sports.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
            <ul className="tlm">
              {sheetAthlete.medals
                .slice()
                .sort((a, b) => a.day - b.day)
                .map((m, i) => (
                  <li key={`${m.event}‖${m.kind}‖${i}`} className={m.kind}>
                    <b>{m.event}</b>
                    <small>
                      {KIND_LABEL[m.kind]} · {m.sport} · {m.date}
                    </small>
                    {m.athletes.length > 1 ? (
                      <div className="chs">
                        {m.athletes
                          .filter((y) => athleteKey(y) !== sheetAthlete.key)
                          .map((y) => (
                            <AthleteChip key={athleteKey(y)} a={y} onOpen={openAthlete} />
                          ))}
                      </div>
                    ) : null}
                    <button
                      type="button"
                      className="see-day"
                      onClick={() => {
                        setSheetKey(null);
                        show(m.day);
                        document.getElementById("ring")?.scrollIntoView();
                      }}
                    >
                      See that day ›
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function AsianGames2026() {
  return <DefiningDaysPage data={AICHI} />;
}

export function CommonwealthGames2026() {
  return <DefiningDaysPage data={GLASGOW} />;
}
