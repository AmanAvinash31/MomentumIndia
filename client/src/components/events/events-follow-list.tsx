/**
 * Follow list — the preview's Follow section (exact port).
 *
 * "Following (N)" saffron-outline pill counter top-right; a
 * dashed-orange "Your following list" strip (empty state when this
 * browser follows nothing); a featured card — white, 1.5px saffron
 * border, radius 18px, shadow, a 300px photo (210px mobile) with an
 * orange "Featured event" tag top-left and a photo-credit gradient at
 * the bottom, clamp(1.5–1.95rem) title, muted meta, an orange-outline
 * "+ Follow" button that fills saffron when following, an outline
 * "Add to calendar (.ics)" button, and a plain "Explore event →";
 * then compact horizontal rows — white, radius 12px, padding 13px
 * 14px, title + meta left, status pill + "+ Follow" + underlined
 * "Details" right; then a collapsed "Completed majors — archive (N)"
 * toggle — a full-width white bar, condensed 1.2rem, chevron — with
 * greyed (opacity .65) archive rows.
 *
 * The featured event rolls with the visitor's date (Syed Modi while
 * live, otherwise the next live major from the curated set of 13;
 * completed majors roll into the archive). Follow toggles wire to the
 * v1.3.45 counts API; counts start at 0 and are never seeded.
 * Following is saved in this browser only (no account).
 */
import React, { useState } from "react";
import { ChevronDown, ChevronUp, MapPin, CalendarDays, Users } from "lucide-react";
import { type DirectoryPageEvent } from "./events-types";
import { type EventCounts } from "./event-counters";
import { eventDateLine } from "./events-directory";
import { liveStatus } from "@shared/events-directory";
import { sportImage } from "@/data";
import { hubEventSportImage } from "./events-hub-model";
import { cn } from "@/lib/utils";
import { responsiveSrcSet } from "@/lib/image-fit";

interface FollowListProps {
  /** Null when no curated major is live — the empty state renders instead. */
  featured: DirectoryPageEvent | null;
  compact: DirectoryPageEvent[];
  archive: DirectoryPageEvent[];
  counts: Record<string, EventCounts>;
  today: string;
  onToggleFollow: (eventId: string) => void;
  onSelectEvent: (event: DirectoryPageEvent) => void;
}

/** Photo for the featured card, by sport (the site's own real discipline photos). */
function featuredPhoto(ev: DirectoryPageEvent): string {
  const s = (ev.sport || "").toLowerCase();
  if (s.includes("badminton")) return "/img/badminton-rally.webp";
  if (s.includes("running") || s.includes("marathon") || s.includes("athletic")) return "/img/relay.webp";
  return hubEventSportImage(ev.sport, ev.event_id) ?? sportImage(ev.sport);
}

