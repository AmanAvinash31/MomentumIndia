import { athleteDirectoryHref } from "@/lib/seo";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import { Search, ArrowRight, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useUserHub } from "@/lib/user-hub";
import { updateClientSeo, withSite } from "@/lib/seo";
import { cleanSportLabel } from "@shared/events-directory";

import { athleteSportKey } from "@/lib/athlete-events";
import { AthleteCalendar } from "@/components/athlete-calendar";
import { AthleteFollow } from "@/components/athlete-follow";
import { PEOPLE, findPerson, personMedals, personGames, ARTICLES, personalPhoto, type Person } from "@/data";
import { findRosterAthlete, loadMergedAthletes } from "@/data/athletes-all-loader";
import { ROSTER_FULL_NAMES, mergedAthleteSports, isMergedMedallist, displayMedals, isKnownMedallistWithUnverifiedCounts, sameSportPeers, sportContext, type MergedAthlete } from "@/data/athletes-all-core";
import { getAthleteExtras } from "@/data/athlete-profile-extras";
import { hubSportOf, slugify } from "@shared/events-hubs";
import { INDIA_STATES_AND_UTS } from "@shared/india-cities";
import { RosterAthleteProfile, HUB_SPORT_SLUGS } from "@/components/roster-athlete-profile";
import { UnifiedSearch } from "@/components/unified-search";
import { Container, Kicker, MedalTriplet, Img, SectionHead } from "@/components/site";
import { AthleteSpotlight } from "@/components/athlete-spotlight";
import { AthleteRedesign } from "@/components/athlete-profile";
import { StoryCard } from "./home";
import NotFound from "./not-found";
import { cn } from "@/lib/utils";
import { useFlipList, useInViewOnce, useRevealScope } from "@/lib/motion";
import { Stat } from "@/components/premium";

/* v1.4.189 — the review's profile card: Olympic medals and
 * Asian/Commonwealth medals separately, counted from the verified
 * career (never from the roster's unverified 0/0/0). Shown only when
 * the career carries medals at those Games; roster-only rows show the
 * verified triplet (or nothing) instead. */
function gamesMedalSplit(p: MergedAthlete): { oly: number; ac: number } {
  let oly = 0, ac = 0;
  for (const c of p.career) {
    if (!c.medal) continue;
    if (c.games === "Olympics") oly++;
    else if (c.games === "Asian Games" || c.games === "Commonwealth Games") ac++;
  }
  return { oly, ac };
}

/* v1.4.189 — "Data still being verified" badge (review). The roster
 * row's verification_status is the flag; a known medallist whose
 * counts are still being verified is flagged too. */
function isStillBeingVerified(p: MergedAthlete): boolean {
  if (!p.roster) return false;
  return p.roster.verification_status === "needs-check" || isKnownMedallistWithUnverifiedCounts(p.roster);
}

/* v1.4.175 — featured champion card: pointer tilt (desktop only — the
 * (pointer:fine) gate), photo zoom on hover (the Img's
 * group-hover:scale-105, unchanged), medal gleam once on scroll into
 * view. Phones get the gleam on scroll; tilt never fires on touch. */
function FeaturedAthleteCard({ p }: { p: MergedAthlete }) {
  const [ref, inView] = useInViewOnce<HTMLAnchorElement>(0.3);
  const dm = displayMedals(p);
  const photo = personalPhoto(p.slug);
  const spDisp = cleanSportLabel(p.sport);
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
      <Img src={p.img} alt={photo ? p.name : `Illustrative ${spDisp || "Indian sports"} photography`} fit="cover" className="object-[50%_20%] transition-transform duration-1000 group-hover:scale-105" /><div className="scrim-b absolute inset-0" />
      <div className="absolute inset-x-0 bottom-0 p-4">{spDisp && <p className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-saffron">{spDisp}</p>}<p className="mt-1 font-display text-xl font-semibold leading-tight md:text-2xl">{p.name}</p>{dm && <MedalTriplet g={dm.G} s={dm.S} b={dm.B} size="sm" className="mt-2 gap-3" />}
        {(() => { const split = gamesMedalSplit(p); return split.oly + split.ac > 0 ? (
          <p className="mt-1 text-xs text-white/80">Olympics: {split.oly} {split.oly === 1 ? "medal" : "medals"} · Asian/Commonwealth: {split.ac} {split.ac === 1 ? "medal" : "medals"}</p>
        ) : null; })()}
        
      </div>
    </Link>
  );
}

