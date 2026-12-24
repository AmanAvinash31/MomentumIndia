import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import {
  ArrowUpRight, Bell, Check, ChevronDown, ExternalLink, Flag, Flame, GraduationCap, Link2, MapPin, Radio, Share2, ShieldCheck, Ticket, Trophy, Tv, Users,
} from "lucide-react";
import { eventCanonicalPath } from "@shared/events-directory";
import type { EventProfile } from "@shared/event-profiles";
import { canonicalUrl } from "@/lib/seo";
import { useUserHub, recordRecentView } from "@/lib/user-hub";
import { getVisitorId } from "@/lib/visitor-id";
import {
  GoogleCalendarLogo, GoogleFlightsLogo, GoogleHotelsLogo, GoogleMapsLogo,
  IrctcLogo, PlatformBrandLogo, WeatherLogo, WhatsAppLogo, XLogo,
} from "./brand-logos";
import { EventCounters } from "./event-counters";
import {
  classifyTicketsAndEntry, detectWatchPlatforms, eventAccess, eventCalendar, eventVenue,
  mapsDirectionsUrl, matchdayLogisticsUrls, type EntryBadgeTone,
} from "./event-plan";
import type { SportingEvent } from "./events-types";

export type ActionBarProps = {
  event: SportingEvent;
  profile?: EventProfile;
  dateLabel: string;
  registerUrl: string | null;
  officialUrl: string | null;
};

/**
 * Single tight horizontal action bar:
 * 1. Follow (single unified button with animated bell/bookmark + live follower count + My Schedule sync)
 * 2. Google Calendar (official-style SVG logo -> 1-click Google Calendar template; ZERO .ics)
 * 3. Google Maps (official-style SVG logo -> directions & travel time)
 * 4. Share (single button -> native share on mobile, or WhatsApp / X / Copy popover on desktop)
 */
