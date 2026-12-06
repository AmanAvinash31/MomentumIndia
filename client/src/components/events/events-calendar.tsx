/**
 * 2026–27 Calendar — the preview's calendar (exact port), made
 * year-aware in v1.4.20.
 *
 * White shell (radius 18px, shadow, padding 16px) with a centred month
 * heading and prev/next arrows, a 7-column grid, day cells min-height
 * 86px (64px ≤900px) with blue/green event chips (blue = Follow, green
 * = Participate) and "+N more"; the selected day shows an agenda list
 * below the grid. The visitor's current date is pre-selected on
 * arrival. The .ics / CSV downloads of the full 2026–27 calendar stay in
 * the header (small outline buttons) — the directory covers CSV/JSON
 * of the filtered list; the .ics is the only full-calendar download.
 *
 * Year behaviour: `currentYear` starts on the year of the earliest
 * event still to begin (start date on or after today, IST) — so the
 * calendar opens on 2026 while 2026 events are still ahead, and on
 * 2027 once 2026 is over — falling back to today's year when nothing
 * is still to begin. Prev/next cross the Dec → Jan year boundary.
 * The visitor's current day is pre-selected only when the opened
 * month is the current month of the current year.
 */
import React, { useState } from "react";
import { type DirectoryPageEvent } from "./events-types";
import { ChevronLeft, ChevronRight, Download, MapPin, ShieldCheck } from "lucide-react";
import { eventDateLine } from "./events-directory";
import { liveStatus } from "@shared/events-directory";
import { cn } from "@/lib/utils";