import { PaginationControl } from "@/components/pagination-control";
import { avatarSrcSet } from "@/lib/image-fit";

export function AthletesIndex() {
  const routeParams = useParams<{ sport?: string }>();
  const [q, setQ] = useState(""); const [sp, setSp] = useState("all"); const [gm, setGm] = useState("all"); const [g, setG] = useState("all");
  const [senior, setSenior] = useState("all"); const [medallist, setMedallist] = useState("all"); const [chessGm, setChessGm] = useState("all");
  /* v1.4.189 — medal-type filter (review: filters include medal type).
     Matches the verified display count (displayMedals), so an athlete
     with no verified count for that medal never matches — the filter
     can only narrow to a verified fact, never to a 0. */
  const [mt, setMt] = useState<"all" | "G" | "S" | "B">("all");
  const [page, setPage] = useState(() => {
    try {
      const p = Number.parseInt(new URLSearchParams(window.location.search).get("page") ?? "1", 10);
      return Number.isFinite(p) && p >= 1 ? p : 1;
    } catch {
      return 1;
    }
  });
  const { followedAthletes } = useUserHub();
  const [followingOnly, setFollowingOnly] = useState(false);
  const sportSlug = athleteSportKey(sp);
  /* v1.4.184 §21: the shared search, scoped to athletes. The local
     input below stays — it live-filters the whole 3,630-row directory
     and syncs ?q=, which the scoped search (PEOPLE profiles only)
     does not cover. Picking an athlete in the scoped search filters
     this directory to that name instead of navigating away. */
  const [unifiedOpen, setUnifiedOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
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
  // being verified). Chess GM: roster.chess_gm. Medal type: the verified
  // display count (displayMedals) holds that medal — a null display
  // count never matches, so the filter cannot surface an unverified 0.
  const list = useMemo(() => athletesList.filter(p => (!followingOnly || followedAthletes.includes(p.slug)) && (sp === "all" || mergedAthleteSports(p).includes(sp)) && (gm === "all" || personGames(p).includes(gm)) && (g === "all" || p.gender === g) && (senior === "all" || (senior === "yes" && !!p.roster?.senior_teams)) && (medallist === "all" || (medallist === "yes" && isMergedMedallist(p))) && (chessGm === "all" || (chessGm === "yes" && p.roster?.chess_gm === true)) && (mt === "all" || (displayMedals(p)?.[mt] ?? 0) > 0) && (!q || `${p.name} ${mergedAthleteSports(p).join(" ")}`.toLowerCase().includes(q.toLowerCase()))), [athletesList, q, sp, gm, g, senior, medallist, chessGm, mt, followingOnly, followedAthletes]);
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
  /* v1.4.186 §9: scroll reveal on the featured cards. The scan
     re-runs when the directory loads, so the grid — which only
     renders once the roster is ready — is observed. */
  const revealRef = useRevealScope<HTMLDivElement>([directory.status]);

  const reset = () => { setFollowingOnly(false); setQ(""); setSp("all"); setGm("all"); setG("all"); setSenior("all"); setMedallist("all"); setChessGm("all"); setMt("all"); setPage(1); };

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
      const routeSportSlug = routeParams.sport?.toLowerCase();
      const sport = params.get("sport");
      if (routeSportSlug) {
        const selection = sportsOptions.find(s => slugify(s) === routeSportSlug || slugify(hubSportOf(s)) === routeSportSlug);
        if (selection) setSp(selection);
      } else if (sport) {
        const selection = sportsOptions.includes(sport) ? sport : sportsOptions.find(s => s.toLowerCase() === sport.toLowerCase());
        if (selection) setSp(selection);
      }
      const pNum = Number.parseInt(params.get("page") ?? "1", 10);
      if (Number.isFinite(pNum) && pNum >= 1) setPage(pNum);
      if (params.get("following") === "yes") setFollowingOnly(true);
      const games = params.get("games");
      if (games && gamesOptions.includes(games)) setGm(games);
      const cat = params.get("cat");
      if (cat === "M" || cat === "F" || cat === "X") setG(cat);
      if (params.get("senior") === "yes") setSenior("yes");
      if (params.get("medallist") === "yes") setMedallist("yes");
      if (params.get("chessgm") === "yes") setChessGm("yes");
      const medal = params.get("medal");
      if (medal === "G" || medal === "S" || medal === "B") setMt(medal);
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
      if (sp !== "all" && !routeParams.sport) params.set("sport", sp);
      if (followingOnly) params.set("following", "yes");
      if (gm !== "all") params.set("games", gm);
      if (g !== "all") params.set("cat", g);
      if (senior !== "all") params.set("senior", senior);
      if (medallist !== "all") params.set("medallist", medallist);
      if (chessGm !== "all") params.set("chessgm", chessGm);
      if (mt !== "all") params.set("medal", mt);
      if (page > 1) params.set("page", String(page));
      const qs = params.toString();
      const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", url);
    } catch {
      /* history unavailable — filters still work in-memory */
    }
  }, [q, sp, gm, g, senior, medallist, chessGm, mt, page, filtersRestored, followingOnly, routeParams.sport]);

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
  // v1.4.188 (item B): hero counters are gated on the directory load —
  // athletesList is [] while loading, so the intro and the Stat strip
  // would flash "0 athletes" / "0" values. One shared skeleton value
  // (the shared Stat takes a ReactNode, so no shared-component change).
  // Loaded numbers are unchanged.
  const heroLoadingValue = (
    <span className="mi-skeleton" role="status" aria-label="Loading athlete counts" style={{ display: "inline-block", width: "2.5em", height: "1em", verticalAlign: "text-bottom" }}>&nbsp;</span>
  );
  return (
    <Container className="mi-wrap py-5 md:py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2" data-testid="athletes-glance">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">India&apos;s athletes</h1>
        <p className="text-xs font-semibold text-muted-foreground">
          {athletesLoading ? heroLoadingValue : totals.athletes} profiles · {athletesLoading ? "" : totals.sports + " sports"}
        </p>
      </div>
      {page === 1 && !followingOnly && !q && sp === "all" && gm === "all" && g === "all" && senior === "all" && medallist === "all" && chessGm === "all" && mt === "all" && <AthleteSpotlight people={athletesList} />}
      <div className="mt-4 py-2">
        <div className="flex flex-col gap-2 lg:flex-row">
          <label className="relative flex-1"><span className="sr-only">Search athletes</span><Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder="Search by name or sport" data-testid="input-athlete-search" className="h-11 w-full rounded-full border border-input bg-background pl-11 pr-4 outline-none focus:ring-2 focus:ring-primary" /></label>
          <button type="button" onClick={() => setUnifiedOpen(true)} data-testid="button-athlete-unified-search" className="hidden h-11 shrink-0 items-center gap-2 rounded-full border border-input bg-background px-4 text-sm font-bold hover:border-primary">
            <Search className="h-4 w-4 text-muted-foreground" />Search athletes
          </button>
          <UnifiedSearch
            open={unifiedOpen}
            onClose={() => setUnifiedOpen(false)}
            scope="athletes"
            onSelect={(_href, term) => {
              if (term) {
                setQ(term);
                setPage(1);
              }
            }}
          />
          <div>
              <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                <button type="button" onClick={reset} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition", !followingOnly && medallist === "all" && gm === "all" && sp === "all" ? "bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]" : "bg-[#F5F5F7] text-[#1D1D1F] dark:bg-white/10 dark:text-slate-200")}>All</button>
                {(followedAthletes.length > 0 || followingOnly) && (
                  <button type="button" aria-pressed={followingOnly} onClick={() => { setFollowingOnly(!followingOnly); setPage(1); }}
                    className={cn("min-h-11 shrink-0 rounded-full px-3.5 text-xs font-semibold", followingOnly ? "bg-foreground text-background" : "bg-muted text-foreground")}>
                    My athletes ({followedAthletes.length})
                  </button>
                )}
                <button type="button" onClick={() => handleFilterChange(setMedallist)(medallist === "yes" ? "all" : "yes")} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition", medallist === "yes" ? "bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]" : "bg-[#F5F5F7] text-[#1D1D1F] dark:bg-white/10 dark:text-slate-200")}>Medallists</button>
                <button type="button" onClick={() => handleFilterChange(setGm)(gm === "Olympics" ? "all" : "Olympics")} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition", gm === "Olympics" ? "bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]" : "bg-[#F5F5F7] text-[#1D1D1F] dark:bg-white/10 dark:text-slate-200")}>Olympics</button>
                <button type="button" onClick={() => handleFilterChange(setGm)(gm === "Asian Games" ? "all" : "Asian Games")} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition", gm === "Asian Games" ? "bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]" : "bg-[#F5F5F7] text-[#1D1D1F] dark:bg-white/10 dark:text-slate-200")}>Asian Games</button>
                <button type="button" onClick={() => handleFilterChange(setGm)(gm === "Commonwealth Games" ? "all" : "Commonwealth Games")} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition", gm === "Commonwealth Games" ? "bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]" : "bg-[#F5F5F7] text-[#1D1D1F] dark:bg-white/10 dark:text-slate-200")}>CWG</button>
                <button type="button" onClick={() => setFiltersOpen(v => !v)} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition", filtersOpen ? "bg-[#0071E3] text-white" : "bg-[#F5F5F7] text-[#0071E3] dark:bg-white/10 dark:text-amber-300")}>{filtersOpen ? "Hide filters" : "More filters ▾"}</button>
              </div>
              {filtersOpen && (
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <select value={sp} onChange={e => handleFilterChange(setSp)(e.target.value)} aria-label="Sport" data-testid="select-athlete-sport" className="h-10 min-w-0 rounded-xl bg-[#F5F5F7] px-3 text-xs font-semibold dark:bg-white/10"><option value="all">All sports</option>{sportsOptions.map(s => <option key={s}>{s}</option>)}</select>
                  <select value={gm} onChange={e => handleFilterChange(setGm)(e.target.value)} aria-label="Games" data-testid="select-athlete-games" className="h-10 min-w-0 rounded-xl bg-[#F5F5F7] px-3 text-xs font-semibold dark:bg-white/10"><option value="all">All Games</option><option>Olympics</option><option>Asian Games</option><option>Commonwealth Games</option><option>World Championships</option><option>Paralympics</option><option>Asian Para Games</option></select>
                  <select value={g} onChange={e => handleFilterChange(setG)(e.target.value)} aria-label="Category" data-testid="select-athlete-gender" className="h-10 min-w-0 rounded-xl bg-[#F5F5F7] px-3 text-xs font-semibold dark:bg-white/10"><option value="all">All genders</option><option value="M">Men</option><option value="F">Women</option><option value="X">Mixed</option></select>
                  <select value={mt} onChange={e => { setMt(e.target.value as "all" | "G" | "S" | "B"); setPage(1); }} aria-label="Medal type" data-testid="select-athlete-medal-type" className="h-10 min-w-0 rounded-xl bg-[#F5F5F7] px-3 text-xs font-semibold dark:bg-white/10"><option value="all">Any medal</option><option value="G">Gold</option><option value="S">Silver</option><option value="B">Bronze</option></select>
                  <select value={senior} onChange={e => handleFilterChange(setSenior)(e.target.value)} aria-label="Senior team" data-testid="select-athlete-senior" className="h-10 min-w-0 rounded-xl bg-[#F5F5F7] px-3 text-xs font-semibold dark:bg-white/10"><option value="all">All squads</option><option value="yes">Senior-team players</option></select>
                  <select value={medallist} onChange={e => handleFilterChange(setMedallist)(e.target.value)} aria-label="Medallist" data-testid="select-athlete-medallist" className="h-10 min-w-0 rounded-xl bg-[#F5F5F7] px-3 text-xs font-semibold dark:bg-white/10"><option value="all">Medal status</option><option value="yes">Medallists only</option></select>
                  <select value={chessGm} onChange={e => handleFilterChange(setChessGm)(e.target.value)} aria-label="Chess grandmaster" data-testid="select-athlete-gm" className="h-10 min-w-0 rounded-xl bg-[#F5F5F7] px-3 text-xs font-semibold dark:bg-white/10"><option value="all">Chess titles</option><option value="yes">Chess grandmasters</option></select>
                </div>
              )}
            </div>
            </div>
</div>
      {sp !== "all" && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" aria-label={"Clear " + sp + " filter"} onClick={() => handleFilterChange(setSp)("all")}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-semibold text-background">
            {sp} <X aria-hidden="true" className="h-4 w-4" />
          </button>
          {HUB_SPORT_SLUGS.has(sportSlug) && (
            <Link href={"/events/sport/" + sportSlug} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold hover:underline">
              Sport calendar <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span aria-live="polite">{athletesLoading ? "Loading athletes…" : `${list.length} ${list.length === 1 ? "result" : "results"}${featured.length > 0 ? ` · ${featured.length} featured` : ""}`}</span>
        <span className="flex items-center gap-1.5 font-medium">
          {followingOnly ? "Saved on this device" : "Sources include Wikidata, Wikipedia, IOA and SAI."}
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
        <div className="mi-empty mt-6"><p>{followingOnly && followedAthletes.length === 0 ? "Follow an athlete to save their profile here." : "No athletes match those filters."}</p><span className="mi-empty--sub">Try widening the sport, Games or category filters.</span><button onClick={reset} data-testid="button-reset-filters" className="mi-btn mi-btn--outline mt-4">Clear all filters</button></div>
      ) : <>
        {page === 1 && featured.length > 0 && <div ref={revealRef}><h2 className="mt-8 font-display text-2xl font-semibold">Featured champions</h2><div ref={featuredFlipRef} className="mi-reveal mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">{featured.map(p => <FeaturedAthleteCard key={p.slug} p={p} />)}</div></div>}
        {rest.length > 0 && (
          <>
            <ul ref={restFlipRef} className="mt-8 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {paginatedRest.map(p => { const dm = displayMedals(p); const photo = personalPhoto(p.slug); return (
                <li key={p.slug} data-flip-key={p.slug} className="min-w-0"><Link href={`/athletes/${p.slug}`} data-testid={`row-athlete-${p.slug}`} className="group flex items-center gap-3 rounded-lg border border-border bg-card p-3 hover:border-primary">
                  {photo ? (
                    /* v1.4.116: the 44px avatars used to download the full
                       200–700 KiB originals; the 144w variant (2x DPR)
                       is the right size, and they load lazy. Same photos. */
                    <span className="aspect-square h-11 w-11 shrink-0 overflow-hidden rounded-full bg-muted"><img src={photo} srcSet={avatarSrcSet(photo)} sizes="144px" loading="lazy" alt="" className="h-full w-full object-cover object-[50%_20%]" /></span>
                  ) : (
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-muted font-display font-semibold">{p.name.split(" ").map(w => w[0]).slice(0, 2).join("")}</span>
                  )}
                  <span className="min-w-0 flex-1"><span className="block truncate font-bold group-hover:text-primary">{p.name}</span><span className="block truncate text-xs text-muted-foreground">{[cleanSportLabel(p.sport), personGames(p).join(", ")].filter(Boolean).join(" · ")}</span></span>
                  {dm && <MedalTriplet g={dm.G} s={dm.S} b={dm.B} size="sm" className="gap-2 text-sm" />}
                </Link></li>); })}
            </ul>
            <PaginationControl
              page={page}
              setPage={(next) => { setPage(next); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              pageSize={PAGE_SIZE}
              totalItems={rest.length}
              label="more athletes"
              hrefForPage={(next) => next <= 1 ? (routeParams.sport ? `/athletes/sport/${routeParams.sport}` : "/athletes") : `${routeParams.sport ? `/athletes/sport/${routeParams.sport}` : "/athletes"}?page=${next}`}
              alwaysShow
            />
          </>
        )}
      </>}
      {sportsOptions.length > 0 && (
        <section className="mt-12 rounded-2xl border border-border bg-card p-6" aria-label="Browse athletes by sport">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-foreground">Browse athletes by sport</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Jump directly to verified Indian medallists and squads across every Olympic and Asian Games discipline.</p>
            </div>
            <Link href="/events" className="text-xs font-bold text-primary hover:underline">Browse 2026–27 Events Directory →</Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {sportsOptions.slice(0, 28).map((s) => (
              <Link
                key={s}
                href={athleteDirectoryHref(s)}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary hover:text-primary"
              >
                {s}
              </Link>
            ))}
          </div>
          <div className="mt-5 border-t border-border pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Upcoming sports events across India&apos;s States &amp; UTs</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {INDIA_STATES_AND_UTS.map((st) => (
                <Link
                  key={st.name}
                  href={`/events/state/${slugify(st.name)}`}
                  className="rounded-md bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground/85 hover:bg-primary/15 hover:text-primary"
                >
                  {st.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </Container>
  );
}

import {TournamentLinks} from "@/components/tournament-results";
export function AthleteProfile() {
  const { slug } = useParams<{ slug: string }>();

  const staticPerson = findPerson(slug === "ankush-panghal" ? "ankush" : slug);
  // A missing database row is normal for a roster-only profile. Keep the API
  // 404 for direct lookups and opt into a nullable result for this fallback.
  const { data: profileData, isLoading: profileLoading } = useQuery<{ athlete: Person | null }>({
    queryKey: ["/api/athletes", slug, { fallback: "roster" }],
    enabled: !!slug && !staticPerson,
    staleTime: 60000,
  });

  const rosterQuery = useQuery({
    queryKey: ["athlete-roster", slug],
    enabled: !!slug && !staticPerson && !profileLoading && !profileData?.athlete,
    queryFn: async () => {
      const [athlete, all] = await Promise.all([findRosterAthlete(slug), loadMergedAthletes()]);
      return {
        athlete,
        peers: athlete ? sameSportPeers(all, athlete, 12) : [],
        sportCtx: athlete?.roster
          ? sportContext(all.flatMap(x => x.roster ? [x.roster] : []), athlete.roster)
          : null,
      };
    },
  });
  const roster = rosterQuery.data;

  useEffect(() => {
    const person = profileData?.athlete;
    if (staticPerson || !person) return;
    const path = "/athletes/" + person.slug;
    const description = [person.name, person.sport, person.tagline].filter(Boolean).join(" · ");
    updateClientSeo(path, {
      path, title: withSite(person.name + " – " + person.sport), description,
      image: personalPhoto(person.slug) || "/img/relay.webp", type: "profile",
      status: 200, noindex: true, h1: person.name, body: [description],
      crumbs: [["Athletes", "/athletes"]],
      jsonld: [{
        "@context": "https://schema.org", "@type": person.isTeam ? "SportsTeam" : "Person",
        name: person.name, description, url: path,
      }],
    });
  }, [profileData, staticPerson]);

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
    const primarySp = p.sport.split(",")[0].trim();
    const extras = getAthleteExtras(p.slug);
    return (
      <>
        <AthleteRedesign p={p} fullName={fullName} />
        <TournamentLinks sport={p.sport.split(",")[0]} slug={p.slug}/>
        {(primarySp || extras?.state) && (
          <Container className="pt-8">
            <div className="flex flex-wrap items-center gap-2.5">
              {primarySp && HUB_SPORT_SLUGS.has(slugify(hubSportOf(primarySp))) && (
                <Link href={`/events/sport/${slugify(hubSportOf(primarySp))}`} className="rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:border-primary hover:text-primary">
                  Upcoming {primarySp} events →
                </Link>
              )}
              {primarySp && (
                <Link href={athleteDirectoryHref(primarySp)} className="rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:border-primary hover:text-primary">
                  All Indian {primarySp} athletes →
                </Link>
              )}
              {extras?.state && (
                <Link href={`/events/state/${slugify(extras.state)}`} className="rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:border-primary hover:text-primary">
                  {extras.state} sports calendar →
                </Link>
              )}
            </div>
          </Container>
        )}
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
  if (roster) {
    return roster.athlete ? (
      <RosterAthleteProfile
        m={roster.athlete}
        peers={roster.peers}
        sportCtx={roster.sportCtx}
        follow={<AthleteFollow p={roster.athlete} />}
        calendar={<>
          <TournamentLinks sport={roster.athlete.sport} slug={roster.athlete.slug}/>
          <AthleteCalendar
            sports={mergedAthleteSports(roster.athlete)}
            historyTerms={roster.athlete.games}
          /></>
        }
      />
    ) : (
      <NotFound />
    );
  }

  // The roster asset failed to load: say so, and offer a retry — never a
  // blank page, never a 404 for a slug that may exist.
  if (rosterQuery.isError) {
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
              onClick={() => void rosterQuery.refetch()}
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
