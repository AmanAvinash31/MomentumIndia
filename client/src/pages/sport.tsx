import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { SPORTS, sportImage } from "@/data";
import { useEffect } from "react";
import { sportKey } from "@shared/search-policy";
import { readSsrData, updateClientSeo, hasFilters, withSite } from "@/lib/seo";
import { eventCanonicalPath, liveStatus } from "@shared/events-directory";
import { hubSportOf, slugify } from "@shared/events-hubs";
import { todayIstIso } from "@shared/events-directory";
import { Container, Kicker, SectionHead } from "@/components/site";
import type { DirectoryPageEvent } from "@/components/events/events-types";

function SportCard({ n, gm, t }: { n: string; gm: string[]; t: string }) {
  const slug = slugify(n);
  return (
    <Link href={`/sports/${slug}`} data-testid={`sport-card-${slug}`} className="group block overflow-hidden rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] transition-colors hover:border-[var(--mi-saffron-ui)]">
      <div className="h-36 overflow-hidden"><img src={sportImage(n)} alt={n} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" /></div>
      <div className="p-5"><p className="font-display text-2xl font-semibold">{n}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">{gm.map(g => <span key={g} className="rounded-full bg-[var(--mi-surface-2)] px-2 py-0.5 text-xs font-bold text-[var(--mi-muted)]">{g}</span>)}</div>
        <p className="mt-3 text-sm text-[var(--mi-muted)]">{t}</p>
        <p className="mt-3 text-sm font-bold text-[var(--mi-saffron-text)]">View sport hub →</p></div>
    </Link>
  );
}

function DiscoveryGrid({ title }: { title: string }) {
  return (
    <>
      <SectionHead kicker="All sports" title={title} dek="Every sport where India competes and wins medals." />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SPORTS.map(s => <SportCard key={s.n} n={s.n} gm={s.gm} t={s.t} />)}
      </div>
    </>
  );
}

