import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  Home,
  Radio,
  Newspaper,
  Search,
  Menu,
  X,
  Medal,
  CalendarDays,
  Flame,
  Gamepad2,
  HelpCircle,
  Info,
  ChevronDown,
  ChevronRight,
  Target,
  HeartHandshake,
  Accessibility,
  BookOpen,
  Dumbbell,
  BarChart3,
  Footprints,
  Globe2,
  MapPin,
  Star,
  Sprout,
  Archive,
  type LucideIcon
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { LiteToggle } from "./site";

interface MobileNavProps {
  onSearchOpen: () => void;
}

interface NavDestination {
  href: string;
  title: string;
  desc: string;
  icon: LucideIcon;
  testid?: string;
  // v1.4.95: a tile with subs expands in place instead of navigating.
  subs?: NavDestination[];
}

// Next Major submenu (v1.4.95, Aman: "Ahmedabad should be in next major
// menu"). Declared BEFORE the top-8 list (which references it) and kept
// outside that literal so the top 8 stays genuinely 8 (v1.4.41 pins the
// 8 hrefs in order).
const NEXT_MAJOR_SUBS: NavDestination[] = [
  { href: "/next-major", title: "Road to LA 2028", desc: "India's road to LA28 · countdown & fixtures", icon: Flame, testid: "top8-next-major-la28" },
  { href: "/games/ahmedabad-2030", title: "Ahmedabad 2030", desc: "Commonwealth Games · October 2030", icon: Medal, testid: "top8-next-major-ahmedabad" },
];

// Archives submenu (v1.4.166, Aman: park the two 2026 Games pages
// under Archives → 2026). Declared outside the top-8 literal like
// NEXT_MAJOR_SUBS, so the top 8 stays genuinely 8; the tile renders
// in its own section below the Top Destinations grid. Future years
// add another year group (groupLabel) under the same tile.
const ARCHIVES_SUBS: NavDestination[] = [
  { href: "/games/asian-games/aichi-nagoya-2026", title: "Aichi-Nagoya 2026 Asian Games", desc: "Asian Games · Aichi-Nagoya 2026", icon: Medal, testid: "more-archives-aichi" },
  { href: "/games/commonwealth-games/glasgow-2026", title: "Glasgow 2026 Commonwealth Games", desc: "Commonwealth Games · Glasgow 2026", icon: Medal, testid: "more-archives-glasgow" },
];

// The Archives tile itself: href is the key only (the tile expands
// in place and never navigates), so it reuses the first sub's href.
const ARCHIVES_TILE: NavDestination = {
  href: "/games/asian-games/aichi-nagoya-2026",
  title: "Archives",
  desc: "Past Games · Aichi-Nagoya & Glasgow 2026",
  icon: Archive,
  subs: ARCHIVES_SUBS,
};

const TOP_8_DESTINATIONS: NavDestination[] = [
  { href: "/legacy", title: "Legacy", desc: "Medal history, near misses & champions", icon: Medal },
  { href: "/events", title: "Events 2026–27", desc: "Interactive map & 36 States/UTs calendar", icon: CalendarDays },
  { href: "/news", title: "News", desc: "Momentum India Desk stories", icon: Newspaper },
  { href: "/india-sports-vision-2030", title: "Vision2030", desc: "India's sporting-nation roadmap", icon: Target },
  { href: "/next-major", title: "Next Major", desc: "India's road to LA28 · countdown & fixtures", icon: Flame, subs: NEXT_MAJOR_SUBS },
  { href: "/fan-zone", title: "Fan Zone & Predictions", desc: "Predictions, medal quiz and trivia", icon: Gamepad2 },
  { href: "/match-centre", title: "Match Centre", desc: "All 55 sports scores and reports", icon: Radio },
  { href: "/schedule", title: "Schedule", desc: "Fixtures and countdowns in IST", icon: CalendarDays },
];

