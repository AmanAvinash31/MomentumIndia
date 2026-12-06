/**
 * Momentum India homepage — v1.4.88 (F1-inspired redesign, v20).
 *
 * Ported from the approved f1-inspired-homepage-preview (22 Nov 2026):
 * six Stories bubbles, a photo hero with the live scorecard, the medal
 * standings bento with What-If, the Follow India carousel, a For-you
 * picker, text Desk news cards, the Play teaser, Athletes to Watch,
 * then the kept v18 sections (Event Centre, featured majors, deadlines,
 * Road to LA 2028, Legacy, Golden Moments, Grassroots + the para/women's
 * visibility card), the Start-here beginner hub, the AI Desk and the
 * closing. The masthead and the 30-second film hero are gone (the film
 * asset stays in the repo, unimported). Everything is date-driven from
 * the visitor's date and the verified datasets — the preview's 22 Nov
 * anchor is NOT the page's data.
 *
 * v1.4.93 (modern homepage elements, ported from the approved
 * modern-homepage-elements-preview): the standings are a reactive bento
 * grid (count-up tally, split reveal, What-If switch, next-major
 * countdown, directory tile); a pure-CSS marquee of verified facts
 * ran after the hero until v1.4.99, when it was removed at Aman's
 * instruction ("Remove the orange ticker", 23 Nov 2026); Athletes to
 * Watch is a scroll-snap filmstrip;
 * sections scroll-reveal; the hero headline staggers in word by word;
 * the scorecard and Desk news cards carry a cursor-follow spotlight
 * and a scroll progress bar runs along the top. The live ticker was
 * removed in v1.4.93 at Aman's instruction ("Dont want live ticker") —
 * the Wellington live item, Desk results and upcoming events still
 * reach the page through the hero, the Desk news cards and the Follow
 * India carousel — and the countdown strip was folded into the bento,
 * so the countdown lives only there.
 *
 * v1.4.111: the static ticker strip (v1.4.96, below the header) was
 * removed at Aman's instruction — the component, its CSS and its
 * render slot are gone; the Stories row now leads the homepage.
 *
 * The v18 sections below (Event Centre, featured majors, deadlines,
 * Desk news wire, Legacy, Golden Moments, Grassroots) keep the
 * direction-4 preview's markup and classes (see
 * client/src/mi-home-v18.css, scoped under .mi-home-v18), wired to
 * the site's live data — the 389-event 2026–27 directory API (333 for
 * 2026, 56 for 2027) for On now / featured / calendar, the Desk wire
 * + seeded articles for news, the site's legacy
 * data for the 1,507 totals, and the site's MOMENTS for the slideshow.
 *
 * The 15-Nov snapshot embedded in the preview is NOT the page's data: the
 * directory, results and news all roll with the visitor's date (15-minute
 * refetch + IST-midnight reload, silent — no stamps). Where a section has no
 * site source, the preview's data is used verbatim and flagged in a comment:
 *  - Khelo India Para Games (v-322): the directory carries no dates
 *    for it — the 3rd edition is December/January in New Delhi with
 *    exact dates TBA (SAI EoI 25 Aug 2026) — so no featured card ever
 *    shows dates for it. The 14–21 Dec 2026 dates once carried here
 *    belonged to the 2023 first edition and were removed in v1.4.144.
 *  - Commonwealth 602 (215/207/180): CWG_HISTORY now carries Glasgow
 *    2026 as concluded with 13/17/9 (v1.4.18), so the homepage total is
 *    computed from the dataset (sumEditions(CWG)) instead of a hardcode.
 *  - The two chess deadline notes ("hard cutoff 22 Nov, 5 PM…") come from
 *    the server's registration overrides, which the directory API does not
 *    expose as text — carried as a two-entry lookup below.
 *  - The India outline + city centres for the On-now map (lib/india-map.ts)
 *    are the preview's geocoded data, verbatim.
 *
 */
import { useState, useMemo, useEffect, useRef, useCallback, type ReactNode, type RefObject } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
/* v1.4.116: Leaflet was statically imported here, and Home is statically
   imported by App.tsx — so the 44 KiB leaflet-vendor chunk (plus its
   7 KiB render-blocking CSS) shipped on every page although only the
   on-now map, below the fold, uses it. The value import is now dynamic
   (inside the map effect below); this is a type-only import, so it
   pulls no code. */
