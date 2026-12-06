import { useState, useEffect, useRef, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { Search, X, Sparkles, User, Newspaper, ArrowRight, Clock, HelpCircle, Dumbbell } from "lucide-react";
import { PEOPLE, ARTICLES, FAQS } from "@/data";
import { cn } from "@/lib/utils";

const TRENDING_CHIPS = ["Cricket", "Badminton", "Hockey", "Shooting", "Wrestling", "Athletics", "Kabaddi", "Asian Para Games"];

const ALL_SPORTS = [
  "Cricket", "Badminton", "Hockey", "Shooting", "Wrestling", "Athletics",
  "Boxing", "Archery", "Weightlifting", "Table Tennis", "Squash", "Tennis",
  "Football", "Kabaddi", "Para Sports", "Swimming", "Judo", "Equestrian",
  "Rowing", "Sailing", "Cycling", "Gymnastics", "Fencing", "Golf"
];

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
    const current = getRecentSearches().filter(s => s.toLowerCase() !== trimmed.toLowerCase());
    current.unshift(trimmed);
    localStorage.setItem("momentum_recent_searches", JSON.stringify(current.slice(0, 8)));
  } catch {}
}

export function UnifiedSearch({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [recents, setRecents] = useState<string[]>([]);
  // Keyboard navigation (v1.4.74): index into the flattened navigable
  // results (athletes, then news, then sports, then FAQs — M93 made
  // the FAQ cards navigate to /faq, so they join the list).
  const [activeIndex, setActiveIndex] = useState(-1);
  const [, setLocation] = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setRecents(getRecentSearches());
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery("");
    }
  }, [open]);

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

  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) return null;

    const matchedAthletes = PEOPLE.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.sport.toLowerCase().includes(q) ||
      p.tagline?.toLowerCase().includes(q)
    ).slice(0, 4);

    const matchedNews = ARTICLES.filter(a =>
      a.title.toLowerCase().includes(q) ||
      a.body.toLowerCase().includes(q) ||
      a.paras.some(p => p.toLowerCase().includes(q))
    ).slice(0, 4);

    const matchedSports = ALL_SPORTS.filter(s =>
      s.toLowerCase().includes(q)
    ).slice(0, 3);

    const matchedFaqs = FAQS.filter(([question, answer]) =>
      question.toLowerCase().includes(q) || answer.toLowerCase().includes(q)
    ).slice(0, 2);

    const totalCount = matchedAthletes.length + matchedNews.length + matchedSports.length + matchedFaqs.length;

    return {
      athletes: matchedAthletes,
      news: matchedNews,
      sports: matchedSports,
      faqs: matchedFaqs,
      totalCount,
    };
  }, [q]);

  const handleSelect = (href: string, term?: string) => {
    if (term) saveRecentSearch(term);
    else if (query) saveRecentSearch(query);
    onClose();
    setLocation(href);
  };

  // M92: a sport result lands on that sport's own events hub
  // (/events/sport/:sport), not the generic /sports directory. The
  // hub slug is the hub scheme's slugify (lowercase, "&" -> "and",
  // non-alphanumerics -> "-"); a hub only resolves when the sport has
  // events in the verified 389-event directory, and every sport in
  // ALL_SPORTS does except Equestrian (zero events — its hub would
  // 404), which falls back to /sports.
  const sportHref = (s: string) => {
    if (s === "Equestrian") return "/sports";
    const slug = s.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return `/events/sport/${slug}`;
  };

  // Flattened navigable results, in the same order they render below.
  const flatResults = useMemo(() => {
    if (!results) return [];
    const items: { id: string; href: string; term: string }[] = [];
    results.athletes.forEach(p => items.push({ id: `search-result-athlete-${p.slug}`, href: `/athletes/${p.slug}`, term: p.name }));
    results.news.forEach(n => items.push({ id: `search-result-news-${n.slug}`, href: `/news/${n.slug}`, term: n.title }));
    results.sports.forEach(s => items.push({ id: `search-result-sport-${s.toLowerCase()}`, href: sportHref(s), term: s }));
    results.faqs.forEach(([ques]) => items.push({ id: `search-result-faq`, href: `/faq`, term: ques }));
    return items;
  }, [results]);

  // A new query resets the highlight; the highlighted row scrolls into view.
  useEffect(() => { setActiveIndex(-1); }, [q]);
  useEffect(() => {
    if (activeIndex < 0) return;
    document.getElementById(`mi-search-item-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (flatResults.length) setActiveIndex(i => (i + 1) % flatResults.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (flatResults.length) setActiveIndex(i => (i - 1 + flatResults.length) % flatResults.length);
    } else if (e.key === "Enter") {
      if (!flatResults.length) return;
      e.preventDefault();
      const item = flatResults[activeIndex >= 0 ? activeIndex : 0];
      handleSelect(item.href, item.term);
    }
  };

  const activeId = (i: number) => `mi-search-item-${i}`;

  if (!open) return null;

  // v1.4.74: z-[70] sits above the sticky header (z-60) — at 390px the
  // dialog used to render underneath it (B-20), so taps on the input
  // hit the wordmark and Cancel hit the theme toggle.
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search Momentum India"
      className="fixed inset-0 z-[70] flex flex-col bg-background/95 backdrop-blur-xl animate-in fade-in duration-200"
    >
      {/* Top Search Bar */}
      <div className="border-b border-border/80 px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={onInputKeyDown}
              role="combobox"
              aria-expanded={flatResults.length > 0}
              aria-controls="mi-search-results"
              aria-activedescendant={activeIndex >= 0 ? activeId(activeIndex) : undefined}
              placeholder="Search athletes, sports, news, FAQs…"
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
            className="mi-btn mi-btn--ghost tap-target rounded-full px-4 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            Cancel
          </button>
        </div>
      </div>

      {/* Search Content Body */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* No search term yet: Show Recent Searches & Trending Sports */}
          {!q && (
            <div className="space-y-6">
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
                    {recents.map(term => (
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

              <div>
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  Trending Sports & Topics
                </p>
                <div className="swipe-chips">
                  {TRENDING_CHIPS.map(chip => (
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

              {/* Quick links */}
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <p className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">Popular Destinations</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    onClick={() => handleSelect("/match-centre")}
                    className="tap-target flex items-center justify-between rounded-xl p-3 text-left hover:bg-muted/60 transition"
                  >
                    <span className="font-semibold text-sm">55 Sports Match Centre & Results</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                  <button
                    onClick={() => handleSelect("/medals")}
                    className="tap-target flex items-center justify-between rounded-xl p-3 text-left hover:bg-muted/60 transition"
                  >
                    <span className="font-semibold text-sm">All-time Indian Medal History</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                  <button
                    onClick={() => handleSelect("/para")}
                    className="tap-target flex items-center justify-between rounded-xl p-3 text-left hover:bg-muted/60 transition"
                  >
                    <span className="font-semibold text-sm">Asian Para Games 2026 · Final results</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                  {/* v1.4.158: 2026 Games wrap-up story pages. */}
                  <button
                    onClick={() => handleSelect("/games/asian-games/aichi-nagoya-2026")}
                    className="tap-target flex items-center justify-between rounded-xl p-3 text-left hover:bg-muted/60 transition"
                  >
                    <span className="font-semibold text-sm">Asian Games 2026 · India won 85 medals</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                  <button
                    onClick={() => handleSelect("/games/commonwealth-games/glasgow-2026")}
                    className="tap-target flex items-center justify-between rounded-xl p-3 text-left hover:bg-muted/60 transition"
                  >
                    <span className="font-semibold text-sm">Commonwealth Games 2026 · India won 39 medals</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                  <button
                    onClick={() => handleSelect("/fan-zone")}
                    className="tap-target flex items-center justify-between rounded-xl p-3 text-left hover:bg-muted/60 transition"
                  >
                    <span className="font-semibold text-sm">Fan Zone & Daily Sports Quiz</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Results matching query */}
          {q && results && results.totalCount > 0 && (
            <div id="mi-search-results" className="space-y-6">
              {/* Athletes */}
              {results.athletes.length > 0 && (
                <div>
                  <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-saffron">
                    <User className="h-3.5 w-3.5" />
                    Athletes ({results.athletes.length})
                  </p>
                  <div className="grid gap-2">
                    {results.athletes.map((p, i) => (
                      <button
                        key={p.slug}
                        id={activeId(i)}
                        data-testid={`search-result-athlete-${p.slug}`}
                        onClick={() => handleSelect(`/athletes/${p.slug}`, p.name)}
                        onMouseEnter={() => setActiveIndex(i)}
                        className={cn("tap-target flex w-full items-center justify-between rounded-xl border border-border bg-card p-3 text-left hover:border-primary/50 transition shadow-sm", activeIndex === i && "border-primary bg-primary/5 ring-2 ring-primary/20")}
                      >
                        <div className="min-w-0 pr-3">
                          <p className="font-bold text-sm text-foreground truncate">{p.name}</p>
                          <p className="text-xs text-muted-foreground truncate">{p.sport} {p.tagline ? `· ${p.tagline}` : ""}</p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* News */}
              {results.news.length > 0 && (
                <div>
                  <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-500">
                    <Newspaper className="h-3.5 w-3.5" />
                    Stories & Dispatches ({results.news.length})
                  </p>
                  <div className="grid gap-2">
                    {results.news.map((n, i) => (
                      <button
                        key={n.slug}
                        id={activeId(results.athletes.length + i)}
                        data-testid={`search-result-news-${n.slug}`}
                        onClick={() => handleSelect(`/news/${n.slug}`, n.title)}
                        onMouseEnter={() => setActiveIndex(results.athletes.length + i)}
                        className={cn("tap-target flex w-full items-center justify-between rounded-xl border border-border bg-card p-3 text-left hover:border-primary/50 transition shadow-sm", activeIndex === results.athletes.length + i && "border-primary bg-primary/5 ring-2 ring-primary/20")}
                      >
                        {/* v1.3.74: news rows used to be text-only — show the story's image, same as the news cards. */}
                        <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg">
                          <img src={n.img} alt="" loading="lazy" className="h-full w-full object-cover" onError={e => { e.currentTarget.src = "/img/crowd.webp"; }} />
                        </span>
                        <div className="min-w-0 flex-1 pr-3">
                          <p className="font-bold text-sm text-foreground line-clamp-1">{n.title}</p>
                          <p className="text-xs text-muted-foreground line-clamp-1">{n.body}</p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Sports */}
              {results.sports.length > 0 && (
                <div>
                  <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-500">
                    <Dumbbell className="h-3.5 w-3.5" />
                    Sports Hubs
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {results.sports.map((s, i) => (
                      <button
                        key={s}
                        id={activeId(results.athletes.length + results.news.length + i)}
                        data-testid={`search-result-sport-${s.toLowerCase()}`}
                        onClick={() => handleSelect(sportHref(s), s)}
                        onMouseEnter={() => setActiveIndex(results.athletes.length + results.news.length + i)}
                        className={cn("swipe-chip border border-border bg-card text-foreground hover:border-primary hover:text-primary shadow-sm", activeIndex === results.athletes.length + results.news.length + i && "border-primary bg-primary/5 ring-2 ring-primary/20")}
                      >
                        {s} events
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* FAQs & Knowledge — M93: the whole card is a button
                  that opens /faq, so a matched answer is clickable
                  (and reachable by keyboard nav) instead of dead text. */}
              {results.faqs.length > 0 && (
                <div>
                  <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-500">
                    <HelpCircle className="h-3.5 w-3.5" />
                    Direct Answers
                  </p>
                  <div className="grid gap-2">
                    {results.faqs.map(([ques, ans], i) => {
                      const fi = results.athletes.length + results.news.length + results.sports.length + i;
                      return (
                        <button
                          key={i}
                          type="button"
                          id={activeId(fi)}
                          data-testid="search-result-faq"
                          onClick={() => handleSelect("/faq", ques)}
                          onMouseEnter={() => setActiveIndex(fi)}
                          className={cn("tap-target flex w-full items-start justify-between gap-3 rounded-xl border border-border bg-card p-3.5 text-left shadow-sm transition hover:border-primary/50", activeIndex === fi && "border-primary bg-primary/5 ring-2 ring-primary/20")}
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

          {/* Empty State: No results found — the canonical .mi-empty pattern. */}
          {q && results && results.totalCount === 0 && (
            <div className="mi-empty">
              <Search className="mx-auto h-10 w-10 text-muted-foreground/60" />
              <h3 className="mt-3 font-display text-lg font-bold">No results found for "{query}"</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Try searching for athlete names (Neeraj, Manu, Sindhu), major sports (Cricket, Badminton, Hockey), or ask the Sports Desk Q&amp;A.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {TRENDING_CHIPS.slice(0, 4).map(chip => (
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
  );
}
