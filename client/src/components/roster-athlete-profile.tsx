/**
 * v1.4.124 batch 2 — profile page for roster-only athletes.
 *
 * A deliberately THIN template, separate from the F1-style `AthleteRedesign`
 * (which is only safe for the on-site athletes, whose Person records carry
 * verified career rows, PBs and honours). Roster-only rows have no career
 * record, so the F1 template would render verified-looking 0s — its medal
 * chips, stat strip and results table all read from `personMedals` /
 * `career`, which are empty for a skeleton. This template renders ONLY
 * what the roster verifies:
 *
 * - Name, sports (ALL listed sports, primary first) and Games — always.
 * - Medal record ONLY when `verifiedMedalCount()` is non-null, and only
 *   the non-zero parts of it (a roster profile never renders a zero medal
 *   number anywhere). Known medallists with unverified counts get
 *   "Medal record being verified". Everyone else gets no medal block at
 *   all — never "0 medals".
 * - Games years ONLY where `gamesYears()` returns them; Games with unknown
 *   years show the Games name alone, never a guessed edition.
 * - Senior-team stints verbatim from `senior_teams` (cap years live in
 *   the string); chess GM status with year only where `gm_year` exists.
 * - A photo ONLY where `photo_verified` AND the site library holds a file
 *   for this slug (`personalPhoto`) — never a placeholder portrait, never
 *   another athlete's photo (notably the footballer Manpreet Kaur must
 *   never inherit the athlete Manpreet Kaur's photo).
 * - Thin rows (no verified medals, no years, no photo) carry a
 *   "Details being verified" note and nothing else invented.
 *
 * No countdown, no LA 2028 qualification path, no Follow button and no
 * "similar athletes" rail: none of those can be verified for a roster-only
 * row (most are retired or have no Games record to rank from). No
 * "needs-check" label ever reaches visitors — verification status is data,
 * not display copy.
 *
 * Pure render from props (plain <a> tags, no router, no localStorage), so
 * it renders identically in the app and in `renderToString` unit tests.
 */
import React, { useEffect } from "react";
import {
  allSports,
  primarySport,
  verifiedMedalCount,
  isKnownMedallistWithUnverifiedCounts,
  gamesYears,
  rosterProfileSummary,
  type SportContext,
  type MergedAthlete,
} from "@/data/athletes-all-core";
import { rosterProfileSeo } from "@/lib/seo";
import { personalPhoto } from "@/data";
import { hubSportOf, slugify } from "@shared/events-hubs";

/**
 * v1.4.149 — Games → the site's medals / para page for that Games.
 * Only the five Games labels the roster ever carries, each to an
 * existing page: the three /medals/:games pages, and /para, the para
 * hub (LA 2028 Paralympics countdown + the Asian Para Games medal
 * table), which /paralympics already redirects to. Labels name the
 * destination page, nothing invented.
 */
const GAMES_LINKS: Record<string, { href: string; label: string }> = {
  Olympics: { href: "/medals/olympics", label: "India's Olympic medals" },
  "Asian Games": { href: "/medals/asian-games", label: "India's Asian Games medals" },
  "Commonwealth Games": {
    href: "/medals/commonwealth",
    label: "India's Commonwealth Games medals",
  },
  "Asian Para Games": { href: "/para", label: "Asian Para Games medals" },
  Paralympics: { href: "/para", label: "India's Paralympic medals" },
};

/**
 * v1.4.149 — hub sport slugs with at least one event in the verified
 * directory (566 events, server/data/verified-events-2026.json +
 * verified-events-2027.json, 30 Nov 2026), resolved exactly as the hub
 * does: canonSport() merges, "Kho-Kho" files as "Kho Kho", slugified
 * by the hub's slugify. A sport link renders ONLY when its slug is in
 * this set — a /events/sport/:sport URL with no matching event is a
 * 404 (resolveHubSlugs returns null), so linking it would be a broken
 * link. Pinned by tests/unit/v1-4-149.test.ts, which recomputes the
 * set from the inventory files: a future fold that adds a sport fails
 * the test until this set is refreshed.
 */
