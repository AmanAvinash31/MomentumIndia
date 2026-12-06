import React, { useRef } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { type SportingEvent, CATEGORY_COLORS } from "./events-types";
import { EventCounters } from "./event-counters";
import { MapPin, ExternalLink, ShieldCheck, Trophy, Users, Award, Building, CalendarDays, Ticket, Wallet } from "lucide-react";
import { eventDateLine } from "./events-directory";
import { liveStatus } from "@shared/events-directory";
import { sportImage, IMG } from "@/data";
import { hubEventSportImage } from "@/components/events/events-hub-model";
import { dedupeOrganiser, formatRefreshDate, sourceLabel } from "./event-modal-helpers";

interface EventModalProps {
  /** A SportingEvent; a directory event also carries live_status (v1.3.46),
   * which the modal shows instead of the stored 7 Nov snapshot. */
  event: (SportingEvent & { live_status?: string }) | null;
  open: boolean;
  onClose: () => void;
}

/* ---------- day timeline helpers (v1.4.10) ----------
 * All dates are plain YYYY-MM-DD, parsed as LOCAL dates (never via
 * `new Date("2026-11-12")`, which parses as UTC and shifts the day in
 * IST). "Today" is the visitor's current local date, so the day number
 * rolls over live exactly like the rest of the dashboard. */

/** Place display (v1.4.128): the import scripts write the DB placeholders
 * "Multiple" (multi-venue leagues, foreign-venue events with no Indian
 * state) and "TBC" (one unpublished city) into live API rows, while the
 * seed JSONs carry null for the same events. Same rule as `toHubPlace` in
 * events-hub-model.ts — those are not places, so the modal shows
 * "Not published", matching the hub cards. */
function hubPlace(value: string | null | undefined): string {
  const v = (value ?? "").trim();
  if (v === "" || v === "Multiple" || v === "TBC") return "Not published";
  return v;
}

type DayParts = { y: number; m: number; d: number };
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseDay(s: string | null | undefined): DayParts | null {
  if (!s) return null;
  const p = s.split("-");
  if (p.length < 3) return null;
  const y = Number(p[0]);
  const m = Number(p[1]);
  const d = Number(p[2]);
  if (!y || !m || !d) return null;
  return { y, m, d };
}
const dayTime = (p: DayParts) => new Date(p.y, p.m - 1, p.d).getTime();

/** "2026-12-03" -> "3 Dec 2026"; null when nothing was published. */
function formatDeadlineDate(s: string | null | undefined): string | null {
  const p = parseDay(s);
  if (!p) return null;
  return `${p.d} ${MONTHS_SHORT[p.m - 1]} ${p.y}`;
}

/** One cell per day; past days done, today highlighted, final day marked.
 * Only used for events up to 14 days long — longer events get the compact
 * bar below instead, so the panel never draws dozens of cells. */
const MAX_CELL_DAYS = 14;

