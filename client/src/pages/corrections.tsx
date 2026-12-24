/**
 * Public corrections log (v1.4.185 §3.5 / B10).
 *
 * /about/corrections — every correction the Desk has published,
 * from GET /api/corrections: what was wrong, what it now says, and
 * when it was fixed. Only resolved reports are listed, and never
 * the reporter's email (the API enforces both). The page also links
 * to the corrections form (POST /api/corrections) and to the
 * editorial standards page.
 */
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Container, Kicker, SectionHead } from "@/components/site";
import { formatIstDate } from "@shared/time-ist";

interface PublicCorrection {
  id: number;
  page: string;
  detail: string;
  source: string | null;
  status: string;
  created: string;
}

export function CorrectionsPage() {
  const [items, setItems] = useState<PublicCorrection[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/corrections")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => { if (live) setItems(j.corrections ?? []); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);

  return (
    <Container className="py-12 md:py-16">
      <Kicker>About</Kicker>
      <h1 className="font-display text-3xl font-bold md:text-4xl">Corrections log</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        When we get something wrong, we fix it and say so here: what was wrong, what it now says,
        and when it was fixed. Corrections are published only after a Desk editor has verified the fix.
      </p>
      <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
        Spotted an error? <Link href="/about/standards" className="underline">Report it on the standards page</Link> —
        tell us the page and what is wrong, and the Desk will check it.
      </p>

      {failed ? (
        <p className="mt-8 rounded-xl border border-border bg-card p-6 text-sm">
          The corrections log failed to load. Try reloading the page.
        </p>
      ) : items === null ? (
        <p className="mt-8 text-sm text-muted-foreground" role="status">Loading the corrections log…</p>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-xl border border-border bg-card p-6">
          <SectionHead kicker="Log" title="No corrections published yet" />
          <p className="text-sm text-muted-foreground">
            No resolved corrections have been published. That does not mean the site is error-free —
            it means no reported error has been verified and fixed yet. Reports are reviewed by the
            Desk in the admin panel and published here once resolved.
          </p>
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {items.map((c) => (
            <li key={c.id} data-testid={`correction-${c.id}`} className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {c.page} · Fixed {formatIstDate(c.created) || c.created}
              </p>
              <p className="mt-2 text-sm leading-relaxed">{c.detail}</p>
              {c.source && <p className="mt-2 text-xs text-muted-foreground">Source: {c.source}</p>}
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}

export default CorrectionsPage;