/** Client-side .ics download for one event (no server round-trip). */
function downloadIcs(ev: DirectoryPageEvent) {
  // v1.4.161: a dateless event (v-322) has no calendar dates —
  // skip it rather than emitting an invalid VEVENT (server ICS
  // does the same). The featured card is a live major, so this
  // never fires for it today.
  if (!ev.start_date || !ev.end_date) return;
  const fmt = (iso: string) => iso.replace(/-/g, "");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Momentum India//Events 2026–27//EN",
    "BEGIN:VEVENT",
    `UID:${ev.event_id}@themomentumindia.com`,
    `DTSTART;VALUE=DATE:${fmt(ev.start_date)}`,
    `DTEND;VALUE=DATE:${fmt(ev.end_date)}`,
    `SUMMARY:${ev.event_name.replace(/[,;\\]/g, " ")}`,
    `LOCATION:${`${ev.city}, ${ev.state_or_union_territory}`.replace(/[,;\\]/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${ev.event_id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function FollowButton({
  eventId,
  counts,
  onToggleFollow,
  small = false,
}: {
  eventId: string;
  counts: Record<string, EventCounts>;
  onToggleFollow: (eventId: string) => void;
  small?: boolean;
}) {
  const c = counts[eventId];
  const following = c?.following_by_you ?? false;
  const n = c?.following ?? 0;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleFollow(eventId);
        }}
        className={cn(
          "rounded-full font-bold transition-colors cursor-pointer",
          small ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm",
          following
            ? "border-[1.5px] border-[var(--mi-saffron-ui)] bg-[var(--mi-saffron-ui)] text-white"
            : "border-[1.5px] border-[var(--mi-saffron-ui)] bg-white text-[var(--mi-saffron-text)] hover:bg-[var(--mi-saffron-soft)]",
        )}
      >
        {following ? "✓ Following" : "+ Follow"}
      </button>
      <span className="inline-flex items-center gap-1 text-xs text-[var(--mi-muted)]">
        <Users className="h-3.5 w-3.5" />
        {(Number(n ?? 0) || 0).toLocaleString()} {n === 1 ? "person" : "people"} following
      </span>
    </span>
  );
}

export function EventsFollowList({ featured, compact, archive, counts, today, onToggleFollow, onSelectEvent }: FollowListProps) {
  const [showArchive, setShowArchive] = useState(false);
  const following = [...compact, ...(featured ? [featured] : [])].filter((e) => counts[e.event_id]?.following_by_you);
  const archiveFollowing = archive.filter((e) => counts[e.event_id]?.following_by_you);
  const totalFollowing = Object.values(counts).filter((c) => c.following_by_you).length;

  const statusPill = (ev: DirectoryPageEvent) => {
    const s = liveStatus(ev, today);
    return (
      <span
        className={cn(
          "pv-pill",
          s === "ongoing"
            ? "bg-[var(--mi-green-soft)] text-[var(--mi-green-text)]" /* v1.4.116 (contrast): --mi-green-ui on the soft green was 4.48:1; the text token is 5.90:1. */
            : s === "completed"
              ? "bg-[var(--mi-events-surface-2)] text-[var(--mi-muted)]"
              : "bg-[var(--mi-blue-soft)] text-[var(--mi-blue)]",
        )}
      >
        {s === "ongoing" ? "On now" : s === "completed" ? "Completed" : s === "tba" ? "Dates TBA" : "Upcoming"}
      </span>
    );
  };

  return (
    <section id="follow-list" aria-label="Major tournaments to watch" className="pv-wrap pv-section scroll-mt-32">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="pv-kicker text-[var(--mi-saffron-text)]">Major tournaments — the ones to watch</span>
          <h2 className="pv-h2 mt-1 text-[var(--mi-ink)]">Follow the big stage</h2>
          <p className="mt-1 text-sm text-[var(--mi-muted)]">
            Following is saved in this browser only — no account, and it will not remind you.
          </p>
        </div>
        <span className="pv-pill border-[1.5px] border-[var(--mi-saffron-ui)] bg-white !px-3 !py-1.5 !text-sm normal-case !tracking-normal text-[var(--mi-saffron-text)]">
          Following ({totalFollowing})
        </span>
      </div>

      {/* Your following list — dashed-orange strip */}
      <div className="mb-4 rounded-[14px] border border-dashed border-[var(--mi-saffron-ui)] bg-[var(--mi-saffron-soft)]/50 px-4 py-3">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--mi-saffron-text)]">Your following list</p>
        {[...following, ...archiveFollowing].length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {[...following, ...archiveFollowing].map((ev) => (
              <button
                key={ev.event_id}
                onClick={() => onSelectEvent(ev)}
                className="rounded-full border-[1.5px] border-[var(--mi-saffron-ui)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--mi-saffron-text)] hover:bg-[var(--mi-saffron-soft)] cursor-pointer"
              >
                ✓ {ev.event_name}
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-1 text-sm text-[var(--mi-muted)]">
            You haven&apos;t followed any major yet. Tap + Follow on any event to keep it here.
          </p>
        )}
      </div>

      {/* Featured card */}
      {featured ? (
        <div className="overflow-hidden rounded-[18px] border-[1.5px] border-[var(--mi-saffron-ui)] bg-white shadow-[0_10px_30px_rgba(var(--mi-navy-rgb),0.12)]">
          {/* v1.4.22: the frame is 1206x300 at 1440 (4.02:1) but all
              three photos this card can show are 1.5:1, so
              `object-cover` showed only 37% of the photo's height and
              sliced through the player (head, raised arm, racket).
              No crop of a 1.5:1 photo can fit a whole player in a
              4:1 band, and a taller frame would redesign the card —
              so the photo now renders whole with `object-contain`
              over a blurred, darkened copy of itself filling the
              frame: the banner stays full-bleed, the subject whole.
              Frame height (210px / 300px) and overlays unchanged. */}
          <div className="relative h-[210px] sm:h-[300px] overflow-hidden bg-[var(--mi-navy)]">
            {/* v1.4.116: right-sized variants for the featured photo
                (badminton-rally was 115 KiB at full size). Same photo. */}
            <img
              src={featuredPhoto(featured)}
              srcSet={responsiveSrcSet(featuredPhoto(featured))}
              sizes="100vw"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-md"
              loading="lazy"
            />
            <img
              src={featuredPhoto(featured)}
              srcSet={responsiveSrcSet(featuredPhoto(featured))}
              sizes="100vw"
              alt={featured.event_name}
              className="absolute inset-0 h-full w-full object-contain"
              loading="lazy"
            />
            {/* v1.4.116 (contrast): the badge's --mi-saffron-ui bg was
                3.58:1 under white text; --mi-saffron-text is 5.18:1. */}
            <span className="absolute left-4 top-4 rounded-full bg-[var(--mi-saffron-text)] px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-white">
              Featured event
            </span>
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent" aria-hidden="true" />
          </div>
          <div className="p-5 sm:p-6">
            <span className="pv-kicker text-[var(--mi-saffron-text)]">{featured.sport}</span>
            <h3 className="mt-1 font-['Barlow_Condensed'] text-[clamp(1.5rem,3vw,1.95rem)] font-bold uppercase leading-[1.05] text-[var(--mi-ink)]">
              {featured.event_name}
            </h3>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--mi-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 shrink-0 text-[var(--mi-saffron-text)]" />
                {eventDateLine(featured, today)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 shrink-0 text-[var(--mi-saffron-text)]" />
                {featured.venue ? `${featured.venue}, ` : ""}
                {featured.city}, {featured.state_or_union_territory}
              </span>
            </p>
            {featured.event_description && (
              <p className="mt-3 text-[18px] leading-relaxed text-[var(--mi-muted)]">{featured.event_description}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <FollowButton eventId={featured.event_id} counts={counts} onToggleFollow={onToggleFollow} />
              <button
                type="button"
                onClick={() => downloadIcs(featured)}
                className="pv-btn pv-btn-outline !py-2 !text-sm"
              >
                Add to calendar (.ics)
              </button>
              <button
                type="button"
                onClick={() => onSelectEvent(featured)}
                className="border-none bg-transparent p-0 text-sm font-bold text-[var(--mi-ink)] hover:text-[var(--mi-saffron-text)] cursor-pointer"
              >
                Explore event →
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="rounded-[14px] border border-[var(--mi-events-line)] bg-white p-4 text-sm text-[var(--mi-muted)]">
          No majors are on now or still to come — the finished ones are in the archive below.
        </p>
      )}

      {/* Compact rows */}
      <div className="mt-4 space-y-2.5">
        {compact.map((ev) => (
          <div
            key={ev.event_id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--mi-events-line)] bg-white px-[14px] py-[13px]"
          >
            <div className="min-w-0">
              <p className="pv-kicker !text-[0.68rem] text-[var(--mi-saffron-text)]">{ev.sport}</p>
              <h3 className="mt-0.5 truncate font-['Barlow_Condensed'] text-lg font-semibold leading-tight text-[var(--mi-ink)]">
                {ev.event_name}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--mi-muted)]">
                {eventDateLine(ev, today)} · {ev.city}, {ev.state_or_union_territory}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {statusPill(ev)}
              <FollowButton eventId={ev.event_id} counts={counts} onToggleFollow={onToggleFollow} small />
              <button
                type="button"
                onClick={() => onSelectEvent(ev)}
                className="border-none bg-transparent p-0 text-xs font-bold text-[var(--mi-ink)] underline cursor-pointer"
              >
                Details
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Archive toggle — full-width white bar */}
      <button
        type="button"
        onClick={() => setShowArchive((v) => !v)}
        className="mt-4 flex w-full items-center justify-between rounded-[14px] border border-[var(--mi-events-line)] bg-white px-4 py-3 text-left cursor-pointer hover:border-[var(--mi-saffron-ui)] transition-colors"
        aria-expanded={showArchive}
      >
        <span className="font-['Barlow_Condensed'] text-[1.2rem] font-semibold uppercase text-[var(--mi-ink)]">
          Completed majors — archive ({archive.length})
        </span>
        {showArchive ? <ChevronUp className="h-5 w-5 text-[var(--mi-muted)]" /> : <ChevronDown className="h-5 w-5 text-[var(--mi-muted)]" />}
      </button>
      {showArchive && (
        <div className="mt-2.5 space-y-2 opacity-65">
          {archive.map((ev) => (
            <button
              key={ev.event_id}
              onClick={() => onSelectEvent(ev)}
              className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--mi-events-line)] bg-white px-[14px] py-3 text-left cursor-pointer hover:border-[var(--mi-saffron-ui)] transition-colors"
            >
              <span>
                <span className="pv-kicker !text-[0.68rem] text-[var(--mi-saffron-text)]">{ev.sport}</span>
                <span className="block font-['Barlow_Condensed'] text-lg font-semibold leading-tight text-[var(--mi-ink)]">
                  {ev.event_name}
                </span>
                <span className="mt-0.5 block text-xs text-[var(--mi-muted)]">
                  {eventDateLine(ev, today)} · {ev.city}, {ev.state_or_union_territory}
                </span>
              </span>
              <span className="text-[11px] font-bold text-[var(--mi-muted)]">Completed — no entries</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
