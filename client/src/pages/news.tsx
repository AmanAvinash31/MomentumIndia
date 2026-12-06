import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clock } from "lucide-react";
import { ARTICLES, PEOPLE, articleImage, assignListImages, fmtDate, readTime } from "@/data";
import { Container, Img, Kicker, SectionHead, Tabs, NewsletterForm } from "@/components/site";
import { StoryCard, sportLabelFor } from "./home";
import NotFound from "./not-found";
import { cn } from "@/lib/utils";
import { useFlipList } from "@/lib/motion";
import { ReportButton } from "@/components/action-buttons";
import { ShareButtons } from "@/components/share-buttons";
import { PaginationControl } from "@/components/pagination-control";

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
import { articleStandfirst } from "@/lib/article-standfirst";
import { withSite } from "@/lib/seo";
import { relatedSiteLinks } from "@/lib/related-links";
// v1.4.55: Desk cards are a masonry grid — each card only as tall as
// its own content (no row stretching, no empty gaps), images uncropped,
// reading order preserved (see @/lib/masonry).
import { MasonryGrid } from "@/components/masonry-grid";

export function NewsIndex() {
  const [f, setF] = useState<"all" | "asian" | "cwg" | "oly" | "analysis">("all");
  const [deskPage, setDeskPage] = useState(1);
  const [archivePage, setArchivePage] = useState(1);
  const DESK_PAGE_SIZE = 12;
  const ARCHIVE_PAGE_SIZE = 12;

  // Momentum India Desk: the site's own published articles only.
  // These link internally to /news/<slug>; they never link out.
  const { data: deskData } = useQuery<{ articles?: any[] }>({
    queryKey: ["/api/desk-wire", "news"],
    queryFn: async () => {
      const res = await fetch("/api/desk-wire");
      if (!res.ok) throw new Error("Failed to fetch Desk wire");
      return res.json();
    },
    staleTime: 15 * 60 * 1000,
  });
  const deskArticles = deskData?.articles ?? [];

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
        body: seeded?.body ?? d.excerpt ?? "",
        excerpt: d.excerpt ?? seeded?.body ?? "",
        paras: seeded?.paras ?? [],
        kind: seeded?.kind ?? "news",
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

  // Desk section: news only, last 7 days, newest first, 12 per page.
  const recentNews = useMemo(
    () => merged.filter(a => a.kind === "news" && isRecent(a)),
    [merged, today],
  );
  // Archive: stories aged 8–30 days (news + analysis), merged
  // with the seeded archive, newest first, 12 per page.
  const archive = useMemo(
    () => merged.filter(a => isArchived(a) && (f === "all" || (f === "analysis" ? a.kind === "analysis" : a.g === f && a.kind === "news"))),
    [merged, f, today],
  );

  const deskTotalPages = Math.max(1, Math.ceil(recentNews.length / DESK_PAGE_SIZE));
  const deskPageSafe = Math.min(deskPage, deskTotalPages);
  const paginatedDesk = useMemo(() => {
    const start = (deskPageSafe - 1) * DESK_PAGE_SIZE;
    return recentNews.slice(start, start + DESK_PAGE_SIZE);
  }, [recentNews, deskPageSafe]);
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
  // v1.4.172: URL-sync the archive filter (replaceState — no history
  // spam, mirroring /events): a shared link re-applies the same filter.
  const filterRestoredRef = useRef(false);
  useEffect(() => {
    if (filterRestoredRef.current) return;
    filterRestoredRef.current = true;
    try {
      const raw = new URLSearchParams(window.location.search).get("f");
      if (raw === "asian" || raw === "cwg" || raw === "oly" || raw === "analysis") setF(raw);
    } catch {
      /* unreadable URL — start unfiltered */
    }
  }, []);
  useEffect(() => {
    if (!filterRestoredRef.current) return;
    try {
      const params = new URLSearchParams();
      if (f !== "all") params.set("f", f);
      const qs = params.toString();
      const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", url);
    } catch {
      /* history unavailable — filters still work in-memory */
    }
  }, [f]);
  // v1.4.18: one page of cards never repeats a photo — the guard swaps a
  // repeated image for the first fitting alternate still free.
  const deskImages = useMemo(() => assignListImages(paginatedDesk), [paginatedDesk]);
  const archiveImages = useMemo(() => assignListImages(paginatedArchive), [paginatedArchive]);

  return (
    <>
      <Container className="pt-12 md:pt-16">
        <div>
          <Kicker className="text-gold-ink">Momentum Sports Journalism</Kicker>
          <h1 className="mt-3 font-display text-[clamp(2.4rem,1.2rem+4vw,4.5rem)] font-semibold leading-[0.95]">
            News
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
            Latest from Indian sport.
          </p>
        </div>
      </Container>

      {/* Momentum India Desk — own news only, last 7 days, internal links only. */}
      <Container className="py-6">
        <SectionHead title="From the Momentum India Desk" dek="Latest stories from our newsroom." />
        {recentNews.length === 0 ? (
          <div className="mi-empty">
            <p>No Desk stories in the last 7 days.</p>
            <span className="mi-empty--sub">Older stories are in the archive below.</span>
          </div>
        ) : (
          <>
            <MasonryGrid className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" testId="desk-masonry-grid">
              {paginatedDesk.map((a: any, i: number) => {
                const img = deskImages.get(a.slug) ?? a.img ?? articleImage(a);
                return (
                  <article key={a.slug} className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
                    <div>
                      <div className={`relative ${newsCardAspectClass(img)} w-full overflow-hidden bg-muted`}>
                        {/* v1.4.116: right-sized variants (the cards used to
                            download the full 229 KiB stadium / 129 KiB hockey
                            files for a ~400px frame) + lazy below the fold.
                            The first card is the LCP — it loads eager with
                            high fetch priority. Same photos. */}
                        <img src={img} srcSet={responsiveSrcSet(img)} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px" loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} alt={a.title} className="h-full w-full object-cover" onError={(e) => { const t = e.currentTarget as HTMLImageElement; t.srcset = ""; t.src = "/img/crowd.webp"; }} />
                      </div>
                      <div className="p-5">
                        {/* v1.4.74 (B21): every Desk card shows its publish
                            date — the cards previously showed label + title
                            + excerpt only, while archive cards showed a date. */}
                        <p className="text-xs font-bold text-[var(--mi-saffron-text)]">Momentum India Desk · {fmtDate(a.date)}</p>
                        <h3 className="mt-2 font-display text-base font-bold leading-snug text-foreground">{a.title}</h3>
                        {a.excerpt && <p className="mt-2 text-xs leading-relaxed text-muted-foreground line-clamp-3">{a.excerpt}</p>}
                      </div>
                    </div>
                    <div className="px-5 pb-5">
                      <Link href={`/news/${a.slug}`} className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">Read our story</Link>
                    </div>
                  </article>
                );
              })}
            </MasonryGrid>
            <PaginationControl
              page={deskPageSafe}
              setPage={setDeskPage}
              pageSize={DESK_PAGE_SIZE}
              totalItems={recentNews.length}
              label="Desk stories"
            />
          </>
        )}
      </Container>

      {/* Archive — stories 8–30 days old, merged with the seeded archive, newest first. */}
      <Container className="py-10">
        <SectionHead title="Archive Reports" dek="Stories 8–30 days old, newest first." />
        <Tabs className="mt-8" tabs={[["all", "All"], ["asian", "Asian Games"], ["cwg", "Commonwealth"], ["oly", "Olympics"], ["analysis", "Analysis"]]} value={f} onChange={setF} />
        {archive.length === 0 ? (
          <div className="mi-empty mt-8">
            <p>No stories in this section yet.</p>
            <span className="mi-empty--sub">Try another filter.</span>
          </div>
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
      <Container className="pb-10">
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
function articleEyebrow(a: { slug: string; title: string; date: string; kind: string }): string {
  const sport = sportLabelFor(a) ?? "Momentum India Desk";
  const when = fmtDate(a.date);
  if (a.kind === "analysis") return `${sport} · Analysis · ${when}`;
  if (storyWindow(String(a.date ?? ""), new Date()) === "desk") return `${sport} · ${when}`;
  return `${sport} · Archive · ${when}`;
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
    date: String(db.published_at ?? "").slice(0, 10) || new Date().toISOString().slice(0, 10),
    title: db.title,
    body: db.dek || (Array.isArray(db.paras) && db.paras[0]) || "",
    paras: Array.isArray(db.paras) && db.paras.length ? db.paras : (db.body ? [db.body] : []),
    kind: "news" as const,
    img: db.image ?? articleImage({ slug: db.slug, title: db.title }),
  } : undefined);
  // Real title once the DB article is in (v1.4.141): ScrollTop sets the
  // generic seoFor() title on navigation — "Page not found" for a desk
  // slug, since seoFor only knows code-seeded articles. This refines it
  // with the article's title, mirroring event-detail.tsx.
  useEffect(() => {
    if (!seeded && db) document.title = withSite(db.title);
  }, [seeded, db]);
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
  // v1.4.49: null when the standfirst would duplicate the article text
  // below the photo (no dek, and the body IS the paras joined).
  const standfirst = articleStandfirst(l as any);

  return (
    <article>
      <Container className="pt-10 md:pt-14">
        <Link href="/news" data-testid="link-back-news" className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />News
        </Link>
        <div className="mx-auto mt-8 max-w-3xl" style={{ overflowWrap: "anywhere", minWidth: 0 }}>
          <Kicker className="text-muted-foreground">
            {articleEyebrow(a)}
          </Kicker>
          <h1 className="mt-4 text-balance font-display text-[clamp(2.2rem,1.2rem+3.4vw,4rem)] font-semibold leading-[0.98]" style={{ overflowWrap: "anywhere", minWidth: 0 }}>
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
                <p className="font-bold">Momentum India desk</p>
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
        </div>
      </Container>
      <Container className="mt-10">
        <figure className="mx-auto max-w-5xl">
          <div className="aspect-[16/9] overflow-hidden rounded-lg">
            <Img src={a.img} alt={a.title} eager />
          </div>
          <figcaption className="mt-2 text-xs text-muted-foreground">Archive Photography.</figcaption>
        </figure>
      </Container>
      <Container>
        <div className="mx-auto mt-10 max-w-[68ch] space-y-6 text-[1.125rem] leading-[1.75]" style={{ overflowWrap: "anywhere", minWidth: 0 }}>
          {l.paras.map((p: string, i: number) => (
            <p
              key={i}
              className={cn("text-pretty", i === 0 && "first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:font-display first-letter:text-6xl first-letter:font-semibold first-letter:leading-[0.8] first-letter:text-primary")}
              style={{ overflowWrap: "anywhere", minWidth: 0 }}
            >
              {p}
            </p>
          ))}
        </div>
        {(siteLinks.athletes.length > 0 || siteLinks.events.length > 0) && (
          <div className="mx-auto mt-14 max-w-[68ch] rounded-lg border border-border bg-card p-6" data-testid="article-related-links">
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
        <div className="mx-auto mt-14 max-w-[68ch] rounded-lg border border-border bg-card p-6" data-testid="article-author-bio">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-foreground font-display text-lg font-semibold text-background">MI</span>
            <div>
              <p className="font-display text-lg font-semibold">Momentum India Desk</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">The Momentum India Desk is the site&apos;s own newsroom. Every story is written and checked in-house from verified sources — we publish only what we can verify, and our news never links out to other websites.</p>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-14 max-w-3xl rounded-lg bg-ink p-6 text-paper md:p-8">
          <p className="font-display text-2xl font-semibold">Get stories like this after every big day</p>
          <div className="mt-4"><NewsletterForm id="article" /></div>
        </div>
      </Container>
      {related.length > 0 && (
        <Container className="mt-20">
          <SectionHead kicker="Keep reading" title="Related stories" />
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {related.map(r => (
              <StoryCard key={r.slug} a={r} />
            ))}
          </div>
        </Container>
      )}
    </article>
  );
}
