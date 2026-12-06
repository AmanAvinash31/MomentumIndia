/**
 * Women's lane — the 60 women's & girls' events (gender Women; the
 * import maps Girls -> Women). Upcoming first, with a "show all"
 * toggle. Cards are the shared <EvCard> (preview's .ev card), the
 * same card as This Week and the Directory.
 */
import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { type DirectoryPageEvent } from "./events-types";
import { EvCard } from "./events-ev-card";

interface WomensLaneProps {
  events: DirectoryPageEvent[];
  today: string;
  onSelectEvent: (event: DirectoryPageEvent) => void;
}

export function EventsWomensLane({ events, today, onSelectEvent }: WomensLaneProps) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? events : events.slice(0, 8);
  return (
    <section aria-label="Women's and girls' events" className="pv-wrap pv-section">
      <div className="mb-4">
        <span className="pv-kicker text-[var(--mi-saffron-text)]">Women &amp; Girls</span>
        <h2 className="pv-h2 mt-2 text-[var(--mi-ink)]">
          Women&apos;s Sport Lane
        </h2>
        <p className="mt-1 text-sm text-[var(--mi-muted)]">
          {events.length} women-only and girls-only events sit in the verified directory — here are the next and most recent of them, each cross-verified or confirmed.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {shown.map((ev) => (
          <EvCard key={ev.event_id} ev={ev} today={today} onSelectEvent={onSelectEvent} />
        ))}
      </div>
      {events.length > 8 && (
        <button
          onClick={() => setShowAll((v) => !v)}
          className="mt-4 inline-flex items-center gap-1.5 border-none bg-transparent p-0 text-sm font-bold text-[var(--mi-saffron-text)] hover:text-[var(--mi-saffron-text)] cursor-pointer"
          aria-expanded={showAll}
        >
          {showAll ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          {showAll ? "Show fewer" : `Show all ${events.length}`}
        </button>
      )}
    </section>
  );
}
