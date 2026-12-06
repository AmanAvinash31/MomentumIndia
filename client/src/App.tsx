import { useEffect, useState, lazy, Suspense, Fragment } from "react";
import { Switch, Route, Router, Redirect, Link, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PrefsProvider } from "@/lib/prefs";
import { ScrollButtons, Header, Footer, SubscribeDialog } from "@/components/site";
import { MobileTabBar } from "@/components/mobile-nav";
import { UnifiedSearch } from "@/components/unified-search";
import { CmpBanner } from "@/components/cmp-banner";
import Home from "@/pages/home";
import NotFound from "@/pages/not-found";
import { LEGACY, seoFor } from "@/lib/seo";
import { Analytics } from "@/lib/analytics";
import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";

// Route-level code-splitting with React.lazy
const NewsIndex = lazy(() => import("@/pages/news").then(m => ({ default: m.NewsIndex })));
const ArticlePage = lazy(() => import("@/pages/news").then(m => ({ default: m.ArticlePage })));
const MedalsOverview = lazy(() => import("@/pages/medals").then(m => ({ default: m.MedalsOverview })));
const MedalsGames = lazy(() => import("@/pages/medals").then(m => ({ default: m.MedalsGames })));
const Ahmedabad2030 = lazy(() => import("@/pages/games").then(m => ({ default: m.Ahmedabad2030 })));
// v1.4.158: 2026 Games wrap-up story pages (Asian Games Aichi-Nagoya + Commonwealth Games Glasgow).
const AsianGames2026 = lazy(() => import("@/pages/games-2026").then(m => ({ default: m.AsianGames2026 })));
const CommonwealthGames2026 = lazy(() => import("@/pages/games-2026").then(m => ({ default: m.CommonwealthGames2026 })));
const AthletesIndex = lazy(() => import("@/pages/athletes").then(m => ({ default: m.AthletesIndex })));
const AthleteProfile = lazy(() => import("@/pages/athletes").then(m => ({ default: m.AthleteProfile })));
const Schedule = lazy(() => import("@/pages/explore").then(m => ({ default: m.Schedule })));
const Sports = lazy(() => import("@/pages/explore").then(m => ({ default: m.Sports })));
const Nations = lazy(() => import("@/pages/explore").then(m => ({ default: m.Nations })));
const Faq = lazy(() => import("@/pages/explore").then(m => ({ default: m.Faq })));
const GuidePage = lazy(() => import("@/pages/guide"));
const About = lazy(() => import("@/pages/explore").then(m => ({ default: m.About })));
const PrivacyPolicy = lazy(() => import("@/pages/legal").then(m => ({ default: m.PrivacyPolicy })));
const Contact = lazy(() => import("@/pages/legal").then(m => ({ default: m.Contact })));
const Pathway = lazy(() => import("@/pages/rise").then(m => ({ default: m.Pathway })));
const Facilities = lazy(() => import("@/pages/rise").then(m => ({ default: m.Facilities })));
const Stories = lazy(() => import("@/pages/rise").then(m => ({ default: m.Stories })));
const ParaHub = lazy(() => import("@/pages/plus").then(m => ({ default: m.ParaHub })));
const WomenInSport = lazy(() => import("@/pages/plus").then(m => ({ default: m.WomenInSport })));
const SportingNation = lazy(() => import("@/pages/nation"));
const Vision2030 = lazy(() => import("@/pages/vision2030"));
const NextMajor = lazy(() => import("@/pages/next-major"));
const AdminPage = lazy(() => import("@/pages/admin"));
const WhereToWatch = lazy(() => import("@/pages/live").then(m => ({ default: m.WhereToWatch })));
const Leagues = lazy(() => import("@/pages/live").then(m => ({ default: m.Leagues })));
const StateLeaderboards = lazy(() => import("@/pages/live").then(m => ({ default: m.StateLeaderboards })));
const FanZone = lazy(() => import("@/pages/fan"));
const PollsPage = lazy(() => import("@/pages/polls"));
const AdoptGround = lazy(() => import("@/pages/community").then(m => ({ default: m.AdoptGround })));
const SportsAgentPage = lazy(() => import("@/pages/agent"));
const DataSourcesPage = lazy(() => import("@/pages/sources"));
const EventsPage = lazy(() => import("@/pages/events"));
const EventHubPage = lazy(() => import("@/pages/event-hub"));
const EventDetail = lazy(() => import("@/pages/event-detail").then(m => ({ default: m.EventDetail })));
const LegacyHub = lazy(() => import("@/pages/legacy-hub").then(m => ({ default: m.LegacyHub })));

const PATH_MODE = typeof window !== "undefined" && !!(window as any).__MI_PATH__;

function setMeta(sel: string, attr: string, val: string, create: () => HTMLElement) {
  let el = document.head.querySelector(sel) as HTMLElement | null;
  if (!el) { el = create(); document.head.appendChild(el); }
  el.setAttribute(attr, val);
}

