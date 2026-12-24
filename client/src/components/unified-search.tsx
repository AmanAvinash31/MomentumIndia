import { useState, useEffect, useRef, useMemo } from "react";
import { useLocation } from "wouter";
import { Search, X, Flame, User, Newspaper, ArrowRight, Clock, HelpCircle, Dumbbell, CalendarDays, MapPin, Radio } from "lucide-react";
import { PEOPLE, ARTICLES, FAQS } from "@/data";
import { loadMergedAthletes } from "@/data/athletes-all-loader";
import { INDIA_STATES_AND_UTS } from "@shared/india-cities";
import { slugify } from "@shared/events-hubs";
import { cn } from "@/lib/utils";
import { SEARCH_QUICK_CHIPS } from "@/lib/tab-bar-203";

const TRENDING_CHIPS = ["Cricket", "Badminton", "Hockey", "Shooting", "Wrestling", "Athletics", "Kabaddi", "Asian Para Games"];

const ALL_SPORTS = [
  "Cricket", "Badminton", "Hockey", "Shooting", "Wrestling", "Athletics",
  "Boxing", "Archery", "Weightlifting", "Table Tennis", "Squash", "Tennis",
  "Football", "Kabaddi", "Para Sports", "Swimming", "Judo", "Equestrian",
  "Rowing", "Sailing", "Cycling", "Gymnastics", "Fencing", "Golf",
];

type ZeroFilter = "all" | "live" | "upcoming" | "athletes";

interface SearchEventItem {
  event_id: string;
  event_name: string;
  sport: string;
  city?: string | null;
  state?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  status: string;
  canonicalPath: string;
}

interface SearchAthleteItem {
  slug: string;
  name: string;
  sport: string;
  tagline?: string | null;
}

interface SearchPlaceItem {
  kind: "city" | "state" | "sport";
  label: string;
  href: string;
  key: string;
}

interface SearchNewsItem {
  slug: string;
  title: string;
  subtitle: string;
  href: string;
  image?: string | null;
  external?: boolean;
}

interface ApiZeroPayload {
  trendingEvents?: SearchEventItem[];
  featuredAthletes?: SearchAthleteItem[];
}

interface ApiSearchPayload {
  events?: SearchEventItem[];
  athletes?: SearchAthleteItem[];
  citiesAndSports?: { kind: "city" | "state" | "sport"; label: string; href: string }[];
  news?: SearchNewsItem[];
}

function getRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem("momentum_recent_searches");
    return raw ? JSON.parse(raw).slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(q: string) {
  try {
    const trimmed = q.trim();
    if (!trimmed || trimmed.length < 2) return;
    const current = getRecentSearches().filter((s) => s.toLowerCase() !== trimmed.toLowerCase());
    current.unshift(trimmed);
    localStorage.setItem("momentum_recent_searches", JSON.stringify(current.slice(0, 8)));
  } catch {}
}

