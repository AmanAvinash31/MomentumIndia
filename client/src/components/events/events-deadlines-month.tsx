/**
 * Registration deadlines this month — the simplified replacement for
 * the old "Registrations closing soon" cards + month-grid calendar
 * (v1.3.50 update, ported from the approved preview).
 *
 * One compact section after the Participate list: a single sorted
 * list of every going-eligible (open) entry whose effective deadline
 * falls in the visitor's current month — soonest first (deadline,
 * then name). No month grid: only 3 of November's 30 days had a
 * deadline, so the list says the same thing with far less space.
 * Each row is date, event, days-left, published fee, and a Register
 * button only where the server's verified register_url exists — never
 * invented; entries without one say so, exactly like the Participate
 * list. The effective deadline is the override-corrected one (the two
 * chess nationals close 22 Nov, not the dataset's null / 15 Nov
 * early-bird date). The month is the visitor's current month, so it
 * rolls with the date. Open entries with no published deadline never
 * appear in the list; the note underneath says how many that is.
 *
 * Empty state is honest, like the hero's "Nothing on right now":
 * the section always renders, and says so when the month has no
 * deadlines.
 */
import { useMemo } from "react";
import { MapPin } from "lucide-react";
import { type DirectoryPageEvent } from "./events-types";
import {
  currentMonthDeadlines,
  daysUntilDeadline,
  effectiveDeadlineOf,
} from "@shared/events-directory";

function daysLeftLabel(days: number): string {
  if (days === 0) return "Closes today";
  if (days === 1) return "Closes tomorrow";
  return `Closes in ${days} days`;
}

interface DeadlinesMonthProps {
  events: DirectoryPageEvent[];
  today: string;
  onSelectEvent: (event: DirectoryPageEvent) => void;
}

export function EventsDeadlinesMonth({ events, today, onSelectEvent }: DeadlinesMonthProps) {
  const deadlines = useMemo(() => currentMonthDeadlines(events, today), [events, today]);
  const monthShort = deadlines.monthName.slice(0, 3);

  return (
    <section
      id="registration-deadlines"
      aria-label="Registration deadlines this month"
      className="pv-wrap pv-section scroll-mt-32"
    >
      <div className="mb-4">
        <span className="pv-pill bg-[var(--mi-saffron-soft)] text-[var(--mi-saffron-text)]">Registration deadlines</span>
        <h2 className="pv-h2 mt-2 text-[var(--mi-ink)]">Registration deadlines this month</h2>
        <p className="mt-1 text-sm text-[var(--mi-muted)]">
          {deadlines.rows.length === 0
            ? `No registration deadlines in ${deadlines.monthName} ${deadlines.year}.`
            : `${deadlines.rows.length} ${deadlines.rows.length === 1 ? "entry closes" : "entries close"} in ${deadlines.monthName} ${deadlines.year} · soonest first`}
        </p>
      </div>

      {deadlines.rows.length > 0 && (
        <ul className="space-y-2.5">
          {deadlines.rows.map(({ day, event: ev }) => {
            const deadline = effectiveDeadlineOf(ev)!;
            const daysLeft = daysUntilDeadline(deadline, today);
            const fee = ev.price_or_registration_fee || "Not published";
            return (
              <li
                key={ev.event_id}
                className="flex flex-col gap-3 rounded-[14px] border border-[var(--mi-events-line)] bg-white p-4 sm:flex-row sm:items-center sm:gap-4"
              >
                {/* Date badge */}
                <div className="flex shrink-0 items-baseline gap-1.5 sm:w-[58px] sm:flex-col sm:items-center sm:gap-0">
                  <span className="font-['Barlow_Condensed'] text-[1.7rem] font-bold leading-none text-[var(--mi-saffron-text)]">
                    {day}
                  </span>
                  <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--mi-muted)]">{monthShort}</span>
                </div>

                {/* Name + meta + days-left */}
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    className="cursor-pointer bg-transparent p-0 text-left font-['Barlow_Condensed'] text-[1.35rem] font-semibold leading-[1.08] text-[var(--mi-ink)] hover:text-[var(--mi-saffron-text)] border-none"
                  >
                    {ev.event_name}
                  </button>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[var(--mi-muted)]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--mi-saffron-text)]" />
                    {ev.city}, {ev.state_or_union_territory} · {ev.sport}
                  </p>
                  <p className="mt-1.5">
                    <span className="pv-pill bg-[var(--mi-saffron-soft)] text-[var(--mi-saffron-text)]">{daysLeftLabel(daysLeft)}</span>
                  </p>
                </div>

                {/* Fee + Register */}
                <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 sm:flex-col sm:items-end sm:gap-1">
                  <span className="text-xs text-[var(--mi-muted)]">
                    Entry fee: <span className="font-bold text-[var(--mi-ink)]">{fee}</span>
                  </span>
                  {ev.register_url ? (
                    <a
                      href={ev.register_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pv-btn pv-btn-green whitespace-nowrap !rounded-[11px] !px-4 !py-2 !text-sm"
                    >
                      Register →
                    </a>
                  ) : (
                    <span className="text-xs font-bold text-[var(--mi-muted)]">No registration page published</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {deadlines.openTotal > 0 && (
        <p className="mt-3 text-sm text-[var(--mi-muted)]">
          {deadlines.noDeadlineCount} of the {deadlines.openTotal} open{" "}
          {deadlines.openTotal === 1 ? "entry has" : "entries have"} no published deadline, so{" "}
          {deadlines.noDeadlineCount === 1 ? "it doesn't" : "they don't"} appear here.
        </p>
      )}
    </section>
  );
}
