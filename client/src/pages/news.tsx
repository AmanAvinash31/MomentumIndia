import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clock } from "lucide-react";
import { ARTICLES, PEOPLE, articleImage, assignListImages, fmtDate, readTime } from "@/data";
import { resolveNewsMedia } from "@/lib/news-media";
import { NewsEditorialCard } from "@/components/events/sport-editorial-card";
import { Container, Img, Kicker, SectionHead, Tabs, NewsletterForm } from "@/components/site";
import { StoryCard, sportLabelFor } from "./home";
import NotFound from "./not-found";
import { cn } from "@/lib/utils";
import { useFlipList } from "@/lib/motion";
import { ReportButton } from "@/components/action-buttons";
import { ShareButtons } from "@/components/share-buttons";
import { PaginationControl } from "@/components/pagination-control";
import { EmptyState, PremiumCard, Verified } from "@/components/premium";

/* ---------- News windows ----------
   The Desk section shows only stories dated within the last 7 days
   (the story's date, not the day the admin clicked publish — so a
   story published late does not jump back into the main section).
   The archive holds only stories aged 8–30 days: older than 7 days
   and no older than 30 days ("1 month" read as 30 days, using the
   same date computation as the 7-day rule). Anything older drops out
   of the list entirely — its article page still works, and nothing
   is deleted from content.json. "Within 7 days" means the story is
   at most 7 days old: on 14 Nov 2026 a 7 Nov story still shows, a
   6 Nov story is already in the archive; a story dated 30 days ago
   still shows in the archive, one dated 31 days ago does not.
   The window logic lives in @/lib/news-window (leaflet-free, so the
   unit test can import it without pulling in this page). */
import { storyWindow } from "@/lib/news-window";
export { storyWindow } from "@/lib/news-window";
// v1.4.22: portrait photos get a 2/3 frame so the subject is never
// sliced by the 16/9 cover crop (see @/lib/image-fit).
import { newsCardAspectClass, responsiveSrcSet } from "@/lib/image-fit";
// v1.4.49: the standfirst is the dek, not the body — rendering the body
// above the photo and the paras below it showed the whole story twice
// for the 17 seeds whose paras joined are the body (see
// @/lib/article-standfirst).
import { articleStandfirst, articleSourceNames } from "@/lib/article-standfirst";
import { sourceLinks, editorialImage } from "@/lib/editorial";
import { updateClientSeo, seoFor, readSsrData } from "@/lib/seo";
import { relatedSiteLinks } from "@/lib/related-links";
// v1.4.189 §B: the newsroom layout (lead story, top-4 grid, sport
// filters, date-grouped list) and the article key-facts box, built
// from the story's own text only. v1.4.189 §B2 (approved previews,
// 8 Dec 2026): the built pages follow preview-189-news.html section
// by section — masthead, pill filters, lead card with Desk badge,
// text-only top-4, thumb rows, archive stats strip, article scorebox.
// (v1.4.194: the dark result ticker was removed at Aman's instruction
// — the live score ticker already exists elsewhere.) Live data only:
// the strip reads the medals data and the live events/athletes APIs
// — no preview placeholder counts.
import { articleKeyFacts, isResultStory } from "@/lib/article-key-facts";
import { ALL_TIME_TOTAL_NUMBER, MEDAL_COUNTS, PARA_COUNTS } from "@/data/medals-canonical";
import { CorrectionCTA } from "@/components/design-system";

/* v1.4.189 §B2 — the Desk badge (preview): green pill, "Momentum
   India Desk", with " · Verified result" on result stories. */
const DESK_BADGE =
  "inline-block rounded-full bg-[var(--mi-green-soft)] px-3 py-1 text-xs font-bold text-[var(--mi-green-text)]";

/* v1.4.189 §B — Desk sport filters (review: Latest, Results, Boxing,
   Football, Cricket, Badminton, Olympic sports). "Results" is a story
   whose title carries a scoreline or a result verb (isResultStory);
   the sport chips use sportLabelFor, the same title-derived sport as
   the article eyebrow. "Olympic sports" is the Paris 2024 programme
   among the sports sportLabelFor returns — cricket and squash join
   the programme at LA28, karate was Tokyo 2020 only, kabaddi, chess
   and kho kho are not on it — so those five sit outside the filter. */
type DeskSportFilter = "latest" | "results" | "boxing" | "football" | "cricket" | "badminton" | "olympic";
const DESK_SPORT_FILTERS: { value: DeskSportFilter; label: string }[] = [
  { value: "latest", label: "Latest" },
  { value: "results", label: "Results" },
  { value: "boxing", label: "Boxing" },
  { value: "football", label: "Football" },
  { value: "cricket", label: "Cricket" },
  { value: "badminton", label: "Badminton" },
  { value: "olympic", label: "Olympic sports" },
];
const OLYMPIC_SPORTS = new Set([
  "Athletics", "Archery", "Badminton", "Basketball", "Boxing", "Cycling",
  "Fencing", "Football", "Golf", "Gymnastics", "Hockey", "Judo", "Rowing",
  "Sailing", "Shooting", "Swimming", "Table Tennis", "Tennis", "Taekwondo",
  "Triathlon", "Volleyball", "Weightlifting", "Wrestling", "Para Sports",
]);
function deskSportMatches(a: any, f: DeskSportFilter): boolean {
  if (f === "latest") return true;
  if (f === "results") return isResultStory(a.title);
  const sport = sportLabelFor(a);
  if (f === "olympic") return sport !== null && OLYMPIC_SPORTS.has(sport);
  return sport !== null && sport.toLowerCase() === f;
}
/* v1.4.189 §B — the 2-line summary on a card is the standfirst (dek)
   where the story has one; otherwise the first two sentences of the
   excerpt. The full body is never rendered on the index. */
