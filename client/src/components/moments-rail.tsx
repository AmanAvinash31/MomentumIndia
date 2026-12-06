import { Link } from "wouter";
import { PlayCircle, Clock3 } from "lucide-react";
import { MOMENTS } from "@/data/rise";
import { WATCH } from "@/data/live";

/* Moments rail on /watch (F1-12, FIFA-10, FIFA-15).
 *
 * Two groups in one rail: what is on now (the broadcast guide entries
 * currently under way) mixed with year-labelled archive moments from the
 * site's own golden-moments record (MOMENTS in client/src/data/rise.ts
 * — year, Games, host city and description, each linking to the
 * moment's own page on this site).
 *
 * DATA RULE — durations: no clip duration exists anywhere in the site's
 * data (no watch entry and no moment carries one; the preview's
 * 6:40 / 2:15 / 3:02 / 4:48 are preview labels, not real data), so
 * every card honestly says "Duration not published" rather than
 * shipping an invented length.
 *
 * DATA RULE — archive moments: only moments the site already records
 * appear. There is no 1983 Kapil Dev moment in the site's data (no
 * record in content.json or MOMENTS), so the preview's 1983 card is
 * NOT shipped. No clip is invented: a moment links to its page on
 * this site, and where the record carries a clip search it is labelled
 * as a search, never as footage we host.
 *
 * FIFA+ shelf: the archive shelf UI below is a format only — a shelf
 * of moments as stories and records on this site. The caveat in the UI
 * says plainly that footage availability depends on rights; nothing
 * here promises footage the site does not host. */
export function MomentsRail() {
  const onNow = WATCH.filter((w) => w.status === "underway");
  return (
    <section aria-label="Moments" data-testid="moments-rail" className="mt-14">
      <h2 className="font-display text-2xl font-semibold md:text-3xl">Moments</h2>
      <p className="mt-1 max-w-2xl text-muted-foreground">
        What is on now, and the moments India still talks about — each one
        a story and a record on this site.
      </p>

      {onNow.length > 0 && (
        <>
          <h3 className="mt-6 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
            On now
          </h3>
          <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {onNow.map((w) => (
              <article
                key={w.comp}
                data-testid={`moment-now-${w.comp.slice(0, 12)}`}
                className="rounded-lg border border-border bg-card p-5"
              >
                <p className="flex items-center gap-2 font-bold">
                  <PlayCircle className="h-4 w-4 text-primary" />
                  {w.comp}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{w.when}</p>
                <p className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-muted px-2 py-0.5 font-bold">
                    {w.comp}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-muted-foreground">
                    <Clock3 className="h-3.5 w-3.5" />
                    Duration not published
                  </span>
                </p>
                {w.href && (
                  <p className="mt-3">
                    <Link
                      href={w.href}
                      className="text-sm font-bold text-primary hover:underline"
                    >
                      Where to watch &rarr;
                    </Link>
                  </p>
                )}
              </article>
            ))}
          </div>
        </>
      )}

      <h3 className="mt-8 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
        From the archive
      </h3>
      <div className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-3 lg:overflow-visible">
        {MOMENTS.map((m) => (
          <article
            key={`${m.y}-${m.t}`}
            data-testid={`moment-archive-${m.y}`}
            className="w-[280px] shrink-0 snap-start rounded-lg border border-border bg-card p-5 sm:w-[320px] lg:w-auto lg:shrink"
          >
            <p className="flex items-center justify-between gap-2">
              <span className="font-display text-3xl font-semibold tnum">{m.y}</span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold">
                {m.games} · {m.where}
              </span>
            </p>
            <h4 className="mt-2 font-display text-xl font-semibold leading-snug">
              {m.t}
            </h4>
            <p className="mt-1 text-sm text-muted-foreground">{m.d}</p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-muted-foreground">
                <Clock3 className="h-3.5 w-3.5" />
                Duration not published
              </span>
            </p>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <Link
                href={m.href}
                className="font-bold text-primary hover:underline"
              >
                Read the story &rarr;
              </Link>
              {m.watch && (
                <a
                  href={m.watch}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-muted-foreground hover:text-primary hover:underline"
                >
                  Search for clips on YouTube
                </a>
              )}
            </p>
          </article>
        ))}
      </div>

      {/* FIFA+ archive shelf, format only: the shelf lists moments as
          stories and records on this site. Footage is a rights question,
          not a promise. */}
      <div className="mt-6 rounded-lg border border-border bg-card p-5">
        <p className="font-bold">The Watch archive</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Historic Indian matches and medal moments, kept as stories and
          records on this site — the video counterpart to Legacy. Whether
          footage of a moment can be shown here depends on who holds the
          rights: we do not host footage we do not have the rights to, and
          we do not promise clips that have not been published.
        </p>
        <p className="mt-3 text-sm">
          <Link href="/legacy" className="font-bold text-primary hover:underline">
            See the full legacy &rarr;
          </Link>
        </p>
      </div>
    </section>
  );
}
