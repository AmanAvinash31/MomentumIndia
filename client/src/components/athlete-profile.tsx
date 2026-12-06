/**
 * Athlete profile redesign — the approved F1-hero × FIFA-template page
 * (preview: athlete-page-redesign-preview), ported to site code.
 *
 * v1.4.86: the ID card in the hero is the approved F1-style card
 * (preview: athlete-id-card-photo-preview) — full-bleed verified photo,
 * four frosted-glass medal chips from personMedals, huge centred name,
 * sport disc + sport name, code badge, Momentum India mark + tricolour
 * strip. It replaces the old white card + photo box + gradient name
 * panel + PB / Olympic medals / World title stat rows.
 *
 * One template for every /athletes/:slug page. Every section renders
 * only where verified data exists for that athlete; nothing is invented
 * to fill a gap, and nothing is labelled LIVE.
 *
 * Data sources, section by section:
 * - Hero / badges / stat strip: the athlete's verified career record
 *   (PEOPLE / personMedals in @/data) plus the verified extras in
 *   @/data/athlete-profile-extras (PBs, marks and chapter text — each
 *   fact checked against the site record or a primary source, see the
 *   header comment there).
 * - Story chapters: STORIES in @/data/rise (start / turn / peak) for
 *   athletes that have one; the four template athletes carry fuller
 *   verified chapter text in the extras file. No chapters section
 *   renders without a story.
 * - Countdown: the site's useCountdown + LA_OPEN, the same target the
 *   /next-major page counts down to (opening ceremony 14 July
 *   2028); para athletes count to the LA 2028 Paralympics instead.
 * - FIFA template rows: qualification path is always labelled as the
 *   ROUTE to LA 2028, never a qualification; coach/base is "Not
 *   published" — no per-athlete coach data exists anywhere in the
 *   site; history and memorable moment come only from the verified
 *   career record.
 * - Results table: every row is a verified major-championship result
 *   from the career record, plus the extras' extraResults (World U20
 *   and Diamond League Final for Neeraj; Youth Olympics for Manu) —
 *   all verified, none from the preview alone.
 * - Moments rail: the site's curated MOMENTS entries for the athlete
 *   plus the top verified career results, all linking to /legacy#moments
 *   (the legacy page's Defining Moments anchor).
 * - Follow: the Fan Zone Name + Email membership — useFanIdentity and
 *   the mi_fan_identity localStorage key from @/components/fan-zone.
 *   No identity yet: Follow opens the join form. Joined: Follow toggles
 *   a per-browser followed-athletes list (mi_followed_athletes) tied
 *   to that identity. No new server endpoint.
 *
 * The preview's athlete switcher was a demo device only and is NOT
 * built: each athlete has their own /athletes/:slug page.
 * The preview's F1 driver number (01–04) was demo ordering with no
 * verified meaning, so it is NOT carried over — the ID card shows the
 * 3-letter code derived from the surname instead.
 */
import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft, ArrowRight, Bell, Check, Loader2,
  Bike, Brain, Dumbbell, Flag, Footprints, Mountain, Target, Trophy, Waves, Zap,
  type LucideIcon,
} from "lucide-react";
import { Container, MedalTriplet, StackBar, useCountdown } from "@/components/site";
import { groupCareer, personMedals, personalPhoto, type CareerItem, type Person } from "@/data";
import { sportHeroColor } from "@/components/events/event-detail-helpers";
import { LA_OPEN, MOMENTS, STORIES, type Story } from "@/data/rise";
import { NEXT_EVENTS, PARA_NAMES } from "@/data/live";
import { useFanIdentity } from "@/components/fan-zone/fan-api";
import {
  athleteCode,
  awardSubtitle,
  editionLabel,
  getAthleteExtras,
  honourMedal,
  markFor,
  MEDAL_WORD,
  momentTitle,
  type AthleteChapter,
  type AthletePbHonours,
} from "@/data/athlete-profile-extras";
import { cn } from "@/lib/utils";
import { useInViewOnce } from "@/lib/motion";
import { responsiveSrcSet } from "@/lib/image-fit";

/* ------------------------------------------------------------------ */
/* follow — Fan Zone identity + per-browser followed list              */
/* ------------------------------------------------------------------ */

const FOLLOWED_KEY = "mi_followed_athletes";

function loadFollowed(): string[] {
  try {
    const raw = localStorage.getItem(FOLLOWED_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === "string") : [];
  } catch {
    return [];
  }
}

function storeFollowed(slugs: string[]) {
  try {
    localStorage.setItem(FOLLOWED_KEY, JSON.stringify(slugs));
  } catch {
    /* storage unavailable — follow lives for this session only */
  }
}

