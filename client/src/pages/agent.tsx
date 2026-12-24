import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { ReactNode, CSSProperties } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Send, Radio, Newspaper, Bot, Clock, Search, Zap } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { istDateOf, toIso8601Utc } from "@shared/time-ist";
import { isStaleFor } from "@shared/provenance";
import { renderFixtureScore } from "@shared/score-templates";
import { usePollInterval } from "@/lib/live-stream";
import { cn } from "@/lib/utils";
import { sportImage, ARTICLES } from "@/data";
import { slugify } from "@shared/events-hubs";
import { PaginationControl } from "@/components/pagination-control";
import { MatchCentreRoundup, formatIstDay } from "@/components/match-centre-hub";
import { StatusTag } from "@/components/design-system";
import { ReportButton } from "@/components/action-buttons";
import "./match-centre.css";
import "./mc-sport-slider.css";
import "./mc-timezone.css";
import {
  loadMcZone, saveMcZone,
  formatMcTime, formatMcDate, formatMcDateTime,
  formatSnapshotLabel, formatFixtureTime, formatFixtureFeedTime,
  snapshotInstant,
  type McZone,
} from "@/lib/match-centre-time";
import {
  BOARD_SPORTS, BOARD_SNAPSHOT_DATE, buildBoard,
  WCC_LENS, wccGameLabel, STANDING_TABLES, FINAL_PLACINGS, RECORD_BOOK,
  boardResults, boardCountsBySport, sportLabel,
  FILTER_SPORTS,
  trendTopics, topStories, deskSignals,
  answerBoardQuestion, summariseBoard, dayLabel, shortDateLabel,
  boardCoverageRange, coverageRangeLabel, trendWindowLabel,
  parseBoardShare, boardShareQuery,
  type BoardItem, type TrendTopicWithCount, type BoardTab,
} from "@/lib/match-centre-board";
import {
  cardedSportRow, trendWebNodes, resolveTrendLabelOffsets,
} from "@/lib/mc-sport-slider";
import {
  mergeBoardArticles, deriveBoardSnapshotDate,
  type BoardWireRow,
} from "@/lib/match-centre-wire";
import { buildSixDaySchedule } from "@/lib/match-centre-schedule";
import type { DirectoryEvent } from "@shared/events-directory";

/* v1.4.194 — Match Centre redesigned from Aman's "Final" HTML
 * (match-centre-final-design.html), ported to the site's own data.
 *
 * DATA: the board is the Desk wire (client/src/data/content.json
 * ARTICLES via @/lib/match-centre-board) — 21 verified results, 0
 * fixtures (v1.4.200, Aman's "scores only" call, 10 Dec 2026: the 2
 * Desk fixtures and the 15 directory fixtures from v1.4.199 are
 * removed). The October SQL results/news/fixtures tables
 * contain none of the December items and are NOT the board's source.
 * The lens's final 7.5–5.5 state is a hardcoded verified state in the
 * board module (panel id 213, published 11 Dec 2026, for the Game 13
 * draw; Game 12 was panel id 173, 9 Dec 2026; cross-checked against
 * Firstpost / Deccan Herald / The Tribune; schedule from the FIDE
 * Regulations) — see the LENS SOURCE comment there.
 *
 * What the design lost in the port (each is a deliberate, recorded
 * cut, not a silent drop):
 * - The Game 12 what-if widget: Game 12 is over. Replaced by a
 *   Game 12 result recap + the verified Game 13/14/tiebreak lines.
 *   No countdown: no unverified start time is rendered.
 * - The design's trend scores and deltas: uncomputable from any tree
 *   data. The web ranks topics by Desk-story counts, 2–8 Dec, labelled
 *   "Stories this week"; the estimates badge is gone.
 * - Standings rows for Japan / China / Uzbekistan (rowing), South
 *   Africa / Canada (wrestling), China 1st / Chinese Taipei 12th
 *   (ITTF): no tree source. India rows only, labelled partial.
 * - ITTF "2W/0L": only the placement mini-stage. Rendered as the
 *   honest tournament record, 5W / 6L from 11 ties.
 * - Design fixtures PVL Day 9, Dempo v Rajasthan United, Gokulam
 *   Kerala v Real Kashmir: their Desk stories exist in the tree
 *   (backfilled in v1.4.196) but the 194 model cards are kept
 *   verbatim in v1.4.200 — refreshing them to the absolute latest
 *   is a follow-up call (PATCH_NOTES §200.4). The Guwahati men's
 *   final result; the ISF Gymnasiade closing; India women v South
 *   Africa Test; both ISL 9 Dec fixtures; BWF semi/final dates and
 *   opening pairings: absent from every tree source, not rendered.
 * - The design's in-claude.ai AI call: it works only inside
 *   claude.ai. Ask the board answers locally from board data only
 *   (deterministic);
 *   the Wire Desk panel below keeps the deterministic
 *   POST /api/agent/query engine.
 * - Importance stars and the "Most important" sort: no tree source
 *   for importance. Newest first only.
 * - The design's .thm button, Google Fonts link and
 *   prefers-color-scheme fallback: the site header's <ThemeToggle />
 *   owns the switch, the site font stack is used, and the site
 *   always writes an explicit data-theme (prefs.tsx).
 * - The design's absolute off-site news links: news never links
 *   out — Top Stories use internal /news/<slug> links.
 * - The ±3h "live" predicate: a fixture counted as "Live" up to 3h
 *   BEFORE it started. Re-gated (see client/src/lib/live-state.ts):
 *   nothing is labelled Live unless a live feed marks a match in
 *   progress. The board itself carries results only (v1.4.200), so
 *   no board item can ever be in progress.
 *
 * 189 behaviours carried over (recon §12): the five view tabs
 * (Live / Starting soon / Final / Reported / News) with URL state;
 * provenance per board card (Source + date + Verified badge);
 * ReportButton on each card; quarantine + stale panels; refresh
 * actions + admin-only notice; news polling + pagination; the
 * roundup mechanism (top stories computed from ARTICLES); the Wire
 * Desk chat (deterministic /api/agent/query, B40/B41 guards);
 * leagueFor linking (own pages only). Dropped with a note: the
 * wire-results list and its hub controls (Men/Women toggle, date
 * chips, 56-sport chips, results pagination) — the board is now
 * the Desk wire, not the October RSS feed; the wire feed remains
 * reachable via the News tab and the Wire Desk chat. */

/* v1.4.189 §B2 (approved preview): the sport glyph on a result or
   fixture card. A sport with no glyph gets 🏅. */
const SPORT_EMOJI: Record<string, string> = {
  "Table Tennis": "🏓", Football: "⚽", Cricket: "🏏", Badminton: "🏸",
  Hockey: "🏑", Boxing: "🥊", Wrestling: "🤼", Shooting: "🎯",
  Athletics: "🏃", Kabaddi: "🤼", Volleyball: "🏐", Basketball: "🏀",
  Tennis: "🎾", Squash: "🎾", Golf: "⛳", Swimming: "🏊", Sailing: "⛵",
  Rowing: "🚣", Judo: "🥋", Chess: "♟️", Gymnastics: "🤸",
  Weightlifting: "🏋️", "Para Sports": "🏅",
};
function sportEmoji(sport?: string | null): string {
  return SPORT_EMOJI[String(sport ?? "")] ?? "🏅";
}
/* Fixtures carry a league, not a sport — the league names it. */
const FIXTURE_SPORT: Record<string, string> = { isl: "Football", pkl: "Kabaddi", hil: "Hockey" };

// Mirror of the server LISTED_SPORTS (server/sports-agent.ts) plus the "all"
// filter entry. Used by the wire-desk query guard and the News tab filter.
const ALL_LISTED_SPORTS = [
  "all",
  "Cricket",
  "Football",
  "Kabaddi",
  "Hockey",
  "Athletics",
  "Badminton",
  "Shooting",
  "Archery",
  "Wrestling",
  "Boxing",
  "Weightlifting",
  "Para Sports",
  "Table Tennis",
  "Squash",
  "Tennis",
  "Golf",
  "Swimming",
  "Sailing",
  "Rowing",
  "Judo",
  "Mixed Martial Arts",
  "Kurash",
  "Wushu",
  "Sepaktakraw",
  "Soft Tennis",
  "Cycling",
  "Chess",
  "Basketball",
  "Volleyball",
  "Handball",
  "Rugby",
  "Netball",
  "Taekwondo",
  "Gymnastics",
  "Motorsport",
  "Triathlon",
  "Esports",
  "Baseball",
  "Karate",
  "Powerlifting",
  "Bodybuilding",
  "Skateboarding",
  "Surfing",
  "Ice Hockey",
  "Kickboxing",
  "Muaythai",
  "Fencing",
  "Kho Kho",
  "Billiards and Snooker",
  "Sport Climbing",
  "Pickleball",
  "Softball",
  "Roller Sports",
  "Pencak Silat",
  "Water Polo"
] as const;

function timeAgo(dateStr?: string | null): string {
  if (!dateStr) return "recently";
  const diffMs = Date.now() - new Date(dateStr).getTime();
  if (diffMs < 0 || isNaN(diffMs)) return "just now";
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins === 1) return "1 min ago";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs === 1) return "1 hr ago";
  if (hrs < 24) return `${hrs} hrs ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/* v1.4.75 (B40): Wire Desk answers arrive as Markdown from the server
   (server/sports-agent.ts answerQuery) and were rendered as raw text.
   Links are deliberately NOT rendered as anchors — the standing
   no-external-links rule for news stands — so `[Read source](url)`
   becomes plain-text attribution and a raw URL never appears on
   screen. */
function renderInlineMd(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    const bold = /^\*\*([^*]+)\*\*$/.exec(part);
    if (bold) {
      const labelled = /^\[([^\]]+)\]$/.exec(bold[1]);
      return <strong key={key}>{labelled ? labelled[1] : bold[1]}</strong>;
    }
    const ital = /^\*([^*]+)\*$/.exec(part);
    if (ital) return <em key={key}>{ital[1]}</em>;
    const code = /^`([^`]+)`$/.exec(part);
    if (code) return <code key={key} className="rounded bg-[var(--mi-surface-2)] px-1 py-0.5 font-mono text-[0.85em]">{code[1]}</code>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      // Plain-text attribution only: no anchor, no URL (B40).
      if (/^https?:\/\//.test(link[1])) return null;
      return <span key={key} className="font-semibold text-muted-foreground">{link[1]}</span>;
    }
    return <span key={key}>{part}</span>;
  });
}

function renderWireMarkdown(text: string): ReactNode {
  const lines = String(text ?? "").split("\n");
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flushList = () => {
    if (list.length === 0) return;
    const items = list;
    list = [];
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="list-disc space-y-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>{renderInlineMd(item, `li-${blocks.length}-${i}`)}</li>
        ))}
      </ul>,
    );
  };
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("### ")) {
      flushList();
      blocks.push(
        <p key={`h-${idx}`} className="font-display text-base font-bold">
          {renderInlineMd(trimmed.slice(4), `h-${idx}`)}
        </p>,
      );
      return;
    }
    if (trimmed.startsWith("- ")) {
      list.push(trimmed.slice(2));
      return;
    }
    if (trimmed === "") {
      flushList();
      return;
    }
    flushList();
    blocks.push(<p key={`p-${idx}`}>{renderInlineMd(line, `p-${idx}`)}</p>);
  });
  flushList();
  return <div className="space-y-2">{blocks}</div>;
}

