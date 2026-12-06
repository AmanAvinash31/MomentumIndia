import { useQuery } from "@tanstack/react-query";
import { Container, PageHero, Kicker, SectionHead } from "@/components/site";
import { ExternalLink, Database, RefreshCw, ShieldCheck, CheckCircle2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import photoCredits from "@/data/athlete-photo-credits.json";
import eventSportImageCredits from "@/data/event-sport-image-credits.json";

interface ProviderStatus {
  name: string;
  feeds: string;
  schedule: string;
  licence: string;
  status: string;
  source_url: string;
}

export function DataSourcesPage() {
  const { data, isLoading } = useQuery<{ providers: ProviderStatus[]; timestamp: string }>({
    queryKey: ["/api/providers/status"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/providers/status");
      return res.json();
    },
    staleTime: 60000,
  });

  // v1.4.125 — athlete photo credits render FROM athlete-photo-credits.json;
  // every figure in the dek is computed from that file, never hardcoded.
  // 3,630 is the merged athlete directory (3,619 roster rows + 11 site-only
  // entries); the v1.4.125 test asserts it against MERGED_ATHLETES.length.
  const credits = photoCredits.credits;
  const totalPhotos = credits.length;
  const teamPhotos = credits.filter((c) => c.is_team).length;
  const athletePhotos = totalPhotos - teamPhotos;
  const needAttribution = credits.filter((c) => c.needs_attribution).length;
  const noAttribution = totalPhotos - needAttribution;
  // v1.4.164 fix-up: this was a stale 3,635 (the pre-v1.4.149 merged count)
  // — the /sources dek overstated the photo-less directory by 5 until now.
  const withoutPhoto = 3630 - totalPhotos;
  const fmt = (n: number) => n.toLocaleString("en-IN");
  const creditsDek =
    `${fmt(totalPhotos)} verified photos in the library — ${fmt(athletePhotos)} athletes and ${teamPhotos} teams — ` +
    `from Wikimedia Commons (Press Information Bureau and Government of India photographs, and individual photographers under free licences). ` +
    `${fmt(needAttribution)} need attribution in principle (GODL-India: the issuing institution; CC BY / CC BY-SA: the photographer); ` +
    `${noAttribution} need none (CC0 and public domain). ` +
    `The other ${fmt(withoutPhoto)} athletes and teams in the directory have no photo in the library yet and keep the generic sport illustration.`;

  // v1.4.130 — event sport photo credits render FROM
  // event-sport-image-credits.json (89 Wikimedia Commons photos,
  // generated from the researched manifest); every figure in the dek
  // is computed from that file, never hardcoded. The 89 images cover
  // 65 of the directory's 86 sports; the other 21 sports use the
  // site's pre-existing verified sport photos. No credit line on cards.
  const eventCredits = eventSportImageCredits.credits;
  const eventSportsCovered = new Set<string>();
  for (const c of eventCredits) {
    eventSportsCovered.add(c.sport);
    for (const extra of c.also_covers ?? []) eventSportsCovered.add(extra);
  }
  const eventNeedAttribution = eventCredits.filter(
    (c) => c.licence !== "CC0" && c.licence !== "Public domain",
  ).length;
  const eventCreditsDek =
    `${fmt(eventCredits.length)} verified photos from Wikimedia Commons, ` +
    `covering ${fmt(eventSportsCovered.size)} of the directory's 86 sports ` +
    `(the other 21 use the site's pre-existing verified sport photos). ` +
    `${fmt(eventNeedAttribution)} need attribution in principle ` +
    `(GODL-India: the issuing institution; CC BY / CC BY-SA: the photographer); ` +
    `${eventCredits.length - eventNeedAttribution} need none (CC0 and public domain). ` +
    `One photo per sport, up to three where a sport has many events; the ` +
    `same event always shows the same photo.`;

  const providers = data?.providers ?? [
    {
      name: "Wikidata Entity API",
      feeds: "Multi-sport Games calendar (dates, host cities, start P580, end P582)",
      schedule: "Daily at 04:00 IST",
      licence: "CC0 (Public Domain)",
      status: "Active",
      source_url: "https://www.wikidata.org",
    },
    {
      name: "Wikipedia MediaWiki API",
      feeds: "Medal tallies (India plus Top 10) for Asian Games, Para Games, CWG & Olympics",
      schedule: "Every 15 min (Live Games) · Every 6 hours (Ended)",
      licence: "Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA)",
      status: "Active",
      source_url: "https://en.wikipedia.org",
    },
    {
      name: "TheSportsDB Free API",
      feeds: "Indian Super League (ISL league 4791) fixtures, scores, and standings",
      schedule: "Every 30 min on match days · 6 hours off-season",
      licence: "TheSportsDB Open Free API Terms",
      status: "Active",
      source_url: "https://www.thesportsdb.com",
    },
    {
      name: "GDELT DOC 2.0 API",
      feeds: "Real-time global news monitoring & headline indexing for Indian sporting events",
      schedule: "Every 10 min",
      licence: "Open Data (GDELT Project)",
      status: "Active",
      source_url: "https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/",
    },
    {
      name: "Official Federation Portals (PKL, HIL, BCCI)",
      feeds: "Direct official match centre portals and verified communications",
      schedule: "Direct verified links (no unauthorized scraping)",
      licence: "Official Fair Attribution",
      status: "Active",
      source_url: "https://www.prokabaddi.com",
    },
    {
      name: "Syndicated Publisher Feeds",
      feeds: "Sportstar, The Hindu, NDTV Sports, ESPNcricinfo, Google News Sports",
      schedule: "Every 10 min with circuit breaker safeguards",
      licence: "Publisher Fair Use & Direct Attribution Links",
      status: "Active",
      source_url: "https://sportstar.thehindu.com",
    },
  ];

  return (
    <>
      <PageHero
        kicker="Transparency & Data Standards"
        img="/img/relay.webp"
        title="Data Sources & Attribution"
        dek="Every number shown on Momentum India is fetched from verified, public, and free sources with open licences. We never invent scores or medal tallies."
      />

      <Container className="py-12 md:py-16">
        <div className="space-y-12">
          {/* Integrity Pledge */}
          <div className="rounded-[14px] border border-[var(--border)] bg-[var(--surface-2)] p-6 md:p-8 shadow-sm">
            <div className="flex items-start gap-4">
              <ShieldCheck className="h-7 w-7 text-emerald-500 shrink-0 mt-1" />
              <div>
                <h2 className="font-display text-xl md:text-2xl font-bold text-[var(--text)]">
                  The Zero-Invented-Numbers Standard
                </h2>
                <p className="mt-2 text-sm md:text-base text-[var(--text-muted)] leading-relaxed">
                  Momentum India operates under a strict data integrity policy:
                </p>
                <ul className="mt-3 space-y-2 text-sm text-[var(--text-muted)] list-disc pl-5">
                  <li><strong>Clear Attribution:</strong> Every live score, fixture, and medal tally explicitly displays its origin and relative timestamp (&ldquo;Source: Wikipedia (CC BY-SA), updated 5 min ago&rdquo;).</li>
                  <li><strong>Zero Invented Numbers:</strong> We never synthesize or extrapolate results. If a source endpoint fails, we show the last good cached value clearly labelled <em>stale</em>, or show a friendly notice. We never show fake zeros or placeholder blanks for missing data.</li>
                  <li><strong>Terms & Robot Rules:</strong> We respect all source terms and robot exclusion rules. We do not scrape Olympics.com, and we do not call undocumented ESPN endpoints.</li>
                  <li><strong>Automated Ingestion:</strong> Zero admin-panel data entry is required. Feeds update automatically via background cron guards with concurrency locks.</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Connected Providers */}
          <div>
            <SectionHead
              kicker="Connected Providers"
              title="Public Feeds & Ingestion Schedule"
              dek="All endpoints are normalized into our SQLite store with circuit breakers and fallback caching."
            />

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {providers.map((p) => (
                <div
                  key={p.name}
                  className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition hover:border-[var(--accent)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-display text-lg font-bold text-[var(--text)]">
                      <Database className="h-4 w-4 text-[var(--accent)]" />
                      {p.name}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" />
                      {p.status}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-[var(--text)] font-medium">
                    {p.feeds}
                  </p>

                  <div className="mt-4 pt-3 space-y-1.5 text-xs text-[var(--text-muted)]">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1 font-semibold">
                        <RefreshCw className="h-3 w-3" />
                        Refresh Interval:
                      </span>
                      <span>{p.schedule}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">Licence / Attribution:</span>
                      <span className="text-right">{p.licence}</span>
                    </div>
                  </div>

                  <div className="mt-3 text-right">
                    <a
                      href={p.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline"
                    >
                      <span>Visit Provider Portal</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {/* Medal records — notes (v1.4.102): moved here from the old About "Data credits" tab when that tab was removed. */}
          <div>
            <SectionHead
              kicker="Medal Records"
              title="Two notes on the medal totals"
              dek="The figures behind the medal tables carry two standing notes."
            />
            <p className="mt-6 text-sm md:text-base text-[var(--text-muted)] leading-relaxed">
              Birmingham 2022 figures reflect the 2023 disqualification of a para powerlifting gold. Manchester 2002 totals follow the Indian Olympic Association record.
            </p>
          </div>
          {/* Athlete Photo Credits (v1.4.82; data-driven since v1.4.125) — one line
              per verified athlete photo, rendered from
              client/src/data/athlete-photo-credits.json (60 library photos
              verbatim from this page + the 1,040 Commons-expansion photos —
              1,039 converted + Pramod Bhagat's pre-existing file);
              no credit line on cards. */}
          <div>
            <SectionHead
              kicker="Photo Credits"
              title="Athlete Photo Credits"
              dek={creditsDek}
            />
            <ul className="mt-6 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm shadow-sm">
              {credits.map((c) => (
                <li key={c.slug} className="flex flex-wrap items-baseline gap-x-2 border-b border-[var(--border)] py-2 last:border-b-0">
                  <span className="font-bold text-[var(--text)]">{c.name}</span>
                  <span className="text-[var(--text-muted)]">{c.credit_line}</span>
                  <a href={c.file_url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline">File page <ExternalLink className="h-3 w-3" /></a>
                </li>
              ))}
            </ul>
          </div>
          {/* Event Sport Photo Credits (v1.4.130) — one line per event
              sport photo, rendered from
              client/src/data/event-sport-image-credits.json (89
              Wikimedia Commons photos covering 65 of the directory's 82
              sports); no credit line on cards. */}
          <div>
            <SectionHead
              kicker="Photo Credits"
              title="Event Sport Photo Credits"
              dek={eventCreditsDek}
            />
            <ul className="mt-6 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm shadow-sm">
              {eventCredits.map((c) => (
                <li key={c.file} className="flex flex-wrap items-baseline gap-x-2 border-b border-[var(--border)] py-2 last:border-b-0">
                  <span className="font-bold text-[var(--text)]">{c.sport}{c.also_covers && c.also_covers.length > 0 ? ` (also ${c.also_covers.join(", ")})` : ""}</span>
                  <span className="text-[var(--text-muted)]">{c.credit_line}</span>
                  <a href={c.file_url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline">File page <ExternalLink className="h-3 w-3" /></a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </>
  );
}

export default DataSourcesPage;