export function EventModal({ event, open, onClose }: EventModalProps) {
  // v1.4.23: focus moves to the Close button when the panel opens
  // (preview change 3). The ref must sit above the early return so
  // the hook order never changes between renders.
  const closeRef = useRef<HTMLButtonElement>(null);

  if (!event) return null;

  // Live status when the event came from the directory (computed from
  // today's date); otherwise the stored status.
  const statusLabel = event.live_status
    ? { upcoming: "Upcoming", ongoing: "On now", completed: "Completed", tba: "Date TBA", postponed: "Postponed", cancelled: "Cancelled" }[event.live_status] ?? event.event_status
    : event.event_status;

  let sources: string[] = [];
  try {
    sources = JSON.parse(event.source_urls || "[]");
  } catch {}

  const catColor = CATEGORY_COLORS[event.sport_category] || CATEGORY_COLORS.Default;
  // v1.4.21: a TBA event never shows a bare proposed window as if it
  // were fixed, and never gets a day-countdown timeline for it — the
  // date line is the shared eventDateLine rule (v-347: "Proposed
  // 10 – 30 Mar 2027"; a TBA event with no real window: "Dates TBA").
  // liveStatus is recomputed on the visitor's local date, the same
  // convention as the timeline math below.
  const _today = new Date();
  const _todayIso = `${_today.getFullYear()}-${String(_today.getMonth() + 1).padStart(2, "0")}-${String(_today.getDate()).padStart(2, "0")}`;
  const isTba = liveStatus(event, _todayIso) === "tba";
  const readableDates = eventDateLine(event, _todayIso);
  // Effective registration deadline: the researched override's corrected
  // deadline wins over the dataset's own (the directory carries it as
  // effective_registration_deadline; a bare SportingEvent has only the
  // dataset deadline). Prize money has no field in the data model, so
  // the modal says "Not published" for it — never an invented figure.
  const effectiveDeadline =
    (event as { effective_registration_deadline?: string | null })
      .effective_registration_deadline ?? event.registration_deadline ?? null;
  const deadlineLabel = formatDeadlineDate(effectiveDeadline) ?? "Not published";
  const registerUrl =
    (event as { register_url?: string | null }).register_url ??
    event.registration_url ??
    null;
  // v1.4.23: "Ice Hockey" now resolves to the real ice-hockey photo
  // (/img/ice-hockey.webp, All-Pro Reels / Wikimedia Commons) instead
  // of the field-hockey /img/hockey.webp — see sportImage in data/index.ts.
  // v1.4.130: the hero is this event's own hub photo — the same
  // deterministic per-event image the hub card shows (hubEventSportImage
  // on the event id), so card and modal never disagree. The old
  // sportImage stays only as the fallback for a sport with no hub image
  // (no directory sport — the hub map covers all 82).
  const heroImg =
    hubEventSportImage(event.sport, event.event_id) ?? sportImage(event.sport);
  // Photo credit (v1.4.23): one small line in the footer, naming the
  // photographer — only when the hero actually is that photo. Other
  // sports' photos carry no per-photo credit, as before.
  const photoCredit = heroImg === IMG.iceHockey
    ? "Photo: All-Pro Reels / Wikimedia Commons (CC BY-SA 2.0)"
    : "";

  // --- timeline math (visitor's current local date; never hardcoded) ---
  let start = parseDay(event.start_date);
  let end = parseDay(event.end_date);
  if (start && end && dayTime(end) < dayTime(start)) end = start;
  const totalDays = start ? Math.round((dayTime(end ?? start) - dayTime(start)) / DAY_MS) + 1 : 0;
  const now = new Date();
  const todayTime = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  // 0-based index of today inside the range; < 0 = not started, >= totalDays = over.
  const todayIdx = start ? Math.floor((todayTime - dayTime(start)) / DAY_MS) : -1;
  const phase: "upcoming" | "ongoing" | "completed" = !start || todayIdx < 0
    ? "upcoming"
    : todayIdx >= totalDays
      ? "completed"
      : "ongoing";
  const dayNumber = phase === "ongoing" ? todayIdx + 1 : phase === "completed" ? totalDays : 0;
  const progressPct = totalDays === 0 ? 0 : phase === "completed" ? 100 : phase === "upcoming" ? 0 : (dayNumber / totalDays) * 100;
  const phaseWord = phase === "ongoing" ? "On now" : phase === "completed" ? "Concluded" : "Not started";
  const dayTimes: number[] = start && totalDays <= MAX_CELL_DAYS
    ? Array.from({ length: totalDays }, (_, i) => dayTime(start as DayParts) + i * DAY_MS)
    : [];

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      {/* v1.4.23 fix round (smoke D2): the panel cap is the preview's
          max-height:min(92vh,880px) (was 90vh), and at phone widths
          (<=480px) it is the preview's full-viewport rule
          (max-height:100dvh, square corners — the preview's phone
          full-bleed rule, which the first port had not re-implemented).
          At 390px the 90vh cap left a 42px gap top and bottom and the
          body was 40px tall; the dialog is now full-viewport there. */}
      <DialogContent
        overlayClassName="z-[2000]"
        closeClassName="flex items-center gap-1.5 rounded-full border-2 border-[#e8a83e] bg-[#172334] px-3.5 py-2 text-sm font-extrabold text-white opacity-100 shadow-md hover:bg-[#1b2a41]"
        closeLabel="Close"
        closeRef={closeRef}
        onOpenAutoFocus={(e) => {
          // v1.4.23 (preview change 3): focus lands on the large Close
          // button when the panel opens. Esc / tap-outside to close and
          // the z-[2000] stacking are unchanged — Radix supplies the
          // first two, and the live panel already sat above the header.
          e.preventDefault();
          closeRef.current?.focus();
        }}
        className="z-[2000] flex max-h-[min(92vh,880px)] max-w-2xl flex-col gap-0 overflow-hidden bg-[#121b29] text-[#f4f7fb] border border-[#29384b] shadow-2xl p-0 rounded-2xl [@media(max-height:520px)]:max-h-[96vh] [@media(max-width:480px)]:max-h-[100dvh] [@media(max-width:480px)]:rounded-none"
        data-theme="light"
        data-testid="hub-event-modal"
      >
        {/* v1.4.23 (preview changes 1–2, 4): the hero photo is shown
            WHOLE, never cropped — foreground photo object-contain over
            a blurred copy of the same photo on a dark stage (the
            v1.4.22 featured-card treatment). The old object-cover frame
            showed only 46.4% of the photo's height at 1440. The title
            and chips moved out of the photo into a dark-navy band
            below it, so no text ever covers a face and the photo needs
            no dark gradient over the action. Below 520px viewport
            height the tall hero is replaced by a small whole-photo
            thumb beside the title (the 844×390 finding: the live body
            was a 40px sliver) — the stage hides and the thumb shows. */}
        <div className="relative shrink-0 overflow-hidden bg-[#0b1019] [@media(max-height:520px)]:hidden">
          <img
            src={heroImg}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-md"
          />
          <img
            src={heroImg}
            alt={event.event_name}
            className="relative h-[clamp(150px,32vh,300px)] w-full bg-transparent object-contain"
          />
        </div>
        <div className="shrink-0 bg-[#0b1019] px-5 py-4 sm:px-6 sm:py-[18px] [@media(max-height:520px)]:grid [@media(max-height:520px)]:grid-cols-[112px_1fr] [@media(max-height:520px)]:items-center [@media(max-height:520px)]:gap-x-3 [@media(max-height:520px)]:px-4 [@media(max-height:520px)]:py-3">
          <div className="hidden h-[76px] w-[112px] shrink-0 overflow-hidden rounded-lg bg-[#0b1019] [@media(max-height:520px)]:block">
            <img
              src={heroImg}
              alt={event.event_name}
              className="h-full w-full bg-transparent object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full text-[#171717] border-none"
                style={{ backgroundColor: catColor }}
              >
                {event.sport}
              </span>
              <span className="text-xs font-medium uppercase px-2.5 py-1 rounded-full bg-[#1b2a41] text-white border-none">
                {event.competition_level}
              </span>
              <span className="text-xs font-semibold uppercase px-2.5 py-1 rounded-full bg-[#0f2e24] text-[#7fe3bb] flex items-center gap-1 border-none">
                <ShieldCheck className="h-3.5 w-3.5" />
                {event.verification_status}
              </span>
              <span className="text-xs font-semibold uppercase px-2.5 py-1 rounded-full bg-[#3a2f18] text-[#ffd38a] border-none">
                {statusLabel}
              </span>
            </div>

            {/* v1.4.23 fix round (smoke D3): on short viewports the compact
                hero puts this title beside the thumb, under the absolute
                Close pill — the title keeps 120px clear of the pill (pill
                left edge is 112px from the dialog's right edge, title
                padding is 16px, so 120px leaves a ~24px gap, the
                preview's 31px). The site display font renders this title
                ~31px wider than the preview's, so without the padding the
                "0" of "Final 20" sat half under the pill. The text itself
                is not shrunk — it wraps to a second line instead. The
                sizes are arbitrary values (24px / 30px — exactly text-2xl
                / text-3xl at the 16px root) rather than the named sizes:
                the named sizes also set a line-height, and sm:text-3xl's
                36px line-height beat the base leading-[1.2] inside the
                max-height media query, so the 17px compact title sat on
                a 36px line and cost the body 16px in landscape (D2).
                leading-[1.2] is the preview h2's line-height. */}
            <DialogTitle className="font-display text-[24px] sm:text-[30px] font-extrabold tracking-tight leading-[1.2] mt-2.5 text-white [@media(max-height:520px)]:text-[17px] [@media(max-height:520px)]:mt-1.5 [@media(max-height:520px)]:pr-[120px]">
              {event.event_name}
            </DialogTitle>

            {event.official_event_name && event.official_event_name !== event.event_name && (
              <DialogDescription className="text-sm font-medium text-white/85 mt-1">
                Official: {event.official_event_name}
              </DialogDescription>
            )}

            <p className="mt-2 text-[13.5px] text-[#9aaabd] [@media(max-height:520px)]:mt-1 [@media(max-height:520px)]:text-xs">
              {event.event_id} · {event.sport} · {event.competition_level} · {readableDates}
            </p>
          </div>
        </div>
        <div className="tricolour h-1.5 w-full shrink-0" aria-hidden="true" />

        {/* Scrollable body: the panel is a flex column (fixed hero above,
            fixed Follow footer below) so long content scrolls inside the
            panel instead of running past the viewport. min-h-0 lets the
            body shrink below its content height; min-w-0 stops the
            unbreakable source URLs from blowing the panel wider than the
            viewport (the old grid layout let them push the whole panel to
            ~1016px inside a 672px box — 674px cut off at 390px). */}
        {/* v1.4.23 fix round (smoke D2): below 520px viewport height the
            body gaps are 14px, the preview's landscape tiles margin —
            space-y-5 (20px) pushed the first fact tile 6px further down
            the 95px-tall landscape body. */}
        <div className="min-h-0 min-w-0 flex-1 space-y-5 overflow-y-auto border-none px-5 py-5 sm:px-7 [@media(max-height:520px)]:px-4 [@media(max-height:520px)]:py-3.5 [@media(max-height:520px)]:space-y-3.5">
          {/* Day timeline — suppressed for TBA events (v1.4.21): the
              proposed window is not a fixed schedule, so no day cells
              or "Day 0 of N" progress bar for it; the Schedule header
              carries the "Proposed …" / "Dates TBA" label instead. */}
          {!isTba && start && totalDays > 0 ? (
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs text-[#9aaabd] uppercase font-bold tracking-wider">Schedule</p>
                <p className="text-xs text-[#9aaabd]">{readableDates}</p>
              </div>

              {dayTimes.length > 0 ? (
                <>
                  <div className="mt-2.5 flex gap-1.5">
                    {dayTimes.map((t) => {
                      const d = new Date(t);
                      const isToday = t === todayTime;
                      const isDone = t < todayTime;
                      const isFinal = t === dayTimes[dayTimes.length - 1] && totalDays > 1;
                      return (
                        <div
                          key={t}
                          className={
                            "min-w-0 flex-1 rounded-lg px-1 py-2 text-center " +
                            (isToday
                              ? "bg-[#e8a83e] text-[#171717] shadow"
                              : isDone
                                ? "bg-[#1b2a41] text-[#9aaabd]"
                                : "bg-[#172334] text-white")
                          }
                        >
                          <p className="text-[10px] font-bold uppercase tracking-wide">{WEEKDAYS[d.getDay()]}</p>
                          <p className="text-sm font-bold leading-tight">{d.getDate()}</p>
                          <p className="text-[9px] font-bold uppercase tracking-wide leading-tight h-3">
                            {isToday ? "Today" : isFinal ? "Final" : isDone ? "✓" : " "}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3">
                    <div className="h-1.5 w-full rounded-full bg-[#1b2a41] overflow-hidden">
                      <div className="h-full rounded-full bg-[#e8a83e]" style={{ width: `${progressPct}%` }} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs">
                      <span className="font-bold text-white">Day {dayNumber} of {totalDays}</span>
                      <span className="text-[#9aaabd]">{phaseWord}</span>
                    </div>
                  </div>
                </>
              ) : (
                /* Long event: compact progress bar with start / today / end
                   markers instead of one cell per day. */
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">Day {dayNumber} of {totalDays}</span>
                    <span className="text-[#9aaabd]">{phaseWord}</span>
                  </div>
                  <div className="relative mt-2 h-2 w-full rounded-full bg-[#1b2a41]">
                    <div className="absolute inset-y-0 left-0 rounded-full bg-[#e8a83e]" style={{ width: `${progressPct}%` }} />
                    {phase === "ongoing" && (
                      <span
                        className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#e8a83e] shadow"
                        style={{ left: `${progressPct}%` }}
                      />
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#9aaabd]">
                    <span>{start ? `${start.d} ${MONTHS_SHORT[start.m - 1]} · start` : ""}</span>
                    <span>{phase === "ongoing" ? "Today" : phase === "upcoming" ? "Not started" : "Concluded"}</span>
                    <span>{end ? `${end.d} ${MONTHS_SHORT[end.m - 1]} · end` : ""}</span>
                  </div>
                </div>
              )}
            </div>
          ) : isTba ? (
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs text-[#9aaabd] uppercase font-bold tracking-wider">Schedule</p>
                <p className="text-xs font-bold text-white">{readableDates}</p>
              </div>
              <p className="mt-2 text-sm text-[#9aaabd]">Dates to be announced.</p>
            </div>
          ) : (
            <p className="text-sm text-[#9aaabd]">Dates to be announced.</p>
          )}

          {/* Key facts: four tiles (replaces the old wall of label rows).
              Same data, same values — only the presentation changed. */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#172334] p-3.5 border-none">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#e8a83e] shrink-0" />
                <p className="text-[10px] font-bold text-[#9aaabd] uppercase tracking-wider">Host city</p>
              </div>
              <p className="font-semibold text-sm text-white mt-1.5">{hubPlace(event.city)}, {hubPlace(event.state_or_union_territory)}</p>
              <p className="text-xs text-[#9aaabd]">{event.venue || "Venue TBA"}</p>
            </div>

            <div className="rounded-xl bg-[#172334] p-3.5 border-none">
              <div className="flex items-center gap-1.5">
                <Award className="h-4 w-4 text-[#e8a83e] shrink-0" />
                <p className="text-[10px] font-bold text-[#9aaabd] uppercase tracking-wider">Format</p>
              </div>
              <p className="font-semibold text-sm text-white mt-1.5">{event.discipline || event.sport}</p>
              <p className="text-xs text-[#9aaabd]">{event.sport_category}{event.para_sport === 1 ? " · Para-Sport" : ""}</p>
            </div>

            <div className="rounded-xl bg-[#172334] p-3.5 border-none">
              <div className="flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#e8a83e] shrink-0" />
                <p className="text-[10px] font-bold text-[#9aaabd] uppercase tracking-wider">Who can play</p>
              </div>
              <p className="font-semibold text-sm text-white mt-1.5">{event.age_category || "Open"}</p>
              <p className="text-xs text-[#9aaabd]">{event.gender_category || "Men & Women"}</p>
            </div>

            <div className="rounded-xl bg-[#172334] p-3.5 border-none">
              <div className="flex items-center gap-1.5">
                <Trophy className="h-4 w-4 text-[#e8a83e] shrink-0" />
                <p className="text-[10px] font-bold text-[#9aaabd] uppercase tracking-wider">Participants</p>
              </div>
              <p className="font-semibold text-sm text-white mt-1.5">
                {event.expected_participants ? `${event.expected_participants.toLocaleString()}+` : "TBA"}
              </p>
              <p className="text-xs text-[#9aaabd]">Expected participants</p>
            </div>
          </div>

          {/* Registration & entry (v1.4.128): the fields the old modal
              lacked. Every value is the inventory's own or "Not
              published" — the entry fee is published-only, the deadline
              is the effective (override-corrected) deadline, prize money
              has no field in the data model, and tickets are the entry
              link when the inventory carries one. Nothing is invented. */}
          <div>
            <p className="text-xs text-[#9aaabd] uppercase font-bold tracking-wider">Registration &amp; entry</p>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#172334] p-3.5 border-none">
                <div className="flex items-center gap-1.5">
                  <Wallet className="h-4 w-4 text-[#e8a83e] shrink-0" />
                  <p className="text-[10px] font-bold text-[#9aaabd] uppercase tracking-wider">Entry fee</p>
                </div>
                <p className="font-semibold text-sm text-white mt-1.5">
                  {event.price_or_registration_fee || "Not published"}
                </p>
              </div>

              <div className="rounded-xl bg-[#172334] p-3.5 border-none">
                <div className="flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4 text-[#e8a83e] shrink-0" />
                  <p className="text-[10px] font-bold text-[#9aaabd] uppercase tracking-wider">Registration deadline</p>
                </div>
                <p className="font-semibold text-sm text-white mt-1.5">{deadlineLabel}</p>
              </div>

              <div className="rounded-xl bg-[#172334] p-3.5 border-none">
                <div className="flex items-center gap-1.5">
                  <Trophy className="h-4 w-4 text-[#e8a83e] shrink-0" />
                  <p className="text-[10px] font-bold text-[#9aaabd] uppercase tracking-wider">Prize money</p>
                </div>
                <p className="font-semibold text-sm text-white mt-1.5">Not published</p>
              </div>

              <div className="rounded-xl bg-[#172334] p-3.5 border-none">
                <div className="flex items-center gap-1.5">
                  <Ticket className="h-4 w-4 text-[#e8a83e] shrink-0" />
                  <p className="text-[10px] font-bold text-[#9aaabd] uppercase tracking-wider">Tickets</p>
                </div>
                <p className="font-semibold text-sm text-white mt-1.5">
                  {registerUrl ? (
                    <a
                      href={registerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#e8a83e] hover:text-[#ffd38a] underline underline-offset-2"
                    >
                      Entry link ↗
                    </a>
                  ) : (
                    "Not published"
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Organiser, shown once (v1.4.23, preview change 5): the live
              line duplicated the federation — "…(IHAI) · …(IHAI)".
              dedupeOrganiser collapses the same body to one name and
              keeps "A · B" only for genuinely different bodies. */}
          <div className="flex items-start gap-2 text-sm">
            <Building className="h-4 w-4 text-[#e8a83e] shrink-0 mt-0.5" />
            <p className="min-w-0 text-white">
              <span className="font-semibold">Organiser: </span>
              {dedupeOrganiser(
                event.organizer || "National Organizing Committee",
                event.governing_federation || "Sanctioned Body",
              )}
            </p>
          </div>

          {/* Telemetry & Source URLs (v1.4.23, preview changes 6–7):
              the refresh stamp is human-readable ("16 Nov 2026", not
              the raw ISO timestamp) and each source is named — title
              plus host — with the full link behind it, never the raw
              URL as the link text. */}
          <div className="bg-[#172334] rounded-xl p-4 border-none space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[#9aaabd]">
              <span className="font-semibold text-[#9aaabd]">Verified Research Sources</span>
              <span className="shrink-0">Refreshed: {formatRefreshDate(event.last_verified_at)}</span>
            </div>

            {sources.length > 0 ? (
              <div className="space-y-2">
                {sources.map((url, i) => {
                  const label = sourceLabel(url);
                  return (
                    <a
                      key={i}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-w-0 items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0b1421] hover:bg-[#1b2a41] text-xs font-semibold text-[#e8a83e] hover:text-[#ffd38a] transition-colors border-none"
                    >
                      <span className="min-w-0">
                        <span className="block leading-snug">{label.title}</span>
                        <span className="block text-[11px] font-normal leading-snug text-[#9aaabd]">{label.host}</span>
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#9aaabd]">
                Data collected via official federation circulars and verified government press releases.
              </p>
            )}
          </div>
        </div>

        {/* Fixed footer: Follow / I'm going stay reachable while the body
            scrolls (v1.3.45 counters, same component, moved out of the
            scrolling body — no content changed, only its position).
            v1.4.23 (preview change 8): the buttons are full-width 48px
            targets on phones with their counts in a row below them
            (EventCounters variant="inline", the preview's footer layout —
            the stacked rows made the footer 55–85px taller than the
            preview, smoke D1), and a text Close sits alongside — plus the
            one small photo-credit line when the hero is the
            All-Pro Reels ice-hockey photo. The border-top is the
            preview's .dlg-footer rule. */}
        <div className="min-w-0 shrink-0 border-t border-[#29384b] px-5 pb-5 pt-1 sm:px-7 [@media(max-height:520px)]:px-4 [@media(max-height:520px)]:pb-2">
          <EventCounters eventId={event.event_id} variant="inline" />
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="min-w-0 text-xs text-[#9aaabd]">{photoCredit}</p>
            <span className="flex shrink-0 items-center gap-3">
              {/* B10: the modal is what map popups open — it links on to
                  the event's own detail page. */}
              <a
                href={`/events/${event.event_id}`}
                className="rounded px-2 py-1.5 text-sm font-bold text-[#e8a83e] underline underline-offset-2"
              >
                View full event page →
              </a>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 rounded px-2 py-1.5 text-sm font-bold text-[#9aaabd] underline underline-offset-2"
              >
                Close
              </button>
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
