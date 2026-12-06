/**
 * National Event Directory — the preview's card-grid directory (exact port).
 *
 * NOT a table: the same .ev card grid as This Week (auto-fill, minmax
 * 272px, gap 14px), 9 cards per page, centred Prev/Next pager. The
 * desktop 12-column row grid the old site port used is gone — it is
 * what made the DATES and LOCATION columns overlap at 820px.
 *
 * Filter panel: white, radius 14px, border, padding 14px, a 6-column
 * desktop grid (search 1.4fr, "I want to…" 1.7fr, State / Month / Level /
 * Verified ~0.9fr each; 2 columns below 900px, search full-width),
 * labelled selects/inputs with 10px padding, radius 10px, #f2f4f7
 * field background. Below it: "N events match", the sort select
 * ("Upcoming first"), and Download CSV / Download JSON outline buttons.
 *
 * Default sort "Upcoming first" (ongoing first, then soonest to start,
 * then completed, TBA last); lane labels derived live from the going
 * rule (PARTICIPATE only while entries are genuinely OPEN, everything
 * else FOLLOW); a green "Register →" on open cards only; countdown
 * pills; CSV / JSON downloads of the filtered list with a toast.
 *
 * The events arrive already filtered by the page's category / search
 * (the global explore filters); this component owns only its own
 * directory-local filters (State / Month / Level / Verified), sort,
 * pagination and downloads. The filter-panel search is the page's
 * global search, shared with the hero and the category grid.
 */
