import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { PEOPLE, personalPhoto } from "@/data";
import { getAthleteExtras } from "@/data/athlete-profile-extras";
import { avatarSrcSet } from "@/lib/image-fit";
import { athleteSportKey, type AthleteSportGroup, type AthleteSportIndex } from "@/lib/athlete-events";

export function EventAthletes({
  sport,
  state,
  district,
}: {
  sport: string;
  state?: string | null;
  district?: string | null;
}) {
  const key = athleteSportKey(sport);
  const { data } = useQuery<AthleteSportIndex>({
    queryKey: ["/athletes-by-sport.json"],
    enabled: !!key,
  });

  const regionalProfiles = useMemo(() => {
    const cleanState = (state ?? "").trim();
    const cleanDist = (district ?? "").trim();
    if (!cleanState && !cleanDist) return [];
    const tokens = [cleanDist, cleanState]
      .filter((t) => t && !/^(tba|tbc|multiple|not published)$/i.test(t))
      .map((t) => t.toLowerCase());
    if (!tokens.length) return [];
    return PEOPLE.filter((p) => {
      if (p.isTeam) return false;
      const ex = getAthleteExtras(p.slug);
      const regionText = [ex?.state, p.tagline, p.honours?.join(" ")].filter(Boolean).join(" ").toLowerCase();
      return regionText.length > 0 && tokens.some((tok) => regionText.includes(tok));
    })
      .sort((a, b) => Number(b.featured) - Number(a.featured) || b.career.length - a.career.length)
      .slice(0, 4);
  }, [state, district]);

  const group = data?.[key];
  const fallbackSportProfiles = useMemo(
    () =>
      PEOPLE.filter((p) => !p.isTeam && athleteSportKey(p.sport) === key)
        .sort((a, b) => Number(b.featured) - Number(a.featured) || b.career.length - a.career.length)
        .slice(0, 4),
    [key],
  );

  const sportGroup: AthleteSportGroup | null =
    group && Array.isArray(group.profiles) && group.profiles.length > 0
      ? group
      : fallbackSportProfiles.length > 0
        ? { label: fallbackSportProfiles[0].sport.split(",")[0], profiles: fallbackSportProfiles }
        : null;

  if (!sportGroup && regionalProfiles.length === 0) return null;

  return (
    <AthleteLinks
      sport={sport}
      state={state}
      group={sportGroup ?? { label: sport, profiles: [] }}
      regionalProfiles={regionalProfiles}
    />
  );
}

export function AthleteLinks({
  sport,
  state,
  group,
  regionalProfiles = [],
}: {
  sport: string;
  state?: string | null;
  group: AthleteSportGroup;
  regionalProfiles?: typeof PEOPLE;
}) {
  const seen = new Set<string>();
  const combined: Array<{ slug: string; name: string; tag: string }> = [];
  for (const p of group.profiles) {
    if (seen.has(p.slug)) continue;
    seen.add(p.slug);
    const person = PEOPLE.find((x) => x.slug === p.slug);
    const ex = getAthleteExtras(p.slug);
    combined.push({
      slug: p.slug,
      name: p.name,
      tag: ex?.state ? `${sport} · ${ex.state}` : person?.sport ? person.sport : sport,
    });
  }
  for (const p of regionalProfiles) {
    if (seen.has(p.slug)) continue;
    seen.add(p.slug);
    const ex = getAthleteExtras(p.slug);
    combined.push({
      slug: p.slug,
      name: p.name,
      tag: ex?.state ? `${p.sport} · ${ex.state}` : p.sport,
    });
  }
  const cleanState = (state ?? "").trim();
  const hasStateFilter = cleanState && !/^(tba|tbc|multiple|not published)$/i.test(cleanState);

  return (
    <section aria-label={sport + " profiles"} data-testid="event-athletes" className="rounded-[20px] border border-[#2a3157] bg-[#101833] p-4 text-white sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h3 className="font-display text-xl font-bold leading-tight">
          Athletes in {sport}{hasStateFilter ? ` & ${cleanState}` : ""}
        </h3>
        <div className="flex flex-wrap items-center gap-4">
          {hasStateFilter && (
            <Link href={"/events?state=" + encodeURIComponent(cleanState)} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold hover:underline">
              <span className="text-[#8ef0c8]">More {cleanState} events</span>
              <ArrowRight className="h-4 w-4 text-[#8ef0c8]" aria-hidden="true" />
            </Link>
          )}
          <Link href={"/athletes?sport=" + encodeURIComponent(group.label)} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold hover:underline">
            <span className="text-[#ffcf87]">Browse athletes</span>
            <ArrowRight className="h-4 w-4 text-[#ffcf87]" aria-hidden="true" />
          </Link>
        </div>
      </div>
      {combined.length > 0 && (
        <>
          <div className="text-sm text-[#bdc8df]">Matched by sport, region &amp; competition pathway. Check the organiser’s entry list for confirmed starters.</div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {combined.slice(0, 6).map(({ slug, name, tag }) => {
              const photo = personalPhoto(slug);
              return (
                <li key={slug} className="min-w-0">
                  <Link href={"/athletes/" + slug} className="group flex h-full items-center gap-3 rounded-xl bg-white/[0.06] px-3 py-2.5 transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffcf87]">
                    <span className="grid aspect-square h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[#384467] font-bold" aria-hidden="true">
                      {photo ? (
                        <img src={photo} srcSet={avatarSrcSet(photo)} sizes="44px" alt="" loading="lazy" className="h-full w-full object-cover object-[50%_20%]" />
                      ) : name.split(/\s+/).map(w => w[0]).slice(0, 2).join("")}
                    </span>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <span className="block text-sm font-bold">{name}</span>
                      <span className="block text-xs text-[#adbbd7]">{tag}</span>
                    </span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#adbbd7] group-hover:text-white" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
