import { athleteDirectoryHref } from "@/lib/seo";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import {
  Award, Building2, CalendarDays, ChevronDown, Clock, ExternalLink,
  IndianRupee, Layers, MapPin, Newspaper, Radio, ShieldCheck, Trophy, Users,
} from "lucide-react";

import { formatCityTierLabel } from "@shared/india-cities";
import {eventBrief,startStamp} from "@shared/coverage";
import {eventPhoto} from "@shared/event-photo";
import {TOURNAMENT_EDITIONS, type Edition} from "@shared/tournament";
import {TournamentResults, useTournament} from "@/components/tournament-results";
import {EventFacts,EventFaqsSection,CardPhoto,SportPhoto} from "@/components/events/coverage";
import credits from "@/data/live-photo-credits.json";
import {
  SEEDED_REGISTER_URLS, cleanSportLabel, dedupePlaceParts, eventCanonicalPath, eventCanonicalSlug, eventMetaDescription,
  eventMetaTitle, isTentative, todayIstIso,
} from "@shared/events-directory";
import { focusedHubPath, hubSportOf, slugify } from "@shared/events-hubs";
import {
  computeEntryState, fallbackEventPageModel, getEditionLink, getEventProfile, unpublishedLedger,
} from "@shared/event-profiles";
import { Container } from "@/components/site";
import { SportIcon } from "@/components/events/sport-icons";
import type { DirectoryPageEvent, SportingEvent } from "@/components/events/events-types";
import { EventCounters } from "@/components/events/event-counters";
import { EventAthletes } from "@/components/events/event-athletes";
import { directorySources, detectWatchPlatforms, publicLink } from "@/components/events/event-plan";
import { formatRefreshDate, sourceLabel } from "@/components/events/event-modal-helpers";
import {
  EventActionHub, EventHypePoll, InteractiveSchedule, MatchdayLogisticsCard,
  TicketsEntryCard, WatchLiveCard,
} from "@/components/events/event-action-hub";
import { eventDateLine, formatEventDateBadge } from "@/components/events/events-directory";
import { useEventResult } from "@/components/events/event-results";
import {HUB_SPORT_IMAGE_CREDITS} from "@/components/events/events-hub-model";
import {NewsEditorialCard} from "@/components/events/sport-editorial-card";
import { resolveNewsMedia } from "@/lib/news-media";
import {hasFilters,coveredSeo,updateClientSeo,readSsrData} from "@/lib/seo";
import {
  buildTimeline, daysBetween, dedupeHeroChips, entryDeadline,
  goodToKnowBullets, heroDateLabel, liveCountdownState, placeLabel, sportHeroColor, statusLabel,
} from "@/components/events/event-detail-helpers";
import "./event-detail.css";

