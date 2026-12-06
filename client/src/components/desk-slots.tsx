import { useMemo } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { ARTICLES } from "@/data";

/* Shared Desk lookup for the FIFA-5 round-up slot and the FIFA-8 tally
   explainer slot. One merged universe, the same rule the News page uses:
   the seeded Desk articles in content.json plus the published rows from
   /api/desk-wire, deduped by slug, newest first. A slot renders only
   when a matching article exists — no article, no slot, never an
   invented one. */

export type DeskArticleRef = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
};

export function useDeskArticles(): DeskArticleRef[] {
  const { data } = useQuery<{ articles?: any[] }>({
    queryKey: ["/api/desk-wire", "desk-slots"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/desk-wire");
      return res.json();
    },
    staleTime: 15 * 60 * 1000,
  });

  return useMemo(() => {
    const bySlug = new Map<string, DeskArticleRef>();
    for (const a of ARTICLES) {
      bySlug.set(a.slug, {
        slug: a.slug,
        title: a.title,
        // Seeded articles carry no dek field in the typed Article shape;
        // the body is the excerpt source (first 200 chars).
        excerpt: ((a as any).dek as string | undefined) ?? a.body.slice(0, 200),
        date: a.date ?? "",
      });
    }
    for (const d of data?.articles ?? []) {
      const seeded = bySlug.get(d.slug);
      bySlug.set(d.slug, {
        slug: d.slug,
        title: d.title,
        excerpt: seeded?.excerpt ?? d.excerpt ?? "",
        date: seeded?.date ?? String(d.published_at ?? "").slice(0, 10),
      });
    }
    return [...bySlug.values()].sort((a, b) => b.date.localeCompare(a.date));
  }, [data]);
}

/* A daily round-up is a Desk article titled as one ("Day 3 round-up").
   The hyphenated form is the match: bare "round" also means a round of
   a tournament ("round two", "Indian Round"), which must not match. */
export const isRoundupTitle = (title: string) => /round-?up/i.test(title ?? "");

/* A tally explainer is a Desk article explaining why a total reads as
   it does ("Why India's Commonwealth total reads 602"). */
export const isTallyExplainerTitle = (title: string) =>
  /tally reads/i.test(title ?? "") ||
  /why\b.{0,80}\b(tally|total|medals?)\b/i.test(title ?? "");

/* "2026-11-22" -> "Sun 22 Nov 2026". Built from the date parts, never
   from a local-time parse, so the heading never shifts a day by
   timezone. date_ist is already an IST calendar date. */
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function formatIstDay(dateIst: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIst);
  if (!m) return dateIst;
  const [, y, mo, d] = m;
  const wd = new Date(Date.UTC(+y, +mo - 1, +d)).getUTCDay();
  return `${DAYS[wd]} ${+d} ${MONS[+mo - 1]} ${y}`;
}

/* One Desk article, linked internally to /news/<slug> only — the
   standing no-external-links rule for news. */
export function DeskArticleCard({
  kicker,
  article,
  dek,
}: {
  kicker: string;
  article: DeskArticleRef;
  dek?: string;
}) {
  return (
    <div className="rounded-2xl border-none bg-[var(--mi-surface-dark)] p-6 shadow-xl shadow-black/5">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-saffron">{kicker}</p>
      <h3 className="mt-2 font-display text-xl font-bold leading-snug text-white">
        <Link href={`/news/${article.slug}`} className="hover:text-primary">
          {article.title}
        </Link>
      </h3>
      {dek && <p className="mt-2 text-sm text-slate-400">{dek}</p>}
      {article.excerpt && (
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-400">{article.excerpt}</p>
      )}
      <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
        {article.date && <span className="text-slate-400">{formatIstDay(article.date)}</span>}
        <Link href={`/news/${article.slug}`} className="text-orange-400 hover:underline">
          Read the story →
        </Link>
      </p>
    </div>
  );
}
