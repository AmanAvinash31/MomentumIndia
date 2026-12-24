/**
 * India Sports Events 2026–27 — the Events Hub (v1.4.128).
 *
 * Port of the approved redesign preview
 * (~/workspace/events-hub-preview-redesign.html) with the reference
 * event-card design (~/workspace/user/files/1000262588_0_ecjx.jpg):
 * dark theme, gold accent #e8a83e, gold-glow hero, "Momentum
 * Intelligence" AI search, Discover / Calendar / Map views sharing one
 * filter + sort state, reference cards (photo left / text right), and
 * the Insights strip below the grid.
 *
 * Data is LIVE only: the 389-event directory comes from
 * GET /api/events/directory (never an embedded array). Statuses are
 * date-driven from the visitor's current date; registration is
 * "Not published" where the inventory has no deadline — never invented.
 * Follow uses the real event_follows API (POST /api/events/:id/follow,
 * counts from GET /api/events/counts, batched at 100 ids per call).
 *
 * Deliberately NOT here (v1.4.128 removals): exports, KPI tiles, trust
 * panel, the old interactive map, the state explorer. The old /events components
 * are untouched — only this page file was replaced.
 * v1.4.129: the Map view is a real India map (Leaflet + Esri tiles,
 * client/src/components/events/events-hub-map.tsx) plotting the same
 * filtered set as Discover — the v1.4.128 state-bar list is gone.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { type DirectoryPageEvent } from "@/components/events/events-types";
import { type EventCounts } from "@/components/events/event-counters";
import { EventModal } from "@/components/events/events-modal";
import { EventsInsights } from "@/components/events/events-insights";
/* The hub map pulls Leaflet in (window-only): lazy so the page module
 * stays importable without a browser and Leaflet loads only when the
 * Map view is selected. */
const EventsHubMap = React.lazy(
  () => import("@/components/events/events-hub-map"),
);
import { getVisitorId } from "@/lib/visitor-id";
import { readSsrData } from "@/lib/seo";
import {CardPhoto} from "@/components/events/coverage";
import { useRevealScope } from "@/lib/motion";
import { dedupePlaceParts, isLocalParticipationEvent, todayIstIso, msUntilNextIstMidnight, eventCanonicalPath } from "@shared/events-directory";
import { canonicalIndianCity } from "@shared/india-cities";
import { hubSportOf, localPlaceSummary, slugify } from "@shared/events-hubs";
import {
  applyIndiaDirectoryExtraFilters,
  buildHubVocabulary,
  computeHubInsights,
  defaultHubFilters,
  EMPTY_INDIA_EXTRA_FILTERS,
  emptyHubFilters,
  filterHubEvents,
  hubCardFields,
  hubHeroMeta,
  hubCostFacetCounts,
  hubCostOptions,
  hubDateRangeLabel,
  hubFiltersFromParams,
  hubFiltersToParams,
  hubInternationalFacetCount,
  hubLaneFacetCounts,
  hubLevelFacetCounts,
  hubLevelOptions,
  hubMonthFacetCounts,
  hubMonthYearCounts,
  hubNearestState,
  hubPageWindow,
  hubRelaxSuggestion,
  hubSportFacetCounts,
  hubSportNameMatches,
  hubSportRankPages,
  hubStatusChipLabel,
  mapToHubEvent,
  paginateHubEvents,
  parseHubQuery,
  resolveHubSort,
  sortHubEvents,
  sportColor,
  sportInitials,
  whenWindow,
  hubEventOverlaps,
  type HubPage,
  HUB_COST_OPTIONS,
  HUB_DEFAULT_MONTH_YEAR,
  HUB_FILTERS_STORAGE_KEY,
  HUB_GENDER_OPTIONS,
  HUB_LEVEL_OPTIONS,
  HUB_MONTHS,
  HUB_MONTH_YEARS,
  HUB_REGISTRATION_OPTIONS,
  HUB_SPORT_PAGE_SIZE,
  HUB_STATUS_OPTIONS,
  HUB_WHEN_OPTIONS,
  type HubEvent,
  type HubFilterState,
  type HubSort,
  type HubVocabulary,
  type IndiaDirectoryExtraFilters,
} from "@/components/events/events-hub-model";
import {
  CITY_TIER_OPTIONS,
  formatCityTierLabel,
  INDIA_STATES_AND_UTS,
  normalizeCityTier,
  type CityTier,
} from "@shared/india-cities";
import { SportIcon } from "@/components/events/sport-icons";
import { ArrowUpRight, Bell, Building2, CalendarDays, Check, Layers, MapPin, Ticket, Trophy, Tv, Users } from "lucide-react";
import { useVoiceSearch } from "@/components/events/voice-search";
import { MethodologyDrawer } from "@/components/design-system";
import "./events-hub.css";

/* ================================================================== */
/* Page-scoped body (white-stripe rule)                                */
/* ================================================================== */

/** Body class the hub adds on mount (removed on unmount). */
export const HUB_PAGE_BODY_CLASS = "events-hub-page";
/** The hub's own dark tone — distinct from /next-major (#04091a) and
 * /legacy (#070b17). */
export const HUB_PAGE_BODY_BACKGROUND = "#0a0f1e";

/* ================================================================== */
/* Exported pure helpers (unit-testable seams for v1-4-128.test.ts)    */
/* ================================================================== */

/** Map the live directory payload to hub events for a given visitor date. */
export function buildHubPageEvents(
  raw: DirectoryPageEvent[],
  today: string,
): HubEvent[] {
  return raw.map((ev) => mapToHubEvent(ev, today));
}

/** Union of two filter states, per dimension (query-parsed + manual). */
export function combineHubFilters(
  a: HubFilterState,
  b: HubFilterState,
): HubFilterState {
  const out = emptyHubFilters();
  (Object.keys(out) as (keyof HubFilterState)[]).forEach((k) => {
    out[k] = [...new Set([...a[k], ...b[k]])];
  });
  return out;
}

/** Total number of active filter values across all dimensions. */
export function hubActiveFilterCount(filters: HubFilterState): number {
  return (Object.keys(filters) as (keyof HubFilterState)[]).reduce(
    (n, k) => n + filters[k].length,
    0,
  );
}

const HUB_CHIP_LABELS: Record<keyof HubFilterState, string> = {
  status: "Status",
  when: "When",
  registration: "Registration",
  gender: "Gender",
  sport: "Sport",
  type: "Type",
  state: "State",
  city: "City",
  month: "Month",
  level: "Level",
  cost: "Cost",
  dateRange: "Date",
  international: "Location",
  lane: "Lane",
};

/** Active filters as chips, in display order. `value` is the raw
 * filter value (used to remove it); `display` is what the chip shows
 * (a custom date range reads "12–20 Dec 2026", never the raw
 * "2026-12-12..2026-12-20" string; a month reads with its year,
 * "January 2026", because the year toggle qualifies the month). */
export function hubFilterChips(
  filters: HubFilterState,
  monthYear: number = HUB_DEFAULT_MONTH_YEAR,
): { key: keyof HubFilterState; label: string; value: string; display: string }[] {
  const chips: {
    key: keyof HubFilterState;
    label: string;
    value: string;
    display: string;
  }[] = [];
  (Object.keys(HUB_CHIP_LABELS) as (keyof HubFilterState)[]).forEach((k) => {
    for (const v of filters[k]) {
      chips.push({
        key: k,
        label: HUB_CHIP_LABELS[k],
        value: v,
        display:
          k === "dateRange"
            ? hubDateRangeLabel(v)
            : k === "month"
              ? `${v} ${monthYear}`
              : k === "status"
                ? hubStatusChipLabel(v)
                : v,
      });
    }
  });
  return chips;
}

/** Filter + sort in one step: the visible list for any view. */
export function getHubVisibleEvents(
  all: HubEvent[],
  filters: HubFilterState,
  today: string,
  sort: HubSort,
  opts: {
    counts?: Record<string, { following: number; going: number }>;
    parsedQuery?: HubFilterState;
  } = {},
): HubEvent[] {
  const filtered = filterHubEvents(all, filters, today);
  return sortHubEvents(filtered, sort, {
    counts: opts.counts,
    parsedQuery: opts.parsedQuery ?? emptyHubFilters(),
    filters,
  });
}

/** Per-day event counts for a month grid, from the FILTERED set. */
export function hubMonthDayCounts(
  events: HubEvent[],
  year: number,
  month0: number,
): number[] {
  const daysInMonth = new Date(year, month0 + 1, 0).getDate();
  const counts: number[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month0, day);
    counts.push(events.filter((e) => hubEventOverlaps(e, d, d)).length);
  }
  return counts;
}

/** The events overlapping one calendar day (from the filtered set). */
export function hubDayEvents(
  events: HubEvent[],
  year: number,
  month0: number,
  day: number,
): HubEvent[] {
  const d = new Date(year, month0, day);
  return events.filter((e) => hubEventOverlaps(e, d, d));
}

/** The events overlapping a calendar month (from the filtered set). */
export function hubMonthEvents(
  events: HubEvent[],
  year: number,
  month0: number,
): HubEvent[] {
  const ws = new Date(year, month0, 1);
  const we = new Date(year, month0 + 1, 0);
  return events.filter((e) => hubEventOverlaps(e, ws, we));
}

/* ---------- Follow API (real system only — never client-side-only) --- */

const HUB_COUNTS_BATCH = 100;

type FetchImpl = (
  input: string,
  init?: RequestInit,
) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

/** Batch counts for up to any number of ids (100 per call, per the API). */
export async function fetchHubCounts(
  ids: string[],
  visitorId: string | null,
  fetchImpl: FetchImpl = fetch as unknown as FetchImpl,
): Promise<Record<string, EventCounts>> {
  const merged: Record<string, EventCounts> = {};
  if (!ids.length) return merged;
  for (let i = 0; i < ids.length; i += HUB_COUNTS_BATCH) {
    const batch = ids.slice(i, i + HUB_COUNTS_BATCH);
    const qs = new URLSearchParams({ ids: batch.join(",") });
    if (visitorId) qs.set("visitor_id", visitorId);
    try {
      const r = await fetchImpl(`/api/events/counts?${qs.toString()}`);
      if (!r.ok) continue;
      const d = (await r.json()) as { counts?: Record<string, EventCounts> };
      Object.assign(merged, d.counts ?? {});
    } catch {
      // One failed batch must not take the page down; its events keep
      // count 0 / not-following until the next refresh.
    }
  }
  return merged;
}

/** POST /api/events/:id/follow; null when the toggle did not go through. */
export async function toggleHubFollow(
  eventId: string,
  visitorId: string,
  fetchImpl: FetchImpl = fetch as unknown as FetchImpl,
): Promise<EventCounts | null> {
  try {
    const r = await fetchImpl(`/api/events/${encodeURIComponent(eventId)}/follow`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitor_id: visitorId }),
    });
    if (!r.ok) return null;
    return (await r.json()) as EventCounts;
  } catch {
    return null;
  }
}

/* ================================================================== */
/* Reference event card                                                */
/* ================================================================== */

