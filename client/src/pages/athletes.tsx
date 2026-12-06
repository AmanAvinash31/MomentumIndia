import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { PEOPLE, findPerson, personMedals, personGames, ARTICLES, personalPhoto, type Person } from "@/data";
import { findRosterAthlete, loadMergedAthletes } from "@/data/athletes-all-loader";
import { ROSTER_FULL_NAMES, mergedAthleteSports, isMergedMedallist, displayMedals, sameSportPeers, sportContext, type SportContext, type MergedAthlete } from "@/data/athletes-all-core";
import { RosterAthleteProfile } from "@/components/roster-athlete-profile";
import { Container, Kicker, MedalTriplet, Img, SectionHead } from "@/components/site";
import { AthleteSpotlight } from "@/components/athlete-spotlight";
import { AthleteRedesign } from "@/components/athlete-profile";
import { StoryCard } from "./home";
import NotFound from "./not-found";
import { cn } from "@/lib/utils";
import { useFlipList, useInViewOnce } from "@/lib/motion";

/* v1.4.175 — featured champion card: pointer tilt (desktop only — the
 * (pointer:fine) gate), photo zoom on hover (the Img's
 * group-hover:scale-105, unchanged), medal gleam once on scroll into
 * view. Phones get the gleam on scroll; tilt never fires on touch. */
function FeaturedAthleteCard({ p }: { p: MergedAthlete }) {
  const [ref, inView] = useInViewOnce<HTMLAnchorElement>(0.3);
  const dm = displayMedals(p);
  const photo = personalPhoto(p.slug);
  return (
    <Link
      ref={ref}
      href={`/athletes/${p.slug}`}
      data-testid={`card-athlete-${p.slug}`}
      data-flip-key={p.slug}
      onPointerMove={(e) => {
        if (typeof window === "undefined" || !window.matchMedia("(pointer: fine)").matches) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        e.currentTarget.style.setProperty("--mi-rx", `${(-py * 6).toFixed(2)}deg`);
        e.currentTarget.style.setProperty("--mi-ry", `${(px * 8).toFixed(2)}deg`);
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.setProperty("--mi-rx", "0deg");
        e.currentTarget.style.setProperty("--mi-ry", "0deg");
      }}
      className={cn("group relative aspect-[3/4] overflow-hidden rounded-lg bg-ink text-paper", "mi-tilt mi-gleam", inView && "mi-inview")}
    >
      <Img src={p.img} alt={photo ? p.name : `Illustrative ${p.sport} photography`} fit={photo ? "contain" : "cover"} className="transition-transform duration-1000 group-hover:scale-105" /><div className="scrim-b absolute inset-0" />
      <div className="absolute inset-x-0 bottom-0 p-4"><p className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-saffron">{p.sport}</p><p className="mt-1 font-display text-xl font-semibold leading-tight md:text-2xl">{p.name}</p>{dm && <MedalTriplet g={dm.G} s={dm.S} b={dm.B} size="sm" className="mt-2 gap-3" />}</div>
    </Link>
  );
}

import { PaginationControl } from "@/components/pagination-control";
import { avatarSrcSet } from "@/lib/image-fit";

