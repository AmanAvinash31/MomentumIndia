import { useState } from "react";
import { Link } from "wouter";
import { ATHLETE_EXTRAS } from "@/data/athlete-profile-extras";
import { personMedals, personalPhoto, type Person } from "@/data";
import { Img, MedalTriplet } from "@/components/site";
import { cn } from "@/lib/utils";

/**
 * Top N champions by career medals (then gold, then name), among the
 * profiled champions — the ones with verified extras (a PB and a key
 * stat to show on the back of the card). Pure, so the Spotlight can
 * never pick a lesser medallist. The profiled set's top six are the
 * six the brief names: Sindhu, Bajrang, Manu, Mirabai, Neeraj, Lovlina.
 * Career medals are the profile-scope tally (Olympics, Asian Games,
 * Commonwealth Games and World Championships, including team events) —
 * the same figure each profile shows — not the 1,507 three-Games total.
 */
export function topSpotlight(people: Person[], n = 6) {
  return people
    .filter((p) => ATHLETE_EXTRAS[p.slug])
    .map((p) => ({ p, m: personMedals(p) }))
    .filter(({ m }) => m.G + m.S + m.B > 0)
    .sort(
      (a, b) =>
        b.m.G + b.m.S + b.m.B - (a.m.G + a.m.S + a.m.B) ||
        b.m.G - a.m.G ||
        a.p.name.localeCompare(b.p.name),
    )
    .slice(0, n)
    .map(({ p }) => p);
}

function SpotlightCard({ p }: { p: Person }) {
  const [flipped, setFlipped] = useState(false);
  const m = personMedals(p);
  const photo = personalPhoto(p.slug);
  const ex = ATHLETE_EXTRAS[p.slug];
  const total = m.G + m.S + m.B;
  return (
    <article data-testid={`spotlight-card-${p.slug}`} className={cn("spotlight-card", flipped && "flipped")}>
      <div className="spotlight-inner">
        {/* Front: photo, name, sport, medal triplet. */}
        <div className="spotlight-face spotlight-front">
          <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-ink">
            <Img
              src={p.img}
              alt={photo ? p.name : `Illustrative ${p.sport} photography`}
              fit={photo ? "contain" : "cover"}
              className="transition-transform duration-1000 group-hover:scale-105"
            />
            <div className="scrim-b absolute inset-0" />
            <div className="absolute inset-x-0 bottom-0 p-4 text-paper">
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-saffron">{p.sport}</p>
              <p className="mt-1 font-display text-xl font-semibold leading-tight">{p.name}</p>
              <MedalTriplet g={m.G} s={m.S} b={m.B} size="sm" className="mt-2 gap-3" />
            </div>
          </div>
          <button
            onClick={() => setFlipped(true)}
            aria-label={`Flip ${p.name}'s card to see the detail`}
            data-testid={`spotlight-flip-${p.slug}`}
            className="mi-btn mi-btn--outline mt-3 w-full"
          >
            Details
          </button>
        </div>
        {/* Back: medal record, key stat, PB, profile link. No sparkline —
            no per-athlete time-series exists; nothing is invented. Age is
            shown only where the verified extras carry it (Manu Bhaker's
            "22 — Age at Paris double"); no other athlete has a verified
            age in the site's data, so no age appears for them. */}
        <div className="spotlight-face spotlight-back">
          <div className="flex h-full flex-col overflow-y-auto rounded-lg bg-ink p-4 text-paper">
            <p className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-saffron">{p.sport}</p>
            <p className="mt-1 font-display text-xl font-semibold leading-tight">{p.name}</p>
            <p className="mt-3 text-xs font-bold uppercase tracking-[0.12em] text-paper/60">
              Career medals · {total}
            </p>
            <MedalTriplet g={m.G} s={m.S} b={m.B} size="sm" className="mt-1 gap-3" />
            {ex?.pbStat && (
              <p className="mt-3">
                <span className="font-display text-2xl font-semibold tnum">{ex.pbStat[0]}</span>
                <span className="ml-2 text-sm text-paper/75">{ex.pbStat[1]}</span>
              </p>
            )}
            {ex?.pb && (
              <p className="mt-2 text-sm text-paper/85">
                <span className="font-bold">{ex.pb.label}:</span> {ex.pb.value}
                {ex.pb.note ? <span className="block text-xs text-paper/60">{ex.pb.note}</span> : null}
              </p>
            )}
            <div className="mt-auto flex gap-2 pt-4">
              <Link
                href={`/athletes/${p.slug}`}
                data-testid={`spotlight-profile-${p.slug}`}
                className="mi-btn mi-btn--primary flex-1 text-center"
              >
                View profile
              </Link>
              <button
                onClick={() => setFlipped(false)}
                aria-label={`Flip ${p.name}'s card back`}
                data-testid={`spotlight-back-${p.slug}`}
                className="mi-btn mi-btn--outline"
              >
                Back
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function AthleteSpotlight({ people }: { people: Person[] }) {
  const top = topSpotlight(people, 6);
  if (top.length === 0) return null;
  return (
    <section data-testid="athlete-spotlight" aria-labelledby="spotlight-h" className="mt-10">
      <h2 id="spotlight-h" className="font-display text-2xl font-semibold">
        Flip a champion
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        The six biggest career medal hauls in the directory. Hover — or tap — a card to flip it and see the detail. Photos are the verified athlete photos; an athlete without one keeps the tinted backdrop.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        {top.map((p) => (
          <SpotlightCard key={p.slug} p={p} />
        ))}
      </div>
    </section>
  );
}