// Same groups as the starting zip: Athletes & Stories ->
// Grassroots & Next Gen -> Community & About.
const ACCORDION_GROUPS: { name: string; icon: LucideIcon; items: NavDestination[] }[] = [
  {
    name: "Athletes & Stories",
    icon: Medal,
    items: [
      { href: "/athletes", title: "India's Medallists", desc: "Podium finishers across major Games", icon: Medal },
      { href: "/stories", title: "Where Champions Began", desc: "Sourced origin stories of greats", icon: BookOpen },
      { href: "/sports", title: "Sports Directory", desc: "Every discipline India competes in", icon: Dumbbell },
      { href: "/states", title: "State Leaderboards", desc: "National Games and Khelo India rank", icon: BarChart3 },
      { href: "/pathway", title: "Pathway for Parents", desc: "Find my sport quiz, grants and safety", icon: Footprints },
    ]
  },
  {
    name: "Grassroots & Next Gen",
    icon: HeartHandshake,
    items: [
      { href: "/sporting-nation", title: "Build a Sporting Nation", desc: "Local stars, fixtures and sponsors", icon: HeartHandshake },
      { href: "/facilities", title: "Facilities by State", desc: "SAI centres and Khelo academies", icon: MapPin },
      { href: "/para", title: "Para Sport Hub", desc: "Classes explained and how to start", icon: Accessibility },
      { href: "/women", title: "Women in Sport", desc: "Medals, safe sport and milestones", icon: Star },
      { href: "/adopt-a-ground", title: "Adopt a Ground", desc: "Support local sports grounds", icon: Sprout },
    ]
  },
  {
    name: "Community & About",
    icon: Gamepad2,
    items: [
      { href: "/nations", title: "Nations Comparison", desc: "How India stacks up against peers", icon: Globe2 },
      { href: "/medals", title: "All-Time Medal Overview", desc: "Edition breakdowns across 3 Games", icon: BarChart3 },
      { href: "/about", title: "About Momentum", desc: "Sources, methodology and mission", icon: Info },
      { href: "/faq", title: "FAQ", desc: "Quick answers about sports data", icon: HelpCircle },
    ]
  }
];