/* v1.4.75 (B41): the server answers any query it cannot place with the
   same past-day digest, so a nonsense query silently returned the
   default digest. Client-side, no backend change: a query matches
   when it names a listed sport, uses a general wire word, or shares a
   word with a returned headline/title. Otherwise the digest is
   withheld and an honest no-match message is shown instead. */
const WIRE_GENERIC_WORDS = ["result", "results", "score", "scores", "news", "today", "latest", "update", "updates", "win", "won", "medal", "medals", "india", "indian"];
const WIRE_STOP = new Set(["the", "and", "for", "with", "from", "about", "what", "when", "where", "who", "did", "does", "any", "are", "was", "were", "how", "many"]);
function wireQueryHasMatch(query: string, results: any[], news: any[]): boolean {
  const q = query.toLowerCase();
  if (ALL_LISTED_SPORTS.some((s) => s !== "all" && q.includes(s.toLowerCase()))) return true;
  if (WIRE_GENERIC_WORDS.some((w) => new RegExp(`\\b${w}\\b`).test(q))) return true;
  const words = q.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !WIRE_STOP.has(w));
  if (words.length === 0) return false;
  const hay = [...results, ...news].map((x) => String(x.headline ?? x.title ?? "").toLowerCase()).join(" ");
  return words.some((w) => hay.includes(w));
}

/* v1.4.75 (B47): every result/news entry links to the site's own pages
   only — never an external site. A wire entry has no Desk article of
   its own, so its closest site page is its sport's events hub
   (/events/sport/<slug>), where the sport's verified directory events
   live; the Match Centre itself is the fallback for the strip. */
function sportHub(sport?: string | null): string {
  return `/events/sport/${slugify(sport ?? "cricket")}`;
}

/* v1.4.75 (B48): league detection from the entry itself — ISL, Pro
   Kabaddi and Hockey India League link to the site's own /leagues page;
   the Syed Mushtaq Ali Trophy (no league tab of its own) links to the
   cricket events hub. No external league links anywhere. */
function leagueFor(item: any): { label: string; href: string } | null {
  const text = `${item?.headline ?? ""} ${item?.title ?? ""} ${item?.event ?? ""}`.toLowerCase();
  if (text.includes("isl") || text.includes("indian super league")) return { label: "Indian Super League", href: "/leagues" };
  if (text.includes("pro kabaddi") || text.includes("pkl")) return { label: "Pro Kabaddi", href: "/leagues" };
  if (text.includes("hockey india league") || text.includes("hil")) return { label: "Hockey India League", href: "/leagues" };
  if (text.includes("syed mushtaq ali") || text.includes("smat")) return { label: "Syed Mushtaq Ali Trophy", href: "/events/sport/cricket" };
  return null;
}

type MatchCentreTab = "live" | "soon" | "final" | "reported" | "news";
const MATCH_CENTRE_TABS: MatchCentreTab[] = ["live", "soon", "final", "reported", "news"];
function isMatchCentreTab(t: string | null): t is MatchCentreTab {
  return t !== null && (MATCH_CENTRE_TABS as string[]).includes(t);
}

/* v1.4.189 §B — fixture card for the Live / Starting soon tabs. The
   score renders through the 188 templates (shared/score-templates).
   "Live" is used only for a fixture the feed marks live — a match
   actually in progress. */
function BoardFixtureCard({ fx, live = false, tz }: { fx: any; live?: boolean; tz: McZone }) {
  const score = renderFixtureScore({
    status: fx.status,
    home_score: fx.home_score,
    away_score: fx.away_score,
    score_json: fx.score_json ?? null,
  });
  const isLive = live || String(fx.status ?? "").toLowerCase() === "live";
  const glyph = sportEmoji(fx.sport ?? FIXTURE_SPORT[String(fx.league ?? "").toLowerCase()]);
  return (
    <div
      className="group relative flex flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-sm transition-all hover:shadow-lg"
      data-testid={`board-fixture-${fx.id}`}
      style={{ minWidth: 0, overflowWrap: "anywhere" }}
    >
      <div style={{ minWidth: 0 }}>
        <div className="flex items-start justify-between gap-2">
          <span className="text-[22px]" aria-hidden="true">{glyph}</span>
          {isLive ? (
            <StatusTag status="live" />
          ) : (
            <span className="whitespace-nowrap rounded-full bg-[#dbeafe] px-2.5 py-1 text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-[#1d4ed8]">Starting soon</span>
          )}
        </div>
        <p className="mt-2 text-[12.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
          {fx.league_name ?? fx.league}
        </p>
        <h3 className="mt-1 font-display text-[19px] font-bold leading-snug">
          {fx.home} vs {fx.away}
        </h3>
        {score.display ? (
          <p className="mt-2 font-display text-[26px] font-extrabold leading-tight">
            <span className="text-[var(--mi-green-text)]">{score.display}</span>
          </p>
        ) : (
          <>
            <p className="mt-2 text-[17px] font-bold text-muted-foreground">Fixture — no result yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {/* v1.4.196: the feed's "HH:MM" wall time is IST (the old
                  rendering asserted "Starts 19:30 IST"); it is
                  converted from fx.date + fx.time in the chosen zone.
                  No date on the row → the old IST rendering stands. */}
              {fx.time ? `Starts ${formatFixtureFeedTime(fx.date, fx.time, tz) || `${fx.time} IST`}` : "Start time to be confirmed"}{fx.venue ? ` · ${fx.venue}` : ""}
            </p>
          </>
        )}
      </div>
      <p className="mt-4 border-t border-border pt-3 text-[12.5px] leading-relaxed text-muted-foreground">
        Source: <b className="text-foreground">{fx.source ?? "League fixtures feed"}</b>
      </p>
    </div>
  );
}

/* Board tabs from the Final design: All / For you / Results /
   Saved. v1.4.200: the Fixtures tab is gone with the fixture cards
   — the board is results only. BoardTab lives in the board module
   (it is the share-URL type too); BOARD_TABS pairs it with labels
   here. */
const BOARD_TABS: [BoardTab, string][] = [
  ["all", "All"],
  ["you", "For you"],
  ["r", "Results"],
  ["saved", "Saved"],
];

const TREND_KIND_COLOR: Record<string, string> = {
  athlete: "var(--mc-blue)",
  team: "var(--mc-green)",
  event: "var(--mc-vio)",
  moment: "var(--mc-amb)",
  sport: "var(--mc-cyan)",
};

function loadStoredSet(key: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) ?? "[]"));
  } catch {
    return new Set();
  }
}