function ScrollTop() {
  const [loc] = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc]);
  useEffect(() => {
    const s = seoFor(loc);
    document.title = s.title;
    setMeta('meta[name="description"]', "content", s.description, () => Object.assign(document.createElement("meta"), { name: "description" }));
    setMeta('meta[name="robots"]', "content", s.noindex ? "noindex, follow" : "index, follow", () => Object.assign(document.createElement("meta"), { name: "robots" }));
    if (PATH_MODE) setMeta('link[rel="canonical"]', "href", window.location.origin + s.path, () => Object.assign(document.createElement("link"), { rel: "canonical" }));
  }, [loc]);
  return null;
}

export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-12 space-y-6 animate-pulse" role="status" aria-label="Loading page">
      <div className="h-4 w-32 rounded bg-muted"></div>
      <div className="h-10 w-3/4 max-w-md rounded-lg bg-muted"></div>
      <div className="h-4 w-full max-w-xl rounded bg-muted/60"></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-48 rounded-xl bg-card border border-border/60"></div>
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
    loc === "/games/commonwealth-games/glasgow-2026"
  )
    return null;
  const s = seoFor(loc);
  if (!s.crumbs?.length) return null;
  const trail: [string, string][] = [["Home", "/"], ...s.crumbs];
  return (
    <div className="mx-auto max-w-[1320px] px-4 pt-4 sm:px-6 lg:px-10">
      <Breadcrumb>
        <BreadcrumbList>
          {trail.map(([label, href]) => (
            <Fragment key={href}>
              <BreadcrumbItem>
                <BreadcrumbLink asChild><Link href={href}>{label}</Link></BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </Fragment>
          ))}
          <BreadcrumbItem>
            <BreadcrumbPage>{s.h1}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
}

function AppRouter() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/events" component={EventsPage} />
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
        <Route path="/legacy" component={LegacyHub} />
        <Route path="/match-centre" component={SportsAgentPage} />
        <Route path="/news" component={NewsIndex} />
        <Route path="/news/:slug" component={ArticlePage} />
        <Route path="/medals" component={MedalsOverview} />
        <Route path="/medals/:games" component={MedalsGames} />
        <Route path="/watch" component={WhereToWatch} />
        <Route path="/leagues" component={Leagues} />
        <Route path="/states" component={StateLeaderboards} />
        <Route path="/fan-zone" component={FanZone} />
        <Route path="/polls" component={PollsPage} />
        <Route path="/adopt-a-ground" component={AdoptGround} />
        <Route path="/games/ahmedabad-2030" component={Ahmedabad2030} />
        {/* v1.4.158: nested URLs. Do NOT take the short /games/…-2026
            paths — seo.ts 301-redirects both to the medals pages;
            removing those redirects is not approved. */}
        <Route path="/games/asian-games/aichi-nagoya-2026" component={AsianGames2026} />
        <Route path="/games/commonwealth-games/glasgow-2026" component={CommonwealthGames2026} />
        <Route path="/athletes" component={AthletesIndex} />
        <Route path="/athletes/:slug" component={AthleteProfile} />
        <Route path="/sporting-nation" component={SportingNation} />
        <Route path="/sporting-nation/:section" component={SportingNation} />
        <Route path="/india-sports-vision-2030" component={Vision2030} />
        <Route path="/next-major" component={NextMajor} />
        <Route path="/pathway" component={Pathway} />
        <Route path="/facilities" component={Facilities} />
        <Route path="/stories" component={Stories} />
        <Route path="/para" component={ParaHub} />
        <Route path="/women" component={WomenInSport} />
        <Route path="/schedule" component={Schedule} />
        <Route path="/guide" component={GuidePage} />
        <Route path="/sports" component={Sports} />
        <Route path="/nations" component={Nations} />
        <Route path="/faq" component={Faq} />
        <Route path="/about/sources" component={DataSourcesPage} />
        <Route path="/about" component={About} />
        <Route path="/about/:tab" component={About} />
        <Route path="/privacy" component={PrivacyPolicy} />
        <Route path="/contact" component={Contact} />
        <Route path="/admin" component={AdminPage} />
        {LEGACY.map(([from, to]) => <Route key={from} path={from}><Redirect to={to} replace /></Route>)}
        <Route component={NotFound} />
      </Switch>
    </Suspense>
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

  return (
    <Fragment>
      <a
        href="#main"
        onClick={e => { e.preventDefault(); document.getElementById("main")?.focus(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:font-bold focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
      >
        Skip to content
      </a>
      <Header onSearch={() => setSearch(true)} />
      <div className="pb-safe-bottom">
        <main id="main" tabIndex={-1} className="outline-none"><ScrollTop /><Analytics /><Crumbs /><AppRouter /></main>
      </div>
      <Footer />
      <ScrollButtons />
      <MobileTabBar onSearchOpen={() => setSearch(true)} />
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