import type L from "leaflet";
import { useAfterFirstPaint } from "@/hooks/use-after-first-paint";
import { ARTICLES, fmtDate, readTime, type Article } from "@/data";
import { MOMENTS } from "@/data/rise";
import { Img, useCountdown } from "@/components/site";
import { apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
// v1.4.22: portrait photos get a 2/3 frame so the subject is never
// sliced by the 16/9 / 16/10 cover crop (see @/lib/image-fit).
import { storyCardAspectClass, responsiveSrcSet } from "@/lib/image-fit";
import {
  todayIstIso,
  msUntilNextIstMidnight,
  liveStatus,
  hasProposedWindow,
  isTentative,
  weekEvents,
  deadlineMonthGrid,
  currentMonthDeadlines,
  effectiveDeadlineOf,
  daysUntilDeadline,
  paginate,
} from "@shared/events-directory";
import type { DirectoryPageEvent } from "@/components/events/events-types";
import { CITY_COORDS, INDIA_MAP_PATH, decideOnnowLabelPlacements, onnowLabelWidth, onnowMarkerBox, placeMapLabel, projXY } from "@/lib/india-map";
import { StoriesRow, type FanIdentity } from "@/components/stories-row";
import { MedalTallyWidget } from "@/components/medal-tally-widget";
import { RoadToLACluster } from "@/components/la28-cluster";
import { F1Hero, FollowIndiaCarousel, AthletesWatch, F1Closing } from "@/components/home-f1";
import { ForYou, PlayTeaser, StartHere, AiDesk, type PickerSport } from "@/components/home-f1-ai";
import "../mi-home-v18.css";
import "../mi-home-v20.css";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayNum(s: string | null | undefined): number | null {
  if (!s) return null;
  const p = s.split("-");
  return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
}
/** "2026-11-14" -> "14 Nov 2026" (the ticker / deadline date style). */
function fmtDay(s: string | null | undefined): string {
  if (!s) return "";
  const p = s.split("-");
  return `${+p[2]} ${MONTHS[+p[1] - 1]} ${p[0]}`;
}
/** "2026-11-14" -> "14 NOV 2026" (the Desk card date style). */
function fmtDayCaps(s: string | null | undefined): string {
  if (!s) return "";
  const p = s.split("-");
  return `${+p[2]} ${MONTHS[+p[1] - 1].toUpperCase()} ${p[0]}`;
}
function fmtRange(a: string | null | undefined, b: string | null | undefined): string {
  if (!a) return "";
  if (!b || a === b) return fmtDay(a);
  const pa = a.split("-"), pb = b.split("-");
  if (pa[0] === pb[0] && pa[1] === pb[1]) return `${+pa[2]}–${+pb[2]} ${MONTHS[+pa[1] - 1]} ${pa[0]}`;
  return `${fmtDay(a)} – ${fmtDay(b)}`;
}
function localIso(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
/** "INR 200 per person" -> "₹200 per person" (the dataset writes INR; the preview writes ₹). */
function feeDisplay(fee: string | null | undefined): string {
  if (!fee) return "not published";
  let out = fee.replace(/INR/g, "₹");
  if (out.startsWith("Ordinary ")) out = "ordinary " + out.slice("Ordinary ".length);
  return out;
}


/* v1.4.99: the two closest near misses (the preview's "width of a
   medal") were removed with the homepage LegacySection at Aman's
   instruction ("Remove", 23 Nov 2026, from a photo of the section).
   The full near-miss list stays on /legacy. */

/* Grassroots figures, as carried on the site today (Facilities section:
   "99 open SAI centres and 214 Khelo India academies nationwide"; the
   ₹29,054 cr Khelo India 2026–31 outlay is the published figure). */
const SAI_CENTRES = 99;
const KHELO_ACADEMIES = 214;
const KHELO_OUTLAY = "₹29,054 cr";

/* ------------------------------------------------------------------ */
/* Featured majors (v1.4.20 — 2027 set). Each maps to a directory event
   by id; the card shows the preview's display name and the directory
   record's dates / city / sport. The 39th National Games (v-347)
   carries the proposed 10–30 Mar 2027 window (TBA, pending PMO
   confirmation) from the directory. Multi-country / multi-venue
   records resolve to "Multiple" / "TBC" in the directory, so the
   card falls back to the display city below (see FeaturedMajors).
   v1.4.21: a featured TBA record shows a "Dates TBA" chip and its
   window labelled "Proposed …" — never a bare range, never a countdown. */
const FEATURED = [
  { id: "v-377", name: "ICC Men's Cricket World Cup 2027", sport: "Cricket", city: "Johannesburg" },
  { id: "v-370", name: "World Athletics Championships 2027", sport: "Athletics", city: "Beijing" },
  { id: "v-347", name: "39th National Games 2027", sport: "Multi-sport", city: "Meghalaya" },
  { id: "v-345", name: "India Open 2027", sport: "Badminton", city: "New Delhi" },
] as const;

/* Names as they appear in the directory, so On now never repeats a
   featured major (the preview's FIXTURE_DIR_NAMES). */
const FIXTURE_DIR_NAMES = [
  "ICC Men's Cricket World Cup 2027",
  "World Athletics Championships 2027",
  "39th National Games 2027",
  "India Open 2027 (BWF World Tour Super 750)",
];

/* The two chess deadline notes, from the server's registration overrides
   (server/registration-overrides.ts). The directory API exposes the
   corrected deadline but not the note text, so the notes are carried here
   — keyed by event id, used only on the homepage deadline list. */
const DEADLINE_NOTES: Record<string, string> = {
  "v-288": "Entries via state associations for AICF-registered players; hard cutoff 22 Nov, 5 PM.",
  "v-289": "Entries via state associations; hard cutoff 22 Nov, 5 PM.",
};

/* Golden Moments: the preview's 8 slides are the site's MOMENTS minus
   Birmingham 2022 and Paris 2024 (the preview skips both). */
const GOLDEN_YEARS = ["1928", "1958", "1980", "2008", "2010", "2016", "2021", "2023"];
const GOLDEN = MOMENTS.filter((m) => GOLDEN_YEARS.includes(m.y));

export function StoryCard({ a, size = "md", className }: { a: Article; size?: "lg" | "md" | "sm"; className?: string }) {
  const l = a;
  if (size === "sm") return (
    <Link href={`/news/${a.slug}`} data-testid={`card-story-${a.slug}`} data-flip-key={a.slug} className={cn("group flex gap-4", className)}>
      <span className="relative h-20 w-28 shrink-0 overflow-hidden rounded-md"><Img src={a.img} alt={a.title} className="transition-transform duration-700 group-hover:scale-105" /></span>
      <span className="min-w-0">
        <span className="text-xs font-bold uppercase tracking-[0.1em] text-primary">{sportLabelFor(a) ?? "Momentum India Desk"}</span>
        <span className="mt-1 line-clamp-3 block font-bold leading-snug group-hover:text-primary">{l.title}</span>
      </span>
    </Link>
  );
  return (
    <Link href={`/news/${a.slug}`} data-testid={`card-story-${a.slug}`} data-flip-key={a.slug} className={cn("group block", className)}>
      <span className={cn("relative block overflow-hidden rounded-lg", storyCardAspectClass(a.img))}>
        <Img src={a.img} alt={a.title} className="transition-transform duration-700 group-hover:scale-105" />
        <span className="absolute left-3 top-3 rounded-full bg-ink/80 px-2.5 py-1 text-[0.7rem] font-bold uppercase tracking-[0.1em] text-paper backdrop-blur">{sportLabelFor(a) ?? "Momentum India Desk"}</span>
      </span>
      <span className={cn("mt-4 block text-balance font-display font-semibold leading-[1.08] group-hover:text-primary", size === "lg" ? "text-[clamp(1.6rem,1rem+1.6vw,2.4rem)]" : "text-xl")}>{l.title}</span>
      {size === "lg" && <span className="mt-3 line-clamp-2 block text-pretty text-muted-foreground">{l.body}</span>}
      <span className="mt-3 flex items-center gap-3 text-xs text-muted-foreground"><span>{fmtDate(a.date)}</span><span className="flex items-center gap-1"><Clock className="h-3 w-3" />{readTime(a)} min read</span></span>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Shared bits: reduced motion, count-ups, roll-in on data change. */

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** The preview's count-up: the final value is in the static markup, and it
 *  animates from 0 over 1300ms (ease-out) the first time 35% is visible.
 *  Reduced motion leaves the final value alone. */
function useCountUp(target: number): [RefObject<HTMLElement | null>, string] {
  const ref = useRef<HTMLElement | null>(null);
  const [text, setText] = useState(target.toLocaleString("en-IN"));
  const reduced = useReducedMotion();
  useEffect(() => {
    setText(target.toLocaleString("en-IN"));
    const el = ref.current;
    if (!el || reduced) return;
    let raf = 0;
    let started = false;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting || started) return;
          started = true;
          const dur = 1300;
          let start: number | null = null;
          const step = (ts: number) => {
            if (start === null) start = ts;
            const p = Math.min(1, (ts - start) / dur);
            const eased = 1 - Math.pow(1 - p, 3);
            setText(Math.round(target * eased).toLocaleString("en-IN"));
            if (p < 1) raf = requestAnimationFrame(step);
          };
          raf = requestAnimationFrame(step);
          io.disconnect();
        });
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target, reduced]);
  return [ref, text];
}

/** Rollover motion: returns a nonce that increments when the section's data
 *  signature changes (after the first render). Sections key their list on
 *  it and add .roll-in, so new items roll in at the top — silently, with
 *  no stamps. */
function useRolloverSig(sig: string): number {
  const [nonce, setNonce] = useState(0);
  const prev = useRef<string | null>(null);
  useEffect(() => {
    if (prev.current === null) {
      prev.current = sig;
      return;
    }
    if (prev.current !== sig) {
      prev.current = sig;
      setNonce((n) => n + 1);
    }
  }, [sig]);
  return nonce;
}

/** The preview's progress fill: starts at 0, fills to pct 60ms after render. */
function ProgressFill({ pct }: { pct: number }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setW(pct), 60);
    return () => clearTimeout(t);
  }, [pct]);
  return (
    <div className="progress">
      <i data-w={pct} style={{ width: `${w}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* On-now map — the preview's SVG-first + Leaflet upgrade, ported.
   The map draws immediately as an inline SVG (India outline + blinking
   pins on the cities with an event under way; pins carry no LIVE label).
   Leaflet + Esri tiles then upgrade it in place, but only once a tile
   has actually loaded; if the tiles cannot load within 4s, Leaflet is
   removed and the SVG stays. The attribution prefix is off (the old
   Leaflet prefix left the flag icon) and there is exactly one zoom
   control, top-right. The SVG and the Leaflet map live in separate
   layers so Leaflet never touches React-managed DOM. */

function escHtml(s: string): string {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

/* A city on the On-now map: its pin position plus the events under way
   there. Pins are city-level (one dot per city, never per event), but the
   popup names every event in that city with a link to its detail page —
   a pin must never imply a single event when two share the city. */
type HomeMapCity = {
  name: string;
  lat: number;
  lng: number;
  events: { id: string; name: string; sport: string; dates: string }[];
};

/* v1.4.118 — the view fits the whole of India, like the /events map
   (which fits all plotted events from centre [22.5, 79.0], zoom 4.8):
   the old fitBounds(cities) cropped to just the on-now cities, a
   northern band, so the map never looked like the events map and India
   never filled the frame. Bounds are India's geographic extent
   (Kanyakumari 8.0 to Kashmir 37.0, Gujarat 68.0 to Arunachal 97.5).
   Only the view changes — the pins still come from `cities`. */
const INDIA_BOUNDS: [[number, number], [number, number]] = [
  [8.0, 68.0],
  [37.0, 97.5],
];

function HomeMap({ cities }: { cities: HomeMapCity[] }) {
  const leafletRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pinsRef = useRef<L.LayerGroup | null>(null);
  /* v1.4.116: the dynamically imported Leaflet module, for the marker
     effect below (the map-init effect sets it once the import resolves). */
  const leafletModRef = useRef<typeof import("leaflet") | null>(null);
  const triedRef = useRef(false);
  const [leafletActive, setLeafletActive] = useState(false);
  /* Set once Leaflet is definitively gone (4s no-tile teardown, or map
     creation threw): only then does the SVG fallback show its own +/-
     pair. Showing it while Leaflet is still up would double the zoom
     controls — Leaflet's own control sits top-right too. */
  const [leafletGone, setLeafletGone] = useState(false);
  // Standalone zoom for the SVG fallback. Leaflet's own zoom control only
  // exists while the Leaflet map is up, so the fallback carries its own
  // +/- pair — shown only once Leaflet is definitively gone
  // (leafletGone), never while its control may still appear.
  // It zooms the SVG viewBox, so it stays clickable even after the 4s
  // no-tile teardown removes Leaflet entirely.
  const [svgZoom, setSvgZoom] = useState(1);
  const [, navigate] = useLocation();

  const pins = useMemo(
    () =>
      cities.map((c) => {
        const [x, y] = projXY(c.lng, c.lat);
        return { ...c, x, y };
      }),
    [cities],
  );

  // SVG zoom: shrink the viewBox around the centre (50, 50).
  const viewBox = useMemo(() => {
    const size = 100 / svgZoom;
    const off = (100 - size) / 2;
    return `${off} ${off} ${size} ${size}`;
  }, [svgZoom]);

  useEffect(() => {
    if (triedRef.current || !leafletRef.current) return;
    triedRef.current = true;
    let tilesLoaded = false;
    let cancelled = false;
    let map: L.Map | null = null;
    /* v1.4.116: Leaflet + its CSS load here, dynamically, after first
       paint — the map is below the fold, so nothing visible changes.
       The CSS rides the same import (Vite injects it when the chunk
       loads), so non-map pages stop paying for it as a render-blocking
       stylesheet. Behaviour below is unchanged: same map, same tiles,
       same 4s no-tile teardown, same SVG fallback. */
    import("leaflet")
      .then(async (Lmod) => {
        await import("leaflet/dist/leaflet.css");
        if (cancelled) return;
        leafletModRef.current = Lmod;
        try {
          /* v1.4.118: initial view is the events map's — centre
             [22.5, 79.0], zoom 4.8 — so the frame is India even before
             the pins effect fits the India bounds below. */
          map = Lmod.map(leafletRef.current!, {
            center: [22.5, 79.0],
            zoom: 4.8,
            scrollWheelZoom: false,
            zoomControl: false,
            zoomSnap: 0.25,
            zoomDelta: 0.25,
            minZoom: 4,
            maxZoom: 16,
            attributionControl: true,
          });
          /* No attribution prefix: Leaflet's default prefix carries a small
             blue/yellow flag mark that renders oversized here. */
          if (map.attributionControl) map.attributionControl.setPrefix(false);
          Lmod.control.zoom({ position: "topright" }).addTo(map);
          const tiles = Lmod.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
            attribution:
              '&copy; <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> &mdash; Esri, DeLorme, NAVTEQ',
            maxZoom: 16,
          });
          tiles.on("tileload", () => {
            tilesLoaded = true;
            if (cancelled) return;
            setLeafletActive(true);
            setTimeout(() => {
              if (map) map.invalidateSize();
            }, 60);
          });
          tiles.addTo(map);
          pinsRef.current = Lmod.layerGroup().addTo(map);
          mapRef.current = map;
          setTimeout(() => {
            if (map) map.invalidateSize();
          }, 80);
          /* No tile within 4 seconds → the tile service is unreachable here;
             take Leaflet back out and keep the SVG map. */
          setTimeout(() => {
            if (!tilesLoaded && map) {
              try {
                map.remove();
              } catch {}
              mapRef.current = null;
              pinsRef.current = null;
              if (!cancelled) setLeafletActive(false);
              if (!cancelled) setLeafletGone(true);
            }
          }, 4000);
        } catch {
          if (map) {
            try {
              map.remove();
            } catch {}
          }
          mapRef.current = null;
          pinsRef.current = null;
          if (!cancelled) setLeafletGone(true);
        }
      })
      .catch(() => {
        if (!cancelled) setLeafletGone(true);
      });
    return () => {
      cancelled = true;
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch {}
        mapRef.current = null;
        pinsRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = pinsRef.current;
    const Lmod = leafletModRef.current;
    if (!map || !layer || !Lmod) return;
    if (leafletActive) map.invalidateSize();
    layer.clearLayers();
    /* v1.4.119: settle the view first (no animation — the label
       placements below are read off the settled screen positions),
       then place the markers with their city-name labels. The old
       fitBounds at the end of this effect ran after the markers were
       placed, so any screen-space decision made here would have been
       stale. */
    let placements: ("right" | "left" | "above" | "below" | "above-right" | "above-left" | "below-right" | "below-left")[] = cities.map(() => "right");
    if (map.getSize().x === 0) {
      map.setView([22.5, 79.0], 4.8);
    } else {
      map.fitBounds(Lmod.latLngBounds(INDIA_BOUNDS), {
        paddingTopLeft: [24, 24],
        paddingBottomRight: [24, 24],
        animate: false,
      });
      const size = map.getSize();
      placements = decideOnnowLabelPlacements(
        cities.map((c) => {
          const pt = map.latLngToContainerPoint(Lmod.latLng(c.lat, c.lng));
          return { x: pt.x, y: pt.y, labelW: onnowLabelWidth(c.name) };
        }),
        size.x,
        size.y,
      );
    }
    cities.forEach((c, ci) => {
      /* v1.4.119: the pin carries its city name in a small white pill
         echoing the /events named pills — the bare green dot read as an
         unnamed dot next to the events map's named pills. City name
         only, no counts (the legend already says these are the on-now
         cities). The label is a sibling of the pin inside the marker
         div, aria-hidden — the marker's title already names the city.
         The marker box comes from onnowMarkerBox (exactly pin + label,
         anchored on the pin centre), so the pin never misplaces when
         the label-width estimate is off. */
      const placement = placements[ci];
      const w = onnowLabelWidth(c.name);
      const box = onnowMarkerBox(placement, w);
      const icon = Lmod.divIcon({
        html: `<div class="pv-pin-onnow mi-pin-drop" style="left:${box.pinLeft}px;top:${box.pinTop}px;animation-delay:${ci * 90}ms"><span class="pv-pin-ripple"></span><span class="pv-pin-ring"></span><span class="pv-pin-ring pv-pin-ring--delay"></span><span class="pv-pin-core"><span class="pv-pin-dot"></span></span><span class="pv-pin-label pv-pin-label--${placement}" aria-hidden="true">${escHtml(c.name)}</span></div>`,
        className: "pv-onnow-marker",
        iconSize: [box.w, box.h],
        iconAnchor: [box.anchorX, box.anchorY],
      });
      // The popup names every event under way in this city, each linked
      // to its detail page — the old popup named only the city, so a
      // shared-city pin (e.g. Mumbai's two events) could not be read as
      // any event at all. Staggered zIndexOffset so neighbouring pins
      // have a deterministic hit-test order instead of an arbitrary one.
      const rows = c.events
        .map(
          (e) =>
            `<div style="margin-top:6px"><a href="/events/${escHtml(e.id)}" style="font-weight:800;font-size:14px;line-height:1.25;color:#0f1c2c;text-decoration:none">${escHtml(e.name)}</a><div style="font-size:11px;color:#54687e">${escHtml(e.sport)} · ${escHtml(e.dates)}</div></div>`,
        )
        .join("");
      /* v1.4.116 (a11y): the marker carries a title — Leaflet sets it as
         the marker element's accessible name — naming the city and every
         event under way there, the same text the SVG pin announces. */
      const markerTitle =
        c.events.length > 1
          ? `${c.name} — on now: ${c.events.map((e) => e.name).join("; ")}`
          : `${c.name} — on now: ${c.events[0]?.name ?? ""}`;
      const marker = Lmod.marker([c.lat, c.lng], { icon, zIndexOffset: 900 + ci, title: markerTitle })
        .bindPopup(
          `<div style="font-family:Barlow,sans-serif;font-size:13px;color:#0f1c2c;padding:4px"><div style="font-weight:800;font-size:11px;text-transform:uppercase;color:#14744a;margin-bottom:2px">On now · ${escHtml(c.name)}</div>${rows}<div style="margin-top:8px"><a href="/events/city/${encodeURIComponent(c.name)}" style="font-weight:700;font-size:12px;color:#b64f0a">All ${escHtml(c.name)} events →</a></div></div>`,
          { maxWidth: 260 },
        );
      /* v1.4.175 — tap ripple on the pin. */
      marker.on("click", () => {
        const el = marker.getElement();
        const pin = el?.querySelector(".pv-pin-onnow");
        if (!pin) return;
        pin.classList.add("mi-rip");
        setTimeout(() => pin.classList.remove("mi-rip"), 1000);
      });
      marker.addTo(layer);
    });
    // (v1.4.119: the whole-India fitBounds now runs before the markers
    // are placed — see the top of this effect — so the label sides read
    // off the settled view. The view is the whole of India, not the
    // pins' bounding box — the old fitBounds(cities) zoomed to a
    // northern crop (the 25 Nov pins span only lat 22–30), and a single
    // city zoomed to 6. The /events map fits India; the homepage map
    // now does the same, so the two maps look alike and India fills
    // the frame at any pin count — including none, when there is nothing
    // to fit to.)
  }, [cities, leafletActive]);

  return (
    <div
      id="onnow-map"
      role="region"
      aria-label="Map of India with blinking pins on the cities where events are under way today"
      style={{ position: "relative" }}
      className={leafletActive ? "leaflet-on" : "leaflet-off"}
    >
      <div style={{ display: leafletActive ? "none" : "block", height: "100%" }}>
        <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map of India with blinking pins on the cities where events are under way today">
          <rect className="map-bg" x="0" y="0" width="100" height="100" />
          {[20, 40, 60, 80].map((g) => (
            <g key={g}>
              <line className="map-grid" x1={g} y1="0" x2={g} y2="100" />
              <line className="map-grid" x1="0" y1={g} x2="100" y2={g} />
            </g>
          ))}
          <path className="map-land" d={INDIA_MAP_PATH} />
          {pins.map((p, i) => {
            // v1.4.18: overflow-aware label side (see placeMapLabel) —
            // Ahmedabad used to clip to "hmedabad" at the left edge.
            const { left, tx } = placeMapLabel(p.name, p.x);
            // The pin is a link to the city's hub, and its title names
            // every event under way there — a shared-city pin (Mumbai has
            // two on-now events) must not read as one unnamed dot.
            const pinTitle =
              p.events.length > 1
                ? `${p.name} — on now: ${p.events.map((e) => e.name).join("; ")}`
                : `${p.name} — on now: ${p.events[0]?.name ?? ""}`;
            const goCity = () => navigate(`/events/city/${encodeURIComponent(p.name)}`);
            return (
              <g
                key={p.name}
                role="link"
                tabIndex={0}
                aria-label={pinTitle}
                className="mi-svg-pin"
                style={{ cursor: "pointer", animationDelay: `${i * 90}ms` }}
                onClick={goCity}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    goCity();
                  }
                }}
              >
                <title>{pinTitle}</title>
                <circle className="pin-halo" cx={p.x} cy={p.y} r="2.2" style={{ animationDelay: `${i * 0.35}s` }} />
                <circle className="pin-core" cx={p.x} cy={p.y} r="1.55" />
                <text className="pin-label" x={tx} y={p.y + 1.1} textAnchor={left ? "end" : undefined}>
                  {p.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      {/* Defect (h): the Leaflet layer is ALWAYS rendered, never gated
          behind a tileload event — the zoom control lives inside it and
          must exist (and be clickable) even when no tile ever loads.
          Until the first tile lands it is transparent and
          pointer-transparent (except its zoom control), so the SVG
          underneath stays visible and clickable; the 4s no-tile
          teardown below still removes the map itself. */}
      {/* v1.4.116 (a11y): no aria-hidden here — the container holds the
          focusable Leaflet markers once the map is up, and hiding an
          ancestor of focusable elements is an axe failure. While the map
          is still loading the container is empty, so nothing focusable
          hides inside it. */}
      <div ref={leafletRef} style={{ position: "absolute", inset: 0, display: "block", pointerEvents: leafletActive ? "auto" : "none" }} />
      {!leafletActive && leafletGone && (
        <div className="map-zoom-fallback" role="group" aria-label="Map zoom">
          <button type="button" aria-label="Zoom in" data-testid="map-zoom-in" disabled={svgZoom >= 4} onClick={() => setSvgZoom((z) => Math.min(4, z * 1.6))}>
            +
          </button>
          <button type="button" aria-label="Zoom out" data-testid="map-zoom-out" disabled={svgZoom <= 1} onClick={() => setSvgZoom((z) => Math.max(1, z / 1.6))}>
            −
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Event Centre — "Indian sport, today": On now + map + KPI strip.
   On now is the directory's ongoing events, earliest end first,
   excluding the featured majors (they have their own cards below).
   The week count is the true 7-day window (today through today+6). */

function EventCentre({ events, today }: { events: DirectoryPageEvent[] | null; today: string }) {
  // On-now pagination (3 per page, homepage only): the panel keeps the
  // height of its 3-item view, so paging never stretches the section or
  // the map beside it. The /events page keeps its own ON_NOW_PAGE_SIZE
  // of 4 — this local size is deliberate, not the shared constant.
  const HOME_ONNOW_PAGE_SIZE = 3;
  const [onNowPage, setOnNowPage] = useState(1);
  const t = dayNum(today) ?? 0;

  const onNow = useMemo(() => {
    if (!events) return [];
    return events
      .filter((e) => e.live_status === "ongoing" && !FIXTURE_DIR_NAMES.includes(e.event_name))
      .sort((a, b) => (dayNum(a.end_date ?? a.start_date) ?? 0) - (dayNum(b.end_date ?? b.start_date) ?? 0));
  }, [events, today]);
  // Paginated 3 per page (homepage only — see HOME_ONNOW_PAGE_SIZE):
  // the page resets when the list itself changes (data load, midnight
  // rollover) so it can never point past the last page.
  const onNowPaged = useMemo(() => paginate(onNow, onNowPage, HOME_ONNOW_PAGE_SIZE), [onNow, onNowPage]);
  useEffect(() => {
    setOnNowPage(1);
  }, [onNow.length]);

  const weekCount = useMemo(() => (events ? weekEvents(events, today).length : 0), [events, today]);

  const mapCities = useMemo(() => {
    // One pin per city, carrying every on-now event in that city. The
    // position comes from the homepage's geocoded lookup first; where
    // the lookup has no entry for the city, the directory record's own
    // latitude/longitude is used. Where neither exists the event gets no
    // pin — a data gap, never an invented coordinate (on 21 Nov 2026
    // that is Vadodara and Kodagu: absent from the lookup, and the
    // directory carries lat/lng 0 for all nine on-now events).
    const byCity = new Map<string, HomeMapCity>();
    onNow.forEach((e) => {
      if (!e.city) return;
      const fromLookup = CITY_COORDS[e.city];
      const lat = fromLookup ? fromLookup[0] : e.latitude;
      const lng = fromLookup ? fromLookup[1] : e.longitude;
      if (!lat || !lng) return;
      const g = byCity.get(e.city) ?? { name: e.city, lat, lng, events: [] };
      g.events.push({ id: e.event_id, name: e.event_name, sport: e.sport, dates: fmtRange(e.start_date, e.end_date ?? e.start_date) });
      byCity.set(e.city, g);
    });
    return [...byCity.values()];
  }, [onNow]);

  // Cities with an event under way but no pin (no coordinates anywhere).
  const unmappedCities = useMemo(() => {
    const distinct = new Set(onNow.map((e) => e.city).filter(Boolean)).size;
    return distinct - mapCities.length;
  }, [onNow, mapCities]);

  const kpi = useMemo(() => {
    if (!events) return null;
    const nOpen = events.filter((e) => e.going_allowed).length;
    return { total: events.length, nOpen, nFollow: events.length - nOpen };
  }, [events]);

  const roll = useRolloverSig(JSON.stringify(onNow.map((e) => e.event_id)));
  const [totalRef, totalText] = useCountUp(kpi?.total ?? 0);
  const [openRef, openText] = useCountUp(kpi?.nOpen ?? 0);
  const [followRef, followText] = useCountUp(kpi?.nFollow ?? 0);

  let todayLabel = "";
  try {
    todayLabel =
      new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()) +
      " · IST";
  } catch {
    todayLabel = fmtDay(today) + " · IST";
  }

  return (
    <section className="block mi-reveal" aria-label="Events on now" id="on-now">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <p className="pv-kicker">Event Centre · On now</p>
            <h1 className="pv-h2 hero-title">Indian sport, today</h1>
          </div>
          <div className="sec-tools">
            <Link href="/events" className="sec-link">
              Open the full events directory →
            </Link>
          </div>
        </div>

        <div className="today-line">
          <span className="t-date" id="today-date">
            {todayLabel}
          </span>
          <span className="t-note" id="today-note">
            {events ? `${onNow.length} under way · ${weekCount} on this week · ${events.length} in the directory` : "Reading the 2026–27 directory…"}
          </span>
        </div>

        <div className="strip onnow-strip">
          <div className="strip-cell onnow-panel" aria-label="On now">
            <p className="cell-label">
              <span className="cdot" />
              On now
            </p>
            <div className="onnow-head">
              <span className="onnow-big" id="onnow-count">
                {events ? (
                  onNow.length
                ) : (
                  <span className="mi-skeleton" role="status" aria-label="Loading on-now count" style={{ display: "inline-block", width: "1.4em", height: "0.85em", verticalAlign: "baseline" }}>
                    –
                  </span>
                )}
              </span>
              <span>events under way today</span>
            </div>
            <div id="onnow-body">
              {events &&
                (onNow.length === 0 ? (
                  <div className="empty-state">Nothing on right now</div>
                ) : (
                  <>
                    <ul className="onnow-list" key={roll}>
                      {onNowPaged.items.map((e, i) => {
                        const s = dayNum(e.start_date) ?? t;
                        const en = dayNum(e.end_date ?? e.start_date) ?? t;
                        const totalDays = en - s + 1;
                        const day = t - s + 1;
                        const pct = totalDays > 0 ? Math.round((day / totalDays) * 100) : 100;
                        return (
                          <li key={e.event_id} className={cn("onnow-item", roll > 0 && "roll-in")} style={roll > 0 ? { animationDelay: `${i * 70}ms` } : undefined}>
                            <div className="on-top">
                              <span className="on-sport">{e.sport}</span>
                              <span className="on-run">
                                <i aria-hidden="true" />
                                Running
                              </span>
                            </div>
                            <p className="e-name">
                              <Link href={`/events/${e.event_id}`}>{e.event_name}</Link>
                            </p>
                            <p className="e-meta">
                              <span>
                                {e.city ? `${e.city} · ` : ""}
                                {fmtRange(e.start_date, e.end_date ?? e.start_date)}
                                {isTentative(e) ? " (Tentative)" : ""}
                              </span>
                              <span className="on-day">
                                Day <b>{day}</b> of {totalDays}
                              </span>
                            </p>
                            <ProgressFill pct={pct} />
                          </li>
                        );
                      })}
                    </ul>
                    {onNowPaged.totalPages > 1 && (
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          data-testid="onnow-prev"
                          disabled={!onNowPaged.hasPrev}
                          onClick={() => setOnNowPage((p) => Math.max(1, p - 1))}
                          className="rounded-full border border-white/25 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:border-white/60 disabled:cursor-default disabled:opacity-40 bg-transparent cursor-pointer"
                        >
                          ← Prev
                        </button>
                        <span data-testid="onnow-page" className="text-xs font-bold text-white/70">
                          Page {onNowPaged.page} of {onNowPaged.totalPages}
                        </span>
                        <button
                          type="button"
                          data-testid="onnow-next"
                          disabled={!onNowPaged.hasNext}
                          onClick={() => setOnNowPage((p) => Math.min(onNowPaged.totalPages, p + 1))}
                          className="rounded-full border border-white/25 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:border-white/60 disabled:cursor-default disabled:opacity-40 bg-transparent cursor-pointer"
                        >
                          Next →
                        </button>
                      </div>
                    )}
                  </>
                ))}
            </div>
          </div>
          <div className="strip-cell map-cell" aria-label="Map of events on now">
            <p className="cell-label">
              <span className="cdot" />
              On now · the map
            </p>
            <div className="map-shell">
              <HomeMap cities={mapCities} />
              <div className="map-legend">
                <span className="lg-item">
                  <span className="ping">
                    <span className="ping-ring" />
                    <span className="ping-dot" />
                  </span>
                  On now — blinking
                </span>
                <span id="map-note">
                  {!events
                    ? "Reading the 2026–27 directory…"
                    : mapCities.length
                      ? `${mapCities.length} ${mapCities.length === 1 ? "city" : "cities"} with an event under way · pins pulse while the event is on${unmappedCities > 0 ? ` · ${unmappedCities} more ${unmappedCities === 1 ? "city has" : "cities have"} an event under way but no map coordinates yet` : ""}`
                      : onNow.length > 0
                        ? "Events under way — none has map coordinates yet"
                        : "No event under way today"}
                </span>
                <span className="lg-right">○ = city-level approximate</span>
              </div>
            </div>
          </div>
        </div>

        <div className="kpi-strip" aria-label="Directory figures">
          <span className="k">
            <b data-count={kpi?.total ?? 0} ref={totalRef as any}>
              {kpi ? (
                totalText
              ) : (
                <span className="mi-skeleton" role="status" aria-label="Loading directory total" style={{ display: "inline-block", width: "2.4em", height: "0.85em", verticalAlign: "baseline" }}>
                  –
                </span>
              )}
            </b>{" "}
            events in 2026–27
          </span>
          <span className="k">
            <b data-count={kpi?.nOpen ?? 0} ref={openRef as any}>
              {kpi ? (
                openText
              ) : (
                <span className="mi-skeleton" role="status" aria-label="Loading open entries" style={{ display: "inline-block", width: "1.6em", height: "0.85em", verticalAlign: "baseline" }}>
                  –
                </span>
              )}
            </b>{" "}
            Participate — open to enter
          </span>
          <span className="k">
            <b data-count={kpi?.nFollow ?? 0} ref={followRef as any}>
              {kpi ? (
                followText
              ) : (
                <span className="mi-skeleton" role="status" aria-label="Loading follow entries" style={{ display: "inline-block", width: "1.6em", height: "0.85em", verticalAlign: "baseline" }}>
                  –
                </span>
              )}
            </b>{" "}
            Follow — track the season
          </span>
          <Link href="/events" className="mi-btn mi-btn--primary">
            Full directory →
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Featured majors — the four fixtures, with the next-up countdown to
   00:00 IST of its opening day. Dates/city come from the directory
   record; a record whose city resolves to "Multiple" / "TBC"
   (multi-country or multi-venue) falls back to the display city in
   FEATURED. */

function FeaturedMajors({ events, today }: { events: DirectoryPageEvent[] | null; today: string }) {
  const t = dayNum(today) ?? 0;
  const cards = useMemo(
    () =>
      FEATURED.map((f) => {
        const dir = events?.find((e) => e.event_id === f.id);
        const start = dir?.start_date ?? null;
        const end = dir?.end_date ?? start;
        // v1.4.21: a TBA record's window is proposed, never fixed — the
        // card must say so, and a TBA event can never be the countdown
        // target. v-347 (39th National Games) is TBA with the proposed
        // 10–30 Mar 2027 window.
        const tba = dir ? liveStatus(dir, today) === "tba" : false;
        const proposed = dir ? hasProposedWindow(dir) : false;
        // v1.4.26: a tentative major keeps its window but labelled —
        // no featured major is tentative today, so nothing renders
        // differently until one becomes tentative.
        const tentative = dir ? isTentative(dir) : false;
        // Defect (g): until the directory resolves, dir is undefined and
        // the dates are unknown — never "Concluded". The card carries
        // that unknown state so the chip and dates render a neutral
        // skeleton instead of the dayNum(null) → 0 fallback.
        return { id: f.id, name: f.name, sport: f.sport, city: dir?.city && dir.city !== "Multiple" && dir.city !== "TBC" ? dir.city : f.city, start, end, tba, proposed, tentative, unknown: !dir };
      }),
    [events, today],
  );
  const nextUp = useMemo(() => {
    const cands = cards
      .filter((c) => !c.tba && (dayNum(c.end) ?? -1) >= t)
      .sort((a, b) => (dayNum(a.start) ?? 0) - (dayNum(b.start) ?? 0));
    return cands.length ? cands[0] : null;
  }, [cards, t]);
  const countdownTarget = nextUp && (dayNum(nextUp.start) ?? 0) > t ? `${nextUp.start}T00:00:00+05:30` : null;
  const cd = useCountdown(countdownTarget);
  const roll = useRolloverSig(JSON.stringify(cards.map((c) => [c.id, c.start, c.end])));
  const pad2 = (n: number) => String(n).padStart(2, "0");

  return (
    <section className="block mi-reveal" aria-label="Next featured major tournaments" id="featured-majors">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <p className="pv-kicker">Featured majors</p>
            <h2 className="pv-h2">Next featured major tournaments</h2>
          </div>
          <div className="sec-tools">
            <Link href="/events" className="sec-link">
              All fixtures →
            </Link>
          </div>
        </div>
        <div className="feat-grid" id="feat-grid" key={roll}>
          {cards.map((f, i) => {
            const s = dayNum(f.start) ?? 0;
            const en = dayNum(f.end) ?? 0;
            let chip: ReactNode;
            let cls = "";
            if (f.unknown) {
              // Directory not loaded yet: no status can be evaluated.
              chip = (
                <span className="mi-skeleton" role="status" aria-label="Loading dates" style={{ display: "inline-block", width: 92, height: 22 }}>
                  Loading
                </span>
              );
            } else if (f.tba) {
              // v1.4.21: the dates are not final — the chip says so
              // instead of "Upcoming", and no countdown ever runs for it.
              chip = <span className="chip navy">Dates TBA</span>;
            } else if (en < t) {
              chip = <span className="chip grey">Concluded</span>;
            } else if (s <= t) {
              chip = (
                <span className="chip green">
                  <span className="cdot" />
                  Under way
                </span>
              );
            } else if (nextUp && f.id === nextUp.id) {
              chip = (
                <span className="chip saffron">
                  <span className="cdot" />
                  Next up
                </span>
              );
              cls = " next";
            } else {
              chip = <span className="chip navy">Upcoming</span>;
            }
            let cdBlock: ReactNode = null;
            if (!f.tba && nextUp && f.id === nextUp.id && s > t) {
              cdBlock = (
                <>
                  <p className="cd-inline" role="timer" aria-label={`Countdown to ${f.name}`}>
                    <span id="cd-d">{cd ? cd.d : "–"}</span>
                    <small>days</small>
                    <span id="cd-h">{cd ? pad2(cd.h) : "–"}</span>
                    <small>hrs</small>
                    <span id="cd-m">{cd ? pad2(cd.m) : "–"}</span>
                    <small>min</small>
                    <span id="cd-s">{cd ? pad2(cd.s) : "–"}</span>
                    <small>sec</small>
                  </p>
                  <p className="cd-note">Countdown to the opening day, IST.</p>
                </>
              );
            } else if (!f.tba && nextUp && f.id === nextUp.id) {
              cdBlock = <p className="cd-note">Under way now — ends {fmtDay(f.end)}.</p>;
            }
            return (
              <article key={f.id} className={cn("feat-card", cls, roll > 0 && "roll-in")} style={roll > 0 ? { animationDelay: `${i * 70}ms` } : undefined}>
                <div className="feat-top">
                  <span className="f-sport">{f.sport}</span>
                  {chip}
                </div>
                <h3>
                  <Link href={`/events/${f.id}`}>{f.name}</Link>
                </h3>
                <p className="f-dates">
                  {f.unknown ? (
                    <span className="mi-skeleton" role="status" aria-label="Loading dates" style={{ display: "inline-block", width: "11em", height: "1em", verticalAlign: "baseline" }}>
                      Loading
                    </span>
                  ) : f.tba ? (
                    f.proposed && f.start && f.end ? `Proposed ${fmtRange(f.start, f.end)}` : "Dates TBA"
                  ) : (
                    `${fmtRange(f.start, f.end)}${f.tentative ? " (Tentative)" : ""}`
                  )}
                </p>
                <p className="f-meta">{f.city}</p>
                {cdBlock}
                <Link href={`/events/${f.id}`} className="f-go">
                  View event →
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Registrations calendar — the month grid (rolls with the visitor's
   current month, never pinned) beside the deadlines list. The list is
   currentMonthDeadlines: going-eligible entries whose effective
   deadline falls in this month, soonest first. No registration links
   in this section (the preview's design); the fee line is the
   dataset's published fee, and entries with no registration page say
   so — exactly like the Participate list. */

function DeadlinesCalendar({ events, today }: { events: DirectoryPageEvent[] | null; today: string }) {
  const grid = useMemo(() => (events ? deadlineMonthGrid(events, today) : null), [events, today]);
  const dl = useMemo(() => (events ? currentMonthDeadlines(events, today) : null), [events, today]);
  const roll = useRolloverSig(JSON.stringify(dl?.rows.map((r) => r.event.event_id) ?? []));
  const todayDay = +today.slice(8, 10);
  const monthShort = grid ? grid.monthName.slice(0, 3) : "";

  const cells: ReactNode[] = [];
  if (grid) {
    for (let b = 0; b < grid.firstWeekday; b++) cells.push(<span key={`blank-${b}`} />);
    for (let dd = 1; dd <= grid.daysInMonth; dd++) {
      const cls = `${grid.byDay.has(dd) ? " deadline" : ""}${dd === todayDay ? " today" : ""}`.trim();
      cells.push(
        <span key={dd} className={cls || undefined}>
          {dd}
        </span>,
      );
    }
  }

  return (
    <section className="block mi-reveal" aria-label="Registrations closing this month" id="deadlines">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <p className="pv-kicker">Calendar · {grid ? `${grid.monthName} ${grid.year}` : "…"}</p>
            <h2 className="pv-h2">Registrations closing this month</h2>
          </div>
          <div className="sec-tools">
            <Link href="/events" className="sec-link">
              Enter via the directory →
            </Link>
          </div>
        </div>
        <div className="cal-grid">
          <div className="cal-box" aria-label={`${grid ? `${grid.monthName} ${grid.year}` : ""} calendar — registration deadlines marked`}>
            <p className="cal-title">
              {grid ? `${grid.monthName} ${grid.year}` : "…"}
            </p>
            <div className="cal-head" aria-hidden="true">
              <span>Su</span>
              <span>Mo</span>
              <span>Tu</span>
              <span>We</span>
              <span>Th</span>
              <span>Fr</span>
              <span>Sa</span>
            </div>
            <div className="cal-days" id="cal-days">
              {cells}
            </div>
            <p className="cal-legend">Dark square = today · saffron ring = a registration closes that day. The list beside the calendar names each closing registration.</p>
          </div>
          <div>
            {dl && dl.rows.length > 0 ? (
              <ul className="dl-list" id="dl-list" key={roll}>
                {dl.rows.map(({ day, event: ev }, i) => {
                  const deadline = effectiveDeadlineOf(ev)!;
                  const diff = daysUntilDeadline(deadline, today);
                  const label = diff < 0 ? "Closed" : diff === 0 ? "Closes today" : diff === 1 ? "Closes tomorrow" : `Closes in ${diff} days`;
                  const note = DEADLINE_NOTES[ev.event_id];
                  let meta = `${ev.sport} · ${ev.city} — Fee: ${feeDisplay(ev.price_or_registration_fee)}.`;
                  if (note) meta += ` ${note}`;
                  else if (!ev.register_url) meta += " No registration page published.";
                  return (
                    <li key={ev.event_id} className={cn("dl-item", roll > 0 && "roll-in")} style={roll > 0 ? { animationDelay: `${i * 70}ms` } : undefined}>
                      <span className="dl-date">
                        <span className="dl-day">{day}</span>
                        <span className="dl-mon">{monthShort}</span>
                      </span>
                      <div className="dl-main">
                        <p className="d-name">
                          <Link href={`/events/${ev.event_id}`}>{ev.event_name}</Link>
                        </p>
                        <p className="d-meta">{meta}</p>
                        <p className="dl-pillrow">
                          <span className="dl-pill">{label}</span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mi-empty">
                <p>{dl ? `No registration deadlines in ${dl.monthName} ${dl.year}.` : "Reading the 2026–27 directory…"}</p>
              </div>
            )}
            {dl && (
              <p className="dl-note">
                {dl.openTotal} entries are open in the directory; {dl.noDeadlineCount} of them publish no deadline, so they never appear in this list.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Desk news — the /news page's Desk cards. One merged universe (seeded
   articles + published Desk rows, seeded date wins), last 7 days only,
   newest first, lead + three. The sport label is derived from the
   title/slug the way articleImage picks the photo; the image is the
   admin-chosen one, else the seeded one, else the sport-matched site
   image — never the preview's generic base64 photos. */

/* The sport label is derived from the title/slug the way articleImage
   picks the photo; the image is the admin-chosen one, else the seeded
   one, else the sport-matched site image — never the preview's generic
   base64 photos.
   v1.4.74 (B23): the label is the story's own sport, never its Games
   group — the seeded `g` field ("asian" on ~70 of 92 stories) mislabels
   a Ranji Trophy or hockey story as "Asian Games". Exported for the
   article page eyebrow (news.tsx) and the StoryCard badge below, so all
   three agree. Null when no sport keyword matches: callers fall back
   to "Momentum India Desk", never to a Games label. */
export function sportLabelFor(a: { slug: string; title: string }): string | null {
  const t = `${a.slug} ${a.title}`.toLowerCase();
  // v1.4.120: the IOA-president story is Olympic administration —
  // no sport kicker fits. "ioa" appears in no other seeded
  // slug/title (checked).
  if (t.includes("ioa")) return "Olympic";
  // v1.4.107: the ITTF World Youth Championships bronze story is
  // table tennis — its slug carries "u19", which would otherwise
  // label it Cricket. "ittf" appears in no other seeded slug/title
  // (checked).
  if (t.includes("ittf")) return "Table Tennis";
  // v1.4.108: the Priyansh Arya SMAT story carries no "cricket" in
  // its slug or title, so match the "smat" abbreviation (checked:
  // the five other seeded slugs containing "smat" are all SMAT
  // cricket stories, and the new story is cricket too).
  // v1.4.109: the 2nd Test preview likewise carries no "cricket", so
  // match the venue (checked: no other seeded slug/title contains
  // "christchurch").
  // v1.4.114: the Sooryavanshi 204 story likewise carries no "cricket",
  // so match the player's name (checked: no other seeded slug/title
  // contains "sooryavanshi"). "uae" and "list-a" were rejected: both
  // are unique now but would collide with future UAE matches and
  // List A stories.
  if (t.includes("cricket") || t.includes("mushtaq") || t.includes("u19") || t.includes("ranji") || t.includes("smat") || t.includes("christchurch") || t.includes("sooryavanshi")) return "Cricket";
  if (t.includes("football") || t.includes("saff") || t.includes("iwl") || t.includes("ifl")) return "Football";
  if (t.includes("badminton") || t.includes("lakshya") || t.includes("sindhu") || t.includes("satwik") || t.includes("chirag")) return "Badminton";
  if (t.includes("hockey") || t.includes("asian champions trophy")) return "Hockey";
  if (t.includes("boxing")) return "Boxing";
  if (t.includes("shooting") || t.includes("bhaker") || t.includes("issf")) return "Shooting";
  if (t.includes("archery") || t.includes("sheetal")) return "Archery";
  if (t.includes("weightlift") || t.includes("mirabai")) return "Weightlifting";
  if (t.includes("kabaddi")) return "Kabaddi";
  if (t.includes("table tennis")) return "Table Tennis";
  if (t.includes("tennis")) return "Tennis";
  if (t.includes("chess")) return "Chess";
  if (t.includes("athlet") || t.includes("javelin") || t.includes("marathon") || t.includes("steeplechase") || t.includes("sprinter")) return "Athletics";
  if (t.includes("wrestl")) return "Wrestling";
  if (t.includes("golf")) return "Golf";
  if (t.includes("swim")) return "Swimming";
  if (t.includes("squash")) return "Squash";
  if (t.includes("triathlon") || t.includes("ironman")) return "Triathlon";
  if (t.includes("judo")) return "Judo";
  if (t.includes("gymnast")) return "Gymnastics";
  if (t.includes("cycl")) return "Cycling";
  if (t.includes("sailing")) return "Sailing";
  if (t.includes("rowing")) return "Rowing";
  if (t.includes("kho kho")) return "Kho Kho";
  if (t.includes("volleyball")) return "Volleyball";
  if (t.includes("basketball")) return "Basketball";
  if (t.includes("fencing")) return "Fencing";
  if (t.includes("karate")) return "Karate";
  if (t.includes("taekwondo")) return "Taekwondo";
  if (t.includes("para")) return "Para Sports";
  return null;
}

function DeskNews({ today }: { today: string }) {
  const afterPaint = useAfterFirstPaint();
  const { data: deskData, isPending } = useQuery<{ articles?: any[] }>({
    queryKey: ["/api/desk-wire", "home"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/desk-wire");
      return res.json();
    },
    staleTime: 15 * 60 * 1000,
    refetchInterval: 15 * 60 * 1000,
    // v1.4.8: the wire fetch starts after the first paint, never while the
    // browser is still painting the shell.
    enabled: afterPaint,
  });
  const stories = useMemo(() => {
    const deskArticles = deskData?.articles ?? [];
    const bySlug = new Map<string, any>();
    // Seeded articles carry their ARTICLES index: the sort below uses it
    // as the tiebreak, so among same-date stories the newest in the seed
    // leads (on 22 Nov 2026 that puts Jamshed Alam first).
    ARTICLES.forEach((a, i) => bySlug.set(a.slug, { ...a, excerpt: a.body, idx: i }));
    for (const d of deskArticles) {
      const seeded = bySlug.get(d.slug);
      bySlug.set(d.slug, {
        slug: d.slug,
        g: seeded?.g ?? d.g ?? "asian",
        date: seeded?.date ?? String(d.published_at ?? "").slice(0, 10),
        title: d.title,
        body: seeded?.body ?? d.excerpt ?? "",
        excerpt: d.excerpt ?? seeded?.body ?? "",
        paras: seeded?.paras ?? [],
        kind: seeded?.kind ?? "news",
        dek: seeded?.dek ?? d.excerpt ?? "",
        idx: seeded?.idx ?? ARTICLES.length + deskArticles.indexOf(d),
      });
    }
    const cutoff = localIso(new Date(Date.now() - 7 * 86400000));
    return [...bySlug.values()]
      .filter((a) => a.date && a.kind === "news" && String(a.date) >= cutoff)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.idx ?? 0) - (a.idx ?? 0))
      .slice(0, 6);
  }, [deskData]);
  const roll = useRolloverSig(JSON.stringify(stories.map((s) => s.slug)));

  return (
    <section className="f1-block mi-reveal" aria-label="From the Desk" id="desk" data-testid="desk-news">
      <div className="f1-wrap">
        <div className="f1-sec-head">
          <h2>
            Featured <em>stories</em>
          </h2>
          <Link href="/news" className="f1-sec-link">
            All news →
          </Link>
        </div>
        {isPending ? (
          <div className="f1-news-grid" aria-busy="true" aria-label="Loading the latest">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <article key={i} className="f1-news-card" aria-hidden="true">
                <div className="mi-skeleton" style={{ height: 14, width: "55%", marginBottom: 10 }}>
                  Loading
                </div>
                <div className="mi-skeleton" style={{ height: 18, width: "92%", marginBottom: 8 }}>
                  Loading
                </div>
                <div className="mi-skeleton" style={{ height: 12, width: "80%" }}>
                  Loading
                </div>
              </article>
            ))}
          </div>
        ) : stories.length === 0 ? (
          <div className="mi-empty">
            <p>
              No Desk stories in the last 7 days.
              <span className="mi-empty--sub">
                <Link href="/news" className="desk-read">
                  All news →
                </Link>
              </span>
            </p>
          </div>
        ) : (
          <div className="f1-news-grid" id="news-grid" key={roll}>
            {stories.map((s, i) => {
              const sport = sportLabelFor(s) ?? null;
              const chip = statusChip(s, today);
              return (
                <article
                  key={s.slug}
                  className={cn("f1-news-card", roll > 0 && "roll-in")}
                  data-spotlight
                  data-ai-tilt
                  style={roll > 0 ? { animationDelay: `${i * 70}ms` } : undefined}
                >
                  <div className="f1-news-chips">
                    <span className="f1-sport-chip">{sport ?? "Momentum India Desk"}</span>
                    <span className={`f1-status-chip ${chip.cls}`}>{chip.label}</span>
                  </div>
                  <p className="f1-news-date">{fmtDayCaps(s.date)}</p>
                  <h3>
                    <Link href={`/news/${s.slug}`}>{s.title}</Link>
                  </h3>
                  <p className="f1-news-dek">{s.dek}</p>
                  <Link href={`/news/${s.slug}`} className="f1-news-more">
                    Read our story →
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Status chip for a Desk story, deterministic from the story's own text
 * (slug + title + dek) and the visitor's date — never a guess.
 * Live: only the Wellington Test, only while it is in progress
 * (19–23 Nov 2026). Title: the story is about a title, a championship
 * or a crown. Result: the story reports a result (a win/loss verb).
 * Otherwise Story. Title is checked before Result.
 */
function statusChip(s: any, today: string): { label: string; cls: string } {
  const t = `${s.slug} ${s.title} ${s.dek ?? ""}`.toLowerCase();
  if (s.slug === "india-declare-720-9-wellington-day-4-pant-sena-2026" && today >= "2026-11-19" && today <= "2026-11-23") {
    return { label: "Live", cls: "f1-live" };
  }
  if (t.includes("title") || t.includes("champion") || t.includes("crown")) {
    return { label: "Title", cls: "f1-title" };
  }
  if (
    /\b(win|won|wins|beat|beats|beaten|lose|loses|lost|defeat|defeats|stun|stuns|stunned|takes|take|retain|retains|retained|draw|draws|victory|triumph|clinches|seals)\b/.test(
      t,
    )
  ) {
    return { label: "Result", cls: "f1-result" };
  }
  return { label: "Story", cls: "f1-story" };
}

/* ------------------------------------------------------------------ */
/* v1.4.99: the homepage Legacy section (the heading + the near-miss   */
/* block) was removed at Aman's instruction ("Remove", 23 Nov 2026,   */
/* from a photo of the section). The heading only introduced that      */
/* block, so it went with it — no orphaned heading is left. The full  */
/* near-miss list stays on /legacy; only the homepage section goes.   */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Golden Moments — the homepage slideshow stage (slideshow only, no thumbnail row). Auto-advances every 5.2s with a
   crossfade between two stacked images, segment progress, count,
   play/pause, prev/next, pause on hover/focus/touch/visibility, swipe.
   Pausing preserves the remaining time. Reduced motion: manual only. */

const GM_DURATION = 5200;

function GoldenMoments() {
  const [idx, setIdxState] = useState(0);
  const [activeA, setActiveA] = useState(true);
  const [srcA, setSrcA] = useState(GOLDEN[0].img);
  const [srcB, setSrcB] = useState("");
  const [userPaused, setUserPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const reduced = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const remainingRef = useRef(GM_DURATION);
  const idxRef = useRef(0);
  const activeARef = useRef(true);
  const touchXRef = useRef<number | null>(null);

  const paused = userPaused || hoverPaused || reduced;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const schedule = useCallback((ms: number) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pausedRef.current) return;
    remainingRef.current = ms;
    startedAtRef.current = Date.now();
    timerRef.current = window.setTimeout(() => showRef.current(idxRef.current + 1), ms);
  }, []);
  const pauseTimer = useCallback(() => {
    if (timerRef.current) {
      remainingRef.current = Math.max(400, remainingRef.current - (Date.now() - startedAtRef.current));
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);
  const show = useCallback(
    (i: number) => {
      const next = ((i % GOLDEN.length) + GOLDEN.length) % GOLDEN.length;
      const m = GOLDEN[next];
      if (activeARef.current) setSrcB(m.img);
      else setSrcA(m.img);
      activeARef.current = !activeARef.current;
      setActiveA(activeARef.current);
      idxRef.current = next;
      setIdxState(next);
      remainingRef.current = GM_DURATION;
      schedule(GM_DURATION);
    },
    [schedule],
  );
  const showRef = useRef(show);
  showRef.current = show;

  const setIdx = useCallback(
    (i: number) => {
      show(i);
    },
    [show],
  );

  // Timer follows the paused state (mount, hover, focus, play toggle,
  // visibility). Pausing preserves the remaining time.
  useEffect(() => {
    if (pausedRef.current) pauseTimer();
    else schedule(remainingRef.current);
  }, [paused, pauseTimer, schedule]);

  // Preload every slide so auto-advance never waits on the network.
  useEffect(() => {
    GOLDEN.forEach((m) => {
      const im = new Image();
      im.src = m.img;
    });
  }, []);

  // Pause while the tab is hidden; resume on return.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        if (!userPaused) {
          setHoverPaused(true);
          pauseTimer();
        }
      } else if (hoverPaused) {
        setHoverPaused(false);
        if (!userPaused && !reduced) schedule(remainingRef.current);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [userPaused, hoverPaused, reduced, pauseTimer, schedule]);

  const m = GOLDEN[idx];
  const pad = (n: number) => (n < 10 ? "0" : "") + n;
  const resumeIfFree = () => {
    if (!userPaused && !reduced) schedule(remainingRef.current);
  };

  return (
    <section className="block mi-reveal" aria-label="Golden moments" id="golden-moments">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <p className="sec-kicker">Golden Moments</p>
            <h2 className="sec-title">A slideshow of India&apos;s greatest wins</h2>
          </div>
        </div>
        <div
          className={cn("gm-stage", paused && !reduced && "is-paused", reduced && "no-auto")}
          id="gm-stage"
          ref={stageRef}
          aria-roledescription="carousel"
          aria-label="Golden moments"
          aria-live="polite"
          onMouseEnter={() => {
            if (!userPaused) {
              setHoverPaused(true);
              pauseTimer();
            }
          }}
          onMouseLeave={() => {
            if (hoverPaused) {
              setHoverPaused(false);
              resumeIfFree();
            }
          }}
          onFocus={() => {
            if (!userPaused) {
              setHoverPaused(true);
              pauseTimer();
            }
          }}
          onBlur={(e) => {
            if (hoverPaused && !e.currentTarget.contains(document.activeElement)) {
              setHoverPaused(false);
              resumeIfFree();
            }
          }}
          onPointerDown={(e) => {
            touchXRef.current = e.clientX;
            if (!userPaused) {
              setHoverPaused(true);
              pauseTimer();
            }
          }}
          onPointerUp={(e) => {
            if (touchXRef.current !== null && Math.abs(e.clientX - touchXRef.current) > 48) {
              show(idxRef.current + (e.clientX < touchXRef.current ? 1 : -1));
            }
            touchXRef.current = null;
            if (hoverPaused) {
              setHoverPaused(false);
              resumeIfFree();
            }
          }}
        >
          {/* v1.4.116: right-sized variants + lazy (below the fold) — the
              reel used to download the full 129 KiB hockey / 53 KiB relay
              files for a ~1240px-wide frame. Same photos. */}
          <img className={cn("gm-bg", activeA && "is-active")} id="gm-img" src={srcA} srcSet={responsiveSrcSet(srcA)} sizes="(max-width: 768px) 100vw, 1200px" loading="lazy" alt={m.t} />
          <img className={cn("gm-bg", !activeA && "is-active")} id="gm-img-b" src={srcB} srcSet={responsiveSrcSet(srcB)} sizes="(max-width: 768px) 100vw, 1200px" loading="lazy" alt="" aria-hidden="true" />
          <div className="gm-scrim" aria-hidden="true" />
          <div className="gm-top" aria-hidden="true">
            <span className="gm-auto" id="gm-auto-label">
              <i />
              {reduced ? "Manual" : paused ? "Paused" : "Auto-playing"}
            </span>
            <span className="gm-top-count" id="gm-top-count">
              {pad(idx + 1)} — {pad(GOLDEN.length)}
            </span>
          </div>
          <div className="gm-content is-entering" id="gm-content" key={idx}>
            <p className="gm-kicker" id="gm-kicker">
              {m.games} · {m.where}
            </p>
            <p className="gm-year" id="gm-year">
              {m.y}
            </p>
            <h3 className="gm-title" id="gm-title">
              {m.t}
            </h3>
            <p className="gm-dek" id="gm-dek">
              {m.d}
            </p>
            <Link className="gm-read" id="gm-read" href={m.href}>
              Read the story →
            </Link>
          </div>
          <div className="gm-controls">
            <button type="button" className="gm-btn" id="gm-prev" aria-label="Previous moment" onClick={() => show(idxRef.current - 1)}>
              ‹
            </button>
            <button
              type="button"
              className="gm-btn gm-btn--play"
              id="gm-play"
              aria-label={paused ? "Play slideshow" : "Pause slideshow"}
              aria-pressed={paused ? "true" : "false"}
              onClick={() => {
                if (userPaused) {
                  setUserPaused(false);
                  if (!hoverPaused && !reduced) schedule(remainingRef.current);
                } else {
                  pauseTimer();
                  setUserPaused(true);
                }
              }}
            >
              {paused ? "▶" : "❚❚"}
            </button>
            <button type="button" className="gm-btn" id="gm-next" aria-label="Next moment" onClick={() => show(idxRef.current + 1)}>
              ›
            </button>
            <div className="gm-segs" id="gm-segs" role="tablist" aria-label="Golden moments">
              {GOLDEN.map((s, i) => (
                <button
                  key={s.y}
                  type="button"
                  className={cn("gm-seg", i < idx && "done", i === idx && "now")}
                  data-i={i}
                  role="tab"
                  aria-label={`${s.y}: ${s.t}`}
                  aria-selected={i === idx ? "true" : "false"}
                  onClick={() => setIdx(i)}
                >
                  <span />
                </button>
              ))}
            </div>
            <span className="gm-count" id="gm-count">
              {idx + 1} / {GOLDEN.length}
            </span>
          </div>
        </div>
        <p className="gm-note">Images are illustrative and do not show the athletes.</p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Grassroots to podium — the Aim, in the owner's words. The mission
   list and the "Everyone" card carry the live directory numbers. */

function GrassrootsSection({ events }: { events: DirectoryPageEvent[] | null }) {
  const total = events?.length ?? 566;
  const nOpen = events ? events.filter((e) => e.going_allowed).length : 28;
  const nFollow = total - nOpen;
  return (
    <section className="block mi-reveal" aria-label="Grassroots to podium" style={{ paddingBottom: 20 }} id="grassroots">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <p className="sec-kicker">The Aim</p>
            <h2 className="sec-title">Grassroots to podium</h2>
          </div>
          <p className="sec-side">From the first game a child plays to the podium at the end of it.</p>
        </div>
        <div className="aim-strip">
          <Link href="/fan-zone" className="aim-card c1">
            <p className="a-word">Cheer</p>
            <p>“Celebrate the sweat, sacrifices and grit”</p>
          </Link>
          <Link href="/events" className="aim-card c2">
            <p className="a-word">Compete</p>
            <p>“Pick up sport as a lifestyle, play with passion and respect, and build a sporting culture”</p>
          </Link>
          <Link href="/pathway" className="aim-card c3">
            <p className="a-word">Climb</p>
            <p>“Grassroots to podium”</p>
          </Link>
        </div>
        <div className="grass-grid">
          <article className="grass-mission">
            <h3>Build a sporting nation — not just champions</h3>
            <p>Podiums are the end. The base comes first: a ground to play on, a coach nearby, a next event to aim for.</p>
            <ul>
              <li>
                <span>
                  <b>Play first</b> — 28 states + 8 UTs, school to state level.
                </span>
              </li>
              <li>
                <span>
                  <b>Train close to home</b> — SAI centres + Khelo India academies.
                </span>
              </li>
              <li>
                <span>
                  <b>Compete often</b> — {total} events in 2026–27.
                </span>
              </li>
            </ul>
            <Link href="/india-sports-vision-2030#aim-pathway" className="mi-btn mi-btn--primary" style={{ marginTop: 14 }}>
              Read the Aim →
            </Link>
          </article>
          <div className="start-grid" aria-label="Start where you are">
            <Link href="/facilities" className="start-card">
              <span className="s-k">Players &amp; parents</span>
              <h3>Find a place to train</h3>
              <p>Centres and academies near you.</p>
              <span className="s-go">Facilities →</span>
            </Link>
            <Link href="/india-sports-vision-2030#aim-pathway" className="start-card">
              <span className="s-k">Athletes &amp; coaches</span>
              <h3>See the route up</h3>
              <p>Talent ID → district → state → national camp.</p>
              <span className="s-go">Pathway →</span>
            </Link>
            <Link href="/events" className="start-card">
              <span className="s-k">Everyone</span>
              <h3>Enter or follow an event</h3>
              <p>
                {nOpen} open to enter · {nFollow} to follow.
              </p>
              <span className="s-go">Events →</span>
            </Link>
            <Link href="/guide" className="start-card">
              <span className="s-k">New here</span>
              <h3>New to Indian sport?</h3>
              <p>Plain answers: how the Games work, what a repechage is, how to follow India.</p>
              <span className="s-go">Start here →</span>
            </Link>
          </div>
        </div>
        <div className="path-facts" aria-label="The grassroots base, in numbers">
          <div className="pf saf">
            <b>{SAI_CENTRES}</b>
            <span>open SAI centres</span>
            <small>Coaching, sports science, residential support.</small>
          </div>
          <div className="pf grn">
            <b>{KHELO_ACADEMIES}</b>
            <span>Khelo India academies</span>
            <small>Accredited, across sports and states.</small>
          </div>
          <div className="pf">
            <b>{KHELO_OUTLAY}</b>
            <span>Khelo India, 2026–31</span>
            <small>Infrastructure, talent, competitions.</small>
          </div>
        </div>
        <div className="f1-glass f1-pathway-vis">
          <div>
            <h3>
              Every Indian athlete, <em>visible</em>
            </h3>
            <p>
              Paralympic champions hold <b>60 medals</b> of their own (16 gold, 21 silver, 23 bronze), and the women&apos;s
              team beat South Korea <b>2–1</b> at the Women&apos;s Asian Champions Trophy in Bhopal. The pathway is for every
              Indian — para, women&apos;s and grassroots sport alike.
            </p>
          </div>
          <div className="f1-pathway-links">
            <Link href="/para" className="f1-btn f1-btn-ghost">
              Para sport →
            </Link>
            <Link href="/pathway" className="f1-btn f1-btn-ghost">
              The pathway →
            </Link>
            <Link href="/india-sports-vision-2030" className="f1-btn f1-btn-ghost">
              Vision 2030 →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Membership personalisation (preview §9, read-only on the homepage).
   Another agent owns the identity form and the GET /api/fan/identity
   endpoint. The homepage only READS: if localStorage carries a member
   identity, it resolves it (a stored id, or an object already carrying
   favourite_sport) and the hero/stories row lead with the favourite
   sport. If no identity exists — or the endpoint is not there yet —
   the homepage is unchanged. A failed lookup is silent, never an
   error state. */
const FAN_IDENTITY_KEY = "mi_fan_identity";

function useFanIdentity(): FanIdentity | null {
  const [identity, setIdentity] = useState<FanIdentity | null>(null);
  useEffect(() => {
    let cancelled = false;
    try {
      const raw = window.localStorage.getItem(FAN_IDENTITY_KEY);
      if (!raw) return;
      let id: string | null = null;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          if (parsed.favourite_sport && parsed.name) {
            if (!cancelled) setIdentity({ name: parsed.name, email: parsed.email ?? "", favourite_sport: parsed.favourite_sport });
            return;
          }
          if (typeof parsed.id === "string") id = parsed.id;
          else if (typeof parsed.identity_id === "string") id = parsed.identity_id;
        }
      } catch {
        id = raw;
      }
      if (!id) return;
      fetch(`/api/fan/identity?id=${encodeURIComponent(id)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!cancelled && d && d.name && d.favourite_sport) {
            setIdentity({ name: d.name, email: d.email ?? "", favourite_sport: d.favourite_sport });
          }
        })
        .catch(() => {});
    } catch {
      // localStorage unavailable — homepage stays unpersonalised.
    }
    return () => {
      cancelled = true;
    };
  }, []);
  return identity;
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* v1.4.93 (modern homepage elements): the scroll progress bar, the   */
/* scroll-reveal observer and the cursor-follow spotlight. The         */
/* spotlight is delegated: one pointermove listener on the document    */
/* sets --mx/--my on the nearest [data-spotlight] ancestor, so the    */
/* scorecard and the Desk news cards glow where the cursor is. The     */
/* reveal has a 1500ms safety net (and reveals at once under           */
/* prefers-reduced-motion) so content can never stay hidden.           */
/* ------------------------------------------------------------------ */