export function UnifiedSearch({
  open,
  onClose,
  scope = "all",
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  scope?: "all" | "athletes";
  onSelect?: (href: string, term?: string) => void;
}) {
  const scopedAthletes = scope === "athletes";
  const [query, setQuery] = useState("");
  const [zeroFilter, setZeroFilter] = useState<ZeroFilter>("all");
  const [recents, setRecents] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [rosterAthletes, setRosterAthletes] = useState<SearchAthleteItem[]>([]);
  const [zeroData, setZeroData] = useState<ApiZeroPayload | null>(null);
  const [apiSearch, setApiSearch] = useState<ApiSearchPayload | null>(null);
  const [, setLocation] = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setRecents(getRecentSearches());
      setTimeout(() => inputRef.current?.focus(), 50);
      loadMergedAthletes()
        .then((rows) => {
          setRosterAthletes(
            rows.map((r) => ({
              slug: r.slug,
              name: r.name,
              sport: r.sport,
              tagline: r.tagline || "",
            })),
          );
        })
        .catch(() => {});
    } else {
      setQuery("");
      setZeroFilter("all");
      setApiSearch(null);
    }
  }, [open]);

  // Fetch zero-state dynamic trending suggestions from read-only /api/search
  useEffect(() => {
    if (!open || scopedAthletes) return;
    const controller = new AbortController();
    fetch(`/api/search?filter=${encodeURIComponent(zeroFilter)}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ApiZeroPayload | null) => {
        if (data) setZeroData(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [open, zeroFilter, scopedAthletes]);

  // Fetch live unified results from read-only /api/search as user types
  const q = query.trim().toLowerCase();
  useEffect(() => {
    if (!open || !q) {
      setApiSearch(null);
      return;
    }
    const controller = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: ApiSearchPayload | null) => {
          if (data) setApiSearch(data);
        })
        .catch(() => {});
    }, 110);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [open, q]);

  // Keyboard shortcut Cmd+K or Ctrl+K & Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) onClose();
      }
      if (e.key === "Escape" && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const sportHref = (s: string) => {
    if (s === "Equestrian") return "/sports";
    const slug = s.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return `/events/sport/${slug}`;
  };

  const results = useMemo(() => {
    if (!q) return null;

    // 1. Live & Upcoming Events
    const matchedEvents: SearchEventItem[] = scopedAthletes ? [] : (apiSearch?.events ?? []).slice(0, 6);

    // 2. Athletes (merge D1 featured + 3,600+ full roster + PEOPLE)
    const athleteBySlug = new Map<string, SearchAthleteItem>();
    for (const a of apiSearch?.athletes ?? []) {
      athleteBySlug.set(a.slug, a);
    }
    const localPool: SearchAthleteItem[] = rosterAthletes.length > 0 ? rosterAthletes : PEOPLE;
    for (const p of localPool) {
      if (athleteBySlug.has(p.slug)) continue;
      if (
        p.name.toLowerCase().includes(q) ||
        p.sport.toLowerCase().includes(q) ||
        p.tagline?.toLowerCase().includes(q)
      ) {
        athleteBySlug.set(p.slug, p);
      }
    }
    const matchedAthletes = [...athleteBySlug.values()].slice(0, scopedAthletes ? 10 : 5);

    // 3. Cities & Sports
    const placeMap = new Map<string, SearchPlaceItem>();
    if (!scopedAthletes) {
      for (const s of ALL_SPORTS) {
        if (s.toLowerCase().includes(q)) {
          placeMap.set(`sport-${s.toLowerCase()}`, { kind: "sport", label: `${s} events`, href: sportHref(s), key: `sport-${s.toLowerCase()}` });
        }
      }
      for (const st of INDIA_STATES_AND_UTS) {
        if (st.name.toLowerCase().includes(q)) {
          placeMap.set(`state-${slugify(st.name)}`, { kind: "state", label: `${st.name} Events`, href: `/events/state/${slugify(st.name)}`, key: `state-${slugify(st.name)}` });
        }
      }
      for (const cs of apiSearch?.citiesAndSports ?? []) {
        const k = `${cs.kind}-${slugify(cs.label)}`;
        if (!placeMap.has(k)) placeMap.set(k, { ...cs, key: k });
      }
    }
    const matchedPlaces = [...placeMap.values()].slice(0, 6);

    // 4. News (fresh daily D1 news first, then editorial ARTICLES)
    const newsMap = new Map<string, SearchNewsItem>();
    if (!scopedAthletes) {
      for (const n of apiSearch?.news ?? []) {
        newsMap.set(n.title.toLowerCase(), n);
      }
      for (const a of ARTICLES) {
        if (newsMap.has(a.title.toLowerCase())) continue;
        if (
          a.title.toLowerCase().includes(q) ||
          a.body.toLowerCase().includes(q) ||
          a.paras.some((p) => p.toLowerCase().includes(q))
        ) {
          newsMap.set(a.title.toLowerCase(), {
            slug: a.slug,
            title: a.title,
            subtitle: a.body,
            href: `/news/${a.slug}`,
            image: a.img,
          });
        }
      }
    }
    const matchedNews = [...newsMap.values()].slice(0, 4);

    // 5. Direct Answers (FAQs)
    const matchedFaqs = scopedAthletes
      ? []
      : FAQS.filter(([question, answer]) => question.toLowerCase().includes(q) || answer.toLowerCase().includes(q)).slice(0, 2);

    const totalCount =
      matchedEvents.length + matchedAthletes.length + matchedPlaces.length + matchedNews.length + matchedFaqs.length;

    return {
      events: matchedEvents,
      athletes: matchedAthletes,
      places: matchedPlaces,
      news: matchedNews,
      faqs: matchedFaqs,
      totalCount,
    };
  }, [q, scopedAthletes, apiSearch, rosterAthletes]);

  const handleSelect = (href: string, term?: string, external = false) => {
    if (term) saveRecentSearch(term);
    else if (query) saveRecentSearch(query);
    onClose();
    if (external) {
      window.open(href, "_blank", "noopener,noreferrer");
      return;
    }
    if (onSelect) {
      onSelect(href, term);
      return;
    }
    setLocation(href);
  };

  // Flattened navigable results in exact render order: Events -> Athletes -> Cities/Sports -> News -> FAQs
  const flatResults = useMemo(() => {
    if (!results) return [];
    const items: { id: string; href: string; term: string; external?: boolean }[] = [];
    results.events.forEach((ev) => items.push({ id: `search-result-event-${ev.event_id}`, href: ev.canonicalPath, term: ev.event_name }));
    results.athletes.forEach((p) => items.push({ id: `search-result-athlete-${p.slug}`, href: `/athletes/${p.slug}`, term: p.name }));
    results.places.forEach((pl) => items.push({ id: `search-result-${pl.key}`, href: pl.href, term: pl.label }));
    results.news.forEach((n) => items.push({ id: `search-result-news-${n.slug}`, href: n.href, term: n.title, external: n.external }));
    results.faqs.forEach(([ques]) => items.push({ id: `search-result-faq`, href: `/faq`, term: ques }));
    return items;
  }, [results]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [q]);
  useEffect(() => {
    if (activeIndex < 0) return;
    document.getElementById(`mi-search-item-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (flatResults.length) setActiveIndex((i) => (i + 1) % flatResults.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (flatResults.length) setActiveIndex((i) => (i - 1 + flatResults.length) % flatResults.length);
    } else if (e.key === "Enter") {
      if (!flatResults.length) return;
      e.preventDefault();
      const item = flatResults[activeIndex >= 0 ? activeIndex : 0];
      handleSelect(item.href, item.term, item.external);
    }
  };

  const activeId = (i: number) => `mi-search-item-${i}`;

  const sheetRef = useRef<HTMLDivElement>(null);
  const grabState = useRef<{ startY: number; dy: number } | null>(null);
  const grabHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      grabState.current = { startY: e.clientY, dy: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const g = grabState.current;
      const sheet = sheetRef.current;
      if (!g || !sheet) return;
      g.dy = Math.max(0, e.clientY - g.startY);
      sheet.style.transition = "none";
      sheet.style.animation = "none";
      sheet.style.transform = `translate(-50%, ${g.dy}px)`;
    },
    onPointerUp: () => {
      const g = grabState.current;
      const sheet = sheetRef.current;
      grabState.current = null;
      if (!g || !sheet) return;
      sheet.style.transition = "";
      sheet.style.animation = "";
      sheet.style.transform = "";
      if (g.dy > 70) onClose();
    },
    onPointerCancel: () => {
      const sheet = sheetRef.current;
      grabState.current = null;
      if (!sheet) return;
      sheet.style.transition = "";
      sheet.style.animation = "";
      sheet.style.transform = "";
    },
  };

  if (!open) return null;

  const zeroEvents = zeroData?.trendingEvents ?? [];
  const zeroAthletes: SearchAthleteItem[] =
    zeroData?.featuredAthletes?.length
      ? zeroData.featuredAthletes
      : PEOPLE.filter((p) => p.featured).slice(0, 6);

  const eventOffset = 0;
  const athOffset = results ? results.events.length : 0;
  const placeOffset = results ? athOffset + results.athletes.length : 0;
  const newsOffset = results ? placeOffset + results.places.length : 0;
  const faqOffset = results ? newsOffset + results.news.length : 0;

  return (
    <div className="fixed inset-0 z-[70]">
      <div className="mi-203-search-backdrop" aria-hidden="true" onClick={onClose} />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={scopedAthletes ? "Search athletes" : "Search Momentum India"}
        className="mi-196-search-sheet mi-203-sheet absolute inset-0 flex flex-col bg-background/95 backdrop-blur-xl animate-in fade-in duration-200"
      >
        <div className="mi-203-grab" aria-hidden="true" {...grabHandlers} />

        {/* Top Search Bar */}
        <div className="mi-203-search-top border-b border-border/80 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="mi-203-search-box relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onInputKeyDown}
                role="combobox"
                aria-expanded={flatResults.length > 0}
                aria-controls="mi-search-results"
                aria-activedescendant={activeIndex >= 0 ? activeId(activeIndex) : undefined}
                placeholder={scopedAthletes ? "Search athletes by name or sport…" : "Search 600+ events, 3,600+ athletes, cities, news…"}
                data-testid="input-unified-search"
                className="tap-target h-12 w-full rounded-full border border-border bg-card pl-11 pr-10 text-base font-medium text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  aria-label="Clear search input"
                  className="tap-target absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              onClick={onClose}
              aria-label="Close search"
              className="mi-203-cancel mi-btn mi-btn--ghost tap-target rounded-full px-4 text-sm font-semibold text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        </div>

        <div className="mi-203-quick">
          {SEARCH_QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              data-testid={`search-quick-${chip.toLowerCase().replace(/[^a-z]+/g, "-")}`}
              onClick={() => {
                setQuery(chip);
                inputRef.current?.focus();
              }}
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Search Content Body */}
        <div className="mi-203-search-body flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {/* Zero-State X-Style Suggestions */}
            {!q && (
              <div className="space-y-6">
                {!scopedAthletes && (
                  <div className="space-y-3" data-testid="search-trending-now">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-500">
                        <Radio className="h-3.5 w-3.5" />
                        Trending Now
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick search filter">
                        {([
                          ["all", "All"],
                          ["live", "Live Now"],
                          ["upcoming", "Upcoming"],
                          ["athletes", "Athletes"],
                        ] as [ZeroFilter, string][]).map(([k, lbl]) => (
                          <button
                            key={k}
                            type="button"
                            data-testid={`search-zero-filter-${k}`}
                            onClick={() => setZeroFilter(k)}
                            aria-pressed={zeroFilter === k}
                            className={cn(
                              "rounded-full px-3 py-1 text-[11px] font-bold transition border",
                              zeroFilter === k
                                ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
                                : "border-border bg-card text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {zeroFilter !== "athletes" && zeroEvents.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {zeroEvents.map((ev) => (
                          <button
                            key={ev.event_id}
                            type="button"
                            onClick={() => handleSelect(ev.canonicalPath, ev.event_name)}
                            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm transition hover:border-emerald-500/60 hover:text-primary"
                          >
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full shrink-0",
                                ev.status === "ongoing" ? "bg-emerald-500" : "bg-amber-400",
                              )}
                            />
                            <span className="max-w-[240px] truncate">{ev.event_name}</span>
                            <span className="text-[10px] font-bold uppercase text-muted-foreground">{ev.sport}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {(zeroFilter === "athletes" || zeroFilter === "all") && zeroAthletes.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {zeroAthletes.slice(0, zeroFilter === "athletes" ? 8 : 5).map((ath) => (
                          <button
                            key={ath.slug}
                            type="button"
                            onClick={() => handleSelect(`/athletes/${ath.slug}`, ath.name)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/80 px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary hover:text-primary"
                          >
                            <User className="h-3 w-3 text-saffron" />
                            <span>{ath.name}</span>
                            <span className="text-[10px] text-muted-foreground">{ath.sport}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {recents.length > 0 && (
                  <div>
                    <div className="mb-2.5 flex items-center justify-between">
                      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        Recent Searches
                      </p>
                      <button
                        onClick={() => {
                          localStorage.removeItem("momentum_recent_searches");
                          setRecents([]);
                        }}
                        className="text-xs text-muted-foreground hover:text-primary"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="swipe-chips">
                      {recents.map((term) => (
                        <button
                          key={term}
                          onClick={() => setQuery(term)}
                          className="swipe-chip border border-border bg-card text-foreground hover:border-primary hover:text-primary shadow-sm"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mi-203-trending">
                  <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <Flame className="h-3.5 w-3.5 text-primary" />
                    Trending Sports & Topics
                  </p>
                  <div className="swipe-chips">
                    {TRENDING_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        onClick={() => setQuery(chip)}
                        className="swipe-chip border border-border/80 bg-card/80 text-foreground hover:border-primary hover:text-primary shadow-sm"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Unified Grouped Results (Events -> Athletes -> Cities/Sports -> News -> FAQs) */}
            {q && results && results.totalCount > 0 && (
              <div id="mi-search-results" className="space-y-6">
                {/* 1. Live & Upcoming Events */}
                {results.events.length > 0 && (
                  <div>
                    <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-500">
                      <CalendarDays className="h-3.5 w-3.5" />
                      Live &amp; Upcoming Events ({results.events.length})
                    </p>
                    <div className="grid gap-2">
                      {results.events.map((ev, i) => {
                        const idx = eventOffset + i;
                        return (
                          <button
                            key={ev.event_id}
                            id={activeId(idx)}
                            data-testid={`search-result-event-${ev.event_id}`}
                            onClick={() => handleSelect(ev.canonicalPath, ev.event_name)}
                            onMouseEnter={() => setActiveIndex(idx)}
                            className={cn(
                              "tap-target flex w-full items-center justify-between rounded-xl border border-border bg-card p-3 text-left hover:border-primary/50 transition shadow-sm",
                              activeIndex === idx && "border-primary bg-primary/5 ring-2 ring-primary/20",
                            )}
                          >
                            <div className="min-w-0 pr-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider",
                                    ev.status === "ongoing"
                                      ? "bg-emerald-500/20 text-emerald-400"
                                      : ev.status === "upcoming"
                                        ? "bg-sky-500/20 text-sky-400"
                                        : "bg-muted text-muted-foreground",
                                  )}
                                >
                                  {ev.status === "ongoing" ? "Live" : ev.status === "upcoming" ? "Upcoming" : ev.status}
                                </span>
                                <span className="text-[11px] font-semibold text-muted-foreground">{ev.sport}</span>
                              </div>
                              <p className="mt-1 font-bold text-sm text-foreground truncate">{ev.event_name}</p>
                              <p className="text-xs text-muted-foreground truncate">
                                {[ev.city, ev.state, ev.start_date].filter(Boolean).join(" · ")}
                              </p>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. Athletes */}
                {results.athletes.length > 0 && (
                  <div>
                    <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-saffron">
                      <User className="h-3.5 w-3.5" />
                      Athletes ({results.athletes.length})
                    </p>
                    <div className="grid gap-2">
                      {results.athletes.map((p, i) => {
                        const idx = athOffset + i;
                        return (
                          <button
                            key={p.slug}
                            id={activeId(idx)}
                            data-testid={`search-result-athlete-${p.slug}`}
                            onClick={() => handleSelect(`/athletes/${p.slug}`, p.name)}
                            onMouseEnter={() => setActiveIndex(idx)}
                            className={cn(
                              "tap-target flex w-full items-center justify-between rounded-xl border border-border bg-card p-3 text-left hover:border-primary/50 transition shadow-sm",
                              activeIndex === idx && "border-primary bg-primary/5 ring-2 ring-primary/20",
                            )}
                          >
                            <div className="min-w-0 pr-3">
                              <p className="font-bold text-sm text-foreground truncate">{p.name}</p>
                              <p className="text-xs text-muted-foreground truncate">
                                {p.sport} {p.tagline ? `· ${p.tagline}` : ""}
                              </p>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Cities & Sports */}
                {results.places.length > 0 && (
                  <div>
                    <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-500">
                      <Dumbbell className="h-3.5 w-3.5" />
                      Cities &amp; Sports
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {results.places.map((pl, i) => {
                        const idx = placeOffset + i;
                        return (
                          <button
                            key={pl.key}
                            id={activeId(idx)}
                            data-testid={
                              pl.kind === "sport"
                                ? `search-result-sport-${pl.label.replace(/\s+events$/i, "").toLowerCase()}`
                                : `search-result-${pl.key}`
                            }
                            onClick={() => handleSelect(pl.href, pl.label)}
                            onMouseEnter={() => setActiveIndex(idx)}
                            className={cn(
                              "swipe-chip inline-flex items-center gap-1.5 border border-border bg-card text-foreground hover:border-primary hover:text-primary shadow-sm",
                              activeIndex === idx && "border-primary bg-primary/5 ring-2 ring-primary/20",
                            )}
                          >
                            {pl.kind !== "sport" && <MapPin className="h-3 w-3 opacity-70" />}
                            {pl.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 4. News */}
                {results.news.length > 0 && (
                  <div>
                    <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
                      <Newspaper className="h-3.5 w-3.5" />
                      News ({results.news.length})
                    </p>
                    <div className="grid gap-2">
                      {results.news.map((n, i) => {
                        const idx = newsOffset + i;
                        return (
                          <button
                            key={n.slug}
                            id={activeId(idx)}
                            data-testid={`search-result-news-${n.slug}`}
                            onClick={() => handleSelect(n.href, n.title, n.external)}
                            onMouseEnter={() => setActiveIndex(idx)}
                            className={cn(
                              "tap-target flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-left hover:border-primary/50 transition shadow-sm",
                              activeIndex === idx && "border-primary bg-primary/5 ring-2 ring-primary/20",
                            )}
                          >
                            <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                              <img
                                src={n.image || "/img/crowd.webp"}
                                alt=""
                                loading="lazy"
                                className="h-full w-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.src = "/img/crowd.webp";
                                }}
                              />
                            </span>
                            <div className="min-w-0 flex-1 pr-3">
                              <p className="font-bold text-sm text-foreground line-clamp-1">{n.title}</p>
                              <p className="text-xs text-muted-foreground line-clamp-1">{n.subtitle}</p>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 5. Direct Answers */}
                {results.faqs.length > 0 && (
                  <div>
                    <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-500">
                      <HelpCircle className="h-3.5 w-3.5" />
                      Direct Answers
                    </p>
                    <div className="grid gap-2">
                      {results.faqs.map(([ques, ans], i) => {
                        const fi = faqOffset + i;
                        return (
                          <button
                            key={i}
                            type="button"
                            id={activeId(fi)}
                            data-testid="search-result-faq"
                            onClick={() => handleSelect("/faq", ques)}
                            onMouseEnter={() => setActiveIndex(fi)}
                            className={cn(
                              "tap-target flex w-full items-start justify-between gap-3 rounded-xl border border-border bg-card p-3.5 text-left shadow-sm transition hover:border-primary/50",
                              activeIndex === fi && "border-primary bg-primary/5 ring-2 ring-primary/20",
                            )}
                          >
                            <span className="min-w-0">
                              <span className="block font-bold text-sm text-foreground">{ques}</span>
                              <span className="mt-1 block text-xs text-muted-foreground leading-relaxed">{ans}</span>
                            </span>
                            <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Empty State */}
            {q && results && results.totalCount === 0 && (
              <div className="mi-empty">
                <Search className="mx-auto h-10 w-10 text-muted-foreground/60" />
                <h3 className="mt-3 font-display text-lg font-bold">No results found for "{query}"</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Try searching for athlete names (Neeraj, Manu, Sindhu), major sports (Cricket, Badminton, Hockey), or ask the Sports Desk Q&amp;A.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {TRENDING_CHIPS.slice(0, 4).map((chip) => (
                    <button
                      key={chip}
                      onClick={() => setQuery(chip)}
                      className="swipe-chip border border-border bg-muted/60 text-xs font-semibold hover:border-primary hover:text-primary"
                    >
                      Try "{chip}"
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
