import { useEffect, useState, lazy, Suspense, Fragment } from "react";
import { Switch, Route, Router, Redirect, Link, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PrefsProvider } from "@/lib/prefs";
import { ScrollButtons, Header, Footer, SubscribeDialog } from "@/components/site";
import { MobileTabBar } from "@/components/tab-bar";
import { UnifiedSearch } from "@/components/unified-search";
import { LegalBoundary } from "@/components/legal-boundary";
import { CmpBanner } from "@/components/cmp-banner";
import Home from "@/pages/home";
import NotFound from "@/pages/not-found";
import { DiscoveryLinks } from "@/components/discovery-links";
import { LEGACY, seoFor, updateClientSeo, readSsrSeoState } from "@/lib/seo";
import { miniTitleForLocation, SCROLL_SHRINK_PX } from "@/lib/mobile-nav-196";
import { Analytics } from "@/lib/analytics";
import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";

const EventsPage = lazy(() => import("@/pages/events"));
const EventHubPage = lazy(() => import("@/pages/event-hub"));
const EventDetail = lazy(() => import("@/pages/event-detail").then(m => ({ default: m.EventDetail })));
const SubmitEventPage = lazy(() => import("@/pages/submit-event"));
const NewsIndex = lazy(() => import("@/pages/news").then(m => ({ default: m.NewsIndex })));
const ArticlePage = lazy(() => import("@/pages/news").then(m => ({ default: m.ArticlePage })));
const Ahmedabad2030 = lazy(() => import("@/pages/games").then(m => ({ default: m.Ahmedabad2030 })));
const AsianGames2026 = lazy(() => import("@/pages/games-2026").then(m => ({ default: m.AsianGames2026 })));
const CommonwealthGames2026 = lazy(() => import("@/pages/games-2026").then(m => ({ default: m.CommonwealthGames2026 })));
const AsianParaGames = lazy(() => import("@/pages/asian-para"));
const ParaHub = lazy(() => import("@/pages/plus").then(m => ({ default: m.ParaHub })));
const WomenInSport = lazy(() => import("@/pages/plus").then(m => ({ default: m.WomenInSport })));
const AthletesIndex = lazy(() => import("@/pages/athletes").then(m => ({ default: m.AthletesIndex })));
const AthleteProfile = lazy(() => import("@/pages/athletes").then(m => ({ default: m.AthleteProfile })));
const NextMajor = lazy(() => import("@/pages/next-major"));
const LiveHub=lazy(()=>import("@/pages/live-hub"));
const Funzone=lazy(()=>import("@/pages/funzone"));
const KheloIndiaMedalTally = lazy(() => import("@/pages/khelo-india-medal-tally"));
import "@/coverage.css";
const MajorEventsHub = lazy(() => import("@/pages/major-events"));
const LegacyHub = lazy(() => import("@/pages/legacy-hub").then(m => ({ default: m.LegacyHub })));
const Faq = lazy(() => import("@/pages/explore").then(m => ({ default: m.Faq })));
const Contact = lazy(() => import("@/pages/legal").then(m => ({ default: m.Contact })));

// Secondary / non-SEO routes remain lazy-loaded
const AthleteCompare = lazy(() => import("@/pages/compare"));
const CorrectionsPage = lazy(() => import("@/pages/corrections"));
const Schedule = lazy(() => import("@/pages/explore").then(m => ({ default: m.Schedule })));
const Sports = lazy(() => import("@/pages/explore").then(m => ({ default: m.Sports })));
const SportPage = lazy(() => import("@/pages/sport"));
const Nations = lazy(() => import("@/pages/explore").then(m => ({ default: m.Nations })));
const GuidePage = lazy(() => import("@/pages/guide"));
const About = lazy(() => import("@/pages/explore").then(m => ({ default: m.About })));
const PrivacyPolicy = lazy(() => import("@/pages/legal").then(m => ({ default: m.PrivacyPolicy })));
const TermsOfUse = lazy(() => import("@/pages/legal").then(m => ({ default: m.TermsOfUse })));
const Pathway = lazy(() => import("@/pages/rise").then(m => ({ default: m.Pathway })));
const Facilities = lazy(() => import("@/pages/rise").then(m => ({ default: m.Facilities })));
const FacilityDetail = lazy(() => import("@/pages/rise").then(m => ({ default: m.FacilityDetail })));
const Stories = lazy(() => import("@/pages/rise").then(m => ({ default: m.Stories })));
const SportingNation = lazy(() => import("@/pages/nation"));
const Vision2030 = lazy(() => import("@/pages/vision2030"));
const AdminPage = lazy(() => import("@/pages/admin"));
const WhereToWatch = lazy(() => import("@/pages/live").then(m => ({ default: m.WhereToWatch })));
const Leagues = lazy(() => import("@/pages/live").then(m => ({ default: m.Leagues })));
const StateLeaderboards = lazy(() => import("@/pages/live").then(m => ({ default: m.StateLeaderboards })));
const FanZone = lazy(() => import("@/pages/fan"));
const PollsPage = lazy(() => import("@/pages/polls"));
const AdoptGround = lazy(() => import("@/pages/community").then(m => ({ default: m.AdoptGround })));
const SportsAgentPage = lazy(() => import("@/pages/agent"));
const DataSourcesPage = lazy(() => import("@/pages/sources"));

