/**
 * Happening This Week — the preview's .ev card grid (exact port).
 *
 * Live data only: the strip is this week (today + 6 days), computed by
 * the page from the visitor's current date. Nothing is labelled LIVE.
 * Cards are the shared <EvCard> (preview's .ev card) — the tag row sits
 * on its own line above the title, so the kicker/title collision the
 * old site port had (tap-target button, display: inline-flex) is gone.
 */
import { EvCard } from "./events-ev-card";
import type { DirectoryPageEvent } from "./events-types";

interface WeekStripProps {
  /** The current page's events (the page slices them; `total` is the full count). */
  events: DirectoryPageEvent[];
  total: number;
  windowLabel: string;
  today: string;
  onSelectEvent: (event: DirectoryPageEvent) => void;
  /** Pager (same 4-per-page pattern as the On-now hero panel). */
  page?: number;
  totalPages?: number;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
}

export function EventsWeekStrip({
  events,
  total,
  windowLabel,
  today,
  onSelectEvent,
  page = 1,
  totalPages = 1,
  hasPrev = false,
  hasNext = false,
  onPrev,
  onNext,
}: WeekStripProps) {
  return (
    <section aria-label="Happening this week" className="pv-wrap pv-section">
      <div className="mb-4">
        <span className="pv-pill bg-[var(--mi-saffron-soft)] text-[var(--mi-saffron-text)]">Next 7 days</span>
        <h2 className="pv-h2 mt-2 text-[var(--mi-ink)]">Happening This Week</h2>
        <p className="mt-1 text-sm text-[var(--mi-muted)]">
          {total} {total === 1 ? "event" : "events"} on this week · {windowLabel}
        </p>
      </div>
      {total === 0 ? (
        <p className="text-sm text-[var(--mi-muted)]">Nothing on this week — check the directory for what is coming up next.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {events.map((ev) => (
              <EvCard key={ev.event_id} ev={ev} today={today} onSelectEvent={onSelectEvent} />
            ))}
          </div>
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                data-testid="week-prev"
                disabled={!hasPrev}
                onClick={onPrev}
                className="rounded-full border border-[var(--mi-events-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--mi-ink)] transition-colors hover:border-[var(--mi-ink)] disabled:cursor-default disabled:opacity-40 cursor-pointer"
              >
                ← Prev
              </button>
              <span data-testid="week-page" className="text-xs font-bold text-[var(--mi-muted)]">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                data-testid="week-next"
                disabled={!hasNext}
                onClick={onNext}
                className="rounded-full border border-[var(--mi-events-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--mi-ink)] transition-colors hover:border-[var(--mi-ink)] disabled:cursor-default disabled:opacity-40 cursor-pointer"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
