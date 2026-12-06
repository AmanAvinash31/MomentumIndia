/**
 * Event detail page — the approved event-page redesign (v1.4.85), ported
 * as a general template over the verified 389-event directory.
 *
 * Layout (the preview, side-by-side verified):
 *   Hero     — full-bleed band in the sport's colour (sampled from the
 *              preview: Athletics #eb600f→#ff9832, Cricket #15803d→
 *              #16a34a) with a tricolour stripe, kicker "SPORT · LEVEL",
 *              title, date pill, countdown chip ("28 days to go" /
 *              "Ended 28 Oct 2026"), status + verification pills, city.
 *   Main     — About (the record's own description), Verified result
 *              (only where the Match Centre feed holds one, via the same
 *              matcher as the directory cards), Timeline (verified
 *              dates only), Good to know (verified facts only), one
 *              "Still to be announced" / "Not published" strip, Related
 *              events (B17 scoring, unchanged).
 *   Rail     — sticky Key facts (every populated field), Entry (fee,
 *              deadline, Register = official registration URL only,
 *              Official site when there is no registration page),
 *              Follow this event (counters start at 0).
 *   At 390px the rail stacks below the main column.
 *
 * What the old FIFA-skeleton page had, and where it lives now:
 *   Start / Venue / Draw / Where to watch / Details → the timeline,
 *   the rail and the one TBA strip. The broadcaster is still named
 *   ONLY if published in the event data — the directory has no
 *   broadcaster field, so it sits in the strip as an unpublished item,
 *   never invented and never a league broadcaster.
 *
 * Deliberately NOT ported from the preview (preview-only annotations,
 * not page copy — the preview's own footer says slots marked for fresh
 * research need that research before they can appear on the live site):
 *   - the dashed research-slot boxes ("Past winners", "Course records",
 *     "Full match-by-match scorecard");
 *   - the commentary sentences inside the preview's own cards ("Even at
 *     its thinnest, the record still carries…", "One strip carries
 *     everything outstanding…", "The series is over, so unpublished
 *     details sit in one compact line…", "Follow-lane events show the
 *     Follow counter only…").
 *   - the timeline's hand-shortened result sub-labels: the port shows
 *     feed headlines verbatim instead.
 * Data comes from the event record, the directory row or the feed —
 * nothing invented. Only Syed Modi (v-272) has a published start time
 * (09:00 IST); every other event stays "Not published" until its time
 * is published.
 */
import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "wouter";
import { ExternalLink } from "lucide-react";
import { Container } from "@/components/site";
import type { DirectoryPageEvent, SportingEvent } from "@/components/events/events-types";
import { EventCounters } from "@/components/events/event-counters";
import { eventDateLine, formatEventDateBadge } from "@/components/events/events-directory";
import { useEventResult } from "@/components/events/event-results";
import { SEEDED_REGISTER_URLS, isTentative, todayIstIso, eventMetaTitle, eventMetaDescription } from "@shared/events-directory";
import { slugify, hubSportOf } from "@shared/events-hubs";
import { eventFaqsFor } from "@shared/event-faqs";
import {
  VERIFIED_EVENT_EXTRAS,
  buildTimeline,
  countdownChip,
  daysBetween,
  entryDeadline,
  goodToKnowBullets,
  heroDateLabel,
  keyFactsRows,
  placeLabel,
  sportHeroColor,
  statusLabel,
  tbaStrip,
  type TimelineEntry,
} from "@/components/events/event-detail-helpers";

// Published start times verified outside the directory (the directory
// carries dates only): Syed Modi (v-272) opens 9:00 AM IST per the
// published schedule — the same time the homepage countdown uses.
// Every other event stays "Not published" until its time is published;
// never invent a time for an event without a published source.
const PUBLISHED_START_TIMES_IST: Record<string, string> = { "v-272": "09:00" };

const TRICOLOUR_BAR =
  "linear-gradient(90deg, #FF9933 0%, #FF9933 36%, #F7F7F2 36%, #F7F7F2 64%, #138808 64%, #138808 100%)";