const PATH_MODE = typeof window !== "undefined" && (Boolean((window as any).__MI_PATH__) || /^https?:$/i.test(window.location.protocol));

function setMeta(sel: string, attr: string, val: string, create: () => HTMLElement) {
  let el = document.head.querySelector(sel) as HTMLElement | null;
  if (!el) { el = create(); document.head.appendChild(el); }
  el.setAttribute(attr, val);
}

function ScrollTop() {
  const [loc] = useLocation();
  useEffect(() => {
    const hash = typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
    if (hash) {
      let tries = 0;
      const attempt = () => {
        const target = document.getElementById(hash);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        if (tries++ < 8) window.setTimeout(attempt, 80);
      };
      attempt();
      return;
    }
    window.scrollTo(0, 0);
  }, [loc]);
  useEffect(() => {
    const search = typeof window !== "undefined" ? window.location.search : "";
    updateClientSeo(`${loc}${search}`);
  }, [loc]);
  return null;
}

export function PageSkeleton() {
  /* v1.4.186 §4: the skeleton uses the shared shimmer language
     (.mi-skeleton) on the layout wrap (.mi-wrap), instead of the
     one-off pulsing placeholder blocks. */
  return (
    <div className="mi-wrap py-12 space-y-6" role="status" aria-label="Loading page">
      <div className="mi-skeleton h-4 w-32">&nbsp;</div>
      <div className="mi-skeleton h-10 w-3/4 max-w-md">&nbsp;</div>
      <div className="mi-skeleton h-4 w-full max-w-xl">&nbsp;</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="mi-skeleton h-48">&nbsp;</div>
        ))}
      </div>
    </div>
  );
}