function AthleteFollow({ p }: { p: Person }) {
  const { identity, loading, join } = useFanIdentity();
  const first = p.name.split(" ").filter(Boolean).slice(0, -1).join(" ") || p.name;
  const [followed, setFollowed] = useState(() => loadFollowed().includes(p.slug));
  const [showJoin, setShowJoin] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Another tab / the Fan Zone form joining must refresh this button.
  useEffect(() => {
    const onChange = () => setFollowed(loadFollowed().includes(p.slug));
    window.addEventListener("mi-fan-identity-changed", onChange);
    return () => window.removeEventListener("mi-fan-identity-changed", onChange);
  }, [p.slug]);

  const toggle = (next: boolean) => {
    const list = loadFollowed();
    const updated = next ? [...new Set([...list, p.slug])] : list.filter((s) => s !== p.slug);
    storeFollowed(updated);
    setFollowed(next);
  };

  const handleFollowClick = () => {
    if (followed) {
      toggle(false);
      return;
    }
    if (identity) {
      toggle(true);
      return;
    }
    setError(null);
    setShowJoin((v) => !v);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(em)) {
      setError("Enter a valid email address, like name@example.com.");
      return;
    }
    // Name + Email membership. A visitor who only types an email (the
    // e2e flow does exactly that) still joins, under the mailbox name.
    const nm = name.trim() || em.split("@")[0];
    setBusy(true);
    setError(null);
    try {
      await join(nm, em);
      toggle(true);
      setShowJoin(false);
    } catch {
      setError("Membership sign-up isn't reachable right now — try again shortly.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleFollowClick}
        disabled={loading || busy}
        aria-pressed={followed}
        data-testid={`button-follow-athlete-${p.slug}`}
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-colors disabled:opacity-60",
          /* v1.4.116 (contrast): the unfollowed state's #ff6712 was 2.92:1
             under white text; #c2410c is 5.18:1 (hover #9a3412, 7.31:1).
             The followed state's #12805c (4.92:1) already passes. */
          followed ? "bg-[#12805c] text-white" : "bg-[#c2410c] text-white hover:bg-[#9a3412]",
        )}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : followed ? <Check className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
        {followed ? `Following ${first}` : `Follow ${first}`}
      </button>
      {identity && followed && (
        <p className="mt-2 text-xs text-white/70" role="status">
          Following as {identity.name}
        </p>
      )}
      {showJoin && !identity && (
        <form
          onSubmit={handleJoin}
          noValidate
          data-testid="athlete-follow-join"
          className="mt-3 max-w-md rounded-xl border border-white/20 bg-white/10 p-4 text-left"
        >
          <p className="font-bold text-white">Join to follow {first}</p>
          <p className="mt-1 text-sm text-white/70">
            Just a name and an email ID — no password, no account. Your email is only used to keep your follows; it is never shown.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="text-sm font-bold text-white">
              Name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                placeholder="Your name"
                data-testid="input-follow-name"
                className="mt-1 w-full rounded-lg border border-white/30 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-white"
              />
            </label>
            <label className="text-sm font-bold text-white">
              Email ID
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                data-testid="input-follow-email"
                className="mt-1 w-full rounded-lg border border-white/30 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-white"
              />
            </label>
          </div>
          {error && (
            <p className="mt-2 text-sm font-bold text-amber-300" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            data-testid="button-follow-submit"
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0b1226] disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Join free &amp; follow
          </button>
        </form>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* derived content                                                     */
/* ------------------------------------------------------------------ */

/** Generic badges from the verified career record (used where the
 *  extras file has no hand-checked badge set). */
function genericBadges(p: Person): string[] {
  const out: string[] = [];
  const oly = p.career.filter((c) => c.games === "Olympics" && c.medal);
  const olyGold = oly.find((c) => c.medal === "G");
  if (olyGold) out.push(`Olympic Champion — ${olyGold.year}`);
  else if (oly.length) out.push(`${oly.length}× Olympic medallist`);
  const worldsGold = p.career.filter((c) => c.games === "World Championships" && c.medal === "G");
  if (worldsGold.length) out.push(`World Champion — ${worldsGold[worldsGold.length - 1].year}`);
  const cwgGold = p.career.filter((c) => c.games === "Commonwealth Games" && c.medal === "G").length;
  if (cwgGold) out.push(`${cwgGold}× Commonwealth Champion`);
  const asianGold = p.career.filter((c) => c.games === "Asian Games" && c.medal === "G").length;
  if (asianGold && out.length < 3) out.push(`${asianGold}× Asian Champion`);
  return out.slice(0, 3);
}

function genericStats(p: Person): [string, string][] {
  const m = personMedals(p);
  const oly = p.career.filter((c) => c.games === "Olympics" && c.medal).length;
  const worlds = p.career.filter((c) => c.games === "World Championships" && c.medal).length;
  const record = `${m.G}G · ${m.S}S${m.B ? ` · ${m.B}B` : ""}`;
  return [
    [`${oly}`, "Olympic medals"],
    [`${worlds}`, "World Champs medals"],
    [`${m.G}G`, "Career golds"],
    [record, "Site career record"],
  ];
}

/** Chapters from a STORIES entry (start / turn / peak), for athletes
 *  without hand-checked chapter text in the extras file. */
function storyChapters(s: Story): AthleteChapter[] {
  return [
    { title: "1 · Origin", lead: `${s.from}, ${s.state}.`, body: s.start },
    { title: "2 · Breakthrough", lead: "The turn.", body: s.turn },
    { title: "3 · Defining moment", lead: "The peak.", body: s.peak },
  ];
}

/** "Olympics: Gold (2020), Silver (2024) · Worlds: Gold (2023)" */
function historyLine(p: Person): string | null {
  const groups = groupCareer(p.career);
  const parts = groups
    .map((g) => {
      // Chronological within each Games family, like the preview
      // ("Gold (2020), Silver (2024)") — the career record itself is
      // stored newest-first.
      const medals = [...g.items]
        .filter((i) => i.medal)
        .sort((a, b) => a.year - b.year)
        .map((i) => `${MEDAL_WORD[i.medal!]} (${i.year})`);
      return medals.length ? `${g.games}: ${medals.join(", ")}` : null;
    })
    .filter((x): x is string => !!x);
  return parts.length ? parts.join(" · ") : null;
}

function memorableGeneric(p: Person): string | null {
  const pick =
    p.career.find((c) => c.games === "Olympics" && c.medal === "G") ??
    p.career.find((c) => c.games === "Olympics" && !!c.medal) ??
    p.career.find((c) => c.games === "World Championships" && c.medal === "G") ??
    p.career.find((c) => !!c.medal);
  if (!pick) return null;
  return `${momentTitle(pick)} — ${pick.event}`;
}

const GAMES_ORDER = ["Olympics", "World Championships", "Asian Games", "Commonwealth Games", "Paralympics", "Asian Para Games"];

function resultRows(p: Person, extra: ReturnType<typeof getAthleteExtras>): (CareerItem & { note?: string })[] {
  const rows: (CareerItem & { note?: string })[] = p.career.map((c) => ({ ...c, note: markFor(p.slug, c) }));
  for (const e of extra?.extraResults ?? []) rows.push({ games: e.games, year: e.year, medal: e.medal, event: e.event, note: e.note });
  const order = (g: string) => {
    const i = GAMES_ORDER.indexOf(g);
    return i === -1 ? GAMES_ORDER.length : i;
  };
  return rows.sort((a, b) => a.year - b.year || order(a.games) - order(b.games));
}

interface MomentCard {
  year: string;
  title: string;
}

/** Curated MOMENTS entries for the athlete first, then the top verified
 *  career results (gold first, most recent first), up to three cards. */
function momentCards(p: Person): MomentCard[] {
  const out: MomentCard[] = [];
  const seen = new Set<string>();
  for (const mo of MOMENTS) {
    if (mo.href === `/athletes/${p.slug}`) {
      const key = `${mo.y}|${mo.t}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ year: mo.y, title: mo.t });
      }
    }
  }
  const medalRank = (m: string | null) => (m === "G" ? 0 : m === "S" ? 1 : m === "B" ? 2 : 3);
  const ranked = [...p.career]
    .filter((c) => c.medal)
    .sort((a, b) => medalRank(a.medal) - medalRank(b.medal) || b.year - a.year);
  for (const c of ranked) {
    if (out.length >= 3) break;
    const title = momentTitle(c);
    const key = `${c.year}|${title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ year: String(c.year), title });
  }
  return out.slice(0, 3);
}

/* ------------------------------------------------------------------ */
/* F1-style athlete ID card (v1.4.86 — port of the approved preview,  */
/* athlete-id-card-photo-preview, Aman: "Ok extend to all athletes")  */
/*                                                                     */
/* Full-bleed verified photo melting into the dark base over a faint   */
/* sport-tinted chequered backdrop, four frosted-glass medal chips     */
/* flanking the athlete at shoulder height, huge centred name, sport   */
/* disc + sport name beneath it, 3-letter code badge, Momentum India   */
/* mark + tricolour strip at the foot. Athletes without a verified     */
/* photo get the same card on the tinted backdrop alone — never a      */
/* wrong photo, never an empty frame, never a placeholder face.        */
/* No "Driver-style ID" label (removed v1.4.80, never re-added).      */
/* No F1 branding, logos, team names or cars.                         */
/*                                                                     */
/* The photo is object-cover (full-bleed, as the preview) — it fills   */
/* the card and fades out at the bottom via a mask, so the name sits   */
/* on the dark base. Vijay Kumar's ceremony photo has two other men    */
/* in frame, so his object-position favours him (left, upper third) —  */
/* the preview's tighter crop on him, done in CSS. Every other photo   */
/* is centred slightly high, where faces sit.                          */
/* ------------------------------------------------------------------ */

const TRICOLOUR_BAR =
  "linear-gradient(90deg, #FF9933 0%, #FF9933 36%, #F7F7F2 36%, #F7F7F2 64%, #138808 64%, #138808 100%)";

// PosterDisc recipe (v1.3.31), read from events-switcher.tsx:
// radial gloss highlight over a 135deg gradient, inset highlight /
// shadow, white glyph with a soft drop shadow.
const GLOSS_HIGHLIGHT =
  "radial-gradient(circle at 32% 28%, rgba(255,255,255,.55), rgba(255,255,255,0) 45%)";
const DISC_SHADOW =
  "inset 0 1px 0 rgba(255,255,255,.6), inset 0 -3px 6px rgba(0,0,0,.25), 0 2px 8px rgba(0,0,0,.35)";

/** Card tints, sampled from the approved preview: shooting blue,
 *  athletics saffron, badminton green. Every other sport falls back
 *  to the site's own sport-colour home (sportHeroColor). */
export function cardTint(sport: string): [string, string] {
  const s = sport.toLowerCase();
  if (s.includes("shoot")) return ["#1d4ed8", "#3b82f6"];
  if (s.includes("athletic")) return ["#eb600f", "#ff9832"];
  if (s.includes("badminton")) return ["#15803d", "#16a34a"];
  return sportHeroColor(sport);
}

/** Sport icon for the card, from the site's events category-icon
 *  mapping. Racquet & cue sports have no glyph in the set — the
 *  preview keeps the plain sport label for them (Sindhu) — and
 *  anything else without a genuine glyph gets the plain label too.
 *  Never an invented icon. Para athletes take the icon of their
 *  sport, not a para glyph. */
export function cardSportIcon(sport: string): LucideIcon | null {
  const n = sport.toLowerCase().replace(/para\s*/g, "");
  if (/(badminton|tennis|squash|pickleball|snooker|billiard)/.test(n)) return null;
  if (n.includes("shoot") || n.includes("archery")) return Target;
  if (n.includes("athletic")) return Zap;
  if (n.includes("chess") || n.includes("mind")) return Brain;
  if (n.includes("marathon") || n.includes("running") || n.includes("endurance")) return Footprints;
  if (/(combat|wrestl|box|judo|karate|kurash|wushu|martial|taekwondo|weightlift)/.test(n)) return Dumbbell;
  if (/(traditional|kabaddi|kho|sepak)/.test(n)) return Flag;
  if (/(swim|aquatic|sail|row)/.test(n)) return Waves;
  if (n.includes("cycl") || n.includes("motor")) return Bike;
  if (/(mountain|trek|climb)/.test(n)) return Mountain;
  if (/(cricket|hockey|football|league)/.test(n)) return Trophy;
  return null;
}

/** One dark-navy frosted-glass medal chip: a parallelogram (skewed outer,
 *  the text counter-skewed upright), translucent over the photo, thin
 *  bright border, top highlight. All four chips are identical in
 *  size and angle on every card.
 *
 *  v1.4.150 (option B, approved by Aman 30 Nov 2026 after the preview):
 *  the chip was white text on a near-transparent white chip
 *  (rgba(255,255,255,.14)) — unreadable on bright photos (Saina's
 *  Delhi 2010 backdrop), fine on dark ones. The chip is now dark navy
 *  frosted glass (rgba(8,12,28,.66)) with the same white text, so it
 *  reads on any photo, bright or dark. Only the chip background,
 *  border and shadow changed; width, skew, padding, dots and text
 *  sizes are untouched.
 *
 *  v1.4.152 (approved by Aman 30 Nov 2026 — "Yes remove zero chip",
 *  the follow-up to the §150.3 flag): a chip whose count is 0 is not
 *  rendered at all. The roster-profile side already never renders a
 *  zero medal number; the ID card now matches it. The rule is uniform
 *  across all four chips — Total is 0 only when Gold, Silver and
 *  Bronze are all 0, so a profile with no medals at all (Srihari
 *  Nataraj, the only zero-total PEOPLE profile) shows no chips. The
 *  chip styling from v1.4.150 is untouched — this is purely about
 *  whether a zero chip renders. */
function MedalChip({ label, value, dot }: { label: string; value: number; dot: string | null }) {
  /* v1.4.175 — medal gleam, once, on scroll into view. */
  const [ref, inView] = useInViewOnce<HTMLDivElement>(0.3);
  if (value === 0) return null;
  return (
    <div
      ref={ref}
      className={cn("mi-gleam flex w-[74px] items-center justify-center rounded-md px-1 py-2", inView && "mi-inview")}
      style={{
        background: "rgba(8,12,28,.66)",
        backdropFilter: "blur(10px) saturate(1.3)",
        WebkitBackdropFilter: "blur(10px) saturate(1.3)",
        border: "1px solid rgba(255,255,255,.35)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,.28), 0 4px 14px rgba(0,0,0,.45)",
        transform: "skewX(-10deg)",
      }}
    >
      <div className="flex flex-col items-center" style={{ transform: "skewX(10deg)" }}>
        <span className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-white/85">
          {dot && <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: dot }} />}
          {label}
        </span>
        <b className="mt-0.5 font-display text-[22px] font-black leading-none text-white">{value}</b>
      </div>
    </div>
  );
}

export function AthleteIdCard({ p, sportLabel }: { p: Person; sportLabel: string }) {
  const m = personMedals(p);
  const total = m.G + m.S + m.B;
  // v1.4.82: verified personal photo where one exists (1,100 library photos
  // = 1,097 athletes + 3 teams, of 3,630 directory entries);
  // v1.4.86: the 16 photos whose raw originals exceed 1200px are
  // shipped at full resolution (WebP q82) instead of the 1200px cap.
  const photo = personalPhoto(p.slug);
  const [tintFrom, tintTo] = cardTint(p.sport);
  const Icon = cardSportIcon(p.sport);
  const checker = `repeating-conic-gradient(${tintFrom}14 0% 25%, transparent 0% 50%)`;
  const glow = `radial-gradient(240px 200px at 50% 42%, ${tintTo}59, transparent 70%)`;

  return (
    <div
      data-testid="athlete-id-card"
      className="flex h-full w-full flex-col overflow-hidden rounded-2xl bg-[#0b1226] text-white shadow-[0_20px_40px_rgba(0,0,0,.35)]"
    >
      {/* Photo zone: tinted chequered backdrop + glow; the photo fills
          it edge to edge and melts into the dark base through a long
          fade, so the name sits on the base, not on the photo. */}
      <div
        className="relative min-h-[360px] flex-1 overflow-hidden"
        style={{ background: `${glow}, ${checker}`, backgroundSize: "auto, 26px 26px" }}
      >
        {photo && (
          /* v1.4.116: the profile photo is the LCP — right-sized variant
             (Neeraj's full file is 431 KiB for a ~800px frame) + high
             fetch priority. Same verified photo. */
          <img
            src={photo}
            srcSet={responsiveSrcSet(photo)}
            sizes="(max-width: 768px) 100vw, 800px"
            fetchPriority="high"
            loading="eager"
            alt={p.name}
            data-testid="athlete-photo"
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              objectPosition: p.slug === "vijay-kumar" ? "20% 15%" : "50% 35%",
              WebkitMaskImage: "linear-gradient(to bottom, black 42%, transparent 94%)",
              maskImage: "linear-gradient(to bottom, black 42%, transparent 94%)",
            }}
          />
        )}
        <span className="absolute right-3 top-3 z-20 rounded-md bg-white px-2.5 py-1 font-display text-2xl font-bold tracking-[0.06em] text-[#0b1226] [transform:skewX(-8deg)]">
          {athleteCode(p.name)}
        </span>
        <div className="absolute inset-x-3 top-[38%] z-10 flex items-start justify-between">
          <div className="flex flex-col gap-2">
            <MedalChip label="Gold" value={m.G} dot="#f6c453" />
            <MedalChip label="Bronze" value={m.B} dot="#d97706" />
          </div>
          <div className="flex flex-col gap-2">
            <MedalChip label="Silver" value={m.S} dot="#e2e8f0" />
            <MedalChip label="Total" value={total} dot={null} />
          </div>
        </div>
        <div className="absolute inset-x-4 bottom-4 z-10 text-center">
          <p
            className="font-display text-[clamp(1.7rem,7vw,2.5rem)] font-black uppercase leading-[0.95] tracking-[-0.01em] text-white"
            style={{ textShadow: "0 2px 12px rgba(0,0,0,.6)" }}
          >
            {p.name}
          </p>
          <div className="mt-2.5 flex items-center justify-center gap-2">
            {Icon && (
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full"
                style={{
                  background: `${GLOSS_HIGHLIGHT}, linear-gradient(135deg, ${tintFrom}, ${tintTo})`,
                  boxShadow: DISC_SHADOW,
                }}
              >
                <Icon className="h-[18px] w-[18px] text-white" style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,.4))" }} />
              </span>
            )}
            <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-white/85">{sportLabel}</span>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 px-4 pb-3.5 pt-3 text-center">
        <p className="font-display text-[11px] font-bold uppercase tracking-[0.32em] text-white/55">Momentum India</p>
      </div>
      <div aria-hidden="true" className="h-1.5 shrink-0" style={{ background: TRICOLOUR_BAR }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Personal best + Honours & felicitation (v1.4.104 — port of the    */
/* approved athlete-pb-honours-preview). The PB row sits directly     */
/* under the hero / stats strip, before the career story; the         */
/* Honours section follows it — Results left, National awards right  */
/* (stacked on phone). The F1 profile identity is unchanged; these   */
/* are additions, not a redesign. The medal record display           */
/* (MedalTriplet / StackBar / ID card) is untouched.                 */
/*                                                                     */
/* Results are the athlete's site honours (p.honours, verbatim from  */
/* content.json — the research verified the JSON's site_honours      */
/* match them exactly). National awards are Khel Ratna / Arjuna /    */
/* Padma only; service and state honours are listed after them and   */
/* labelled as such. Where no national award could be verified the   */
/* awards block says "Not verified — none found" — never filled in.  */
/*                                                                     */
/* The preview's per-block source lines ("Copied verbatim from       */
/* content.json", "Sources: Britannica; News18") are research        */
/* provenance for the review, not page copy — they do not render.    */
/* ------------------------------------------------------------------ */

function PbHonours({ p, pbHonours }: { p: Person; pbHonours: AthletePbHonours }) {
  const { pb, awards, other, awardsNote } = pbHonours;
  const first = p.name.split(" ").filter(Boolean).slice(0, -1).join(" ") || p.name;
  return (
    <>
      {/* Personal best row */}
      <section data-testid="athlete-pb" aria-label="Personal best">
        <div className="grid gap-4 rounded-2xl border border-[#ffd0ab] bg-gradient-to-r from-[#fff7ee] to-white p-5 dark:border-[#4a3320] dark:from-[#1a2a48] dark:to-[#13223c] md:grid-cols-[150px_1fr_auto] md:items-center md:p-6">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-primary">{pb.label}</p>
          </div>
          <div>
            <p className="font-display text-[clamp(1.9rem,5vw,2.75rem)] font-black leading-none">{pb.value}</p>
            <p className="mt-2 text-sm font-bold">{pb.note}</p>
          </div>
          <span className="justify-self-start rounded-full bg-[#13805c] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-white">
            ✓ Verified
          </span>
        </div>
        {pb.secondary && (
          <p className="mt-3 rounded-xl border border-border bg-muted/50 px-4 py-3 text-[13px] text-muted-foreground">{pb.secondary}</p>
        )}
      </section>

      {/* Honours & felicitation */}
      <section data-testid="athlete-honours" aria-label="Honours and felicitation" className="mt-10 md:mt-12">
        <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">Honours &amp; felicitation</p>
        <h2 className="mt-2 font-display text-2xl font-semibold md:text-3xl">Honours &amp; felicitation</h2>
        <p className="mt-2 max-w-[65ch] text-muted-foreground">
          Two blocks, kept apart on purpose — what {first} won in competition, and what the country conferred.
        </p>
        <div className="mt-4 grid gap-3.5 md:grid-cols-2">
          {/* Results — site honours */}
          <div className="rounded-2xl border border-border bg-card p-5">
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#8a3d08] dark:text-amber-400">
              Results — site honours
            </h3>
            {p.honours.length > 0 ? (
              <ul className="mt-3 grid gap-2">
                {p.honours.map((h) => {
                  const med = honourMedal(h);
                  return (
                    <li
                      key={h}
                      className="flex items-start gap-2.5 rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-semibold"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-black",
                          med === "G" && "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
                          med === "S" && "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
                          med === "B" && "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200",
                          (med === "4th" || !med) && "bg-muted text-muted-foreground",
                        )}
                      >
                        {med === "4th" ? "4th" : med ?? "•"}
                      </span>
                      {h}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">No site honours recorded for this athlete.</p>
            )}
          </div>
          {/* National awards — felicitation */}
          <div className="rounded-2xl border border-border bg-card p-5">
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#7a5a00] dark:text-yellow-400">
              National awards — felicitation
            </h3>
            {awards.length > 0 ? (
              <ul className="mt-3 grid gap-2">
                {[...awards, ...other].map((a) => (
                  <li
                    key={`${a.award}-${a.year}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2.5"
                  >
                    <span className="text-sm font-semibold">
                      {a.award}
                      <small className="mt-0.5 block text-xs font-semibold text-muted-foreground">{awardSubtitle(a)}</small>
                    </span>
                    <b className="shrink-0 font-display text-lg font-black tnum">{a.year}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <div className="mt-3 rounded-xl border-2 border-dashed border-[#c9a227] bg-[#fffbe8] px-3.5 py-3 text-[13.5px] font-bold text-[#5c4a00] dark:border-[#8a6d1f] dark:bg-[#2a2410] dark:text-[#ffe9a0]">
                  Not verified — none found
                </div>
                {other.length > 0 && (
                  <>
                    <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted-foreground">
                      Other felicitations
                    </p>
                    <ul className="mt-2 grid gap-2">
                      {other.map((a) => (
                        <li
                          key={`${a.award}-${a.year}`}
                          className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2.5"
                        >
                          <span className="text-sm font-semibold">
                            {a.award}
                            <small className="mt-0.5 block text-xs font-semibold text-muted-foreground">{awardSubtitle(a)}</small>
                          </span>
                          <b className="shrink-0 font-display text-lg font-black tnum">{a.year}</b>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
            {awardsNote && (
              <p className="mt-3 border-l-[3px] border-[#e8b33a] bg-muted/50 px-3 py-2 text-[13px] text-muted-foreground">
                {awardsNote}
              </p>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* template                                                            */
/* ------------------------------------------------------------------ */

const MOMENT_BG = ["#0b1226", "#7c2d12", "#14532d"];

export function AthleteRedesign({ p, fullName }: { p: Person; fullName?: string }) {
  const extra = getAthleteExtras(p.slug);
  const story = STORIES.find((s) => s.slug === p.slug);
  const chapters: AthleteChapter[] | null = extra?.chapters ?? (story ? storyChapters(story) : null);
  const [chap, setChap] = useState(0);

  const m = personMedals(p);
  const totalMedals = m.G + m.S + m.B;
  const nameParts = p.name.split(" ").filter(Boolean);
  const lastName = nameParts[nameParts.length - 1] ?? p.name;
  const firstName = nameParts.slice(0, -1).join(" ") || p.name;
  const state = extra?.state ?? story?.state;
  const sportLabel = extra?.sportLabel ?? p.sport.split(",")[0];
  const kicker = state ? `India · ${sportLabel} · ${state}` : `India · ${sportLabel}`;
  const badges = extra?.badges ?? genericBadges(p);
  const stats = extra?.stats ?? genericStats(p);
  const tagline = extra?.tagline ?? p.tagline;

  const para = PARA_NAMES.has(p.name.toLowerCase());
  const target = para ? NEXT_EVENTS.la28p : { ...NEXT_EVENTS.la28, at: LA_OPEN };
  const cd = useCountdown(target.at);

  const history = historyLine(p);
  const memorable = extra?.memorable ?? memorableGeneric(p);
  const rows = resultRows(p, extra);
  const moments = momentCards(p);
  const qualBody = extra?.qualBody ?? "Via international rankings and national selection";

  return (
    <>
      <Container className="pt-6 md:pt-8">
        <Link href="/athletes" className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          All athletes
        </Link>
      </Container>

      {/* F1 hero */}
      <Container className="pt-4">
        <section
          data-testid="athlete-hero"
          aria-label={`${p.name} profile`}
          className="relative overflow-hidden rounded-3xl bg-[#0b1226] text-white"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(105deg, transparent 58%, rgba(255,103,18,.22) 58.2%, rgba(255,103,18,.22) 61%, transparent 61.2%), radial-gradient(600px 300px at 85% 10%, rgba(255,103,18,.28), transparent 60%)",
            }}
          />
          <div className="relative grid gap-0 lg:grid-cols-[1.25fr_.75fr]">
            <div className="px-6 py-7 md:px-8">
              <p className="flex items-center gap-2.5 text-[13px] font-bold uppercase tracking-[0.14em] text-[#ffb37f]">
                <span aria-hidden="true" className="inline-block h-[3px] w-7 -skew-x-[18deg] bg-[#ff6712]" />
                {kicker}
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.75rem,1.2rem+7vw,4.75rem)] font-black uppercase italic leading-[0.92] tracking-[-0.02em]">
                <span className="block text-transparent" style={{ WebkitTextStroke: "1.5px rgba(255,255,255,.85)" }}>
                  {firstName}
                </span>
                <span className="block">{lastName}</span>
              </h1>
              {/* v1.4.124 batch 2: the roster's fuller verified form of the
                  name (e.g. "Ankush" → "Ankush Panghal") as a secondary
                  line — the heading, slug and URL never change. */}
              {fullName && <p className="mt-2 text-sm font-bold text-[#cbd2e6]">Full name: {fullName}</p>}
              {tagline && <p className="mt-3 max-w-[52ch] text-base text-[#cbd2e6]">{tagline}</p>}
              {badges.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {badges.map((b) => (
                    <span key={b} className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[13px] font-semibold">
                      {b}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <AthleteFollow p={p} />
                {chapters && (
                  <a
                    href="#story"
                    className="inline-flex min-h-11 items-center rounded-full border border-white/40 px-5 py-2.5 text-sm font-bold text-white hover:border-white"
                  >
                    Read the story ↓
                  </a>
                )}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-4">
                <MedalTriplet g={m.G} s={m.S} b={m.B} size="lg" className="text-white" />
                <div className="flex flex-wrap gap-2">
                  {Array.from(new Set(p.games)).map((g) => (
                    <span key={g} className="rounded-full border border-white/30 px-3 py-1 text-xs font-bold">
                      {g}
                    </span>
                  ))}
                </div>
              </div>
              {totalMedals > 0 && (
                <div className="mt-6 max-w-md">
                  <StackBar g={m.G} s={m.S} b={m.B} className="bg-white/15" />
                  <p className="mt-2 text-xs text-white/70">
                    {totalMedals.toLocaleString("en-IN")} career medals in this profile — Olympics, Asian Games, Commonwealth Games and World
                    Championships, including team events. The Legacy explorer counts individual medals at the three Games only.
                  </p>
                </div>
              )}
            </div>
            <div className="flex items-stretch p-5 md:p-6">
              <AthleteIdCard p={p} sportLabel={sportLabel} />
            </div>
          </div>
          <div className="relative grid grid-cols-2 border-t border-white/15 md:grid-cols-4">
            {stats.map(([v, l]) => (
              <div key={l} className="border-r border-white/10 px-5 py-4 last:border-r-0">
                <b className="block font-display text-3xl leading-none">{v}</b>
                <span className="mt-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#aeb7cf]">{l}</span>
              </div>
            ))}
          </div>
        </section>
      </Container>

      {/* Personal best + Honours & felicitation (v1.4.104) — directly
          under the hero / stats strip, before the career story. */}
      {extra?.pbHonours && (
        <Container className="pt-10 md:pt-12">
          <PbHonours p={p} pbHonours={extra.pbHonours} />
        </Container>
      )}

      {/* Story chapters */}
      {chapters && (
        <Container className="pt-10 md:pt-12">
          <section id="story" data-testid="athlete-story" aria-label="Story">
            <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">First, the story. Stats come after.</p>
            <h2 className="mt-2 font-display text-2xl font-semibold md:text-3xl">Origin → Breakthrough → Defining moment</h2>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row" role="group" aria-label="Story chapters">
              {chapters.map((c, i) => (
                <button
                  key={c.title}
                  type="button"
                  onClick={() => setChap(i)}
                  aria-pressed={i === chap}
                  data-testid={`athlete-chapter-${i}`}
                  className={cn(
                    "min-h-11 flex-1 rounded-[10px] border px-3 py-2.5 text-sm font-extrabold",
                    i === chap ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-foreground/50",
                  )}
                >
                  {c.title}
                </button>
              ))}
            </div>
            <div className="mt-3 rounded-2xl border border-border bg-card p-5 text-[17px] leading-relaxed md:p-6">
              <p>
                <strong className="text-primary">{chapters[chap].lead}</strong> {chapters[chap].body}
              </p>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${((chap + 1) / chapters.length) * 100}%` }} />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Chapter {chap + 1} of {chapters.length}
                {story ? (
                  <>
                    {" · "}
                    <Link href="/stories" className="font-bold text-primary hover:underline">
                      Read the full story
                    </Link>
                  </>
                ) : null}
              </p>
            </div>
          </section>
        </Container>
      )}

      {/* Countdown + FIFA template */}
      <Container className="pt-10 md:pt-12">
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-border bg-card p-5 md:p-6" data-testid="athlete-countdown" aria-label="Next up">
            <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">Next up: Road to LA 2028</p>
            <h2 className="mt-2 font-display text-2xl font-semibold">{target.label}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Every athlete page carries the countdown to their next Games — so the page never feels frozen between tournaments.
              {para ? " Paralympic Games." : ""}
            </p>
            {cd && !cd.done ? (
              <div className="mt-4 flex flex-wrap gap-2.5">
                {[
                  [`${cd.d}`, "Days"],
                  [String(cd.h).padStart(2, "0"), "Hours"],
                  [String(cd.m).padStart(2, "0"), "Mins"],
                  [String(cd.s).padStart(2, "0"), "Secs"],
                ].map(([v, l]) => (
                  <div key={l} className="min-w-[78px] rounded-xl bg-[#0b1226] px-3.5 py-3 text-center text-white">
                    <b className="block font-display text-[26px] leading-none tnum">{v}</b>
                    <span className="mt-1 block text-[11px] font-bold uppercase tracking-[0.08em] text-[#aeb7cf]">{l}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 font-display text-2xl font-semibold">The Games are on.</p>
            )}
            <p className="mt-3 text-[13px] text-muted-foreground">
              {para
                ? "Los Angeles 2028 Paralympics · Opening ceremony 15 August 2028"
                : "Los Angeles 2028 Olympics · Opening ceremony 14 July 2028"}
            </p>
            <Link href={target.href} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
              {para ? "Para sport hub" : "Road to LA 2028"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 md:p-6" data-testid="athlete-template" aria-label="Athlete profile template">
            <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">The FIFA template, filled in</p>
            <h2 className="mt-2 font-display text-2xl font-semibold">The same four rows, every athlete</h2>
            <dl className="mt-4">
              <div className="flex justify-between gap-4 border-t border-border py-3 first:border-t-0">
                <dt className="shrink-0 text-sm text-muted-foreground">Qualification path</dt>
                <dd className="text-right text-sm font-bold">
                  {qualBody} — route to LA 2028, not yet qualified
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-border py-3">
                <dt className="shrink-0 text-sm text-muted-foreground">Coach / base</dt>
                <dd className="text-right text-sm font-bold">Not published</dd>
              </div>
              {history && (
                <div className="flex justify-between gap-4 border-t border-border py-3">
                  <dt className="shrink-0 text-sm text-muted-foreground">History</dt>
                  <dd className="max-w-[62%] text-right text-sm font-bold">{history}</dd>
                </div>
              )}
              {memorable && (
                <div className="flex justify-between gap-4 border-t border-border py-3">
                  <dt className="shrink-0 text-sm text-muted-foreground">Memorable moment</dt>
                  <dd className="max-w-[62%] text-right text-sm font-bold">{memorable}</dd>
                </div>
              )}
            </dl>
            <p className="mt-1 text-xs text-muted-foreground">
              No verified coach or training-base information is published for this athlete, so that row reads “Not published” rather than guessing.
            </p>
          </section>
        </div>
      </Container>

      {/* Career results */}
      {rows.length > 0 && (
        <Container className="pt-10 md:pt-12">
          <section aria-label="Career results">
            <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">Career results — the table fans actually scan</p>
            <h2 className="mt-2 font-display text-2xl font-semibold md:text-3xl">Every major-championship medal</h2>
            <p className="mt-2 max-w-[65ch] text-muted-foreground">
              Every row is a verified major-championship result from this athlete&apos;s career record. Marks are shown where officially published.
            </p>
            <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-card px-3.5 py-1.5" data-testid="athlete-results">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[15px]">
                  <thead>
                    <tr>
                      <th className="border-b-2 border-border px-2 py-2.5 text-left text-xs font-bold uppercase tracking-[0.07em] text-muted-foreground">
                        Championship
                      </th>
                      <th className="border-b-2 border-border px-2 py-2.5 text-left text-xs font-bold uppercase tracking-[0.07em] text-muted-foreground">
                        Year
                      </th>
                      <th className="border-b-2 border-border px-2 py-2.5 text-left text-xs font-bold uppercase tracking-[0.07em] text-muted-foreground">
                        Result
                      </th>
                      <th className="border-b-2 border-border px-2 py-2.5 text-left text-xs font-bold uppercase tracking-[0.07em] text-muted-foreground">
                        Mark / Note
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={`${r.games}-${r.year}-${r.event}-${i}`}>
                        <td className="border-b border-border px-2 py-3 align-top">
                          <b>{editionLabel(r.games, r.year)}</b>
                          <span className="block text-sm text-muted-foreground">{r.event}</span>
                        </td>
                        <td className="border-b border-border px-2 py-3 align-top tnum">{r.year}</td>
                        <td className="border-b border-border px-2 py-3 align-top">
                          {r.medal ? (
                            <span
                              className={cn(
                                "inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold",
                                r.medal === "G" && "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
                                r.medal === "S" && "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
                                r.medal === "B" && "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200",
                              )}
                            >
                              {MEDAL_WORD[r.medal].toUpperCase()}
                            </span>
                          ) : /4th/i.test(r.event) ? (
                            <span className="inline-block rounded-full bg-muted px-2.5 py-0.5 text-xs font-extrabold">4TH</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="border-b border-border px-2 py-3 align-top text-sm">{r.note ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </Container>
      )}

      {/* Moments rail */}
      {moments.length > 0 && (
        <Container className="pt-10 pb-12 md:pt-12 md:pb-16">
          <section aria-label="Moments">
            <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-primary">Moments, not just medals</p>
            <h2 className="mt-2 font-display text-2xl font-semibold md:text-3xl">Moments, not just medals</h2>
            <p className="mt-2 max-w-[65ch] text-muted-foreground">
              Year-labelled moments from this athlete&apos;s career. Each one opens Legacy — the athlete page becomes a doorway into history.
            </p>
            <div className="mt-4 grid gap-3.5 md:grid-cols-3">
              {moments.map((mo, i) => (
                <Link
                  key={`${mo.year}-${mo.title}`}
                  href="/legacy#moments"
                  data-testid={`athlete-moment-${i}`}
                  className="flex min-h-[150px] flex-col justify-end rounded-2xl p-[18px] text-white transition-opacity hover:opacity-90"
                  style={{ background: MOMENT_BG[i % MOMENT_BG.length] }}
                >
                  <small className="text-xs font-extrabold uppercase tracking-[0.08em] opacity-85">{mo.year} · Moment</small>
                  <b className="mt-1 font-display text-xl leading-tight">{mo.title}</b>
                  <span className="mt-1 text-[13px] opacity-85">Open in Legacy →</span>
                </Link>
              ))}
            </div>
          </section>
        </Container>
      )}
    </>
  );
}
