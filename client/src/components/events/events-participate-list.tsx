/**
 * Participate list — the preview's Participate section (exact port).
 *
 * 2-column entry grid (≥680px; 1 column below), gap 16px. Each entry
 * card is white, radius 14px, overflow hidden: a full-width coloured
 * banner (green = Entries open, slate = closed, dark grey = not yet
 * announced) with the date right-aligned, then a 16px body with a
 * 1.35rem title, muted meta, a grey fee box with two rows (Entry fee /
 * Entry deadline, values right-aligned), a fee detail line, and a
 * full-width green Register button (radius 11px, padding 15px,
 * condensed 1.05rem) pinned to the card bottom via margin-top:auto.
 * Closed entries are dimmed (opacity .62) with a grey "Registration
 * closed" box instead. Collapsed "Entries closed (N)" and "Not yet
 * announced (N)" toggles follow.
 *
 * The "I'm going" toggle (v1.3.45 counts API) sits above the Register
 * button — the preview is a static artifact without live counters, so
 * the toggle is the site's live addition; it appears only where the
 * server says entries are genuinely open. Counts start at 0 and are
 * never seeded. The full 28 open entries live in the Directory
 * (Participate filter).
 */
import React, { useState } from "react";
import { ChevronDown, ChevronUp, MapPin, Ticket } from "lucide-react";
import { type DirectoryPageEvent } from "./events-types";
import { type EventCounts } from "./event-counters";
import { formatEventDateBadge, eventDateLine } from "./events-directory";
import { cn } from "@/lib/utils";

interface ParticipateListProps {
  open: DirectoryPageEvent[];
  closed: DirectoryPageEvent[];
  notAnnounced: DirectoryPageEvent[];
  openTotal: number;
  counts: Record<string, EventCounts>;
  onToggleGoing: (eventId: string) => void;
  onSelectEvent: (event: DirectoryPageEvent) => void;
  onViewAllOpen: () => void;
  /** Visitor's today (IST) — the TBA date label is date-dependent. */
  today: string;
}

function GoingButton({
  ev,
  counts,
  onToggleGoing,
}: {
  ev: DirectoryPageEvent;
  counts: Record<string, EventCounts>;
  onToggleGoing: (eventId: string) => void;
}) {
  const c = counts[ev.event_id];
  const going = c?.going_by_you ?? false;
  const n = c?.going ?? 0;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleGoing(ev.event_id);
        }}
        className={cn(
          "rounded-full px-4 py-2 text-sm font-bold transition-colors cursor-pointer",
          going
            ? "border-[1.5px] border-[var(--mi-green-ui)] bg-[var(--mi-green-soft)] text-[var(--mi-green-text)]" /* v1.4.116 (contrast): --mi-green-ui on the soft green was 4.48:1; the text token is 5.90:1. The white-bg variant already passes (5.02:1) and is untouched. */
            : "border-[1.5px] border-[var(--mi-green-ui)] bg-white text-[var(--mi-green-ui)] hover:bg-[var(--mi-green-soft)]",
        )}
      >
        {going ? "✓ You're going" : "I'm going"}
      </button>
      <span className="inline-flex items-center gap-1 text-xs text-[var(--mi-muted)]">
        <Ticket className="h-3.5 w-3.5" />
        {(Number(n ?? 0) || 0).toLocaleString()} {n === 1 ? "person" : "people"} going
      </span>
    </span>
  );
}