function Crumbs() {
  // Breadcrumb trail in the React app, from the same crumbs data the
  // server shell and BreadcrumbList JSON-LD already use (v1.4.16).
  // Nothing renders on pages without crumbs (e.g. the homepage).
  const [loc] = useLocation();
  // v1.4.168: no breadcrumb pill on the two 2026 Games pages (Aman's
  // call) — the Defining Days pages open with the hero image + scroll
  // story, and the pill duplicates the page title. Every other page
  // keeps its crumbs; the JSON-LD BreadcrumbList is untouched.
  if (
    loc === "/games/asian-games/aichi-nagoya-2026" ||
    loc === "/games/commonwealth-games/glasgow-2026" ||
    /^\/(?:events\/(?!(?:sport|city|state|month)(?:\/|$))[^/]+|major-events\/[^/]+)$/.test(loc)
  )
    return null;
  const s = seoFor(loc);
  if (!s.crumbs?.length) return null;
  const trail: [string, string][] = [["Home", "/"], ...s.crumbs];
  return (
    <div className="mi-wrap pt-4">
      <Breadcrumb>
        <BreadcrumbList className="min-w-0 flex-wrap break-words">
          {trail.map(([label, href]) => (
            <Fragment key={href}>
              <BreadcrumbItem>
                <BreadcrumbLink asChild><Link href={href}>{label}</Link></BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </Fragment>
          ))}
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="break-words">{s.h1}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
}

function AppRouter() {
  /* v1.4.186 §4: the route fade (.mi-page-in) is keyed on
     the pathname, so every navigation fades the new page in once.
     Reduced motion and the Lite switch turn it off in CSS. */
  const [loc] = useLocation();
  return (
    <div key={loc} className="mi-page-in" data-mi-route={loc}>
    <Suspense fallback={<PageSkeleton />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/live" component={LiveHub}/>
        <Route path="/khelo-india-medal-tally" component={KheloIndiaMedalTally} />
        <Route path="/funzone" component={Funzone}/>
        <Route path="/events" component={EventsPage} />
        <Route path="/submit-event" component={SubmitEventPage} />
        <Route path="/major-events" component={MajorEventsHub} />
        <Route path="/next-major" component={NextMajor} />
        <Route path="/major-events/:slug" component={EventDetail} />
        <Route path="/local-events/state/:state" component={EventHubPage} />
        <Route path="/local-events/city/:city" component={EventHubPage} />
        <Route path="/local-events" component={EventsPage} />
        {/* Events hubs (v1.4.54) — before /events/:id, so /events/sport
            etc. never fall through to the event-detail route.
            City hubs added in v1.4.60 (same component, same position). */}
        <Route path="/events/sport/:sport" component={EventHubPage} />
        <Route path="/events/state/:state" component={EventHubPage} />
        <Route path="/events/month/:month" component={EventHubPage} />
        <Route path="/events/city/:city" component={EventHubPage} />
        <Route path="/events/sport/:sport/state/:state" component={EventHubPage} />
        <Route path="/events/sport/:sport/month/:month" component={EventHubPage} />
        <Route path="/events/state/:state/month/:month" component={EventHubPage} />
        <Route path="/events/sport/:sport/city/:city" component={EventHubPage} />
        <Route path="/events/city/:city/month/:month" component={EventHubPage} />
        <Route path="/events/sport/:sport/state/:state/month/:month" component={EventHubPage} />
        <Route path="/events/sport/:sport/city/:city/month/:month" component={EventHubPage} />
        <Route path="/events/:id" component={EventDetail} />
        <Route path="/medals" component={LegacyHub} />
        <Route path="/legacy" component={LegacyHub} />
        <Route path="/match-centre" component={SportsAgentPage} />
        <Route path="/news" component={NewsIndex} />
        <Route path="/news/:slug" component={ArticlePage} />
        <Route path="/watch" component={WhereToWatch} />
        <Route path="/leagues" component={Leagues} />
        <Route path="/states" component={StateLeaderboards} />
        <Route path="/fan-zone" component={FanZone} />
        <Route path="/polls" component={PollsPage} />
        <Route path="/adopt-a-ground" component={AdoptGround} />
        <Route path="/support" component={AdoptGround} />
        <Route path="/games/ahmedabad-2030" component={Ahmedabad2030} />
        {/* v1.4.158: nested URLs. The short /games/…-2026 paths
            301-redirect (seo.ts LEGACY) to these recap pages. */}
        <Route path="/games/asian-games/aichi-nagoya-2026" component={AsianGames2026} />
        <Route path="/games/commonwealth-games/glasgow-2026" component={CommonwealthGames2026} />
        <Route path="/athletes" component={AthletesIndex} />
        <Route path="/athletes/sport/:sport" component={AthletesIndex} />
        {/* v1.4.185 §3.1: the compare route must sit BEFORE
            /athletes/:slug, or "compare" would match as a slug. */}
        <Route path="/athletes/compare" component={AthleteCompare} />
        <Route path="/athletes/:slug" component={AthleteProfile} />
        <Route path="/event">{() => <Redirect to="/events" replace />}</Route>
        <Route path="/event/:slug">{(params: { slug: string }) => <Redirect to={`/events/${params.slug}`} replace />}</Route>
        <Route path="/athlete">{() => <Redirect to="/athletes" replace />}</Route>
        <Route path="/athlete/:slug">{(params: { slug: string }) => <Redirect to={`/athletes/${params.slug}`} replace />}</Route>
        <Route path="/sport">{() => <Redirect to="/sports" replace />}</Route>
        <Route path="/sport/:slug">{(params: { slug: string }) => <Redirect to={`/sports/${params.slug}`} replace />}</Route>
        <Route path="/poll">{() => <Redirect to="/polls" replace />}</Route>
        <Route path="/sporting-nation" component={SportingNation} />
        <Route path="/sporting-nation/:section" component={SportingNation} />
        <Route path="/india-sports-vision-2030" component={Vision2030} />
        <Route path="/pathway" component={Pathway} />
        <Route path="/facilities/:slug" component={FacilityDetail} />
        <Route path="/facilities" component={Facilities} />
        <Route path="/stories" component={Stories} />
        <Route path="/games/asian-para-games-2026" component={AsianParaGames} />
        <Route path="/para" component={ParaHub} />
        <Route path="/women" component={WomenInSport} />
        <Route path="/schedule" component={Schedule} />
        <Route path="/guide" component={GuidePage} />
        <Route path="/sports/yoga">{() => <Redirect to="/sports/yogasana" replace />}</Route>
        <Route path="/sports/:slug" component={SportPage} />
        <Route path="/sports" component={Sports} />
        <Route path="/nations" component={Nations} />
        <Route path="/faq" component={Faq} />
        <Route path="/about/sources" component={DataSourcesPage} />
        {/* v1.4.185 §3.5 / B10: public corrections log. */}
        <Route path="/about/corrections" component={CorrectionsPage} />
        <Route path="/about" component={About} />
        {/* v1.4.188 (G) — legal split: /about/privacy serves the same
            PrivacyPolicy component as /privacy (which keeps working
            exactly as-is); /about/terms is a shell until the terms
            copy is approved. Both MUST sit before /about/:tab, or the
            :tab route would swallow them (tab "privacy" is not a
            known About tab). */}
        <Route path="/about/privacy">{() => <LegalBoundary><PrivacyPolicy /></LegalBoundary>}</Route>
        <Route path="/about/terms">{() => <LegalBoundary><TermsOfUse /></LegalBoundary>}</Route>
        <Route path="/about/:tab">{() => <LegalBoundary><About /></LegalBoundary>}</Route>
        <Route path="/privacy">{() => <LegalBoundary><PrivacyPolicy /></LegalBoundary>}</Route>
        <Route path="/contact">{() => <LegalBoundary><Contact /></LegalBoundary>}</Route>
        <Route path="/admin" component={AdminPage} />
        {LEGACY.map(([from, to]) => <Route key={from} path={from}><Redirect to={to} replace /></Route>)}
        <Route component={NotFound} />
      </Switch>
    </Suspense>
    </div>
  );
}

function Shell() {
  /* v1.4.116: the MotionConfig lived here, so framer-motion (39 KiB)
     loaded on every page although only the nation and rise routes use
     it. It now wraps those two pages from inside their own modules
     (nation.tsx / rise.tsx, with the same lite-pref rule), and the
     motion-vendor chunk loads only with them. */
  const [search, setSearch] = useState(false);
  const [sub, setSub] = useState(false);
  const [loc] = useLocation();

  // v1.4.196: shrinking header — body.scrolled toggles at scrollY > 24
  // (preview rule), driving the compact header + collapsing title in
  // mobile-nav-196.css. Unchanged by the v1.4.203 tab bar.
  useEffect(() => {
    const onScroll = () => {
      document.body.classList.toggle("scrolled", window.scrollY > SCROLL_SHRINK_PX);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const ssrSeo = readSsrSeoState();
  const fallbackSeo = seoFor(loc);
  const miniH1 = ssrSeo?.path === loc
    ? (ssrSeo.h1 || (fallbackSeo.status === 404 ? "" : fallbackSeo.h1))
    : (fallbackSeo.status === 404 ? "" : fallbackSeo.h1);
  const miniTitle = miniTitleForLocation(loc, miniH1);
  const openSearch = () => setSearch(true);

  return (
    <Fragment>
      <a
        href="#main"
        onClick={e => { e.preventDefault(); document.getElementById("main")?.focus(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:font-bold focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
      >
        Skip to content
      </a>
      <Header onSearch={openSearch} miniTitle={miniTitle} />
      <main id="main" tabIndex={-1} className="outline-none"><ScrollTop /><Analytics /><Crumbs /><AppRouter /></main>
      {ssrSeo?.path === loc && <DiscoveryLinks groups={ssrSeo.groups} />}
      <Footer />
      <ScrollButtons />
      {/* v1.4.203: the floating tab bar is the only mobile
          navigation (the push-over drawer is gone). */}
      <MobileTabBar searchOpen={search} onSearchOpen={openSearch} onSearchClose={() => setSearch(false)} />
      <UnifiedSearch open={search} onClose={() => setSearch(false)} />
      <SubscribeDialog open={sub} setOpen={setSub} />
      <CmpBanner />
    </Fragment>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PrefsProvider>
        <TooltipProvider>
          <Toaster />
          {PATH_MODE ? <Router><Shell /></Router> : <Router hook={useHashLocation}><Shell /></Router>}
        </TooltipProvider>
      </PrefsProvider>
    </QueryClientProvider>
  );
}