export function AthletesIndex() {
  const [q, setQ] = useState(""); const [sp, setSp] = useState("all"); const [gm, setGm] = useState("all"); const [g, setG] = useState("all");
  const [senior, setSenior] = useState("all"); const [medallist, setMedallist] = useState("all"); const [chessGm, setChessGm] = useState("all");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  // v1.4.124 batch 3: the directory IS the merged roster list (3,630) —
  // the old list-API query capped the index at 200 rows and is dropped
  // for the index (the API stays for the profile fallback). The
  // roster asset is fetched once via loadMergedAthletes(); a failed load
  // renders an honest error with a retry, never a blank page.
  type DirectoryState =
    | { status: "loading" }
    | { status: "ready"; athletes: MergedAthlete[] }
    | { status: "error" };
  const [directory, setDirectory] = useState<DirectoryState>({ status: "loading" });
  const [directoryAttempt, setDirectoryAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setDirectory({ status: "loading" });
    loadMergedAthletes()
      .then((athletes) => {
        if (!cancelled) setDirectory({ status: "ready", athletes });
      })
      .catch(() => {
        if (!cancelled) setDirectory({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [directoryAttempt]);

  const athletesList = directory.status === "ready" ? directory.athletes : [];
  const athletesLoading = directory.status === "loading";
  const athletesError = directory.status === "error";

  // Sport options: the union of ALL listed sports across the merged list
  // (not just primaries), sorted — so a multi-sport athlete's second
  // sport is a real filter option.
  const sportsOptions = useMemo(() => {
    const set = new Set<string>();
    for (const m of athletesList) for (const s of mergedAthleteSports(m)) set.add(s);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [athletesList]);

  // Sport matches ANY listed sport, not just the primary. Senior-team:
  // the roster row carries senior-team stints. Medallist: see
  // isMergedMedallist in athletes-all-core.ts (verified career tally, or
  // a verified roster count, or a known medallist whose counts are still
  // being verified). Chess GM: roster.chess_gm.
  const list = useMemo(() => athletesList.filter(p => (sp === "all" || mergedAthleteSports(p).includes(sp)) && (gm === "all" || personGames(p).includes(gm)) && (g === "all" || p.gender === g) && (senior === "all" || (senior === "yes" && !!p.roster?.senior_teams)) && (medallist === "all" || (medallist === "yes" && isMergedMedallist(p))) && (chessGm === "all" || (chessGm === "yes" && p.roster?.chess_gm === true)) && (!q || `${p.name} ${mergedAthleteSports(p).join(" ")}`.toLowerCase().includes(q.toLowerCase()))), [athletesList, q, sp, gm, g, senior, medallist, chessGm]);
  const featured = list.filter(p => p.featured), rest = list.filter(p => !p.featured);

  // Reset page when filters change
  const handleFilterChange = (setter: (v: string) => void) => (val: string) => {
    setter(val);
    setPage(1);
  };

  const paginatedRest = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return rest.slice(start, start + PAGE_SIZE);
  }, [rest, page]);

  /* v1.4.175 — FLIP: the featured grid and the rest list glide to their
     new places when the filters (or the page) change, instead of
     snapping. */
  const featuredFlipRef = useFlipList(featured.map((p) => p.slug).join(","));
  const restFlipRef = useFlipList<HTMLUListElement>(paginatedRest.map((p) => p.slug).join(",") + "|" + page);

  const reset = () => { setQ(""); setSp("all"); setGm("all"); setG("all"); setSenior("all"); setMedallist("all"); setChessGm("all"); setPage(1); };

  // v1.4.172: URL-sync the filters (replaceState — no history spam,
  // mirroring /events): a shared link re-applies the same filters.
  // Restore once, after the directory loads, so the sport value can
  // be validated against the live sport list; invalid values are
  // dropped, never applied. The restored flag is state (not a ref) so
  // the mirror effect below re-runs when the restore completes — a
  // filter the visitor set while the directory was still loading is
  // mirrored then, not lost.
  const [filtersRestored, setFiltersRestored] = useState(false);
  useEffect(() => {
    if (filtersRestored || directory.status !== "ready") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const gamesOptions = ["Olympics", "Asian Games", "Commonwealth Games", "World Championships", "Paralympics", "Asian Para Games"];
      const sport = params.get("sport");
      if (sport && sportsOptions.includes(sport)) setSp(sport);
      const games = params.get("games");
      if (games && gamesOptions.includes(games)) setGm(games);
      const cat = params.get("cat");
      if (cat === "M" || cat === "F" || cat === "X") setG(cat);
      if (params.get("senior") === "yes") setSenior("yes");
      if (params.get("medallist") === "yes") setMedallist("yes");
      if (params.get("chessgm") === "yes") setChessGm("yes");
      const query = params.get("q");
      if (query) setQ(query);
    } catch {
      /* unreadable URL — start unfiltered */
    }
    setFiltersRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directory, filtersRestored]);
  useEffect(() => {
    if (!filtersRestored) return;
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (sp !== "all") params.set("sport", sp);
      if (gm !== "all") params.set("games", gm);
      if (g !== "all") params.set("cat", g);
      if (senior !== "all") params.set("senior", senior);
      if (medallist !== "all") params.set("medallist", medallist);
      if (chessGm !== "all") params.set("chessgm", chessGm);
      const qs = params.toString();
      const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", url);
    } catch {
      /* history unavailable — filters still work in-memory */
    }
  }, [q, sp, gm, g, senior, medallist, chessGm, filtersRestored]);

  // Directory at-a-glance, computed live from the same merged list the
  // directory renders — no separate figures. The medals sum is the sum of
  // the profile-scope career tallies, not the 1,507 three-Games site
  // total, so the strip labels it as career medals in profiles.
  const totals = useMemo(() => {
    const split = athletesList.reduce((t, p) => { const mm = personMedals(p); t.G += mm.G; t.S += mm.S; t.B += mm.B; return t; }, { G: 0, S: 0, B: 0 });
    return {
      athletes: athletesList.length,
      sports: sportsOptions.length,
      medals: split.G + split.S + split.B,
      gold: split.G, silver: split.S, bronze: split.B,
      featured: athletesList.filter(p => p.featured).length,
    };
  }, [athletesList, sportsOptions]);
  return (
    <Container className="py-12 md:py-16">
      <Kicker className="text-gold-ink">Athletes</Kicker>
      <h1 className="mt-3 font-display text-[clamp(2.4rem,1.2rem+4vw,4.5rem)] font-semibold leading-[0.95]">India's athletes</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{athletesList.length} athletes and teams — every Indian who represented India at the Olympics, Paralympics, Asian Games, Asian Para Games or Commonwealth Games, plus senior national-team players and chess grandmasters.</p>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Medal counts shown on each profile are verified counts — Olympics, Asian Games, Commonwealth Games and World Championships, including team events — as shown in each athlete's timeline. Where a record is still being verified, no count is shown. The Legacy explorer counts individual medals at the three Games only.</p>
      <dl className="mt-8 grid grid-cols-2 gap-y-6 border-y border-border py-6 md:grid-cols-4">
        <div><dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Athletes and teams</dt><dd className="mt-1 font-display text-4xl font-semibold tnum">{totals.athletes}</dd><dd className="mt-1 text-sm text-muted-foreground">in the directory</dd></div>
        <div><dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Sports</dt><dd className="mt-1 font-display text-4xl font-semibold tnum">{totals.sports}</dd><dd className="mt-1 text-sm text-muted-foreground">represented</dd></div>
        <div><dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Career medals</dt><dd className="mt-1 font-display text-4xl font-semibold tnum">{totals.medals}</dd><dd className="mt-1 text-sm text-muted-foreground">{totals.gold} gold · {totals.silver} silver · {totals.bronze} bronze</dd></div>
        <div><dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Featured</dt><dd className="mt-1 font-display text-4xl font-semibold tnum">{totals.featured}</dd><dd className="mt-1 text-sm text-muted-foreground">champions in focus</dd></div>
      </dl>
      {page === 1 && !q && sp === "all" && gm === "all" && g === "all" && senior === "all" && medallist === "all" && chessGm === "all" && <AthleteSpotlight people={athletesList} />}
      <div className="sticky top-[67px] z-20 -mx-4 mt-8 border-b border-border bg-background/90 px-4 py-3 backdrop-blur-xl sm:mx-0 sm:px-0">
        <div className="flex flex-col gap-2 lg:flex-row">
          <label className="relative flex-1"><span className="sr-only">Search athletes</span><Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder="Search by name or sport" data-testid="input-athlete-search" className="h-11 w-full rounded-full border border-input bg-background pl-11 pr-4 outline-none focus:ring-2 focus:ring-primary" /></label>
          <div className="grid grid-cols-3 gap-2 lg:flex">
            <select value={sp} onChange={e => handleFilterChange(setSp)(e.target.value)} aria-label="Sport" data-testid="select-athlete-sport" className="h-11 min-w-0 rounded-full border border-input bg-background px-3 text-sm font-bold"><option value="all">All sports</option>{sportsOptions.map(s => <option key={s}>{s}</option>)}</select>
            <select value={gm} onChange={e => handleFilterChange(setGm)(e.target.value)} aria-label="Games" data-testid="select-athlete-games" className="h-11 min-w-0 rounded-full border border-input bg-background px-3 text-sm font-bold"><option value="all">All Games</option><option>Olympics</option><option>Asian Games</option><option>Commonwealth Games</option><option>World Championships</option><option>Paralympics</option><option>Asian Para Games</option></select>
            <select value={g} onChange={e => handleFilterChange(setG)(e.target.value)} aria-label="Category" data-testid="select-athlete-gender" className="h-11 min-w-0 rounded-full border border-input bg-background px-3 text-sm font-bold"><option value="all">All</option><option value="M">Men</option><option value="F">Women</option><option value="X">Mixed</option></select>
          </div>
          <div className="grid grid-cols-3 gap-2 lg:flex">
            <select value={senior} onChange={e => handleFilterChange(setSenior)(e.target.value)} aria-label="Senior team" data-testid="select-athlete-senior" className="h-11 min-w-0 rounded-full border border-input bg-background px-3 text-sm font-bold"><option value="all">All athletes</option><option value="yes">Senior-team players</option></select>
            <select value={medallist} onChange={e => handleFilterChange(setMedallist)(e.target.value)} aria-label="Medallist" data-testid="select-athlete-medallist" className="h-11 min-w-0 rounded-full border border-input bg-background px-3 text-sm font-bold"><option value="all">All athletes</option><option value="yes">Medallists only</option></select>
            <select value={chessGm} onChange={e => handleFilterChange(setChessGm)(e.target.value)} aria-label="Chess grandmaster" data-testid="select-athlete-gm" className="h-11 min-w-0 rounded-full border border-input bg-background px-3 text-sm font-bold"><option value="all">All athletes</option><option value="yes">Chess grandmasters</option></select>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
        <span aria-live="polite">{list.length} {list.length === 1 ? "result" : "results"}{featured.length > 0 ? ` · ${featured.length} featured` : ""}</span>
        <span className="flex items-center gap-1.5 font-medium">
          <span className="h-2 w-2 rounded-full bg-indgreen animate-pulse" />
          Source: Wikidata &amp; Wikipedia medal tables; site records from IOA &amp; SAI
        </span>
      </div>
      {athletesError ? (
        <div className="mi-empty mt-6" role="alert"><p>The athlete directory couldn&rsquo;t be loaded.</p><span className="mi-empty--sub">Check your connection and try again — nothing has been lost.</span><button onClick={() => setDirectoryAttempt((n) => n + 1)} data-testid="button-retry-athletes" className="mi-btn mi-btn--outline mt-4">Try again</button></div>
      ) : athletesLoading ? (
        <div className="mt-6" role="status" aria-label="Loading athletes">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="mi-skeleton aspect-[3/4]" />)}
          </div>
          <p className="sr-only">Loading athletes…</p>
        </div>
      ) : list.length === 0 ? (
        <div className="mi-empty mt-6"><p>No athletes match those filters.</p><span className="mi-empty--sub">Try widening the sport, Games or category filters.</span><button onClick={reset} data-testid="button-reset-filters" className="mi-btn mi-btn--outline mt-4">Clear all filters</button></div>
      ) : <>
        {page === 1 && featured.length > 0 && <><h2 className="mt-8 font-display text-2xl font-semibold">Featured champions</h2><div ref={featuredFlipRef} className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">{featured.map(p => <FeaturedAthleteCard key={p.slug} p={p} />)}</div></>}
        {rest.length > 0 && (
          <>
            <ul ref={restFlipRef} className="mt-8 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {paginatedRest.map(p => { const dm = displayMedals(p); const photo = personalPhoto(p.slug); return (
                <li key={p.slug} data-flip-key={p.slug} className="min-w-0"><Link href={`/athletes/${p.slug}`} data-testid={`row-athlete-${p.slug}`} className="group flex items-center gap-3 rounded-lg border border-border bg-card p-3 hover:border-primary">
                  {photo ? (
                    /* v1.4.116: the 44px avatars used to download the full
                       200–700 KiB originals; the 144w variant (2x DPR)
                       is the right size, and they load lazy. Same photos. */
                    <span className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-muted"><img src={photo} srcSet={avatarSrcSet(photo)} sizes="144px" loading="lazy" alt="" className="h-full w-full object-contain" /></span>
                  ) : (
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-muted font-display font-semibold">{p.name.split(" ").map(w => w[0]).slice(0, 2).join("")}</span>
                  )}
                  <span className="min-w-0 flex-1"><span className="block truncate font-bold group-hover:text-primary">{p.name}</span><span className="block truncate text-xs text-muted-foreground">{p.sport} · {personGames(p).join(", ")}</span></span>
                  {dm && <MedalTriplet g={dm.G} s={dm.S} b={dm.B} size="sm" className="gap-2 text-sm" />}
                </Link></li>); })}
            </ul>
            <PaginationControl
              page={page}
              setPage={setPage}
              pageSize={PAGE_SIZE}
              totalItems={rest.length}
              label="more athletes"
              alwaysShow
            />
          </>
        )}
      </>}
    </Container>
  );
}

