import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { ArrowRight, CalendarDays, MapPin, Trophy } from "lucide-react";
import { AsianParaResults, type ParaResults } from "../components/asian-para";
import { Container, Img, Kicker } from "../components/site";
import { PEOPLE } from "../data";
import { readSsrData, seoFor } from "../lib/seo";
import { ASIAN_PARA, KHELO_PARA } from "@shared/search-policy";

function findAthleteHref(name: string, providedSlug?: string | null): string | undefined {
  if (providedSlug) return `/athletes/${providedSlug}`;
  const slug = PEOPLE.find((p) => p.name.toLowerCase() === name.toLowerCase())?.slug;
  return slug ? `/athletes/${slug}` : undefined;
}

export default function AsianParaGames() {
  const page = seoFor(ASIAN_PARA);
  const { data } = useQuery<{ active: ParaResults }>({
    queryKey: ["/api/paralympics"],
    initialData: () => {
      const ssr = readSsrData<{ kind: string; results: ParaResults }>();
      return ssr?.kind === "asian-para" ? { active: ssr.results } : undefined;
    },
    staleTime: 60000,
  });

  return (
    <Container className="py-5 sm:py-8 space-y-8" data-testid="asian-para-games-page">
      {/* Mobile-first editorial hero banner matching site theme */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-[#0B1222] p-5 text-white shadow-[0_18px_48px_rgba(0,0,0,0.34)] sm:p-8 lg:p-10">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[4px] bg-gradient-to-r from-[#FF9933] via-white to-[#138808]"
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <Img
            src="/img/real-sheetal-devi.webp"
            alt=""
            eager
            className="h-full w-full object-cover object-center opacity-55"
          />
        </div>
        <div
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-[#060C1A] via-[#060C1A]/85 to-[#060C1A]/50"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-3xl space-y-4">
          <Kicker color="hsl(var(--gold-bright))">5th Asian Para Games · Official Results Archive</Kicker>
          <h1 className="font-display text-2xl font-bold leading-[1.08] tracking-tight text-white sm:text-4xl lg:text-5xl">
            {page.h1}
          </h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-white/85 sm:text-sm">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-amber-300" aria-hidden="true" />
              18–24 October 2026
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Aichi-Nagoya, Japan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Trophy className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              India 4th · 114 Medals
            </span>
          </div>

          <div className="space-y-2 text-[15px] leading-relaxed text-slate-200 sm:text-base">
            {page.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/para"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:brightness-110"
            >
              Para Sports Hub <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={KHELO_PARA}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white/15 px-5 py-2 text-sm font-semibold text-white transition hover:bg-white/25"
            >
              Khelo India Para Games 2026 →
            </Link>
          </div>
        </div>
      </section>

      <AsianParaResults results={data?.active} resolveAthleteHref={findAthleteHref} />

      <p className="text-xs leading-relaxed text-muted-foreground">
        Medal figures reflect verified official records from the 5th Asian Para Games in Aichi-Nagoya, Japan (18–24 October 2026). Para medals are recorded separately from India&apos;s 1,507 Olympic, Asian Games, and Commonwealth Games archive total.
      </p>
    </Container>
  );
}