export const HUB_SPORT_SLUGS: ReadonlySet<string> = new Set([
  "aquatics",
  "archery",
  "arm-wrestling",
  "athletics",
  "badminton",
  "ball-badminton",
  "baseball",
  "basketball",
  "billiards-and-snooker",
  "bodybuilding",
  "boxing",
  "bridge",
  "canoeing-and-kayak",
  "canoeing-and-kayaking",
  "chess",
  "cricket",
  "cycling",
  "esports",
  "fencing",
  "football",
  "functional-fitness",
  "gatka",
  "gilli-danda",
  "golf",
  "gymnastics",
  "handball",
  "hockey",
  "ice-hockey",
  "indigenous-games",
  "ju-jitsu",
  "judo",
  "kabaddi",
  "kalaripayattu",
  "karate",
  "kho-kho",
  "kickboxing",
  "korfball",
  "mallakhamb",
  "motorsport",
  "muaythai",
  "multi-sport",
  "netball",
  "obstacle-course-racing",
  "open-water-swimming",
  "para-athletics",
  "para-sports",
  "para-swimming",
  "pencak-silat",
  "pickleball",
  "polo",
  "powerlifting",
  "roll-ball",
  "roller-sports",
  "rowing",
  "rugby",
  "running",
  "sailing",
  "sepak-takraw",
  "shooting",
  "skateboarding",
  "soft-tennis",
  "softball",
  "sport-climbing",
  "squash",
  "surfing",
  "swimming",
  "table-tennis",
  "taekwondo",
  "tennis",
  "thang-ta",
  "triathlon",
  "tug-of-war",
  "volleyball",
  "water-polo",
  "weightlifting",
  "wheelchair-rugby",
  "windsurfing",
  "winter-sports",
  "woodball",
  "wrestling",
  "wushu",
  "yoga",
]);

const CONTAINER = "mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-10";

