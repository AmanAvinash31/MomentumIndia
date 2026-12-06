import { useState, useMemo, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Container, Kicker } from "@/components/site";
import { Sparkles, RefreshCw, Send, Radio, Trophy, Newspaper, Bot, Clock } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { usePollInterval } from "@/lib/live-stream";
import { cn } from "@/lib/utils";
import { sportImage } from "@/data";
import { slugify } from "@shared/events-hubs";
import { PaginationControl } from "@/components/pagination-control";
import { LatestScoresStrip } from "@/components/latest-scores-strip";
import { MatchCentreHubControls, MatchCentreRoundup, formatIstDay, groupResultsByDay, resultMatchesGender, resultMatchesQuery, type HubGender } from "@/components/match-centre-hub";

// Mirror of the server LISTED_SPORTS (server/sports-agent.ts) plus the "all"
// filter entry. The "All N Sports" labels below compute N from this list,
// so the count can never drift from the filter chips.
const ALL_LISTED_SPORTS = [
  "all",
  "Cricket",
  "Football",
  "Kabaddi",
  "Hockey",
  "Athletics",
  "Badminton",
  "Shooting",
  "Archery",
  "Wrestling",
  "Boxing",
  "Weightlifting",
  "Para Sports",
  "Table Tennis",
  "Squash",
  "Tennis",
  "Golf",
  "Swimming",
  "Sailing",
  "Rowing",
  "Judo",
  "Mixed Martial Arts",
  "Kurash",
  "Wushu",
  "Sepaktakraw",
  "Soft Tennis",
  "Cycling",
  "Chess",
  "Basketball",
  "Volleyball",
  "Handball",
  "Rugby",
  "Netball",
  "Taekwondo",
  "Gymnastics",
  "Motorsport",
  "Triathlon",
  "Esports",
  "Baseball",
  "Karate",
  "Powerlifting",
  "Bodybuilding",
  "Skateboarding",
  "Surfing",
  "Ice Hockey",
  "Kickboxing",
  "Muaythai",
  "Fencing",
  "Kho Kho",
  "Billiards and Snooker",
  "Sport Climbing",
  "Pickleball",
  "Softball",
  "Roller Sports",
  "Pencak Silat",
  "Water Polo"
] as const;

function timeAgo(dateStr?: string | null): string {
  if (!dateStr) return "recently";
  const diffMs = Date.now() - new Date(dateStr).getTime();
  if (diffMs < 0 || isNaN(diffMs)) return "just now";
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins === 1) return "1 min ago";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs === 1) return "1 hr ago";
  if (hrs < 24) return `${hrs} hrs ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/* v1.4.75 (B40): Wire Desk answers arrive as Markdown from the server
   (server/sports-agent.ts answerQuery) and were rendered as raw text —
   literal `###`, `**` pairs and full Google News URLs on screen, and
   "Read source" text that looked like a link but was not one. This
   renders the Markdown as plain React nodes: headings, bullets, bold,
   italic and inline code. Links are deliberately NOT rendered as
   anchors — the standing no-external-links rule for news stands — so
   `[Read source](url)` becomes plain-text attribution and a raw URL
   never appears on screen; the source name itself already appears in
   the answer's "Source: …" line. */