export default function SportsAgentPage() {
  const queryClient = useQueryClient();
  // v1.4.194: page-scoped body class (v1.4.32 / v1.4.46 pattern) —
  // the mc-page tone #050711, in both themes.
  useEffect(() => {
    document.body.classList.add("mc-page");
    return () => {
      document.body.classList.remove("mc-page");
    };
  }, []);

  // v1.4.189 §B: the five view tabs are URL state (?tab=) for
  // shareability — a shared link re-applies the same view. Default
  // is the full reported board; "Live" is a filter for matches
  // actually ongoing, not a claim that one is.
  const [activeTab, setActiveTab] = useState<MatchCentreTab>(() => {
    if (typeof window === "undefined") return "reported";
    const t = new URLSearchParams(window.location.search).get("tab");
    return isMatchCentreTab(t) ? t : "reported";
  });
  // News tab filters (189): sport + date, both from the live wire.
  const [newsSport, setNewsSport] = useState<string>("all");
  const [newsDate, setNewsDate] = useState<string>("all");
  // Board state (Final design): filter tab, search, sport, trend.
  // v1.4.195: the board state is URL state (?btab= ?bsport=
  // ?btrend=) like the page's ?sport=/?tab=, so a shared link
  // restores the exact board view; unknown values fall back to the
  // defaults inside parseBoardShare, never to a broken view.
  const [boardTab, setBoardTab] = useState<BoardTab>(() => {
    if (typeof window === "undefined") return "all";
    return parseBoardShare(window.location.search).boardTab;
  });
  const [boardQuery, setBoardQuery] = useState("");
  const [boardSport, setBoardSport] = useState<string>(() => {
    if (typeof window === "undefined") return "all";
    return parseBoardShare(window.location.search).boardSport;
  });
  const [trendFilter, setTrendFilter] = useState<TrendTopicWithCount | null>(() => {
    if (typeof window === "undefined") return null;
    const id = parseBoardShare(window.location.search).trendId;
    return id ? trendTopics(ARTICLES).find((t) => t.id === id) ?? null : null;
  });
  // v1.4.195: board display paging — 10 items first, "Show more"
  // reveals the next 5 (15 shown), then pagination in pages of 15
  // (page 1 is the 15 already shown). Display paging only: the tab
  // counts and the filtering are unchanged, and the visible count
  // resets to 10 whenever the filter changes (reset effect below,
  // next to filteredBoard).
  const BOARD_PAGE_SIZE = 15;
  const [boardShown, setBoardShown] = useState(10);
  const [boardPage, setBoardPage] = useState(1);
  const [boardPaged, setBoardPaged] = useState(false);
  // Saved items and followed sports are per-visitor localStorage
  // only (design keys mc-saved / mc-follow), 0 by default, never seeded.
  const [saved, setSaved] = useState<Set<string>>(() => loadStoredSet("mc-saved"));
  const [follow, setFollow] = useState<Set<string>>(() => loadStoredSet("mc-follow"));
  useEffect(() => {
    try {
      localStorage.setItem("mc-saved", JSON.stringify([...saved]));
      localStorage.setItem("mc-follow", JSON.stringify([...follow]));
    } catch {
      /* storage unavailable — follows/saves stay in-memory */
    }
  }, [saved, follow]);
  // v1.4.196: Match Centre timezone — IST / SGT / Local, persisted
  // in localStorage as mc-tz (same pattern as mc-saved / mc-follow),
  // default IST. Every clock time on this page renders through it.
  const [tz, setTz] = useState<McZone>(() => loadMcZone());
  useEffect(() => {
    saveMcZone(tz);
  }, [tz]);
  // Ask the board (local, board-only) + Summarise view.
  const [askOpen, setAskOpen] = useState(false);
  const [askInput, setAskInput] = useState("");
  const [askAnswer, setAskAnswer] = useState<string | null>(null);
  // v1.4.196: the last asked question, so a timezone switch can
  // re-answer it in the new zone instead of leaving a stale answer.
  const [askedQ, setAskedQ] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const askRef = useRef<HTMLInputElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  // v1.4.196: board-tab swipe start point (pointer events, >50px
  // horizontal, dominant-axis — preview rule; same constants as
  // swipeNextTabIndex in @/lib/mobile-nav-196).
  const boardSwipeRef = useRef<{ x: number; y: number } | null>(null);
  // Trend web selection + command palette.
  const [pickedTrend, setPickedTrend] = useState<TrendTopicWithCount | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [paletteIdx, setPaletteIdx] = useState(0);
  const paletteInputRef = useRef<HTMLInputElement | null>(null);
  // v1.4.195: sports palette — a second use of the same mc-palette
  // overlay pattern (same classes, same keyboard contract as the
  // command palette above); it replaces the native board sport
  // <select>. State lives here with the command palette's so the two
  // never become a parallel implementation.
  const [sportPaletteOpen, setSportPaletteOpen] = useState(false);
  const [sportPaletteQuery, setSportPaletteQuery] = useState("");
  const [sportPaletteIdx, setSportPaletteIdx] = useState(0);
  const sportTriggerRef = useRef<HTMLButtonElement | null>(null);
  const sportPaletteInputRef = useRef<HTMLInputElement | null>(null);
  // The wire-desk search keeps its panel, below the board (it is not
  // one of the five board tabs).
  const [chatOpen, setChatOpen] = useState(false);
  // v1.4.75 (B42): the two refresh actions are admin-gated (401 for
  // public visitors) with no feedback. A failed refresh shows an
  // honest admin-only notice instead of failing silently.
  const [adminNotice, setAdminNotice] = useState(false);
  // Numbered pagination for the News tab (12 stories per page).
  const [agentNewsPage, setAgentNewsPage] = useState(1);
  const AGENT_NEWS_PAGE_SIZE = 12;
  const [extraAgentNews, setExtraAgentNews] = useState<any[]>([]);
  const [extraAgentNewsCursor, setExtraAgentNewsCursor] = useState<number | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [chatLog, setChatLog] = useState<{ role: "user" | "agent"; text: string; results?: any[]; news?: any[] }[]>([
    {
      role: "agent",
      text: "Welcome to the **Momentum Daily Results Feed & Sports Wire Desk**. All results and news dispatches are sourced directly from sports news RSS feeds across India's 55 sports.\n\nAsk about today's outcomes: *'Did India win in shooting?'*, *'Latest cricket score'*, or *'Any badminton results?'*."
    }
  ]);

  // v1.4.198 — the board reads the live Desk wire
  // (GET /api/desk-wire: published Desk articles only — NOT
  // /api/agent/news, which is the RSS feed; see
  // match-centre-wire.ts). Fetch on mount + on query invalidation
  // only: staleTime Infinity, no refetch interval, no window-focus
  // refetch. While the wire is pending, erroring or empty, wireRows
  // is undefined/[] so boardArticles === ARTICLES: the page renders
  // from shipped data with no flash of empty and no error UI.
  const { data: boardWireData } = useQuery<{ articles?: BoardWireRow[]; updatedAt?: string | null }>({
    queryKey: ["/api/desk-wire", "board"],
    queryFn: async () => (await apiRequest("GET", "/api/desk-wire")).json(),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  // v1.4.199 — the "Next six days" panel reads the verified directory
  // (GET /api/events/directory, public, cached). The window starts on
  // the API's `today` (IST, server-side) when available, else the
  // client's own IST date — so the panel rolls with the visitor's
  // date. While pending, the day rows still render their dates with a
  // "Loading events…" line; on error the marquee fixtures still render
  // and a note says the directory is unavailable. The snapshot date
  // below is untouched: it still derives from the newest story date.
  const { data: directoryData, isLoading: directoryLoading, isError: directoryError } = useQuery<{
    events: DirectoryEvent[];
    total: number;
    today: string;
  }>({
    queryKey: ["/api/events/directory"],
    queryFn: async () => (await apiRequest("GET", "/api/events/directory")).json(),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  const scheduleToday = directoryData?.today ?? istDateOf(new Date().toISOString());
  const sixDaySchedule = useMemo(
    () => buildSixDaySchedule(scheduleToday, directoryData?.events ?? []),
    [scheduleToday, directoryData?.events],
  );
  const boardArticles = useMemo(
    () => mergeBoardArticles(boardWireData?.articles ?? [], ARTICLES),
    [boardWireData],
  );
  const boardItems = useMemo(() => buildBoard(boardArticles), [boardArticles]);
  // The snapshot date is derived from the merged articles (newest
  // story date, clamped to today) — never a future fixture date.
  // BOARD_SNAPSHOT_DATE is the fallback when the list is empty.
  const snapshotDate = useMemo(
    () => deriveBoardSnapshotDate(boardArticles, BOARD_SNAPSHOT_DATE),
    [boardArticles],
  );
  const boardToday = snapshotDate;
  const wireUpdatedIso = useMemo(
    () => toIso8601Utc(boardWireData?.updatedAt ?? boardWireData?.articles?.[0]?.published_at),
    [boardWireData],
  );
  // v1.4.201 — the rail date and the coverage range derive from the
  // merged story data, never hardcoded. The rail date is the derived
  // snapshot date (newest story date), so it agrees with the board
  // snapshot by construction. The coverage range is the min–max of
  // the counted stories (trend window through the snapshot date);
  // when the merged list is empty it falls back to the trend window.
  const coverageRange = useMemo(
    () => boardCoverageRange(boardArticles, boardToday),
    [boardArticles, boardToday],
  );
  const coverageLabel = coverageRange
    ? coverageRangeLabel(coverageRange.start, coverageRange.end)
    : trendWindowLabel(boardArticles);
  const railDateLabel = shortDateLabel(boardToday);

  // Board data (computed from the merged wire + shipped articles).
  const trends = useMemo(() => trendTopics(boardArticles), [boardArticles]);
  // v1.4.198: the stored trend id (?btrend=) is re-resolved against
  // the MERGED trends when rendering, so its count stays fresh.
  // v1.4.201: the topic set CAN change now (five topics dropped with
  // the card refresh), so a stored id that no longer resolves falls
  // back to NO filter — the full board — instead of keeping the stale
  // topic object, which filtered the board to nothing. Shareable
  // board URLs are unchanged.
  const trendFilterResolved = useMemo(
    () => (trendFilter ? trends.find((t) => t.id === trendFilter.id) ?? null : null),
    [trendFilter, trends],
  );
  const signals = useMemo(() => deskSignals(boardArticles, boardToday), [boardArticles, boardToday]);
  const stories = useMemo(() => topStories(boardArticles, boardToday), [boardArticles, boardToday]);
  const countsBySport = useMemo(() => boardCountsBySport(boardItems), [boardItems]);
  const resultsCount = boardResults(boardItems).length;
  const sportsWithItems = useMemo(
    () => new Set(boardItems.map((i) => i.sport)).size,
    [boardItems],
  );
  const storySport = useMemo(() => {
    const m = new Map<string, string>();
    for (const item of boardItems) if (item.slug) m.set(item.slug, item.sport);
    return m;
  }, [boardItems]);

  // Query real news (the News tab + the stale check).
  const { data: newsData, isLoading: newsLoading } = useQuery<{
    sport: string;
    count: number;
    news: any[];
    nextCursor?: number | null;
    lastUpdated?: string | null;
  }>({
    queryKey: ["/api/agent/news", newsSport],
    queryFn: async () => {
      const url = newsSport === "all" ? "/api/agent/news?limit=100" : `/api/agent/news?sport=${encodeURIComponent(newsSport)}&limit=100`;
      const res = await apiRequest("GET", url);
      return res.json();
    },
    refetchInterval: usePollInterval(25000),
  });

  // Mutations (refresh actions — admin-gated, 401 for visitors).
  const refreshResultsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/agent/results/fetch");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent/results"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agent/results/dates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agent/news"] });
      // v1.4.198: the board re-derives from the Desk wire when it invalidates.
      queryClient.invalidateQueries({ queryKey: ["/api/desk-wire"] });
    },
    onError: () => setAdminNotice(true),
  });

  const fetchNewsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/agent/news/fetch", { sport: newsSport });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent/news"] });
      // v1.4.198: the board re-derives from the Desk wire when it invalidates.
      queryClient.invalidateQueries({ queryKey: ["/api/desk-wire"] });
    },
    onError: () => setAdminNotice(true),
  });

  const queryMutation = useMutation({
    mutationFn: async (query: string) => {
      const res = await apiRequest("POST", "/api/agent/query", { query });
      return res.json();
    },
    onSuccess: (data, variables) => {
      // v1.4.75 (B41): withhold the default digest when nothing matched.
      const relatedResults = data.relatedResults ?? [];
      const relatedNews = data.relatedNews ?? [];
      if (!wireQueryHasMatch(variables, relatedResults, relatedNews)) {
        setChatLog(prev => [
          ...prev,
          { role: "user", text: variables },
          { role: "agent", text: `No results matched "${variables}" in the Wire Desk. Try a sport name — for example "hockey results today" — or ask for the latest results across all sports.` },
        ]);
        setUserQuery("");
        return;
      }
      setChatLog(prev => [
        ...prev,
        { role: "user", text: variables },
        { role: "agent", text: data.answer, results: data.relatedResults, news: data.relatedNews }
      ]);
      setUserQuery("");
    }
  });

  const handleSendQuery = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!userQuery.trim() || queryMutation.isPending) return;
    queryMutation.mutate(userQuery.trim());
  };

  // v1.4.189 §B: sync the view tab + news sport into the URL
  // (replaceState, no history spam) so a board view is shareable.
  // v1.4.195: the board state joins it (?btab= ?bsport= ?btrend=,
  // built by boardShareQuery) — the board param names cannot
  // collide with the page's sport/tab params.
  useEffect(() => {
    try {
      const params = new URLSearchParams(boardShareQuery({ boardTab, boardSport, trendId: trendFilter?.id ?? null }));
      if (newsSport !== "all") params.set("sport", newsSport);
      if (activeTab !== "reported") params.set("tab", activeTab);
      const qs = params.toString();
      const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", url);
    } catch {
      /* history unavailable — filters still work in-memory */
    }
  }, [newsSport, activeTab, boardTab, boardSport, trendFilter]);
  useEffect(() => { setAgentNewsPage(1); setExtraAgentNews([]); setExtraAgentNewsCursor(null); }, [newsSport, newsDate]);

  // v1.4.189 §B: the Live tab reads the fixtures feed for matches
  // actually in progress (status "live"); the Starting soon tab reads
  // the 188 schedule API for this week's fixtures. Both are fetched
  // only while their tab is open.
  const { data: liveFixturesData } = useQuery<{ fixtures: any[] }>({
    queryKey: ["/api/fixtures", "live"],
    queryFn: async () => (await apiRequest("GET", "/api/fixtures")).json(),
    enabled: activeTab === "live",
    staleTime: 60 * 1000,
  });
  const liveFixtures = (liveFixturesData?.fixtures ?? []).filter((fx: any) => String(fx.status ?? "").toLowerCase() === "live");
  const { data: soonData } = useQuery<{ dates: { date: string; fixtures: any[] }[]; note?: string }>({
    queryKey: ["/api/schedule", "week"],
    queryFn: async () => (await apiRequest("GET", "/api/schedule?window=week")).json(),
    enabled: activeTab === "soon",
    staleTime: 60 * 1000,
  });
  const soonGroups = soonData?.dates ?? [];
  // v1.4.189 §B: stale state — no fresh ingest in 15 minutes (the
  // shared live threshold, shared/provenance.ts). lastUpdated is the
  // news feed's last fetch time.
  const lastIngest = newsData?.lastUpdated ?? null;
  // v1.4.196: "Last checked" is a relative duration (zone-free), so
  // the absolute ingest instant is rendered beside it in the chosen
  // zone. lastUpdated is a naive SQLite datetime (UTC) or an ISO
  // string; toIso8601Utc normalises both, and a date-only value
  // yields null (no time was ever recorded) — then no absolute time
  // is shown rather than an invented one.
  const lastIngestIso = toIso8601Utc(lastIngest);
  const syncInstantIso = lastIngestIso ?? wireUpdatedIso;
  const snapshotInstantValue = useMemo(
    () => syncInstantIso ?? snapshotInstant(snapshotDate),
    [syncInstantIso, snapshotDate],
  );
  const lastCheckedAbs = syncInstantIso ? formatMcDateTime(syncInstantIso, tz) : null;
  const boardStale = !newsLoading && isStaleFor("live", lastIngest);

  // ---- board filtering (Final design) ----
  const filteredBoard = useMemo(() => {
    const q = boardQuery.trim().toLowerCase();
    return boardItems.filter((item) => {
      if (boardTab === "saved" && !saved.has(item.id)) return false;
      if (boardTab === "you" && !follow.has(item.sport)) return false;
      if (boardTab === "r" && item.kind !== "result") return false;
      if (boardSport !== "all" && item.sport !== boardSport) return false;
      if (trendFilterResolved && !trendFilterResolved.boardIds.includes(item.id)) return false;
      if (q && !(item.title + " " + item.event + " " + item.detail + " " + BOARD_SPORTS.find((s) => s.key === item.sport)?.label).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [boardItems, boardTab, boardQuery, boardSport, trendFilterResolved, saved, follow]);

  // v1.4.196: the view summary renders in the chosen zone — a zone
  // switch re-summarises the current view in the new zone, so the
  // summary never goes stale in the old zone.
  useEffect(() => {
    if (summary !== null) setSummary(summariseBoard(filteredBoard, tz));
  }, [tz]);

  // ---- board display paging (v1.4.195) ----
  // The visible count resets to 10 whenever the filter changes —
  // same dependencies as filteredBoard above.
  useEffect(() => {
    setBoardShown(10);
    setBoardPage(1);
    setBoardPaged(false);
  }, [boardItems, boardTab, boardQuery, boardSport, trendFilterResolved, saved, follow]);
  const boardTotalPages = Math.max(1, Math.ceil(filteredBoard.length / BOARD_PAGE_SIZE));
  const displayedBoard = useMemo(() => {
    if (!boardPaged) return filteredBoard.slice(0, boardShown);
    const start = (boardPage - 1) * BOARD_PAGE_SIZE;
    return filteredBoard.slice(start, start + BOARD_PAGE_SIZE);
  }, [filteredBoard, boardPaged, boardShown, boardPage]);
  const showMoreBoard = () => {
    // One More step: 10 -> 15. If items still remain after 15,
    // switch to pagination (page 1 is the 15 already shown);
    // otherwise just show the rest and the button goes away.
    setBoardShown(Math.min(boardShown + 5, filteredBoard.length));
    if (filteredBoard.length > BOARD_PAGE_SIZE) {
      setBoardPaged(true);
      setBoardPage(1);
    }
  };

  // ---- Ask the board (local, board-only) ----
  const askBoard = (question: string) => {
    const q = question.trim();
    if (!q) return;
    setAskOpen(true);
    setAskedQ(q);
    const answer = answerBoardQuestion(q, tz);
    setAskAnswer(
      answer ??
      `That isn't published on this board. The board covers the Desk's verified results from ${coverageLabel}, the World Chess Championship, and the next six days — try asking about a result, a medal, or the chess title race.`,
    );
  };
  // v1.4.196: the board answer renders in the chosen zone — a zone
  // switch re-answers the last asked question in the new zone, so
  // the answer never goes stale in the old zone.
  useEffect(() => {
    if (askedQ === null) return;
    const answer = answerBoardQuestion(askedQ, tz);
    setAskAnswer(
      answer ??
      `That isn't published on this board. The board covers the Desk's verified results from ${coverageLabel}, the World Chess Championship, and the next six days — try asking about a result, a medal, or the chess title race.`,
    );
  }, [tz]);

  // ---- sport field (orbs) ----
  // v1.4.200: the "Starting soon" orb marker is gone with the fixture
  // cards — it was fixture-driven (a fixture dated within three days
  // after the board snapshot). "New result" is a result dated on the
  // snapshot day. No orb ever carries a Live marker: every board item
  // is a result, and there is no live feed to say otherwise. The
  // reference is the derived snapshotDate, not the latest Desk article
  // date (9 Dec since the v1.4.196 backfill, which still drives the
  // top-stories / signals counts in the board module): the snapshot
  // (9 Dec) is the board's as-of date.
  const sportInfo = useMemo(() => {
    return BOARD_SPORTS.map((s) => {
      const items = boardItems.filter((i) => i.sport === s.key);
      const todayItems = items.filter((i) => i.date === snapshotDate);
      const todayResults = todayItems.filter((i) => i.kind === "result").length;
      const fresh = todayResults > 0;
      const ring = todayItems.length > 0 ? Math.round((todayResults / todayItems.length) * 100) : 0;
      return { ...s, n: items.length, today: todayItems.length, todayResults, fresh, ring };
    });
  }, [boardItems, snapshotDate]);
  // v1.4.208: slim sport filter — only sports with a derived board
  // card right now, in palette (FILTER_SPORTS) order. ALL is rendered
  // first by the field below. Derived from the live board counts, so
  // a newly published result adds its sport with no patch; the
  // 53-sport paged slider (and its zero-count dimmed sports) is gone.
  const cardedSports = useMemo(
    () => cardedSportRow(FILTER_SPORTS, sportInfo),
    [sportInfo],
  );
  const toggleFollow = (key: string) => {
    setFollow((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };
  const toggleSaved = (id: string) => {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  // ---- trend web geometry (design's radial layout, counts as scores) ----
  // v1.4.196: the geometry lives in @/lib/mc-sport-slider so the
  // label de-collision below shares its one source of truth.
  const trendNodes = useMemo(() => trendWebNodes(trends), [trends]);
  // v1.4.196: the Gukesh/Baroda SVG labels collide on desktop (both
  // left-side labels ~10px apart vertically with overlapping x).
  // Nodes never move; only the colliding label's y shifts down.
  const trendLabelDy = useMemo(() => resolveTrendLabelOffsets(trendNodes.nodes), [trendNodes]);

  // ---- command palette (page-local; the header ⌘K keeps opening
  // UnifiedSearch — this palette opens from its button only, so the
  // two never fight over one shortcut) ----
  const paletteItems = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    const all: { kind: string; label: string; run: () => void }[] = [
      { kind: "Command", label: "Show my For you feed", run: () => { setBoardTab("you"); setActiveTab("reported"); boardRef.current?.scrollIntoView(); } },
      { kind: "Command", label: "Show saved", run: () => { setBoardTab("saved"); setActiveTab("reported"); boardRef.current?.scrollIntoView(); } },
      { kind: "Command", label: "Show results", run: () => { setBoardTab("r"); setActiveTab("reported"); boardRef.current?.scrollIntoView(); } },
      { kind: "Command", label: "Ask the board", run: () => { setAskOpen(true); setTimeout(() => { askRef.current?.scrollIntoView({ block: "center" }); askRef.current?.focus(); }, 0); } },
      ...BOARD_SPORTS.map((s) => ({
        kind: "Sport", label: s.label,
        run: () => { setBoardSport(s.key); setTrendFilter(null); setBoardTab("all"); setActiveTab("reported"); boardRef.current?.scrollIntoView(); },
      })),
      ...trends.map((t) => ({
        kind: "Trend", label: t.label,
        run: () => { setPickedTrend(t); document.getElementById("mc-trends")?.scrollIntoView(); },
      })),
      ...boardItems.map((item) => ({
        kind: "Result", label: item.title,
        run: () => { setBoardQuery(item.title); setBoardSport("all"); setTrendFilter(null); setBoardTab("all"); setActiveTab("reported"); boardRef.current?.scrollIntoView(); },
      })),
    ];
    const filtered = q ? all.filter((i) => (i.label + " " + i.kind).toLowerCase().includes(q)) : all.slice(0, 9);
    return filtered.slice(0, 9);
  }, [paletteQuery, trends, boardItems]);
  const runPalette = (idx: number) => {
    const item = paletteItems[idx];
    if (!item) return;
    setPaletteOpen(false);
    item.run();
  };
  // ---- sports palette (v1.4.195) ----
  // The list is "Show everything" (= All sports, every board item)
  // first, then all 53 FILTER_SPORTS entries (52 Games sports +
  // Chess, Chess first) in list order, each with its board-item
  // count from boardCountsBySport — the 20 sports with items show
  // real counts, the other 29 read 0, never invented. Selecting a
  // row does exactly what the old <select> did and nothing else:
  // setBoardSport(key) and close.
  const sportPaletteItems = useMemo(() => {
    const q = sportPaletteQuery.trim().toLowerCase();
    const all = [
      { key: "all", label: "Show everything", n: boardItems.length },
      ...FILTER_SPORTS.map((s) => ({ key: s.key, label: s.label, n: countsBySport[s.key] ?? 0 })),
    ];
    if (!q) return all;
    return all.filter((i) =>
      (i.label + " " + (i.key === "all" ? "All sports" : "")).toLowerCase().includes(q),
    );
  }, [sportPaletteQuery, countsBySport]);
  const closeSportPalette = () => {
    setSportPaletteOpen(false);
    sportTriggerRef.current?.focus();
  };
  const openSportPalette = () => {
    setSportPaletteQuery("");
    setSportPaletteIdx(0);
    setSportPaletteOpen(true);
  };
  const selectSportPalette = (idx: number) => {
    const item = sportPaletteItems[idx];
    if (!item) return;
    setBoardSport(item.key);
    closeSportPalette();
  };
  useEffect(() => {
    if (sportPaletteOpen) sportPaletteInputRef.current?.focus();
  }, [sportPaletteOpen]);
  useEffect(() => {
    if (paletteOpen) paletteInputRef.current?.focus();
  }, [paletteOpen]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (paletteOpen) setPaletteOpen(false);
        if (sportPaletteOpen) closeSportPalette();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [paletteOpen, sportPaletteOpen]);

  // ---- News tab data ----
  const newsList = useMemo(() => {
    const base = newsData?.news ?? [];
    const baseIds = new Set(base.map((x: any) => x.id));
    return [...base, ...extraAgentNews.filter((x: any) => !baseIds.has(x.id))];
  }, [newsData, extraAgentNews]);
  const agentNewsCursor = extraAgentNewsCursor ?? newsData?.nextCursor ?? null;
  const newsDates = useMemo(() => {
    const dates = new Set<string>();
    for (const item of newsList) {
      const d = istDateOf(item.published_at);
      if (d) dates.add(d);
    }
    return [...dates].sort().reverse();
  }, [newsList]);
  const filteredAgentNews = useMemo(() => {
    let list = newsList;
    if (newsSport !== "all") list = list.filter((x: any) => String(x.sport ?? "") === newsSport);
    if (newsDate !== "all") list = list.filter((x: any) => istDateOf(x.published_at) === newsDate);
    return list;
  }, [newsList, newsSport, newsDate]);
  const paginatedAgentNews = useMemo(() => {
    const start = (agentNewsPage - 1) * AGENT_NEWS_PAGE_SIZE;
    return filteredAgentNews.slice(start, start + AGENT_NEWS_PAGE_SIZE);
  }, [filteredAgentNews, agentNewsPage]);
  const loadOlderNews = async () => {
    if (!agentNewsCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const params = new URLSearchParams({ cursor: String(agentNewsCursor), limit: "100" });
      if (newsSport !== "all") params.set("sport", newsSport);
      const res = await apiRequest("GET", `/api/agent/news?${params.toString()}`);
      const data = await res.json();
      const prevLen = newsList.length;
      setExtraAgentNews(prev => [...prev, ...(data.news ?? [])]);
      setExtraAgentNewsCursor(data.nextCursor ?? null);
      setAgentNewsPage(Math.floor(prevLen / AGENT_NEWS_PAGE_SIZE) + 1);
    } catch { /* keep loaded pages; button stays available */ } finally {
      setLoadingOlder(false);
    }
  };

  const renderTitle = (item: BoardItem) => {
    if (!item.score || !item.title.includes(item.score)) return item.title;
    const [pre, ...rest] = item.title.split(item.score);
    return (<>{pre}<em>{item.score}</em>{rest.join(item.score)}</>);
  };

  /* v1.4.200 — scores only: every board card is a result. The
   * fixture branches (Upcoming / no-published-time status, directory
   * source + event dates, "View in the directory" link) are deleted
   * with the fixture cards; the status is always "Final" and the
   * provenance is always the Desk story. The fixtures-feed cards
   * (BoardFixtureCard, Live / Starting soon tabs) are a different
   * component and are untouched. */
  const renderBoardCard = (item: BoardItem) => {
    const sport = BOARD_SPORTS.find((s) => s.key === item.sport);
    const league = leagueFor(item);
    return (
      <article key={item.id} className={cn("mc-ev", follow.has(item.sport) && "fol")}>
        <div className="mc-ev-meta">
          <span className="mc-ev-sport"><span className="mc-code">{sport?.code ?? item.sport.slice(0, 2).toUpperCase()}</span>{sport?.label ?? item.sport}</span>
          <span className={cn("mc-badge", "ok")}>Final</span>
          <span>{dayLabel(item.date)}</span>
        </div>
        <div className="mc-ev-title">{renderTitle(item)}</div>
        <div className="mc-ev-event">{item.event}</div>
        {item.detail ? <p className="mc-ev-detail">{item.detail}</p> : null}
        <div className="mc-ev-prov">
          <b>Source:</b> Momentum India Desk<br />
          <b>Published:</b> {dayLabel(item.date)}<br />
          <b>Confidence:</b>{" "}
          <span className="mc-badge ok">Verified</span>
          {" — "}result as published
        </div>
        <div className="mc-ev-links">
          {item.slug ? (
            <Link href={`/news/${item.slug}`}>Read the Desk story →</Link>
          ) : null}
          {league ? <Link href={league.href}>{league.label} →</Link> : null}
          <ReportButton page={`Match Centre: ${item.title}`} />
        </div>
        <button
          className="mc-star"
          type="button"
          data-id={item.id}
          aria-pressed={saved.has(item.id)}
          aria-label={`Save ${item.title}`}
          onClick={() => toggleSaved(item.id)}
        >
          {saved.has(item.id) ? "★" : "☆"}
        </button>
      </article>
    );
  };

  const orb = (s: (typeof sportInfo)[number]) => {
    const label = s.label;
    return (
      <div className="mc-orb-wrap" key={s.key}>
        {s.ring > 0 ? <i className="mc-orb-ring" style={{ "--mc-p": s.ring } as CSSProperties} title={`${s.todayResults} of ${s.today} done today`} /> : null}
        <button
          className="mc-orb"
          type="button"
          data-key={s.key}
          aria-pressed={boardSport === s.key}
          aria-label={`Show ${label}, ${s.n} items`}
          onClick={() => {
            if (boardSport === s.key) { setBoardSport("all"); return; }
            setBoardSport(s.key);
            setTrendFilter(null);
            setBoardTab("all");
            setActiveTab("reported");
            boardRef.current?.scrollIntoView();
          }}
        >
          <span className="mc-orb-code">{s.code}</span>
          <span className="mc-orb-count">{s.n}</span>
          <span className="mc-orb-marks">
            {s.fresh ? <i className="mc-fresh" aria-live="polite" title="New result" /> : null}
          </span>
        </button>
        <span className="mc-orb-name">{label}{s.today > 0 ? ` · ${s.today} today` : ""}</span>
        <button
          className="mc-orb-follow"
          type="button"
          data-follow={s.key}
          aria-pressed={follow.has(s.key)}
          aria-label={`Follow ${label}`}
          onClick={() => toggleFollow(s.key)}
        >
          {follow.has(s.key) ? "★" : "☆"}
        </button>
      </div>
    );
  };

  const wireItems = boardResults(boardItems);
  const wireSpans = wireItems.map((item) => (
    <span key={item.id}><b>{BOARD_SPORTS.find((s) => s.key === item.sport)?.label}</b>{item.title}</span>
  ));

  return (
    <div className="mc">
      <div className="mc-wrap">
        <div className="mc-wire" aria-label="Desk wire">
          <span className="mc-wire-label"><i />Desk wire</span>
          <div className="mc-wire-view"><div className="mc-wire-track">{wireSpans}{wireSpans}</div></div>
        </div>

        <div className="mc-hero">
          <div className="mc-glass mc-hero-intro">
            <h1 className="mi-196-collapse-title">What happened. <span>What is next.</span></h1>
            {/* v1.4.196: the Match Centre has no separate page-header
                component — the mc-hero IS the page header — so the
                timezone selector sits here, directly under the title:
                at its old spot (after the snapshot line) it sat under
                the fixed gold FAB at scroll-0 on a 390px phone and
                the SGT button was unclickable without scrolling.
                The selector re-renders the snapshot line below it. */}
            <div className="mc-tz" role="group" aria-label="Timezone for times on this page">
              <span className="mc-tz-label">Times in</span>
              {(["IST", "SGT", "Local"] as McZone[]).map((z) => (
                <button
                  key={z}
                  type="button"
                  className="mc-tz-btn"
                  aria-pressed={tz === z}
                  onClick={() => setTz(z)}
                >
                  {z}
                </button>
              ))}
            </div>
            <div className="mc-brief">
              <p><b>Rowing.</b> India won 15 medals (2G, 7S, 6B) at the Asian U19 &amp; U23 Championships in Pune.</p>
              <p><b>Wrestling &amp; Shooting.</b> All 30 senior Greco-Roman golds swept in Polokwane, plus a World Cup Final silver in Rome.</p>
            </div>
            <div className="mc-hero-row">
              <a className="mc-btn" href="#mc-board" onClick={(e) => { e.preventDefault(); boardRef.current?.scrollIntoView(); }}>Open the board →</a>
              <button
                className="mc-btn-sub"
                type="button"
                aria-expanded={askOpen}
                onClick={() => {
                  setAskOpen((prev) => {
                    const next = !prev;
                    if (next) setTimeout(() => askRef.current?.focus(), 0);
                    return next;
                  });
                }}
              >
                Ask the board {askOpen ? "▴" : "▾"}
              </button>
            </div>
            <p className="mc-asof" aria-live="polite">Board snapshot: {formatSnapshotLabel(snapshotInstantValue, tz)}. {resultsCount} results, {sportsWithItems} sports.</p>
            {askOpen && (
              <div className="mc-ask-drawer">
                <form
                  className="mc-ask"
                  onSubmit={(e) => { e.preventDefault(); askBoard(askInput); }}
                >
                  <Search className="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" />
                  <input
                    ref={askRef}
                    value={askInput}
                    onChange={(e) => setAskInput(e.target.value)}
                    maxLength={200}
                    placeholder="Ask the board…"
                    aria-label="Ask the board"
                  />
                  <button className="mc-btn" type="submit" disabled={!askInput.trim()}>Ask</button>
                </form>
                <div className="mc-pills">
                  {["What happened in Game 12?", "Which Indian athletes won medals?", "Plan my watching this week", "Who won what on Tuesday?"].map((q) => (
                    <button
                      key={q}
                      className="mc-pill"
                      type="button"
                      onClick={() => { setAskInput(q); askBoard(q); }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <p className="mc-note">Answers are assembled from this board&rsquo;s data only.</p>
              </div>
            )}
            <div className="mc-answer" hidden={askAnswer === null} role="status">{askAnswer}</div>
          </div>

          <div className="mc-glass mc-lens" aria-label="World Chess Championship">
            <div className="mc-lens-head">
              <span className="mc-badge on">{wccGameLabel(13, tz)}</span>
              <span className="mc-badge">Final · First to 7.5</span>
            </div>
            <h2>World Chess Championship</h2>
            <p className="mc-sub">Geneva · FIDE World Championship 2026</p>
            <div className="mc-player lead">
              <div className="mc-player-head">
                <div><div className="mc-player-name">Javokhir Sindarov</div><div className="mc-player-sub">World champion</div></div>
                <div className="mc-score">{WCC_LENS.sindarov}</div>
              </div>
              <div className="mc-pips" role="img" aria-label="Sindarov's points">
                {Array.from({ length: 15 }, (_, i) => <s key={i} className={i < WCC_LENS.sindarov * 2 ? "on" : ""} />)}
              </div>
            </div>
            <div className="mc-player">
              <div className="mc-player-head">
                <div><div className="mc-player-name">Gukesh Dommaraju</div><div className="mc-player-sub">Defending champion</div></div>
                <div className="mc-score">{WCC_LENS.gukesh}</div>
              </div>
              <div className="mc-pips" role="img" aria-label="Gukesh's points">
                {Array.from({ length: 15 }, (_, i) => <s key={i} className={i < WCC_LENS.gukesh * 2 ? "on" : ""} />)}
              </div>
              <div className="mc-axis"><span>0</span><span>Each block is half a point</span><span>7.5</span></div>
            </div>
            <div className="mc-lens-block">
              <p className="mc-lens-takeaway">Sindarov drew Game 13 in 69 moves to win 7.5–5.5 — first Uzbek world champion.</p>
              <div className="mc-lens-foot">
                <details className="mc-lens-details">
                  <summary>Match timeline ▾</summary>
                  <div className="mc-lens-timeline">
                    <p><b>{wccGameLabel(13, tz)}.</b> Drawn in 69 moves after 5.5 hours to seal the 7.5–5.5 title.</p>
                    <p><b>{WCC_LENS.game12.label}.</b> {WCC_LENS.game12.result} with the black pieces to lead 7–5.</p>
                  </div>
                </details>
                <details className="mc-sources-pop">
                  <summary aria-label="Match sources">Sources ⓘ</summary>
                  <div className="mc-sources-menu">
                    Momentum India Desk match ledger (Games 11–13), cross-checked against Firstpost, Deccan Herald, The Tribune &amp; FIDE Regulations.
                  </div>
                </details>
              </div>
            </div>
          </div>
        </div>

        <div className="mc-strip" data-testid="match-centre-strip">
          <span><span className="mc-dot" aria-hidden="true" /><b>Last checked {newsData?.lastUpdated ? timeAgo(newsData.lastUpdated) : "—"}{lastCheckedAbs ? ` (${lastCheckedAbs})` : ""}</b></span>
          <span><b>{resultsCount}</b> results</span>
          <span><b>{sportsWithItems}</b> sports</span>
        </div>
        <div className="mc-refresh-row">
          <button
            onClick={() => refreshResultsMutation.mutate()}
            disabled={refreshResultsMutation.isPending}
            data-testid="button-refresh-scores"
            className="mc-btn-sub"
          >
            <RefreshCw className={cn("h-4 w-4", refreshResultsMutation.isPending && "animate-spin")} />
            {refreshResultsMutation.isPending ? "Scanning Results..." : "Check Daily Results"}
          </button>
          <button
            onClick={() => fetchNewsMutation.mutate()}
            disabled={fetchNewsMutation.isPending}
            data-testid="button-fetch-news"
            className="mc-btn"
          >
            <Zap className={cn("h-4 w-4", fetchNewsMutation.isPending && "animate-spin")} />
            {fetchNewsMutation.isPending ? "Updating Wire..." : "Update Wire Dispatches"}
          </button>
          {adminNotice && (
            <p className="mc-admin-note">
              These refresh actions are for admins only —{" "}
              <Link href="/admin" className="underline">sign in on /admin</Link>{" "}
              to update the wire. The results and news below are the latest published wires.
            </p>
          )}
        </div>

        <div className="mc-views">
          <div className="mc-tabs" role="tablist" aria-label="Match Centre views">
            {([
              ["live", "Live"],
              ["soon", "Starting soon"],
              ["final", "Final"],
              ["reported", "Reported"],
              ["news", "News"],
            ] as const).map(([tab, label]) => (
              <button
                key={tab}
                role="tab"
                aria-selected={activeTab === tab}
                aria-pressed={activeTab === tab}
                data-testid={`match-centre-tab-${tab}`}
                className="mc-pill"
                onClick={() => setActiveTab(tab)}
              >
                {label}
                {tab === "live" && <span className="mc-mono" style={{ fontSize: 11, opacity: 0.75 }}> {liveFixtures.length}</span>}
              </button>
            ))}
          </div>
          <button
            onClick={() => setChatOpen(v => !v)}
            data-testid="button-search-wire-desk"
            aria-expanded={chatOpen}
            className="mc-pill"
            style={{ marginLeft: "auto" }}
          >
            <Bot className="h-3.5 w-3.5" />
            Search the wire desk
          </button>
        </div>

        <div className="mc-glass mc-trend" id="mc-trends">
          <div className="mc-trend-head">
            <div><h2>Trend web</h2><p>What the Desk&rsquo;s coverage is circling this week. Bigger nodes carry more stories. Pick one to see why and filter the board.</p></div>
            <span className="mc-badge">Stories this week · {trendWindowLabel(boardArticles)}</span>
          </div>
          <div className="mc-trend-grid">
            <div>
              <svg className="mc-web" viewBox="-300 -300 600 600" role="group" aria-label="Trend web">
                <g>
                  {trendNodes.rings.map(([,, R]) => (
                    <circle key={R} className="mc-ring" r={R} cx={0} cy={0} />
                  ))}
                </g>
                {trendNodes.nodes.map((n) => (
                  <line key={`sp-${n.topic.id}`} className={cn("mc-spoke", pickedTrend?.id === n.topic.id && "hi")} x1={0} y1={0} x2={n.x.toFixed(1)} y2={n.y.toFixed(1)} />
                ))}
                {trendNodes.nodes.map((n) => (
                  <g
                    key={n.topic.id}
                    className={cn("mc-node", pickedTrend?.id === n.topic.id && "sel")}
                    data-id={n.topic.id}
                    tabIndex={0}
                    role="button"
                    aria-label={`${n.topic.label}, ${n.topic.count} stories this week`}
                    onClick={() => setPickedTrend(n.topic)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPickedTrend(n.topic); } }}
                  >
                    <circle cx={n.x.toFixed(1)} cy={n.y.toFixed(1)} r={n.r.toFixed(1)} fill={TREND_KIND_COLOR[n.topic.kind]} />
                    {n.rank < 7 ? (
                      <text x={(n.x + (n.x < 0 ? -n.r - 5 : n.r + 5)).toFixed(1)} y={(n.y + 4 + (trendLabelDy.get(n.topic.id) ?? 0)).toFixed(1)} textAnchor={n.x < 0 ? "end" : "start"}>{n.topic.label}</text>
                    ) : null}
                  </g>
                ))}
                <g className="mc-core">
                  <circle r={46} fill="var(--mc-glass)" stroke="var(--mc-line)" />
                  <text y={-2} style={{ font: "700 14px var(--font-serif)" }}>This week</text>
                  <text y={14} style={{ font: "500 11px var(--font-sans)", fill: "var(--mc-muted)" }}>{trends.length} topics</text>
                </g>
              </svg>
              {/* v1.4.195: below 600px the orbital web is replaced by
                  this top-10 pill scroller (the SVG labels collide and
                  shrink to ~7px at 390px — see §195.5). Tapping a pill
                  selects the topic exactly like tapping a web node;
                  the detail card + "Filter the board" button below
                  still do the filtering. */}
              <div className="mc-trend-strip" aria-label="Top trends">
                {trends.slice(0, 10).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="mc-trend-pill"
                    aria-pressed={pickedTrend?.id === t.id}
                    onClick={() => setPickedTrend(t)}
                  >
                    <i style={{ background: TREND_KIND_COLOR[t.kind] }} aria-hidden="true" />
                    {t.label}
                    <span>{t.count} {t.count === 1 ? "story" : "stories"}</span>
                  </button>
                ))}
              </div>
              <div className="mc-legend">
                {Object.entries(TREND_KIND_COLOR).map(([k, c]) => (
                  <span key={k}><i style={{ background: c }} />{k}</span>
                ))}
              </div>
            </div>
            <div>
              <ol className="mc-rank">
                {trends.slice(0, 7).map((t, i) => (
                  <li key={t.id}>
                    <button data-id={t.id} aria-pressed={pickedTrend?.id === t.id} onClick={() => setPickedTrend(t)}>
                      <span className="mc-n">{i + 1}</span>
                      <span className="mc-l">{t.label}<small>{t.kind}</small></span>
                      <span className="mc-d">{t.count} {t.count === 1 ? "story" : "stories"}</span>
                    </button>
                  </li>
                ))}
              </ol>
              {pickedTrend ? (
                <div className="mc-topic">
                  <span className="mc-badge">{pickedTrend.kind}</span>{" "}
                  <span className="mc-badge ok">{pickedTrend.count} {pickedTrend.count === 1 ? "story" : "stories"} this week</span>
                  <h3 style={{ marginTop: 8 }}>{pickedTrend.label}</h3>
                  <p>{pickedTrend.blurb}</p>
                  <button
                    className="mc-btn"
                    type="button"
                    onClick={() => { setTrendFilter(pickedTrend); setBoardTab("all"); setActiveTab("reported"); boardRef.current?.scrollIntoView(); }}
                  >
                    Filter the board
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mc-sportfield">
          <div className="mc-glass mc-sportfield-inner mc-sport-row">
            <div className="mc-sportfield-title">
              <span>Navigate</span>
              <strong>Sport field</strong>
              <em>Sports with results on the board. Tap ALL for every sport.</em>
            </div>
            {/* v1.4.208: slim sport filter — ALL first, then only the
                sports with a derived board card right now, in palette
                order, in one horizontally scrollable row. No paging,
                no zero-count sports (the 53-sport slider is gone);
                ALL shows the full board. The row derives from the
                live board counts, so it updates as results publish.
                The 195 trend strip below 600px is trend topics, not
                sports — untouched. */}
            <div className="mc-sport-row-main">
              <div className="mc-orb-wrap">
                <button
                  className="mc-orb"
                  type="button"
                  data-key="all"
                  aria-pressed={boardSport === "all"}
                  aria-label={`Show all sports, ${boardItems.length} items`}
                  onClick={() => {
                    setBoardSport("all");
                    setTrendFilter(null);
                    setBoardTab("all");
                    setActiveTab("reported");
                    boardRef.current?.scrollIntoView();
                  }}
                >
                  <span className="mc-orb-code">ALL</span>
                  <span className="mc-orb-count">{boardItems.length}</span>
                </button>
                <span className="mc-orb-name">All sports · {cardedSports.length}</span>
              </div>
              <div
                className="mc-sport-row-track"
                aria-label="Sports with results on the board"
              >
                {cardedSports.map((s) => orb(s))}
              </div>
            </div>
          </div>
        </div>

        <div className="mc-layout" id="mc-board" ref={boardRef}>
          <div style={{ minWidth: 0 }}>
            {(activeTab === "reported" || activeTab === "final") && (
              <>
                <MatchCentreRoundup />
                {boardStale && (
                  <div className="mc-stale" data-testid="match-centre-stale">
                    <p>No fresh ingest in the last 15 minutes</p>
                    <p>Results below may be out of date — showing the last checked set.</p>
                    {lastIngest && <p>Last checked {timeAgo(lastIngest)}{lastCheckedAbs ? ` (${lastCheckedAbs})` : ""}.</p>}
                  </div>
                )}
                <div className="mc-glass mc-panel">
                  <h2>Board</h2>
                  <p className="mc-s">Results verified by the Momentum India Desk.</p>
                  {/* v1.4.196: swipe between board tabs as well as tap
                      (pointer events; swipe left = next tab, swipe
                      right = previous; >50px horizontal, dominant
                      axis). Tab behaviour is otherwise unchanged. */}
                  <div
                    className="mc-tabs-row"
                    id="mc-board-tabs"
                    onPointerDown={(e) => { boardSwipeRef.current = { x: e.clientX, y: e.clientY }; }}
                    onPointerUp={(e) => {
                      const s = boardSwipeRef.current;
                      boardSwipeRef.current = null;
                      if (!s) return;
                      const dx = e.clientX - s.x;
                      const dy = e.clientY - s.y;
                      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
                        const i = BOARD_TABS.findIndex(([k]) => k === boardTab);
                        const n = dx < 0 ? Math.min(BOARD_TABS.length - 1, i + 1) : Math.max(0, i - 1);
                        if (BOARD_TABS[n][0] !== boardTab) setBoardTab(BOARD_TABS[n][0]);
                      }
                    }}
                    onPointerCancel={() => { boardSwipeRef.current = null; }}
                  >
                    {BOARD_TABS.map(([k, label]) => (
                      <button
                        key={k}
                        className="mc-pill"
                        type="button"
                        aria-pressed={boardTab === k}
                        onClick={() => setBoardTab(k)}
                      >
                        {label}{k === "saved" ? ` (${saved.size})` : ""}
                      </button>
                    ))}
                  </div>
                  <div className="mc-tools">
                    <input
                      type="search"
                      placeholder="Search athletes, teams, events"
                      aria-label="Search the board"
                      value={boardQuery}
                      onChange={(e) => setBoardQuery(e.target.value)}
                    />
                    {/* v1.4.195: the native sport select is a palette
                        trigger now — same .mc-tools position, same
                        boardSport state, same filter. */}
                    <button
                      ref={sportTriggerRef}
                      className="mc-sport-trigger"
                      type="button"
                      aria-haspopup="dialog"
                      aria-expanded={sportPaletteOpen}
                      aria-label="Sport"
                      data-testid="match-centre-sport-trigger"
                      onClick={openSportPalette}
                    >
                      {boardSport === "all" ? "All sports" : sportLabel(boardSport)} ▾
                    </button>
                    <button
                      className="mc-pill"
                      type="button"
                      onClick={() => { setSummary(summariseBoard(filteredBoard, tz)); }}
                    >
                      Summarise view
                    </button>
                    <button
                      className="mc-pill"
                      type="button"
                      onClick={() => { setPaletteQuery(""); setPaletteIdx(0); setPaletteOpen(true); }}
                    >
                      ⌕ Search the board
                    </button>
                  </div>
                  <div className="mc-trend-chip" hidden={!trendFilterResolved}>
                    <span>Filtered by trend: <b>{trendFilterResolved?.label}</b></span>
                    <button type="button" onClick={() => setTrendFilter(null)}>Clear</button>
                  </div>
                  <div className="mc-answer" hidden={summary === null} role="status">{summary}</div>
                  <div style={{ marginTop: 10 }}>
                    {filteredBoard.length === 0 ? (
                      <p className="mc-empty">
                        {boardTab === "saved" ? "Nothing saved yet. Tap ☆ on any card."
                          : boardTab === "you" ? "Tap ☆ on a sport in the Sport field to build this feed."
                          : boardSport !== "all" && (countsBySport[boardSport] ?? 0) === 0
                            ? `No verified results for ${sportLabel(boardSport)} on the board this week — the Desk covers it when it happens.`
                            : "Nothing matches these filters."}
                      </p>
                    ) : (
                      displayedBoard.map((item) => renderBoardCard(item))
                    )}
                  </div>
                  {/* v1.4.195 board paging: 10 first, Show more reveals
                      the next 5, then pagination in pages of 15. With
                      the current 12 board items More shows the last 2
                      and no pagination appears. */}
                  {filteredBoard.length > 0 && !boardPaged && filteredBoard.length > boardShown && (
                    <div className="mc-board-more">
                      <button className="mc-pill" type="button" data-testid="match-centre-show-more" onClick={showMoreBoard}>Show more</button>
                    </div>
                  )}
                  {filteredBoard.length > 0 && boardPaged && boardTotalPages > 1 && (
                    <div className="mc-pages" data-testid="match-centre-pagination">
                      <button className="mc-pill" type="button" disabled={boardPage === 1} onClick={() => setBoardPage(boardPage - 1)}>← Previous</button>
                      {Array.from({ length: boardTotalPages }, (_, i) => i + 1).map((p) => (
                        <button key={p} className="mc-pill" type="button" data-testid={`match-centre-page-${p}`} aria-current={boardPage === p} onClick={() => setBoardPage(p)}>{p}</button>
                      ))}
                      <button className="mc-pill" type="button" disabled={boardPage === boardTotalPages} onClick={() => setBoardPage(boardPage + 1)}>Next →</button>
                      <span>Showing {(boardPage - 1) * BOARD_PAGE_SIZE + 1}–{Math.min(boardPage * BOARD_PAGE_SIZE, filteredBoard.length)} of {filteredBoard.length}</span>
                    </div>
                  )}
                </div>

                <div className="mc-glass mc-panel">
                  <h2>Standings and medals</h2>
                  <p className="mc-s">Medal tables and final positions on the board. Indian rows are highlighted. Each table shows India&rsquo;s row only — the full table is not published on this board.</p>
                  {STANDING_TABLES.map((t) => (
                    <div key={t.title}>
                      <div className="mc-table">
                        <div className="mc-table-caption">{t.title}</div>
                        <div className="mc-table-note">{t.note}</div>
                        <div className={cn("mc-trow", "mc-thead", t.columns.length === 2 && "mc-two-col")}>
                          <span>#</span><span>Team</span>
                          {t.columns.map((c) => <span key={c}>{c}</span>)}
                        </div>
                        {t.rows.map((row) => (
                          <div key={String(row[1])} className={cn("mc-trow", "mc-india", t.columns.length === 2 && "mc-two-col")}>
                            {row.map((v, i) => <span key={i}>{v}</span>)}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mc-glass mc-panel">
                  <h2>Final placings</h2>
                  <p className="mc-s">Only verified finishing positions appear here. No league table has been published, so none is shown.</p>
                  <div className="mc-placings">
                    {FINAL_PLACINGS.map((p) => (
                      <div key={p.title} className="mc-placing">
                        <div className="mc-n">{p.big}<small>{p.unit}</small></div>
                        <b>{p.title}</b>
                        <span>{p.detail}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mc-glass mc-panel">
                  <h2>Record book</h2>
                  <p className="mc-s">Milestones from the current reporting window.</p>
                  <div className="mc-records">
                    {RECORD_BOOK.map((r) => <p key={r.slice(0, 24)}>{r}</p>)}
                  </div>
                </div>
              </>
            )}

            {activeTab === "live" && (
              <div className="mc-glass mc-panel">
                <h2>Live now</h2>
                <p className="mc-s">Matches actually in progress right now, from the fixtures feed. A multi-day tournament in progress reads &ldquo;Ongoing&rdquo; on its own page — nothing here is labelled Live unless a match is under way.</p>
                {liveFixtures.length === 0 ? (
                  <div className="mi-empty">
                    <Radio className="mx-auto h-8 w-8 opacity-40 text-saffron" />
                    <p className="mt-3">No match is live right now</p>
                    <span className="mi-empty--sub">The fixtures feed reports no match in progress. Check Starting soon for what is next, or Reported for the latest results.</span>
                  </div>
                ) : (
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {liveFixtures.map((fx: any) => <BoardFixtureCard key={fx.id} fx={fx} live tz={tz} />)}
                  </div>
                )}
              </div>
            )}

            {activeTab === "soon" && (
              <div className="mc-glass mc-panel">
                <h2>Starting soon</h2>
                <p className="mc-s">Fixtures in the next seven days, from the schedule feed. The December dates are in the Next six days rail.</p>
                {soonGroups.length === 0 ? (
                  <div className="mi-empty">
                    <Clock className="mx-auto h-8 w-8 opacity-40 text-saffron" />
                    <p className="mt-3">No fixtures starting soon in the current feed</p>
                    <span className="mi-empty--sub">The schedule feed holds no fixtures for the next seven days. The full fixture list is on the Schedule page — and the Next six days rail lists the verified December dates.</span>
                  </div>
                ) : (
                  <>
                    {soonGroups.map((g: any) => (
                      <div key={g.date} aria-label={formatIstDay(g.date)} style={{ marginTop: 24 }}>
                        <h3 className="font-display text-lg font-bold">{formatIstDay(g.date)} <span className="text-sm font-semibold text-muted-foreground">· {g.fixtures.length} {g.fixtures.length === 1 ? "fixture" : "fixtures"}</span></h3>
                        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                          {g.fixtures.map((fx: any) => <BoardFixtureCard key={fx.id} fx={fx} tz={tz} />)}
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            {activeTab === "news" && (
              <div className="mc-glass mc-panel">
                <h2>{newsSport === "all" ? "In-Depth Sports Journalism & Wire Feed" : `${newsSport} News & Wire Feed`}</h2>
                <p className="mc-s">Reporting from verified publisher RSS wires across Indian and international sporting circuits.</p>
                {newsData?.lastUpdated && (
                  <p className="mc-note">Last updated {timeAgo(newsData.lastUpdated)}{lastCheckedAbs ? ` (${lastCheckedAbs})` : ""}</p>
                )}
                <div className="mc-tools">
                  <select aria-label="Sport" value={newsSport} onChange={(e) => { setNewsSport(e.target.value); }}>
                    <option value="all">All sports</option>
                    {ALL_LISTED_SPORTS.filter((s) => s !== "all").map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <select aria-label="Date" value={newsDate} onChange={(e) => setNewsDate(e.target.value)}>
                    <option value="all">All dates</option>
                    {newsDates.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => fetchNewsMutation.mutate()}
                    disabled={fetchNewsMutation.isPending}
                    className="mc-pill"
                    type="button"
                  >
                    <RefreshCw className={cn("h-3.5 w-3.5", fetchNewsMutation.isPending && "animate-spin")} />
                    Scan For Breaking News
                  </button>
                </div>
                {adminNotice && (
                  <p className="mc-admin-note">
                    These refresh actions are for admins only —{" "}
                    <Link href="/admin" className="underline">sign in on /admin</Link>{" "}
                    to update the wire. The news below is the latest published wire.
                  </p>
                )}
                {newsLoading ? (
                  <div className="grid gap-6 md:grid-cols-2">
                    {[1, 2, 3, 4].map(i => (
                      <div key={i} className="mi-skeleton h-64 rounded-2xl" />
                    ))}
                  </div>
                ) : filteredAgentNews.length === 0 ? (
                  <div className="mi-empty">
                    <Newspaper className="mx-auto h-8 w-8 opacity-40 text-saffron" />
                    <p className="mt-3">No news reports found for this sport{newsDate !== "all" ? ` on ${newsDate}` : ""}</p>
                    <span className="mi-empty--sub">Switch to &ldquo;All sports&rdquo; or &ldquo;All dates&rdquo;, or click &ldquo;Scan For Breaking News&rdquo;.</span>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-6 md:grid-cols-2">
                      {paginatedAgentNews.map((item: any) => {
                        const thumb = item.image_url || sportImage(item.sport);
                        return (
                          <article
                            key={item.id}
                            className="flex flex-col justify-between rounded-2xl border-none bg-[var(--mi-card-dark)] p-5 shadow-sm transition hover:shadow-lg hover:brightness-125"
                            style={{ minWidth: 0, overflowWrap: "anywhere" }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div className="relative mb-4 aspect-[16/9] w-full overflow-hidden rounded-xl bg-muted">
                                <img
                                  src={thumb}
                                  alt={item.title}
                                  loading="lazy"
                                  className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src = sportImage(item.sport);
                                  }}
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                                <div className="absolute left-3 bottom-3 flex items-center gap-1.5">
                                  <span className="rounded-full bg-black/75 backdrop-blur px-2 py-0.5 text-[10px] font-bold text-[var(--mi-amber-100)]">
                                    {item.sport}
                                  </span>
                                </div>
                                <span className="absolute right-3 bottom-3 text-[11px] text-white/90 font-medium">
                                  {/* v1.4.196: the old rendering showed the
                                      visitor's local time mislabelled IST;
                                      the published time now renders in the
                                      chosen zone with its own label. */}
                                  {formatMcTime(item.published_at, tz)}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="text-white/60 shrink-0">
                                  {/* v1.4.196: the publication date renders in
                                      the chosen zone, so it stays the same
                                      day as the zone-converted time above. */}
                                  {formatMcDate(item.published_at, tz)}
                                </span>
                              </div>
                              <h3
                                className="mt-2 font-display text-lg font-bold leading-snug text-[var(--mi-ink-on-dark)]"
                                style={{ overflowWrap: "anywhere", minWidth: 0 }}
                              >
                                <Link href={sportHub(item.sport)}>{item.title}</Link>
                              </h3>
                              {item.summary && (
                                <p
                                  className="mt-2.5 text-xs leading-relaxed text-white/60 line-clamp-3"
                                  style={{ overflowWrap: "anywhere", minWidth: 0 }}
                                >
                                  {item.summary}
                                </p>
                              )}
                            </div>
                            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-3 text-xs font-bold">
                              <Link href={sportHub(item.sport)} className="text-primary hover:underline">More {item.sport} events →</Link>
                              <Link href="/news" className="text-primary hover:underline">More sports news →</Link>
                              {(() => { const league = leagueFor(item); return league ? <Link href={league.href} className="text-primary hover:underline">{league.label} →</Link> : null; })()}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                    <PaginationControl
                      page={agentNewsPage}
                      setPage={setAgentNewsPage}
                      pageSize={AGENT_NEWS_PAGE_SIZE}
                      totalItems={filteredAgentNews.length}
                      label="news stories"
                    />
                    {agentNewsCursor && (
                      <div className="mt-4 flex justify-center">
                        <button
                          onClick={() => loadOlderNews()}
                          disabled={loadingOlder}
                          className="mi-btn mi-btn--outline disabled:opacity-50"
                        >
                          {loadingOlder ? "Loading older stories…" : "Load older news stories"}
                        </button>
                      </div>
                    )}
                    <p className="mt-6 text-center text-xs text-muted-foreground">News on this page is compiled from public sports coverage and published here on Momentum India.</p>
                  </>
                )}
              </div>
            )}
          </div>

          {(activeTab === "reported" || activeTab === "final") && (
            <aside className="mc-rail">
              <div className="mc-glass mc-rail-panel">
                <h2>Next six days</h2>
                <ol className="mc-timeline">
                  {sixDaySchedule.map((d) => (
                    <li key={d.date} className={d.tag ? "mc-today" : ""}>
                      <b>{dayLabel(d.date)}{d.tag ? `, ${d.tag}` : ""}</b>
                      <ul>
                        {d.items.length === 0 ? (
                          <li className="mc-note">{directoryLoading ? "Loading events…" : "No events listed"}</li>
                        ) : (
                          d.items.map((it) => (
                            <li key={it.key}>
                              {it.eventId ? <Link href={`/events/${it.eventId}`}>{it.text}</Link> : it.text}
                              {it.startsAt ? <> — <b>{formatFixtureTime(it.startsAt, tz)}</b></> : it.time ? <> — <b>{it.time}</b></> : null}
                            </li>
                          ))
                        )}
                      </ul>
                    </li>
                  ))}
                </ol>
                {directoryError && (
                  <p className="mc-note" style={{ margin: "0 0 6px" }}>The events directory is unavailable right now — showing marquee fixtures only.</p>
                )}
                <p className="mc-note" style={{ margin: "0 0 6px" }}>Times appear only where published. No broadcast details have been announced.</p>
              </div>
              <div className="mc-glass mc-rail-panel">
                <h2>Top stories</h2>
                <div>
                  {stories.map((a) => (
                    <Link key={a.slug} className="mc-story" href={`/news/${a.slug}`}>
                      {a.title}
                      <small>{railDateLabel}, {BOARD_SPORTS.find((s) => s.key === storySport.get(a.slug))?.label ?? "Desk"}</small>
                    </Link>
                  ))}
                </div>
              </div>
              <div className="mc-glass mc-rail-panel">
                <h2>Desk signals</h2>
                <div className="mc-signals" style={{ paddingBottom: 4 }}>
                  <div className="mc-signal"><b>{signals.today}</b><span>Verified results today</span></div>
                  <div className="mc-signal"><b>{signals.week}</b><span>Verified results this week</span></div>
                  <div className="mc-signal"><b>0</b><span>Held for review</span></div>
                  <div className="mc-signal"><b>{saved.size}</b><span>Saved by you</span></div>
                  <div className="mc-signal"><b>{follow.size}</b><span>Sports followed</span></div>
                </div>
                <p className="mc-note" style={{ margin: "2px 0 0" }}>
                  A signal is a count computed live from a stated source. Board snapshot {formatSnapshotLabel(snapshotInstantValue, tz)}.
                  No December fixtures sit in the fixtures feed, so no awaiting-result count is shown.
                </p>
              </div>
            </aside>
          )}
        </div>

        {activeTab !== "news" && (
          <div className="mc-quarantine" data-testid="match-centre-quarantine">
            <p>Quarantine — malformed results never reach the board</p>
            <p>
              Results that fail validation (bad entity extraction, missing teams, impossible scores) are held in quarantine for desk review and are never shown as results. Only verified or clearly-labelled reported results appear above.
            </p>
          </div>
        )}

        {chatOpen && (
          <div className="mx-auto mt-12 max-w-4xl border-t border-border pt-10">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold">Search the Wire Desk (Factual Grounded Records)</h2>
              <p className="text-sm text-muted-foreground">
                Query daily match results, medal outcomes, and current news across all 55 sports, sourced from sports news feeds.
              </p>
              <div className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs text-primary">
                <Radio className="h-3.5 w-3.5" />
                <span>Deterministic query engine: answers are sourced strictly from stored SQLite news and results with real publisher links. Zero generative hallucination; no LLM API key required.</span>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              <span className="text-xs font-semibold text-muted-foreground self-center">Try asking:</span>
              {[
                "Who won in cricket today?",
                "Latest badminton results",
                "Did India win medals in shooting?",
                "Recent athletics updates",
                "What results were reported today?"
              ].map(q => (
                <button
                  key={q}
                  onClick={() => {
                    setUserQuery(q);
                    queryMutation.mutate(q);
                  }}
                  className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition"
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="flex h-[520px] flex-col rounded-2xl border border-border bg-card shadow-sm">
              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                {chatLog.map((msg, i) => (
                  <div
                    key={i}
                    className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "justify-start")}
                  >
                    {msg.role === "agent" && (
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary font-bold text-primary-foreground text-xs">
                        MI
                      </div>
                    )}
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground font-medium rounded-br-xs"
                          : "border border-border/80 bg-background/80 text-foreground rounded-bl-xs"
                      )}
                      style={{ overflowWrap: "anywhere", minWidth: 0 }}
                    >
                      {msg.role === "agent" ? renderWireMarkdown(msg.text) : (
                        <div className="whitespace-pre-wrap">{msg.text}</div>
                      )}
                    </div>
                  </div>
                ))}
                {queryMutation.isPending && (
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <div className="grid h-8 w-8 place-items-center rounded-full bg-primary/20 text-primary">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    </div>
                    <span>Scanning daily results and wire dispatches...</span>
                  </div>
                )}
              </div>

              <form onSubmit={handleSendQuery} className="border-t border-border p-3 sm:p-4">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={userQuery}
                    onChange={e => setUserQuery(e.target.value)}
                    placeholder="Search the wire desk (e.g. 'badminton results today', 'who won in cricket?')..."
                    className="flex-1 rounded-full border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="submit"
                    disabled={!userQuery.trim() || queryMutation.isPending}
                    data-testid="button-send-query"
                    className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground shadow transition hover:brightness-105 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="mc-foot">
          <span>Counts come from this board&rsquo;s Desk stories, {coverageLabel}, not live-wire totals.</span>
          <span>“Live” means being played right now.</span>
          <span>Answers are assembled from this board&rsquo;s data only and can still be wrong.</span>
        </div>
      </div>

      {/* v1.4.195: both palettes are portalled to document.body.
          The sticky site header paints above any fixed overlay
          nested inside MAIN, at any z-index (verified live in the
          smoke copy: header z=1 still beat palette z=9999), so a
          nested palette can never receive a click on the header
          strip and click-outside fails there. The portal keeps the
          two palettes one pattern — same classes, same contract —
          and .mc-palette carries its own --mc-* variables (CSS). */}
      {paletteOpen && createPortal(
        <div className="mc-palette" role="dialog" aria-modal="true" aria-label="Search and commands" onClick={(e) => { if (e.target === e.currentTarget) setPaletteOpen(false); }}>
          <div className="mc-glass mc-palette-box">
            <input
              ref={paletteInputRef}
              placeholder="Search athletes, teams, sports or commands…"
              autoComplete="off"
              aria-label="Search"
              value={paletteQuery}
              onChange={(e) => { setPaletteQuery(e.target.value); setPaletteIdx(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setPaletteIdx(Math.min(paletteIdx + 1, paletteItems.length - 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setPaletteIdx(Math.max(paletteIdx - 1, 0)); }
                else if (e.key === "Enter") { e.preventDefault(); runPalette(paletteIdx); }
                else if (e.key === "Escape") { setPaletteOpen(false); }
              }}
            />
            <ul>
              {paletteItems.map((item, n) => (
                <li key={`${item.kind}-${item.label}`}>
                  <button type="button" data-n={n} className={n === paletteIdx ? "on" : ""} onClick={() => runPalette(n)}>
                    <span>{item.label}</span><small>{item.kind}</small>
                  </button>
                </li>
              ))}
              {paletteItems.length === 0 ? <li className="mc-empty" style={{ padding: 12 }}>No matches.</li> : null}
            </ul>
            <p className="mc-palette-hint">↑ ↓ to move, Enter to open, Esc to close</p>
          </div>
        </div>
        , document.body)}

      {/* v1.4.195: sports palette — the file's #gx overlay as a second
          use of the mc-palette pattern (same overlay classes, same
          keyboard contract as the command palette above). "Show
          everything" is All sports; zero-item sports are dimmed, as
          the Sport field's orbs are. Selecting a row sets boardSport
          exactly as the old <select> did. */}
      {sportPaletteOpen && createPortal(
        <div className="mc-palette" role="dialog" aria-modal="true" aria-label="All sports" onClick={(e) => { if (e.target === e.currentTarget) closeSportPalette(); }}>
          <div className="mc-glass mc-palette-box">
            <div className="mc-sport-head">
              <h2>All sports</h2>
              <button className="mc-btn-sub" type="button" onClick={closeSportPalette}>✕ Close</button>
            </div>
            <p className="mc-sport-sub">{FILTER_SPORTS.length - 1} Games sports + Chess. {FILTER_SPORTS.filter((s) => (countsBySport[s.key] ?? 0) > 0).length} have items on the board. Dimmed sports have nothing yet.</p>
            <input
              ref={sportPaletteInputRef}
              placeholder="Find a sport"
              autoComplete="off"
              aria-label="Find a sport"
              value={sportPaletteQuery}
              onChange={(e) => { setSportPaletteQuery(e.target.value); setSportPaletteIdx(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setSportPaletteIdx(Math.min(sportPaletteIdx + 1, sportPaletteItems.length - 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setSportPaletteIdx(Math.max(sportPaletteIdx - 1, 0)); }
                else if (e.key === "Enter") { e.preventDefault(); selectSportPalette(sportPaletteIdx); }
                else if (e.key === "Escape") { closeSportPalette(); }
              }}
            />
            <ul>
              {sportPaletteItems.map((item, n) => (
                <li key={item.key}>
                  <button
                    type="button"
                    data-n={n}
                    className={cn(n === sportPaletteIdx && "on", boardSport === item.key && "mc-sport-current", item.key !== "all" && item.n === 0 && "mc-sport-dim")}
                    aria-current={boardSport === item.key}
                    onClick={() => selectSportPalette(n)}
                  >
                    <span>{item.label}{boardSport === item.key ? " ✓" : ""}</span><small>{item.n} {item.n === 1 ? "item" : "items"}</small>
                  </button>
                </li>
              ))}
              {sportPaletteItems.length === 0 ? <li className="mc-empty" style={{ padding: 12 }}>No sport matches.</li> : null}
            </ul>
            <p className="mc-palette-hint">↑ ↓ to move, Enter to open, Esc to close</p>
          </div>
        </div>
        , document.body)}
    </div>
  );
}