export function AthleteProfile() {
  const { slug } = useParams<{ slug: string }>();

  // v1.4.74 (B30): the verified static index is the source of truth for a
  // profile. The /api/athletes/:slug route exists and works, but the
  // athletes table is sparsely seeded (6 rows), so the per-slug call 404s
  // on nearly every profile load — console noise, no visible breakage, the
  // old code already fell back to the static record. Only consult the API
  // for athletes the static index lacks (Sheetal Devi, Sumit Antil and the
  // men's hockey team live in the database only), so no request is ever
  // made for a URL known to 404.
  const staticPerson = findPerson(slug);
  const { data: profileData, isLoading: profileLoading } = useQuery<{
    athlete: Person;
    telemetry_source: string;
    updated_at: string;
  }>({
    queryKey: ["/api/athletes", slug],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/athletes/${slug}`);
      return res.json();
    },
    enabled: !!slug && !staticPerson,
    staleTime: 60000,
  });

  // v1.4.124 batch 2: the all-athletes roster (3,619 rows) is the fallback
  // for every slug the static index and the API both lack. The roster is
  // fetched as a static JSON asset (/athletes-all.json) ONLY once the API
  // attempt has settled with no athlete — so the DB-first behaviour for
  // Sheetal Devi, Sumit Antil and the hockey team is unchanged, and no
  // roster fetch ever happens for the 118 on-site profiles. A failed
  // fetch renders an honest error with a retry, never a blank page.
  //
  // The in-flight guard is a ref, NOT roster state: setRoster({ status:
  // "loading" }) inside this effect re-renders, and if roster.status were
  // an effect dep that re-render would run this effect's cleanup and
  // cancel the fetch it just started — the profile would sit on its
  // loading skeleton forever. (Found by the batch-2 smoke check.)
  type RosterState =
    | { status: "idle" }
    | { status: "loading" }
    | { status: "ready"; athlete?: MergedAthlete; peers: MergedAthlete[]; sportCtx: SportContext | null }
    | { status: "error" };
  const [roster, setRoster] = useState<RosterState>({ status: "idle" });
  const [rosterAttempt, setRosterAttempt] = useState(0);
  const rosterStarted = useRef(false);
  useEffect(() => {
    if (staticPerson || profileLoading || profileData?.athlete || !slug) return;
    if (rosterStarted.current) return;
    rosterStarted.current = true;
    let cancelled = false;
    setRoster({ status: "loading" });
    // v1.4.149: the roster profile also gets same-sport peers for its
    // "More on Momentum India" section. Both calls share the one cached
    // merged promise (findRosterAthlete loads it internally), so this
    // is still a single roster fetch.
    Promise.all([findRosterAthlete(slug), loadMergedAthletes()])
      .then(([athlete, all]) => {
        if (!cancelled)
          setRoster({
            status: "ready",
            athlete,
            peers: athlete ? sameSportPeers(all, athlete, 12) : [],
            sportCtx: athlete?.roster
              ? sportContext(all.flatMap((x) => (x.roster ? [x.roster] : [])), athlete.roster)
              : null,
          });
      })
      .catch(() => {
        if (!cancelled) setRoster({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [slug, staticPerson, profileLoading, profileData, rosterAttempt]);

  const p = staticPerson ?? profileData?.athlete;
  if (p) {
    const needle = p.name.toLowerCase();
    const stories = ARTICLES.filter(a => (a.title + " " + a.body + " " + a.paras.join(" ")).toLowerCase().includes(needle)).slice(0, 3);
    // Ranked comparison, not just names: the same sport's athletes ordered
    // by career-medal total (computed from their verified timelines), so the
    // list reads as a leaderboard rather than an index slice.
    const similar = PEOPLE.filter(x => x.slug !== p.slug && x.sport.split(",")[0] === p.sport.split(",")[0])
      .map(x => ({ person: x, medals: personMedals(x) }))
      .sort((a, b) => (b.medals.G + b.medals.S + b.medals.B) - (a.medals.G + a.medals.S + a.medals.B))
      .slice(0, 6);
    // v1.4.124 batch 2: where the roster holds a fuller verified form of
    // the site name, it surfaces as a secondary "Full name:" line — the
    // heading, slug and URL never change.
    const fullName = ROSTER_FULL_NAMES[p.slug];
    return (
      <>
        <AthleteRedesign p={p} fullName={fullName} />
        {similar.length > 0 && (
          <Container className="pb-12">
            <SectionHead kicker="Keep exploring" title={`More in ${p.sport.split(",")[0]}`} dek="Ranked by career medals" />
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {similar.map(({ person: s, medals: sm }) => (
                <li key={s.slug}>
                  <Link href={`/athletes/${s.slug}`} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 hover:border-primary">
                    <span className="text-sm font-bold">{s.name}</span>
                    <MedalTriplet g={sm.G} s={sm.S} b={sm.B} size="sm" className="shrink-0 gap-2" />
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        )}
        {stories.length > 0 && (
          <Container className="pb-12 md:pb-16">
            <SectionHead kicker="In the news" title={`Stories featuring ${p.name.split(" ")[0]}`} />
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{stories.map(a => <StoryCard key={a.slug} a={a} />)}</div>
          </Container>
        )}
      </>
    );
  }

  // Roster fallback: a merged roster athlete renders the thin template;
  // an unknown slug is a 404 once both the API and the roster have spoken.
  if (roster.status === "ready") {
    return roster.athlete ? (
      <RosterAthleteProfile m={roster.athlete} peers={roster.peers} sportCtx={roster.sportCtx} />
    ) : (
      <NotFound />
    );
  }

  // The roster asset failed to load: say so, and offer a retry — never a
  // blank page, never a 404 for a slug that may exist.
  if (roster.status === "error") {
    return (
      <Container className="py-24">
        <div role="alert">
          <h1 className="font-display text-3xl font-semibold">The athlete directory couldn&rsquo;t be loaded</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">
            This profile lives in the full athlete directory, which didn&rsquo;t load just now. Check your connection and try again — nothing has been lost.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                rosterStarted.current = false;
                setRoster({ status: "idle" });
                setRosterAttempt((n) => n + 1);
              }}
              data-testid="button-retry-roster"
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
            >
              Try again
            </button>
            <Link href="/athletes" className="inline-flex min-h-11 items-center rounded-full border border-border px-5 py-2.5 text-sm font-bold">
              All athletes
            </Link>
          </div>
        </div>
      </Container>
    );
  }

  // Loading: the API attempt, then the roster fetch. Same skeleton the
  // profile page has always shown while it waits.
  return (
    <Container className="py-24">
      <div role="status" aria-label="Loading athlete profile">
        <div className="mi-skeleton h-10 w-2/3" />
        <div className="mi-skeleton mt-4 h-5 w-1/2" />
        <div className="mi-skeleton mt-8 h-64 w-full" />
        <p className="sr-only">Loading athlete profile…</p>
      </div>
    </Container>
  );
}