function cleanPublicSourceText(raw: string): string {
  return raw
    .replace(/\s*\([^)]*(?:labelled|school reporting|official social|aggregator|primary|news|editorial|partial)[^)]*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

const isNotPublished = (v: string | undefined) => !v || /^(not published|TBA|TBC|unknown|N\/A|[-–—]$)/i.test(v.trim());
const isStadiumSport = (sport: string) => /cricket|football|hockey|multi-sport|athletic/i.test(sport);

interface EventNewsItem {
  slug: string;
  title: string;
  dek: string;
  image: string;
  date: string;
  sport: string;
  matchReason: string;
}

function EventTournamentExplorer({ edition }: { edition: Edition }) {
  const model = useTournament(edition);
  return <TournamentResults model={model} />;
}

export function EventDetail() {
  const params = useParams<{ id?: string; slug?: string }>();
  const id = params.id ?? params.slug ?? "";
  const ssrInit = useMemo(() => {
    const ssr = readSsrData<{ kind?: string; event?: SportingEvent; directory?: DirectoryPageEvent[] }>();
    if (ssr?.kind !== "event-detail" || !ssr.event || !id) return null;
    if (ssr.event.event_id === id || eventCanonicalSlug(ssr.event.event_name) === id) return ssr;
    return null;
  }, [id]);

  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const today=todayIstIso();

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const eventQuery = useQuery<SportingEvent | null>({
    queryKey: ["/api/events", encodeURIComponent(id)],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/events/${encodeURIComponent(id)}`, { signal });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("Couldn’t load event");
      return response.json();
    },
    refetchInterval:120_000,
    initialData: ssrInit?.event,
    staleTime: 60_000,
  });
  const ev = eventQuery.data ?? null;

  const { data: eventNewsData } = useQuery<{ news: EventNewsItem[] }>({
    queryKey: ["/api/events", encodeURIComponent(ev?.event_id ?? ""), "news"],
    queryFn: async ({ signal }) => {
      const res = await fetch(`/api/events/${encodeURIComponent(ev!.event_id)}/news`, { signal });
      if (!res.ok) return { news: [] };
      return res.json();
    },
    enabled: !!ev?.event_id,
    staleTime: 120_000,
  });
  const eventNews = eventNewsData?.news ?? [];

  const { data: directoryData } = useQuery<{ events: DirectoryPageEvent[] }>({
    queryKey: ["/api/events/directory"],
    initialData: () =>
      Array.isArray(ssrInit?.directory) && ssrInit.directory.length ? { events: ssrInit.directory } : undefined,
    staleTime: 300_000,
  });
  const directory = directoryData?.events ?? [];

  useEffect(() => {
    document.body.classList.add("event-page");
    return () => document.body.classList.remove("event-page");
  }, []);

  useEffect(() => {
    const path = window.location.pathname;
    if (!ev || !(path === `/events/${id}` || path === `/major-events/${id}`)) return;
    const page = coveredSeo(ev, today);
    updateClientSeo(path + window.location.search, { ...page, noindex: page.noindex || hasFilters(window.location.search) });
  },[ev,id,today]);
  const dirRow = useMemo(() => directory.find((d) => d.event_id === ev?.event_id), [directory, ev]);
  const results = useEventResult(ev, today);
  const editionLink = ev ? getEditionLink(ev.event_id) : undefined;
  const edition = directory.find((d) => d.event_id === editionLink?.event_id);

  const related = useMemo(() => {
    if (!ev) return [];
    const monthOf = (s: string | null | undefined) => (s ?? "").slice(0, 7);
    return directory
      .filter((d) => d.event_id !== ev.event_id && d.event_id !== getEditionLink(ev.event_id)?.event_id)
      .map((d) => ({
        ev: d,
        score:
          (ev.city && d.city === ev.city && !/multiple|TBA|TBC/i.test(ev.city) ? 6 : 0) +
          (d.sport === ev.sport ? 3 : 0) +
          (ev.state_or_union_territory && d.state_or_union_territory === ev.state_or_union_territory ? 2 : 0) +
          (ev.start_date && monthOf(d.start_date) === monthOf(ev.start_date) ? 1 : 0),
      }))
      .filter((r) => r.score > 0 && !["cancelled", "postponed"].includes(r.ev.live_status))
      .sort(
        (a, b) =>
          Number(a.ev.live_status === "completed") - Number(b.ev.live_status === "completed") ||
          b.score - a.score ||
          (a.ev.live_status === "completed" ? -1 : 1) *
            (a.ev.start_date ?? "9999").localeCompare(b.ev.start_date ?? "9999"),
      )
      .slice(0, 6)
      .map((r) => r.ev);
  }, [directory, ev]);

  if (!ev && eventQuery.isError) {
    return (
      <div className="evp">
        <Container>
          <div className="evp-loading" role="alert">
            <p>We couldn’t load this event. Check your connection and try again.</p>
            <button type="button" className="evp-btn evp-primary" onClick={() => eventQuery.refetch()}>
              Try again
            </button>
          </div>
        </Container>
      </div>
    );
  }
  if (eventQuery.data === null) {
    return (
      <div className="evp">
        <Container>
          <div className="evp-loading">
            <p>Event not found</p>
            <Link className="evp-btn evp-ghost" href="/events">
              Back to all events
            </Link>
          </div>
        </Container>
      </div>
    );
  }
  if (!ev) {
    return (
      <div className="evp">
        <Container>
          <div className="evp-loading">Loading event…</div>
        </Container>
      </div>
    );
  }

  const profile = getEventProfile(ev.event_id);
  const statusWord = statusLabel(ev, dirRow ?? null, today);
  const countdown = liveCountdownState(ev, today, nowMs);
  const start=startStamp(ev);
  if(start && countdown.kind==="upcoming") {
    const minutes=Math.max(0,Math.ceil((Date.parse(start)-nowMs)/60000));
    countdown.days=Math.floor(minutes/1440);
    countdown.hours=Math.floor(minutes/60)%24;
    countdown.minutes=minutes%60;
  }
  const lane = dirRow?.lane ?? (ev.follow_or_participate === "participate" || ev.follow_or_participate === "both" ? "participate" : "follow");
  const timeline = buildTimeline(ev, dirRow ?? null, results, today);
  const deadline = entryDeadline(ev, dirRow ?? null);
  const officialUrl = profile?.suppress_directory_fields.includes("official_event_url")
    ? null
    : publicLink(ev.official_event_url);
  const available = (statusWord === "Upcoming" || statusWord === "On now") && (!deadline || deadline >= today);
  const entry = profile ? computeEntryState(profile, today) : null;
  const registerUrl =
    (entry ? entry.goingAllowed : lane === "participate" && available) &&
    !profile?.suppress_directory_fields.includes("registration_url")
      ? publicLink(ev.registration_url ?? SEEDED_REGISTER_URLS[ev.event_id])
      : null;

  const fee = ev.price_or_registration_fee || null;
  const feePublished = !!fee && !isNotPublished(fee);
  const deadlineDays = deadline ? daysBetween(today, deadline) : null;

  const fallback = profile
    ? null
    : fallbackEventPageModel(ev, {
        today,
        lane,
        liveStatus: String(dirRow?.live_status ?? statusWord.toLowerCase()),
        deadline,
        registerUrl,
        officialUrl,
        timelineCount: timeline.length,
        relatedCount: related.length,
      });
  const entryLabel = entry?.label ?? fallback?.entryLabel ?? "";

  const title=ev.event_name;
  const brief=eventBrief(ev,today);
  const sportLabel = cleanSportLabel(profile?.display.sportLabel ?? ev.sport);
  const levelLabel = profile?.display.levelLabel ?? ev.competition_level;
  const heroPlace = profile?.display.cityLabel ?? placeLabel(ev.city, ev.state_or_union_territory, ev.country, "");
  const dateLabel = ev.data_verified_at ? eventDateLine(ev,today) : profile?.display.dateLabel ?? eventDateLine(ev, today);
  const cityHref =
    !profile?.suppress_directory_fields.includes("city") && ev.city ? focusedHubPath({ city: ev.city }) : null;
  const tierBadge = formatCityTierLabel(ev.city_tier);
  const heroChips = dedupeHeroChips(statusWord, [sportLabel, levelLabel, tierBadge || ""].filter(Boolean));
  const heroImage={generic:true,credit:[...credits,...HUB_SPORT_IMAGE_CREDITS].find(c=>c.file===eventPhoto(ev))?.credit_line};
  const officialHref = publicLink(profile?.organiser.url) ?? officialUrl;
  const references = profile ? [] : directorySources(ev.source_urls);
  const ledger = profile ? unpublishedLedger(profile) : (fallback?.unpublished ?? []);
  const bullets = profile ? [] : goodToKnowBullets(ev);

  const tentativeSuffix = isTentative(ev) ? " (Tentative)" : "";
  const withTentative = (label: string) => (label.includes("Tentative") ? label : `${label}${tentativeSuffix}`);

  const prizeDisplay =
    profile?.prizes.find((p) => /prize/i.test(p.label) && !isNotPublished(p.detail ?? p.value))?.detail ??
    profile?.prizes.find((p) => /prize/i.test(p.label))?.value ??
    ev.prize_pool ??
    null;

  const feeDisplay =
    feePublished
      ? fee
      : profile?.fee_tiers.length
        ? `${profile.fee_tiers[0].label}: ${profile.fee_tiers[0].amount}`
        : profile?.entry_rows.find((r) => /fee/i.test(r.label) && !isNotPublished(r.value))?.value ??
          (lane === "follow" ? "Spectator access" : null);

  const rawProfileDeadline = profile?.entry_rows.find((r) => /deadline/i.test(r.label))?.value;
  const hasRealProfileDeadline =
    Boolean(rawProfileDeadline) &&
    !isNotPublished(rawProfileDeadline) &&
    !/check official|not announced|tba|tbc/i.test(rawProfileDeadline ?? "");

  const deadlineDisplay = deadline
    ? `${formatEventDateBadge(deadline)}${
        deadlineDays !== null && deadlineDays >= 0
          ? deadlineDays === 0
            ? " · Closes today"
            : ` · ${deadlineDays}d left`
          : " · Closed"
      }`
    : hasRealProfileDeadline
      ? rawProfileDeadline!
      : null;

  const { broadcastSummary } = detectWatchPlatforms(ev, profile, officialHref);
  const [sportAccent] = sportHeroColor(ev.sport);
  const hasExactSpan = ev.date_precision === "EXACT" && Boolean(ev.start_date);
  const spanDays = hasExactSpan && ev.start_date && ev.end_date ? Math.max(1, daysBetween(ev.start_date, ev.end_date) + 1) : null;
  const durationOrDisciplineValue =
    spanDays !== null
      ? statusWord === "On now"
        ? `Happening now · ${spanDays}-day tournament`
        : spanDays === 1
          ? "Single-day championship"
          : `${spanDays}-day tournament`
      : ev.sport_category && ev.sport_category !== sportLabel
        ? `${sportLabel} · ${ev.sport_category}`
        : sportLabel;

  const eligibilityText =
    profile?.eligibility_summary?.text ??
    ev.eligibility ??
    ([ev.gender_category, ev.age_category].filter(Boolean).join(" · ") || "Open / Federation rules");

  const venueDistrictLocation = dedupePlaceParts(
    profile?.display.venueLabel || ev.venue,
    heroPlace,
    ev.district && ev.district !== ev.city ? `${ev.district} dist.` : null,
    tierBadge,
  ).join(" · ");

  const scheduleItems = profile
    ? profile.schedule_items.map((item) => ({
        dateLabel: item.dateLabel,
        label: item.label,
        detail: item.detail,
        provisional: item.provisional,
      }))
    : timeline.map((e) => ({
        dateLabel: e.title,
        label: e.sub ?? e.title,
        detail: e.badge ?? undefined,
      }));

  // Visual 4-stage milestone stepper derived from timeline / event status
  const milestoneDoneIdx =
    statusWord === "Completed"
      ? 3
      : statusWord === "On now"
        ? 2
        : deadline && deadline < today
          ? 1
          : 0;
  const milestones = ["Registration", "Opening", "Main Rounds", "Finals"];

  return (
    <div className="evp">
      <Container>
        <nav className="evp-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href="/events">Events</Link>
          <span aria-hidden="true">/</span>
          <b>{title}</b>
        </nav>

        {/* Visual Hero Header */}
        <section
          data-testid="event-hero"
          className="relative overflow-hidden rounded-3xl bg-[#0B1222] p-6 text-white shadow-[0_18px_48px_rgba(0,0,0,0.34)] sm:p-8 lg:p-10"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[4px] bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />
          <SportPhoto event={ev} eager className="pointer-events-none absolute inset-0 h-full w-full opacity-85"/>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060C1A] via-[#060C1A]/80 to-[#060C1A]/40" />

          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2" data-nosnippet>
                <span className={`evp-chip evp-status${statusWord === "On now" ? " is-live" : ""}`}>
                  {statusWord === "On now" && <span className="evp-live-dot" aria-hidden="true" />}
                  {statusWord.toUpperCase()}
                </span>
                {heroChips.map((label) =>
                  label === sportLabel ? (
                    <Link
                      key={label}
                      href={`/events/sport/${slugify(hubSportOf(ev.sport))}`}
                      className="evp-chip inline-flex items-center gap-1.5 hover:bg-white/20"
                    >
                      <SportIcon name={ev.sport} className="h-4 w-4 shrink-0" />
                      {label}
                    </Link>
                  ) : (
                    <span key={label} className="evp-chip inline-flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                      {label}
                    </span>
                  ),
                )}
              </div>

              <h1 className="mt-4 break-words font-display text-2xl font-bold leading-[1.08] tracking-tight text-white sm:text-4xl lg:text-5xl">
                {title}
              </h1>
              <p className="mt-2 font-bold text-amber-300">{brief.banner}</p>

              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm font-semibold text-white/85">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  {withTentative(heroDateLabel(ev, today)) || dateLabel}
                </span>
                {heroPlace && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-amber-300" aria-hidden="true" />
                    {cityHref ? (
                      <Link className="underline underline-offset-4 hover:text-amber-200" href={cityHref}>
                        {heroPlace}
                      </Link>
                    ) : (
                      heroPlace
                    )}
                  </span>
                )}
              </p>

              {officialHref && (
                <div className="mt-5">
                  <a
                    className="evp-hero-cta"
                    href={officialHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="hero-official-cta"
                  >
                    {profile?.organiser.ctaLabel ?? "Official Website"}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>

            {/* Live Countdown / Status Timer Box */}
            <div className="evp-countdown-box" data-testid="hero-countdown">
              {countdown.kind==="upcoming"&&!start?<b>Start time TBA</b>:countdown.kind==="upcoming" ? (
                <>
                  <span className="evp-countdown-kicker">STARTS IN</span>
                  <div className="evp-countdown-digits">
                    <div>
                      <b>{countdown.days}</b>
                      <small>DAYS</small>
                    </div>
                    <span>:</span>
                    <div>
                      <b>{String(countdown.hours).padStart(2, "0")}</b>
                      <small>HRS</small>
                    </div>
                    <span>:</span>
                    <div>
                      <b>{String(countdown.minutes).padStart(2, "0")}</b>
                      <small>MINS</small>
                    </div>
                  </div>
                </>
              ) : countdown.kind === "ongoing" ? (
                <div className="flex items-center gap-2.5">
                  <span className="evp-live-dot" aria-hidden="true" />
                  <div>
                    <span className="evp-countdown-kicker">HAPPENING NOW</span>
                    <b className="block font-display text-2xl font-extrabold text-white">{countdown.label}</b>
                  </div>
                </div>
              ) : (
                <div>
                  <span className="evp-countdown-kicker">TIMELINE</span>
                  <b className="block font-display text-lg font-extrabold text-white">{countdown.label}</b>
                </div>
              )}
            </div>
          </div>
        </section>

        <EventFacts event={ev} today={today} nowMs={nowMs} nextEdition={readSsrData<{ nextEdition?: { label: string; href: string } }>()?.nextEdition}/>
        {TOURNAMENT_EDITIONS[ev.event_id] && (
          <EventTournamentExplorer edition={TOURNAMENT_EDITIONS[ev.event_id]} />
        )}
        {/* Single Clean Action Bar + Elevated Interactive Fan Pulse */}
        <EventActionHub
          key={ev.event_id}
          event={ev}
          profile={profile}
          dateLabel={dateLabel}
          registerUrl={registerUrl}
          officialUrl={officialHref}
        />

        <EventHypePoll
          eventId={ev.event_id}
          eventName={ev.event_name}
          city={ev.city}
          sport={sportLabel}
          competitionLevel={ev.competition_level}
          accentColor={sportAccent}
        />

        {/* BENTO GRID OF EVERYTHING ABOUT THIS EVENT */}
        <div className="evp-bento-grid">
          {/* Card 1 — Watch Live & Streams (Federation YouTube, OTT Partners & Smart YouTube Search) */}
          <WatchLiveCard event={ev} profile={profile} officialUrl={officialHref} />

          {/* Card 2 — Tickets & Athlete/Spectator Entry Badge */}
          <TicketsEntryCard
            event={ev}
            profile={profile}
            registerUrl={registerUrl}
            officialUrl={officialHref}
            entryLabel={statusWord === "Completed" ? "" : entryLabel}
          />

          {/* Card 3 — Matchday Logistics & Travel Hub (Google Maps + IRCTC + Flights + Hotels + Weather) */}
          <MatchdayLogisticsCard event={ev} profile={profile} heroPlace={heroPlace} />

          {/* Card 4 — Event Specs & Prize Breakdown */}
          <section className="evp-bento-card evp-bento-span2" aria-labelledby="bento-specs-heading" data-testid="bento-specs">
            <div className="evp-card-head">
              <div>
                <div className="evp-section-kicker inline-flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                  Specs &amp; Breakdown
                </div>
                <h2 id="bento-specs-heading">Event Specs &amp; Prize Breakdown</h2>
              </div>
              {registerUrl && (
                <a href={registerUrl} target="_blank" rel="noopener noreferrer" className="evp-btn evp-primary">
                  Register on official portal <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="evp-spec-grid">
              <div className="evp-spec-tile">
                <Trophy className="h-5 w-5 text-[#ffb866]" aria-hidden="true" />
                <div>
                  <small>Prize Pool &amp; Honours</small>
                  <b>{prizeDisplay || "National / Federation honours"}</b>
                </div>
              </div>
              {feeDisplay ? (
                <div className="evp-spec-tile">
                  <IndianRupee className="h-5 w-5 text-[#2fd07f]" aria-hidden="true" />
                  <div>
                    <small>Entry &amp; Access</small>
                    <b>{feeDisplay}</b>
                  </div>
                </div>
              ) : (
                <div className="evp-spec-tile">
                  <Radio className="h-5 w-5 text-[#2fd07f]" aria-hidden="true" />
                  <div>
                    <small>Viewing in India</small>
                    <b>{broadcastSummary}</b>
                  </div>
                </div>
              )}
              {deadlineDisplay ? (
                <div className="evp-spec-tile">
                  <Clock className="h-5 w-5 text-[#93c5fd]" aria-hidden="true" />
                  <div>
                    <small>Registration Deadline</small>
                    <b>{deadlineDisplay}</b>
                  </div>
                </div>
              ) : (
                <div className="evp-spec-tile">
                  <CalendarDays className="h-5 w-5 text-[#93c5fd]" aria-hidden="true" />
                  <div>
                    <small>{spanDays !== null ? "Live Day & Duration" : "Sport Discipline"}</small>
                    <b>{durationOrDisciplineValue}</b>
                  </div>
                </div>
              )}
              <div className="evp-spec-tile">
                <ShieldCheck className="h-5 w-5 text-[#f472b6]" aria-hidden="true" />
                <div>
                  <small>Format &amp; Eligibility</small>
                  <b>{eligibilityText}</b>
                </div>
              </div>
              <div className="evp-spec-tile">
                <Building2 className="h-5 w-5 text-[#fbbf24]" aria-hidden="true" />
                <div>
                  <small>Venue, District &amp; Tier</small>
                  <b>{venueDistrictLocation || "Verified India host"}</b>
                </div>
              </div>
              <div className="evp-spec-tile">
                <Award className="h-5 w-5 text-[#38bdf8]" aria-hidden="true" />
                <div>
                  <small>Organiser / Federation</small>
                  <b>{profile ? profile.organiser.name : ev.organizer || ev.governing_federation || "Official body"}</b>
                </div>
              </div>
            </div>

            {/* Highlights & Expandable Deep Brief / Categories */}
            {profile?.highlight_tiles?.length ? (
              <div className="evp-highlights">
                {profile.highlight_tiles.map((t) => (
                  <div key={t.label} className="evp-highlight">
                    <b>{t.value}</b>
                    <span>{t.label}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {(profile?.about_long?.length || ev.event_description || bullets.length > 0 || profile?.categories?.length) && (
              <div className="mt-5 border-t border-[#2a3157] pt-4">
                <p className="text-sm leading-relaxed text-[#d5dbee]">
                  {profile ? profile.about_long[0]?.text : ev.event_description}
                </p>
                {((profile?.about_long?.length ?? 0) > 1 || (profile?.categories?.length ?? 0) > 0 || bullets.length > 0) && (
                  <button
                    type="button"
                    onClick={() => setAboutExpanded((v) => !v)}
                    className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-[#ffcf87] hover:bg-white/10"
                  >
                    {aboutExpanded ? "Hide detailed breakdown" : "View full format, categories & brief"}
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${aboutExpanded ? "rotate-180" : ""}`} />
                  </button>
                )}
                {aboutExpanded && (
                  <div className="mt-4 space-y-4">
                    {profile?.about_long.slice(1).map((p, i) => (
                      <p key={i} className="text-sm leading-relaxed text-[#c6cede]">
                        {p.text}
                      </p>
                    ))}
                    {bullets.length > 0 && (
                      <ul className="evp-bullets">
                        {bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    )}
                    {profile?.categories.length ? (
                      <div className="evp-categories">
                        {profile.categories.map((c) => (
                          <article key={c.name} className="evp-category">
                            <h3>{c.name}</h3>
                            <p>{c.detail}</p>
                            {c.eligibility && <p className="evp-cat-meta">Eligibility: {c.eligibility}</p>}
                            {(c.fee || c.deadlineLabel) && (
                              <p className="evp-cat-meta">
                                {[c.fee ? `Fee: ${c.fee}` : null, c.deadlineLabel ? `Deadline: ${c.deadlineLabel}` : null].filter(Boolean).join(" · ")}
                              </p>
                            )}
                          </article>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Key Dates & Interactive Schedule */}
          <section className="evp-bento-card evp-bento-span2" aria-labelledby="bento-schedule-heading" data-testid="event-timeline">
            <div className="evp-card-head">
              <div>
                <div className="evp-section-kicker inline-flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  Key Dates &amp; Format
                </div>
                <h2 id="bento-schedule-heading">Tournament Schedule</h2>
              </div>
              {!profile && ev.date_precision === "EXACT" && ev.date_status === "CONFIRMED" && (
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                  Verified dates
                </span>
              )}
            </div>

            {/* Milestone Stepper Bar */}
            <div className="evp-milestones" aria-label="Tournament stage progress">
              {milestones.map((m, idx) => (
                <div
                  key={m}
                  className={`evp-milestone${idx < milestoneDoneIdx ? " is-done" : idx === milestoneDoneIdx ? " is-now" : ""}`}
                >
                  <span className="evp-milestone-dot" aria-hidden="true" />
                  <small>{m}</small>
                </div>
              ))}
            </div>

            <InteractiveSchedule
              items={scheduleItems}
              formatBullets={
                profile
                  ? profile.format_bullets.map((b) => b.text)
                  : ev.competition_format
                    ? [ev.competition_format]
                    : []
              }
            />

            {results.length > 0 && (
              <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4" data-testid="event-result">
                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">Verified Match Centre Result</p>
                {results.map((r, i) => (
                  <p key={r.id ?? i} className="mt-1 text-sm font-bold text-white">
                    {r.headline} {r.score_text ? `· ${r.score_text}` : ""}
                  </p>
                ))}
              </div>
            )}

            {/* Real entry / Going confirmation when server marks entry open */}
            <div className="mt-4">
              <EventCounters
                eventId={ev.event_id}
                variant="rail"
                goingLabel={entry?.goingLabel}
                showGoingWhenUnavailable={false}
                showFollow={false}
              />
            </div>
          </section>
        </div>

        {/* Card 5 — Athletes & Teams + Latest News + Related Events */}
        <div className="space-y-6 pb-10">
          <EventAthletes sport={ev.sport} state={ev.state_or_union_territory} district={ev.district} />

          {/* Latest News & Updates Strip */}
          <section aria-label="Latest news and updates" data-testid="event-news-updates" className="evp-bento-card">
            <div className="evp-card-head">
              <div>
                <div className="evp-section-kicker inline-flex items-center gap-1.5">
                  <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
                  Desk Coverage
                </div>
                <h2>Latest News &amp; Updates</h2>
              </div>
              <Link href="/news" className="evp-mini-link">
                All Indian sports news <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            {eventNews.length > 0 ? (
              <div className="evp-news-grid">
                {eventNews.map((n) => (
                  <article key={n.slug} className="evp-news-card">
                    <Link href={`/news/${n.slug}`} className="evp-news-link">
                      <div className="evp-news-thumb">
                        {(() => {
                          const resolved = resolveNewsMedia({
                            slug: n.slug,
                            title: n.title,
                            dek: n.dek,
                            sport: n.sport || ev.sport,
                            image: n.image,
                          });
                          return resolved.mode === "photo" && resolved.src ? (
                            <img src={resolved.src} alt={n.title} loading="lazy" className="h-full w-full object-cover object-[50%_20%]" />
                          ) : (
                            <NewsEditorialCard categoryBadge={resolved.categoryBadge} sport={resolved.sport} compact />
                          );
                        })()}
                        {(() => { const spDisp = cleanSportLabel(n.matchReason || n.sport); return spDisp ? <span className="evp-news-badge">{spDisp}</span> : null; })()}
                      </div>
                      <div className="evp-news-body">
                        <small>{[cleanSportLabel(n.sport), n.date].filter(Boolean).join(" · ")}</small>
                        <h3>{n.title}</h3>
                        {n.dek && <p>{n.dek}</p>}
                      </div>
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#a8b1c7]">
                Follow{" "}
                <Link href="/news" className="font-bold text-[#ffcf87] underline underline-offset-4">
                  The Momentum India Desk
                </Link>{" "}
                for verified coverage across {sportLabel} and {heroPlace || "Indian sport"}.
              </p>
            )}
          </section>

          {/* Related Events */}
          <section aria-label="Related events" data-testid="event-related">
            <div className="evp-section-kicker inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Keep exploring
            </div>
            <h2 className="evp-related-head">Related events</h2>
            <div className="mb-4 flex flex-wrap gap-2">
              {ev.state_or_union_territory && !/multiple|india|pan-india/i.test(ev.state_or_union_territory) && (
                <Link
                  href={`/events/state/${slugify(ev.state_or_union_territory)}`}
                  className="rounded-full border border-sky-400/35 bg-sky-500/10 px-3.5 py-1.5 text-xs font-semibold text-sky-300 transition hover:border-sky-400 hover:bg-sky-500/20 hover:text-white"
                >
                  More in {ev.state_or_union_territory} →
                </Link>
              )}
              <Link
                href={`/events/sport/${slugify(hubSportOf(ev.sport))}`}
                className="rounded-full border border-orange-400/35 bg-orange-500/10 px-3.5 py-1.5 text-xs font-semibold text-orange-300 transition hover:border-orange-400 hover:bg-orange-500/20 hover:text-white"
              >
                All {sportLabel} events →
              </Link>
              <Link
                href={athleteDirectoryHref(hubSportOf(ev.sport))}
                className="rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:text-white"
              >
                Indian {sportLabel} athletes →
              </Link>
            </div>
            {editionLink && (
              <ul className="evp-related mb-4">
                <li>
                  <article className="evp-rel" data-testid="event-edition-link">
                    <Link href={edition ? eventCanonicalPath(edition) : `/events/${editionLink.event_id}`}>
                      <div className="evp-rel-body">
                        <small>{editionLink.relation}</small>
                        <h3>{editionLink.label}</h3>
                        <p>Linked tournament edition in The Momentum India calendar.</p>
                      </div>
                    </Link>
                  </article>
                </li>
              </ul>
            )}
            {related.length > 0 ? (
              <ul className="evp-related">
                {related.map((r) => {
                  const rStatus =
                    r.live_status === "upcoming"
                      ? "Upcoming"
                      : r.live_status === "ongoing"
                        ? "On now"
                        : r.live_status === "completed"
                          ? "Completed"
                          : "Dates TBA";
                  return (
                    <li key={r.event_id}>
                      <article className="evp-rel">
                        <Link href={eventCanonicalPath(r)}>
                          <div className="aspect-[16/9] w-full overflow-hidden bg-[#0a1638]">
                            <CardPhoto event={r}/>
                          </div>
                          <div className="evp-rel-body">
                            <small>{rStatus}</small>
                            <h3>{r.event_name}</h3>
                            <p>
                              {eventDateLine(r, today)} · {placeLabel(r.city, r.state_or_union_territory)}
                            </p>
                          </div>
                        </Link>
                      </article>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="evp-bento-card">
                <p className="text-sm text-[#a8b1c7]">Browse all upcoming Pan-India tournaments in the directory.</p>
              </div>
            )}
          </section>

          <section className="my-5 border-t py-4 text-sm" data-nosnippet>
            <h3 className="font-semibold">Sources &amp; last verified</h3>
            {(ev.data_verified_at||ev.last_verified_at)&&<p>{formatRefreshDate(ev.data_verified_at||ev.last_verified_at)}</p>}
            {(JSON.parse(ev.links_json||"[]") as {url:string;fields:string[];at:string}[]).map(link=>
              <p key={link.url}><a className="underline" href={link.url} target="_blank" rel="noopener noreferrer">{sourceLabel(link.url).title}</a> · {link.fields.join(", ")} · {formatRefreshDate(link.at)}</p>)}
            {!JSON.parse(ev.links_json||"[]").length&&officialHref&&<a className="underline" href={officialHref} rel="noopener noreferrer">{sourceLabel(officialHref).title}</a>}
          </section>
          {/* Collapsed Sources Accordion (Newspaper citations & verification ledger tucked cleanly away) */}
          <details className="evp-sources-accordion" data-testid="event-sources-accordion" data-nosnippet>
            <summary>
              <span>
                Sources, data verification &amp; image credits
                {profile?.sources.length
                  ? ` (${profile.sources.length})`
                  : references.length
                    ? ` (${references.length})`
                    : ""}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </summary>
            <div className="evp-sources-inner">
              {profile && profile.sources.length > 0 && (
                <div>
                  <h4>Verified citations</h4>
                  <ul className="evp-source-list">
                    {profile.sources
                      .filter((s) => publicLink(s.url))
                      .map((s) => (
                        <li key={s.id}>
                          <a href={s.url} target="_blank" rel="noopener noreferrer">
                            {cleanPublicSourceText(s.label)} ↗
                          </a>
                          <small>{cleanPublicSourceText(s.publisher)}</small>
                        </li>
                      ))}
                  </ul>
                  <p className="evp-counter-note">
                    Researched {formatEventDateBadge(profile.last_researched_at)} · next recheck{" "}
                    {formatEventDateBadge(profile.next_recheck_at)}.
                  </p>
                </div>
              )}

              {!profile && references.length > 0 && (
                <div>
                  <h4>Directory sources</h4>
                  <ul className="evp-source-list">
                    {references.map((url, idx) => (
                      <li key={url}>
                        <a href={url} target="_blank" rel="noopener noreferrer">
                          {idx + 1}. {sourceLabel(url).title} ↗
                        </a>
                      </li>
                    ))}
                  </ul>
                  {ev.last_verified_at && (
                    <p className="evp-counter-note">Checked {formatRefreshDate(ev.last_verified_at)}</p>
                  )}
                </div>
              )}

              {ledger.length > 0 && (
                <div>
                  <h4>Not yet published</h4>
                  <div className="evp-unpub mt-2">
                    {ledger.map((u) => (
                      <span key={u.field} title={u.reason}>
                        {u.field}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {heroImage?.credit && (
                <p className="text-xs text-[#a8b1c7]">
                  {heroImage.generic ? "Generic sport photo — not from this event. " : ""}
                  Credit: {heroImage.credit}
                </p>
              )}
            </div>
          </details>

          {/* Event FAQs at the very bottom — collapsed by default, hidden on Tier 3 / regional or thin events */}
          <EventFaqsSection event={ev} today={today} />
        </div>
      </Container>
    </div>
  );
}
