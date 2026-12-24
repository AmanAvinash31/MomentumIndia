/**
 * "Follow India" carousel (FIFA-2: "Follow the tournament" fixture carousel).
 *
 * The directory's front door on /events, above the directory: one card
 * per upcoming event from the REAL 389-event verified directory, driven
 * by the visitor's current date — never a hardcoded list. Ongoing events
 * first, then soonest to start (the site's "Upcoming first" rule), via
 * sortUpcomingFirst; TBA events are excluded (no fixed start date).
 * Each card shows sport, event name, dates, city/state, venue, status,
 * and links to its event page (/events/:id). Prev/Next scroll the strip
 * by one card; the strip is a native horizontal scroller (swipeable),
 * so it works on touch without any carousel library.
 *
 * The preview's five cards are reproduced by the real data, not copied:
 * Syed Modi (v-272, 24–29 Nov 2026 Lucknow), Tata Steel World 25K
 * (v-314, 20 Dec 2026 Kolkata) and India Open 2027 (v-345, 2–7 Feb 2027
 * New Delhi) are upcoming from 22 Nov 2026; National Squash
 * Championships (v-266, 16–22 Nov 2026 Mumbai) is on now. The preview's
 * fifth card, Ranji Trophy "under way", is NOT reproduced: v-001 ran
 * 15 Oct 2025 – 28 Feb 2026, so from the visitor's date it is completed,
 * and a completed event does not belong in an upcoming carousel.
 */
import { useRef } from "react";
import { Link } from "wouter";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DirectoryPageEvent } from "./events-types";
import { sortUpcomingFirst, liveStatus, eventCanonicalPath } from "@shared/events-directory";
import { countdownLabel, eventDateLine } from "./events-directory";
import { EventStartTimes } from "./event-start-times";

interface FollowIndiaCarouselProps {
  events: DirectoryPageEvent[];
  today: string;
}

const CARD_WIDTH_PX = 300;

export function FollowIndiaCarousel({ events, today }: FollowIndiaCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  // Ongoing + upcoming only, "Upcoming first" order, from the directory.
  const cards = sortUpcomingFirst(
    events.filter((e) => {
      const s = liveStatus(e, today);
      return s === "ongoing" || s === "upcoming";
    }),
    today,
  );

  const scrollByCard = (dir: 1 | -1) => {
    trackRef.current?.scrollBy({ left: dir * CARD_WIDTH_PX, behavior: "smooth" });
  };

  return (
    <section aria-label="Follow India — upcoming events" data-testid="follow-india-carousel" className="pv-wrap pv-section">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="pv-kicker text-[#e8640c]">Follow India</span>
          <h2 className="pv-h2 mt-1 text-[#0f1c2c]">Follow India</h2>
          <p className="mt-1 text-sm text-[#54687e]">
            The directory&apos;s front door — every upcoming event, one card at a time.{" "}
            {cards.length > 0 && `${cards.length} upcoming ${cards.length === 1 ? "event" : "events"}.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            data-testid="follow-carousel-prev"
            aria-label="Previous events"
            className="grid h-10 w-10 place-items-center rounded-full border border-[#d8dfe8] bg-white text-[#0f1c2c] transition-colors hover:border-[#e8640c] cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            data-testid="follow-carousel-next"
            aria-label="Next events"
            className="grid h-10 w-10 place-items-center rounded-full border border-[#d8dfe8] bg-white text-[#0f1c2c] transition-colors hover:border-[#e8640c] cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {cards.length === 0 ? (
        <div className="rounded-[14px] border border-[#d8dfe8] bg-white p-12 text-center">
          <p className="font-['Barlow_Condensed'] text-lg font-bold uppercase text-[#0f1c2c]">No upcoming events in the directory</p>
          <p className="mt-1 text-xs text-[#54687e]">Check back — new verified events are added as they are confirmed.</p>
        </div>
      ) : (
        <div
          ref={trackRef}
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0"
        >
          {cards.map((ev) => {
            const status = liveStatus(ev, today);
            return (
              <article
                key={ev.event_id}
                className="ev-card ev-card--follow w-[272px] min-w-[272px] snap-start sm:w-[300px] sm:min-w-[300px]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[var(--mi-events-surface-2)] px-2 py-0.5 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-[var(--mi-muted)]">
                    {ev.sport}
                  </span>
                  <span
                    className={`pv-pill ${
                      status === "ongoing"
                        ? "bg-[var(--mi-green-soft)] text-[var(--mi-green-text)]" /* v1.4.116 (contrast): --mi-green-ui on the soft green was 4.47:1; the text token is 5.90:1. */
                        : "bg-[var(--mi-blue-soft)] text-[var(--mi-blue)]"
                    }`}
                  >
                    {status === "ongoing" ? "On now" : "Upcoming"}
                  </span>
                  <span className="pv-pill bg-[var(--mi-navy)] text-white">{countdownLabel(ev, today)}</span>
                </div>
                <h3 className="pv-card-title text-[var(--mi-ink)]">{ev.event_name}</h3>
                <p className="text-sm font-bold text-[var(--mi-ink)]">{eventDateLine(ev, today)}</p>
                <p className="text-sm leading-snug text-[var(--mi-muted)]">
                  {ev.city}, {ev.state_or_union_territory}
                  {ev.venue ? ` · ${ev.venue}` : ""}
                </p>
                <EventStartTimes ev={ev} today={today} variant="compact" />
                <div className="mt-auto pt-1">
                  <Link
                    href={eventCanonicalPath(ev)}
                    className="pv-btn pv-btn-saffron block !px-3 !py-2.5 !text-sm text-center"
                  >
                    Event page →
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
