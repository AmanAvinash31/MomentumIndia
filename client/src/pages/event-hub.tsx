/**
 * Events hub pages (v1.4.54) — one component for all eleven hub shapes:
 * /events/sport/:sport, /events/state/:state, /events/month/:yyyy-mm,
 * /events/city/:city (v1.4.60) and the sport/state/month/city
 * combinations (see shared/events-hubs.ts for the scheme).
 *
 * The page reads the same GET /api/events/directory payload as the
 * /events directory (same query key, so the cache is shared), resolves
 * its URL slugs against that verified list, and renders the matching
 * events with the same EvCards via EventsDirectory — same design
 * language as /events (dark hero, meta chips, directory cards), not a
 * new visual direction. A URL whose slugs match nothing, or whose
 * combination has zero events, is not a hub: the 404 panel renders
 * (the server shell 404s it for crawlers).
 *
 * Cross-links: every hub shows chips for the dimensions it does NOT
 * already fix (states on a sport hub, sports + months on a state hub,
 * …), so the whole hub family is crawlable from any hub. v1.4.60:
 * chips link ONLY to focused hubs (focusedHubPath) — a shelved hub
 * is never linked from here. The directory filter panel below offers
 * the next drill-down as a shareable hub link (see the `hub` prop on
 * EventsDirectory).
 */
import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { type DirectoryPageEvent, type SportingEvent } from "@/components/events/events-types";
import { EventsDirectory } from "@/components/events/events-directory";
import { EventModal } from "@/components/events/events-modal";
import {
  parseHubPath,
  parseLocalPlacePath,
  resolveHubSlugs,
  filterHubEvents,
  localPlaceSummary,
  hubTitle,
  hubDescription,
  focusedHubPath,
  hubParamsFromSlugs,
  hubSportOf,
  monthsOverlapped,
  formatMonth,
  slugify,
} from "@shared/events-hubs";
import { todayIstIso, DATA_SNAPSHOT_DATE, eventCanonicalPath, formatTitleWithCap } from "@shared/events-directory";
import { withSite, readSsrData, updateClientSeo } from "@/lib/seo";
import { hubSportImage } from "@/components/events/events-hub-model";
import { SportEditorialBanner, isSpecificSportPhoto } from "@/components/events/sport-editorial-card";
import { sportImage } from "@/data";
import NotFound from "@/pages/not-found";

