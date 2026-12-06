/**
 * IST first, venue time second (F1-6: "global start times").
 *
 * Every event preview lists the start time in IST prominently, plus the
 * venue-local time — the F1 pattern of a start-times table by city.
 *
 * HONEST DATA NOTE: no event in the 389-event directory carries a
 * published start time — the record has dates only (start_date /
 * end_date), no start-time or broadcaster field. The component takes an
 * optional `startTimeIst` ("HH:MM", 24h) and `venueTimeZone` (IANA) so
 * a published time renders the moment the data exists; for venues in
 * India the venue time is IST by definition, so it is shown as "(same)"
 * rather than converted. The one published time in use today is Syed
 * Modi (v-272) 9:00 AM IST, verified from the published schedule and
 * passed in by the detail page (same time the homepage countdown
 * uses) — every other event still reads "Not published". The preview's
 * LA 2028 ceremony times are not reproduced (LA 2028 is not in the
 * directory at all).
 */
import { eventDateLine } from "./events-directory";
import type { DirectoryPageEvent } from "./events-types";

type EventLike = Pick<
  DirectoryPageEvent,
  "start_date" | "end_date" | "date_status" | "date_precision" | "event_status" | "city" | "state_or_union_territory" | "country"
>;

/** "09:00" -> "9:00 AM"; "19:30" -> "7:30 PM". Null when unparseable. */
export function formatTime12h(hhmm: string | null | undefined): string | null {
  if (!hhmm) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(min).padStart(2, "0")} ${suffix}`;
}

/**
 * Convert an IST wall-clock time on `dateIso` into the venue's timezone.
 * IST is UTC+5:30 with no DST, so the instant is plain arithmetic; the
 * venue rendering uses Intl so DST at the venue is honoured.
 */
export function istToVenueTime(dateIso: string, startTimeIst: string, venueTimeZone: string): string | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(startTimeIst.trim());
  if (!m || !dateIso) return null;
  const [y, mo, d] = dateIso.split("-").map(Number);
  const utcMs = Date.UTC(y, mo - 1, d, Number(m[1]), Number(m[2])) - (5 * 60 + 30) * 60 * 1000;
  try {
    const parts = new Intl.DateTimeFormat("en-IN", {
      timeZone: venueTimeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(utcMs));
    return parts.replace(/\s+/g, " ").trim();
  } catch {
    return null;
  }
}

interface EventStartTimesProps {
  ev: EventLike;
  today: string;
  /** Published start time in IST ("HH:MM", 24h). Absent for every directory event today. */
  startTimeIst?: string | null;
  /** IANA venue timezone, when the venue is outside India. Absent for every directory event today. */
  venueTimeZone?: string | null;
  /** Short venue-zone label (e.g. "PT") shown beside the venue time when it differs from IST. */
  venueTimeLabel?: string | null;
  /** Compact one-line rendering for cards / previews. */
  variant?: "full" | "compact";
}

/**
 * Start block: the date line, then IST prominently with the venue-local
 * time beside it. Without a published start time both columns say so.
 */
export function EventStartTimes({ ev, today, startTimeIst, venueTimeZone, venueTimeLabel, variant = "full" }: EventStartTimesProps) {
  const ist = formatTime12h(startTimeIst);
  const inIndia = (ev.country ?? "India") === "India";
  const venueTime = ist
    ? inIndia
      ? ist
      : venueTimeZone
        ? ev.start_date
          ? istToVenueTime(ev.start_date, startTimeIst as string, venueTimeZone)
          : null
        : null
    : null;
  const venueNote = ist && inIndia ? "(same)" : ist && venueTimeLabel ? venueTimeLabel : "";

  if (variant === "compact") {
    return (
      <p className="text-xs leading-snug text-[var(--mi-muted)]">
        {ist ? (
          <>
            Starts {ist} IST{venueTime && venueTime !== ist ? ` · ${venueTime} local` : venueTime === ist ? " · same local time" : ""}
          </>
        ) : (
          <>Start time not published · IST first, venue time second once published</>
        )}
      </p>
    );
  }

  return (
    <div>
      <p className="text-base font-bold">{eventDateLine(ev, today)}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] p-4">
          <p className="text-xs font-black uppercase tracking-[0.12em] text-[var(--mi-muted)]">IST</p>
          <p className="mt-1 text-xl font-bold">{ist ? `${ist} IST` : "Not published"}</p>
          <p className="mt-1 text-sm text-[var(--mi-muted)]">
            {ist ? "Start time, Indian Standard Time." : "No start time has been published for this event yet."}
          </p>
        </div>
        <div className="rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] p-4">
          <p className="text-xs font-black uppercase tracking-[0.12em] text-[var(--mi-muted)]">
            Venue time · {ev.city}
          </p>
          <p className="mt-1 text-xl font-bold">
            {venueTime ? `${venueTime}${venueNote ? ` ${venueNote}` : ""}` : "Not published"}
          </p>
          <p className="mt-1 text-sm text-[var(--mi-muted)]">
            {venueTime
              ? inIndia
                ? "Venue time is IST — the venue is in India."
                : `Local time at the venue${venueTimeLabel ? ` (${venueTimeLabel})` : ""}.`
              : "No start time has been published for this event yet."}
          </p>
        </div>
      </div>
    </div>
  );
}
