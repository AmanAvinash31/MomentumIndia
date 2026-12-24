import React, { useRef } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { type SportingEvent, CATEGORY_COLORS } from "./events-types";
import { EventCounters } from "./event-counters";
import { MapPin, ExternalLink, ShieldCheck, Users, Award, Building, Ticket, Wallet } from "lucide-react";
import { eventDateLine } from "./events-directory";
import { liveStatus, eventCanonicalPath } from "@shared/events-directory";
import { sportImage, IMG } from "@/data";
import { hubEventSportImage } from "@/components/events/events-hub-model";
import { SportEditorialBanner, isSpecificSportPhoto } from "./sport-editorial-card";
import { dedupeOrganiser, formatRefreshDate, sourceLabel } from "./event-modal-helpers";

interface EventModalProps {
  event: (SportingEvent & { live_status?: string }) | null;
  open: boolean;
  onClose: () => void;
}

function hubPlace(value: string | null | undefined): string {
  const v = (value ?? "").trim();
  if (v === "" || v === "Multiple" || v === "TBC") return "Not published";
  return v;
}

type DayParts = { y: number; m: number; d: number };
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseDay(s: string | null | undefined): DayParts | null {
  if (!s) return null;
  const p = s.split("-");
  if (p.length < 3) return null;
  const y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
  if (!y || !m || !d) return null;
  return { y, m, d };
}
const dayTime = (p: DayParts) => new Date(p.y, p.m - 1, p.d).getTime();

function formatDeadlineDate(s: string | null | undefined): string | null {
  const p = parseDay(s);
  if (!p) return null;
  return p.d + " " + MONTHS_SHORT[p.m - 1] + " " + p.y;
}

