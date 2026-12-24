import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { eventCanonicalPath } from "@shared/events-directory";
import { slugify } from "@shared/events-hubs";
import { todayIst } from "@shared/time-ist";
import { athleteCalendar } from "@/lib/athlete-events";
import { eventDateLine } from "./events/events-directory";
import type { DirectoryPageEvent } from "./events/events-types";

export function AthleteCalendar({
  sports,
  region,
  historyTerms,
}: {
  sports: string[];
  region?: string | null;
  historyTerms?: string[];
}) {
  const { data, isLoading, isError, refetch } = useQuery<{ events: DirectoryPageEvent[]; today?: string }>({
    queryKey: ["/api/events/directory"],
    staleTime: 5 * 60_000,
    enabled: sports.some(Boolean) || Boolean(region?.trim()),
  });

  const today = data?.today || todayIst();
  const { cards, regionalCards, regionalState, hubs } = athleteCalendar(
    data?.events ?? [],
    sports,
    today,
    { region, historyTerms },
  );
  const sportLabel = hubs.length === 1 ? hubs[0] : sports[0]?.split(",")[0];
  const title = hubs.length > 1 ? "Related sports events" : sportLabel ? sportLabel + " calendar" : "Sports calendar";

  return (
    <section id="sport-calendar" aria-label="Sport calendar" data-testid="athlete-calendar" className="mi-wrap scroll-mt-24 pt-8 md:pt-10">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
        <div className="flex flex-wrap gap-x-4">
          {hubs.length > 0 ? hubs.map(sport => (
            <Link key={sport} href={"/events/sport/" + slugify(sport)} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold hover:underline">
              All {sport} events <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          )) : (
            <Link href="/events" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold hover:underline">
              Browse all events <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
      {isLoading ? (
        <div role="status" className="mi-skeleton mt-3 h-24"><span className="sr-only">Loading events</span></div>
      ) : isError && !data ? (
        <p role="status" className="text-sm text-muted-foreground">
          The calendar couldn’t load. <button type="button" className="min-h-11 font-bold underline" onClick={() => void refetch()}>Try again</button>
        </p>
      ) : cards.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {sportLabel ? "No verified events are listed for this sport yet." : "Explore tournaments, races and other events by city."}
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Events in this sport. Check the organiser’s entry list for confirmed participants.</p>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {cards.map(({ event, status }) => {
              const place = [event.city, event.state_or_union_territory].find(v =>
                v && !/^(tba|tbc|tbd|multiple|various|unknown|to be announced)$/i.test(v.trim()));
              const past = status === "completed";
              return (
                <li key={event.event_id} className="min-w-0">
                  <Link href={eventCanonicalPath(event)} className="group flex h-full flex-col rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-[#b54d10] dark:text-[#ffb36d]" />
                      {eventDateLine(event, today)}
                    </div>
                    <h3 className="mb-4 mt-3 text-base font-bold leading-snug [overflow-wrap:anywhere] group-hover:underline">{event.event_name}</h3>
                    <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-muted-foreground">
                      {past && <span>Past event</span>}
                      {status === "ongoing" && <span className="text-emerald-700 dark:text-emerald-300">Underway</span>}
                      {place && <span className="inline-flex items-center gap-1"><MapPin aria-hidden="true" className="h-3.5 w-3.5" />{place}</span>}
                      <ArrowRight aria-hidden="true" className="ml-auto h-4 w-4 text-foreground" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {!isLoading && regionalCards.length > 0 && (
        <div className="mt-8 border-t border-border pt-6" data-testid="athlete-regional-events">
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <h3 className="font-display text-xl font-bold tracking-tight">
              Tournaments in {regionalState || region}
            </h3>
            {regionalState && (
              <Link
                href={"/events?state=" + encodeURIComponent(regionalState)}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold hover:underline"
              >
                All {regionalState} events <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            )}
          </div>
          <ul className="mt-3 grid gap-3 md:grid-cols-3">
            {regionalCards.map(({ event, status }) => {
              const place = [event.city, event.state_or_union_territory].find(v =>
                v && !/^(tba|tbc|tbd|multiple|various|unknown|to be announced)$/i.test(v.trim()));
              return (
                <li key={event.event_id} className="min-w-0">
                  <Link href={eventCanonicalPath(event)} className="group flex h-full flex-col rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-[#b54d10] dark:text-[#ffb36d]" />
                      {eventDateLine(event, today)} · {event.sport}
                    </div>
                    <h4 className="mb-3 mt-2 text-base font-bold leading-snug [overflow-wrap:anywhere] group-hover:underline">{event.event_name}</h4>
                    <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-muted-foreground">
                      {status === "ongoing" && <span className="text-emerald-700 dark:text-emerald-300">Live</span>}
                      {place && <span className="inline-flex items-center gap-1"><MapPin aria-hidden="true" className="h-3.5 w-3.5" />{place}</span>}
                      <ArrowRight aria-hidden="true" className="ml-auto h-4 w-4 text-foreground" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