function useModernHome() {
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".mi-progress");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // v1.4.97 (AI magic): tilt runs only on fine pointers, never under
    // prefers-reduced-motion; touch and reduced-motion visitors keep the
    // plain CSS hover lift.
    const tiltOK = !reduce && window.matchMedia("(pointer: fine)").matches;
    let lastTilt: HTMLElement | null = null;
    const onScroll = () => {
      if (!bar) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = max > 0 ? `${(window.scrollY / max) * 100}%` : "0%";
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const onMove = (e: PointerEvent) => {
      const t = (e.target as HTMLElement | null)?.closest?.("[data-spotlight]") as HTMLElement | null;
      if (t) {
        const r = t.getBoundingClientRect();
        t.style.setProperty("--mx", `${e.clientX - r.left}px`);
        t.style.setProperty("--my", `${e.clientY - r.top}px`);
      }
      // v1.4.97 (AI magic): card tilt — the nearest [data-ai-tilt] card
      // (Desk news cards, Athletes to Watch cards) tilts a few degrees
      // toward the pointer, fine pointers only, never under
      // prefers-reduced-motion. The last tilted card is reset when the
      // pointer moves on, so no card stays tilted.
      if (tiltOK) {
        const card = (e.target as HTMLElement | null)?.closest?.("[data-ai-tilt]") as HTMLElement | null;
        if (card !== lastTilt) {
          if (lastTilt) lastTilt.style.transform = "";
          lastTilt = card;
        }
        if (card) {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          card.style.transform = `perspective(900px) rotateX(${((0.5 - py) * 5).toFixed(2)}deg) rotateY(${((px - 0.5) * 5).toFixed(2)}deg) translateY(-4px)`;
        }
      }
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    const reveal = Array.from(document.querySelectorAll<HTMLElement>(".mi-home-v20 .mi-reveal"));
    const safety = window.setTimeout(() => reveal.forEach((el) => el.classList.add("mi-in")), 1500);
    let io: IntersectionObserver | null = null;
    if (reduce || !("IntersectionObserver" in window)) {
      reveal.forEach((el) => el.classList.add("mi-in"));
    } else {
      io = new IntersectionObserver(
        (entries) => {
          for (const en of entries) {
            if (en.isIntersecting) {
              (en.target as HTMLElement).classList.add("mi-in");
              io?.unobserve(en.target);
            }
          }
        },
        { threshold: 0.05, rootMargin: "0px 0px 160px 0px" },
      );
      reveal.forEach((el) => io!.observe(el));
    }
    return () => {
      if (lastTilt) lastTilt.style.transform = "";
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointermove", onMove);
      window.clearTimeout(safety);
      io?.disconnect();
    };
  }, []);
}