export function EventModal({ event, open, onClose }: EventModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  if (!event) return null;

  const statusLabel = event.live_status
    ? { upcoming: "Upcoming", ongoing: "On now", completed: "Completed", tba: "Date TBA", postponed: "Postponed", cancelled: "Cancelled" }[event.live_status] ?? event.event_status
    : event.event_status;

  let sources: string[] = [];
  try { sources = JSON.parse(event.source_urls || "[]"); } catch {}

  const catColor = CATEGORY_COLORS[event.sport_category] || CATEGORY_COLORS.Default;
  const _today = new Date();
  const _todayIso = _today.getFullYear() + "-" + String(_today.getMonth() + 1).padStart(2, "0") + "-" + String(_today.getDate()).padStart(2, "0");
  const isTba = liveStatus(event, _todayIso) === "tba";
  const readableDates = eventDateLine(event, _todayIso);
  const effectiveDeadline =
    (event as { effective_registration_deadline?: string | null }).effective_registration_deadline ??
    event.registration_deadline ??
    null;
  const deadlineLabel = formatDeadlineDate(effectiveDeadline) ?? "Not published";
  const registerUrl =
    (event as { register_url?: string | null }).register_url ?? event.registration_url ?? null;
  const heroImg = hubEventSportImage(event.sport, event.event_id) ?? sportImage(event.sport);
  const photoCredit = heroImg === IMG.iceHockey ? "Photo: All-Pro Reels / Wikimedia Commons (CC BY-SA 2.0)" : "";

  let start = parseDay(event.start_date);
  let end = parseDay(event.end_date);
  if (start && end && dayTime(end) < dayTime(start)) end = start;
  const totalDays = start ? Math.round((dayTime(end ?? start) - dayTime(start)) / DAY_MS) + 1 : 0;
  const todayTime = new Date(_today.getFullYear(), _today.getMonth(), _today.getDate()).getTime();
  const todayIdx = start ? Math.floor((todayTime - dayTime(start)) / DAY_MS) : -1;
  const phase: "upcoming" | "ongoing" | "completed" =
    !start || todayIdx < 0 ? "upcoming" : todayIdx >= totalDays ? "completed" : "ongoing";
  const dayNumber = phase === "ongoing" ? todayIdx + 1 : phase === "completed" ? totalDays : 0;
  const progressPct = totalDays === 0 ? 0 : phase === "completed" ? 100 : phase === "upcoming" ? 0 : (dayNumber / totalDays) * 100;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        overlayClassName="z-[2000] bg-black/60 backdrop-blur-sm"
        closeClassName="z-20 flex items-center gap-1.5 rounded-full bg-slate-900/85 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg backdrop-blur hover:bg-slate-900"
        closeLabel="Close"
        closeRef={closeRef}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          closeRef.current?.focus();
        }}
        className="z-[2000] flex max-h-[92dvh] w-[min(96vw,680px)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl bg-white p-0 text-slate-900 shadow-2xl dark:bg-[#101929] dark:text-[#f4f7fb] sm:rounded-3xl"
        data-testid="hub-event-modal"
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
            {isSpecificSportPhoto(heroImg) ? (
              <img src={heroImg} alt={event.event_name} className="h-full w-full object-cover object-[50%_22%]" />
            ) : (
              <SportEditorialBanner sport={event.sport} city={event.city} tier={event.city_tier} />
            )}
          </div>

          <div className="space-y-5 px-5 py-5 sm:px-7">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-950" style={{ backgroundColor: catColor }}>
                  {event.sport}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700 dark:bg-white/10 dark:text-slate-200">
                  {event.competition_level}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {event.verification_status}
                </span>
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-amber-800 dark:text-amber-300">
                  {statusLabel}
                </span>
              </div>

              <DialogTitle className="mt-3 font-display text-2xl font-bold leading-tight text-slate-950 dark:text-white sm:text-3xl">
                {event.event_name}
              </DialogTitle>

              {event.official_event_name && event.official_event_name !== event.event_name && (
                <DialogDescription className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Official: {event.official_event_name}
                </DialogDescription>
              )}

              <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-400">
                {readableDates}
              </p>
            </div>

            {!isTba && start && totalDays > 0 && (
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-white/[0.04]">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <span>Day {dayNumber} of {totalDays}</span>
                  <span>{phase === "ongoing" ? "On now" : phase === "completed" ? "Concluded" : "Upcoming"}</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div className="h-full rounded-full bg-[#e8a83e]" style={{ width: progressPct + "%" }} />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-white/[0.05]">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-[#c2410c] dark:text-[#e8a83e]" /> Host city
                </div>
                <p className="mt-1 text-sm font-semibold">{hubPlace(event.city)}, {hubPlace(event.state_or_union_territory)}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{event.venue || "Venue TBA"}</p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-white/[0.05]">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Award className="h-3.5 w-3.5 text-[#c2410c] dark:text-[#e8a83e]" /> Format
                </div>
                <p className="mt-1 text-sm font-semibold">{event.discipline || event.sport}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{event.sport_category}{event.para_sport === 1 ? " · Para-Sport" : ""}</p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-white/[0.05]">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Users className="h-3.5 w-3.5 text-[#c2410c] dark:text-[#e8a83e]" /> Who can play
                </div>
                <p className="mt-1 text-sm font-semibold">{event.age_category || "Open"}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{event.gender_category || "Men & Women"}</p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-white/[0.05]">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Wallet className="h-3.5 w-3.5 text-[#c2410c] dark:text-[#e8a83e]" /> Entry &amp; deadline
                </div>
                <p className="mt-1 text-sm font-semibold">{event.price_or_registration_fee || "Not published"}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Deadline: {deadlineLabel}</p>
              </div>
            </div>

            {registerUrl && (
              <a
                href={registerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Ticket className="h-3.5 w-3.5" /> Official Registration / Entry Link ↗
              </a>
            )}

            <div className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
              <Building className="mt-0.5 h-4 w-4 shrink-0 text-[#c2410c] dark:text-[#e8a83e]" />
              <p>
                <span className="font-semibold">Organiser: </span>
                {dedupeOrganiser(
                  event.organizer || "National Organizing Committee",
                  event.governing_federation || "Sanctioned Body",
                )}
              </p>
            </div>

            {sources.length > 0 && (
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-white/[0.04]">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold">Verified Sources</span>
                  <span>Refreshed: {formatRefreshDate(event.last_verified_at)}</span>
                </div>
                <div className="space-y-1.5">
                  {sources.map((url, i) => {
                    const label = sourceLabel(url);
                    return (
                      <a
                        key={i}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#c2410c] hover:underline dark:bg-white/[0.05] dark:text-amber-300"
                      >
                        <span className="truncate">{label.title} · {label.host}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 bg-slate-50/95 px-5 py-3.5 shadow-[inset_0_1px_0_rgba(15,23,42,0.08)] backdrop-blur dark:bg-[#0b1322]/95 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-[160px] flex-1">
              <EventCounters eventId={event.event_id} variant="inline" />
            </div>
            <a
              href={eventCanonicalPath(event)}
              className="inline-flex items-center justify-center rounded-full bg-slate-950 px-4 py-2.5 text-xs font-bold text-white transition hover:opacity-90 dark:bg-amber-400 dark:text-slate-950"
            >
              Full event page →
            </a>
          </div>
          {photoCredit && <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{photoCredit}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
