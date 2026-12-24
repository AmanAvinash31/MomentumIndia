/**
 * The preview's event card (.ev) — shared by This Week, Women's Lane and
 * the Directory so all three render the identical card (exact port).
 *
 * White, 1px --mi-events-line border, radius 14px, padding 16px, vertical flex,
 * gap 8px, 5px coloured lane left edge (saffron Follow / green
 * Participate). Tag row (grey sport tag + coloured level pill) on its
 * own line above the title; bold date line; muted city/venue and
 * organiser lines; grey fee box where a fee is published; verification
 * + status pills; navy countdown pill; saffron "Details →" or green
 * "Register →" action; pill-outline "↗ Share event".
 *
 * The card is a <div>, not a button: the old site port rendered it as a
 * `tap-target` button (display: inline-flex), which put the kicker and
 * the title on the same row and made them collide. Only the actions
 * are buttons.
 */
import { eventDateLine, levelPillClass, shareEvent, countdownLabel } from "./events-directory";
import type { DirectoryPageEvent } from "./events-types";
import { eventPlaceLabel, liveStatus } from "@shared/events-directory";
import { useEventResult } from "./event-results";

interface EvCardProps {
  ev: DirectoryPageEvent;
  today: string;
  onSelectEvent: (event: DirectoryPageEvent) => void;
}

export function EvCard({ ev, today, onSelectEvent }: EvCardProps) {
  const lane = ev.lane ?? "follow";
  const isParticipate = lane === "participate";
  const status = liveStatus(ev, today);
  const registerUrl = ev.register_url ?? null;
  const showRegister = isParticipate && !!registerUrl;
  // F1-3/F1-4: a completed event carries its verified Indian result on
  // the same card (Match Centre feed, matched by sport + event-name
  // keyword + date window — see event-results.ts). Empty when no
  // verified result exists for this event; the card then shows
  // date/venue only. Never invented.
  const results = useEventResult(ev, today);
  return (
    <article className={`ev-card ${isParticipate ? "ev-card--participate" : "ev-card--follow"}`}>
      {/* Tag row — own line, above the title (preview) */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-[var(--mi-events-surface-2)] px-2 py-0.5 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-[var(--mi-muted)]">
          {ev.sport}
        </span>
        <span className={`pv-pill ${levelPillClass(ev.competition_level)}`}>
          {ev.competition_level}
        </span>
      </div>

      <h3 className="pv-card-title text-[var(--mi-ink)]">{ev.event_name}</h3>

      <p className="text-sm font-bold text-[var(--mi-ink)]">
        {eventDateLine(ev, today)}
      </p>
      <p className="text-sm leading-snug text-[var(--mi-muted)]">
        {/* v4.0.6: placeholder state/city ("Multiple"/"TBC") is not a
            place — v-351 hub cards read "Lahore and Islamabad,
            Multiple". eventPlaceLabel drops placeholders, invents
            nothing; real city/state render exactly as before. */}
        {eventPlaceLabel(ev.city, ev.state_or_union_territory)}
        {ev.venue ? ` · ${ev.venue}` : ""}
      </p>
      {ev.organizer && (
        <p className="text-xs leading-snug text-[var(--mi-muted)]">Organiser: {ev.organizer}</p>
      )}

      {ev.price_or_registration_fee && (
        <p className="rounded-lg bg-[var(--mi-events-bg)] px-3 py-2 text-xs leading-snug text-[var(--mi-muted)]">
          Entry fee: {ev.price_or_registration_fee}
        </p>
      )}

      {status === "completed" && results.length > 0 && (
        <div className="rounded-lg bg-[var(--mi-green-soft)] px-3 py-2">
          <p className="text-[0.68rem] font-black uppercase tracking-[0.08em] text-[var(--mi-green-text)]">
            Verified result
          </p>
          {results.map((r, i) => (
            <p key={r.id ?? i} className="mt-1 text-xs font-bold leading-snug text-[var(--mi-ink)]">
              {r.headline}
              {r.score_text ? <span className="font-normal text-[var(--mi-muted)]"> — {r.score_text}</span> : null}
            </p>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {/* v1.4.116 (contrast): --mi-green-ui (#15803d) is 4.48:1 on the
            soft-green pill bg — just under 4.5. --mi-green-text (#0B6B3A)
            is 5.90:1 on the same bg, and is already the token the
            "Verified result" label uses on this bg. */}
        <span className="pv-pill bg-[var(--mi-green-soft)] text-[var(--mi-green-text)]">{ev.verification_status}</span>
        <span
          className={`pv-pill ${
            status === "ongoing"
              ? "bg-[var(--mi-green-soft)] text-[var(--mi-green-text)]"
              : status === "completed"
                ? "bg-[var(--mi-events-surface-2)] text-[var(--mi-muted)]"
                : "bg-[var(--mi-blue-soft)] text-[var(--mi-blue)]"
          }`}
        >
          {status === "ongoing" ? "On now" : status === "completed" ? "Completed" : status === "tba" ? "Dates TBA" : "Upcoming"}
        </span>
        <span className="pv-pill bg-[var(--mi-navy)] text-white">{countdownLabel(ev, today)}</span>
      </div>

      <div className="mt-auto flex items-center gap-2 pt-1">
        {showRegister ? (
          <a
            href={registerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="pv-btn pv-btn-green flex-1 !px-3 !py-2.5 !text-sm"
          >
            Register →
          </a>
        ) : (
          <button
            type="button"
            onClick={() => onSelectEvent(ev)}
            className="pv-btn pv-btn-saffron flex-1 !px-3 !py-2.5 !text-sm"
          >
            Details →
          </button>
        )}
        <button
          type="button"
          onClick={() => shareEvent(ev)}
          className="pv-pill border-[1.5px] border-[var(--mi-events-line)] bg-transparent !px-3 !py-2 !text-xs normal-case !tracking-normal text-[var(--mi-ink)] hover:border-[var(--mi-ink)]"
          aria-label={`Share ${ev.event_name}`}
        >
          ↗ Share event
        </button>
      </div>
    </article>
  );
}