import React, { useState, useEffect, useMemo } from "react";
import { Link } from "wouter";
import { type DirectoryPageEvent } from "./events-types";
import { Calendar, Download, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { liveStatus, sortUpcomingFirst, todayIstIso, hasProposedWindow, isTentative } from "@shared/events-directory";
import { hubPath, hubTitle, sameHub, isFocusedHub, type HubParams } from "@shared/events-hubs";
import { EvCard } from "./events-ev-card";

export function formatEventDateBadge(startStr: string, endStr?: string | null): string {
  if (!startStr) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const parseDate = (s: string) => {
    const parts = s.split("-");
    if (parts.length < 3) return null;
    return {
      year: parts[0],
      month: parseInt(parts[1], 10),
      day: parseInt(parts[2], 10),
    };
  };

  const start = parseDate(startStr);
  const end = endStr ? parseDate(endStr) : null;

  if (!start) return startStr;

  if (!end || startStr === endStr) {
    return `${start.day} ${months[start.month - 1]} ${start.year}`;
  }

  if (start.year === end.year) {
    if (start.month === end.month) {
      return `${start.day} – ${end.day} ${months[start.month - 1]} ${start.year}`;
    }
    return `${start.day} ${months[start.month - 1]} – ${end.day} ${months[end.month - 1]} ${start.year}`;
  }

  return `${start.day} ${months[start.month - 1]} ${start.year} – ${end.day} ${months[end.month - 1]} ${end.year}`;
}

function daysBetween(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

/**
 * Date line for an event card / popup / modal (v1.4.21, v1.4.26): a TBA event
 * never shows a bare date range. When its record carries a proposed
 * window (see hasProposedWindow in shared/events-directory — the 39th
 * National Games 2027, v-347: 10–30 Mar 2027) the window is shown
 * labelled "Proposed …"; every other TBA event (placeholder month /
 * year window, or no dates at all) shows "Dates TBA". A TENTATIVE
 * record (v1.4.26: v-336, v-339, v-358, v-374 — see isTentative) keeps
 * its published window but labelled "(Tentative)", so no visitor reads
 * a tentative window as confirmed. Non-TBA, non-tentative events render
 * exactly as before. The parameter is a Pick, not
 * DirectoryPageEvent, so the modal (SportingEvent shape) can use it too.
 */
export function eventDateLine(
  ev: Pick<DirectoryPageEvent, "start_date" | "end_date" | "date_status" | "date_precision" | "event_status">,
  today: string,
): string {
  if (liveStatus(ev, today) === "tba") {
    if (hasProposedWindow(ev)) {
      // v1.4.161: hasProposedWindow guarantees both dates; ?? "" is type-only.
      return `Proposed ${formatEventDateBadge(ev.start_date ?? "", ev.end_date ?? "")}`;
    }
    return "Dates TBA";
  }
  if (isTentative(ev)) {
    return `${formatEventDateBadge(ev.start_date ?? "", ev.end_date ?? "")} (Tentative)`;
  }
  return formatEventDateBadge(ev.start_date ?? "", ev.end_date ?? "");
}

/** "Starts in 3 days" / "Ends today" / "Completed" / "Date TBA" — computed, never a placeholder. */
export function countdownLabel(ev: DirectoryPageEvent, today: string): string {
  const s = liveStatus(ev, today);
  if (s === "tba") return "Date TBA";
  if (s === "postponed") return "Postponed";
  if (s === "cancelled") return "Cancelled";
  if (s === "completed") return "Completed";
  if (s === "upcoming") {
    // v1.4.161: upcoming/ongoing imply dates (liveStatus above);
    // ?? "" is type-only.
    const n = daysBetween(today, ev.start_date ?? "");
    return n <= 1 ? "Starts tomorrow" : `Starts in ${n} days`;
  }
  const n = daysBetween(today, ev.end_date ?? "");
  if (n <= 0) return "Ends today";
  return n === 1 ? "Ends tomorrow" : `Ends in ${n} days`;
}

/**
 * The preview's level pill colours (exact port): orange International /
 * Continental, blue National, green State / Regional. Tailwind classes
 * to pair with .pv-pill.
 */
export function levelPillClass(level: string | null | undefined): string {
  if (level === "International" || level === "Continental") return "bg-[#fdeee0] text-[#e8640c]";
  if (level === "National") return "bg-[#e3edf9] text-[#1d5fae]";
  if (level === "State" || level === "Regional") return "bg-[#e2f2e9] text-[#14744a]";
  return "bg-[#e9edf2] text-[#54687e]";
}

/** Share one event: native share sheet where available, clipboard fallback. */
export function shareEvent(ev: DirectoryPageEvent, today = todayIstIso()) {
  const url = `${window.location.origin}/events`;
  const text = `${ev.event_name} — ${eventDateLine(ev, today)}, ${ev.city}, ${ev.state_or_union_territory}`;
  if (navigator.share) {
    navigator.share({ title: ev.event_name, text, url }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(`${text} — ${url}`).catch(() => {});
  }
}

const PAGE_SIZE = 9;

interface EventsDirectoryProps {
  events: DirectoryPageEvent[];
  today: string;
  onSelectEvent: (event: DirectoryPageEvent) => void;
  loading?: boolean;
  /** True when the page's category / search filter is narrowing the list. */
  isFiltered?: boolean;
  /** Lane filter, controlled by the page (so "View all open entries" can set it). */
  laneFilter: LaneFilter;
  /** Method syntax (not a property) on purpose: methods are bivariant,
   * so a hub page whose lane state is the narrower
   * "all" | "follow" | "participate" union still type-checks when it
   * passes its setter here — it simply never receives "open". */
  onLaneFilterChange(f: LaneFilter): void;
  /** The page's global search, shared with the hero and category grid. */
  search: string;
  onSearchChange: (q: string) => void;
  /** The hub this directory is rendered inside (null on /events).
      When set, the filter panel offers the matching hub URL for the
      current filter combination instead of local-only state. */
  hub?: HubParams | null;
  /** Directory section heading (default "National Event Directory"). */
  directoryTitle?: string;
  /** Directory section kicker (default "The full list"). */
  directoryKicker?: string;
}

type SortMode = "upcoming-first" | "date";
/** "open" (B13) is the open-now set — entries genuinely open AND the
 * event still to come or under way — not the participate lane (which
 * also holds TBA 2027 events whose entries are not open). */
type LaneFilter = "all" | "follow" | "participate" | "open";

/** Entries genuinely open now: the Participate showcase's open set.
 * going_allowed is the server's going rule (entries open); the live
 * status must be upcoming/ongoing, so TBA events are excluded even
 * when their entries are technically open. */
function isOpenNow(e: DirectoryPageEvent): boolean {
  return e.going_allowed && (e.live_status === "upcoming" || e.live_status === "ongoing");
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function toCsv(rows: DirectoryPageEvent[]): string {
  const cols: [string, (e: DirectoryPageEvent) => string][] = [
    ["event_id", (e) => e.event_id],
    ["event_name", (e) => e.event_name],
    ["sport", (e) => e.sport],
    ["sport_category", (e) => e.sport_category],
    ["start_date", (e) => e.start_date ?? ""],
    ["end_date", (e) => e.end_date ?? ""],
    ["city", (e) => e.city],
    ["state", (e) => e.state_or_union_territory],
    ["venue", (e) => e.venue || ""],
    ["organizer", (e) => e.organizer || ""],
    ["fee", (e) => e.price_or_registration_fee || "Not published"],
    ["registration_deadline", (e) => e.registration_deadline || ""],
    ["lane", (e) => e.lane],
    ["register_url", (e) => e.register_url || ""],
    ["verification_status", (e) => e.verification_status],
  ];
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = [cols.map(([h]) => esc(h)).join(",")];
  for (const e of rows) lines.push(cols.map(([, f]) => esc(f(e))).join(","));
  return lines.join("\n");
}

const fieldCls =
  "w-full rounded-[10px] bg-[#f2f4f7] px-2.5 py-2.5 text-sm font-medium text-[#0f1c2c] border-none outline-none focus:ring-1 focus:ring-[#e8640c]";
const labelCls = "mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#54687e]";

export function EventsDirectory({ events, today, onSelectEvent, loading, isFiltered = false, laneFilter, onLaneFilterChange, search, onSearchChange, hub = null, directoryTitle = "National Event Directory", directoryKicker = "The full list" }: EventsDirectoryProps) {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [sortMode, setSortMode] = useState<SortMode>("upcoming-first");
  const [toast, setToast] = useState<string | null>(null);
  // Directory-local filters (preview's State / Month / Level / Verified).
  const [stateFilter, setStateFilter] = useState<string>("all");
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [verifiedFilter, setVerifiedFilter] = useState<string>("all");

  // Hub link (v1.4.54): the State / Month filters no longer end in
  // local-only state — the combination they describe has a shareable,
  // crawlable hub address, merged over the hub this directory is
  // rendered inside (a sport hub + a state pick = the sport-in-state
  // hub). Shown only when the merged combination differs from the
  // current hub (or when /events has a filter set at all).
  // v1.4.60: the link is offered ONLY when the merged combination is
  // in the focused set — a shelved hub is never offered here.
  const mergedHub = useMemo(() => {
    if (stateFilter === "all" && monthFilter === "all") return null;
    const m: HubParams = { ...(hub ?? {}) };
    if (stateFilter !== "all") m.state = stateFilter;
    if (monthFilter !== "all") m.month = monthFilter;
    if (hub && sameHub(m, hub)) return null;
    return m;
  }, [hub, stateFilter, monthFilter]);
  const mergedHubPath = mergedHub && isFocusedHub(mergedHub) ? hubPath(mergedHub) : null;

  // Reset to page 1 whenever the incoming list or any filter changes.
  useEffect(() => {
    setCurrentPage(1);
  }, [events, sortMode, laneFilter, stateFilter, monthFilter, levelFilter, verifiedFilter]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const participateCount = events.filter((e) => e.lane === "participate").length;
  const followCount = events.filter((e) => e.lane === "follow").length;
  const openNowCount = events.filter(isOpenNow).length;

  const stateOptions = useMemo(
    () => [...new Set(events.map((e) => e.state_or_union_territory).filter(Boolean))].sort(),
    [events],
  );
  const levelOptions = useMemo(
    () => [...new Set(events.map((e) => e.competition_level).filter(Boolean))].sort(),
    [events],
  );
  const verifiedOptions = useMemo(
    () => [...new Set(events.map((e) => e.verification_status).filter(Boolean))].sort(),
    [events],
  );

  const filtered = useMemo(() => {
    let list = events;
    if (laneFilter === "open") list = list.filter(isOpenNow);
    else if (laneFilter !== "all") list = list.filter((e) => e.lane === laneFilter);
    if (stateFilter !== "all") list = list.filter((e) => e.state_or_union_territory === stateFilter);
    if (monthFilter !== "all") {
      const m = monthFilter; // "2026-01" / "2027-01"
      const daysInMonth = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate();
      // v1.4.161: a dateless row never matches a month ("" fails the end
      // bound, so the whole clause stays false).
      list = list.filter(
        (e) =>
          (e.start_date ?? "").startsWith(m) ||
          (e.end_date ?? "").startsWith(m) ||
          ((e.start_date ?? "") <= `${m}-${daysInMonth}` && (e.end_date ?? "") >= `${m}-01`),
      );
    }
    if (levelFilter !== "all") list = list.filter((e) => e.competition_level === levelFilter);
    if (verifiedFilter !== "all") list = list.filter((e) => e.verification_status === verifiedFilter);
    return list;
  }, [events, laneFilter, stateFilter, monthFilter, levelFilter, verifiedFilter]);

  const sorted = useMemo(() => {
    if (sortMode === "date") {
      return [...filtered].sort(
        // v1.4.161: a dateless row sorts as "" (TBA sorts last under
        // sortUpcomingFirst, so the fallback never decides a visible order).
        (a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? "") || a.event_name.localeCompare(b.event_name),
      );
    }
    return sortUpcomingFirst(filtered, today);
  }, [filtered, sortMode, today]);

  const totalEvents = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalEvents / PAGE_SIZE));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIdx = totalEvents === 0 ? 0 : (validCurrentPage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(validCurrentPage * PAGE_SIZE, totalEvents);
  const paginatedEvents = useMemo(() => {
    const start = (validCurrentPage - 1) * PAGE_SIZE;
    return sorted.slice(start, start + PAGE_SIZE);
  }, [sorted, validCurrentPage]);

  const download = (kind: "csv" | "json") => {
    const n = sorted.length;
    const blob =
      kind === "csv"
        ? new Blob([toCsv(sorted)], { type: "text/csv;charset=utf-8" })
        : new Blob([JSON.stringify(sorted, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = kind === "csv" ? "india-sports-events-2026-27.csv" : "india-sports-events-2026-27.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast(`Downloaded ${n} ${n === 1 ? "event" : "events"} as ${kind.toUpperCase()}`);
  };

  const downloadLabel =
    !isFiltered && laneFilter === "all" && stateFilter === "all" && monthFilter === "all" && levelFilter === "all" && verifiedFilter === "all"
      ? `Download all ${totalEvents} events as CSV / JSON`
      : `Download the ${totalEvents} matching ${totalEvents === 1 ? "event" : "events"} as CSV / JSON`;

  if (loading) {
    /* v1.4.116 (/events CLS 1.23): the loading state rendered only the
       9-card grid, so the header, filter panel, sort row and pager all
       appeared at once when the data landed and pushed the page down
       0.92. The skeleton now mirrors the loaded structure block for
       block (same wrappers, same heights), so the swap is in place. */
    return (
      <section aria-label="Event directory" className="pv-wrap pv-section">
        <div className="mb-4 animate-pulse" aria-hidden="true">
          <div className="h-[14px] w-40 rounded bg-[#e9edf2]" />
          <div className="mt-1 h-[44px] w-96 max-w-full rounded bg-[#e9edf2]" />
          <div className="mt-1 h-5 w-64 max-w-full rounded bg-[#e9edf2]" />
        </div>
        <div className="rounded-[14px] border border-[#d8dfe8] bg-white p-[14px] animate-pulse" aria-hidden="true">
          <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-[1.4fr_1.7fr_0.9fr_0.9fr_0.9fr_0.9fr]">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={i === 0 ? "col-span-2 min-[900px]:col-span-1" : ""}>
                <div className="h-3 w-12 rounded bg-[#e9edf2]" />
                <div className="mt-1.5 h-10 rounded-lg bg-[#e9edf2]" />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 flex animate-pulse gap-2" aria-hidden="true">
          <div className="h-9 w-28 rounded-lg bg-[#e9edf2]" />
          <div className="h-9 w-28 rounded-lg bg-[#e9edf2]" />
          <div className="h-9 w-32 rounded-lg bg-[#e9edf2]" />
        </div>
        <div className="mt-2 h-[15px] w-3/4 rounded bg-[#e9edf2] animate-pulse" aria-hidden="true" />
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 [grid-template-columns:repeat(auto-fill,minmax(272px,1fr))] animate-pulse" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="h-56 rounded-[14px] bg-[#e9edf2]" />
          ))}
        </div>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 animate-pulse" aria-hidden="true">
          <div className="flex gap-1.5">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-8 w-8 rounded-xl bg-[#e9edf2]" />
            ))}
          </div>
          <div className="h-4 w-48 rounded bg-[#e9edf2]" />
        </div>
      </section>
    );
  }

  const pageNumbers: (number | string)[] = [];
  if (totalPages <= 5) {
    for (let i = 1; i <= totalPages; i++) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    if (validCurrentPage > 3) pageNumbers.push("...");
    const start = Math.max(2, validCurrentPage - 1);
    const end = Math.min(totalPages - 1, validCurrentPage + 1);
    for (let i = start; i <= end; i++) pageNumbers.push(i);
    if (validCurrentPage < totalPages - 2) pageNumbers.push("...");
    pageNumbers.push(totalPages);
  }

  return (
    <section aria-label="Event directory" className="pv-wrap pv-section">
      <div className="mb-4">
        <span className="pv-kicker text-[#e8640c]">{directoryKicker}</span>
        <h2 className="pv-h2 mt-1 text-[#0f1c2c]">{directoryTitle}</h2>
        <p className="mt-1 text-sm text-[#54687e]">
          {participateCount} Participate / {followCount} Follow / {events.length} total
        </p>
      </div>

      {/* Filter panel (preview): white, radius 14px, 6-col desktop grid */}
      <div className="rounded-[14px] border border-[#d8dfe8] bg-white p-[14px]">
        <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-[1.4fr_1.7fr_0.9fr_0.9fr_0.9fr_0.9fr]">
          <div className="col-span-2 min-[900px]:col-span-1">
            <label htmlFor="directory-search" className={labelCls}>Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#54687e]" />
              <input
                id="directory-search"
                type="text"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder='Search events — try "chess", "Goa"'
                aria-label="Search events"
                className={cn(fieldCls, "pl-8 pr-8")}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full bg-[#d8dfe8] text-[#54687e] hover:bg-[#e9edf2] border-none cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          <div>
            <label htmlFor="directory-lane" className={labelCls}>I want to…</label>
            <select
              id="directory-lane"
              value={laneFilter}
              onChange={(e) => onLaneFilterChange(e.target.value as LaneFilter)}
              className={cn(fieldCls, "cursor-pointer")}
            >
              <option value="all">All events</option>
              <option value="open">Entries open now ({openNowCount})</option>
              <option value="follow">Watch — Follow only</option>
              <option value="participate">Take part — Participate only</option>
            </select>
          </div>
          <div>
            <label htmlFor="directory-state" className={labelCls}>State</label>
            <select
              id="directory-state"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className={cn(fieldCls, "cursor-pointer")}
            >
              <option value="all">All states</option>
              {stateOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="directory-month" className={labelCls}>Month</label>
            <select
              id="directory-month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className={cn(fieldCls, "cursor-pointer")}
            >
              <option value="all">All months</option>
              {[2026, 2027].map((y) =>
                MONTHS.map((m, i) => (
                  <option key={`${y}-${i}`} value={`${y}-${String(i + 1).padStart(2, "0")}`}>{m} {y}</option>
                )),
              )}
            </select>
          </div>
          <div>
            <label htmlFor="directory-level" className={labelCls}>Level</label>
            <select
              id="directory-level"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className={cn(fieldCls, "cursor-pointer")}
            >
              <option value="all">All levels</option>
              {levelOptions.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="directory-verified" className={labelCls}>Verified</label>
            <select
              id="directory-verified"
              value={verifiedFilter}
              onChange={(e) => setVerifiedFilter(e.target.value)}
              className={cn(fieldCls, "cursor-pointer")}
            >
              <option value="all">All verified</option>
              {verifiedOptions.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Match count + sort + downloads */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold text-[#0f1c2c]">
          {totalEvents} {totalEvents === 1 ? "event" : "events"} match
          <span className="ml-2 font-normal text-[#54687e]">
            Showing {startIdx}–{endIdx} of {totalEvents}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="directory-sort" className="text-xs font-bold text-[#54687e]">Sort ·</label>
          <select
            id="directory-sort"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="rounded-[10px] bg-[#f2f4f7] px-3 py-2 text-xs font-bold text-[#0f1c2c] border-none outline-none focus:ring-1 focus:ring-[#e8640c] cursor-pointer"
          >
            <option value="upcoming-first">Upcoming first</option>
            <option value="date">Date · soonest first</option>
          </select>
          <span className="text-xs text-[#54687e]">{downloadLabel}</span>
          <button
            onClick={() => download("csv")}
            className="pv-btn pv-btn-outline !px-3 !py-2 !text-xs"
          >
            <Download className="h-3.5 w-3.5" /> Download CSV
          </button>
          <button
            onClick={() => download("json")}
            className="pv-btn pv-btn-outline !px-3 !py-2 !text-xs"
          >
            <Download className="h-3.5 w-3.5" /> Download JSON
          </button>
          {toast && (
            <span role="status" className="rounded-lg bg-[#e2f2e9] px-3 py-1.5 text-xs font-bold text-[#14744a]">
              {toast}
            </span>
          )}
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-[#54687e]">
        Upcoming first = ongoing events first, then soonest to start. Date · soonest first = strictly by start date, including finished events.
      </p>
      {/* Hub link (v1.4.54): this filter combination has a shareable,
          crawlable address — the hub page for it. */}
      {mergedHubPath && mergedHub && (
        <p className="mt-2 text-sm text-[#54687e]">
          Shareable page for this combination:{" "}
          <Link href={mergedHubPath} className="font-bold text-[#c24e08] underline decoration-[#c24e08]/40 underline-offset-2 hover:text-[#a84306]">
            {hubTitle(mergedHub)} →
          </Link>
        </p>
      )}

      {/* Card grid (preview): same .ev card as This Week, 9 per page */}
      {totalEvents === 0 ? (
        <div className="mt-4 rounded-[14px] border border-[#d8dfe8] bg-white p-12 text-center">
          <Calendar className="mx-auto mb-3 h-10 w-10 text-[#54687e]" />
          <p className="font-['Barlow_Condensed'] text-lg font-bold uppercase text-[#0f1c2c]">No events match your selected filters</p>
          <p className="mt-1 text-xs text-[#54687e]">Try resetting the sport, or clearing the search.</p>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 [grid-template-columns:repeat(auto-fill,minmax(272px,1fr))]">
            {paginatedEvents.map((ev) => (
              <EvCard key={ev.event_id} ev={ev} today={today} onSelectEvent={onSelectEvent} />
            ))}
          </div>

          {/* Centred pager */}
          <div className="mt-6 flex flex-col items-center justify-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={validCurrentPage === 1}
                className="rounded-xl bg-white border border-[#d8dfe8] px-3 py-2 text-xs font-bold text-[#0f1c2c] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed hover:border-[#e8640c]"
              >
                ‹ Prev
              </button>
              {pageNumbers.map((p, idx) => {
                if (typeof p === "string") {
                  return (
                    <span key={`ellipsis-${idx}`} className="px-1 text-xs text-[#54687e]">…</span>
                  );
                }
                return (
                  <button
                    key={`page-${p}`}
                    onClick={() => setCurrentPage(p)}
                    className={cn(
                      "h-8 min-w-8 rounded-xl border px-2 text-xs font-bold transition-colors cursor-pointer",
                      validCurrentPage === p
                        ? "border-[#c24e08] bg-[#c24e08] text-white"
                        : "border-[#d8dfe8] bg-white text-[#0f1c2c] hover:border-[#e8640c]",
                    )}
                  >
                    {p}
                  </button>
                );
              })}
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={validCurrentPage === totalPages}
                className="rounded-xl bg-white border border-[#d8dfe8] px-3 py-2 text-xs font-bold text-[#0f1c2c] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed hover:border-[#e8640c]"
              >
                Next ›
              </button>
            </div>
            <span className="text-xs font-medium text-[#54687e]">
              Page {validCurrentPage} of {totalPages} · {totalEvents} {totalEvents === 1 ? "event" : "events"}
            </span>
          </div>
        </>
      )}
    </section>
  );
}
