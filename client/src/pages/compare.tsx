/**
 * Athlete comparison page (v1.4.185 §3.1).
 *
 * /athletes/compare — pick any two athletes from the merged
 * directory (3,630 athletes and teams) and compare them side by
 * side: sport, Games, and verified medal counts (gold / silver /
 * bronze / total), with a one-line verdict.
 *
 * VERIFIED-ONLY RULE: a medal count is shown only when
 * displayMedals() returns one (a non-zero site career tally, or a
 * roster count with a non-empty medals_source). An athlete with no
 * verified count shows "Count being verified" and the verdict says
 * so plainly — a 0 is never rendered as a verified count (see
 * athletes-all-core.ts).
 *
 * Deep-linkable: /athletes/compare?a=<slug>&b=<slug> preselects
 * both athletes. The verdict highlight uses useChanged (§4.2): the
 * verdict banner flashes when the verdict itself changes. The
 * verdict rule itself is the pure compareVerdict() in
 * @/data/athlete-compare.ts.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { Search, X } from "lucide-react";
import { Container, Kicker, MedalTriplet, SectionHead } from "@/components/site";
import { loadMergedAthletes } from "@/data/athletes-all-loader";
import { displayMedals, type MergedAthlete } from "@/data/athletes-all-core";
import { compareVerdict, medalTotal } from "@/data/athlete-compare";
import { useChanged } from "@/lib/use-changed";
import { cn } from "@/lib/utils";

function Picker({
  label,
  athletes,
  value,
  onPick,
  excludeSlug,
}: {
  label: string;
  athletes: MergedAthlete[];
  value: MergedAthlete | null;
  onPick: (a: MergedAthlete | null) => void;
  excludeSlug: string | null;
}) {
  const [q, setQ] = useState("");
  const suggestions = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (needle.length < 2) return [];
    return athletes
      .filter((a) => a.slug !== excludeSlug && a.name.toLowerCase().includes(needle))
      .slice(0, 8);
  }, [q, athletes, excludeSlug]);
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      {value ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
          <div>
            <Link href={`/athletes/${value.slug}`} className="font-display text-lg font-semibold hover:underline">
              {value.name}
            </Link>
            <p className="text-sm text-muted-foreground">{value.sport || "Sport being verified"}</p>
          </div>
          <button
            type="button"
            aria-label={`Remove ${value.name}`}
            onClick={() => { onPick(null); setQ(""); }}
            className="rounded-full border border-border p-1.5 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Type an athlete's name…"
            aria-label={label}
            className="w-full rounded-xl border border-border bg-card py-3 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
          {suggestions.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-border bg-card shadow-lg">
              {suggestions.map((a) => (
                <li key={a.slug}>
                  <button
                    type="button"
                    onClick={() => { onPick(a); setQ(""); }}
                    className="block w-full px-4 py-2.5 text-left text-sm hover:bg-muted"
                  >
                    <span className="font-medium">{a.name}</span>
                    <span className="text-muted-foreground"> — {a.sport || "Sport being verified"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function StatRow({ label, a, b, highlight }: { label: string; a: React.ReactNode; b: React.ReactNode; highlight?: "a" | "b" | null }) {
  return (
    <div className="grid grid-cols-[1fr_1fr_1fr] items-center gap-2 border-b border-border/60 py-3 text-sm last:border-0">
      <span className={cn("text-right", highlight === "a" && "font-bold text-primary")}>{a}</span>
      <span className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className={cn(highlight === "b" && "font-bold text-primary")}>{b}</span>
    </div>
  );
}

export function AthleteCompare() {
  const [athletes, setAthletes] = useState<MergedAthlete[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [aSlug, setASlug] = useState<string | null>(null);
  const [bSlug, setBSlug] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const params = new URLSearchParams(window.location.search);
    setASlug(params.get("a"));
    setBSlug(params.get("b"));
    loadMergedAthletes()
      .then((rows) => { if (live) setAthletes(rows); })
      .catch(() => { if (live) setLoadError(true); });
    return () => { live = false; };
  }, []);

  const a = useMemo(() => athletes?.find((x) => x.slug === aSlug) ?? null, [athletes, aSlug]);
  const b = useMemo(() => athletes?.find((x) => x.slug === bSlug) ?? null, [athletes, bSlug]);
  const aMedals = a ? displayMedals(a) : null;
  const bMedals = b ? displayMedals(b) : null;
  const verdict = a && b ? compareVerdict({ name: a.name, medals: aMedals }, { name: b.name, medals: bMedals }) : null;
  const verdictChanged = useChanged(verdict);

  const lead = (field: "G" | "S" | "B" | "total"): "a" | "b" | null => {
    if (!aMedals || !bMedals) return null;
    const av = field === "total" ? medalTotal(aMedals) : aMedals[field];
    const bv = field === "total" ? medalTotal(bMedals) : bMedals[field];
    if (av === bv) return null;
    return av > bv ? "a" : "b";
  };

  return (
    <Container className="py-12 md:py-16">
      <Kicker>Head to head</Kicker>
      <h1 className="font-display text-3xl font-bold md:text-4xl">Compare athletes</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Pick any two Indian athletes and compare their verified medal records side by side.
        Only verified counts are shown — where a count is still being verified, the page says so instead of showing a zero.
      </p>

      {loadError ? (
        <p className="mt-8 rounded-xl border border-border bg-card p-6 text-sm">
          The athlete directory failed to load. Check your connection and reload the page.
        </p>
      ) : !athletes ? (
        <p className="mt-8 text-sm text-muted-foreground" role="status">Loading the athlete directory…</p>
      ) : (
        <>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <Picker label="Athlete A" athletes={athletes} value={a} excludeSlug={bSlug} onPick={(x) => setASlug(x?.slug ?? null)} />
            <Picker label="Athlete B" athletes={athletes} value={b} excludeSlug={aSlug} onPick={(x) => setBSlug(x?.slug ?? null)} />
          </div>

          {a && b && (
            <div className="mt-10">
              <div
                data-testid="compare-verdict"
                className={cn(
                  "rounded-xl border border-border bg-card p-5 text-center font-display text-lg font-semibold transition-shadow",
                  verdictChanged && "ring-2 ring-amber-400",
                )}
              >
                {verdict}
              </div>

              <div className="mt-6 rounded-xl border border-border bg-card px-5 py-2">
                <StatRow label="Sport" a={a.sport || "Sport being verified"} b={b.sport || "Sport being verified"} />
                <StatRow label="Games" a={a.games.join(", ") || "—"} b={b.games.join(", ") || "—"} />
                <StatRow
                  label="Gold"
                  a={aMedals ? aMedals.G : "Count being verified"}
                  b={bMedals ? bMedals.G : "Count being verified"}
                  highlight={lead("G")}
                />
                <StatRow
                  label="Silver"
                  a={aMedals ? aMedals.S : "Count being verified"}
                  b={bMedals ? bMedals.S : "Count being verified"}
                  highlight={lead("S")}
                />
                <StatRow
                  label="Bronze"
                  a={aMedals ? aMedals.B : "Count being verified"}
                  b={bMedals ? bMedals.B : "Count being verified"}
                  highlight={lead("B")}
                />
                <StatRow
                  label="Total"
                  a={aMedals ? medalTotal(aMedals) : "Count being verified"}
                  b={bMedals ? medalTotal(bMedals) : "Count being verified"}
                  highlight={lead("total")}
                />
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-6">
                {aMedals && (
                  <div className="text-center">
                    <MedalTriplet g={aMedals.G} s={aMedals.S} b={aMedals.B} />
                    <p className="mt-1 text-sm text-muted-foreground">{a.name}</p>
                  </div>
                )}
                {bMedals && (
                  <div className="text-center">
                    <MedalTriplet g={bMedals.G} s={bMedals.S} b={bMedals.B} />
                    <p className="mt-1 text-sm text-muted-foreground">{b.name}</p>
                  </div>
                )}
              </div>

              <p className="mt-8 text-center text-sm text-muted-foreground">
                <Link href={`/athletes/${a.slug}`} className="underline">Full profile: {a.name}</Link>
                {" · "}
                <Link href={`/athletes/${b.slug}`} className="underline">Full profile: {b.name}</Link>
              </p>
            </div>
          )}

          {(!a || !b) && (
            <p className="mt-8 text-sm text-muted-foreground">Pick two athletes above to see the comparison.</p>
          )}
        </>
      )}

      <div className="mt-12">
        <SectionHead kicker="About the numbers" title="Where the counts come from" />
        <p className="max-w-2xl text-sm text-muted-foreground">
          Medal counts are the site&apos;s verified career tallies where one exists, otherwise the roster&apos;s
          verified count (rows with a published medals_source). Athletes whose counts are still being
          verified show no number at all — the site never publishes an unverified zero as a fact.
        </p>
      </div>
    </Container>
  );
}

export default AthleteCompare;