import {TournamentLinks} from "@/components/tournament-results";
export function SportPage() {
  const { slug } = useParams<{ slug: string }>();
  const slugLower = (slug ?? "").toLowerCase();
  const staticSport = SPORTS.find(s => slugify(s.n) === slugLower);
  const ssrSport = readSsrData<{
    kind?: string;
    sport?: string;
    counts?: { live: number; upcoming: number; total: number };
    events?: DirectoryPageEvent[];
  }>();
  const hasMatchingSsr = ssrSport?.kind === "sport-hub" && slugify(ssrSport.sport ?? "") === slugLower;

  const { data: dirData } = useQuery<{ events: DirectoryPageEvent[]; today: string }>({
    queryKey: ["/api/events/directory"],
    queryFn: async () => (await fetch("/api/events/directory")).json(),
    staleTime: 1000 * 60 * 5,
  });

  const today = dirData?.today || todayIstIso();
  const dirMatches = (dirData?.events ?? []).filter(
    (ev) => sportKey(ev.sport) === slugLower || slugify(ev.sport) === slugLower,
  );
  const fallbackEvents = dirMatches.length ? dirMatches : hasMatchingSsr ? (ssrSport?.events ?? []) : [];
  const inferredName =
    (slugLower === "yogasana" && "Yogasana") || staticSport?.n ||
    (hasMatchingSsr ? ssrSport?.sport : undefined) ||
    (dirMatches[0] ? hubSportOf(dirMatches[0].sport) || dirMatches[0].sport : undefined);

  useEffect(() => {
    if (!inferredName || !dirData || hasMatchingSsr) return;
    const active = dirMatches.filter(ev => ["ongoing", "upcoming"].includes(liveStatus(ev, today))).length;
    const path = "/sports/" + slugLower;
    const h1 = inferredName + " in India";
    updateClientSeo(path + window.location.search, {
      path, h1, title: withSite(h1), description: staticSport?.t || h1 + " events, dates and results.",
      noindex: active < 3 || hasFilters(window.location.search), type: "website", image: sportImage(inferredName),
      status: 200, body: [], crumbs: [["Sports", "/sports"]],
    });
  }, [dirData, inferredName, hasMatchingSsr, slugLower, today, staticSport]);
  if (!inferredName) {
    return (
      <Container className="py-12 md:py-16">
        <Kicker className="text-gold-ink">Sports</Kicker>
        <h1 className="mt-3 font-display text-[clamp(2.4rem,1.2rem+4vw,4.5rem)] font-semibold leading-[0.95]">No sport by that name</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted-foreground">There is no sport hub at /sports/{slug}. Here are all {SPORTS.length} sports in the directory.</p>
        <div className="mt-8"><DiscoveryGrid title="Every sport in the directory" /></div>
      </Container>
    );
  }

  const liveCount = dirMatches.length
    ? dirMatches.filter((e) => liveStatus(e, today) === "ongoing").length
    : (hasMatchingSsr ? ssrSport?.counts?.live ?? 0 : 0);
  const upcomingCount = dirMatches.length
    ? dirMatches.filter((e) => liveStatus(e, today) === "upcoming").length
    : (hasMatchingSsr ? ssrSport?.counts?.upcoming ?? 0 : 0);
  const totalCount = dirMatches.length || (hasMatchingSsr ? ssrSport?.counts?.total ?? 0 : 0);
  const eventHubSlug = slugify(hubSportOf(inferredName));

  return (
    <Container className="py-12 md:py-16">
      <Kicker className="text-gold-ink">Sports · {inferredName}</Kicker>
      <h1 className="mt-3 font-display text-[clamp(2.4rem,1.2rem+4vw,4.5rem)] font-semibold leading-[0.95]">{inferredName}</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
        {staticSport ? staticSport.t : `${inferredName} competitions, championships, schedules and results across India in 2026–27.`}
      </p>
      <TournamentLinks sport={slugLower}/>
      {totalCount > 0 && (
        <p className="mt-2 text-sm font-semibold text-primary">
          {liveCount} live now · {upcomingCount} upcoming · {totalCount} verified 2026–27 tournaments
        </p>
      )}
      {staticSport && (
        <>
          <div className="mt-4 flex flex-wrap gap-1.5">{staticSport.gm.map(g => <span key={g} className="rounded-full bg-[var(--mi-surface-2)] px-2 py-0.5 text-xs font-bold text-[var(--mi-muted)]">{g}</span>)}</div>
          <p className="mt-4 text-sm text-[var(--mi-muted)]" data-testid="sport-date-rule">“Recent podium” means a medal at the latest completed edition of the Games listed for the sport — Paris 2024, Aichi-Nagoya 2026 or Glasgow 2026.</p>
        </>
      )}

      <div className="mt-8 grid gap-3 sm:grid-cols-3" data-testid="sport-links">
        <Link href={`/athletes?sport=${encodeURIComponent(inferredName)}`} className="rounded-xl border border-border bg-card p-5 hover:border-primary">
          <p className="font-display text-xl font-semibold">Athletes</p>
          <p className="mt-1 text-sm text-muted-foreground">Indian {inferredName.toLowerCase()} athletes, with profiles and medal records.</p>
          <p className="mt-3 text-sm font-bold text-primary">See the athletes →</p>
        </Link>
        <Link href="/medals" className="rounded-xl border border-border bg-card p-5 hover:border-primary">
          <p className="font-display text-xl font-semibold">Medals &amp; Legacy</p>
          <p className="mt-1 text-sm text-muted-foreground">India&apos;s medal history at the Olympics, Asian Games and Commonwealth Games.</p>
          <p className="mt-3 text-sm font-bold text-primary">See India's medal tally →</p>
        </Link>
        <Link href={`/events/sport/${eventHubSlug}`} className="rounded-xl border border-border bg-card p-5 hover:border-primary">
          <p className="font-display text-xl font-semibold">Events ({totalCount})</p>
          <p className="mt-1 text-sm text-muted-foreground">Verified {inferredName.toLowerCase()} competitions in the 2026–27 events directory.</p>
          <p className="mt-3 text-sm font-bold text-primary">See the events →</p>
        </Link>
      </div>

      {fallbackEvents.length > 0 && (
        <section className="mt-8" aria-label={`${inferredName} tournaments`}>
          <h2 className="font-display text-2xl font-semibold">Featured {inferredName} Tournaments</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fallbackEvents.slice(0, 9).map((ev) => (
              <Link key={ev.event_id} href={eventCanonicalPath(ev)} className="rounded-xl border border-border bg-card p-4 transition hover:border-primary">
                <p className="font-semibold text-foreground">{ev.event_name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{[ev.city, ev.state_or_union_territory].filter(Boolean).join(", ")} · {ev.start_date || "Dates TBA"}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mt-6 overflow-hidden rounded-[var(--mi-radius-card)] border border-[var(--mi-line)]">
        <img src={sportImage(inferredName)} alt={inferredName} className="h-64 w-full object-cover md:h-80" loading="lazy" />
      </div>

      <div className="mt-12"><DiscoveryGrid title="More sports" /></div>
      <p className="mt-6 text-sm"><Link href="/sports" className="font-bold text-primary hover:underline">← All sports</Link></p>
    </Container>
  );
}

export default SportPage;