export function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const [ev, setEv] = useState<SportingEvent | null>(null);
  const [missing, setMissing] = useState(false);
  const [directory, setDirectory] = useState<DirectoryPageEvent[]>([]);
  const today = useMemo(() => todayIstIso(), []);
  useEffect(() => {
    fetch(`/api/events/${encodeURIComponent(id ?? "")}`)
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then((d: SportingEvent) => {
        setEv(d);
        // v1.4.144: re-apply the event's own meta once the record
        // loads — ScrollTop stamps seoFor's generic /events/:id
        // fallback over the served meta on every route change, so
        // without this the rendered DOM's description reads as the
        // generic text even though the shell served the TBA copy.
        document.title = eventMetaTitle(d as never);
        const desc = eventMetaDescription(d as never);
        const setMeta = (sel: string, val: string) => {
          const el = document.head.querySelector(sel);
          if (el) el.setAttribute("content", val);
        };
        setMeta('meta[name="description"]', desc);
        setMeta('meta[property="og:description"]', desc);
        setMeta('meta[name="twitter:description"]', desc);
        setMeta('meta[property="og:title"]', eventMetaTitle(d as never));
        setMeta('meta[name="twitter:title"]', eventMetaTitle(d as never));
      })
      .catch(() => setMissing(true));
    // Same payload as the directory/hubs: carries the effective
    // registration deadline, the computed register_url, the lane and
    // the rows the related-events section is drawn from.
    fetch("/api/events/directory")
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then((d: { events: DirectoryPageEvent[] }) => setDirectory(d.events ?? []))
      .catch(() => {});
  }, [id]);
  // Directory row for this event (effective deadline, register_url, lane,
  // live status) — the single-event endpoint returns the raw row.
  const dirRow = useMemo(() => directory.find((d) => d.event_id === ev?.event_id), [directory, ev]);
  // F1-3/F1-4: the verified result for this event, from the Match Centre
  // feed (sport + event-name keyword + date window, completed events
  // only). Empty when no verified result exists — no result section then.
  const results = useEventResult(ev, today);

  // B17: related events, scored — same sport 3, same state 2, same
  // start month 1 — soonest first, never this event itself.
  const related = useMemo(() => {
    if (!ev) return [];
    // v1.4.161: a dateless row has no month ("" matches nothing).
    const monthOf = (s: string | null | undefined) => (s ?? "").slice(0, 7);
    return directory
      .filter((d) => d.event_id !== ev.event_id)
      .map((d) => ({
        ev: d,
        score:
          (d.sport === ev.sport ? 3 : 0) +
          (d.state_or_union_territory === ev.state_or_union_territory ? 2 : 0) +
          (monthOf(d.start_date) === monthOf(ev.start_date) ? 1 : 0),
      }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score || (a.ev.start_date ?? "").localeCompare(b.ev.start_date ?? ""))
      .slice(0, 6)
      .map((r) => r.ev);
  }, [directory, ev]);

  if (missing) return (
    <Container className="py-12">
      <div className="mi-empty">
        <p>Event not found</p>
        <span className="mi-empty--sub">No event with that id is in the 2026–27 directory.</span>
      </div>
      <Link href="/events" className="mi-btn mi-btn--outline mt-4">Back to all events</Link>
    </Container>
  );
  if (!ev) return (
    <Container className="py-12 md:py-14">
      <p className="mi-skeleton h-8 w-2/3">&nbsp;</p>
      <p className="mi-skeleton mt-3 h-5 w-1/2">&nbsp;</p>
      <p className="mi-skeleton mt-6 h-40 w-full">&nbsp;</p>
      <p className="mt-3 text-sm text-[var(--mi-muted)]">Loading event…</p>
    </Container>
  );

  const [heroFrom, heroTo] = sportHeroColor(ev.sport);
  const chip = countdownChip(ev, today);
  const status = statusLabel(ev, dirRow ?? null, today);
  const lane = dirRow?.lane ?? (ev.follow_or_participate === "participate" || ev.follow_or_participate === "both" ? "participate" : "follow");
  const isFollowOnly = lane === "follow";
  const extra = VERIFIED_EVENT_EXTRAS[ev.event_id];
  // v1.4.144 (item 10): per-event FAQs + related links, only where the
  // verified record supports real answers (shared/event-faqs.ts).
  const faqs = eventFaqsFor(ev.event_id);
  const cityLink = ev.city && ev.city !== "Multiple" && ev.city !== "TBC" ? `/events/city/${slugify(ev.city)}` : null;
  const timeline = buildTimeline(ev, dirRow ?? null, results, today);
  const bullets = goodToKnowBullets(ev);
  // Dates row carries the shared Tentative marker (v1.4.26): the helper
  // builds the window, the page appends the marker — the same pattern
  // home.tsx uses for its On-now rows.
  const facts = keyFactsRows(ev, dirRow ?? null, today).map((f) =>
    f.label === "Dates" ? { ...f, value: `${f.value ?? ""}${isTentative(ev) ? " (Tentative)" : ""}` } : f,
  );
  const heroPlace = placeLabel(ev.city, ev.state_or_union_territory, ev.country, "");
  const strip = tbaStrip(ev, dirRow ?? null, today, ev.event_id in PUBLISHED_START_TIMES_IST);
  const deadline = entryDeadline(ev, dirRow ?? null);
  // Register = the official registration URL only (registration_url, or
  // a verified seeded registration link). An official event URL on its
  // own is NOT a registration page: it renders an "Official site"
  // button instead, and no Register button (v-340).
  const registerUrl = ev.registration_url ?? SEEDED_REGISTER_URLS[ev.event_id] ?? null;
  const officialUrl = !registerUrl ? ev.official_event_url : null;
  const fee = ev.price_or_registration_fee || null;
  const deadlineDays = deadline ? daysBetween(today, deadline) : null;

  return (
    <div>
      {/* Breadcrumb */}
      <Container className="pb-3 pt-5">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-[var(--mi-muted)]">
          <Link href="/" className="font-bold hover:underline">Home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/events" className="font-bold hover:underline">Events</Link>
          <span aria-hidden="true">›</span>
          <span className="font-bold text-[var(--mi-ink)]">{ev.event_name}</span>
        </nav>
      </Container>

      {/* Hero band in the sport's colour */}
      <div
        data-testid="event-hero"
        className="w-full"
        style={{ background: `linear-gradient(90deg, ${heroFrom}, ${heroTo})` }}
      >
        <div className="h-1.5 w-full" style={{ background: TRICOLOUR_BAR }} aria-hidden="true" />
        <Container className="pb-8 pt-6 md:pb-10 md:pt-8">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-white/85">
            {/* v1.4.144 (item 14): the sport is a crawlable link to its hub.
                The hub files events by hubSportOf() (canonSport): the raw
                sport "Multi-sport (para)" slugifies to the 404
                "multi-sport-para", while the hub slug is "multi-sport". */}
            <Link href={`/events/sport/${slugify(hubSportOf(ev.sport))}`} className="underline-offset-2 hover:underline">{ev.sport}</Link> · {ev.competition_level}
          </p>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,1.2rem+2.6vw,3.4rem)] font-bold leading-[1.08] text-white">
            {ev.event_name}
          </h1>
          <p className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/50 bg-white/15 px-3 py-1 text-sm font-bold text-white">
              {heroDateLabel(ev, today)}
            </span>
            <span
              className={
                chip.kind === "countdown"
                  ? "rounded-full bg-[#e8ad17] px-3 py-1 text-sm font-black text-[#1a1a1a]"
                  : "rounded-full bg-white/25 px-3 py-1 text-sm font-bold text-white"
              }
            >
              {chip.label}
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-[#1a1a1a]">{status}</span>
            <span className="rounded-full bg-black/25 px-3 py-1 text-sm font-bold text-white">
              {ev.verification_status === "CROSS-VERIFIED" ? "Cross-verified" : "Confirmed"}
            </span>
          </p>
          {heroPlace && (cityLink ? (
            <p className="mt-3 text-base font-bold text-white">
              {/* v1.4.144 (item 14): the place links to its city hub. */}
              <Link href={cityLink} className="underline-offset-2 hover:underline">{heroPlace}</Link>
            </p>
          ) : (
            <p className="mt-3 text-base font-bold text-white">{heroPlace}</p>
          ))}
        </Container>
      </div>

      <Container className="py-8 md:py-10">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
          {/* ============ Main column ============ */}
          <div className="min-w-0 space-y-6">
            {ev.event_description && (
              <section aria-label="About this event" className="rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] p-5 md:p-6">
                <h2 className="font-display text-xl font-bold">About this event</h2>
                <p className="mt-3 text-base leading-relaxed">{ev.event_description}</p>
              </section>
            )}

            {/* Frequently asked questions (v1.4.144, item 10) — only for
                events whose verified record supports real answers. The
                related links are crawlable site pages; athlete names
                resolve to a profile only where one exists. */}
            {faqs && (
              <section aria-label="Frequently asked questions" data-testid="event-faqs" className="rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] p-5 md:p-6">
                <h2 className="font-display text-xl font-bold">Frequently asked questions</h2>
                <dl className="mt-4 space-y-4">
                  {faqs.faqs.map((f) => (
                    <div key={f.q}>
                      <dt className="text-base font-bold leading-snug">{f.q}</dt>
                      <dd className="mt-1 text-base leading-relaxed text-[var(--mi-muted)]">{f.a}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-5 border-t border-dashed border-[var(--mi-line)] pt-4">
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-[var(--mi-muted)]">Related on Momentum India</p>
                  <p className="mt-2 flex flex-wrap gap-2">
                    {faqs.links.map((l) => (
                      <Link key={l.href} href={l.href} className="rounded-full border border-[var(--mi-line)] bg-[var(--mi-surface-2)] px-3 py-1 text-sm font-bold hover:border-[var(--mi-saffron-ui)]">
                        {l.label}
                      </Link>
                    ))}
                    {faqs.athleteNames.map((a) => (
                      <Link key={a.slug} href={`/athletes/${a.slug}`} className="rounded-full border border-[var(--mi-line)] bg-[var(--mi-surface-2)] px-3 py-1 text-sm font-bold hover:border-[var(--mi-saffron-ui)]">
                        {a.name}
                      </Link>
                    ))}
                  </p>
                </div>
              </section>
            )}

            {/* Verified result, only where the feed holds one. */}
            {results.length > 0 && (
              <section
                aria-label="Verified result"
                data-testid="event-result"
                className="rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-green-soft)] p-5 md:p-6"
              >
                <h2 className="font-display text-xl font-bold">
                  Verified result{" "}
                  <span className="font-sans text-sm font-bold normal-case text-[var(--mi-muted)]">From the Match Centre feed</span>
                </h2>
                {results.map((r, i) => (
                  <div key={r.id ?? i} className={i > 0 ? "mt-4 border-t border-dashed border-[var(--mi-line)] pt-4" : "mt-4"}>
                    <p className="text-xs font-black uppercase tracking-[0.12em] text-[var(--mi-muted)]">
                      {formatEventDateBadge(r.date_ist).toUpperCase()}
                    </p>
                    <p className="mt-1 text-base font-bold leading-snug">{r.headline}</p>
                    {r.score_text && (
                      <p className="mt-1 text-sm text-[var(--mi-muted)]">Score line: {r.score_text}</p>
                    )}
                  </div>
                ))}
                <p className="mt-4 text-sm text-[var(--mi-muted)]">
                  Results are matched from Momentum India&rsquo;s own <Link href="/match-centre" className="font-bold underline underline-offset-2">Match Centre</Link> feed — the site never links out to external news sources.
                </p>
              </section>
            )}

            {/* Timeline — verified dates only. */}
            <section aria-label="Timeline" data-testid="event-timeline" className="rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] p-5 md:p-6">
              <h2 className="font-display text-xl font-bold">
                Timeline{" "}
                <span className="font-sans text-sm font-bold normal-case text-[var(--mi-muted)]">Verified dates only</span>
              </h2>
              <ol className="relative mt-5 space-y-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-[var(--mi-line)]">
                {timeline.map((e, i) => (
                  <TimelineRow key={`${e.date}-${e.title}-${i}`} entry={e} />
                ))}
              </ol>
            </section>

            {/* Good to know — verified facts only. */}
            {bullets.length > 0 && (
              <section aria-label="Good to know" className="rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-green-soft)] p-5 md:p-6">
                <h2 className="font-display text-xl font-bold">Good to know</h2>
                <ul className="mt-3 space-y-2">
                  {bullets.map((b, i) => (
                    <li key={i} className="flex gap-2.5 text-base leading-relaxed">
                      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--mi-green-ui)]" aria-hidden="true" />
                      <span>{renderGoodToKnowBullet(b)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* One strip for everything unpublished. */}
            {strip && (
              <section
                aria-label={strip.title}
                data-testid="event-tba-strip"
                className="rounded-[var(--mi-radius-card)] border border-dashed border-[var(--mi-line)] bg-[var(--mi-surface-2)] p-5 md:p-6"
              >
                <h2 className="font-display text-xl font-bold">{strip.title}</h2>
                <p className="mt-3 flex flex-wrap gap-2">
                  {strip.chips.map((c) => (
                    <span key={c} className="rounded-full border border-[var(--mi-line)] bg-[var(--mi-card)] px-3 py-1 text-sm font-bold">
                      {c}
                    </span>
                  ))}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[var(--mi-muted)]">{strip.copy}</p>
              </section>
            )}

            {/* Related events — B17 scoring, unchanged. */}
            <section aria-label="Related events" data-testid="event-related">
              <h2 className="font-display text-2xl font-bold">
                Related events{" "}
                <span className="font-sans text-sm font-bold normal-case text-[var(--mi-muted)]">From the full {directory.length > 0 ? `${directory.length}-event` : "events"} directory</span>
              </h2>
              {related.length > 0 ? (
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {related.map((r) => {
                    const rStatus = r.live_status;
                    return (
                      <li key={r.event_id}>
                        <Link href={`/events/${r.event_id}`} className="block h-full rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] p-4 hover:border-[var(--mi-saffron-ui)]">
                          <span className="font-display text-lg font-bold leading-tight">{r.event_name}</span>
                          <span className="mt-1 block text-sm text-[var(--mi-muted)]">
                            {eventDateLine(r, today)} · {placeLabel(r.city, r.state_or_union_territory)}
                          </span>
                          <span
                            className={
                              rStatus === "upcoming"
                                ? "mt-2 inline-block rounded-full bg-[#e3edf9] px-2.5 py-0.5 text-xs font-black uppercase tracking-wide text-[#1d5fae]"
                                : rStatus === "ongoing"
                                  ? "mt-2 inline-block rounded-full bg-[#e2f2e9] px-2.5 py-0.5 text-xs font-black uppercase tracking-wide text-[#14744a]"
                                  : "mt-2 inline-block rounded-full bg-[#e9edf2] px-2.5 py-0.5 text-xs font-black uppercase tracking-wide text-[#54687e]"
                            }
                          >
                            {rStatus === "upcoming" ? "Upcoming" : rStatus === "ongoing" ? "On now" : rStatus === "completed" ? "Completed" : "Dates TBA"}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mi-empty mt-4"><p>No closely related events in the directory.</p></div>
              )}
            </section>
          </div>

          {/* ============ Sticky key-facts rail ============ */}
          <aside className="min-w-0 space-y-6 lg:sticky lg:top-4 lg:self-start">
            <section aria-label="Key facts" data-testid="event-key-facts" className="rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] p-5 md:p-6">
              <h2 className="font-display text-xl font-bold">Key facts</h2>
              <dl className="mt-2">
                {facts.map((f) => (
                  <div key={f.label} className="flex gap-3 border-b border-dashed border-[var(--mi-line)] py-2.5 last:border-b-0 last:pb-0">
                    <dt className="w-28 shrink-0 text-sm font-bold text-[var(--mi-muted)]">{f.label}</dt>
                    <dd className="min-w-0 flex-1 text-sm font-bold leading-snug">
                      {f.pill ? (
                        <span
                          className={
                            f.pill === "participate"
                              ? "rounded-full bg-[#fdeee0] px-2.5 py-0.5 text-xs font-black text-[#c2410c]"
                              : "rounded-full bg-[#e3edf9] px-2.5 py-0.5 text-xs font-black text-[#1d5fae]"
                          }
                        >
                          {f.value}
                        </span>
                      ) : f.value ? (
                        f.value
                      ) : (
                        <span className="font-normal italic text-[var(--mi-muted)]">Not published</span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            {/* Entry — fee, deadline, Register / Official site. */}
            <section aria-label="Entry" data-testid="event-entry" className="rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] p-5 md:p-6">
              <h2 className="font-display text-xl font-bold">Entry</h2>
              {isFollowOnly ? (
                <div className="mt-3 space-y-3 text-base leading-relaxed">
                  <p>
                    Entries do not apply — {/series/i.test(ev.event_type ?? "") ? "a series" : "an event"} to follow, not enter.
                  </p>
                  {!fee && !deadline && !registerUrl && !officialUrl ? (
                    <p className="text-sm text-[var(--mi-muted)]">
                      No entry fee, no registration deadline and no Register button exist for this event.
                    </p>
                  ) : (
                    <>
                      <p className="text-sm">
                        <span className="text-xs font-black uppercase tracking-[0.12em] text-[var(--mi-muted)]">Entry fee — </span>
                        {fee ?? <span className="italic text-[var(--mi-muted)]">Not published</span>}
                      </p>
                      <p className="text-sm">
                        <span className="text-xs font-black uppercase tracking-[0.12em] text-[var(--mi-muted)]">Registration deadline — </span>
                        {deadline ? formatEventDateBadge(deadline) : <span className="italic text-[var(--mi-muted)]">Not published</span>}
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="mt-3">
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-[var(--mi-muted)]">Entry fee</p>
                  {fee ? (
                    <p className="mt-1 text-xl font-bold">{fee}</p>
                  ) : (
                    <p className="mt-1 text-xl font-bold italic text-[var(--mi-muted)]">Not published</p>
                  )}
                  {extra?.feeNotStatedOnOfficialPage && (
                    <p className="mt-1 text-sm text-[var(--mi-muted)]">The official event page states no entry fee.</p>
                  )}
                  {deadline ? (
                    <div className="mt-4 rounded-[var(--mi-radius-card)] bg-[var(--mi-saffron-soft)] p-4">
                      <p className="text-sm font-bold text-[var(--mi-saffron-text)]">
                        Registration deadline: {formatEventDateBadge(deadline)}
                        {extra?.deadlineTime ? `, ${extra.deadlineTime}` : ""}
                      </p>
                      <p className="mt-1 text-sm text-[var(--mi-muted)]">
                        {deadlineDays !== null && deadlineDays >= 0 ? (
                          <>
                            {deadlineDays === 0
                              ? "Closes today."
                              : deadlineDays === 1
                                ? `1 day left from ${formatEventDateBadge(today)}.`
                                : `${deadlineDays} days left from ${formatEventDateBadge(today)}.`}
                            {extra?.registrationOpensIso
                              ? ` Registration opened ${formatEventDateBadge(extra.registrationOpensIso)}.`
                              : ""}
                          </>
                        ) : (
                          `Registration closed ${formatEventDateBadge(deadline)}.`
                        )}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm">
                      Registration deadline: <span className="italic text-[var(--mi-muted)]">Not published</span>
                    </p>
                  )}
                  {registerUrl ? (
                    <a
                      href={registerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90"
                      style={{ background: `linear-gradient(90deg, ${heroFrom}, ${heroTo})` }}
                    >
                      Register on the official site <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  ) : officialUrl ? (
                    <>
                      <p className="mt-4 rounded-full border border-dashed border-[var(--mi-line)] bg-[var(--mi-surface-2)] px-4 py-2.5 text-center text-sm font-bold text-[var(--mi-muted)]">
                        Registration page not yet published
                      </p>
                      <a
                        href={officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-[#16233f] px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90"
                      >
                        Official site <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </>
                  ) : (
                    <p className="mt-4 text-sm font-bold text-[var(--mi-muted)]">No registration page published</p>
                  )}
                </div>
              )}
            </section>

            {/* Follow / going counters — start at 0. */}
            <section aria-label="Follow this event" data-testid="event-follow" className="rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] p-5 md:p-6">
              <h2 className="font-display text-xl font-bold">Follow this event</h2>
              <div className="mt-4">
                <EventCounters eventId={ev.event_id} variant="rail" />
              </div>
            </section>
          </aside>
        </div>
      </Container>
    </div>
  );
}

function TimelineRow({ entry }: { entry: TimelineEntry }) {
  const dot =
    entry.kind === "done" || entry.kind === "result"
      ? "border-[var(--mi-green-ui)] bg-[var(--mi-green-ui)]"
      : entry.kind === "next"
        ? "border-[var(--mi-saffron-ui)] bg-[var(--mi-saffron-ui)]"
        : entry.kind === "missing"
          ? "border-dashed border-[var(--mi-muted)] bg-transparent"
          : "border-[var(--mi-muted)] bg-[var(--mi-card)]";
  return (
    <li className="relative flex gap-3 pl-0">
      <span className={`relative z-10 mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${dot}`} aria-hidden="true" />
      <div className="min-w-0 flex-1 pb-1">
        <p className="flex flex-wrap items-center gap-2 text-base font-bold leading-snug">
          {entry.title}
          {entry.kind === "done" && (
            <span className="rounded-full bg-[var(--mi-green-soft)] px-2 py-0.5 text-xs font-black text-[var(--mi-green-text)]">Done</span>
          )}
          {entry.kind === "result" && (
            <span className="rounded-full bg-[var(--mi-green-soft)] px-2 py-0.5 text-xs font-black text-[var(--mi-green-text)]">Result</span>
          )}
          {entry.kind === "missing" && (
            <span className="rounded-full bg-[var(--mi-surface-2)] px-2 py-0.5 text-xs font-black text-[var(--mi-muted)]">Not published yet</span>
          )}
          {entry.badge && (
            <span className="rounded-full bg-[var(--mi-saffron-ui)] px-2 py-0.5 text-xs font-black text-white">{entry.badge}</span>
          )}
        </p>
        {entry.sub && <p className="mt-0.5 text-sm leading-relaxed text-[var(--mi-muted)]">{entry.sub}</p>}
      </div>
    </li>
  );
}

/**
 * Good-to-know bullets render their key fact in bold, exactly as the
 * preview does ("11th edition" before the " — ", "A World Athletics
 * Gold Label 25K race", "18,000 participants expected"). The rule is
 * the lead phrase up to the first " — ", otherwise the whole bullet.
 * The underlying text is unchanged — only presentation.
 */
function renderGoodToKnowBullet(bullet: string) {
  const dash = bullet.indexOf(" — ");
  if (dash > 0) {
    return (
      <>
        <strong>{bullet.slice(0, dash)}</strong>
        {bullet.slice(dash)}
      </>
    );
  }
  return <strong>{bullet}</strong>;
}