function HubEventCard({
  event,
  href,
  counts,
  onToggleFollow,
}: {
  event: HubEvent;
  href: string;
  counts: EventCounts | undefined;
  onToggleFollow: (id: string) => void;
  onOpen?: (event: HubEvent) => void;
}) {
  const [, navigate] = useLocation();
  const fields = hubCardFields(event);
  const color = sportColor(event.sport);
  const following = counts?.following_by_you ?? false;
  const cityLabel = event.city !== "Not published" ? event.city : null;
  const distSuffix =
    cityLabel && event.district && event.district.toLowerCase() !== cityLabel.toLowerCase()
      ? `${cityLabel} (${event.district} dist.)`
      : cityLabel;
  const stateLabel = event.state !== "Not published" ? event.state : null;
  const location =
    cityLabel && stateLabel && cityLabel.toLowerCase() === stateLabel.toLowerCase()
      ? (distSuffix ?? stateLabel)
      : dedupePlaceParts(distSuffix, stateLabel).join(", ");
  const tierLabel = formatCityTierLabel(event.cityTier);
  // v1.4.159: the card's lane (gold Follow / green Participate / both /
  // grey completed-dateless). The status pill is NEUTRAL now — plain
  // text, no fill — because the old tones reused gold for Upcoming and
  // green for Ongoing, the same two colours as the lanes.
  const lane = fields.lane;

  return (
    <article
      className={`eh-event eh-lane-${lane}`}
      data-testid="hub-card"
      data-event-id={event.id}
      data-lane={lane}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a, button")) return;
        navigate(href);
      }}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !(e.target as HTMLElement).closest("a, button")) {
          e.preventDefault();
          navigate(href);
        }
      }}
      tabIndex={0}
      aria-label={event.name}
    >
      {/* Top row: status pill left, date range right. */}
      <div className="eh-card-top">
        <span className="eh-status-pill eh-status-neutral">
          {fields.statusTone === "live" && <span className="eh-live-pulse" aria-hidden="true" />}
          {fields.statusPlain}
        </span>
        <span className="eh-card-date">
          <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {fields.dateRangeUpper}
        </span>
      </div>
      <div className="eh-card-main">
        <div className="eh-visual" aria-hidden="true">
          <CardPhoto event={{sport:event.sport,event_name:event.name,event_id:event.id,gender_category:event.gender,age_category:event.age_category}}/>
        </div>
        <div className="eh-card-body">
          <h3><Link href={href} className="eh-title-link">{event.name}</Link></h3>
          <div className="eh-meta-row">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{location || "Not published"}</span>
          </div>
          <div className="eh-meta-row">
            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{fields.categoryLine}</span>
          </div>
          {/* v1.4.138: the pills row shows just the level pill — the
              registration pill that used to sit here duplicated the top
              pill (same registration state twice on one card).
              v1.4.159 added lane tags here — Follow (gold),
              Participate (green) — but the tag duplicated the button
              below it (same lane twice on one card), so v1.4.160
              removed the Follow/Participate tags. The lane still shows
              in the card's coloured edge and in the button; a neutral
              Completed tag stays on a finished event. Dateless events
              carry no tag; the "Dates TBA" pill already says it. */}
          <div className="eh-pills">
            <span className="eh-pill eh-pill-level">
              <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
              {fields.levelPill}
            </span>
            {tierLabel && (
              <span className="eh-pill eh-pill-tier" data-tier={event.cityTier ?? undefined}>
                <Building2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                {tierLabel}
              </span>
            )}
            {event.prizePool && (
              <span className="eh-pill eh-pill-prize">
                <Trophy className="h-3 w-3 shrink-0" aria-hidden="true" />
                Prize: {event.prizePool}
              </span>
            )}
            {event.watchUrl && (
              <span className="eh-pill eh-pill-watch">
                <Tv className="h-3 w-3 shrink-0" aria-hidden="true" />
                Watch link
              </span>
            )}
            {fields.statusTone === "completed" && (
              <span className="eh-tag eh-tag-neutral">Completed</span>
            )}
          </div>
          <div className="eh-divider">
            <div className="eh-card-foot">
              <span className="eh-organiser">Organiser: {fields.organiserLine}</span>
              <span className="eh-card-actions">
                {/* v1.4.159: the Follow button stays on gold, both and
                    grey cards; a Participate-only card shows Register
                    instead (the preview's layout — the modal's fixed
                    Follow footer still lets anyone follow it there).
                    Register goes to the registration URL where one is
                    published, else it opens the detail view, where the
                    fee and deadline live. */}
                {lane !== "participate" && (
                  <button
                    type="button"
                    className={`eh-follow${following ? " eh-following" : ""}`}
                    aria-pressed={following}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFollow(event.id);
                    }}
                  >
                    {following ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Bell className="h-3.5 w-3.5" aria-hidden="true" />}
                    {following ? "Following" : "Follow"}
                  </button>
                )}
                {(lane === "participate" || lane === "both") &&
                  (event.registrationUrl ? (
                    <a
                      href={event.registrationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="eh-register"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                      Register
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <Link href={href} className="eh-register">
                      <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                      Register
                    </Link>
                  ))}
                <Link href={href} className="eh-details">
                  Event details
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </span>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

/* Pagination (v1.4.132): 20 events per page, page numbers + Previous /
 * Next, "Showing X–Y of Z". One shared control for the Discover and
 * Calendar card lists (the Map view has no card list — its pins show
 * the full filtered set). Hidden when the list fits on one page. Page
 * numbers are windowed (first, last, current ± 1, ellipses) so 20 pages
 * never render as 20 buttons on a phone. */
function HubPagination({
  paged,
  onPage,
  pageHref,
}: {
  paged: HubPage<HubEvent>;
  onPage: (n: number) => void;
  pageHref: (n: number) => string;
}) {
  if (paged.totalPages <= 1) return null;
  const window = hubPageWindow(paged.page, paged.totalPages);
  return (
    <nav className="eh-pagination" data-testid="hub-pagination" aria-label="Event pages">
      <span className="eh-page-info">
        Showing {paged.start}–{paged.end} of {paged.total} events
      </span>
      <div className="eh-page-btns">
        {paged.page > 1 ? (
          <a
            href={pageHref(paged.page - 1)}
            className="eh-page-btn"
            data-testid="hub-page-prev"
            onClick={(e) => { e.preventDefault(); onPage(paged.page - 1); }}
            aria-label="Previous page"
          >
            ‹ Previous
          </a>
        ) : (
          <button
            type="button"
            className="eh-page-btn"
            data-testid="hub-page-prev"
            disabled
            aria-label="Previous page"
          >
            ‹ Previous
          </button>
        )}
        {window.map((p, i) =>
          p === "…" ? (
            <span key={`gap-${i}`} className="eh-page-gap" aria-hidden="true">
              …
            </span>
          ) : (
            <a
              key={p}
              href={pageHref(p)}
              className={`eh-page-btn${p === paged.page ? " eh-page-current" : ""}`}
              data-testid={`hub-page-${p}`}
              aria-label={`Page ${p}`}
              aria-current={p === paged.page ? "page" : undefined}
              onClick={(e) => { e.preventDefault(); onPage(p); }}
            >
              {p}
            </a>
          ),
        )}
        {paged.page < paged.totalPages ? (
          <a
            href={pageHref(paged.page + 1)}
            className="eh-page-btn"
            data-testid="hub-page-next"
            onClick={(e) => { e.preventDefault(); onPage(paged.page + 1); }}
            aria-label="Next page"
          >
            Next ›
          </a>
        ) : (
          <button
            type="button"
            className="eh-page-btn"
            data-testid="hub-page-next"
            disabled
            aria-label="Next page"
          >
            Next ›
          </button>
        )}
      </div>
    </nav>
  );
}

/* ================================================================== */
/* Sports filter row (v1.4.133)                                       */
/* ================================================================== */

/**
 * One sports-filter row: checkbox left, sport icon, name, count
 * right-aligned. (v1.4.137: the icon sits between the checkbox box
 * and the name; it is decorative — `aria-hidden` — and inherits the
 * row's text colour, so it stays readable on the gold selected row.)
 * Selected = gold-filled with a checkmark. A zero facet count greys
 * the row out with a disabled checkbox — EXCEPT when the sport is
 * selected, which must stay uncheckable (otherwise a sport narrowed
 * to 0 by another filter could never be unselected).
 */
function SportFilterRow({
  name,
  facetCount,
  selected,
  onToggle,
}: {
  name: string;
  facetCount: number;
  selected: boolean;
  onToggle: () => void;
}) {
  const zero = facetCount === 0 && !selected;
  return (
    <label
      className={`eh-sport-row${selected ? " eh-sport-selected" : ""}${zero ? " eh-sport-zero" : ""}`}
      data-testid="hub-sport-row"
      data-sport={name}
      title={name}
    >
      <input
        type="checkbox"
        className="eh-sport-input"
        checked={selected}
        disabled={zero}
        onChange={onToggle}
        aria-label={name}
      />
      <span className="eh-sport-box" aria-hidden="true">
        {selected ? "✓" : ""}
      </span>
      <SportIcon name={name} className="eh-sport-icon" />
      <span className="eh-sport-name">{name}</span>
      <span className="eh-sport-count">{facetCount}</span>
    </label>
  );
}

/**
 * One collapsible drawer section (v1.4.135): a header button with the
 * section title, a count badge when it has active selections, and a
 * chevron. Collapsed by default. The header is a real button with a
 * 44px tap target.
 */
function DrawerSection({
  id,
  title,
  badge,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  badge: number;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="eh-filtergroup eh-collapsible">
      <button
        type="button"
        className="eh-collapse-head"
        aria-expanded={open}
        aria-controls={`eh-section-${id}`}
        onClick={onToggle}
        data-testid={`hub-section-${id}`}
      >
        <span className="eh-collapse-title">{title}</span>
        {badge > 0 && (
          <span
            className="eh-collapse-badge"
            data-testid={`hub-section-${id}-badge`}
          >
            {badge}
          </span>
        )}
        <span className="eh-collapse-chevron" aria-hidden="true">
          {open ? "\u25be" : "\u25b8"}
        </span>
      </button>
      {open && (
        <div className="eh-collapse-body" id={`eh-section-${id}`}>
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Graceful empty state (v1.4.135): never a blank grid. The suggestion
 * button removes the one filter that restores the most events (a
 * computed count, never invented); the Clear-all button resets
 * everything.
 * v1.4.184 §10: the empty state explains itself — `activeFilters`
 * names the filters that are on (display labels, e.g. "Status:
 * Ongoing"), so the reader can see why nothing matches before
 * clearing them.
 */
function HubEmptyState({
  suggestion,
  onRemoveSuggestion,
  onClearAll,
  activeFilters = [],
}: {
  suggestion: { label: string; count: number } | null;
  onRemoveSuggestion: () => void;
  onClearAll: () => void;
  activeFilters?: string[];
}) {
  return (
    <div className="eh-empty" data-testid="hub-empty">
      <p className="eh-empty-title">No events match these filters.</p>
      {activeFilters.length > 0 && (
        <p className="eh-empty-summary" data-testid="hub-empty-summary">
          Active filters: {activeFilters.join(" · ")}
        </p>
      )}
      {suggestion && suggestion.count > 0 ? (
        <p>
          <button
            type="button"
            className="eh-primary eh-empty-suggestion"
            onClick={onRemoveSuggestion}
            data-testid="hub-empty-suggestion"
          >
            Remove {suggestion.label} to see {suggestion.count}{" "}
            {suggestion.count === 1 ? "event" : "events"}
          </button>
        </p>
      ) : null}
      <p>
        <button
          type="button"
          className="eh-empty-clear"
          onClick={onClearAll}
          data-testid="hub-empty-clear"
        >
          Clear all filters
        </button>
      </p>
    </div>
  );
}

/* ================================================================== */
/* Page                                                                */
/* ================================================================== */

export type HubView = "discover" | "calendar" | "map";

export const HUB_SORT_OPTIONS: { value: HubSort; label: string }[] = [
  { value: "relevance", label: "Relevance" },
  { value: "date", label: "Date" },
  { value: "popularity", label: "Popularity" },
  { value: "deadline", label: "Registration deadline" },
];

/** Calendar bounds from the preview: Oct 2025 – Dec 2027. */
const CAL_MIN = { y: 2025, m: 9 };
const CAL_MAX = { y: 2027, m: 11 };

const HUB_EXAMPLE_QUERIES = [
  "Women's cricket in Maharashtra",
  "Live badminton",
  "Events closing soon",
];

export function EventsPage() {
  const [routeLoc] = useLocation();
  const isLocalRoute = routeLoc.startsWith("/local-events");
  // The visitor's current date (IST). Computed once per page load; the
  // page reloads at midnight, so statuses roll with the date.
  const today = useMemo(() => todayIstIso(), []);
  const todayYear = Number(today.slice(0, 4));
  const todayMonth0 = Number(today.slice(5, 7)) - 1;
  const todayDay = Number(today.slice(8, 10));

  // Page-scoped dark body (white-stripe rule) + midnight reload.
  useEffect(() => {
    document.body.classList.add(HUB_PAGE_BODY_CLASS);
        return () => {
      document.body.classList.remove(HUB_PAGE_BODY_CLASS);
          };
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => window.location.reload(), msUntilNextIstMidnight());
    return () => clearTimeout(timer);
  }, []);

  const { data: directoryData, isLoading: directoryLoading, isError: directoryError } = useQuery<{
    events: DirectoryPageEvent[];
    total: number;
    today: string;
  }>({
    queryKey: ["/api/events/directory"],
    queryFn: async () => {
      const res = await fetch("/api/events/directory");
      if (!res.ok) throw new Error("Failed to fetch events directory");
      return res.json();
    },
    initialData: () => {
      const ssr = readSsrData<{ kind?: string; directory?: { events: DirectoryPageEvent[]; total: number; today: string } }>();
      return (ssr?.kind === "events" || ssr?.kind === "major-events" || ssr?.kind === "local-events") && ssr.directory?.events?.length
        ? ssr.directory
        : undefined;
    },
    staleTime: 1000 * 60 * 5,
  });

  const rawEventsAll = directoryData?.events ?? [];
  const rawEvents = useMemo(
    () => (isLocalRoute ? rawEventsAll.filter((ev) => isLocalParticipationEvent(ev)) : rawEventsAll),
    [rawEventsAll, isLocalRoute],
  );
  const localBrowseSummary = useMemo(
    () => (rawEventsAll.length ? localPlaceSummary(rawEventsAll, today) : { states: [], cities: [] }),
    [rawEventsAll, today],
  );
  const hubEvents = useMemo(() => buildHubPageEvents(rawEvents, today), [rawEvents, today]);
  const vocab: HubVocabulary = useMemo(() => buildHubVocabulary(hubEvents), [hubEvents]);
  const rawById = useMemo(() => new Map(rawEvents.map((e) => [e.event_id, e])), [rawEvents]);

  /* --- one shared filter state: AI search + graphical filters --- */
  const [query, setQuery] = useState("");
  /* --- voice search (v1.4.145): the transcript fills the same box
     and runs the same relevance-ranked search — no change to the
     search logic. The mic button hides where the browser has no
     speech recognition (Safari/Firefox). */
  const voice = useVoiceSearch((text) => {
    setQuery(text);
    document.getElementById("eh-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  const [manualFilters, setManualFilters] = useState<HubFilterState>(() => defaultHubFilters());
  const [extraFilters, setExtraFilters] = useState<IndiaDirectoryExtraFilters>(EMPTY_INDIA_EXTRA_FILTERS);
  /* Month year toggle (v1.4.136): the APPLIED year qualifying the
     month selection. It is NOT a filter dimension — the year alone
     never filters, it only matters once a month is picked. */
  const [manualMonthYear, setManualMonthYear] = useState(HUB_DEFAULT_MONTH_YEAR);
  // Parsed from the query on every keystroke, so typing lights up the
  // matching graphical filters; tapping a filter updates the same state.
  const parsedQuery = useMemo(
    () => (query.trim() ? parseHubQuery(query, vocab) : emptyHubFilters()),
    [query, vocab],
  );
  const filters = useMemo(
    () => combineHubFilters(parsedQuery, manualFilters),
    [parsedQuery, manualFilters],
  );
  const extraActiveCount =
    (extraFilters.tier ? 1 : 0) +
    (extraFilters.district ? 1 : 0) +
    (extraFilters.hasPrize ? 1 : 0);
  const activeCount = hubActiveFilterCount(filters) + extraActiveCount;
  const chips = hubFilterChips(filters, manualMonthYear);

  const [view, setView] = useState<HubView>("discover");
  const [explicitSort, setExplicitSort] = useState<HubSort | null>(null);
  const sort = resolveHubSort(query, explicitSort);
  const [drawerOpen, setDrawerOpen] = useState(false);
  /* --- sports filter: search text (search overrides the paging) --- */
  const [sportSearch, setSportSearch] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<HubEvent | null>(null);
  const [calYear, setCalYear] = useState(todayYear);
  const [calMonth, setCalMonth] = useState(todayMonth0);
  const [calDay, setCalDay] = useState<number | null>(null);
  /* --- pagination (v1.4.132): the CARD LIST shows 20 per page in every
     view. Shared across views (switching views keeps the page); resets
     to 1 whenever the query, a filter, the sort, or the calendar
     day/month changes. The map pins and the calendar month grid are
     NOT paginated — they visualise the full filtered set. --- */
  const [page, setPage] = useState(() => {
    try {
      const p = Number.parseInt(new URLSearchParams(window.location.search).get("page") ?? "1", 10);
      return Number.isFinite(p) && p >= 1 ? p : 1;
    } catch {
      return 1;
    }
  });
  const filterKeyRef = useRef<string | null>(null);
  const currentFilterKey = JSON.stringify([query, manualFilters, extraFilters, manualMonthYear, explicitSort, calDay, calMonth, calYear]);
  useEffect(() => {
    if (filterKeyRef.current === null) {
      filterKeyRef.current = currentFilterKey;
      return;
    }
    if (filterKeyRef.current !== currentFilterKey) {
      filterKeyRef.current = currentFilterKey;
      setPage(1);
    }
  }, [currentFilterKey]);
  const goToPage = useCallback((next: number) => {
    setPage(next);
    document.getElementById("eh-results")?.scrollIntoView({ block: "start" });
  }, []);
  const pageHref = useCallback((next: number) => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (next > 1) sp.set("page", String(next));
      else sp.delete("page");
      const qs = sp.toString();
      return qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    } catch {
      return next > 1 ? `/events?page=${next}` : "/events";
    }
  }, []);

  /* --- Follow counts (real API, batched) --- */
  const [counts, setCounts] = useState<Record<string, EventCounts>>({});
  const visitorId = getVisitorId();
  const filtered = useMemo(
    () =>
      applyIndiaDirectoryExtraFilters(
        filterHubEvents(hubEvents, filters, today, manualMonthYear),
        extraFilters,
      ),
    [hubEvents, filters, extraFilters, today, manualMonthYear],
  );
  const filteredIdsKey = useMemo(
    () => [...filtered.map((e) => e.id)].sort().join(","),
    [filtered],
  );
  useEffect(() => {
    if (!filtered.length) return;
    let cancelled = false;
    const ids = filteredIdsKey.split(",").filter(Boolean);
    fetchHubCounts(ids, visitorId || null).then((c) => {
      if (!cancelled) setCounts((prev) => ({ ...prev, ...c }));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredIdsKey]);

  const toggleFollow = useCallback(
    async (eventId: string) => {
      const vid = getVisitorId();
      if (!vid) return;
      const updated = await toggleHubFollow(eventId, vid);
      if (updated) setCounts((prev) => ({ ...prev, [eventId]: updated }));
    },
    [],
  );

  /* --- visible list: filtered + sorted, shared by all three views --- */
  const visible = useMemo(
    () =>
      sortHubEvents(filtered, sort, {
        counts,
        parsedQuery,
        filters,
      }),
    [filtered, sort, counts, parsedQuery, filters],
  );
  /* The Discover card list is the paged slice of `visible` (20/page);
     the map still receives the full `visible` set. */
  const pagedVisible = useMemo(() => paginateHubEvents(visible, page), [visible, page]);

  const insights = useMemo(() => computeHubInsights(hubEvents, today), [hubEvents, today]);
  /* Hero meta: total / sports / Indian states & UTs, live from the
     same API payload (never hardcoded). The states count is Indian
     states & UTs only — see hubHeroMeta (v1.4.132: it read 37 before,
     counting the foreign host region Chungcheong). */
  const heroMeta = useMemo(() => hubHeroMeta(hubEvents), [hubEvents]);
  const stateCounts = useMemo(() => {
    const countsByState = new Map<string, number>();
    for (const e of hubEvents) countsByState.set(e.state, (countsByState.get(e.state) ?? 0) + 1);
    return [...countsByState.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [hubEvents]);
  const sportCounts = useMemo(() => {
    const countsBySport = new Map<string, number>();
    for (const e of hubEvents) countsBySport.set(e.sport, (countsBySport.get(e.sport) ?? 0) + 1);
    return countsBySport;
  }, [hubEvents]);

  /* --- desktop / mobile apply model (v1.4.135) --- */
  /* Desktop (>=1024px) applies instantly: every drawer tap writes the
     applied filters. Mobile (<1024px) drafts: opening the drawer
     snapshots the applied filters, taps edit the draft, and "Show N
     events" commits it. */
  const [isDesktop, setIsDesktop] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1024px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const [draftFilters, setDraftFilters] = useState<HubFilterState | null>(null);
  /* Mobile draft of the month year (v1.4.136): null when not drafting. */
  const [draftMonthYear, setDraftMonthYear] = useState<number | null>(null);
  const drafting = !isDesktop && drawerOpen && draftFilters !== null;
  /* The drawer shows the draft on mobile (applied filters on
     desktop); the grid always shows the applied filters. */
  const shownFilters = useMemo(
    () => combineHubFilters(parsedQuery, draftFilters ?? manualFilters),
    [parsedQuery, draftFilters, manualFilters],
  );
  /* The drawer shows the draft year on mobile (applied year on
     desktop); the grid always uses the applied year. */
  const shownMonthYear = drafting ? (draftMonthYear ?? manualMonthYear) : manualMonthYear;
  /* Addition order (applied state only), for the empty-state
     suggestion tie-break: most recently added filter wins. */
  const filterOrderRef = useRef<string[]>([]);
  const commitApplied = useCallback(
    (next: HubFilterState) => {
      for (const key of Object.keys(next) as (keyof HubFilterState)[]) {
        for (const v of next[key]) {
          const id = `${key}:${v}`;
          if (
            !manualFilters[key].includes(v) &&
            !filterOrderRef.current.includes(id)
          ) {
            filterOrderRef.current.push(id);
          }
        }
        for (const v of manualFilters[key]) {
          if (!next[key].includes(v)) {
            const i = filterOrderRef.current.indexOf(`${key}:${v}`);
            if (i >= 0) filterOrderRef.current.splice(i, 1);
          }
        }
      }
      setManualFilters(next);
    },
    [manualFilters],
  );
  /* Drawer taps route here: draft on mobile, applied on desktop. */
  const writeFilters = useCallback(
    (updater: (prev: HubFilterState) => HubFilterState) => {
      if (drafting) {
        setDraftFilters((prev) => updater(prev ?? manualFilters));
      } else {
        commitApplied(updater(manualFilters));
      }
    },
    [drafting, manualFilters, commitApplied],
  );
  /* The year toggle routes the same way (v1.4.136): draft on mobile,
     applied on desktop. */
  const writeMonthYear = useCallback(
    (next: number) => {
      if (drafting) setDraftMonthYear(next);
      else setManualMonthYear(next);
    },
    [drafting],
  );
  const openDrawer = useCallback(() => {
    if (!isDesktop) {
      setDraftFilters(manualFilters);
      setDraftMonthYear(manualMonthYear);
    }
    setDrawerOpen(true);
  }, [isDesktop, manualFilters, manualMonthYear]);
  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    setDraftFilters(null);
    setDraftMonthYear(null);
    setDiscardConfirm(false);
  }, []);
  const applyDraft = useCallback(() => {
    if (draftFilters) commitApplied(draftFilters);
    if (draftMonthYear !== null) setManualMonthYear(draftMonthYear);
    closeDrawer();
  }, [draftFilters, draftMonthYear, commitApplied, closeDrawer]);
  const [discardConfirm, setDiscardConfirm] = useState(false);
  /* Close request: on mobile with unapplied changes, confirm first. */
  const requestCloseDrawer = useCallback(() => {
    if (drafting && draftFilters) {
      const changed =
        (Object.keys(draftFilters) as (keyof HubFilterState)[]).some(
          (k) =>
            draftFilters[k].length !== manualFilters[k].length ||
            draftFilters[k].some((v) => !manualFilters[k].includes(v)),
        ) ||
        (draftMonthYear !== null && draftMonthYear !== manualMonthYear);
      if (changed) {
        setDiscardConfirm(true);
        return;
      }
    }
    closeDrawer();
  }, [drafting, draftFilters, draftMonthYear, manualFilters, manualMonthYear, closeDrawer]);
  /* Resizing to desktop with a pending draft commits it (instant
     apply takes over; nothing is discarded silently). */
  useEffect(() => {
    if (isDesktop && draftFilters) {
      commitApplied(draftFilters);
      setDraftFilters(null);
    }
    if (isDesktop && draftMonthYear !== null) {
      setManualMonthYear(draftMonthYear);
      setDraftMonthYear(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDesktop]);

  /* --- sports filter (v1.4.135): carousel, 8 sports per page --- */
  /* Facet counts (every dimension except sport) drive the counts
     shown on the rows, so they update when other filters change and a
     sport narrowed to 0 greys out instead of disappearing. On mobile
     they follow the draft, so the user sees the pending counts. */
  const facetSportCounts = useMemo(
    () => hubSportFacetCounts(hubEvents, shownFilters, today, shownMonthYear),
    [hubEvents, shownFilters, today, shownMonthYear],
  );
  const rankedSportPages = useMemo(
    () => hubSportRankPages(sportCounts),
    [sportCounts],
  );
  const totalSportPages = rankedSportPages.length;
  const [sportPage, setSportPage] = useState(0);
  const [sportSlideDir, setSportSlideDir] = useState<"next" | "prev" | null>(null);
  const goSportPage = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(totalSportPages - 1, next));
      setSportSlideDir(clamped >= sportPage ? "next" : "prev");
      setSportPage(clamped);
    },
    [sportPage, totalSportPages],
  );
  const sportSearching = sportSearch.trim() !== "";
  /* Search overrides the paging: matches from any page, in count
     order (the same order as the carousel). */
  const sportSearchResults = useMemo(
    () =>
      rankedSportPages
        .flat()
        .filter((s) => hubSportNameMatches(s.name, sportSearch)),
    [rankedSportPages, sportSearch],
  );
  const pageSports = useMemo(
    () => rankedSportPages[sportPage] ?? [],
    [rankedSportPages, sportPage],
  );
  const selectedSportCount = shownFilters.sport.length;
  const clearSports = useCallback(() => {
    writeFilters((prev) => ({ ...prev, sport: [] }));
    // A sport lit by the AI query can only be cleared by clearing the
    // query; leave the query alone when it carries no sport intent.
    if (parsedQuery.sport.length > 0) setQuery("");
  }, [writeFilters, parsedQuery]);

  /* --- filter mutations --- */
  const toggleFilter = useCallback(
    (key: keyof HubFilterState, value: string) => {
      // A value lit by the query belongs to the query: tapping it off
      // clears the query (the filter cannot be removed any other way).
      if (parsedQuery[key].includes(value)) {
        setQuery("");
        writeFilters((prev) => ({ ...prev, [key]: prev[key].filter((v) => v !== value) }));
        return;
      }
      writeFilters((prev) => ({
        ...prev,
        [key]: prev[key].includes(value)
          ? prev[key].filter((v) => v !== value)
          : [...prev[key], value],
      }));
    },
    [parsedQuery, writeFilters],
  );
  const removeChip = useCallback(
    (key: keyof HubFilterState, value: string) => {
      if (parsedQuery[key].includes(value)) {
        setQuery("");
        commitApplied({
          ...manualFilters,
          [key]: manualFilters[key].filter((v) => v !== value),
        });
        return;
      }
      commitApplied({
        ...manualFilters,
        [key]: manualFilters[key].filter((v) => v !== value),
      });
    },
    [parsedQuery, manualFilters, commitApplied],
  );
  /* Results-page chips and the empty state act on the APPLIED filters
     instantly (they are outside the drawer, so there is no draft). */
  const clearAllApplied = useCallback(() => {
    setQuery("");
    commitApplied(emptyHubFilters());
    setExtraFilters(EMPTY_INDIA_EXTRA_FILTERS);
    setManualMonthYear(HUB_DEFAULT_MONTH_YEAR);
    setDraftMonthYear(null);
  }, [commitApplied]);
  /* The drawer's Clear-all link clears the draft on mobile (applied
     on desktop) — the query clears immediately in both cases. */
  const clearDrawerFilters = useCallback(() => {
    setQuery("");
    writeFilters(() => emptyHubFilters());
    setExtraFilters(EMPTY_INDIA_EXTRA_FILTERS);
    writeMonthYear(HUB_DEFAULT_MONTH_YEAR);
  }, [writeFilters, writeMonthYear]);

  /* --- persistence (v1.4.135): URL params + localStorage --- */
  /* Restore once, after the directory loads: URL first, then
     localStorage. Every value is validated against the live
     vocabulary by hubFiltersFromParams; invalid values are dropped. */
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current || directoryLoading || !directoryData) return;
    restoredRef.current = true;
    let saved = null as ReturnType<typeof hubFiltersFromParams> | null;
    const rawSearch =
      window.location.search.length > 1
        ? window.location.search
        : (() => {
            try {
              return localStorage.getItem(HUB_FILTERS_STORAGE_KEY) || "";
            } catch {
              return "";
            }
          })();
    if (window.location.search.length > 1) {
      saved = hubFiltersFromParams(window.location.search, vocab);
    } else if (rawSearch) {
      saved = hubFiltersFromParams(rawSearch, vocab);
    }
    const rawParams = new URLSearchParams(rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch);
    const tierParam = normalizeCityTier(rawParams.get("tier")) ?? "";
    const districtParam = (rawParams.get("district") ?? "").trim();
    const prizeParam = rawParams.get("prize") === "1";
    if (tierParam || districtParam || prizeParam) {
      setExtraFilters({
        tier: tierParam,
        district: districtParam,
        hasPrize: prizeParam,
      });
    }
    if (saved) {
      const hasAny =
        hubActiveFilterCount(saved.filters) > 0 ||
        saved.query.trim() !== "" ||
        saved.sort !== null ||
        saved.view !== "discover" ||
        saved.monthYear !== HUB_DEFAULT_MONTH_YEAR;
      if (hasAny) {
        setManualFilters(saved.filters);
        setManualMonthYear(saved.monthYear);
        if (saved.query) setQuery(saved.query);
        if (saved.sort) setExplicitSort(saved.sort);
        if (saved.view !== "discover") setView(saved.view);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directoryLoading, directoryData]);
  /* Mirror the applied state to the URL (replaceState — no history
     spam) and localStorage on every change. Drafts are never written.
     Keep clean /events canonical URL when still in the untouched default
     state (Upcoming + Live only, no search/sort/view/year override) so
     hydration never appends ?status=Upcoming%2CLive on clean /events. */
  useEffect(() => {
    if (!restoredRef.current) return;
    try {
      const isDefaultStatusOnly =
        manualFilters.status.length === 2 &&
        manualFilters.status[0] === "Upcoming" &&
        manualFilters.status[1] === "Live" &&
        (Object.keys(manualFilters) as (keyof HubFilterState)[]).every(
          (k) => k === "status" || manualFilters[k].length === 0,
        );
      const isUntouchedDefault =
        isDefaultStatusOnly &&
        !extraFilters.tier &&
        !extraFilters.district &&
        !extraFilters.hasPrize &&
        !query.trim() &&
        !explicitSort &&
        view === "discover" &&
        manualMonthYear === HUB_DEFAULT_MONTH_YEAR;
      const params = hubFiltersToParams(manualFilters, {
        query,
        sort: explicitSort,
        view,
        monthYear: manualMonthYear,
      });
      if (extraFilters.tier) params.set("tier", extraFilters.tier);
      if (extraFilters.district) params.set("district", extraFilters.district);
      if (extraFilters.hasPrize) params.set("prize", "1");
      if (isUntouchedDefault) {
        const qs = page > 1 ? `page=${page}` : "";
        const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
        const current = `${window.location.pathname}${window.location.search}`;
        if (url !== current) window.history.replaceState(null, "", url);
        localStorage.removeItem(HUB_FILTERS_STORAGE_KEY);
      } else {
        const filterQs = params.toString();
        if (page > 1) params.set("page", String(page));
        const qs = params.toString();
        const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
        const current = `${window.location.pathname}${window.location.search}`;
        if (url !== current) {
          window.history.replaceState(null, "", url);
        }
        if (filterQs) localStorage.setItem(HUB_FILTERS_STORAGE_KEY, filterQs);
        else localStorage.removeItem(HUB_FILTERS_STORAGE_KEY);
      }
    } catch {
      /* storage unavailable — filters still work in-memory */
    }
  }, [manualFilters, extraFilters, manualMonthYear, query, explicitSort, view, page]);

  /* --- collapsible drawer sections (v1.4.135): collapsed by default --- */
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());
  const toggleSection = useCallback((id: string) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  /* --- custom date range (v1.4.135): two date inputs, events
     overlapping the range match. Stored as one "start..end" value. --- */
  const customRangeValue = shownFilters.dateRange[0] ?? "";
  const [customStart, customEnd] = customRangeValue
    ? customRangeValue.split("..")
    : ["", ""];
  const setCustomRange = useCallback(
    (start: string, end: string) => {
      if (start && end && start <= end) {
        writeFilters((prev) => ({ ...prev, dateRange: [`${start}..${end}`] }));
      } else {
        writeFilters((prev) => ({ ...prev, dateRange: [] }));
      }
    },
    [writeFilters],
  );

  /* --- "Near me" (v1.4.135): geolocation -> nearest state --- */
  const [nearMeState, setNearMeState] = useState<"idle" | "locating" | "unavailable">("idle");
  const handleNearMe = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setNearMeState("unavailable");
      return;
    }
    setNearMeState("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const state = hubNearestState(
          pos.coords.latitude,
          pos.coords.longitude,
          vocab,
        );
        if (state) {
          setQuery("");
          writeFilters((prev) => ({ ...prev, state: [state], city: [] }));
          setNearMeState("idle");
        } else {
          setNearMeState("unavailable");
        }
      },
      () => setNearMeState("unavailable"),
      { timeout: 8000, maximumAge: 60000 },
    );
  }, [vocab, writeFilters]);

  /* --- empty-state suggestion (v1.4.135): computed from live data --- */
  const relaxSuggestion = useMemo(
    () =>
      visible.length === 0
        ? hubRelaxSuggestion(filters, hubEvents, today, filterOrderRef.current, manualMonthYear)
        : null,
    [visible.length, filters, hubEvents, today, manualMonthYear],
  );

  const openEvent = useCallback((ev: HubEvent) => setSelectedEvent(ev), []);
  const closeModal = useCallback(() => setSelectedEvent(null), []);

  /* --- calendar --- */
  const calAtMin = calYear === CAL_MIN.y && calMonth === CAL_MIN.m;
  const calAtMax = calYear === CAL_MAX.y && calMonth === CAL_MAX.m;
  const calNav = useCallback(
    (delta: number) => {
      setCalDay(null);
      let nm = calMonth + delta;
      let ny = calYear;
      if (nm < 0) {
        nm = 11;
        ny -= 1;
      } else if (nm > 11) {
        nm = 0;
        ny += 1;
      }
      setCalMonth(nm);
      setCalYear(ny);
    },
    [calYear, calMonth],
  );
  const calDayCounts = useMemo(
    () => hubMonthDayCounts(filtered, calYear, calMonth),
    [filtered, calYear, calMonth],
  );
  const calListEvents = useMemo(() => {
    if (calDay !== null) return hubDayEvents(visible, calYear, calMonth, calDay);
    return hubMonthEvents(visible, calYear, calMonth);
  }, [visible, calYear, calMonth, calDay]);
  /* The Calendar card list is the paged slice of the day/month list
     (20/page); the month grid above it still counts the full set. */
  const pagedCalList = useMemo(() => paginateHubEvents(calListEvents, page), [calListEvents, page]);
  const calListHead = calDay !== null
    ? `${calDay} ${HUB_MONTHS[calMonth]} ${calYear} · ${calListEvents.length} ${calListEvents.length === 1 ? "event" : "events"}`
    : `${HUB_MONTHS[calMonth]} ${calYear} · ${calListEvents.length} ${calListEvents.length === 1 ? "event" : "events"}`;

  /* --- map: the real India map plots `visible` (the same filtered +
     sorted set Discover renders) — see EventsHubMap. No separate
     map state: filters and sort persist across view switches. --- */

  const modalRaw = selectedEvent ? rawById.get(selectedEvent.id) ?? null : null;
  const viewTitle = view === "discover" ? "Discover events" : view === "calendar" ? "Calendar" : "Map";
  const weekEnd = whenWindow("This week", today);
  const weekLabel = weekEnd
    ? `${today.slice(8, 10)} ${HUB_MONTHS[Number(today.slice(5, 7)) - 1]} – ${String(weekEnd[1].getDate()).padStart(2, "0")} ${HUB_MONTHS[weekEnd[1].getMonth()]}`
    : "";
  const insightsTop = insights.top[0];
  const insightsSecond = insights.top[1];
  const insightsThird = insights.top[2];
  const selectedState = shownFilters.state.length === 1 ? shownFilters.state[0] : null;
  const appliedState = filters.state.length === 1 ? filters.state[0] : "";
  const appliedSport = filters.sport.length === 1 ? filters.sport[0] : "";
  const allStateOptions = useMemo(() => {
    const known = new Set<string>(vocab.states.filter((s) => s !== "Not published"));
    for (const s of INDIA_STATES_AND_UTS) known.add(s.name);
    return [...known].sort((a, b) => a.localeCompare(b));
  }, [vocab.states]);
  const districtCityOptions = useMemo(() => {
    const names = new Map<string, number>();
    for (const ev of hubEvents) {
      if (appliedState && ev.state !== appliedState) continue;
      if (ev.country && !/^india$/i.test(ev.country.trim())) continue;
      const canon = canonicalIndianCity(ev.city, ev.district);
      if (canon) {
        names.set(canon, (names.get(canon) ?? 0) + 1);
      }
    }
    return [...names.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [hubEvents, appliedState]);
  const statusQuickMode: "live" | "upcoming" | "all" =
    manualFilters.status.length === 1 && manualFilters.status[0] === "Live"
      ? "live"
      : manualFilters.status.length === 1 && manualFilters.status[0] === "Upcoming"
        ? "upcoming"
        : "all";
  const cityOptions = selectedState
    ? (vocab.citiesByState[selectedState] ?? []).map((c) => c.name)
    : vocab.cities;
  const selectedCity = shownFilters.city.length === 1 ? shownFilters.city[0] : "";

  /* Level + Free/Paid options with facet counts (v1.4.135), following
     the drawer state so the counts update with the pending selection. */
  const levelOptions = useMemo(() => hubLevelOptions(hubEvents), [hubEvents]);
  const levelFacetCounts = useMemo(
    () => hubLevelFacetCounts(hubEvents, shownFilters, today, shownMonthYear),
    [hubEvents, shownFilters, today, shownMonthYear],
  );
  const costOptions = useMemo(() => hubCostOptions(hubEvents), [hubEvents]);
  const costFacetCounts = useMemo(
    () => hubCostFacetCounts(hubEvents, shownFilters, today, shownMonthYear),
    [hubEvents, shownFilters, today, shownMonthYear],
  );
  /* Lane facet counts (v1.4.159): live, following the drawer state
     like the other facet counts. A both-lane card counts under both
     Follow and Participate. */
  const laneFacetCounts = useMemo(
    () => hubLaneFacetCounts(hubEvents, shownFilters, today, shownMonthYear),
    [hubEvents, shownFilters, today, shownMonthYear],
  );
  /* The lane chips write the APPLIED filters directly (they sit outside
     the drawer, so there is no draft): single-select, tap again to go
     back to All. The page resets via the manualFilters effect. */
  const activeLane = filters.lane[0] ?? null;
  const setLane = useCallback(
    (next: string | null) => {
      writeFilters((prev) => ({ ...prev, lane: next ? [next] : [] }));
    },
    [writeFilters],
  );
  /* International facet count (v1.4.135): live, following the drawer
     state like the other facet counts. */
  const intlFacetCount = useMemo(
    () => hubInternationalFacetCount(hubEvents, shownFilters, today, shownMonthYear),
    [hubEvents, shownFilters, today, shownMonthYear],
  );
  /* Month chips (v1.4.136): facet counts for the SHOWN year, and the
     per-year counts on the toggle itself — both live from the
     directory, never hardcoded. */
  const facetMonthCounts = useMemo(
    () => hubMonthFacetCounts(hubEvents, shownFilters, today, shownMonthYear),
    [hubEvents, shownFilters, today, shownMonthYear],
  );
  const monthYearCounts = useMemo(() => hubMonthYearCounts(hubEvents), [hubEvents]);
  /* Live result count for the mobile Apply label (the draft's count). */
  const draftFilteredCount = useMemo(
    () => filterHubEvents(hubEvents, shownFilters, today, shownMonthYear).length,
    [hubEvents, shownFilters, today, shownMonthYear],
  );
  /* Swipe-down-to-dismiss (v1.4.135, mobile only): a downward drag
     starting on the handle or the drawer header dismisses the sheet. */
  const drawerTouchRef = useRef<{ x: number; y: number } | null>(null);
  const onDrawerTouchStart = useCallback((e: React.TouchEvent) => {
    const t = e.touches[0];
    drawerTouchRef.current = { x: t.clientX, y: t.clientY };
  }, []);
  const onDrawerTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const start = drawerTouchRef.current;
      drawerTouchRef.current = null;
      if (!start || isDesktop) return;
      const target = e.target as HTMLElement | null;
      if (!target?.closest(".eh-drawer-handle, .eh-drawerhead")) return;
      const t = e.changedTouches[0];
      const dy = t.clientY - start.y;
      const dx = t.clientX - start.x;
      if (dy > 70 && Math.abs(dy) > Math.abs(dx) * 1.5) requestCloseDrawer();
    },
    [isDesktop, requestCloseDrawer],
  );
  /* Carousel swipe (v1.4.135): left/right on the sports list pages. */
  const sportTouchRef = useRef<{ x: number; y: number } | null>(null);
  const onSportTouchStart = useCallback((e: React.TouchEvent) => {
    const t = e.touches[0];
    sportTouchRef.current = { x: t.clientX, y: t.clientY };
  }, []);
  const onSportTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const start = sportTouchRef.current;
      sportTouchRef.current = null;
      if (!start || sportSearching) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        goSportPage(dx < 0 ? sportPage + 1 : sportPage - 1);
      }
    },
    [sportSearching, sportPage, goSportPage],
  );

  /* v1.4.186 §8: scroll reveal on the hero and the grid. The hub
     card design is untouched (177/179 history) — only the hero and
     the results wrapper reveal. */
  const revealRef = useRevealScope<HTMLDivElement>();

  return (
    <div className="eh-page" ref={revealRef}>
      <div className="eh-wrap">
        {/* ================= Hero ================= */}
        <section className="eh-hero mi-reveal">
          <div className="eh-mode-switch" role="navigation" aria-label="Event category">
            <Link href="/major-events" className="eh-mode-pill">Major Tournaments</Link>
            <Link href="/events" className={`eh-mode-pill ${!isLocalRoute ? "eh-mode-pill--active" : ""}`}>All Events</Link>
            <Link href="/local-events" className={`eh-mode-pill ${isLocalRoute ? "eh-mode-pill--active" : ""}`}>City &amp; Local Events</Link>
          </div>
          <div className="eh-hero-eyebrow">
            <span className="eh-dash" aria-hidden="true" />
            {isLocalRoute ? "LOCAL & PARTICIPATION HUB" : "THE EVENTS HUB"}
          </div>
          <h1 className="mi-196-collapse-title">
            {isLocalRoute ? (
              <>
                Local &amp; Domestic Events <span className="eh-grad">across India.</span>
              </>
            ) : (
              <>
                Find your next <span className="eh-grad">sporting moment.</span>
              </>
            )}
          </h1>
          {/* v1.4.188 (item B): hero counters are gated on the directory
              fetch — while it is loading the counts are skeletons, never
              "0". hubHeroMeta([]) is {0,0,0}, so rendering it before the
              fetch resolves flashes "Discover 0 verified competitions".
              Loaded numbers are unchanged. */}
          <p className="eh-sub">
            {isLocalRoute ? (
              directoryLoading || heroMeta.total === 0 ? (
                <>Browse open-participation marathons, state championships, grassroots qualifiers, and city-level sports events across India.</>
              ) : (
                <>Browse {heroMeta.total} verified open-participation marathons, state championships, and city-level sports events across India.</>
              )
            ) : directoryLoading || heroMeta.total === 0 ? (
              <>Discover verified competitions across India — follow tournaments and find events to take part in, from the Khelo India Games to the Cricket World Cup.</>
            ) : (
              <>Discover {heroMeta.total} verified competitions across India — follow tournaments and find events to take part in, from the Khelo India Games to the Cricket World Cup.</>
            )}
          </p>
          <div className="eh-hero-meta" data-testid="hub-hero-meta" aria-busy={(directoryLoading || heroMeta.total === 0) || undefined}>
            {directoryLoading ? (
              <>
                <span className="mi-skeleton" style={{ display: "inline-block", width: "2.5em", height: "1em", verticalAlign: "text-bottom" }} aria-hidden="true">&nbsp;</span> events ·{" "}
                <span className="mi-skeleton" style={{ display: "inline-block", width: "1.5em", height: "1em", verticalAlign: "text-bottom" }} aria-hidden="true">&nbsp;</span> sports ·{" "}
                <span className="mi-skeleton" style={{ display: "inline-block", width: "1.5em", height: "1em", verticalAlign: "text-bottom" }} aria-hidden="true">&nbsp;</span> states &amp; UTs · 2026–27
                <span className="sr-only">Loading event counts…</span>
              </>
            ) : heroMeta.total === 0 ? (
              <span>Verified pan-India calendar · 2026–27</span>
            ) : (
              <>
                <b>{heroMeta.total}</b> events · <b>{heroMeta.sports}</b> sports ·{" "}
                <b>{heroMeta.states}</b> states &amp; UTs · 2026–27
              </>
            )}
          </div>
          {/* v1.4.144 (item 4): crawlable links to the major event pages. */}
          <p className="eh-majors" data-testid="hub-major-links">
            <span>Featured major events:</span>{" "}
            <Link href="/events/icc-mens-cricket-world-cup-2027">ICC Men&apos;s Cricket World Cup 2027</Link>
            {" · "}
            <Link href="/events/world-athletics-championships-2027">World Athletics Championships 2027</Link>
            {" · "}
            <Link href="/events/39th-national-games-2027">39th National Games 2027</Link>
            {" · "}
            <Link href="/events/india-open-2027-bwf-world-tour-super-750">India Open 2027</Link>
            {" · "}
            <Link href="/events/khelo-india-para-games-2026">Khelo India Para Games</Link>
          </p>
        </section>

        {/* ================= Momentum Intelligence search ================= */}
        <section className="eh-searchbox" aria-label="Event search">
          <div className="eh-searchlabel">
            <span className="eh-pulse-dot" aria-hidden="true" /> Momentum Intelligence
          </div>
          <form
            className="eh-searchrow"
            onSubmit={(e) => {
              e.preventDefault();
              document.getElementById("eh-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Try: Women's badminton in Maharashtra next month"
              aria-label="Search events"
              data-testid="hub-search"
            />
            {voice.supported && (
              <button
                type="button"
                className={`eh-micbtn${voice.listening ? " eh-micbtn-listening" : ""}`}
                data-testid="hub-voice-search"
                aria-label={voice.listening ? "Stop voice search" : "Search by voice"}
                aria-pressed={voice.listening}
                onClick={voice.toggle}
              >
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
                  <line x1="12" y1="18" x2="12" y2="22" />
                  <line x1="8" y1="22" x2="16" y2="22" />
                </svg>
              </button>
            )}
            <button type="submit">Search ↗</button>
          </form>
          {(voice.listening || voice.error) && (
            <p className="eh-voice-status" role="status" aria-live="polite">
              {voice.listening ? "Listening… speak now" : voice.error}
            </p>
          )}
          <div className="eh-examples">
            Try:{" "}
            {HUB_EXAMPLE_QUERIES.map((q, i) => (
              <React.Fragment key={q}>
                {i > 0 && " · "}
                <button type="button" className="eh-example-btn" onClick={() => setQuery(q)}>
                  &ldquo;{q}&rdquo;
                </button>
              </React.Fragment>
            ))}
          </div>
        </section>

        {/* ================= Toolbar ================= */}
        <div className="eh-toolbar">
          <div className="eh-toolbar-left">
            <button
              type="button"
              className="eh-filterbtn"
              data-testid="hub-filters-button"
              onClick={openDrawer}
            >
              ☰ &nbsp; All filters <span className="eh-count">{activeCount} active</span>
            </button>
            <Link href="/submit-event" className="eh-submit-cta" data-testid="hub-submit-event-cta">
              + Submit Event
            </Link>
          </div>
          <div className="eh-views" role="group" aria-label="Views">
            <button
              type="button"
              data-testid="hub-view-discover"
              className={view === "discover" ? "eh-active" : ""}
              aria-pressed={view === "discover"}
              onClick={() => setView("discover")}
            >
              Discover
            </button>
            <button
              type="button"
              data-testid="hub-view-calendar"
              className={view === "calendar" ? "eh-active" : ""}
              aria-pressed={view === "calendar"}
              onClick={() => setView("calendar")}
            >
              Calendar
            </button>
            <button
              type="button"
              data-testid="hub-view-map"
              className={view === "map" ? "eh-active" : ""}
              aria-pressed={view === "map"}
              onClick={() => setView("map")}
            >
              Map
            </button>
          </div>
        </div>

        {/* Instant Pan-India State / District / Tier / Sport / Prize / Status bar */}
        <div className="eh-quickbar" data-testid="hub-pan-india-filters" aria-label="Pan-India quick filters">
          <div className="eh-quickbar-selects">
            <label className="eh-quick-field">
              <span>State / UT</span>
              <select
                data-testid="hub-quick-state"
                aria-label="Filter by State or Union Territory"
                value={appliedState}
                onChange={(e) => {
                  const val = e.target.value;
                  commitApplied({
                    ...manualFilters,
                    state: val ? [val] : [],
                    city: [],
                  });
                  if (!val || (extraFilters.district && !hubEvents.some((ev) => ev.state === val && (ev.district === extraFilters.district || ev.city === extraFilters.district)))) {
                    setExtraFilters((p) => ({ ...p, district: "" }));
                  }
                }}
              >
                <option value="">All 36 States &amp; UTs</option>
                {allStateOptions.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </label>

            <label className="eh-quick-field">
              <span>District / City</span>
              <select
                data-testid="hub-quick-district"
                aria-label="Filter by District or City"
                value={extraFilters.district}
                onChange={(e) => setExtraFilters((p) => ({ ...p, district: e.target.value }))}
              >
                <option value="">All Districts &amp; Cities ({districtCityOptions.length})</option>
                {districtCityOptions.map((d) => (
                  <option key={d.name} value={d.name}>{d.name} ({d.count})</option>
                ))}
              </select>
            </label>

            <label className="eh-quick-field">
              <span>Sport</span>
              <select
                data-testid="hub-quick-sport"
                aria-label="Filter by Sport"
                value={appliedSport}
                onChange={(e) => {
                  const val = e.target.value;
                  commitApplied({ ...manualFilters, sport: val ? [val] : [] });
                }}
              >
                <option value="">All Sports ({vocab.sports.length})</option>
                {vocab.sports.map((sp) => (
                  <option key={sp} value={sp}>{sp}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="eh-quickbar-pills">
            <div className="eh-tier-pills" role="group" aria-label="City Tier filter">
              <button
                type="button"
                className={`eh-qpill${extraFilters.tier === "" ? " eh-qpill--active" : ""}`}
                aria-pressed={extraFilters.tier === ""}
                onClick={() => setExtraFilters((p) => ({ ...p, tier: "" }))}
                data-testid="hub-tier-all"
              >
                All Tiers
              </button>
              {CITY_TIER_OPTIONS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  className={`eh-qpill${extraFilters.tier === t.value ? " eh-qpill--active" : ""}`}
                  aria-pressed={extraFilters.tier === t.value}
                  onClick={() =>
                    setExtraFilters((p) => ({ ...p, tier: p.tier === t.value ? "" : (t.value as CityTier) }))
                  }
                  data-testid={`hub-tier-${t.value}`}
                >
                  {t.shortLabel}
                </button>
              ))}
            </div>

            <div className="eh-status-pills" role="group" aria-label="Event status quick filter">
              <button
                type="button"
                className={`eh-qpill${statusQuickMode === "all" ? " eh-qpill--active" : ""}`}
                aria-pressed={statusQuickMode === "all"}
                onClick={() => commitApplied({ ...manualFilters, status: [] })}
                data-testid="hub-status-all"
              >
                All Status
              </button>
              <button
                type="button"
                className={`eh-qpill${statusQuickMode === "live" ? " eh-qpill--active" : ""}`}
                aria-pressed={statusQuickMode === "live"}
                onClick={() => commitApplied({ ...manualFilters, status: ["Live"] })}
                data-testid="hub-status-live"
              >
                Live
              </button>
              <button
                type="button"
                className={`eh-qpill${statusQuickMode === "upcoming" ? " eh-qpill--active" : ""}`}
                aria-pressed={statusQuickMode === "upcoming"}
                onClick={() => commitApplied({ ...manualFilters, status: ["Upcoming"] })}
                data-testid="hub-status-upcoming"
              >
                Upcoming
              </button>
            </div>

            <button
              type="button"
              className={`eh-qpill${extraFilters.hasPrize ? " eh-qpill--active" : ""}`}
              aria-pressed={extraFilters.hasPrize}
              onClick={() => setExtraFilters((p) => ({ ...p, hasPrize: !p.hasPrize }))}
              data-testid="hub-filter-prize"
            >
              Has Prize Pool
            </button>
          </div>
        </div>

        {/* Active-filter chips */}
        <div className="eh-chips" data-testid="hub-chips">
          {chips.map((chip) => (
            <span className="eh-chip" key={`${chip.key}:${chip.value}`}>
              {chip.label}: {chip.display}
              <button type="button" aria-label={`Remove ${chip.label} ${chip.display}`} onClick={() => removeChip(chip.key, chip.value)}>
                ×
              </button>
            </span>
          ))}
          {extraFilters.tier && (
            <span className="eh-chip">
              City Tier: {formatCityTierLabel(extraFilters.tier)}
              <button type="button" aria-label="Remove City Tier" onClick={() => setExtraFilters((p) => ({ ...p, tier: "" }))}>×</button>
            </span>
          )}
          {extraFilters.district && (
            <span className="eh-chip">
              District / City: {extraFilters.district}
              <button type="button" aria-label="Remove District filter" onClick={() => setExtraFilters((p) => ({ ...p, district: "" }))}>×</button>
            </span>
          )}
          {extraFilters.hasPrize && (
            <span className="eh-chip">
              Has Prize Pool
              <button type="button" aria-label="Remove Prize Pool filter" onClick={() => setExtraFilters((p) => ({ ...p, hasPrize: false }))}>×</button>
            </span>
          )}
          {(chips.length > 0 || extraActiveCount > 0) && (
            <button type="button" className="eh-chip" onClick={clearAllApplied}>
              Clear all ×
            </button>
          )}
        </div>

        {/* ================= Section head + sort ================= */}
        <div className="eh-sectionhead" id="eh-results">
          <div>
            <h2>{viewTitle}</h2>
            <div className="eh-muted" data-testid="hub-result-count">
              {directoryLoading ? "Loading events…" : `${visible.length} events found`}
            </div>
          </div>
          <label className="eh-sort">
            Sort by
            <select
              value={sort}
              data-testid="hub-sort"
              aria-label="Sort events"
              onChange={(e) => setExplicitSort(e.target.value as HubSort)}
            >
              {HUB_SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {directoryError && (
          <div className="eh-empty" role="alert">
            <p>The directory could not be loaded.</p>
            <p>Check your connection and reload the page.</p>
            <button type="button" className="eh-primary" onClick={() => window.location.reload()}>
              Reload
            </button>
          </div>
        )}

        {/* Lane filter (v1.4.159): All / Follow / Participate — the
            preview's chips, counts live from the directory. A both-lane
            card appears under both Follow and Participate. The chips sit
            above the list in every view; the filter is shareable (the
            lane writes to the URL like every other filter). */}
        {!directoryLoading && !directoryError && hubEvents.length > 0 && (
          <div className="eh-lane-row" role="group" aria-label="Filter by lane">
            <button
              type="button"
              data-testid="hub-lane-all"
              className="eh-lane-chip"
              aria-pressed={activeLane === null}
              onClick={() => setLane(null)}
            >
              All <span className="eh-lane-n">{laneFacetCounts.all}</span>
            </button>
            <button
              type="button"
              data-testid="hub-lane-follow"
              className="eh-lane-chip eh-lane-follow-on"
              aria-pressed={activeLane === "Follow"}
              onClick={() => setLane(activeLane === "Follow" ? null : "Follow")}
            >
              Follow <span className="eh-lane-n">{laneFacetCounts.follow}</span>
            </button>
            <button
              type="button"
              data-testid="hub-lane-participate"
              className="eh-lane-chip eh-lane-participate-on"
              aria-pressed={activeLane === "Participate"}
              onClick={() => setLane(activeLane === "Participate" ? null : "Participate")}
            >
              Participate <span className="eh-lane-n">{laneFacetCounts.participate}</span>
            </button>
          </div>
        )}

        {/* ================= Views (one shared filtered + sorted set) ================= */}
        {!directoryError && (
          <div className="eh-events mi-reveal" data-testid="hub-results">
            {directoryLoading ? (
              /* v1.4.186 §8: shimmer loading — skeleton cards as direct
                 children of the .eh-events grid, in the grid's own
                 shape, instead of the old loading line.
                 The hub cards themselves are untouched. */
              <>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="mi-skeleton" role="status" aria-label="Loading events" style={{ minHeight: 220 }}>&nbsp;</div>
                ))}
                <p className="sr-only">Loading events…</p>
              </>
            ) : view === "map" ? (
              visible.length === 0 ? (
                <HubEmptyState
                  suggestion={relaxSuggestion}
                  onRemoveSuggestion={() =>
                    relaxSuggestion && removeChip(relaxSuggestion.key, relaxSuggestion.value)
                  }
                  onClearAll={clearAllApplied}
                  activeFilters={chips.map((c) => `${c.label}: ${c.display}`)}
                />
              ) : (
              <React.Suspense
                fallback={
                  <div className="eh-map-wrap" data-testid="hub-map">
                    <div className="eh-muted">Loading the map…</div>
                  </div>
                }
              >
                <EventsHubMap
                  events={visible}
                  vocab={vocab}
                  onOpen={openEvent}
                  active={view === "map"}
                />
              </React.Suspense>
              )
            ) : view === "calendar" ? (
              <div className="eh-cal-wrap" data-testid="hub-calendar">
                <div className="eh-cal-head">
                  <button
                    type="button"
                    className="eh-cal-nav"
                    disabled={calAtMin}
                    aria-label="Previous month"
                    onClick={() => calNav(-1)}
                  >
                    ‹
                  </button>
                  <h3>
                    {HUB_MONTHS[calMonth]} {calYear}
                  </h3>
                  <button
                    type="button"
                    className="eh-cal-nav"
                    disabled={calAtMax}
                    aria-label="Next month"
                    onClick={() => calNav(1)}
                  >
                    ›
                  </button>
                </div>
                <div className="eh-cal-grid">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                    <div key={d} className="eh-cal-dow">
                      {d}
                    </div>
                  ))}
                  {Array.from({ length: (new Date(calYear, calMonth, 1).getDay() + 6) % 7 }, (_, i) => (
                    <span key={`blank-${i}`} className="eh-cal-blank" aria-hidden="true" />
                  ))}
                  {calDayCounts.map((cnt, i) => {
                    const day = i + 1;
                    const isToday = calYear === todayYear && calMonth === todayMonth0 && day === todayDay;
                    return (
                      <button
                        key={day}
                        type="button"
                        className={`eh-cal-day${cnt > 0 ? " eh-has-events" : ""}${isToday ? " eh-today" : ""}${calDay === day ? " eh-selected" : ""}`}
                        data-testid="hub-cal-day"
                        data-day={day}
                        aria-pressed={calDay === day}
                        onClick={() => setCalDay(calDay === day ? null : day)}
                      >
                        <span className="eh-dnum">{day}</span>
                        <span className="eh-dcnt">{cnt > 0 ? `${cnt} ${cnt === 1 ? "event" : "events"}` : ""}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="eh-cal-list-head">
                  {calListHead} <span>· sorted by {HUB_SORT_OPTIONS.find((o) => o.value === sort)?.label}</span>
                </div>
                <div className="eh-cal-list">
                  {calListEvents.length === 0 ? (
                    visible.length === 0 ? (
                      <HubEmptyState
                        suggestion={relaxSuggestion}
                        onRemoveSuggestion={() =>
                          relaxSuggestion && removeChip(relaxSuggestion.key, relaxSuggestion.value)
                        }
                        onClearAll={clearAllApplied}
                        activeFilters={chips.map((c) => `${c.label}: ${c.display}`)}
                      />
                    ) : (
                      <div className="eh-empty">No events in this month.</div>
                    )
                  ) : (
                    pagedCalList.items.map((ev) => (
                      <HubEventCard
                    key={ev.id}
                    event={ev}
                    href={rawById.get(ev.id) ? eventCanonicalPath(rawById.get(ev.id)!) : "/events/" + ev.id}
                    counts={counts[ev.id]}
                    onToggleFollow={toggleFollow}
                    onOpen={openEvent}
                  />
                    ))
                  )}
                </div>
                <HubPagination paged={pagedCalList} onPage={goToPage} pageHref={pageHref} />
              </div>
            ) : visible.length === 0 ? (
              <HubEmptyState
                suggestion={relaxSuggestion}
                onRemoveSuggestion={() =>
                  relaxSuggestion && removeChip(relaxSuggestion.key, relaxSuggestion.value)
                }
                onClearAll={clearAllApplied}
                activeFilters={chips.map((c) => `${c.label}: ${c.display}`)}
              />
            ) : (
              <>
                {pagedVisible.items.map((ev) => (
                  <HubEventCard
                    key={ev.id}
                    event={ev}
                    href={rawById.get(ev.id) ? eventCanonicalPath(rawById.get(ev.id)!) : "/events/" + ev.id}
                    counts={counts[ev.id]}
                    onToggleFollow={toggleFollow}
                    onOpen={openEvent}
                  />
                ))}
                <HubPagination paged={pagedVisible} onPage={goToPage} pageHref={pageHref} />
              </>
            )}
          </div>
        )}

        {/* ================= Insights (below the grid, live data) ================= */}
        <section className="eh-insights-section" aria-label="Insights" data-testid="hub-insights" aria-busy={(directoryLoading || rawEvents.length === 0) || undefined}>
          <div className="eh-insights-head">
            <h2>Insights</h2>
            <div className="eh-muted">
              {(directoryLoading || rawEvents.length === 0) ? "Loading directory insights…" : `The picture in numbers · from the ${insights.total}-event directory`}
            </div>
          </div>
          {(directoryLoading || rawEvents.length === 0) ? (
            <div className="eh-insights" aria-label="Loading events insights">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="eh-insight">
                  <div className="mi-skeleton" style={{ height: 14, width: "55%", marginBottom: 10 }}>&nbsp;</div>
                  <div className="mi-skeleton" style={{ height: 28, width: "45%", marginBottom: 8 }}>&nbsp;</div>
                  <div className="mi-skeleton" style={{ height: 12, width: "75%" }}>&nbsp;</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="eh-insights" aria-label="Events at a glance">
              <div className="eh-insight">
                <div className="eh-ilab">TOTAL EVENTS</div>
                <div className="eh-inum">{insights.total}</div>
                <div className="eh-isub">Verified directory · 2026–27</div>
              </div>
              <div className="eh-insight">
                <div className="eh-ilab">
                  <span className="eh-dot" aria-hidden="true" />
                  LIVE NOW
                </div>
                <div className="eh-inum eh-live-num">{insights.live}</div>
                <div className="eh-isub">
                  Happening today · {todayDay} {HUB_MONTHS[todayMonth0]} {todayYear}
                </div>
              </div>
              <div className="eh-insight">
                <div className="eh-ilab">THIS WEEK</div>
                <div className="eh-inum">{insights.week}</div>
                <div className="eh-isub">{weekLabel} · starting or running</div>
              </div>
              <div className="eh-insight">
                <div className="eh-ilab">TOP SPORT</div>
                <div className="eh-inum" style={{ fontSize: 24 }}>
                  {insightsTop ? (
                    <>
                      <span className="eh-gold">{insightsTop[0]}</span> · {insightsTop[1]}
                    </>
                  ) : (
                    "—"
                  )}
                </div>
                <div className="eh-isub">
                  {insightsSecond && insightsThird
                    ? `#2 ${insightsSecond[0]} ${insightsSecond[1]} · #3 ${insightsThird[0]} ${insightsThird[1]}`
                    : "Verified 2026–27 sports"}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ================= "The years, counted" (v1.4.130 restore) =================
            The full EventsInsights section, parked BELOW the Insights
            strip at the bottom of the page — a separate section, never
            merged with the strip. Computed from the FULL live directory
            (rawEvents), never from the filtered set, never hardcoded. */}
        {!directoryLoading && !directoryError && rawEvents.length > 0 && (
          <EventsInsights events={rawEvents} today={today} />
        )}

        <section className="eh-insights-section" aria-label="Browse events by State and Sport" data-testid="hub-directory-mesh">
          <div className="eh-insights-head">
            <h2>Browse by State &amp; Sport</h2>
            <div className="eh-muted">
              Every State, Union Territory &amp; verified sport hub · <Link href="/athletes" className="underline hover:text-white">Indian Athletes</Link>
            </div>
          </div>
          {vocab.sports.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {vocab.sports.slice(0, 32).map((sp) => (
                <Link
                  key={sp}
                  href={`/events/sport/${slugify(hubSportOf(sp))}`}
                  className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-sky-400 hover:bg-sky-500/15 hover:text-white"
                >
                  {sp}
                </Link>
              ))}
            </div>
          )}
          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {isLocalRoute ? "Browse by State & Top Cities (Local Events)" : "All 36 Indian States & Union Territories"}
            </p>
            {isLocalRoute && localBrowseSummary.cities.some((ct) => ct.indexable) && (
              <div className="mt-2.5 flex flex-wrap gap-1.5" data-testid="local-top-cities-links">
                {localBrowseSummary.cities.filter((ct) => ct.indexable).map((ct) => (
                  <Link
                    key={ct.slug}
                    href={ct.path}
                    className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-200 transition hover:border-emerald-300 hover:bg-emerald-500/20 hover:text-white"
                  >
                    {ct.name} ({ct.events.length})
                  </Link>
                ))}
              </div>
            )}
            <div className="mt-2.5 flex flex-wrap gap-1.5" data-testid={isLocalRoute ? "local-states-links" : undefined}>
              {(isLocalRoute && localBrowseSummary.states.some((st) => st.indexable)
                ? localBrowseSummary.states.filter((st) => st.indexable).map((st) => ({ name: st.name, href: st.path, count: st.events.length }))
                : INDIA_STATES_AND_UTS.map((st) => ({ name: st.name, href: `/events/state/${slugify(st.name)}`, count: undefined }))
              ).map((st) => (
                <Link
                  key={st.name}
                  href={st.href}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-sky-400 hover:bg-sky-500/15 hover:text-white"
                >
                  {st.name}{st.count !== undefined ? ` (${st.count})` : ""}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ================= Sources & methodology (v1.4.189) ============
            The review's section 8: how the directory is verified, in
            the shared MethodologyDrawer — same counting rules the hub
            already applies, no new claims. */}
        <section className="eh-insights-section" aria-label="Sources and methodology" data-testid="hub-methodology">
          <div className="eh-insights-head">
            <h2>Sources &amp; methodology</h2>
            <div className="eh-muted">
              How this directory is verified · <Link href="/about/sources" className="underline hover:text-white">full photo credits</Link>
            </div>
          </div>
          <p className="eh-muted" style={{ marginTop: 8 }}>
            Every event here is cross-verified or confirmed against a published source — federation
            calendars, Khelo India, the National Sports Repository and organiser announcements.
            Partially verified and unconfirmed entries stay in an internal re-check queue and never
            appear in the directory.
          </p>
          <div style={{ marginTop: 12 }}>
            <MethodologyDrawer
              title="How this directory is counted"
              triggerLabel="How this directory is counted"
              rules={[
                "Only CROSS-VERIFIED or CONFIRMED events appear here. Partially verified and unconfirmed entries are kept in an internal re-check queue and never shown.",
                "Event statuses (Ongoing, Upcoming, Concluded) are computed from today's date against the published dates — never stored.",
                "Fees, deadlines and entry links are published-only: where nothing is published, the page says so instead of inventing a figure.",
                "Follow is for hand-picked major events; Participate marks events with a live entry route. Events with no published dates stay grey with “Dates TBA”.",
              ]}
              caveats={[
                "The directory covers 2026–27. A 2028 edition needs fresh research and a rebuild.",
                "International events with no published Indian city do not plot on the India map; they still appear in Discover and Calendar.",
                "Dates and venues change — check the organiser's page before you travel.",
              ]}
            />
          </div>
        </section>

        <footer className="eh-foot">
          India Sports Events 2026–27 · The Momentum India · Event statuses update with today&apos;s
          date · Fees and dates are published-only: where nothing is published, we say so.
          {" "}Event photos: Wikimedia Commons —{" "}
          <Link href="/about/sources" className="underline hover:text-white">full photo credits</Link>.
        </footer>
      </div>

      {/* ================= Filter drawer ================= */}
      <button
        type="button"
        className={`eh-overlay${drawerOpen ? " eh-open" : ""}`}
        data-testid="hub-drawer-overlay"
        aria-label="Close filters"
        onClick={requestCloseDrawer}
      />
      <aside
        className={`eh-drawer${drawerOpen ? " eh-open" : ""}`}
        data-testid="hub-drawer"
        aria-hidden={!drawerOpen}
        onTouchStart={onDrawerTouchStart}
        onTouchEnd={onDrawerTouchEnd}
      >
        <div className="eh-drawer-handle" aria-hidden="true" />
        <div className="eh-drawerhead">
          <div>
            <div className="eh-drawer-eyebrow">REFINE YOUR DISCOVERY</div>
            <h2>Event filters</h2>
          </div>
          <button type="button" className="eh-close" aria-label="Close filters" onClick={requestCloseDrawer}>
            ×
          </button>
        </div>
        <div className="eh-drawerbody">
          <div className="eh-filtergroup">
            <label>EVENT STATUS</label>
            <div className="eh-options">
              {HUB_STATUS_OPTIONS.map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`eh-opt${v === "Live" ? " eh-st-live" : v === "Upcoming" ? " eh-st-upcoming" : v === "Completed" ? " eh-st-completed" : " eh-st-np"}${shownFilters.status.includes(v) ? " eh-selected" : ""}`}
                  aria-pressed={shownFilters.status.includes(v)}
                  onClick={() => toggleFilter("status", v)}
                >
                  {shownFilters.status.includes(v) ? "✓ " : ""}
                  {hubStatusChipLabel(v)}
                </button>
              ))}
            </div>
          </div>

          <DrawerSection
            id="date"
            title="Date"
            badge={shownFilters.when.length + (shownFilters.dateRange.length > 0 ? 1 : 0)}
            open={openSections.has("date")}
            onToggle={() => toggleSection("date")}
          >
            <div className="eh-options">
              {HUB_WHEN_OPTIONS.map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`eh-opt${shownFilters.when.includes(v) ? " eh-selected" : ""}`}
                  aria-pressed={shownFilters.when.includes(v)}
                  onClick={() => toggleFilter("when", v)}
                >
                  {shownFilters.when.includes(v) ? "✓ " : ""}
                  {v}
                </button>
              ))}
            </div>
            <div className="eh-date-range">
              <label className="eh-date-label" htmlFor="eh-date-start">Custom range</label>
              <div className="eh-date-inputs">
                <input
                  id="eh-date-start"
                  type="date"
                  className="eh-date-input"
                  aria-label="Custom date range start"
                  value={customStart}
                  onChange={(e) => setCustomRange(e.target.value, customEnd)}
                  data-testid="hub-date-start"
                />
                <span className="eh-date-sep" aria-hidden="true">–</span>
                <input
                  type="date"
                  className="eh-date-input"
                  aria-label="Custom date range end"
                  value={customEnd}
                  onChange={(e) => setCustomRange(customStart, e.target.value)}
                  data-testid="hub-date-end"
                />
              </div>
              {customRangeValue && (
                <div className="eh-date-hint">
                  {hubDateRangeLabel(customRangeValue)}
                </div>
              )}
            </div>
          </DrawerSection>

          <div className="eh-filtergroup">
            <label>REGISTRATION</label>
            <div className="eh-options">
              {HUB_REGISTRATION_OPTIONS.map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`eh-opt${shownFilters.registration.includes(v) ? " eh-selected" : ""}`}
                  aria-pressed={shownFilters.registration.includes(v)}
                  onClick={() => toggleFilter("registration", v)}
                >
                  {shownFilters.registration.includes(v) ? "✓ " : ""}
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div className="eh-filtergroup">
            <label>GENDER</label>
            <div className="eh-options">
              {HUB_GENDER_OPTIONS.map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`eh-opt${shownFilters.gender.includes(v) ? " eh-selected" : ""}`}
                  aria-pressed={shownFilters.gender.includes(v)}
                  onClick={() => toggleFilter("gender", v)}
                >
                  {shownFilters.gender.includes(v) ? "✓ " : ""}
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div className="eh-filtergroup">
            <label>SPORT</label>
            <input
              type="search"
              className="eh-sport-search"
              placeholder={`Search ${vocab.sports.length} sports`}
              value={sportSearch}
              onChange={(e) => setSportSearch(e.target.value)}
              aria-label="Search sports"
              data-testid="hub-sport-search"
            />
            {selectedSportCount > 0 && (
              <div className="eh-sport-summary" data-testid="hub-sport-selected-summary">
                <span>
                  {selectedSportCount} selected
                </span>
                <button
                  type="button"
                  className="eh-sport-clear"
                  onClick={clearSports}
                  aria-label="Clear sport selections"
                  data-testid="hub-sport-clear"
                >
                  ×
                </button>
              </div>
            )}
            {sportSearching ? (
              <div className="eh-sport-list" data-testid="hub-sport-list">
                {sportSearchResults.length > 0 ? (
                  <div className="eh-sport-grid">
                    {sportSearchResults.map((s) => (
                      <SportFilterRow
                        key={s.name}
                        name={s.name}
                        facetCount={facetSportCounts.get(s.name) ?? 0}
                        selected={shownFilters.sport.includes(s.name)}
                        onToggle={() => toggleFilter("sport", s.name)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="eh-sport-empty" data-testid="hub-sport-empty">
                    No sports match “{sportSearch.trim()}”.
                  </div>
                )}
              </div>
            ) : (
              <div
                className="eh-sport-carousel"
                data-testid="hub-sport-carousel"
                onTouchStart={onSportTouchStart}
                onTouchEnd={onSportTouchEnd}
              >
                <div className="eh-sport-subhead">
                  {sportPage === 0 ? "Popular" : "More sports"}
                </div>
                <div className="eh-sport-pagewrap">
                  <div
                    key={sportPage}
                    className={`eh-sport-slide${sportSlideDir === "prev" ? " eh-slide-prev" : " eh-slide-next"}`}
                  >
                    <div className="eh-sport-grid">
                      {pageSports.map((s) => (
                        <SportFilterRow
                          key={s.name}
                          name={s.name}
                          facetCount={facetSportCounts.get(s.name) ?? 0}
                          selected={shownFilters.sport.includes(s.name)}
                          onToggle={() => toggleFilter("sport", s.name)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="eh-sport-pager">
                  <button
                    type="button"
                    className="eh-sport-pager-btn"
                    onClick={() => goSportPage(sportPage - 1)}
                    disabled={sportPage === 0}
                    aria-label="Previous sports"
                    data-testid="hub-sport-back"
                  >
                    <span>← Back</span>
                  </button>
                  <span className="eh-sport-page-indicator" data-testid="hub-sport-page-indicator" aria-live="polite">
                    {sportPage + 1} of {totalSportPages}
                  </span>
                  <button
                    type="button"
                    className="eh-sport-pager-btn"
                    onClick={() => goSportPage(sportPage + 1)}
                    disabled={sportPage >= totalSportPages - 1}
                    aria-label="More sports"
                    data-testid="hub-sport-more"
                  >
                    <span>More →</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <DrawerSection
            id="stateCity"
            title="State / City"
            badge={
              (selectedState ? 1 : 0) +
              (selectedCity ? 1 : 0) +
              (shownFilters.international.length > 0 ? 1 : 0)
            }
            open={openSections.has("stateCity")}
            onToggle={() => toggleSection("stateCity")}
          >
            <button
              type="button"
              className={`eh-intl-row${shownFilters.international.includes("International") ? " eh-intl-selected" : ""}`}
              aria-pressed={shownFilters.international.includes("International")}
              onClick={() => toggleFilter("international", "International")}
              data-testid="hub-international-row"
            >
              <span className="eh-intl-box" aria-hidden="true">
                {shownFilters.international.includes("International") ? "✓" : ""}
              </span>
              <span className="eh-intl-name">International</span>
              <span className="eh-intl-count">{intlFacetCount}</span>
            </button>
            <div className="eh-intl-note">
              Events held outside India.
            </div>
            <button
              type="button"
              className="eh-near-me"
              onClick={handleNearMe}
              disabled={nearMeState === "locating"}
              data-testid="hub-near-me"
            >
              {nearMeState === "locating" ? "Locating\u2026" : "\ud83d\udccd Near me"}
            </button>
            {nearMeState === "unavailable" && (
              <div className="eh-near-me-note" data-testid="hub-near-me-note">
                Location unavailable — pick your state below.
              </div>
            )}
            <label className="eh-select-label" htmlFor="eh-state-select">STATE / UNION TERRITORY</label>
            <select
              id="eh-state-select"
              value={selectedState ?? ""}
              aria-label="State or union territory"
              onChange={(e) => {
                const v = e.target.value;
                setQuery("");
                writeFilters((prev) => ({ ...prev, state: v ? [v] : [], city: [] }));
              }}
            >
              <option value="">All states</option>
              {stateCounts.map(({ name, count }) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
            </select>
            <label className="eh-select-label" htmlFor="eh-city-select">CITY</label>
            <select
              id="eh-city-select"
              value={selectedCity}
              aria-label="City"
              onChange={(e) => {
                const v = e.target.value;
                setQuery("");
                writeFilters((prev) => ({ ...prev, city: v ? [v] : [] }));
              }}
            >
              <option value="">All cities</option>
              {cityOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                  {selectedState
                    ? ` (${vocab.citiesByState[selectedState]?.find((x) => x.name === c)?.count ?? 0})`
                    : ""}
                </option>
              ))}
            </select>
          </DrawerSection>

          <DrawerSection
            id="level"
            title="Level"
            badge={shownFilters.level.length}
            open={openSections.has("level")}
            onToggle={() => toggleSection("level")}
          >
            <div className="eh-options">
              {levelOptions.map(({ name, count }) => (
                <button
                  key={name}
                  type="button"
                  className={`eh-opt${shownFilters.level.includes(name) ? " eh-selected" : ""}`}
                  aria-pressed={shownFilters.level.includes(name)}
                  onClick={() => toggleFilter("level", name)}
                >
                  {shownFilters.level.includes(name) ? "✓ " : ""}
                  {name} · {levelFacetCounts.get(name) ?? count}
                </button>
              ))}
            </div>
          </DrawerSection>

          <DrawerSection
            id="cost"
            title="Free / Paid"
            badge={shownFilters.cost.length}
            open={openSections.has("cost")}
            onToggle={() => toggleSection("cost")}
          >
            <div className="eh-options">
              {costOptions.map(({ name, count }) => (
                <button
                  key={name}
                  type="button"
                  className={`eh-opt${shownFilters.cost.includes(name) ? " eh-selected" : ""}`}
                  aria-pressed={shownFilters.cost.includes(name)}
                  onClick={() => toggleFilter("cost", name)}
                >
                  {shownFilters.cost.includes(name) ? "✓ " : ""}
                  {name} · {costFacetCounts.get(name) ?? count}
                </button>
              ))}
            </div>
            <div className="eh-cost-note">
              Free means entry is free for all entrants. Events with no
              published fee are listed as “Not published”, not
              as free.
            </div>
          </DrawerSection>

          <div className="eh-filtergroup">
            <label>CALENDAR MONTH</label>
            {/* Year toggle (v1.4.136): qualifies the month selection —
                a month + year together filter to events starting in
                that month IN that year. The year alone (no month
                selected) applies no filter. Counts on the toggle are
                the live start-year totals (2026 · 332, 2027 · 52 on
                the 389-event directory as served). */}
            <div
              className="eh-month-year"
              role="radiogroup"
              aria-label="Calendar month year"
            >
              {HUB_MONTH_YEARS.map((y) => (
                <button
                  key={y}
                  type="button"
                  role="radio"
                  aria-checked={shownMonthYear === y}
                  data-testid={`hub-month-year-${y}`}
                  className={`eh-month-year-btn${shownMonthYear === y ? " eh-selected" : ""}`}
                  onClick={() => writeMonthYear(y)}
                >
                  {y}
                  <span className="eh-month-year-count">{monthYearCounts.get(y) ?? 0}</span>
                </button>
              ))}
            </div>
            <div className="eh-options eh-month-strip">
              {HUB_MONTHS.map((m) => {
                const count = facetMonthCounts.get(m) ?? 0;
                const selected = shownFilters.month.includes(m);
                /* Same zero-count treatment as the sports filter
                   (v1.4.133): greyed out and disabled — except when
                   the month is selected, which must stay tappable so
                   a month narrowed to 0 by switching years can still
                   be unselected. */
                const zero = count === 0 && !selected;
                return (
                  <button
                    key={m}
                    type="button"
                    className={`eh-opt${selected ? " eh-selected" : ""}${zero ? " eh-zero" : ""}`}
                    aria-pressed={selected}
                    disabled={zero}
                    onClick={() => toggleFilter("month", m)}
                  >
                    {selected ? "✓ " : ""}
                    {m} · {count}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="eh-drawerfoot">
          <button type="button" className="eh-clear" onClick={clearDrawerFilters}>
            Clear all
          </button>
          {!isDesktop && (
            <button
              type="button"
              className="eh-primary"
              onClick={applyDraft}
              data-testid="hub-apply"
            >
              <span>
                Show {draftFilteredCount} {draftFilteredCount === 1 ? "event" : "events"}
              </span>
            </button>
          )}
        </div>
        {discardConfirm && (
          <div className="eh-discard" role="alertdialog" aria-label="Discard changes?" data-testid="hub-discard-confirm">
            <p>Discard changes?</p>
            <div className="eh-discard-actions">
              <button type="button" className="eh-discard-btn" onClick={closeDrawer} data-testid="hub-discard-yes">
                Discard
              </button>
              <button type="button" className="eh-primary" onClick={() => setDiscardConfirm(false)} data-testid="hub-discard-no">
                Keep editing
              </button>
            </div>
          </div>
        )}
      </aside>

      <EventModal event={modalRaw} open={!!modalRaw} onClose={closeModal} />
    </div>
  );
}

export default EventsPage;