export function RosterAthleteProfile({
  m,
  peers = [],
  sportCtx = null,
}: {
  m: MergedAthlete;
  /** v1.4.182: directory-wide figures for this athlete's sport (sportContext). */
  sportCtx?: SportContext | null;
  /** Same-sport peers, computed by the page from the loaded roster (sameSportPeers). */
  peers?: MergedAthlete[];
}) {
  const r = m.roster!;
  // v1.4.124 batch 3 — tab title / meta for roster profiles. seoFor()
  // only knows the on-site PEOPLE records, so App.tsx leaves these pages
  // titled "Page not found". Once the merged athlete is available, set
  // the title and description (+ og:title, og:description) from the same
  // rosterProfileSeo() the server uses, mirroring App.tsx's setMeta
  // approach (querySelector + setAttribute, create the tag if missing).
  // Rendering is untouched — this effect only writes document metadata.
  useEffect(() => {
    if (!m.roster) return;
    const s = rosterProfileSeo(m.roster, m.sport);
    document.title = s.title;
    const setMeta = (sel: string, attr: string, val: string, create: () => HTMLElement) => {
      let el = document.head.querySelector(sel) as HTMLElement | null;
      if (!el) {
        el = create();
        document.head.appendChild(el);
      }
      el.setAttribute(attr, val);
    };
    setMeta('meta[name="description"]', "content", s.description, () =>
      Object.assign(document.createElement("meta"), { name: "description" }),
    );
    setMeta('meta[property="og:title"]', "content", s.title, () => {
      const el = document.createElement("meta");
      el.setAttribute("property", "og:title");
      return el;
    });
    setMeta('meta[property="og:description"]', "content", s.description, () => {
      const el = document.createElement("meta");
      el.setAttribute("property", "og:description");
      return el;
    });
  }, [m]);
  const sports = allSports(r);
  const primary = primarySport(r);
  const medals = verifiedMedalCount(r);
  const photo = r.photo_verified ? personalPhoto(r.slug) : null;
  const hasYears = r.games.some((g) => gamesYears(r, g).length > 0);
  const thin = !medals && !hasYears && !photo;
  const stints = r.senior_teams
    ? r.senior_teams
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const medalParts: [string, number][] = medals
    ? (
        [
          ["Gold", medals.g],
          ["Silver", medals.s],
          ["Bronze", medals.b],
        ] as [string, number][]
      ).filter(([, n]) => n > 0)
    : [];
  const totalMedals = medals ? medals.g + medals.s + medals.b : 0;

  // v1.4.149 — "More on Momentum India": crawlable links, existing
  // pages only, every target and label from this athlete's own
  // verified roster fields. The sport link renders only when the
  // directory actually holds events in that sport (HUB_SPORT_SLUGS);
  // the sport is resolved through hubSportOf first, exactly as the
  // hub does — "Canoeing" files as "Canoeing & Kayak", "Kho-Kho" as
  // "Kho Kho" — so a roster label that differs from the hub label
  // still lands on the right hub. A Games link only for the five
  // roster Games labels (GAMES_LINKS); the medal-history link only
  // with a verified medal record. Peers arrive as a prop from the page
  // (sameSportPeers) — the component stays pure render from props.
  const hubSport = primary ? hubSportOf(primary) : "";
  const sportHref =
    primary && HUB_SPORT_SLUGS.has(slugify(hubSport))
      ? `/events/sport/${slugify(hubSport)}`
      : null;
  const relatedLinks: { href: string; label: string }[] = [];
  if (sportHref) relatedLinks.push({ href: sportHref, label: `${primary} events` });
  for (const g of r.games) {
    const gl = GAMES_LINKS[g];
    if (gl) relatedLinks.push(gl);
  }
  if (medals) relatedLinks.push({ href: "/medals", label: "India's medal history" });
  const hasRelated = relatedLinks.length > 0 || peers.length > 0;
  const summary = rosterProfileSummary(r, sportCtx);

  return (
    <div data-testid="roster-athlete-profile">
      <div className={CONTAINER + " pt-6 md:pt-8"}>
        <a
          href="/athletes"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground"
        >
          ← All athletes
        </a>
      </div>

      {/* Hero — same dark shell language as the F1 hero, without the
          medal-chip card (a roster skeleton has no verified career
          record for the ID card to show). */}
      <div className={CONTAINER + " pt-4"}>
        <section
          data-testid="roster-athlete-hero"
          aria-label={`${m.name} profile`}
          className="relative overflow-hidden rounded-3xl bg-[#0b1226] text-white"
        >
          <div className={`relative grid gap-0 ${photo ? "lg:grid-cols-[1.25fr_.75fr]" : ""}`}>
            <div className="px-6 py-7 md:px-8">
              <p className="flex items-center gap-2.5 text-[13px] font-bold uppercase tracking-[0.14em] text-[#ffb37f]">
                <span aria-hidden="true" className="inline-block h-[3px] w-7 -skew-x-[18deg] bg-[#ff6712]" />
                India · {primary || "Sport being verified"}
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.5rem,1.2rem+6vw,4.5rem)] font-black uppercase leading-[0.95] tracking-[-0.01em]">
                {m.name}
              </h1>
              {sports.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {sports.map((s) => (
                    <span
                      key={s}
                      className="rounded-full border border-white/30 px-3 py-1 text-xs font-bold"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-sm font-bold text-white/70">Sport being verified</p>
              )}
              {r.games.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {r.games.map((g) => {
                    const years = gamesYears(r, g);
                    return (
                      <span
                        key={g}
                        className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[13px] font-semibold"
                      >
                        {years.length > 0 ? `${g} · ${years.join(", ")}` : g}
                      </span>
                    );
                  })}
                </div>
              )}
              {r.chess_gm && (
                <p className="mt-4 text-sm font-bold text-white/85">
                  Chess Grandmaster{r.gm_year ? ` · ${r.gm_year}` : ""}
                </p>
              )}
            </div>
            {photo && (
              <div className="flex items-stretch p-5 md:p-6">
                <img
                  src={photo}
                  alt={m.name}
                  data-testid="roster-athlete-photo"
                  loading="lazy"
                  className="h-full min-h-[280px] w-full rounded-2xl object-cover"
                />
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Verified medal record — only when verified, only non-zero parts. */}
      {medals && (
        <div className={CONTAINER + " pt-10 md:pt-12"}>
          <section data-testid="roster-profile-medals" aria-label="Medal record">
            <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">
              Verified medal record
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {medalParts.map(([label, n]) => (
                <span
                  key={label}
                  className="rounded-full border border-border bg-card px-4 py-2 text-sm font-bold"
                >
                  {label} {n}
                </span>
              ))}
              <span className="rounded-full bg-[#0b1226] px-4 py-2 text-sm font-bold text-white">
                Total {totalMedals}
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {medalParts.map(([label, n]) => `${n} ${label.toLowerCase()}`).join(" · ")} —{" "}
              {medals.g + medals.s + medals.b} {totalMedals === 1 ? "medal" : "medals"} in total.
              {r.medals_source ? ` ${r.medals_source}.` : ""}
            </p>
          </section>
        </div>
      )}
      {!medals && isKnownMedallistWithUnverifiedCounts(r) && (
        <div className={CONTAINER + " pt-10 md:pt-12"}>
          <p
            data-testid="roster-profile-medals-pending"
            className="rounded-xl border border-border bg-card px-4 py-3 text-sm font-bold text-muted-foreground"
          >
            Medal record being verified
          </p>
        </div>
      )}

      {/* Games represented — years only where sourced. */}
      {r.games.length > 0 && (
        <div className={CONTAINER + " pt-10 md:pt-12"}>
          <section aria-label="Games represented">
            <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">
              Represented India at
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {r.games.map((g) => {
                const years = gamesYears(r, g);
                return (
                  <li
                    key={g}
                    className="rounded-xl border border-border bg-card px-4 py-3 text-sm font-bold"
                  >
                    {g}
                    {years.length > 0 && (
                      <span className="ml-2 font-semibold text-muted-foreground">
                        {years.join(", ")}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}

      {/* Senior national team — stints verbatim, cap years in the string. */}
      {stints.length > 0 && (
        <div className={CONTAINER + " pt-10 md:pt-12"}>
          <section aria-label="Senior national team">
            <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">
              Senior national team
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {stints.map((s) => (
                <li
                  key={s}
                  className="rounded-xl border border-border bg-card px-4 py-3 text-sm font-bold"
                >
                  {s}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* v1.4.182 — "About": prose + Q&A written from this athlete's own
          verified roster fields (and sport-level directory figures),
          so every profile carries real, page-specific text. */}
      <div className={CONTAINER + " pt-10 md:pt-12"}>
        <section data-testid="roster-profile-about" aria-label={`About ${r.name}`}>
          <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">About {r.name}</p>
          <div className="mt-3 max-w-3xl space-y-3 text-[15px] leading-relaxed">
            {summary.paragraphs.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </div>
          <dl className="mt-6 max-w-3xl space-y-4" data-testid="roster-profile-faq">
            {summary.faq.map(([q, a]) => (
              <div key={q}>
                <dt className="text-sm font-bold">{q}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{a}</dd>
              </div>
            ))}
          </dl>
          {r.wikidata_id && (
            <p className="mt-4 text-xs text-muted-foreground">
              Reference:{" "}
              <a href={`https://www.wikidata.org/wiki/${r.wikidata_id}`} rel="noopener" className="underline">
                Wikidata {r.wikidata_id}
              </a>
            </p>
          )}
        </section>
      </div>

      {/* v1.4.149 — "More on Momentum India": related links from this
          athlete's own verified fields, plus same-sport peers from the
          page. Below the existing sections, above the "Details being
          verified" note where present. Renders only when at least one
          link or peer exists — measured over the roster, every profile
          has at least one (see tests/unit/v1-4-149.test.ts). */}
      {hasRelated && (
        <div className={CONTAINER + " pt-10 md:pt-12" + (!thin ? " pb-12 md:pb-16" : "")}>
          <section data-testid="roster-profile-related" aria-label="More on Momentum India">
            <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">
              More on Momentum India
            </p>
            {relatedLinks.length > 0 && (
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {relatedLinks.map((l) => (
                  <li key={l.href + l.label}>
                    <a
                      href={l.href}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-bold hover:border-primary"
                    >
                      {l.label}
                      <span aria-hidden="true">→</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {peers.length > 0 && (
              <>
                <p className="mt-6 text-[13px] font-bold uppercase tracking-[0.12em] text-primary">
                  More {primary} athletes
                </p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {peers.map((p) => (
                    <li key={p.slug}>
                      <a
                        href={`/athletes/${p.slug}`}
                        data-testid={`related-athlete-${p.slug}`}
                        className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 hover:border-primary"
                      >
                        {p.img ? (
                          <span className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-muted">
                            <img
                              src={p.img}
                              alt=""
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          </span>
                        ) : (
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-muted font-display font-semibold">
                            {p.name
                              .split(" ")
                              .map((w) => w[0])
                              .slice(0, 2)
                              .join("")}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold group-hover:text-primary">
                            {p.name}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {primary}
                            {p.games.length > 0 ? ` · ${p.games.join(", ")}` : ""}
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      )}

      {/* Thin rows say so, and nothing else is invented. */}
      {thin && (
        <div className={CONTAINER + " pt-10 pb-12 md:pt-12 md:pb-16"}>
          <p
            data-testid="roster-profile-verifying"
            className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground"
          >
            Details being verified — this profile shows only what has been verified so far.
          </p>
        </div>
      )}
      {!thin && !hasRelated && <div className={CONTAINER + " pb-12 md:pb-16"} />}
    </div>
  );
}