export default function Home() {
  const { data: dirData } = useQuery<{ events?: DirectoryPageEvent[]; total?: number; today?: string }>({
    queryKey: ["/api/events/directory"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/events/directory");
      return res.json();
    },
    staleTime: 15 * 60 * 1000,
    refetchInterval: 15 * 60 * 1000,
  });
  const events = dirData?.events ?? null;
  /* v1.4.116 (home CLS 0.29): the hero lead flipped from the story
     fallback to the next major once the directory query resolved, and
     the hero card shifted. The server embeds the next major — same rule
     as heroLead in home-f1.tsx, computed from the DB — in the page shell
     as window.__MI_HERO__; it seeds the first render, and the query
     later confirms the same event, so the lead never flips. Absent in
     static previews, where the old behaviour applies. */
  const [heroSeed] = useState<DirectoryPageEvent | null>(() => {
    try {
      const w = (window as unknown as { __MI_HERO__?: unknown }).__MI_HERO__;
      return w && typeof w === "object" ? (w as DirectoryPageEvent) : null;
    } catch {
      return null;
    }
  });
  const today = dirData?.today ?? todayIstIso();
  const identity = useFanIdentity();

  // IST-midnight reload (the preview's midnight rollover): the date-driven
  // parts (On now, featured statuses, calendar) roll at 00:00 IST.
  useEffect(() => {
    const t = setTimeout(() => location.reload(), msUntilNextIstMidnight() + 1500);
    return () => clearTimeout(t);
  }, []);

  // v1.4.88: the For-you sport picker is lifted here so the beginner
  // hub (StartHere) and the For-you section share one sport — a member
  // picking a sport in StartHere re-orders For-you with it.
  const [forYouSport, setForYouSport] = useState<PickerSport>("All");

  // v1.4.88 (white-stripe rule): the new homepage is a dark page, so it
  // gets its own page-scoped body background (#081226, the v20 navy) on
  // mount, removed on unmount.
  useEffect(() => {
    document.body.classList.add("mi-home-page");
    return () => {
      document.body.classList.remove("mi-home-page");
    };
  }, []);

  // v1.4.93: the modern-elements effects (progress bar, scroll-reveal,
  // cursor-follow spotlight).
  useModernHome();

  return (
    <div className="mi-home-v18 mi-home-v20">
      <div className="mi-progress" aria-hidden="true" />
      <StoriesRow events={events} identity={identity} today={today} />
      <F1Hero events={events ?? (heroSeed ? [heroSeed] : undefined)} today={today} />
      <MedalTallyWidget events={events} today={today} />
      <FollowIndiaCarousel events={events ?? undefined} today={today} />
      <ForYou events={events ?? undefined} today={today} sport={forYouSport} onSportChange={setForYouSport} />
      <DeskNews today={today} />
      <PlayTeaser />
      <AthletesWatch />
      <EventCentre events={events} today={today} />
      <FeaturedMajors events={events} today={today} />
      <DeadlinesCalendar events={events} today={today} />
      <RoadToLACluster />
      <GoldenMoments />
      <GrassrootsSection events={events} />
      <StartHere onSportChosen={setForYouSport} />
      <AiDesk events={events ?? undefined} today={today} />
      <F1Closing />
    </div>
  );
}