export function EventActionHub({ event, profile, dateLabel, registerUrl: _registerUrl, officialUrl: _officialUrl }: ActionBarProps) {
  const { trackedEvents, toggleTrackEvent } = useUserHub();
  const tracked = trackedEvents.includes(event.event_id);
  const [shareOpen, setShareOpen] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const shareRef = useRef<HTMLDivElement>(null);

  const venue = eventVenue(event, profile);
  const directionsHref = venue.destination
    ? mapsDirectionsUrl(venue.destination)
    : matchdayLogisticsUrls(venue.label, event.city || event.state_or_union_territory).mapsUrl;
  const title = profile?.display.title || event.event_name;
  const href = eventCanonicalPath(event);
  const url = canonicalUrl(href);
  const calendar = eventCalendar(event, profile, venue.label, url);
  const shareText = [title, dateLabel, venue.label].filter(Boolean).join(" · ");

  useEffect(() => {
    recordRecentView({
      kind: "event",
      id: event.event_id,
      title,
      sub: [event.sport, event.city].filter(Boolean).join(" · "),
      href,
    });
  }, [event.event_id, event.sport, event.city, title, href]);

  useEffect(() => {
    if (!shareOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShareOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [shareOpen]);

  const handleFollowSync = (serverFollowing: boolean) => {
    if (serverFollowing !== tracked) {
      toggleTrackEvent(event.event_id);
    }
  };

  async function onShareClick() {
    setCopyState("idle");
    const isCoarsePointer = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
    if (isCoarsePointer && navigator.share) {
      try {
        await navigator.share({ title, text: shareText, url });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    setShareOpen((v) => !v);
  }

  async function onCopyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyState("copied");
      setTimeout(() => setCopyState("idle"), 2500);
    } catch {
      setCopyState("manual");
    }
  }

  return (
    <section aria-label="Event quick actions" className="evp-action-bar-wrap" data-testid="event-action-hub">
      <div className="evp-action-bar">
        <EventCounters eventId={event.event_id} variant="bar" onFollowToggled={handleFollowSync} />

        {calendar && (
          <a
            href={calendar.googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="evp-bar-btn"
            data-testid="action-gcal"
          >
            <GoogleCalendarLogo className="h-5 w-5 shrink-0" />
            <span>Google Calendar</span>
          </a>
        )}

        <a
          href={directionsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="evp-bar-btn"
          data-testid="action-gmaps"
        >
          <GoogleMapsLogo className="h-5 w-5 shrink-0" />
          <span>Google Maps</span>
        </a>

        <div className="evp-share-wrap" ref={shareRef}>
          <button
            type="button"
            onClick={onShareClick}
            className={`evp-bar-btn${shareOpen ? " is-open" : ""}`}
            aria-expanded={shareOpen}
            aria-controls="event-share-popover"
            data-testid="action-share"
          >
            <Share2 className="h-4 w-4 shrink-0 text-[#ffb866]" aria-hidden="true" />
            <span>Share</span>
          </button>

          {shareOpen && (
            <div className="evp-share-popover" id="event-share-popover" role="dialog" aria-label="Share this event">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText + "\n" + url)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="evp-share-item"
                data-testid="share-whatsapp"
              >
                <WhatsAppLogo className="h-5 w-5 shrink-0" />
                <span>WhatsApp</span>
                <ExternalLink className="ml-auto h-3.5 w-3.5 opacity-60" aria-hidden="true" />
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="evp-share-item"
                data-testid="share-x"
              >
                <XLogo className="h-5 w-5 shrink-0" />
                <span>Post on X</span>
                <ExternalLink className="ml-auto h-3.5 w-3.5 opacity-60" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={onCopyLink}
                className="evp-share-item"
                data-testid="share-copy"
              >
                {copyState === "copied" ? (
                  <Check className="h-5 w-5 shrink-0 text-[#2fd07f]" aria-hidden="true" />
                ) : (
                  <Link2 className="h-5 w-5 shrink-0 text-[#93c5fd]" aria-hidden="true" />
                )}
                <span>{copyState === "copied" ? "Link copied!" : "Copy link"}</span>
              </button>
              {copyState === "manual" && (
                <input
                  readOnly
                  value={url}
                  aria-label="Copy event URL"
                  onFocus={(e) => e.target.select()}
                  className="mt-1 w-full rounded-lg border border-white/20 bg-[#050d29] px-2.5 py-1.5 text-xs text-white"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Dedicated Watch Live & Streams Card — Official Federation YouTube, Indian OTT rights-holders,
 * inline YouTube video embed (when available), and vibrant red YouTube Live & Highlights search tile.
 */
export function WatchLiveCard({
  event,
  profile,
  officialUrl,
}: {
  event: SportingEvent;
  profile?: EventProfile;
  officialUrl: string | null;
}) {
  const { viewing } = eventAccess(event, profile);
  const { watchTiles, embedUrl, hasConfirmedStream } = detectWatchPlatforms(event, profile, officialUrl);

  return (
    <section className="evp-bento-card" aria-labelledby="bento-watch-heading" data-testid="bento-watch-live">
      <div className="evp-card-head">
        <div>
          <div className="evp-section-kicker inline-flex items-center gap-1.5">
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            Watch Live &amp; Streams
          </div>
          <h2 id="bento-watch-heading">Where to Watch Live</h2>
        </div>
        {!hasConfirmedStream && (
          <span
            data-testid="no-stream-status-badge"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-400/35 bg-slate-800/80 px-3 py-1 text-[11px] font-bold text-slate-200"
          >
            No official livestream confirmed yet
          </span>
        )}
      </div>

      {embedUrl && (
        <div className="mb-4 overflow-hidden rounded-2xl border border-[#2b3866] bg-[#060c1f]" data-testid="youtube-embed-box">
          <div className="aspect-[16/9] w-full">
            <iframe
              src={embedUrl}
              title={`${profile?.display.title || event.event_name} YouTube stream`}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
            />
          </div>
        </div>
      )}

      <div className="evp-platform-grid">
        {watchTiles.map((p) => (
          <a
            key={`${p.id}-${p.name}-${p.url}`}
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
            className="evp-platform-tile"
            style={{ "--plat-accent": p.accent } as React.CSSProperties}
            data-testid={`platform-${p.id}`}
          >
            <span className="evp-platform-logo">
              <PlatformBrandLogo id={p.id} className="h-8 w-8" />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-sm font-extrabold text-white">{p.name}</strong>
              <span className="block truncate text-xs text-[#cbd5e1]">{p.subtitle}</span>
            </span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-white/60 evp-tile-arrow" aria-hidden="true" />
          </a>
        ))}
      </div>

      {viewing && (
        <p className="mt-4 text-sm leading-relaxed text-[#e2e8f0]">{viewing}</p>
      )}
    </section>
  );
}

const ENTRY_BADGE_CLASSES: Record<EntryBadgeTone, string> = {
  free: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
  ticketed: "border-amber-400/40 bg-amber-500/15 text-amber-200",
  open: "border-sky-400/40 bg-sky-500/15 text-sky-200",
  qualified: "border-violet-400/40 bg-violet-500/15 text-violet-200",
};

/**
 * Dedicated Tickets & Entry Card — Clear Spectator/Participant Entry Badge, Fee Breakdown & Portals.
 */
export function TicketsEntryCard({
  event,
  profile,
  registerUrl,
  officialUrl,
  entryLabel,
}: {
  event: SportingEvent;
  profile?: EventProfile;
  registerUrl: string | null;
  officialUrl: string | null;
  entryLabel: string;
}) {
  const summary = classifyTicketsAndEntry(event, profile, registerUrl, officialUrl);

  return (
    <section className="evp-bento-card" aria-labelledby="bento-tickets-heading" data-testid="bento-tickets-entry">
      <div className="evp-card-head">
        <div>
          <div className="evp-section-kicker inline-flex items-center gap-1.5">
            <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
            Tickets &amp; Entry
          </div>
          <h2 id="bento-tickets-heading">Spectator &amp; Athlete Entry</h2>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${ENTRY_BADGE_CLASSES[summary.badgeTone]}`}
          data-testid="entry-classification-badge"
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {summary.badgeLabel}
        </span>
        {entryLabel && (
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#d5dbee]">
            {entryLabel}
          </span>
        )}
      </div>

      {(summary.fee || summary.feeTiers.length > 0) && (
        <div className="mb-4 rounded-xl border border-[#2b3866] bg-[#091028] p-3.5 text-sm">
          {summary.fee && (
            <p className="font-bold text-[#ffd49c]">
              {summary.feeLabel}: {summary.fee}
            </p>
          )}
          {summary.feeTiers.length > 0 && (
            <ul className="mt-2 grid gap-1.5 text-xs text-[#d5dbee] sm:grid-cols-2">
              {summary.feeTiers.slice(0, 4).map((tier) => (
                <li key={tier.label} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                  <span className="text-[#a8b1c7]">{tier.label}</span>
                  <b className="text-white">{tier.amount}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {summary.ticketTiles.length > 0 && (
        <div className="evp-platform-grid">
          {summary.ticketTiles.map((p) => (
            <a
              key={`${p.id}-${p.url}`}
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="evp-platform-tile"
              style={{ "--plat-accent": p.accent } as React.CSSProperties}
              data-testid={`ticket-platform-${p.id}`}
            >
              <span className="evp-platform-logo">
                <PlatformBrandLogo id={p.id} className="h-8 w-8" />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm font-extrabold text-white">{p.name}</strong>
                <span className="block truncate text-xs text-[#a8b1c7]">{p.subtitle}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-white/60 evp-tile-arrow" aria-hidden="true" />
            </a>
          ))}
        </div>
      )}

      {summary.entryNote && (
        <p className="mt-4 text-xs leading-relaxed text-[#b5c3df]">{summary.entryNote}</p>
      )}
    </section>
  );
}

/**
 * Bento Card 2 — Matchday Logistics & Travel Hub (Google Maps + IRCTC + Flights + Hotels + Weather).
 */
export function MatchdayLogisticsCard({
  event,
  profile,
  heroPlace,
}: {
  event: SportingEvent;
  profile?: EventProfile;
  heroPlace: string;
}) {
  const venue = eventVenue(event, profile);
  const logistics = matchdayLogisticsUrls(venue.label, heroPlace || event.city || event.state_or_union_territory);
  const transit = [
    ["Nearest Rail", venue.travel?.nearest_railway],
    ["Local Transit", venue.travel?.local_transit],
    ["Nearest Airport", venue.travel?.nearest_airport],
  ].filter(([, text]) => Boolean(text));
  const notes = profile?.venue_notes?.text;

  return (
    <section className="evp-bento-card" aria-labelledby="bento-logistics-heading" data-testid="bento-logistics">
      <div className="evp-card-head">
        <div>
          <div className="evp-section-kicker inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            Matchday Logistics
          </div>
          <h2 id="bento-logistics-heading">Getting There &amp; Stay</h2>
        </div>
      </div>

      {venue.label && <p className="text-sm font-semibold text-white/95">{venue.label}</p>}

      {venue.destination ? (
        <form
          action="https://www.google.com/maps/dir/"
          target="_blank"
          rel="noopener noreferrer"
          method="get"
          autoComplete="off"
          className="evp-route-box"
          aria-label="Plan your journey"
        >
          <input type="hidden" name="api" value="1" />
          <input type="hidden" name="destination" value={venue.destination} />
          <div className="evp-route-fields">
            <label>
              <span>From</span>
              <input
                type="text"
                name="origin"
                placeholder="Your home, station or landmark"
                maxLength={150}
                autoComplete="off"
              />
            </label>
            <label>
              <span>By</span>
              <select name="travelmode" defaultValue="driving">
                <option value="driving">Car</option>
                <option value="transit">Train / Transit</option>
                <option value="bicycling">Bike</option>
                <option value="walking">Walk</option>
              </select>
            </label>
          </div>
          <button type="submit" className="evp-route-submit">
            <GoogleMapsLogo className="h-5 w-5 shrink-0" />
            <span>Open Directions &amp; Travel Time</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
          </button>
        </form>
      ) : (
        <p className="mt-2 text-sm text-[#a8b1c7]">
          {venue.multiple
            ? "Multi-venue tournament — select your host city below or open Google Maps for matchday travel."
            : "Exact stadium pin awaits organiser confirmation."}
        </p>
      )}

      {/* Matchday Strip */}
      <div className="evp-matchday-strip" aria-label="Matchday travel quick links">
        <a href={logistics.mapsUrl} target="_blank" rel="noopener noreferrer" className="evp-strip-tile">
          <GoogleMapsLogo className="h-6 w-6 shrink-0" />
          <span>Maps</span>
        </a>
        <a href={logistics.irctcUrl} target="_blank" rel="noopener noreferrer" className="evp-strip-tile">
          <IrctcLogo className="h-6 w-6 shrink-0" />
          <span>IRCTC Trains</span>
        </a>
        <a href={logistics.flightsUrl} target="_blank" rel="noopener noreferrer" className="evp-strip-tile">
          <GoogleFlightsLogo className="h-6 w-6 shrink-0" />
          <span>Flights</span>
        </a>
        <a href={logistics.hotelsUrl} target="_blank" rel="noopener noreferrer" className="evp-strip-tile">
          <GoogleHotelsLogo className="h-6 w-6 shrink-0" />
          <span>Hotels</span>
        </a>
        <a href={logistics.weatherUrl} target="_blank" rel="noopener noreferrer" className="evp-strip-tile">
          <WeatherLogo className="h-6 w-6 shrink-0" />
          <span>Weather</span>
        </a>
      </div>

      {(transit.length > 0 || notes) && (
        <details className="evp-plan-more">
          <summary>Venue &amp; local transport notes <ChevronDown aria-hidden="true" /></summary>
          {notes && <p className="mt-2 text-sm text-[#d5dbee]">{notes}</p>}
          {transit.length > 0 && (
            <dl>
              {transit.map(([lbl, text]) => (
                <div key={lbl}>
                  <dt>{lbl}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          )}
        </details>
      )}
    </section>
  );
}

type HypeChoice = "watching" | "attending" | "backing" | "tracking";

interface HypeNote {
  id: number;
  author_tag: string;
  note: string;
  created_at: string;
}

interface HypeStats {
  watching: number;
  attending: number;
  backing: number;
  tracking: number;
  total: number;
  user_choice: HypeChoice | null;
  poll?: {
    votes: Record<string, number>;
    total: number;
    user_option: number | null;
  };
  notes?: HypeNote[];
}

function outcomePollForEvent(eventName?: string | null, sport?: string | null, competitionLevel?: string | null) {
  const combined = `${eventName ?? ""} ${sport ?? ""} ${competitionLevel ?? ""}`.toLowerCase();
  if (/college|university|campus/.test(combined)) {
    return {
      question: "How does this campus showdown play out?",
      options: ["Host college dominates the podium", "Visiting challenger pulls an upset", "Decided in the final round"],
    };
  }
  if (/chess/.test(combined)) {
    return {
      question: "What decides the boards here?",
      options: ["Top seed takes clean gold", "Unseeded breakout upsets the field", "Dramatic final-round tiebreak"],
    };
  }
  return {
    question: "What defines this tournament?",
    options: ["Seeded favourites deliver gold", "Rising underdog takes the spotlight", "Nail-biter finish to the wire"],
  };
}

/**
 * Interactive Fan Community Hub backed by D1 `/api/events/:id/hype`:
 * 1) 4-way Role Check-In (Watching Live, At the Venue, Backing a College/Team, Tracking Results)
 * 2) 3-option Quick Match / Outcome Poll
 * 3) Moderated Community Roll Call / Hype Wall
 */
export function EventHypePoll({
  eventId,
  eventName,
  city,
  sport,
  competitionLevel,
  accentColor = "#ff9933",
}: {
  eventId: string;
  eventName?: string;
  city?: string | null;
  sport?: string;
  competitionLevel?: string | null;
  accentColor?: string;
}) {
  const visitorId = getVisitorId();
  const { bumpStreak } = useUserHub();
  const [stats, setStats] = useState<HypeStats>({
    watching: 0,
    attending: 0,
    backing: 0,
    tracking: 0,
    total: 0,
    user_choice: null,
    poll: { votes: { "0": 0, "1": 0, "2": 0 }, total: 0, user_option: null },
    notes: [],
  });
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"pulse" | "poll" | "wall">("pulse");
  const [authorTag, setAuthorTag] = useState(city && !/tba|tbc|multiple/i.test(city) ? `Checking in from ${city}` : "");
  const [noteInput, setNoteInput] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteSuccess, setNoteSuccess] = useState(false);

  const outcomePoll = outcomePollForEvent(eventName, sport, competitionLevel);

  useEffect(() => {
    let cancelled = false;
    const qs = visitorId ? `?visitor_id=${encodeURIComponent(visitorId)}` : "";
    fetch(`/api/events/${encodeURIComponent(eventId)}/hype${qs}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.total === "number") {
          setStats(data as HypeStats);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [eventId, visitorId]);

  const vote = async (choice: HypeChoice) => {
    if (busy || !visitorId) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/events/${encodeURIComponent(eventId)}/hype`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitor_id: visitorId, action: "checkin", choice }),
      });
      if (r.ok) {
        const data = (await r.json()) as HypeStats;
        setStats(data);
        bumpStreak();
      }
    } finally {
      setBusy(false);
    }
  };

  const voteOutcome = async (optionIdx: number) => {
    if (busy || !visitorId) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/events/${encodeURIComponent(eventId)}/hype`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitor_id: visitorId, action: "poll", option_index: optionIdx }),
      });
      if (r.ok) {
        const data = (await r.json()) as HypeStats;
        setStats(data);
        bumpStreak();
      }
    } finally {
      setBusy(false);
    }
  };

  const submitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoteError(null);
    setNoteSuccess(false);
    const trimmed = noteInput.trim();
    if (trimmed.length < 4) {
      setNoteError("Write at least 4 characters for the roll call.");
      return;
    }
    if (busy || !visitorId) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/events/${encodeURIComponent(eventId)}/hype`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visitor_id: visitorId,
          action: "note",
          author_tag: authorTag.trim() || "Fan Check-In",
          note: trimmed,
        }),
      });
      const j = await r.json();
      if (!r.ok) {
        setNoteError(j?.message ?? "Could not post fan note.");
        return;
      }
      setStats(j as HypeStats);
      setNoteInput("");
      setNoteSuccess(true);
      bumpStreak();
    } catch {
      setNoteError("Could not reach community wall right now.");
    } finally {
      setBusy(false);
    }
  };

  const options: { id: HypeChoice; label: string; count: number; Icon: typeof Tv }[] = [
    { id: "watching", label: "Watching Live", count: stats.watching, Icon: Tv },
    { id: "attending", label: "At the Venue", count: stats.attending, Icon: Ticket },
    { id: "backing", label: "Backing a College/Team", count: stats.backing ?? 0, Icon: GraduationCap },
    { id: "tracking", label: "Tracking Results", count: stats.tracking, Icon: Bell },
  ];
  const pollTotal = stats.poll?.total ?? 0;
  const notes = stats.notes ?? [];

  return (
    <div
      className="evp-hype-box"
      data-testid="event-hype-poll"
      style={{ "--hype-accent": accentColor } as React.CSSProperties}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-white">
            <Flame className="h-4 w-4 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
            Fan Community Hub {sport ? `· ${sport}` : ""}
          </span>
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#ffcf87] tabular-nums">
            {(Number(stats.total ?? 0) || 0).toLocaleString("en-IN")} checked in · {notes.length} notes
          </span>
        </div>

        <div className="inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-white/15 bg-[#081028] p-1 text-xs font-extrabold sm:rounded-full" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "pulse"}
            onClick={() => setTab("pulse")}
            className={`min-h-[38px] rounded-full px-3.5 py-2 transition-colors ${tab === "pulse" ? "bg-[#f97316] text-[#081028]" : "text-[#cbd5e1] hover:text-white"}`}
          >
            Role Check-In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "poll"}
            onClick={() => setTab("poll")}
            className={`min-h-[38px] rounded-full px-3.5 py-2 transition-colors ${tab === "poll" ? "bg-[#38bdf8] text-[#081028]" : "text-[#cbd5e1] hover:text-white"}`}
          >
            Outcome Poll
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "wall"}
            onClick={() => setTab("wall")}
            className={`min-h-[38px] rounded-full px-3.5 py-2 transition-colors ${tab === "wall" ? "bg-[#10b981] text-[#052e16]" : "text-[#cbd5e1] hover:text-white"}`}
          >
            Roll Call ({notes.length})
          </button>
        </div>
      </div>

      {tab === "pulse" ? (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {options.map(({ id, label, count, Icon }) => {
            const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
            const active = stats.user_choice === id;
            return (
              <button
                key={id}
                type="button"
                disabled={busy || !visitorId}
                aria-pressed={active}
                onClick={() => vote(id)}
                data-testid={`hype-checkin-${id}`}
                className={`evp-hype-opt${active ? " is-active" : ""}`}
              >
                <span className="evp-hype-bar transition-[width] duration-700" style={{ width: `${pct}%` }} aria-hidden="true" />
                <span className="relative z-10 flex items-center justify-between gap-2 text-xs font-bold text-white">
                  <span className="inline-flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {label}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums opacity-95">
                    {stats.total > 0 ? `${pct}% · ${count}` : count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      ) : tab === "poll" ? (
        <div className="mt-3">
          <p className="text-sm font-bold text-white">{outcomePoll.question}</p>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {outcomePoll.options.map((label, idx) => {
              const cnt = Number(stats.poll?.votes?.[String(idx)] ?? 0);
              const pct = pollTotal > 0 ? Math.round((cnt / pollTotal) * 100) : 0;
              const active = stats.poll?.user_option === idx;
              return (
                <button
                  key={label}
                  type="button"
                  disabled={busy || !visitorId}
                  aria-pressed={active}
                  onClick={() => voteOutcome(idx)}
                  data-testid={`hype-outcome-${idx}`}
                  className={`evp-hype-opt${active ? " is-active" : ""}`}
                >
                  <span className="evp-hype-bar transition-[width] duration-700" style={{ width: `${pct}%`, background: "rgba(56,189,248,0.22)" }} aria-hidden="true" />
                  <span className="relative z-10 flex items-center justify-between gap-2 text-xs font-bold text-white">
                    <span className="text-left">{label}</span>
                    <span className="font-mono text-[11px] tabular-nums shrink-0">{pollTotal > 0 ? `${pct}%` : cnt}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3" data-testid="event-roll-call">
          <form onSubmit={submitNote} className="grid grid-cols-1 gap-2 sm:grid-cols-[180px_1fr_auto]">
            <input
              type="text"
              maxLength={40}
              value={authorTag}
              onChange={(e) => setAuthorTag(e.target.value)}
              placeholder="City or College"
              aria-label="Your City or College"
              className="h-9 rounded-lg border border-white/15 bg-[#081028] px-3 text-xs font-semibold text-white placeholder:text-slate-400"
            />
            <input
              type="text"
              maxLength={160}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Share a roll-call note (e.g., Rooting for C.M. College!)"
              aria-label="Roll call cheering note"
              className="h-9 rounded-lg border border-white/15 bg-[#081028] px-3 text-xs text-white placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#f97316] px-4 text-xs font-extrabold text-[#081028] hover:brightness-110 disabled:opacity-50"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              Post Roll Call
            </button>
          </form>
          {noteError && <p className="text-xs font-semibold text-red-300">{noteError}</p>}
          {noteSuccess && <p className="text-xs font-semibold text-emerald-300">Check-in posted to Roll Call!</p>}
          {notes.length > 0 ? (
            <ul className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2">
              {notes.map((n) => (
                <li key={n.id} className="rounded-xl border border-white/10 bg-[#081028]/80 px-3 py-2 text-xs">
                  <span className="font-extrabold text-[#38bdf8]">{n.author_tag}</span>
                  <p className="mt-0.5 text-slate-200">{n.note}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-300">
              No fan notes yet — drop the first city or college check-in above.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export interface ScheduleEntry {
  dateLabel: string;
  label: string;
  detail?: string;
  provisional?: boolean;
}

export function InteractiveSchedule({ items, formatBullets }: { items: ScheduleEntry[]; formatBullets?: string[] }) {
  const [selected, setSelected] = useState(-1);
  if (!items.length && !formatBullets?.length) return null;
  const visible = items[selected] ? [items[selected]] : items;
  return (
    <>
      {items.length > 1 && (
        <div className="evp-days" role="group" aria-label="Filter schedule by date">
          {["All dates", ...items.map((item) => item.dateLabel)].map((label, i) => (
            <button key={i} type="button" aria-pressed={selected === i - 1} onClick={() => setSelected(i - 1)}>
              {label}
            </button>
          ))}
        </div>
      )}
      <ol className="evp-timeline" aria-live="polite">
        {visible.map((item, i) => (
          <li key={i}>
            <time>{item.dateLabel}</time>
            <div>
              <h3>{item.label}{item.provisional && <span className="evp-provisional">Provisional</span>}</h3>
              {item.detail && <p>{item.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
      {!!formatBullets?.length && (
        <details className="evp-plan-more">
          <summary>Competition format <ChevronDown aria-hidden="true" /></summary>
          <ul className="evp-bullets">{formatBullets.map((text, i) => <li key={i}>{text}</li>)}</ul>
        </details>
      )}
    </>
  );
}