export function EventHubPage() {
  const [loc] = useLocation();
  const today = useMemo(() => todayIstIso(), []);
  const [searchQuery, setSearchQuery] = useState("");
  const [directoryLane, setDirectoryLane] = useState<"all" | "follow" | "participate" | "open">("all");
  const [activeModalEvent, setActiveModalEvent] = useState<(SportingEvent & { live_status?: string }) | null>(null);

  const parsed = useMemo(() => parseHubPath(loc), [loc]);
  const localParsed = useMemo(() => parseLocalPlacePath(loc), [loc]);

  const { data: directoryData, isLoading: directoryLoading, isError: directoryError } = useQuery<{
    events: DirectoryPageEvent[];
    total: number;
    today: string;
  }>({
    queryKey: ["/api/events/directory"],
    queryFn: async () => {
      const res = await fetch("/api/events/directory");
      if (!res.ok) throw new Error("Failed to fetch events directory");
      return res.json();
    },
    initialData: () => {
      const ssr = readSsrData<{ kind?: string; directory?: { events: DirectoryPageEvent[]; total: number; today: string } }>();
      return ssr?.directory?.events?.length ? ssr.directory : undefined;
    },
    staleTime: 1000 * 60 * 5,
  });

  const events = directoryData?.events ?? [];
  const effectiveToday = directoryData?.today || today;
  const localSummary = useMemo(
    () => (localParsed ? localPlaceSummary(events, effectiveToday) : null),
    [localParsed, events, effectiveToday],
  );
  const localEntry = useMemo(() => {
    if (!localParsed || !localSummary) return null;
    return localParsed.kind === "state"
      ? localSummary.states.find((s) => s.slug === localParsed.slug) ?? null
      : localSummary.cities.find((c) => c.slug === localParsed.slug) ?? null;
  }, [localParsed, localSummary]);

  const hub = useMemo(() => (parsed ? resolveHubSlugs(parsed, events) : null), [parsed, events]);
  const hubEvents = useMemo(
    () => (localEntry ? localEntry.events : hub ? filterHubEvents(events, hub) : []),
    [localEntry, hub, events],
  );
  const loaded = !directoryLoading && !directoryError;
  const valid = Boolean(localEntry || (hub && hubEvents.length > 0));

  // Counted title once the data is in (ScrollTop sets the generic
  // seoFor() title on navigation; this refines it with the count).
  // A non-hub URL gets the plain 404 title.
  const isMonthArchive = !!parsed?.month && !parsed.sport && !parsed.state && !parsed.city;
  useEffect(() => {
    if (!loaded) return;
    if (localEntry) {
      const h1Text = `Sports Events & Tournaments in ${localEntry.name} (2026–27)`;
      const pageTitle = formatTitleWithCap(
        h1Text,
        [localEntry.topSports.length ? `: ${localEntry.topSports.join(", ")}` : "", ""],
        "| The Momentum India",
        105,
      );
      const pageDesc = `${localEntry.events.length} verified sports events & tournaments in ${localEntry.name} (2026–27) — ${localEntry.topSports.join(", ") || "Indian sports"}.${localEntry.nextDate ? ` Next scheduled date: ${localEntry.nextDate}.` : ""}`;
      document.title = pageTitle;
      updateClientSeo(localEntry.path, {
        path: localEntry.path,
        title: pageTitle,
        description: pageDesc,
        h1: h1Text,
        type: "website",
        status: 200,
        body: [pageDesc],
        image: "/img/hero-javelin.webp",
        noindex: !localEntry.indexable,
      });
    } else if (valid && hub) {
      document.title = withSite(hubTitle(hub));
    } else if (isMonthArchive && parsed) {
      document.title = withSite(hubTitle(hubParamsFromSlugs(parsed)));
    } else {
      document.title = withSite("Page not found");
    }
  }, [loaded, valid, localEntry, hub, isMonthArchive, parsed]);

  const chipSports = useMemo(
    () => [...new Set(hubEvents.map((e) => hubSportOf(e.sport)))].sort((a, b) => a.localeCompare(b)),
    [hubEvents],
  );
  const chipStates = useMemo(
    () => [...new Set(hubEvents.map((e) => e.state_or_union_territory).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [hubEvents],
  );
  const chipMonths = useMemo(
    () => [...new Set(hubEvents.flatMap((e) => monthsOverlapped(e)))].sort(),
    [hubEvents],
  );
  const chipCities = useMemo(
    () => [...new Set(hubEvents.map((e) => e.city).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [hubEvents],
  );

  // v1.4.60: cross-link chips point ONLY at focused hubs — a shelved
  // hub is never linked. Each row shows only its linked values, so a
  // row whose every target is shelved (e.g. "Browse by state" now
  // that no state hub is focused) hides itself entirely.
  const linkedSports = useMemo(
    () => (hub ? chipSports.filter((sport) => focusedHubPath({ ...hub, sport })) : []),
    [hub, chipSports],
  );
  const linkedStates = useMemo(
    () => (hub ? chipStates.filter((state) => focusedHubPath({ ...hub, state })) : []),
    [hub, chipStates],
  );
  const linkedMonths = useMemo(
    () => (hub ? chipMonths.filter((month) => focusedHubPath({ ...hub, month })) : []),
    [hub, chipMonths],
  );
  const linkedCities = useMemo(
    () => (hub ? chipCities.filter((city) => focusedHubPath({ ...hub, city })) : []),
    [hub, chipCities],
  );

  const metaChips = useMemo(() => {
    if (!valid) return [];
    const chips = [`${hubEvents.length} ${hubEvents.length === 1 ? "event" : "events"}`];
    if (localEntry) {
      if (localEntry.activeCount > 0) chips.push(`${localEntry.activeCount} live now`);
      if (localEntry.upcomingCount > 0) chips.push(`${localEntry.upcomingCount} upcoming`);
      if (localEntry.topSports.length) chips.push(...localEntry.topSports);
      return chips;
    }
    if (!hub!.sport) chips.push(`${chipSports.length} ${chipSports.length === 1 ? "sport" : "sports"}`);
    if (!hub!.state) chips.push(`${chipStates.length} ${chipStates.length === 1 ? "state" : "states"} & UTs`);
    if (!hub!.city) chips.push(`${chipCities.length} ${chipCities.length === 1 ? "city" : "cities"}`);
    if (!hub!.month) chips.push(`${chipMonths.length} ${chipMonths.length === 1 ? "month" : "months"}`);
    chips.push("100% verified only", `Researched ${DATA_SNAPSHOT_DATE}`);
    return chips;
  }, [valid, localEntry, hub, hubEvents.length, chipSports.length, chipStates.length, chipCities.length, chipMonths.length]);

  if (loaded && !valid && !isMonthArchive) {
    return (
      <div data-theme="light" className="pv-events min-h-screen overflow-x-clip">
        <div className="pv-tricolour" aria-hidden="true" />
        <NotFound />
      </div>
    );
  }

  const title = localEntry
    ? `Sports Events & Tournaments in ${localEntry.name} (2026–27)`
    : valid
      ? hubTitle(hub!)
      : parsed
        ? hubTitle(hubParamsFromSlugs(parsed))
        : "Events hub";
  const description = localEntry
    ? `${localEntry.events.length} verified sports events & tournaments in ${localEntry.name} — ${localEntry.topSports.join(", ") || "Indian sports"}.${localEntry.nextDate ? ` Next scheduled date: ${localEntry.nextDate}.` : ""}`
    : valid
      ? hubDescription(hub!, hubEvents.length)
      : parsed
        ? hubDescription(hubParamsFromSlugs(parsed), isMonthArchive ? 0 : undefined)
        : "";

  return (
    <div data-theme="light" className="pv-events min-h-screen overflow-x-clip">
      <div className="pv-tricolour" aria-hidden="true" />

      {/* Dark hero, matching /events sport visual language (no generic stadium wallpaper). */}
      <div className="relative isolate overflow-hidden bg-[var(--mi-navy)]">
        {(() => {
          const hubPhoto = hub?.sport ? (hubSportImage(hub.sport) ?? sportImage(hub.sport)) : "/img/multi-sport.webp";
          return isSpecificSportPhoto(hubPhoto) ? (
            <img
              src={hubPhoto}
              alt=""
              aria-hidden="true"
              width={1536}
              height={1024}
              loading="eager"
              className="absolute inset-0 h-full w-full object-cover object-[50%_25%] opacity-50"
            />
          ) : (
            <SportEditorialBanner sport={hub?.sport ?? "Multi-sport"} city={hub?.city} variant="hero" />
          );
        })()}
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(to right, var(--mi-navy) 0%, rgba(var(--mi-navy-rgb), 0.85) 55%, rgba(var(--mi-navy-rgb), 0.30) 100%)" }}
          aria-hidden="true"
        />
        <div className="pv-wrap relative py-[52px] pb-9">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/70">
            <Link href={localEntry ? "/local-events" : "/events"} className="inline-flex items-center gap-1.5 text-white/70 underline decoration-white/40 underline-offset-2 hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {localEntry ? "All local events" : "All events"}
            </Link>
            {localEntry?.kind === "city" && localEntry.state && (
              <>
                {" · "}
                <Link href={`/local-events/state/${slugify(localEntry.state)}`} className="text-white/80 underline decoration-white/40 underline-offset-2 hover:text-white">
                  {localEntry.state}
                </Link>
              </>
            )}
            {" · "}India Sports Events 2026–27
          </p>
          {directoryLoading ? (
            <>
              <h1 className="pv-h1 mt-3 text-white">Loading events…</h1>
              <p className="mt-3 max-w-[34rem] text-base leading-relaxed text-[var(--mi-navy-soft)]">
                Loading the verified 2026–27 directory…
              </p>
            </>
          ) : (
            <>
              <h1 className="pv-h1 mt-3 text-white">{title}</h1>
              <p className="mt-3 max-w-[34rem] text-base leading-relaxed text-[var(--mi-navy-soft)]">{description}</p>
              <div className="mt-4 flex flex-wrap gap-2" data-nosnippet>
                {metaChips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full border border-white/40 px-3 py-1.5 text-xs font-bold text-white/85"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {directoryError && (
        <div className="pv-wrap pv-section">
          <div className="rounded-[14px] border border-[var(--mi-events-line)] bg-white p-6 text-center">
            <p className="font-['Barlow_Condensed'] text-lg font-bold uppercase text-[var(--mi-ink)]">The directory could not be loaded</p>
            <p className="mt-1 text-sm text-[var(--mi-muted)]">Check your connection and reload the page.</p>
            <button
              onClick={() => window.location.reload()}
              className="pv-btn pv-btn-saffron mt-3 !py-2 !text-sm"
            >
              Reload
            </button>
          </div>
        </div>
      )}

      {/* Cross-links to the sibling hubs: every dimension this hub does
          NOT already fix, as chips — so the hub family is crawlable
          from any hub, and a visitor can narrow (or widen) from here.
          v1.4.60: only focused hubs are linked (see linked* above);
          a row with no focused target hides itself. */}
      {valid && localEntry && localSummary && (
        <section aria-label="Browse related local hubs" className="pv-wrap pv-section">
          <div className="space-y-3">
            {localEntry.kind === "state" && (
              (() => {
                const stateCities = localSummary.cities.filter((c) => c.state?.toLowerCase() === localEntry.name.toLowerCase());
                if (!stateCities.length) return null;
                return (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--mi-muted)]">Top cities in {localEntry.name}</p>
                    <div className="flex flex-wrap gap-2">
                      {stateCities.map((c) => (
                        <Link key={c.slug} href={c.path} className="rounded-full border border-[var(--mi-events-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--mi-ink)] transition-colors hover:border-[var(--mi-saffron-ui)] hover:text-[var(--mi-saffron-text)]">
                          {c.name} ({c.events.length})
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })()
            )}
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--mi-muted)]">Featured events in {localEntry.name}</p>
              <div className="flex flex-wrap gap-2">
                {localEntry.events.slice(0, 10).map((ev) => (
                  <Link key={ev.event_id} href={eventCanonicalPath(ev)} className="rounded-full border border-[var(--mi-events-line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--mi-ink)] transition-colors hover:border-[var(--mi-saffron-ui)] hover:text-[var(--mi-saffron-text)]">
                    {ev.event_name}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {valid && !localEntry && hub && (
        <section aria-label="Browse related hubs" className="pv-wrap pv-section">
          <div className="space-y-3">
            {hub!.sport === undefined && linkedSports.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--mi-muted)]">Browse by sport</p>
                <div className="flex flex-wrap gap-2">
                  {linkedSports.map((sport) => {
                    const href = focusedHubPath({ ...hub!, sport });
                    return href ? (
                      <Link key={sport} href={href} className="rounded-full border border-[var(--mi-events-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--mi-ink)] transition-colors hover:border-[var(--mi-saffron-ui)] hover:text-[var(--mi-saffron-text)]">
                        {sport}
                      </Link>
                    ) : null;
                  })}
                </div>
              </div>
            )}
            {hub!.state === undefined && linkedStates.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--mi-muted)]">Browse by state</p>
                <div className="flex flex-wrap gap-2">
                  {linkedStates.map((state) => {
                    const href = focusedHubPath({ ...hub!, state });
                    return href ? (
                      <Link key={state} href={href} className="rounded-full border border-[var(--mi-events-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--mi-ink)] transition-colors hover:border-[var(--mi-saffron-ui)] hover:text-[var(--mi-saffron-text)]">
                        {state}
                      </Link>
                    ) : null;
                  })}
                </div>
              </div>
            )}
            {hub!.city === undefined && linkedCities.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--mi-muted)]">Browse by city</p>
                <div className="flex flex-wrap gap-2">
                  {linkedCities.map((city) => {
                    const href = focusedHubPath({ ...hub!, city });
                    return href ? (
                      <Link key={city} href={href} className="rounded-full border border-[var(--mi-events-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--mi-ink)] transition-colors hover:border-[var(--mi-saffron-ui)] hover:text-[var(--mi-saffron-text)]">
                        {city}
                      </Link>
                    ) : null;
                  })}
                </div>
              </div>
            )}
            {hub!.month === undefined && linkedMonths.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--mi-muted)]">Browse by month</p>
                <div className="flex flex-wrap gap-2">
                  {linkedMonths.map((month) => {
                    const href = focusedHubPath({ ...hub!, month });
                    return href ? (
                      <Link key={month} href={href} className="rounded-full border border-[var(--mi-events-line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--mi-ink)] transition-colors hover:border-[var(--mi-saffron-ui)] hover:text-[var(--mi-saffron-text)]">
                        {formatMonth(month)}
                      </Link>
                    ) : null;
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* The hub's events, same cards / pager / filters as /events */}
      <div id="directory" className="scroll-mt-32">
        <EventsDirectory
          events={hubEvents}
          today={today}
          onSelectEvent={(ev) => setActiveModalEvent(ev)}
          loading={directoryLoading}
          isFiltered
          laneFilter={directoryLane}
          onLaneFilterChange={setDirectoryLane}
          search={searchQuery}
          onSearchChange={setSearchQuery}
          hub={hub}
          directoryTitle="Events in this hub"
          directoryKicker="The hub list"
        />
      </div>

      {/* Dark About footer, same language as /events */}
      <footer className="mt-[34px] bg-[var(--mi-navy)] text-white">
        <div className="pv-wrap py-8">
          <h2 className="font-['Barlow_Condensed'] text-2xl font-bold uppercase">About this hub</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--mi-navy-soft)]">
            {valid
              ? `${title} — ${hubEvents.length} ${hubEvents.length === 1 ? "event" : "events"} from The Momentum India's verified directory of 2026–27 Indian sporting events, cross-verified or confirmed against official sources. Event statuses update with today's date, and fees and dates are published-only: where nothing is published, we say so.`
              : "Every hub on this site lists only verified events from The Momentum India's 2026–27 directory."}
          </p>
          <p className="mt-4 text-xs text-white/60">
            India Sports Events 2026–27 · The Momentum India · Data snapshot {DATA_SNAPSHOT_DATE} · Event statuses
            update with today&apos;s date
          </p>
        </div>
        <div className="pv-tricolour" aria-hidden="true" />
      </footer>

      <EventModal event={activeModalEvent} open={!!activeModalEvent} onClose={() => setActiveModalEvent(null)} />
    </div>
  );
}

export default EventHubPage;