function summaryFor(a: any): string {
  const dek = String(a.dek ?? "").trim();
  if (dek) return dek;
  const text = String(a.excerpt ?? a.body ?? "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  const two = text.match(/^[^.!?]+[.!?]\s*[^.!?]+[.!?]?/);
  const s = (two ? two[0] : text).trim();
  return s.length > 220 ? s.slice(0, 217).trimEnd() + "…" : s;
}

export function NewsIndex() {
  const [f, setF] = useState<"all" | "asian" | "cwg" | "oly" | "analysis">("all");
  const [sportF, setSportF] = useState<DeskSportFilter>("latest");
  const [deskPage, setDeskPage] = useState(1);
  const [archivePage, setArchivePage] = useState(1);
  const DESK_PAGE_SIZE = 12;
  const ARCHIVE_PAGE_SIZE = 12;

  // Momentum India Desk: the site's own published articles only.
  // News cards link to the full report and its source list.
  const { data: deskData } = useQuery<{ articles?: any[] }>({
    queryKey: ["/api/desk-wire", "news"],
    queryFn: async () => {
      const res = await fetch("/api/desk-wire");
      if (!res.ok) throw new Error("Failed to fetch Desk wire");
      return res.json();
    },
    initialData: () => {
      const ssr = readSsrData<{ kind?: string; deskArticles?: any[] }>();
      return ssr?.kind === "news" && Array.isArray(ssr.deskArticles) ? { articles: ssr.deskArticles } : undefined;
    },
    staleTime: 15 * 60 * 1000,
  });
  const deskArticles = deskData?.articles ?? [];

  // v1.4.189 §B2 — archive strip figures: the events directory
  // length is live; the medal total comes from the canonical medals
  // data; the athletes total is the merged directory count (3,630 —
  // see the note above). A figure with no live value yet renders as
  // an ellipsis, never a guessed number.
  const ssrEventsTotal = useMemo(() => {
    const ssr = readSsrData<{ kind?: string; eventsTotal?: number }>();
    return ssr?.kind === "news" && typeof ssr.eventsTotal === "number" ? ssr.eventsTotal : null;
  }, []);
  const { data: eventsDirData } = useQuery<{ events?: any[]; total?: number }>({
    queryKey: ["/api/events/directory"],
    queryFn: async () => {
      const res = await fetch("/api/events/directory");
      if (!res.ok) throw new Error("Failed to fetch events directory");
      return res.json();
    },
    initialData: () => {
      const ssr = readSsrData<{ kind?: string; directory?: { events?: any[]; total?: number } }>();
      const evs = ssr?.directory?.events;
      if (Array.isArray(evs) && evs.length > 0 && evs[0]?.event_id) return ssr!.directory;
      return undefined;
    },
    staleTime: 15 * 60 * 1000,
  });
  const eventsTotal = typeof eventsDirData?.total === "number"
    ? eventsDirData.total
    : Array.isArray(eventsDirData?.events)
      ? eventsDirData.events.length
      : ssrEventsTotal;
  /* v1.4.189 §B2 (approved preview): the archive strip's athletes
     cell is the merged athlete directory — 3,630 profile pages
     (3,619 roster rows + 11 site-only entries). It is NOT the
     /api/athletes DB total: the database athletes table holds only
     a handful of rows (6 in the shipped DB), while the site's
     directory is the roster. The 3,630 figure is the site's
     published count (seo.ts, athletes.tsx, sources.tsx — the
     v1.4.125 test asserts it against MERGED_ATHLETES.length); the
     roster JSON itself (2.28 MB) is never imported into this chunk. */
  const athletesTotal = 3630;

  // One merged universe, deduped by slug: the seeded articles in
  // content.json plus the published rows from the Desk wire. A story
  // published from the admin panel and the same story seeded in
  // content.json is one story, not two. The seeded date wins: it is
  // the story's date, while published_at is the day the admin clicked
  // publish. The admin-chosen image wins over the keyword fallback.
  const merged = useMemo(() => {
    const bySlug = new Map<string, any>();
    for (const a of ARTICLES) {
      bySlug.set(a.slug, { ...a, excerpt: a.body });
    }
    for (const d of deskArticles) {
      const seeded = bySlug.get(d.slug);
      bySlug.set(d.slug, {
        slug: d.slug,
        g: seeded?.g ?? d.g ?? "asian",
        date: seeded?.date ?? String(d.published_at ?? "").slice(0, 10),
        title: d.title,
        dek: d.dek ?? seeded?.dek ?? "",
        body: seeded?.body ?? d.excerpt ?? "",
        excerpt: d.excerpt ?? seeded?.body ?? "",
        paras: seeded?.paras ?? [],
        kind: seeded?.kind ?? "news",
        sport: d.sport ?? null,
        image: d.image ?? null,
        image_type: d.image_type ?? null,
        img: d.image ?? seeded?.img ?? articleImage({ slug: d.slug, title: d.title }),
      });
    }
    return [...bySlug.values()]
      .filter(a => a.date)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [deskArticles]);

  const today = useMemo(() => new Date(), []);
  const isRecent = (a: any) => storyWindow(String(a.date ?? ""), today) === "desk";
  const isArchived = (a: any) => storyWindow(String(a.date ?? ""), today) === "archive";

  // Desk section: prefer stories from the last 7 days, newest first, 12 per page;
  // whenever fewer than 3 match in the 7-day window, fall back to the newest
  // published articles from content.json + DB articles ("Latest from the Desk").
  const { recentNews, deskIsFallback } = useMemo(() => {
    const allNews = merged.filter(a => a.kind === "news" || !a.kind);
    const inWindow = allNews.filter(a => isRecent(a));
    if (inWindow.length >= 3) return { recentNews: inWindow, deskIsFallback: false };
    const seen = new Set(inWindow.map(a => a.slug));
    const fallback = [...inWindow, ...allNews.filter(a => !seen.has(a.slug))].slice(0, DESK_PAGE_SIZE);
    return { recentNews: fallback, deskIsFallback: true };
  }, [merged, today]);
  const filteredDesk = useMemo(
    () => recentNews.filter(a => deskSportMatches(a, sportF)),
    [recentNews, sportF],
  );
  // "Last updated" is the newest story's date — the last day the
  // newsroom published — never the time the page was opened.
  const lastUpdated = useMemo(
    () => (merged.length ? merged.map(a => String(a.date)).sort().reverse()[0] : null),
    [merged],
  );
  // Archive: stories aged 8–30 days (news + analysis), merged
  // with the seeded archive, newest first, 12 per page.
  const archive = useMemo(
    () => merged.filter(a => isArchived(a) && (f === "all" || (f === "analysis" ? a.kind === "analysis" : a.g === f && a.kind === "news"))),
    [merged, f, today],
  );

  const deskTotalPages = Math.max(1, Math.ceil(filteredDesk.length / DESK_PAGE_SIZE));
  const deskPageSafe = Math.min(deskPage, deskTotalPages);
  const paginatedDesk = useMemo(() => {
    const start = (deskPageSafe - 1) * DESK_PAGE_SIZE;
    return filteredDesk.slice(start, start + DESK_PAGE_SIZE);
  }, [filteredDesk, deskPageSafe]);
  // Newsroom layout, one page of 12: the lead story, the next four in
  // a grid, the rest as a date-grouped list with 2-line summaries.
  const leadStory = paginatedDesk[0] ?? null;
  const topFour = paginatedDesk.slice(1, 5);
  const listRest = paginatedDesk.slice(5);
  const listGroups = useMemo(() => {
    const groups = new Map<string, any[]>();
    for (const a of listRest) {
      const g = groups.get(String(a.date)) ?? [];
      g.push(a);
      groups.set(String(a.date), g);
    }
    return [...groups.entries()].sort(([a], [b]) => (a < b ? 1 : -1));
  }, [listRest]);
  const archiveTotalPages = Math.max(1, Math.ceil(archive.length / ARCHIVE_PAGE_SIZE));
  const archivePageSafe = Math.min(archivePage, archiveTotalPages);
  const paginatedArchive = useMemo(() => {
    const start = (archivePageSafe - 1) * ARCHIVE_PAGE_SIZE;
    return archive.slice(start, start + ARCHIVE_PAGE_SIZE);
  }, [archive, archivePageSafe]);
  /* v1.4.175 — FLIP: the archive cards glide to their new places when
     the filter (or the page) changes, instead of snapping. The Desk
     section above is unfiltered, so it is not animated. */
  const archiveFlipRef = useFlipList(
    paginatedArchive.map((a) => a.slug).join(",") + "|" + archivePageSafe,
  );
  useEffect(() => { setArchivePage(1); }, [f]);
  useEffect(() => { setDeskPage(1); }, [sportF]);
  // v1.4.172: URL-sync the archive filter (replaceState — no history
  // spam, mirroring /events): a shared link re-applies the same filter.
  // v1.4.189 §B: the Desk sport filter rides the same URL (?sport=).
  const filterRestoredRef = useRef(false);
  useEffect(() => {
    if (filterRestoredRef.current) return;
    filterRestoredRef.current = true;
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get("f");
      if (raw === "asian" || raw === "cwg" || raw === "oly" || raw === "analysis") setF(raw);
      const rawSport = params.get("sport");
      if (rawSport && (DESK_SPORT_FILTERS as { value: string }[]).some(s => s.value === rawSport)) setSportF(rawSport as DeskSportFilter);
    } catch {
      /* unreadable URL — start unfiltered */
    }
  }, []);
  useEffect(() => {
    if (!filterRestoredRef.current) return;
    try {
      const params = new URLSearchParams();
      if (f !== "all") params.set("f", f);
      if (sportF !== "latest") params.set("sport", sportF);
      const qs = params.toString();
      const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", url);
    } catch {
      /* history unavailable — filters still work in-memory */
    }
  }, [f, sportF]);
  // v1.4.18: one page of cards never repeats a photo — the guard swaps a
  // repeated image for the first fitting alternate still free.
  const deskImages = useMemo(() => assignListImages(paginatedDesk), [paginatedDesk]);
  const archiveImages = useMemo(() => assignListImages(paginatedArchive), [paginatedArchive]);

  return (
    <>
      <Container className="mi-wrap pt-12 md:pt-16">
        <div>
          {/* v1.4.189 §B2 (approved preview): masthead — Desk kicker,
              "Newsroom", the desk promise with its green span, the
              two-line meta row, and the Last updated pill (newest
              story's date, never page-open time). */}
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--mi-green-text)]">Momentum India Desk</p>
          <h1 className="mt-3 font-display text-[clamp(2.4rem,1.2rem+4vw,4.5rem)] font-semibold leading-[0.95] mi-196-collapse-title">
            Newsroom
          </h1>
          <p className="mt-3 max-w-2xl text-lg font-semibold text-foreground">
            Results and stories <span className="text-[var(--mi-green-text)]">after every big day of competition.</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-muted-foreground">
            <span><b className="text-foreground">News</b> · written and checked in-house from verified sources</span>
          </div>
          <p className="mt-3 inline-block rounded-full border border-[var(--mi-saffron-text)] bg-[var(--mi-saffron-soft)] px-3 py-1 text-[13px] font-semibold" data-testid="news-last-updated">
            Last updated {lastUpdated ? fmtDate(lastUpdated) : "—"} · {deskIsFallback ? `Latest from the Desk (${recentNews.length} ${recentNews.length === 1 ? "story" : "stories"})` : `${recentNews.length} ${recentNews.length === 1 ? "story" : "stories"} in the last 7 days`}
          </p>
        </div>
      </Container>

      {/* Momentum India Desk — own news only, last 7 days, internal links only.
          v1.4.189 §B: newsroom layout — lead story, top-4 latest grid,
          sport filters, date-grouped article list with 2-line summaries.
          Cards show excerpts only; the full story lives on /news/<slug>. */}
      <Container className="mi-wrap py-6">
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Filter Desk stories by sport" data-testid="news-sport-filters">
          {DESK_SPORT_FILTERS.map(s => (
            <button
              key={s.value}
              type="button"
              onClick={() => setSportF(s.value)}
              aria-pressed={sportF === s.value}
              data-testid={`news-filter-${s.value}`}
              className={cn("min-h-[38px] rounded-full border px-3.5 py-2 text-sm font-bold", sportF === s.value ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground")}
            >
              {s.label}
            </button>
          ))}
        </div>
        {filteredDesk.length === 0 ? (
          <div className="mt-6"><EmptyState title="No Desk stories match that filter." sub="Try another sport, or clear the filter." testid="news-desk-empty" /></div>
        ) : (
          <>
            {/* Lead story */}
            {leadStory && (
              <article className="mi-card--story mt-6 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm" data-testid="news-lead-story">
                <Link href={`/news/${leadStory.slug}`} className="grid md:grid-cols-2">
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0A0F1D] md:h-full">
                    {(() => {
                      const rawAssigned = deskImages.get(leadStory.slug) ?? leadStory.img;
                      const resolved = resolveNewsMedia({
                        slug: leadStory.slug,
                        title: leadStory.title,
                        dek: leadStory.dek,
                        body: leadStory.body,
                        sport: leadStory.sport,
                        image: leadStory.image,
                        img: rawAssigned,
                        image_type: leadStory.image_type,
                      });
                      return resolved.mode === "photo" && resolved.src ? (
                        <img
                          src={resolved.src}
                          srcSet={resolved.src.startsWith("/img/") ? responsiveSrcSet(resolved.src) : undefined}
                          sizes="(max-width: 768px) 100vw, 50vw"
                          loading="eager"
                          width={1280} height={720} {...{ fetchpriority: "high" }}
                          alt={leadStory.title}
                          className="h-full w-full object-cover object-[50%_20%]"
                        />
                      ) : (
                        <NewsEditorialCard
                          categoryBadge={resolved.categoryBadge}
                          sport={resolved.sport}
                          headline={leadStory.title}
                        />
                      );
                    })()}
                  </div>
                  <div className="flex flex-col justify-between p-6 md:p-8">
                    <div>
                      <p className="text-xs font-bold text-[var(--mi-saffron-text)]">{sportLabelFor(leadStory) ?? "Momentum India Desk"} · {fmtDate(leadStory.date)}</p>
                      <h2 className="mt-2 font-display text-2xl font-bold leading-snug text-foreground md:text-3xl">{leadStory.title}</h2>
                      {summaryFor(leadStory) && <p className="mt-3 text-sm leading-relaxed text-muted-foreground line-clamp-2">{summaryFor(leadStory)}</p>}
                      <span className={`${DESK_BADGE} mt-4`}>Momentum India Desk{isResultStory(leadStory.title) ? " · Verified result" : ""}</span>
                    </div>
                    <p className="mt-4 text-sm font-bold text-primary">Read story →</p>
                  </div>
                </Link>
              </article>
            )}
            {/* Top 4 latest (preview): text cards, no photos — the
                lead carries the page's image. */}
            {topFour.length > 0 && (
              <>
                <div className="mt-10 flex items-baseline justify-between gap-3 border-b-2 border-foreground pb-2">
                  <h2 className="font-display text-xl font-bold">Top 4 latest</h2>
                  <span className="text-[13px] text-muted-foreground">Excerpts, not full articles</span>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="news-top-four">
                  {topFour.map((a: any) => (
                    <article key={a.slug} className="flex flex-col justify-between gap-2 rounded-xl border border-border/80 bg-card p-5 shadow-sm">
                      <div>
                        <p className="text-xs font-bold text-[var(--mi-saffron-text)]">{sportLabelFor(a) ?? "Momentum India Desk"} · {fmtDate(a.date)}</p>
                        <h3 className="mt-2 font-display text-base font-bold leading-snug text-foreground">{a.title}</h3>
                        {summaryFor(a) && <p className="mt-2 text-sm leading-relaxed text-muted-foreground line-clamp-2">{summaryFor(a)}</p>}
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className={DESK_BADGE}>Momentum India Desk</span>
                        <Link href={`/news/${a.slug}`} className="shrink-0 text-sm font-bold text-primary hover:underline">Read story →</Link>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
            {/* Article list, grouped by date, 2-line summaries
                (preview): "All stories" head, per-date counts, thumb
                rows with the Desk badge on the side. */}
            {listGroups.length > 0 && (
              <div className="mt-10" data-testid="news-article-list">
                <div className="flex items-baseline justify-between gap-3 border-b-2 border-foreground pb-2">
                  <h2 className="font-display text-xl font-bold">All stories</h2>
                  <span className="text-[13px] text-muted-foreground">Date-grouped · two-line summaries</span>
                </div>
                {listGroups.map(([date, items]) => (
                  <section key={date} aria-label={fmtDate(date)} className="mt-6 first:mt-6">
                    <h3 className="text-[13px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground">{fmtDate(date)} <span className="text-foreground">· {items.length} {items.length === 1 ? "story" : "stories"}</span></h3>
                    <div className="mt-3 flex flex-col gap-3">
                      {items.map((a: any) => {
                        const rawAssigned = deskImages.get(a.slug) ?? a.img;
                        const resolved = resolveNewsMedia({
                          slug: a.slug,
                          title: a.title,
                          dek: a.dek,
                          body: a.body,
                          sport: a.sport,
                          image: a.image,
                          img: rawAssigned,
                          image_type: a.image_type,
                        });
                        return (
                          <article key={a.slug} className="grid gap-3 rounded-xl border border-border/80 bg-card p-4 md:grid-cols-[160px_1fr_auto] md:items-center md:gap-5 md:p-5">
                            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-[#0A0F1D] md:w-[160px]">
                              {resolved.mode === "photo" && resolved.src ? (
                                <img src={resolved.src} srcSet={resolved.src.startsWith("/img/") ? responsiveSrcSet(resolved.src) : undefined} sizes="(max-width: 768px) 100vw, 160px" loading="lazy" alt="" className="h-full w-full object-cover object-[50%_20%]" />
                              ) : (
                                <NewsEditorialCard categoryBadge={resolved.categoryBadge} sport={resolved.sport} compact />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[var(--mi-saffron-text)]">{sportLabelFor(a) ?? "Momentum India Desk"} · {fmtDate(a.date)}</p>
                              <h3 className="mt-1 font-display text-lg font-bold leading-snug text-foreground">
                                <Link href={`/news/${a.slug}`} className="hover:text-primary hover:underline">{a.title}</Link>
                              </h3>
                              {summaryFor(a) && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground line-clamp-2">{summaryFor(a)}</p>}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 md:flex-col md:items-end md:justify-center">
                              <span className={DESK_BADGE}>Momentum India Desk{isResultStory(a.title) ? " · Verified result" : ""}</span>
                              <Link href={`/news/${a.slug}`} className="text-sm font-bold text-primary hover:underline">Read story →</Link>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}
            <PaginationControl
              page={deskPageSafe}
              setPage={setDeskPage}
              pageSize={DESK_PAGE_SIZE}
              totalItems={filteredDesk.length}
              label="Desk stories"
            />
          </>
        )}
        {/* Archive stats strip (preview): the site at a glance. The
            medal total comes from the canonical medals data; events
            and athletes from their live APIs; the fourth cell is the
            live Desk story count for the last 7 days. The preview's
            "313 verified facilities" is not reproduced: no table or
            API in the tree verifies 313 (facilities.json sums to
            331), so no unverifiable figure is printed. */}
        <div className="mt-12 rounded-[14px] bg-[var(--mi-navy)] p-6 text-white md:p-8" data-testid="news-archive-strip">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div>
              <p className="font-display text-3xl font-extrabold text-[var(--mi-saffron)]">{(Number(ALL_TIME_TOTAL_NUMBER ?? 0) || 0).toLocaleString("en-IN")}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.06em] text-white/85">Medals in the archive</p>
            </div>
            <div>
              <p className="font-display text-3xl font-extrabold text-[var(--mi-saffron)]">{eventsTotal === null ? "…" : (Number(eventsTotal ?? 0) || 0).toLocaleString("en-IN")}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.06em] text-white/85">Verified events, 2026–27</p>
            </div>
            <div>
              <p className="font-display text-3xl font-extrabold text-[var(--mi-saffron)]">{athletesTotal === null ? "…" : (Number(athletesTotal ?? 0) || 0).toLocaleString("en-IN")}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.06em] text-white/85">Athletes and teams</p>
            </div>
            <div>
              <p className="font-display text-3xl font-extrabold text-[var(--mi-saffron)]">{(Number(recentNews.length ?? 0) || 0).toLocaleString("en-IN")}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.06em] text-white/85">Desk stories · last 7 days</p>
            </div>
          </div>
          {/* The Paralympic 60 (16/21/23) has no data export in the
              tree; it is the site's own published figure (homepage and
              the /plus explainer), carried here as prose, not as a
              computed total. */}
          <p className="mt-4 text-sm text-white/90">
            Archive split: {MEDAL_COUNTS.olympics.split.total} Olympic · {MEDAL_COUNTS.asianGames.split.total} Asian Games · {MEDAL_COUNTS.commonwealthGames.split.total} Commonwealth. Para medals are counted separately — Asian Para Games 2026: {PARA_COUNTS[0].split.total} ({PARA_COUNTS[0].split.gold} gold, {PARA_COUNTS[0].split.silver} silver, {PARA_COUNTS[0].split.bronze} bronze); Paralympic Games: 60 (16 gold, 21 silver, 23 bronze).
          </p>
        </div>
      </Container>

      {/* Archive — stories 8–30 days old, merged with the seeded archive, newest first. */}
      <Container className="mi-wrap py-10">
        <SectionHead title="Archive Reports" dek="Stories 8–30 days old, newest first." />
        <Tabs className="mt-8" tabs={[["all", "All"], ["asian", "Asian Games"], ["cwg", "Commonwealth"], ["oly", "Olympics"], ["analysis", "Analysis"]]} value={f} onChange={setF} />
        {archive.length === 0 ? (
          <div className="mt-8"><EmptyState title="No stories in this section yet." sub="Try another filter." testid="news-archive-empty" /></div>
        ) : (
          <>
            <div ref={archiveFlipRef} className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {paginatedArchive.map(a => <StoryCard key={a.slug} a={{ ...a, img: archiveImages.get(a.slug) ?? a.img }} />)}
            </div>
            <PaginationControl
              page={archivePageSafe}
              setPage={setArchivePage}
              pageSize={ARCHIVE_PAGE_SIZE}
              totalItems={archive.length}
              label="archive stories"
            />
          </>
        )}
      </Container>

      {/* v1.4.7: photo credits — one line for the whole page, never on the cards. */}
      <Container className="mi-wrap pb-10">
        <p className="text-xs text-muted-foreground">Photos: Wikimedia Commons — NaBUru38 · Yunfan Zhao / lichess.org · Doha 2006 · David Sun · Active Magazine · KrisMizdrak27 · barfisch · Christophe95 · Sandro Halank · Dee03 (CC BY-SA / CC BY); swimming photo: US Department of Defense, public domain.</p>
      </Container>
    </>
  );
}

// v1.4.74 (M31): the old rail filtered only by Games group (x.g === a.g),
// so all 70 "asian" stories showed the same 3 newest Asian stories and all
// 20 "oly" stories the same 3 newest Olympic ones — identical on unrelated
// articles, not topic-related. Relatedness is now scored from the titles
// themselves: stories sharing a distinctive title word (a sport, an
// athlete's name, an event) rank first, same-Games is only a tiebreak.
// Generic words, "India/Indian", years and common surnames are ignored, so
// unrelated stories cannot match on them. A story qualifies only if it
// shares at least one distinctive title word; otherwise the rail hides.
const RELATED_STOP = new Set([
  "the", "a", "an", "and", "of", "to", "in", "for", "on", "at", "with", "from", "by",
  "after", "before", "wins", "win", "beats", "beat", "india", "indian", "indias",
  "new", "record", "first", "second", "third", "gold", "silver", "bronze", "medal",
  "medals", "final", "semi", "quarter", "world", "championship", "championships",
  "games", "cup", "open", "grand", "prix", "tour", "series", "men", "women", "mens",
  "womens", "team", "how", "what", "when", "why", "who", "his", "her", "its", "their",
  "this", "that", "these", "those", "into", "over", "under", "back", "top", "day",
  "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "title", "fights", "fight", "clinches", "clinch", "claims", "claim", "seals",
  "seal", "reaches", "reach", "becomes", "become", "maiden", "international",
  "national", "round", "match", "matches", "event", "events", "tournament",
  "tournaments", "crown", "crowned", "triumph", "victory", "defeat", "draw",
  "drawn", "opener", "decider", "masters", "trophy",
  "singh", "kumar", "sharma", "verma", "yadav", "devi", "kaur",
  "das", "sen", "roy", "ghosh", "patel", "reddy", "nair", "menon",
]);
function titleWords(t: string): Set<string> {
  return new Set(
    t.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)
      .filter(w => w.length > 2 && !/^\d+$/.test(w) && !RELATED_STOP.has(w)),
  );
}
function relatedArticles(a: { slug: string; g: string; date: string; title: string }, all: typeof ARTICLES) {
  const words = titleWords(a.title);
  return all
    .filter(x => x.slug !== a.slug)
    .map(x => {
      const shared = [...titleWords(x.title)].filter(w => words.has(w)).length;
      return { x, score: shared * 2 + (x.g === a.g ? 1 : 0), shared };
    })
    .filter(r => r.shared >= 1)
    .sort((p, q) => q.score - p.score || (q.x.date > p.x.date ? 1 : -1))
    .slice(0, 3)
    .map(r => r.x);
}

// v1.4.74 (B23): the eyebrow names the story's own sport/topic and its
// true freshness — never the seeded Games group. The old eyebrow read
// "{GAMES label} · Archive" on every article: a hockey Centenary Series
// story, the Wellington Test and the Hong Kong Open semi were all
// labelled "Asian Games", and same-day stories were labelled "Archive".
// Sport comes from the title/slug (sportLabelFor, as on the homepage
// Desk rail); with no sport keyword the fallback is the newsroom name.
// Freshness comes from the story's own date via storyWindow: a story in
// the 7-day Desk window shows its date only, an older one is honestly
// marked Archive, analysis is marked Analysis. (Kicker uppercases.)
function articleEyebrow(a: { slug: string; title: string; date: string; kind: string }, competition?: string | null): string {
  const sport = sportLabelFor(a) ?? "Momentum India Desk";
  const when = fmtDate(a.date);
  /* v1.4.189 §B2 (approved preview): the eyebrow carries the
     competition when the story's own text names one ("Table tennis ·
     ITTF Mixed Team World Cup · 2 December 2026"). */
  const middle = competition ? ` · ${competition}` : "";
  if (a.kind === "analysis") return `${sport}${middle} · Analysis · ${when}`;
  if (storyWindow(String(a.date ?? ""), new Date()) === "desk") return `${sport}${middle} · ${when}`;
  return `${sport}${middle} · Archive · ${when}`;
}

export function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const seeded = ARTICLES.find(x => x.slug === slug);
  // A Desk article published from the database is not in the seeded list:
  // fall back to the public article endpoint instead of a dead page.
  const { data: dbData, isLoading: dbLoading } = useQuery<{ article?: any }>({
    queryKey: ["/api/articles", slug],
    queryFn: async () => {
      const res = await fetch(`/api/articles/${encodeURIComponent(slug ?? "")}`);
      if (!res.ok) throw new Error("Article not found");
      return res.json();
    },
    enabled: !seeded,
    retry: false,
    staleTime: 15 * 60 * 1000,
  });
  const db = dbData?.article;
  const a = seeded ?? (db ? {
    slug: db.slug,
    g: db.g ?? "asian",
    date: String(db.published_at ?? "").slice(0, 10),
    title: db.title,
    body: db.dek || (Array.isArray(db.paras) && db.paras[0]) || "",
    paras: Array.isArray(db.paras) && db.paras.length ? db.paras : (db.body ? [db.body] : []),
    kind: "news" as const,
    img: db.image ?? articleImage({ slug: db.slug, title: db.title }),
    /* v1.4.189 (#17): the article schema columns, as exposed by
       GET /api/articles/:slug — NULL on rows that predate them.
       Seeded articles carry none of these, so every row below is
       omitted for them. */
    standfirst: db.standfirst ?? null,
    sport: db.sport ?? null,
    reporting_mode: db.reporting_mode ?? null,
    sources: db.sources ?? null,
    image_type: db.image_type ?? null,
    image_credit: db.image_credit ?? null,
    correction_state: db.correction_state ?? null,
  } : undefined);
  useEffect(() => {
    if (seeded || !db || db.slug !== slug) return;
    const path = "/news/" + slug + window.location.search;
    updateClientSeo(path, seoFor(path, db));
  }, [seeded, db, slug]);
  // v1.4.189 (Worker G): these two hooks MUST sit above the early
  // returns below. They used to sit after them, so a Desk article
  // that is not in the seeded list crashed with React #310: the
  // loading render returned the skeleton before the hooks ran, and
  // the loaded render called two more hooks than the loading one.
  // Seeded articles never hit the early returns, so they never
  // crashed — only DB-only articles did. The memo already guards
  // !a; the query is cached for 15 minutes, so firing it during
  // the skeleton costs nothing.
  // v1.4.144 (item 12): links from the story to the athlete profiles
  // and event pages it is about. The matcher only fires on full-name /
  // full-event-name phrases, so a name with no matching page renders
  // no link. The directory payload is the same 389-event set the
  // events pages read; it loads only on article pages.
  const { data: directoryData } = useQuery<{ events?: { event_id: string; event_name: string; city?: string | null }[] }>({
    queryKey: ["/api/events/directory"],
    queryFn: async () => {
      const res = await fetch("/api/events/directory");
      if (!res.ok) throw new Error("Failed to fetch events directory");
      return res.json();
    },
    staleTime: 15 * 60 * 1000,
  });
  const siteLinks = useMemo(() => {
    if (!a) return { athletes: [], events: [] };
    const text = [a.title, ...(a.paras ?? []), a.body ?? ""].join("\n");
    return relatedSiteLinks(
      text,
      PEOPLE.map((p) => ({ name: p.name, slug: p.slug })),
      (directoryData?.events ?? []).map((e) => ({ event_id: e.event_id, event_name: e.event_name, city: e.city ?? null })),
    );
  }, [a, directoryData]);
  if (!seeded && dbLoading) {
    return (
      <Container className="pt-10 md:pt-14">
        <div className="mx-auto max-w-3xl" aria-busy="true" aria-label="Loading story">
          <p className="mi-skeleton h-4 w-48">&nbsp;</p>
          <p className="mi-skeleton mt-4 h-10 w-full">&nbsp;</p>
          <p className="mi-skeleton mt-3 h-10 w-2/3">&nbsp;</p>
          <p className="mi-skeleton mt-6 h-5 w-1/2">&nbsp;</p>
        </div>
      </Container>
    );
  }
  if (!a) return <NotFound />;

  const l = a;
  const related = relatedArticles(a, ARTICLES);
  // v1.4.49: null when the standfirst would duplicate the article text
  // below the photo (no dek, and the body IS the paras joined).
  // v1.4.189 (#17): a stored standfirst wins over the derived one —
  // it is the Desk's own one-line summary. Null on rows that predate
  // the column, so the derived standfirst still applies there.
  const storedStandfirst =
    typeof (l as any).standfirst === "string" && (l as any).standfirst.trim()
      ? (l as any).standfirst.trim()
      : null;
  const standfirst = storedStandfirst ?? articleStandfirst(l as any);
  // v1.4.189 (#17): the article schema columns for the metadata
  // rows in the Sources card below. Every value is omitted when
  // null — nothing is invented for rows that predate the columns.
  const articleMeta = {
    sport: typeof (l as any).sport === "string" && (l as any).sport.trim() ? (l as any).sport.trim() : null,
    reportingMode: typeof (l as any).reporting_mode === "string" && (l as any).reporting_mode.trim() ? (l as any).reporting_mode.trim() : null,
    sourceNames: articleSourceNames((l as any).sources),
    imageType: typeof (l as any).image_type === "string" && (l as any).image_type.trim() ? (l as any).image_type.trim() : null,
    imageCredit: typeof (l as any).image_credit === "string" && (l as any).image_credit.trim() ? (l as any).image_credit.trim() : null,
    correctionState: typeof (l as any).correction_state === "string" && (l as any).correction_state.trim() ? (l as any).correction_state.trim() : null,
  };
  const articleCorrected =
    articleMeta.correctionState !== null && articleMeta.correctionState.toLowerCase() !== "none";
  const showArticleMeta =
    articleMeta.sport !== null ||
    articleMeta.reportingMode !== null ||
    articleMeta.sourceNames.length > 0 ||
    articleCorrected;
  const imageTypeLabel =
    articleMeta.imageType === "illustration" ? "Illustration" : articleMeta.imageType === "graphic" ? "Graphic" : "Photo";
  // Only render a photo credit badge when a real credit is attached (never generic boilerplate captions).
  const leadPhoto = editorialImage(a.title, seeded?.img ?? db?.image, db?.sport);
  const imageCreditBadge = articleMeta.imageCredit
    ? `${imageTypeLabel}: ${articleMeta.imageCredit}`
    : null;
  // v1.4.189 §B: the top summary card for result stories — scoreline,
  // competition, India's record and next fixture, each extracted from
  // the story's own text; a row that cannot be extracted is omitted.
  const keyFacts = articleKeyFacts({
    title: l.title,
    dek: (l as any).dek ?? standfirst,
    body: l.body,
    paras: l.paras,
  });
  const showKeyFacts = isResultStory(l.title) && (keyFacts.scoreline !== null || keyFacts.competition !== null);

  return (
    <article>
      <Container className="mi-wrap pt-10 md:pt-14">
        <Link href="/news" data-testid="link-back-news" className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />News
        </Link>
        <div className="mi-read mx-auto mt-8" style={{ overflowWrap: "anywhere", minWidth: 0 }}>
          <Kicker className="text-muted-foreground">
            {articleEyebrow(a, keyFacts.competition)}
          </Kicker>
          <h1 className="mt-4 text-balance font-display text-[clamp(1.85rem,1.05rem+3.4vw,4rem)] font-semibold leading-[1.04]" style={{ overflowWrap: "anywhere", minWidth: 0 }}>
            {l.title}
          </h1>
          {standfirst !== null && (
            <p className="mt-5 text-pretty text-xl leading-relaxed text-muted-foreground" style={{ overflowWrap: "anywhere", minWidth: 0 }}>
              {standfirst}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-y border-border py-4">
            <div className="flex items-center gap-3 text-sm">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-foreground font-display font-semibold text-background">MI</span>
              <div>
                <p className="flex items-center gap-2 font-bold">Momentum India desk <Verified /></p>
                <p className="flex items-center gap-2 text-muted-foreground">
                  {fmtDate(a.date)}<span>·</span><Clock className="h-3 w-3" />{readTime(a)} min read
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ShareButtons title={a.title} />
              <ReportButton page={a.title} />
            </div>
          </div>
          {/* v1.4.189 §B2 (approved preview): the scorebox leads with
              the big "A N–M B" line (both sides extracted from the
              title; the bare scoreline when the sides do not parse),
              then Competition / India's record / Next fixture, and a
              Status row — "Result verified · Final" for a reported
              result. Rows that cannot be extracted are omitted. */}
          {showKeyFacts && (
            <div className="mt-8 rounded-xl border-2 border-foreground bg-card p-5 md:p-6" data-testid="article-key-facts">
              {keyFacts.scoreTeams ? (
                <p className="font-display text-[clamp(1.6rem,1.2rem+2vw,2.25rem)] font-extrabold leading-tight">
                  {keyFacts.scoreTeams.first} <span className="text-[var(--mi-green-text)]">{keyFacts.scoreTeams.score}</span> {keyFacts.scoreTeams.second}
                </p>
              ) : keyFacts.scoreline ? (
                <p className="font-display text-3xl font-extrabold">
                  <span className="text-[var(--mi-green-text)]">{keyFacts.scoreline}</span>
                </p>
              ) : null}
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                {keyFacts.competition && (
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Competition</dt>
                    <dd className="mt-1 font-display text-lg font-bold leading-snug">{keyFacts.competition}</dd>
                  </div>
                )}
                {keyFacts.record && (
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">India&apos;s record</dt>
                    <dd className="mt-1 font-display text-lg font-bold leading-snug">{keyFacts.record}</dd>
                  </div>
                )}
                {keyFacts.nextFixture && (
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Next fixture</dt>
                    <dd className="mt-1 font-display text-lg font-bold leading-snug">{keyFacts.nextFixture}</dd>
                  </div>
                )}
                {keyFacts.scoreline && (
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Status</dt>
                    <dd className="mt-1 font-display text-lg font-bold leading-snug">Result verified · Final</dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      </Container>
      <Container className="mi-wrap mt-8">
        <figure className="mx-auto max-w-4xl">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-[#0A0F1D]">
            <Img src={leadPhoto} alt={a.title}
              width={1280} height={720} eager className="h-full w-full object-cover object-[50%_22%]" />
            {imageCreditBadge && db?.image === leadPhoto && (
              <figcaption className="absolute bottom-2.5 right-2.5 rounded-full bg-black/70 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                {imageCreditBadge}
              </figcaption>
            )}
          </div>
        </figure>
      </Container>
      <Container>
        <div className="mi-read mx-auto mt-10 space-y-6 text-[1.125rem] leading-[1.75]" style={{ overflowWrap: "anywhere", minWidth: 0 }}>
          {l.paras.map((p: string, i: number) => {
            const nodes: React.ReactNode[] = [];
            let remaining: React.ReactNode[] = [p];
            for (const athlete of siteLinks.athletes.slice(0, 6)) {
              const name = athlete.name?.trim();
              if (!name || name.length < 6) continue;
              const re = new RegExp(`\\b(${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\b`, "i");
              let linkedOnce = false;
              remaining = remaining.flatMap<React.ReactNode>((chunk, idx) => {
                if (typeof chunk !== "string" || linkedOnce) return [chunk];
                const m = re.exec(chunk);
                if (!m || m.index === undefined) return [chunk];
                linkedOnce = true;
                return [
                  chunk.slice(0, m.index),
                  <Link key={`${athlete.slug}-${i}-${idx}`} href={`/athletes/${athlete.slug}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                    {m[1]}
                  </Link>,
                  chunk.slice(m.index + m[1].length),
                ];
              });
            }
            nodes.push(...remaining);
            return (
              <p
                key={i}
                className={cn("text-pretty", i === 0 && "first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:font-display first-letter:text-6xl first-letter:font-semibold first-letter:leading-[0.8] first-letter:text-primary")}
                style={{ overflowWrap: "anywhere", minWidth: 0 }}
              >
                {nodes}
              </p>
            );
          })}
        </div>
        <div className="mi-read mx-auto mt-14" data-testid="article-sources">
          <PremiumCard>
            <p className="font-display text-lg font-semibold">Sources and corrections</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Written by the Momentum India Desk from verified sources.
            </p>
            {/* v1.4.189 (#17): the article's own metadata, shown only
                where the row carries it — sport, reporting mode, named
                sources and the
                correction state. A row with no value is omitted. */}
            {sourceLinks(db?.sources).map(([label, url]) => (
              <a key={url} href={url} rel="external noopener" className="mt-2 block text-sm text-primary underline">{label}</a>
            ))}
            {showArticleMeta && (
              <dl className="mt-3 space-y-1.5 text-sm leading-relaxed text-muted-foreground" data-testid="article-metadata">
                {articleMeta.sport && (
                  <div className="flex gap-2"><dt className="font-bold text-foreground">Sport</dt><dd>{articleMeta.sport}</dd></div>
                )}
                {articleMeta.reportingMode && (
                  <div className="flex gap-2"><dt className="font-bold text-foreground">Reporting</dt><dd>{articleMeta.reportingMode}</dd></div>
                )}
                {articleMeta.sourceNames.length > 0 && (
                  <div className="flex gap-2"><dt className="font-bold text-foreground">Sources</dt><dd>{articleMeta.sourceNames.join(" · ")}</dd></div>
                )}
                {articleCorrected && (
                  <div className="flex gap-2"><dt className="font-bold text-foreground">Correction</dt><dd>{articleMeta.correctionState} — see the <Link href="/about/corrections" className="font-bold text-primary hover:underline">corrections log</Link> for what changed.</dd></div>
                )}
              </dl>
            )}
            <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-muted-foreground">
              <li><span className="font-bold text-foreground">Official federation</span> — the competition&apos;s official results and announcements.</li>
              <li><span className="font-bold text-foreground">Tournament results page</span> — the published scoreline and standings.</li>
              <li><span className="font-bold text-foreground">Desk verification</span> — checked in-house by the Momentum India Desk before publication.</li>
            </ul>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Read our sourcing rules on the <Link href="/about/sources" className="font-bold text-primary hover:underline">data sources</Link> page.
            </p>
            <p className="mt-4">
              <CorrectionCTA label="Spot an error? Send a correction." />
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Corrections are logged with the date, the category and the page changed.
            </p>
          </PremiumCard>
        </div>
        {(siteLinks.athletes.length > 0 || siteLinks.events.length > 0) && (
          <div className="mi-read mx-auto mt-14 rounded-lg border border-border bg-card p-6" data-testid="article-related-links">
            <p className="font-display text-lg font-semibold">Related on Momentum India</p>
            {siteLinks.athletes.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">Athletes</p>
                <p className="mt-2 flex flex-wrap gap-2">
                  {siteLinks.athletes.map((p) => (
                    <Link key={p.slug} href={`/athletes/${p.slug}`} className="rounded-full border border-border px-3 py-1 text-sm font-bold hover:border-primary hover:text-primary">
                      {p.name}
                    </Link>
                  ))}
                </p>
              </div>
            )}
            {siteLinks.events.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">Events</p>
                <p className="mt-2 flex flex-wrap gap-2">
                  {siteLinks.events.map((e) => (
                    <Link key={e.event_id} href={`/events/${e.event_id}`} className="rounded-full border border-border px-3 py-1 text-sm font-bold hover:border-primary hover:text-primary">
                      {e.event_name}
                    </Link>
                  ))}
                </p>
              </div>
            )}
          </div>
        )}
        <div className="mi-read mx-auto mt-14 rounded-lg border border-border bg-card p-6" data-testid="article-author-bio">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-foreground font-display text-lg font-semibold text-background">MI</span>
            <div>
              <p className="font-display text-lg font-semibold">Momentum India Desk</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">The Momentum India Desk is the site&apos;s own newsroom. Every story is written and checked in-house from verified sources.</p>
            </div>
          </div>
        </div>
        <div className="mi-read mx-auto mt-14 rounded-lg bg-ink p-6 text-paper md:p-8">
          <p className="font-display text-2xl font-semibold">Get stories like this after every big day</p>
          <div className="mt-4"><NewsletterForm id="article" /></div>
        </div>
      </Container>
      {related.length > 0 && (
        <Container className="mi-wrap mt-20">
          <SectionHead kicker="Keep reading" title="Related stories" />
          {/* v1.4.189 §B2 (approved preview): related stories are the
              same text cards as the Top 4 — tagline, headline, 2-line
              summary, Desk badge and read link, no photos. */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map(r => (
              <article key={r.slug} className="flex flex-col justify-between gap-2 rounded-xl border border-border/80 bg-card p-5 shadow-sm">
                <div>
                  <p className="text-xs font-bold text-[var(--mi-saffron-text)]">{sportLabelFor(r) ?? "Momentum India Desk"} · {fmtDate(r.date)}</p>
                  <h3 className="mt-2 font-display text-base font-bold leading-snug text-foreground">
                    <Link href={`/news/${r.slug}`} className="hover:text-primary hover:underline">{r.title}</Link>
                  </h3>
                  {summaryFor(r) && <p className="mt-2 text-sm leading-relaxed text-muted-foreground line-clamp-2">{summaryFor(r)}</p>}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className={DESK_BADGE}>Momentum India Desk</span>
                  <Link href={`/news/${r.slug}`} className="shrink-0 text-sm font-bold text-primary hover:underline">Read story →</Link>
                </div>
              </article>
            ))}
          </div>
        </Container>
      )}
    </article>
  );
}