function entryCard(
  ev: DirectoryPageEvent,
  kind: "open" | "closed" | "notAnnounced",
  counts: Record<string, EventCounts>,
  onToggleGoing: (eventId: string) => void,
  onSelectEvent: (event: DirectoryPageEvent) => void,
  today: string,
) {
  const banner =
    kind === "open"
      ? "bg-[var(--mi-green-ui)] text-white"
      : kind === "closed"
        ? "bg-[var(--mi-muted)] text-white"
        : "bg-[var(--mi-slate-600)] text-white";
  const bannerLabel =
    kind === "open" ? "Entries open" : kind === "closed" ? "Entries closed" : "Not yet announced";
  const fee = ev.price_or_registration_fee || "Not published";
  const deadline = ev.registration_deadline
    ? formatEventDateBadge(ev.registration_deadline, ev.registration_deadline)
    : "Not published";
  return (
    <div
      key={ev.event_id}
      className={cn(
        "flex flex-col overflow-hidden rounded-[14px] border border-[var(--mi-events-line)] bg-white",
        kind !== "open" && "opacity-60",
      )}
    >
      {/* Coloured banner, date right-aligned */}
      <div className={cn("flex items-center justify-between gap-2 px-4 py-2.5 text-xs font-bold", banner)}>
        <span className="uppercase tracking-[0.08em]">{bannerLabel}</span>
        <span className="whitespace-nowrap">{eventDateLine(ev, today)}</span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3
          className="cursor-pointer font-['Barlow_Condensed'] text-[1.35rem] font-semibold leading-[1.08] text-[var(--mi-ink)] hover:text-[var(--mi-saffron-text)]"
          onClick={() => onSelectEvent(ev)}
        >
          {ev.event_name}
        </h3>
        <p className="flex items-center gap-1.5 text-sm text-[var(--mi-muted)]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--mi-saffron-text)]" />
          {ev.venue ? `${ev.venue}, ` : ""}
          {ev.city}, {ev.state_or_union_territory} · {ev.sport}
        </p>

        {/* Grey fee box: Entry fee / Entry deadline, values right-aligned */}
        <div className="rounded-lg bg-[var(--mi-events-bg)] px-3 py-2 text-xs text-[var(--mi-muted)]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-[0.06em]">Entry fee</span>
            <span className="text-right font-bold text-[var(--mi-ink)]">{fee}</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 border-t border-[var(--mi-events-line)] pt-1">
            <span className="font-bold uppercase tracking-[0.06em]">Entry deadline</span>
            <span className="text-right font-bold text-[var(--mi-ink)]">{deadline}</span>
          </div>
        </div>

        {kind === "open" ? (
          <>
            <div className="pt-0.5">
              <GoingButton ev={ev} counts={counts} onToggleGoing={onToggleGoing} />
            </div>
            {ev.register_url ? (
              <a
                href={ev.register_url}
                target="_blank"
                rel="noopener noreferrer"
                className="pv-btn pv-btn-green mt-auto w-full !rounded-[11px] !px-4 !py-[15px] font-['Barlow_Condensed'] !text-[1.05rem]"
              >
                Register →
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onSelectEvent(ev)}
                className="pv-btn pv-btn-outline mt-auto w-full !rounded-[11px] !px-4 !py-[15px] font-['Barlow_Condensed'] !text-[1.05rem]"
              >
                Details →
              </button>
            )}
          </>
        ) : (
          <div className="mt-auto rounded-lg bg-[var(--mi-events-surface-2)] px-3 py-2.5 text-center text-xs font-bold text-[var(--mi-muted)]">
            {kind === "closed" ? "Registration closed" : "Entries not yet announced"}
          </div>
        )}
      </div>
    </div>
  );
}

export function EventsParticipateList({
  open,
  closed,
  notAnnounced,
  openTotal,
  counts,
  onToggleGoing,
  onSelectEvent,
  onViewAllOpen,
  today,
}: ParticipateListProps) {
  const [showClosed, setShowClosed] = useState(false);
  const [showNotAnnounced, setShowNotAnnounced] = useState(false);

  const toggleBtn = (label: string, expanded: boolean, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 flex w-full items-center justify-between rounded-[14px] border border-[var(--mi-events-line)] bg-white px-4 py-3 text-left cursor-pointer hover:border-[var(--mi-saffron-ui)] transition-colors"
      aria-expanded={expanded}
    >
      <span className="font-['Barlow_Condensed'] text-[1.2rem] font-semibold uppercase text-[var(--mi-ink)]">{label}</span>
      {expanded ? <ChevronUp className="h-5 w-5 text-[var(--mi-muted)]" /> : <ChevronDown className="h-5 w-5 text-[var(--mi-muted)]" />}
    </button>
  );

  return (
    <section id="participate-list" aria-label="Events you can enter" className="pv-wrap pv-section scroll-mt-32">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="pv-kicker text-[var(--mi-green-ui)]">Get on the start line — the ones you can enter</span>
          <h2 className="pv-h2 mt-1 text-[var(--mi-ink)]">
            {openTotal} {openTotal === 1 ? "entry" : "entries"} open now
          </h2>
        </div>
        <button
          onClick={onViewAllOpen}
          className="pv-btn pv-btn-outline !py-2.5 !text-sm"
        >
          View all {openTotal} open entries →
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 min-[680px]:grid-cols-2">
        {open.map((ev) => entryCard(ev, "open", counts, onToggleGoing, onSelectEvent, today))}
      </div>

      {closed.length > 0 && (
        <div>
          {toggleBtn(`Entries closed (${closed.length})`, showClosed, () => setShowClosed((v) => !v))}
          {showClosed && (
            <div className="mt-4 grid grid-cols-1 gap-4 min-[680px]:grid-cols-2">
              {closed.map((ev) => entryCard(ev, "closed", counts, onToggleGoing, onSelectEvent, today))}
            </div>
          )}
        </div>
      )}

      {notAnnounced.length > 0 && (
        <div>
          {toggleBtn(`Not yet announced (${notAnnounced.length})`, showNotAnnounced, () => setShowNotAnnounced((v) => !v))}
          {showNotAnnounced && (
            <div className="mt-4 grid grid-cols-1 gap-4 min-[680px]:grid-cols-2">
              {notAnnounced.map((ev) => entryCard(ev, "notAnnounced", counts, onToggleGoing, onSelectEvent, today))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