function renderInlineMd(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    const bold = /^\*\*([^*]+)\*\*$/.exec(part);
    if (bold) {
      const labelled = /^\[([^\]]+)\]$/.exec(bold[1]);
      return <strong key={key}>{labelled ? labelled[1] : bold[1]}</strong>;
    }
    const ital = /^\*([^*]+)\*$/.exec(part);
    if (ital) return <em key={key}>{ital[1]}</em>;
    const code = /^`([^`]+)`$/.exec(part);
    if (code) return <code key={key} className="rounded bg-[var(--mi-surface-2)] px-1 py-0.5 font-mono text-[0.85em]">{code[1]}</code>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      // Plain-text attribution only: no anchor, no URL (B40).
      if (/^https?:\/\//.test(link[1])) return null;
      return <span key={key} className="font-semibold text-muted-foreground">{link[1]}</span>;
    }
    return <span key={key}>{part}</span>;
  });
}

function renderWireMarkdown(text: string): ReactNode {
  const lines = String(text ?? "").split("\n");
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flushList = () => {
    if (list.length === 0) return;
    const items = list;
    list = [];
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="list-disc space-y-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>{renderInlineMd(item, `li-${blocks.length}-${i}`)}</li>
        ))}
      </ul>,
    );
  };
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("### ")) {
      flushList();
      blocks.push(
        <p key={`h-${idx}`} className="font-display text-base font-bold">
          {renderInlineMd(trimmed.slice(4), `h-${idx}`)}
        </p>,
      );
      return;
    }
    if (trimmed.startsWith("- ")) {
      list.push(trimmed.slice(2));
      return;
    }
    if (trimmed === "") {
      flushList();
      return;
    }
    flushList();
    blocks.push(<p key={`p-${idx}`}>{renderInlineMd(line, `p-${idx}`)}</p>);
  });
  flushList();
  return <div className="space-y-2">{blocks}</div>;
}

/* v1.4.75 (B41): the server answers any query it cannot place with the
   same past-day digest (answerQuery falls back to the latest results
   when no listed sport matches), so a nonsense query silently returned
   the default digest. Client-side, no backend change: a query matches
   when it names a listed sport, uses a general wire word (results,
   news, today, latest, win, medal, …), or shares a word with a
   returned headline/title. Otherwise the digest is withheld and an
   honest no-match message is shown instead. */
const WIRE_GENERIC_WORDS = ["result", "results", "score", "scores", "news", "today", "latest", "update", "updates", "win", "won", "medal", "medals", "india", "indian"];
const WIRE_STOP = new Set(["the", "and", "for", "with", "from", "about", "what", "when", "where", "who", "did", "does", "any", "are", "was", "were", "how", "many"]);
function wireQueryHasMatch(query: string, results: any[], news: any[]): boolean {
  const q = query.toLowerCase();
  if (ALL_LISTED_SPORTS.some((s) => s !== "all" && q.includes(s.toLowerCase()))) return true;
  if (WIRE_GENERIC_WORDS.some((w) => new RegExp(`\\b${w}\\b`).test(q))) return true;
  const words = q.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !WIRE_STOP.has(w));
  if (words.length === 0) return false;
  const hay = [...results, ...news].map((x) => String(x.headline ?? x.title ?? "").toLowerCase()).join(" ");
  return words.some((w) => hay.includes(w));
}

/* v1.4.75 (M53): the wire's score_text is often a margin ("by 306
   runs"), not a scoreline — labelling it "Score:" reads as a fragment. */
function scoreLabel(scoreText?: string | null): string {
  return String(scoreText ?? "").trim().toLowerCase().startsWith("by ") ? "Margin" : "Score";
}

/* v1.4.75 (B47): every result/news entry links to the site's own pages
   only — never an external site. A wire entry has no Desk article of
   its own, so its closest site page is its sport's events hub
   (/events/sport/<slug>), where the sport's verified directory events
   live; the Match Centre itself is the fallback for the strip. */
function sportHub(sport?: string | null): string {
  return `/events/sport/${slugify(sport ?? "cricket")}`;
}

/* v1.4.75 (B48): league detection from the entry itself — ISL, Pro
   Kabaddi and Hockey India League link to the site's own /leagues page;
   the Syed Mushtaq Ali Trophy (no league tab of its own) links to the
   cricket events hub. No external league links anywhere. */
function leagueFor(item: any): { label: string; href: string } | null {
  const text = `${item?.headline ?? ""} ${item?.title ?? ""}`.toLowerCase();
  if (text.includes("isl") || text.includes("indian super league")) return { label: "Indian Super League", href: "/leagues" };
  if (text.includes("pro kabaddi") || text.includes("pkl")) return { label: "Pro Kabaddi", href: "/leagues" };
  if (text.includes("hockey india league") || text.includes("hil")) return { label: "Hockey India League", href: "/leagues" };
  if (text.includes("syed mushtaq ali") || text.includes("smat")) return { label: "Syed Mushtaq Ali Trophy", href: "/events/sport/cricket" };
  return null;
}

/* v1.4.75 (M52): the date filter also runs on the News tab — the news
   API takes no date, so the tab filters client-side by the story's IST
   publication date. */
function istDateOf(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(+d)) return "";
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export default function SportsAgentPage() {
  const queryClient = useQueryClient();
  const [selectedSport, setSelectedSport] = useState<string>("all");
  // Match centre hub (FIFA-3): Men/Women toggle + live search over the
  // results already loaded from the wire. Results with no gender signal
  // appear under All sports only; nothing here is live.
  const [hubGender, setHubGender] = useState<HubGender>("all");
  const [hubQuery, setHubQuery] = useState("");
  // v1.4.75 (M57): honour ?date=YYYY-MM-DD from the URL when it names a
  // date the wire has; validated against availableDates once they load.
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (typeof window === "undefined") return "all";
    return new URLSearchParams(window.location.search).get("date") ?? "all";
  });
  const [activeTab, setActiveTab] = useState<"scores" | "news" | "chat">("scores");
  // v1.4.75 (B42): the two refresh actions are admin-gated (401 for
  // public visitors) with no feedback. There is no client-side admin
  // signal to hide behind, so a failed refresh shows an honest
  // admin-only notice instead of failing silently.
  const [adminNotice, setAdminNotice] = useState(false);
  // v1.4.75 (M54): the active sport chip is scrolled into view so it is
  // never the one clipped mid-word at the 390px edge.
  const chipRowRef = useRef<HTMLDivElement | null>(null);
  // Numbered pagination for both Match Centre lists (previously every
  // fetched item rendered on one long page, with no page 2, 3…).
  const [resultsPage, setResultsPage] = useState(1);
  const [agentNewsPage, setAgentNewsPage] = useState(1);
  const RESULTS_PAGE_SIZE = 20;
  const AGENT_NEWS_PAGE_SIZE = 12;
  const [extraResults, setExtraResults] = useState<any[]>([]);
  const [extraAgentNews, setExtraAgentNews] = useState<any[]>([]);
  const [extraResultsCursor, setExtraResultsCursor] = useState<number | null>(null);
  const [extraAgentNewsCursor, setExtraAgentNewsCursor] = useState<number | null>(null);
  const [loadingOlder, setLoadingOlder] = useState<"results" | "news" | null>(null);
  const [userQuery, setUserQuery] = useState("");
  const [chatLog, setChatLog] = useState<{ role: "user" | "agent"; text: string; results?: any[]; news?: any[] }[]>([
    {
      role: "agent",
      text: "Welcome to the **Momentum Daily Results Feed & Sports Wire Desk**. All results and news dispatches are sourced directly via RSS news wires across India's 55 sports.\n\nAsk about today's outcomes: *'Did India win in shooting?'*, *'Latest cricket score'*, or *'Any badminton results?'*."
    }
  ]);

  // Query real available dates from stored results
  const { data: datesData } = useQuery<{ dates: string[] }>({
    queryKey: ["/api/agent/results/dates"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/agent/results/dates");
      return res.json();
    },
    refetchInterval: usePollInterval(30000),
  });

  const availableDates = datesData?.dates ?? [];

  // Query real daily sports results
  const { data: resultsData, isLoading: resultsLoading } = useQuery<{
    sport: string;
    date_ist: string;
    count: number;
    results: any[];
    nextCursor?: number | null;
    lastUpdated?: string | null;
  }>({
    queryKey: ["/api/agent/results", selectedSport, selectedDate],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("limit", "200");
      if (selectedSport !== "all") params.set("sport", selectedSport);
      if (selectedDate !== "all") params.set("date_ist", selectedDate);
      const res = await apiRequest("GET", `/api/agent/results?${params.toString()}`);
      return res.json();
    },
    refetchInterval: usePollInterval(15000),
  });

  // Query real news
  const { data: newsData, isLoading: newsLoading } = useQuery<{
    sport: string;
    count: number;
    news: any[];
    nextCursor?: number | null;
    lastUpdated?: string | null;
  }>({
    queryKey: ["/api/agent/news", selectedSport],
    queryFn: async () => {
      const url = selectedSport === "all" ? "/api/agent/news?limit=100" : `/api/agent/news?sport=${encodeURIComponent(selectedSport)}&limit=100`;
      const res = await apiRequest("GET", url);
      return res.json();
    },
    refetchInterval: usePollInterval(25000),
  });

  // Mutations
  const refreshResultsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/agent/results/fetch");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent/results"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agent/results/dates"] });
    },
    onError: () => setAdminNotice(true),
  });

  const fetchNewsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/agent/news/fetch", { sport: selectedSport });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent/news"] });
    },
    onError: () => setAdminNotice(true),
  });

  const queryMutation = useMutation({
    mutationFn: async (query: string) => {
      const res = await apiRequest("POST", "/api/agent/query", { query });
      return res.json();
    },
    onSuccess: (data, variables) => {
      // v1.4.75 (B41): withhold the default digest when nothing matched.
      const relatedResults = data.relatedResults ?? [];
      const relatedNews = data.relatedNews ?? [];
      if (!wireQueryHasMatch(variables, relatedResults, relatedNews)) {
        setChatLog(prev => [
          ...prev,
          { role: "user", text: variables },
          { role: "agent", text: `No results matched "${variables}" in the Wire Desk. Try a sport name — for example "hockey results today" — or ask for the latest results across all sports.` },
        ]);
        setUserQuery("");
        return;
      }
      setChatLog(prev => [
        ...prev,
        { role: "user", text: variables },
        { role: "agent", text: data.answer, results: data.relatedResults, news: data.relatedNews }
      ]);
      setUserQuery("");
    }
  });

  const handleSendQuery = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!userQuery.trim() || queryMutation.isPending) return;
    queryMutation.mutate(userQuery.trim());
  };

  const resultsList = useMemo(() => {
    const base = resultsData?.results ?? [];
    const baseIds = new Set(base.map((x: any) => x.id));
    return [...base, ...extraResults.filter((x: any) => !baseIds.has(x.id))];
  }, [resultsData, extraResults]);
  // Match centre hub filter: the gender toggle and live search run over
  // the full loaded list (not just the current page), before pagination.
  const hubFiltered = useMemo(
    () => resultsList.filter((x: any) => resultMatchesGender(x, hubGender) && resultMatchesQuery(x, hubQuery)),
    [resultsList, hubGender, hubQuery],
  );
  const newsList = useMemo(() => {
    const base = newsData?.news ?? [];
    const baseIds = new Set(base.map((x: any) => x.id));
    return [...base, ...extraAgentNews.filter((x: any) => !baseIds.has(x.id))];
  }, [newsData, extraAgentNews]);
  const resultsCursor = extraResultsCursor ?? resultsData?.nextCursor ?? null;
  const agentNewsCursor = extraAgentNewsCursor ?? newsData?.nextCursor ?? null;
  useEffect(() => { setResultsPage(1); setAgentNewsPage(1); setExtraResults([]); setExtraAgentNews([]); setExtraResultsCursor(null); setExtraAgentNewsCursor(null); }, [selectedSport, selectedDate]);
  // Hub search/toggle changes re-page to 1 (loaded extras stay loaded —
  // the hub filter runs over the full loaded list).
  useEffect(() => { setResultsPage(1); }, [hubGender, hubQuery]);
  // v1.4.75 (M57): a ?date= that the wire does not have falls back to All Dates.
  useEffect(() => {
    if (selectedDate !== "all" && availableDates.length > 0 && !availableDates.includes(selectedDate)) {
      setSelectedDate("all");
    }
  }, [availableDates, selectedDate]);
  // v1.4.75 (M54): keep the selected sport chip visible in the swipe row.
  useEffect(() => {
    const row = chipRowRef.current;
    if (!row) return;
    const active = row.querySelector<HTMLElement>("[data-active='true']");
    active?.scrollIntoView({ behavior: "auto", inline: "nearest", block: "nearest" });
  }, [selectedSport]);
  const paginatedResults = useMemo(() => {
    const start = (resultsPage - 1) * RESULTS_PAGE_SIZE;
    return hubFiltered.slice(start, start + RESULTS_PAGE_SIZE);
  }, [hubFiltered, resultsPage]);
  // Match centre hub (FIFA-6): the page's results grouped under day
  // headings, most recent day first.
  const dayGroups = useMemo(() => groupResultsByDay(paginatedResults), [paginatedResults]);
  // v1.4.75 (M52): the date filter applies to the News tab too (the
  // date chips are shown there as well as on Results).
  const filteredAgentNews = useMemo(() => {
    if (selectedDate === "all") return newsList;
    return newsList.filter((x: any) => istDateOf(x.published_at) === selectedDate);
  }, [newsList, selectedDate]);
  const paginatedAgentNews = useMemo(() => {
    const start = (agentNewsPage - 1) * AGENT_NEWS_PAGE_SIZE;
    return filteredAgentNews.slice(start, start + AGENT_NEWS_PAGE_SIZE);
  }, [filteredAgentNews, agentNewsPage]);
  const loadOlder = async (kind: "results" | "news") => {
    const cursor = kind === "results" ? resultsCursor : agentNewsCursor;
    if (!cursor || loadingOlder) return;
    setLoadingOlder(kind);
    try {
      const params = new URLSearchParams({ cursor: String(cursor) });
      if (kind === "results") {
        params.set("limit", "200");
        if (selectedSport !== "all") params.set("sport", selectedSport);
        if (selectedDate !== "all") params.set("date_ist", selectedDate);
      } else {
        params.set("limit", "100");
        if (selectedSport !== "all") params.set("sport", selectedSport);
      }
      const endpoint = kind === "results" ? "/api/agent/results" : "/api/agent/news";
      const res = await apiRequest("GET", `${endpoint}?${params.toString()}`);
      const data = await res.json();
      // v1.4.75 (M55): loading older items advances the view to the first
      // page holding the newly loaded items — previously the total grew
      // while the view stayed on page 1, showing nothing new.
      if (kind === "results") {
        const prevLen = resultsList.length;
        setExtraResults(prev => [...prev, ...(data.results ?? [])]);
        setExtraResultsCursor(data.nextCursor ?? null);
        setResultsPage(Math.floor(prevLen / RESULTS_PAGE_SIZE) + 1);
      } else {
        const prevLen = newsList.length;
        setExtraAgentNews(prev => [...prev, ...(data.news ?? [])]);
        setExtraAgentNewsCursor(data.nextCursor ?? null);
        setAgentNewsPage(Math.floor(prevLen / AGENT_NEWS_PAGE_SIZE) + 1);
      }
    } catch { /* keep loaded pages; button stays available */ } finally {
      setLoadingOlder(null);
    }
  };

  return (
    <div className="min-h-screen pb-20">
      {/* Slim latest-scores strip at the top of the Match Centre. */}
      <LatestScoresStrip />
      {/* Modern Hero Header */}
      <section className="relative border-b border-border bg-gradient-to-b from-[var(--mi-navy-deep)] via-[var(--mi-navy)] to-background pt-12 pb-10 text-paper">
        <Container>
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-saffron/30 bg-saffron/10 px-3 py-1 text-xs font-semibold text-saffron">
                <span className="relative flex h-2 w-2">
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-saffron"></span>
                </span>
                Results from the past day, via news wires
              </div>
              <h1 className="mt-3 font-display text-[clamp(2.2rem,1.2rem+3.5vw,4.2rem)] font-bold tracking-tight">
                All 55 Sports <span className="tri-text">Daily Results</span>
              </h1>
              <p className="mt-2 max-w-2xl text-base text-paper/75 sm:text-lg">
                Real daily match outcomes, scorelines, and competition milestones across Indian sports, updated automatically via news agency RSS feeds.
              </p>
              {/* v1.4.75 (M58): the "Last updated" line was low-contrast
                  saffron-on-navy; off-white on the dark hero reads clearly. */}
              <p className="mt-2 min-h-[1.25rem] text-xs font-mono text-paper/85">
                {resultsData?.lastUpdated ? `Last updated ${timeAgo(resultsData.lastUpdated)}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => refreshResultsMutation.mutate()}
                disabled={refreshResultsMutation.isPending}
                data-testid="button-refresh-scores"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--mi-slate-300)] bg-[var(--mi-surface)] px-4 py-2 text-sm font-semibold text-[var(--mi-ink)] backdrop-blur transition hover:bg-[var(--mi-surface-2)] disabled:opacity-60 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
              >
                <RefreshCw className={cn("h-4 w-4", refreshResultsMutation.isPending && "animate-spin text-saffron")} />
                {refreshResultsMutation.isPending ? "Scanning Results..." : "Check Daily Results"}
              </button>

              <button
                onClick={() => fetchNewsMutation.mutate()}
                disabled={fetchNewsMutation.isPending}
                data-testid="button-fetch-news"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg hover:brightness-105 disabled:opacity-60"
              >
                <Sparkles className={cn("h-4 w-4", fetchNewsMutation.isPending && "animate-spin")} />
                {fetchNewsMutation.isPending ? "Updating Wire..." : "Update Wire Dispatches"}
              </button>
            </div>
            {/* v1.4.75 (B42): visible feedback when a refresh is refused —
                the admin-gated endpoints answer 401 to public visitors. */}
            {adminNotice && (
              <p className="mt-4 w-full rounded-lg border border-[var(--mi-saffron-soft-line)] bg-[var(--mi-saffron-soft)] px-3 py-2 text-xs font-semibold text-[var(--mi-saffron-text)]">
                These refresh actions are for admins only —{" "}
                <Link href="/admin" className="underline">sign in on /admin</Link>{" "}
                to update the wire. The results and news below are the latest published wires.
              </p>
            )}
          </div>
        </Container>
      </section>

      {/* v1.4.75 (B48): league links — the Match Centre had none (ISL
          appeared once, as plain text inside a result title). The
          leagues live on the site's own /leagues page; this strip is
          always visible, on every tab, even when no league result is in
          the current list. */}
      <section aria-label="Leagues" className="border-b border-border bg-[var(--mi-surface)]">
        <Container className="py-3">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-muted-foreground">
            <span className="font-bold uppercase tracking-wider text-[var(--mi-ink)]">Leagues:</span>
            <Link href="/leagues" className="text-primary hover:underline">Indian Super League →</Link>
            <Link href="/leagues" className="text-primary hover:underline">Pro Kabaddi →</Link>
            <Link href="/leagues" className="text-primary hover:underline">Hockey India League →</Link>
            <span>Fixtures, results and tables live on the Leagues page.</span>
          </p>
        </Container>
      </section>

      {/* Navigation & Controls Strip */}
      <section className="sticky top-0 z-30 border-b border-border bg-background/95 shadow-sm backdrop-blur">
        <Container className="py-3">
          <div className="flex flex-col gap-3">
            {/* View Switcher Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 rounded-full border border-border bg-card/80 p-1">
                <button
                  onClick={() => setActiveTab("scores")}
                  className={cn(
                    "flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold transition",
                    activeTab === "scores"
                      ? "bg-primary text-primary-foreground shadow"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Trophy className="h-3.5 w-3.5" />
                  55 Sports Daily Results
                </button>
                <button
                  onClick={() => setActiveTab("news")}
                  className={cn(
                    "flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold transition",
                    activeTab === "news"
                      ? "bg-primary text-primary-foreground shadow"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Newspaper className="h-3.5 w-3.5" />
                  News wire
                </button>
                <button
                  onClick={() => setActiveTab("chat")}
                  className={cn(
                    "flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold transition",
                    activeTab === "chat"
                      ? "bg-primary text-primary-foreground shadow"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Bot className="h-3.5 w-3.5" />
                  Search the wire desk
                </button>
              </div>

              {/* Date Filter Tabs - only for dates that have data.
                  v1.4.75 (M52): shown on the Results AND News tabs —
                  the filter scope used to be split, with the date filter
                  only on Results. Sport and date filters apply to both
                  tabs. */}
              {activeTab !== "chat" && (
                <div className="no-scrollbar relative flex items-center gap-1.5 overflow-x-auto py-1">
                  <button
                    onClick={() => setSelectedDate("all")}
                    className={cn(
                      "whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition flex items-center gap-1.5 border-none",
                      selectedDate === "all"
                        ? "bg-[var(--mi-saffron-text)] text-white font-bold shadow"
                        : "bg-[var(--mi-surface-2)] text-[var(--mi-muted)] hover:text-[var(--mi-ink)] dark:bg-white/[0.05] dark:hover:bg-white/[0.09] dark:text-[var(--mi-slate-300)]"
                    )}
                  >
                    <span>All Dates</span>
                  </button>
                  {availableDates.map(dateStr => (
                    <button
                      key={dateStr}
                      onClick={() => setSelectedDate(dateStr)}
                      className={cn(
                        "whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition flex items-center gap-1.5 border-none",
                        selectedDate === dateStr
                          ? "bg-[var(--mi-saffron-text)] text-white font-bold shadow"
                          : "bg-[var(--mi-surface-2)] text-[var(--mi-muted)] hover:text-[var(--mi-ink)] dark:bg-white/[0.05] dark:hover:bg-white/[0.09] dark:text-[var(--mi-slate-300)]"
                      )}
                    >
                      <span>{dateStr}</span>
                    </button>
                  ))}
                  {/* v1.4.75 (M59): the chip rows scroll past the right
                      edge — the fade says so instead of looking clipped. */}
                  <span aria-hidden="true" className="pointer-events-none sticky right-0 ml-auto h-6 w-8 shrink-0 bg-gradient-to-l from-[var(--mi-surface)] to-transparent" />
                </div>
              )}
            </div>

            {/* Sport Category Filter Pills - swipeable chip row */}
            <div className="swipe-chips items-center" ref={chipRowRef}>
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--mi-muted)] shrink-0 mr-1 self-center">
                Sport ({ALL_LISTED_SPORTS.length - 1}):
              </span>
              {ALL_LISTED_SPORTS.map(sp => (
                <button
                  key={sp}
                  onClick={() => setSelectedSport(sp)}
                  data-testid={`agent-filter-${sp.toLowerCase().replace(/\s+/g, "-")}`}
                  data-active={selectedSport === sp}
                  className={cn(
                    "swipe-chip transition shadow-sm border-none",
                    selectedSport === sp
                      ? "bg-[var(--mi-saffron-text)] text-white font-bold shadow-md"
                      : "bg-[var(--mi-surface-2)] text-[var(--mi-muted)] hover:text-[var(--mi-ink)] dark:bg-white/[0.05] dark:hover:bg-white/[0.09] dark:text-[var(--mi-slate-300)]"
                  )}
                >
                  {sp === "all" ? `All ${ALL_LISTED_SPORTS.length - 1} Sports` : sp}
                </button>
              ))}
              {/* v1.4.75 (M59): the chip rows scroll past the right edge —
                  the fade says so instead of looking clipped. */}
              <span aria-hidden="true" className="pointer-events-none sticky right-0 ml-auto h-8 w-10 shrink-0 bg-gradient-to-l from-[var(--mi-surface)] to-transparent" />
            </div>
            <p className="text-[11px] font-semibold text-muted-foreground">Sport and date filters apply to both the Results and News tabs — swipe the rows for more options.</p>
          </div>
        </Container>
      </section>

      {/* Main Content Area */}
      <Container className="pt-8">
        {/* ==================== TAB 1: 55 SPORTS DAILY RESULTS ==================== */}
        {activeTab === "scores" && (
          <div>
            {/* Daily round-up slot (FIFA-5): renders only when the Desk
                has published a round-up article; otherwise hidden. */}
            <MatchCentreRoundup />
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                    {selectedDate === "all" ? "All Stored Dates" : selectedDate}
                  </span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    {selectedSport === "all" ? `All ${ALL_LISTED_SPORTS.length - 1} Sports` : selectedSport}
                  </span>
                </div>
                <h2 className="mt-1 font-display text-2xl font-bold">
                  Results from the past day, via news wires
                </h2>
                <p className="text-sm text-muted-foreground">
                  India competition match results, wins, and medal outcomes tracked across authoritative sports feeds.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono text-muted-foreground">
                <span className="border-l border-border pl-3">
                  {hubFiltered.length} Results Found
                </span>
              </div>
            </div>

            {/* Match centre hub controls (FIFA-3): gender toggle +
                full-width search over the verified results below. */}
            <div className="mb-6">
              <MatchCentreHubControls gender={hubGender} onGender={setHubGender} query={hubQuery} onQuery={setHubQuery} />
              <p className="mt-2 text-[11px] font-semibold text-muted-foreground">Results are grouped by day, most recent first. The Men / Women toggle follows the result&rsquo;s own wording and the athletes it names; results with no gender signal appear under All sports.</p>
            </div>

            {resultsLoading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <div key={i} className="mi-skeleton h-44 rounded-2xl p-5" />
                ))}
              </div>
            ) : hubFiltered.length === 0 ? (
              <div className="mi-empty">
                <Trophy className="mx-auto h-8 w-8 opacity-40 text-saffron" />
                <p className="mt-3">
                  No recent result
                </p>
                <span className="mi-empty--sub">{hubQuery.trim() || hubGender !== "all" ? "Try clearing the search or choosing All sports." : "Switch to \"All Dates\" or select \"All 55 Sports\"."}</span>
              </div>
            ) : (
              <>
                {dayGroups.map(([day, items]) => (
                  <section key={day} aria-label={formatIstDay(day)} className="mt-8 first:mt-0">
                    <h3 className="font-display text-lg font-bold">{formatIstDay(day)} <span className="text-sm font-semibold text-muted-foreground">· {items.length} {items.length === 1 ? "result" : "results"}</span></h3>
                    <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((item: any) => (
                  <div
                    key={item.id}
                    className="group relative flex flex-col justify-between rounded-2xl border-none bg-[var(--mi-card-dark)] p-5 shadow-sm transition-all hover:shadow-xl hover:brightness-125"
                    style={{ minWidth: 0, overflowWrap: "anywhere" }}
                  >
                    <div style={{ minWidth: 0 }}>
                      {/* Top Ribbon: Sport on left, Date and Source on right */}
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold uppercase tracking-wider text-saffron shrink-0">
                          {item.sport}
                        </span>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[11px] text-white/60 shrink-0 font-mono">
                            {item.date_ist}
                          </span>
                        </div>
                      </div>

                      {/* Headline — v1.4.75 (B47): every entry is a
                          link to the site's own pages, never external. */}
                      <h3
                        className="mt-3 font-display text-base font-bold leading-snug text-[var(--mi-ink-on-dark)] group-hover:text-primary transition-colors"
                        style={{ overflowWrap: "anywhere", minWidth: 0 }}
                      >
                        <Link href={sportHub(item.sport)}>{item.headline}</Link>
                      </h3>

                      {/* Extracted score if literally present */}
                      {item.score_text && (
                        <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border-none bg-white/5 px-2.5 py-1 text-xs font-mono font-bold text-[var(--mi-green-400)]">
                          {scoreLabel(item.score_text)}: {item.score_text}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-3 text-xs font-bold">
                      <Link href={sportHub(item.sport)} className="text-primary hover:underline">More {item.sport} events →</Link>
                      {(() => { const league = leagueFor(item); return league ? <Link href={league.href} className="text-primary hover:underline">{league.label} →</Link> : null; })()}
                    </div>
                  </div>
                ))}
                    </div>
                  </section>
                ))}
              <PaginationControl
                page={resultsPage}
                setPage={setResultsPage}
                pageSize={RESULTS_PAGE_SIZE}
                totalItems={hubFiltered.length}
                label="results"
              />
              {resultsCursor && (
                <div className="mt-4 flex justify-center">
                  <button
                    onClick={() => loadOlder("results")}
                    disabled={loadingOlder === "results"}
                    className="mi-btn mi-btn--outline disabled:opacity-50"
                  >
                    {loadingOlder === "results" ? "Loading older results…" : "Load older results"}
                  </button>
                </div>
              )}
              <p className="mt-6 text-center text-xs text-muted-foreground">Results on this page are compiled from public sports coverage and published here on Momentum India.</p>
            </>
          )}
          </div>
        )}

        {/* ==================== TAB 2: NEWSROOM STREAM ==================== */}
        {activeTab === "news" && (
          <div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold">
                  {selectedSport === "all" ? "In-Depth Sports Journalism & Wire Feed" : `${selectedSport} News & Wire Feed`}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Reporting from verified publisher RSS wires across Indian and international sporting circuits.
                </p>
                {newsData?.lastUpdated && (
                  <p className="mt-1 text-xs font-mono font-semibold text-muted-foreground">
                    Last updated {timeAgo(newsData.lastUpdated)}
                  </p>
                )}
              </div>

              <button
                onClick={() => fetchNewsMutation.mutate()}
                disabled={fetchNewsMutation.isPending}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold hover:bg-muted"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", fetchNewsMutation.isPending && "animate-spin text-primary")} />
                Scan For Breaking News
              </button>
            </div>
            {/* v1.4.75 (B42): same admin-only notice as the hero buttons. */}
            {adminNotice && (
              <p className="mt-4 rounded-lg border border-[var(--mi-saffron-soft-line)] bg-[var(--mi-saffron-soft)] px-3 py-2 text-xs font-semibold text-[var(--mi-saffron-text)]">
                These refresh actions are for admins only —{" "}
                <Link href="/admin" className="underline">sign in on /admin</Link>{" "}
                to update the wire. The news below is the latest published wire.
              </p>
            )}

            {newsLoading ? (
              <div className="grid gap-6 md:grid-cols-2">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="mi-skeleton h-64 rounded-2xl" />
                ))}
              </div>
            ) : filteredAgentNews.length === 0 ? (
              <div className="mi-empty">
                <Newspaper className="mx-auto h-8 w-8 opacity-40 text-saffron" />
                <p className="mt-3">No news reports found for this sport{selectedDate !== "all" ? ` on ${selectedDate}` : ""}</p>
                <span className="mi-empty--sub">Switch to "All 55 Sports" or "All Dates", or click "Scan For Breaking News".</span>
              </div>
            ) : (
              <>
                <div className="grid gap-6 md:grid-cols-2">
                {paginatedAgentNews.map((item: any) => {
                  const thumb = item.image_url || sportImage(item.sport);
                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between rounded-2xl border-none bg-[var(--mi-card-dark)] p-5 shadow-sm transition hover:shadow-lg hover:brightness-125"
                      style={{ minWidth: 0, overflowWrap: "anywhere" }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="relative mb-4 aspect-[16/9] w-full overflow-hidden rounded-xl bg-muted">
                          <img
                            src={thumb}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = sportImage(item.sport);
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                          <div className="absolute left-3 bottom-3 flex items-center gap-1.5">
                            <span className="rounded-full bg-black/75 backdrop-blur px-2 py-0.5 text-[10px] font-bold text-[var(--mi-amber-100)]">
                              {item.sport}
                            </span>
                          </div>
                          <span className="absolute right-3 bottom-3 text-[11px] text-white/90 font-medium">
                            {new Date(item.published_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} IST
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-white/60 shrink-0">
                            {new Date(item.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        </div>

                        <h3
                          className="mt-2 font-display text-lg font-bold leading-snug text-[var(--mi-ink-on-dark)]"
                          style={{ overflowWrap: "anywhere", minWidth: 0 }}
                        >
                          {/* v1.4.75 (B47): every entry is a link to the
                              site's own pages, never external. */}
                          <Link href={sportHub(item.sport)}>{item.title}</Link>
                        </h3>

                        {/* Real summary only if present */}
                        {item.summary && (
                          <p
                            className="mt-2.5 text-xs leading-relaxed text-white/60 line-clamp-3"
                            style={{ overflowWrap: "anywhere", minWidth: 0 }}
                          >
                            {item.summary}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-3 text-xs font-bold">
                        <Link href={sportHub(item.sport)} className="text-primary hover:underline">More {item.sport} events →</Link>
                        <Link href="/news" className="text-primary hover:underline">More sports news →</Link>
                        {(() => { const league = leagueFor(item); return league ? <Link href={league.href} className="text-primary hover:underline">{league.label} →</Link> : null; })()}
                      </div>
                    </article>
                  );
                })}
              </div>
              <PaginationControl
                page={agentNewsPage}
                setPage={setAgentNewsPage}
                pageSize={AGENT_NEWS_PAGE_SIZE}
                totalItems={filteredAgentNews.length}
                label="news stories"
              />
              {agentNewsCursor && (
                <div className="mt-4 flex justify-center">
                  <button
                    onClick={() => loadOlder("news")}
                    disabled={loadingOlder === "news"}
                    className="mi-btn mi-btn--outline disabled:opacity-50"
                  >
                    {loadingOlder === "news" ? "Loading older stories…" : "Load older news stories"}
                  </button>
                </div>
              )}
              <p className="mt-6 text-center text-xs text-muted-foreground">News on this page is compiled from public sports coverage and published here on Momentum India.</p>
            </>
          )}
          </div>
        )}

        {/* ==================== TAB 3: CONVERSATIONAL SPORTS AI ==================== */}
        {activeTab === "chat" && (
          <div className="mx-auto max-w-4xl">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold">Search the Wire Desk (Factual Grounded Records)</h2>
              <p className="text-sm text-muted-foreground">
                Query daily match results, medal outcomes, and current news across all 55 sports sourced directly from verified news wires.
              </p>
              <div className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Deterministic query engine: answers are sourced strictly from stored SQLite news and results with real publisher links. Zero generative hallucination; no LLM API key required.</span>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              <span className="text-xs font-semibold text-muted-foreground self-center">Try asking:</span>
              {[
                "Who won in cricket today?",
                "Latest badminton results",
                "Did India win medals in shooting?",
                "Recent athletics updates",
                "What results were reported today?"
              ].map(q => (
                <button
                  key={q}
                  onClick={() => {
                    setUserQuery(q);
                    queryMutation.mutate(q);
                  }}
                  className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition"
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="flex h-[520px] flex-col rounded-2xl border border-border bg-card shadow-sm">
              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                {chatLog.map((msg, i) => (
                  <div
                    key={i}
                    className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "justify-start")}
                  >
                    {msg.role === "agent" && (
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary font-bold text-primary-foreground text-xs">
                        MI
                      </div>
                    )}
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground font-medium rounded-br-xs"
                          : "border border-border/80 bg-background/80 text-foreground rounded-bl-xs"
                      )}
                      style={{ overflowWrap: "anywhere", minWidth: 0 }}
                    >
                      {/* v1.4.75 (B40): agent answers are Markdown — rendered
                          as formatted text, with sources as plain-text
                          attribution and no external links. User messages
                          stay plain text. */}
                      {msg.role === "agent" ? renderWireMarkdown(msg.text) : (
                        <div className="whitespace-pre-wrap">{msg.text}</div>
                      )}
                    </div>
                  </div>
                ))}
                {queryMutation.isPending && (
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <div className="grid h-8 w-8 place-items-center rounded-full bg-primary/20 text-primary">
                      <Sparkles className="h-4 w-4 animate-spin" />
                    </div>
                    <span>Scanning daily results and wire dispatches...</span>
                  </div>
                )}
              </div>

              <form onSubmit={handleSendQuery} className="border-t border-border p-3 sm:p-4">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={userQuery}
                    onChange={e => setUserQuery(e.target.value)}
                    placeholder="Search the wire desk (e.g. 'badminton results today', 'who won in cricket?')..."
                    className="flex-1 rounded-full border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="submit"
                    disabled={!userQuery.trim() || queryMutation.isPending}
                    data-testid="button-send-query"
                    className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground shadow transition hover:brightness-105 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