interface EventsCalendarProps {
  events: DirectoryPageEvent[];
  onSelectEvent: (event: DirectoryPageEvent) => void;
  selectedMonth?: number; // 1-12
  onMonthChange?: (m: number) => void;
  /** Year the calendar opens on; defaults to the earliest upcoming event year (see header). */
  initialYear?: number;
  onYearChange?: (y: number) => void;
  /** Pre-select a day on arrival (v1.3.46: the visitor's current date). */
  initialDay?: number | null;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function EventsCalendar({ events, onSelectEvent, selectedMonth = 1, onMonthChange, initialYear, onYearChange, initialDay = null }: EventsCalendarProps) {
  // Today's date in IST (the site's timezone) — the anchor for the
  // opening year and for pre-selecting the visitor's current day.
  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const todayYear = Number(todayIso.slice(0, 4));
  const todayMonth = Number(todayIso.slice(5, 7));
  // Opening year: the year of the earliest event still to begin, so
  // the calendar shows 2027 once 2026 is over; today's year when
  // nothing is still to begin. An explicit initialYear wins.
  const [currentYear, setCurrentYear] = useState<number>(() => {
    if (initialYear) return initialYear;
    const upcomingYears = events
      .filter((e) => (e.start_date ?? "") >= todayIso)
      .map((e) => Number((e.start_date ?? "").slice(0, 4)));
    return upcomingYears.length ? Math.min(...upcomingYears) : todayYear;
  });
  const [currentMonth, setCurrentMonth] = useState<number>(selectedMonth);
  // Pre-select the visitor's day only when the opened month IS the
  // current month of the current year.
  const [selectedDay, setSelectedDay] = useState<number | null>(
    currentYear === todayYear && selectedMonth === todayMonth ? initialDay : null,
  );

  const handlePrevMonth = () => {
    const nextM = currentMonth > 1 ? currentMonth - 1 : 12;
    const nextY = currentMonth > 1 ? currentYear : currentYear - 1;
    setCurrentMonth(nextM);
    setCurrentYear(nextY);
    setSelectedDay(null);
    onMonthChange?.(nextM);
    onYearChange?.(nextY);
  };

  const handleNextMonth = () => {
    const nextM = currentMonth < 12 ? currentMonth + 1 : 1;
    const nextY = currentMonth < 12 ? currentYear : currentYear + 1;
    setCurrentMonth(nextM);
    setCurrentYear(nextY);
    setSelectedDay(null);
    onMonthChange?.(nextM);
    onYearChange?.(nextY);
  };

  const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
  const firstDayOfWeek = new Date(currentYear, currentMonth - 1, 1).getDay(); // 0 = Sun

  // Events active during the current month (year-aware) — B19: TBA
  // events are INCLUDED in the month total (Dec 2026: 45, Jan 2027:
  // 18, matching the directory API), but they never land on a day:
  // their stored window is a placeholder, not a real date.
  const mStr = String(currentMonth).padStart(2, "0");
  const yStr = String(currentYear);
  const monthEvents = events.filter((e) => {
    const s = e.start_date || "";
    const en = e.end_date || "";
    return (
      s.startsWith(`${yStr}-${mStr}`) ||
      en.startsWith(`${yStr}-${mStr}`) ||
      (s !== "" && en !== "" && s <= `${yStr}-${mStr}-${daysInMonth}` && en >= `${yStr}-${mStr}-01`)
    );
  });
  // Dated events go on days; TBA events go in the list below the grid.
  const datedMonthEvents = monthEvents.filter((e) => liveStatus(e, todayIso) !== "tba");
  const tbaMonthEvents = monthEvents.filter((e) => liveStatus(e, todayIso) === "tba");

  const eventsByDay: Record<number, DirectoryPageEvent[]> = {};
  for (let day = 1; day <= daysInMonth; day++) {
    const dayStr = `${yStr}-${mStr}-${String(day).padStart(2, "0")}`;
    eventsByDay[day] = datedMonthEvents.filter((e) => (e.start_date ?? "") <= dayStr && (e.end_date ?? "") >= dayStr);
  }

  const agendaEvents = selectedDay ? (eventsByDay[selectedDay] || []) : [];

  return (
    <section id="calendar" aria-label={`${currentYear} calendar`} className="pv-wrap pv-section scroll-mt-32">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="pv-kicker text-[#e8640c]">Plan ahead</span>
          <h2 className="pv-h2 mt-1 text-[#0f1c2c]">{currentYear} Calendar</h2>
          <p className="mt-1 text-sm text-[var(--mi-muted)]">
            {monthEvents.length} {monthEvents.length === 1 ? "competition" : "competitions"} in {MONTH_NAMES[currentMonth - 1]} {currentYear}
            {tbaMonthEvents.length > 0 ? ` — including ${tbaMonthEvents.length} with dates to be announced` : ""}. Tap a day to see its schedule.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/events/export/ics"
            download="India_Sports_Events_2026-27.ics"
            className="pv-btn pv-btn-outline !px-3 !py-2 !text-xs"
            title="Download .ics calendar for Apple / Google Calendar"
          >
            <Download className="h-3.5 w-3.5 text-[#e8640c]" /> .ics
          </a>
          <a
            href="/api/events/export/csv"
            download="India_Sports_Events_2026-27.csv"
            className="pv-btn pv-btn-outline !px-3 !py-2 !text-xs"
            title="Download full 2026–27 database in CSV"
          >
            <Download className="h-3.5 w-3.5 text-[#e8640c]" /> CSV
          </a>
        </div>
      </div>

      {/* White shell (preview) */}
      <div className="rounded-[18px] bg-white p-4 shadow-[0_10px_30px_rgba(11,26,46,0.12)] sm:p-[16px]">
        {/* Centred month heading + prev/next */}
        <div className="flex items-center justify-between gap-2 pb-4">
          <button
            onClick={handlePrevMonth}
            className="grid h-11 w-11 place-items-center rounded-full bg-[#f2f4f7] text-[#0f1c2c] hover:bg-[#e9edf2] border-none cursor-pointer"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h3 className="font-['Barlow_Condensed'] text-2xl font-bold uppercase text-[#0f1c2c]">
            {MONTH_NAMES[currentMonth - 1]} {currentYear}
          </h3>
          <button
            onClick={handleNextMonth}
            className="grid h-11 w-11 place-items-center rounded-full bg-[#f2f4f7] text-[#0f1c2c] hover:bg-[#e9edf2] border-none cursor-pointer"
            aria-label="Next month"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Day header row */}
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-[0.06em] text-[#54687e] select-none">
          <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
        </div>

        {/* Days grid: 86px desktop / 64px ≤900px, blue/green chips */}
        <div className="mt-1.5 grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
            <div key={`blank-${idx}`} className="min-h-[64px] rounded-xl bg-[#f2f4f7] opacity-40 min-[900px]:min-h-[86px]" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const dayEvents = eventsByDay[day] || [];
            const isSelected = selectedDay === day;
            const hasEvents = dayEvents.length > 0;
            return (
              <button
                key={`day-${day}`}
                type="button"
                onClick={() => setSelectedDay(isSelected ? null : day)}
                className={cn(
                  "flex min-h-[64px] flex-col items-start gap-1 rounded-xl p-1.5 text-left transition-colors border cursor-pointer min-[900px]:min-h-[86px] min-[900px]:p-2",
                  isSelected
                    ? "border-[#e8640c] bg-[#fdeee0]"
                    : "border-[#d8dfe8] bg-white hover:border-[#e8640c]",
                )}
                aria-label={`${day} ${MONTH_NAMES[currentMonth - 1]} ${currentYear}, ${dayEvents.length} events`}
              >
                <span
                  className={cn(
                    "font-['Barlow_Condensed'] text-base font-bold leading-none",
                    isSelected ? "text-[#e8640c]" : hasEvents ? "text-[#0f1c2c]" : "text-[#54687e]",
                  )}
                >
                  {day}
                </span>
                <span className="flex w-full flex-col gap-0.5">
                  {dayEvents.slice(0, 2).map((ev) => (
                    <span
                      key={ev.event_id}
                      className={cn(
                        "block truncate rounded px-1 py-0.5 text-[10px] font-bold leading-tight text-white",
                        ev.lane === "participate" ? "bg-[#14744a]" : "bg-[#1d5fae]",
                      )}
                      title={ev.event_name}
                    >
                      {ev.event_name}
                    </span>
                  ))}
                  {dayEvents.length > 2 && (
                    <span className="text-[10px] font-bold text-[#e8640c]">+{dayEvents.length - 2} more</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Dates to be announced (B19): TBA events overlapping this
            month, listed — never placed on a day, never shown with a
            placeholder date. A proposed window is labelled Proposed
            (eventDateLine); everything else reads "Dates TBA". */}
        {tbaMonthEvents.length > 0 && (
          <div className="mt-4 border-t border-[var(--mi-events-line)] pt-4">
            <h4 className="font-['Barlow_Condensed'] text-lg font-bold uppercase text-[var(--mi-ink)]">
              Dates to be announced — {tbaMonthEvents.length} {tbaMonthEvents.length === 1 ? "event" : "events"}
            </h4>
            <div className="mt-3 space-y-2">
              {tbaMonthEvents.map((ev) => (
                <button
                  key={ev.event_id}
                  type="button"
                  onClick={() => onSelectEvent(ev)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--mi-events-line)] bg-white px-3.5 py-3 text-left transition-colors cursor-pointer hover:border-[var(--mi-saffron-ui)]"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-['Barlow_Condensed'] text-base font-semibold leading-tight text-[var(--mi-ink)]">
                      {ev.event_name}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--mi-muted)]">
                      <span className="font-bold text-[var(--mi-ink)]">{eventDateLine(ev, todayIso)}</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[var(--mi-saffron-ui)]" />
                        {ev.city}, {ev.state_or_union_territory}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-[var(--mi-green-text)]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {ev.verification_status}
                      </span>
                    </span>
                  </span>
                  <span className="text-xs font-bold text-[var(--mi-blue)]">View details →</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Selected-day agenda below the grid (preview) */}
        {selectedDay !== null && (
          <div className="mt-4 border-t border-[#d8dfe8] pt-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-['Barlow_Condensed'] text-lg font-bold uppercase text-[#0f1c2c]">
                {selectedDay} {MONTH_NAMES[currentMonth - 1]} {currentYear} — {agendaEvents.length}{" "}
                {agendaEvents.length === 1 ? "event" : "events"}
              </h4>
              <button
                onClick={() => setSelectedDay(null)}
                className="border-none bg-transparent p-0 text-xs font-bold text-[#e8640c] hover:underline cursor-pointer"
              >
                Clear day
              </button>
            </div>
            {agendaEvents.length === 0 ? (
              <p className="mt-2 text-sm text-[#54687e]">No competitions on this day.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {agendaEvents.map((ev) => (
                  <button
                    key={ev.event_id}
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d8dfe8] bg-white px-3.5 py-3 text-left transition-colors cursor-pointer hover:border-[#e8640c]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-['Barlow_Condensed'] text-base font-semibold leading-tight text-[#0f1c2c]">
                        {ev.event_name}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#54687e]">
                        <span>{eventDateLine(ev, todayIso)}</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-[#e8640c]" />
                          {ev.city}, {ev.state_or_union_territory}
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-[#14744a]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {ev.verification_status}
                        </span>
                      </span>
                    </span>
                    <span className="text-xs font-bold text-[#1d5fae]">View details →</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