// v1.4.95 / v1.4.166: a tile with subs expands in place instead of
// navigating. It spans both columns while open so the sub-links have
// room; closed, it looks like the other tiles. Shared by the Next
// Major tile (in the Top 8 grid) and the Archives tile (its own
// section below the grid). groupLabel is the year heading inside the
// expanded area — Archives groups its links under "2026"; future
// years add another group under the same tile.
function ExpandableTile({ d, open, onToggle, buttonTestid, groupLabel, onNavigate }: {
  d: NavDestination;
  open: boolean;
  onToggle: () => void;
  buttonTestid: string;
  groupLabel?: string;
  onNavigate: () => void;
}) {
  const [loc] = useLocation();
  const Ic = d.icon;
  // A tile with subs is active on any of its destinations.
  const on = d.subs
    ? d.subs.some(s => loc === s.href || loc.startsWith(s.href + "/"))
    : (loc === d.href || loc.startsWith(d.href + "/"));
  return (
    <div
      className={cn(
        "flex flex-col rounded-[10px] border min-h-[84px]",
        open && "col-span-2",
        on
          ? "border-[var(--accent)] bg-[var(--surface-2)]"
          : "border-[var(--border)] bg-[var(--surface-2)] hover:border-primary/40"
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        data-testid={buttonTestid}
        className="flex w-full flex-col justify-between rounded-[10px] p-2.5 text-left transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)]">
            <Ic className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <span className="flex-1 text-xs font-bold leading-tight text-[var(--text)] truncate">
            {d.title}
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200",
              open && "rotate-180"
            )}
            strokeWidth={1.75}
          />
        </div>
        {/* M20: descriptions wrap to two lines instead
            of truncating with an ellipsis at 390px. */}
        <p className="text-[11px] text-[var(--text-muted)] leading-tight mt-1 line-clamp-2">
          {d.desc}
        </p>
      </button>
      {open && (
        <div className="border-t border-[var(--border)] p-2 space-y-1">
          {groupLabel && (
            <p className="px-2.5 pt-1 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
              {groupLabel}
            </p>
          )}
          {d.subs!.map(s => {
            const SIc = s.icon;
            const sOn = loc === s.href || loc.startsWith(s.href + "/");
            return (
              <Link
                key={s.href}
                href={s.href}
                onClick={onNavigate}
                data-testid={s.testid}
                className={cn(
                  "group flex min-h-14 min-w-0 items-center gap-3 rounded-[10px] px-2.5 py-2 transition-colors hover:bg-[var(--surface-2)]",
                  sOn && "bg-[var(--surface-2)] border border-[var(--border)]"
                )}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)]">
                  <SIc className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-tight text-[var(--text)] truncate">
                    {s.title}
                  </span>
                  <span className="block text-xs leading-tight text-[var(--text-muted)] mt-0.5">
                    {s.desc}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MobileTabBar({ onSearchOpen }: MobileNavProps) {
  const [loc] = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [nextMajorOpen, setNextMajorOpen] = useState(false);
  // v1.4.166: Archives tile state (own section below the grid).
  const [archivesOpen, setArchivesOpen] = useState(false);
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({
    "Athletes & Stories": false,
    "Grassroots & Next Gen": false,
    "Community & About": false
  });

  useEffect(() => {
    setMoreOpen(false);
    setNextMajorOpen(false);
    setArchivesOpen(false);
  }, [loc]);

  const toggleAccordion = (name: string) => {
    setOpenAccordions(prev => ({ ...prev, [name]: !prev[name] }));
  };

  const isActive = (path: string) => {
    if (path === "/") return loc === "/";
    return loc === path || loc.startsWith(path + "/");
  };

  return (
    <>
      {/* Sticky Bottom Tab Bar (56px + safe-area): Home, Results, News, Search, More */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-[var(--surface)] text-[var(--text)] backdrop-blur-xl shadow-lg"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 6px)" }}
      >
        <div className="grid grid-cols-5 h-14 items-center px-1">
          {/* 1. Home */}
          <Link
            href="/"
            data-testid="tab-home"
            className={cn(
              "tap-target flex flex-col items-center justify-center gap-1 rounded-xl py-1 transition-colors text-xs font-semibold",
              isActive("/") && !moreOpen ? "text-[var(--accent)]" : "text-[var(--text-muted)] hover:text-[var(--text)]"
            )}
          >
            <Home className="h-5 w-5 shrink-0" strokeWidth={1.75} />
            <span className="text-[11px] leading-none">Home</span>
          </Link>

          {/* 2. Results */}
          <Link
            href="/match-centre"
            data-testid="tab-results"
            className={cn(
              "tap-target flex flex-col items-center justify-center gap-1 rounded-xl py-1 transition-colors text-xs font-semibold relative",
              isActive("/match-centre") && !moreOpen ? "text-[var(--accent)]" : "text-[var(--text-muted)] hover:text-[var(--text)]"
            )}
          >
            {/* No pulsing dot here (v1.4.74): the old emerald ping implied a
                match was live whether or not one was on. There is no live
                signal wired into this tab bar, so nothing claims LIVE. */}
            <Radio className="h-5 w-5 shrink-0" strokeWidth={1.75} />
            <span className="text-[11px] leading-none">Results</span>
          </Link>

          {/* 3. News */}
          <Link
            href="/news"
            data-testid="tab-news"
            className={cn(
              "tap-target flex flex-col items-center justify-center gap-1 rounded-xl py-1 transition-colors text-xs font-semibold",
              isActive("/news") && !moreOpen ? "text-[var(--accent)]" : "text-[var(--text-muted)] hover:text-[var(--text)]"
            )}
          >
            <Newspaper className="h-5 w-5 shrink-0" strokeWidth={1.75} />
            <span className="text-[11px] leading-none">News</span>
          </Link>

          {/* 4. Search */}
          <button
            onClick={onSearchOpen}
            data-testid="tab-search"
            aria-label="Open search"
            className="tap-target flex flex-col items-center justify-center gap-1 rounded-xl py-1 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
          >
            <Search className="h-5 w-5 shrink-0" strokeWidth={1.75} />
            <span className="text-[11px] leading-none font-semibold">Search</span>
          </button>

          {/* 5. More */}
          <button
            onClick={() => setMoreOpen(!moreOpen)}
            data-testid="tab-more"
            aria-label="Open more menu"
            aria-expanded={moreOpen}
            className={cn(
              "tap-target flex flex-col items-center justify-center gap-1 rounded-xl py-1 transition-colors text-xs font-semibold",
              moreOpen ? "text-[var(--accent)]" : "text-[var(--text-muted)] hover:text-[var(--text)]"
            )}
          >
            <Menu className="h-5 w-5 shrink-0" strokeWidth={1.75} />
            <span className="text-[11px] leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* "More" Bottom Sheet Dialog */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More navigation items"
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm lg:hidden animate-in fade-in duration-200"
        >
          <div
            className="w-full max-h-[88vh] flex flex-col rounded-t-[20px] bg-[var(--surface)] text-[var(--text)] shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-300"
            style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 16px)" }}
          >
            {/* Sheet Header */}
            <div className="flex items-center justify-between px-4 py-3.5 bg-black/[0.02] dark:bg-white/[0.02]">
              <div>
                <p className="font-display text-base font-bold text-[var(--text)]">More from Momentum India</p>
                <p className="text-xs text-[var(--text-muted)]">Every sport, athlete, and guide in 2 taps</p>
              </div>
              <div className="flex items-center gap-2">
                <ThemeToggle />
                <button
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close menu"
                  className="tap-target grid h-9 w-9 place-items-center rounded-[10px] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Search Box inside Sheet */}
            <div className="p-4">
              <button
                onClick={() => {
                  setMoreOpen(false);
                  onSearchOpen();
                }}
                className="w-full flex items-center gap-2.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs text-[var(--text-muted)] hover:border-primary/50 text-left transition"
              >
                <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.75} />
                <span className="flex-1">Search athletes, sports &amp; news…</span>
              </button>
            </div>

            {/* Sheet Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-5">
              {/* Pinned most-used links, above the long directories */}
              <div className="flex flex-wrap gap-2">
                {[["/match-centre", "Match Centre"], ["/news", "News"], ["/medals", "Medals"], ["/schedule", "Schedule"]].map(([href, label]) => (
                  <Link key={href} href={href} onClick={() => setMoreOpen(false)} className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white">{label}</Link>
                ))}
              </div>
              {/* Top 8 Destinations (2-column grid, same icon-tile style) */}
              <div>
                <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  Top Destinations
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {TOP_8_DESTINATIONS.map(d => {
                    const Ic = d.icon;
                    // A tile with subs is active on any of its destinations.
                    const on = d.subs
                      ? d.subs.some(s => loc === s.href || loc.startsWith(s.href + "/"))
                      : (loc === d.href || loc.startsWith(d.href + "/"));
                    // v1.4.95: the Next Major tile expands in place to show
                    // both destinations instead of navigating straight to
                    // /next-major (see ExpandableTile above).
                    if (d.subs) {
                      return (
                        <ExpandableTile
                          key={d.href}
                          d={d}
                          open={nextMajorOpen}
                          onToggle={() => setNextMajorOpen(v => !v)}
                          buttonTestid="top8-next-major"
                          onNavigate={() => setMoreOpen(false)}
                        />
                      );
                    }
                    return (
                      <Link
                        key={d.href}
                        href={d.href}
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          "flex flex-col justify-between rounded-[10px] p-2.5 transition-colors border min-h-[84px]",
                          on
                            ? "border-[var(--accent)] bg-[var(--surface-2)]"
                            : "border-[var(--border)] bg-[var(--surface-2)] hover:border-primary/40"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)]">
                            <Ic className="h-4 w-4" strokeWidth={1.75} />
                          </span>
                          <span className="text-xs font-bold leading-tight text-[var(--text)] truncate">
                            {d.title}
                          </span>
                        </div>
                        {/* M20: descriptions wrap to two lines instead
                            of truncating with an ellipsis at 390px. */}
                        <p className="text-[11px] text-[var(--text-muted)] leading-tight mt-1 line-clamp-2">
                          {d.desc}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Archives (v1.4.166): its own expandable tile below the
                  Top Destinations grid, so the top 8 stays genuinely 8.
                  Same expand-in-place pattern as Next Major; the 2026
                  year group lists the two 2026 Games recaps. */}
              <div>
                <ExpandableTile
                  d={ARCHIVES_TILE}
                  open={archivesOpen}
                  onToggle={() => setArchivesOpen(v => !v)}
                  buttonTestid="more-archives"
                  groupLabel="2026"
                  onNavigate={() => setMoreOpen(false)}
                />
              </div>

              {/* Accordions for the rest */}
              <div className="space-y-2 pt-1">
                <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  Directories & Guides
                </p>
                {ACCORDION_GROUPS.map(group => {
                  const isOpen = openAccordions[group.name];
                  const GroupIcon = group.icon;
                  return (
                    <div
                      key={group.name}
                      className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
                    >
                      <button
                        onClick={() => toggleAccordion(group.name)}
                        aria-expanded={isOpen}
                        className="w-full flex items-center justify-between p-3 text-left font-semibold text-xs text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <GroupIcon className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} />
                          <span>{group.name}</span>
                        </span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 text-[var(--text-muted)] transition-transform duration-200",
                            isOpen && "rotate-180"
                          )}
                          strokeWidth={1.75}
                        />
                      </button>

                      {isOpen && (
                        <div className="border-t border-[var(--border)] p-2 space-y-1 bg-[var(--surface-2)]/40">
                          {group.items.map(item => {
                            const Ic = item.icon;
                            const on = loc === item.href || loc.startsWith(item.href + "/");
                            return (
                              <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setMoreOpen(false)}
                                className={cn(
                                  "group flex min-h-14 min-w-0 items-center gap-3 rounded-[10px] px-2.5 py-2 transition-colors hover:bg-[var(--surface-2)]",
                                  on && "bg-[var(--surface-2)] border border-[var(--border)]"
                                )}
                              >
                                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--surface)] text-[var(--accent)] border border-[var(--border)]">
                                  <Ic className="h-[18px] w-[18px]" strokeWidth={1.75} />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-semibold leading-tight text-[var(--text)] truncate">
                                    {item.title}
                                  </span>
                                  {/* M20: description wraps instead of
                                      truncating with an ellipsis at 390px. */}
                                  <span className="block text-xs leading-tight text-[var(--text-muted)] mt-0.5">
                                    {item.desc}
                                  </span>
                                </span>
                                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} />
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Lite Mode Toggle */}
              <div className="pt-2 pb-1">
                <LiteToggle />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
