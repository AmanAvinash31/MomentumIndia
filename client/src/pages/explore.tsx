import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "wouter";
import { Search, MapPin, ChevronDown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { formatDateRangeIST } from "@shared/lifecycle";
import { FAQS, CAL, COUNTDOWNS, SPORTS, COMMONWEALTH_ALL, NOC, TALLY26, TALLYALL, GLASGOW_TOP, flag, sportImage } from "@/data";
import { QA_QUESTIONS, QA_CATEGORIES, QA_PER_PAGE, QA_WEEK_OF, QA_WEEK_LABEL, QA_NEXT_REFRESH, type QaQuestion } from "@/data/qa-weekly";
import { Container, Kicker, SectionHead, Img, Tabs, useCountdown } from "@/components/site";
import { cn } from "@/lib/utils";
import { StandardsBody, CalButton, KEY_EVENTS } from "@/components/action-buttons";
import { PaginationControl } from "@/components/pagination-control";
import "./qa-weekly.css";

const Title = ({ k, t, d }: { k: string; t: string; d?: string }) => (
  <div className="mb-10"><Kicker className="text-gold-ink">{k}</Kicker><h1 className="mt-3 font-display text-[clamp(2.4rem,1.2rem+4vw,4.5rem)] font-semibold leading-[0.95]">{t}</h1>{d && <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{d}</p>}</div>
);

function Row({ c }: { c: typeof COUNTDOWNS[number] }) {
  const cd = useCountdown(c.at);
  return (
    <li className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-[8rem_1fr_auto] sm:items-center">
      <div className="h-28 overflow-hidden rounded-md sm:h-20"><Img src={c.img} alt="" /></div>
      <div><p className="font-display text-2xl font-semibold">{c.t}</p><p className="text-sm text-muted-foreground">{c.where} · {c.d}</p></div>
      {cd ? <div className="flex gap-2 tnum">{[["d", cd.d], ["h", cd.h], ["m", cd.m], ["s", cd.s]].map(([l, v]) => <span key={l as string} className="min-w-14 rounded-md bg-muted px-2 py-1.5 text-center"><b className="font-display text-xl">{String(v).padStart(2, "0")}</b><span className="ml-0.5 text-xs text-muted-foreground">{l as string}</span></span>)}</div>
        : <span className="rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground">Dates to be announced</span>}
    </li>
  );
}

interface ComingUpEvent {
  id: string;
  name: string;
  shortName: string;
  location: string;
  startDate: string;
  endDate: string;
  status: "Live" | "Ended" | "Upcoming";
  label: string;
  daysToStart: number;
}

// B56 fix (v1.4.74): the countdown hook lives in this child card, exactly
// as the sibling Row does — never inside comingEvents.map(...). Calling
// useCountdown in the map meant zero hook calls on first render (the
// /api/calendar/coming-up query had not returned, so comingEvents was [])
// and five once it responded, a hook-count mismatch that unmounted the
// whole page (React error #310, blank /schedule).
function ComingUpCard({ ev }: { ev: ComingUpEvent }) {
  const cd = useCountdown(`${ev.startDate}T00:00:00+05:30`);
  const dates = formatDateRangeIST(ev.startDate, ev.endDate);
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-primary">{ev.shortName}</span>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-bold text-muted-foreground uppercase">{ev.status}</span>
        </div>
        <p className="mt-2 font-display text-xl font-bold leading-tight">{ev.name}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3 shrink-0" />
          {ev.location} · {dates}
        </p>
      </div>
      <div className="mt-4 pt-3 border-t border-border">
        {cd && !cd.done ? (
          <div className="flex gap-2 tnum">
            {[["d", cd.d], ["h", cd.h], ["m", cd.m], ["s", cd.s]].map(([l, v]) => (
              <span key={l as string} className="min-w-10 rounded bg-muted py-1 text-center">
                <b className="font-display text-base">{String(v).padStart(2, "0")}</b>
                <span className="ml-0.5 text-[10px] text-muted-foreground">{l as string}</span>
              </span>
            ))}
          </div>
        ) : (
          <span className="text-xs font-semibold text-muted-foreground">{ev.label}</span>
        )}
      </div>
    </div>
  );
}

export function Schedule() {
  const { data: calData } = useQuery<{ events: ComingUpEvent[]; source: string }>({
    queryKey: ["/api/calendar/coming-up"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/calendar/coming-up?limit=6");
      return res.json();
    },
    staleTime: 60000,
  });

  const comingEvents = calData?.events?.length ? calData.events.slice(0, 6) : [];

  return (
    <Container className="py-12 md:py-16">
      <Title k="Schedule" t="The road ahead" d="Countdowns to India's next multi-sport Games." />

      {/* Section: Coming up (Next events from Calendar Data) */}
      <div className="mb-12">
        <SectionHead
          kicker="Coming up"
          /* M78 (v1.4.75): the heading promised 6 Games while the feed
             returns 5 (LA 2028, LA 2028 Paralympics, Ahmedabad 2030, Doha
             2030, Brisbane 2032 — the three 2026 Games have ended). The
             count is now derived from what the feed actually returns. */
          title={calData ? `Next ${comingEvents.length} Major Games on the Horizon` : "Major Games on the Horizon"}
          dek="Data-driven calendar tracking upcoming multi-sport editions with IST start windows."
        />
        {!calData ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map(i => <div key={i} className="mi-skeleton h-40" aria-hidden="true">&nbsp;</div>)}
          </div>
        ) : comingEvents.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {comingEvents.map(ev => <ComingUpCard key={ev.id} ev={ev} />)}
          </div>
        ) : (
          <div className="mi-empty" role="status"><p>No upcoming Games in the calendar feed right now.</p><span className="mi-empty--sub">The feed updates daily at 04:00 IST.</span></div>
        )}
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="h-2 w-2 rounded-full bg-indgreen animate-pulse" />
            Source: {calData?.source ?? "Wikidata & Wikipedia Open Telemetry"}
          </span>
          <span>Updated daily at 04:00 IST</span>
        </div>
      </div>

      <SectionHead kicker="Countdown Cards" title="Multi-Sport Editions" />
      <ul className="space-y-3">{COUNTDOWNS.map(c => <Row key={c.t} c={c} />)}</ul>
      <p className="mt-4 text-sm"><Link href="/watch" className="font-bold text-primary hover:underline">Where to watch: channels, apps and match times in IST</Link> · <Link href="/leagues" className="font-bold text-primary hover:underline">League fixtures</Link></p>
      <SectionHead className="mt-16" kicker="Calendar" title="Key dates" action={<CalButton evs={KEY_EVENTS} name="momentum-india-key-dates" />} />
      <ul className="divide-y divide-border rounded-lg border border-border">{CAL.map(([d, t]) => <li key={t} className="flex flex-col gap-1 p-4 sm:flex-row sm:gap-6"><span className="w-40 shrink-0 font-bold tnum">{d}</span><span className="text-muted-foreground">{t}</span></li>)}</ul>
    </Container>
  );
}

export function Sports() {
  const [f, setF] = useState<"all" | "Olympics" | "Asian Games" | "Commonwealth Games">("all");
  const [page, setPage] = useState(1);
  const SPORTS_PAGE_SIZE = 12;
  const list = SPORTS.filter(s => f === "all" || s.gm.includes(f));
  const paginatedSports = list.slice((page - 1) * SPORTS_PAGE_SIZE, page * SPORTS_PAGE_SIZE);
  return (
    <Container className="py-12 md:py-16">
      <Title k="Sports" t="Where India wins" d="Every sport where India has made a recent podium, and which Games it featured at." />
      {/* M77: the four tabs clipped "Commonwealth" at rest at 390px — the
          shared Tabs row scrolls, so shrink its buttons on phones until
          all four fit without swiping. */}
      <Tabs tabs={[["all", "All"], ["Olympics", "Olympics"], ["Asian Games", "Asian Games"], ["Commonwealth Games", "Commonwealth"]]} value={f} onChange={(v: typeof f) => { setF(v); setPage(1); }} className="[&>button]:max-[560px]:px-2.5 [&>button]:max-[560px]:text-[13px]" />
      <p className="mt-4 text-sm text-[var(--mi-muted)]">
        {list.length} {list.length === 1 ? "sport" : "sports"} · <Link href="/events" className="font-bold text-[var(--mi-saffron-text)] hover:underline">Browse them in the events directory →</Link>
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{paginatedSports.map(s => (
        <div key={s.n} className="group overflow-hidden rounded-[var(--mi-radius-card)] border border-[var(--mi-line)] bg-[var(--mi-card)] transition-colors hover:border-[var(--mi-saffron-ui)]">
          <div className="h-36 overflow-hidden"><img src={sportImage(s.n)} alt={s.n} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" /></div>
          <div className="p-5"><p className="font-display text-2xl font-semibold">{s.n}</p><div className="mt-2 flex flex-wrap gap-1.5">{s.gm.map(g => <span key={g} className="rounded-full bg-[var(--mi-surface-2)] px-2 py-0.5 text-xs font-bold text-[var(--mi-muted)]">{g}</span>)}</div><p className="mt-3 text-sm text-[var(--mi-muted)]">{s.t}</p></div>
        </div>))}</div>
      <PaginationControl
        page={page}
        setPage={setPage}
        pageSize={SPORTS_PAGE_SIZE}
        totalItems={list.length}
        label="sports"
      />
    </Container>
  );
}

/* ---------- nations: flags + comparison data (B55, M74 — v1.4.75) ----------
   M74: Commonwealth nations had no flags while Asian Games nations did.
   Asian nations resolve through NOC (name → code → flag emoji). The rest
   resolve through this name → ISO alpha-2 map; the four Home Nations use
   their subdivision flag sequences, since they compete separately. */
/* Subdivision flag (England/Scotland/Wales/Northern Ireland): waving flag
   + tag letters + cancel tag, built from code points so the source file
   never has to carry invisible tag characters. */
const subFlag = (tag: string) =>
  String.fromCodePoint(0x1f3f4, ...[...tag].map(c => 0xe0000 + c.charCodeAt(0)), 0xe007f);
const CW_FLAG: Record<string, string> = {
  Botswana: "BW", Cameroon: "CM", Eswatini: "SZ", Gambia: "GM", Ghana: "GH", Kenya: "KE", Lesotho: "LS", Malawi: "MW", Mauritius: "MU", Mozambique: "MZ",
  Namibia: "NA", Nigeria: "NG", Rwanda: "RW", Seychelles: "SC", "Sierra Leone": "SL", "South Africa": "ZA", "St Helena": "SH", Tanzania: "TZ", Uganda: "UG", Zambia: "ZM",
  Anguilla: "AI", "Antigua and Barbuda": "AG", Bahamas: "BS", Barbados: "BB", Belize: "BZ", Bermuda: "BM", "British Virgin Islands": "VG", Canada: "CA",
  "Cayman Islands": "KY", Dominica: "DM", "Falkland Islands": "FK", Grenada: "GD", Guyana: "GY", Jamaica: "JM", Montserrat: "MS", "St Kitts and Nevis": "KN",
  "St Lucia": "LC", "St Vincent and the Grenadines": "VC", "Trinidad and Tobago": "TT", "Turks and Caicos Islands": "TC",
  Cyprus: "CY", England: subFlag("gbeng"), Gibraltar: "GI", Guernsey: "GG", "Isle of Man": "IM", Jersey: "JE", Malta: "MT",
  "Northern Ireland": subFlag("gbnir"), Scotland: subFlag("gbsct"), Wales: subFlag("gbwls"),
  Australia: "AU", "Cook Islands": "CK", Fiji: "FJ", Kiribati: "KI", Nauru: "NR", "New Zealand": "NZ", Niue: "NU", "Norfolk Island": "NF",
  "Papua New Guinea": "PG", Samoa: "WS", "Solomon Islands": "SB", Tonga: "TO", Tuvalu: "TV", Vanuatu: "VU",
};
const flagForName = (name: string): string => {
  const code = Object.entries(NOC).find(([, v]) => v[0] === name)?.[0];
  if (code) return flag(code);
  const iso = CW_FLAG[name];
  if (!iso) return "🏳️";
  if (iso.length !== 2) return iso;
  return String.fromCodePoint(...[...iso].map(c => 127397 + c.charCodeAt(0)));
};
const codeForName = (name: string): string | undefined => Object.entries(NOC).find(([, v]) => v[0] === name)?.[0];

/* B55 (v1.4.75): the page was two inert name lists with zero numbers.
   It now leads with verified comparison tables — Aichi-Nagoya 2026,
   the all-time Asian Games table, and Glasgow 2026 — and every nation
   entry links to an in-page nation detail view (its verified rows in
   those tables, on this site's own page). */
type NationRow = { rank: number; name: string; code?: string; g: number; s: number; b: number; total: number };
const tallyRows = (rows: [number, string, number, number, number, number][]): NationRow[] =>
  rows.map(([rank, code, g, s, b, total]) => ({ rank, name: NOC[code]?.[0] ?? code, code, g, s, b, total }));
const glasgowRows: NationRow[] = GLASGOW_TOP.map(([rank, name, g, s, b]) => ({ rank, name, g, s, b, total: g + s + b }));

function MedalTable({ rows, maxGold, highlight }: { rows: NationRow[]; maxGold: number; highlight?: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full text-sm tnum">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr><th className="p-2 text-left">#</th><th className="p-2 text-left">Nation</th><th className="p-2 text-center">Gold</th><th className="p-2 text-center">Silver</th><th className="p-2 text-center">Bronze</th><th className="p-2 text-center font-bold">Total</th><th className="hidden p-2 text-left sm:table-cell">Gold share</th></tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.name} className={cn("hover:bg-muted/40", r.name === highlight && "bg-primary/5 font-bold")}>
              <td className="p-2 text-muted-foreground">{r.rank}</td>
              <td className="whitespace-nowrap p-2 font-bold"><span aria-hidden="true" className="mr-1.5">{flagForName(r.name)}</span>{r.name}</td>
              <td className="p-2 text-center">{r.g}</td>
              <td className="p-2 text-center">{r.s}</td>
              <td className="p-2 text-center">{r.b}</td>
              <td className="p-2 text-center font-bold">{r.total}</td>
              <td className="hidden p-2 sm:table-cell"><span className="block h-2 w-24 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-[var(--mi-gold)]" style={{ width: `${Math.max(2, (r.g / maxGold) * 100)}%` }} /></span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Nations() {
  const [tab, setTab] = useState<"asia" | "cw">("asia");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<{ name: string; region: string } | null>(null);
  const asia = TALLY26.map(r => r[1]).filter(c => NOC[c]);
  const ql = q.toLowerCase();
  const asia26 = tallyRows(TALLY26);
  const asiaAll = tallyRows(TALLYALL);
  const india26 = asia26.find(r => r.code === "IND");
  const asiaMatches = [...new Set(asia.map(c => NOC[c][1]))].sort()
    .map(region => ({ region, items: asia.filter(c => NOC[c][1] === region && NOC[c][0].toLowerCase().includes(ql)) }))
    .filter(g => g.items.length > 0);
  const cwMatches = Object.entries(COMMONWEALTH_ALL)
    .map(([region, list]) => ({ region, items: list.filter(n => n.toLowerCase().includes(ql)) }))
    .filter(g => g.items.length > 0);
  const matchCount = tab === "asia" ? asiaMatches.reduce((t, g) => t + g.items.length, 0) : cwMatches.reduce((t, g) => t + g.items.length, 0);
  const selCode = sel ? codeForName(sel.name) : undefined;
  const sel26 = selCode ? asia26.find(r => r.code === selCode) : undefined;
  const selAll = selCode ? asiaAll.find(r => r.code === selCode) : undefined;
  const selGlasgow = sel ? glasgowRows.find(r => r.name === sel.name) : undefined;
  const selIsCw = sel ? Object.values(COMMONWEALTH_ALL).flat().includes(sel.name) : false;
  /* The detail panel only exists once a nation is selected, so the
     #nation-detail anchor cannot scroll to it on its own — scroll after
     it renders. */
  const detailRef = useRef<HTMLElement | null>(null);
  useEffect(() => { if (sel) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [sel]);
  return (
    <Container className="py-12 md:py-16">
      <Title k="Nations" t="India's rivals and neighbours" d="Every nation at the Asian Games and in the Commonwealth — compared on the medal tables, not just listed." />

      <SectionHead kicker="Asian Games 2026 · Aichi-Nagoya" title="The table India finished 4th in" dek={india26 ? `India took ${india26.g} gold, ${india26.s} silver and ${india26.b} bronze — ${india26.total} medals, 4th behind China, Japan and South Korea.` : undefined} />
      <MedalTable rows={asia26.slice(0, 10)} maxGold={asia26[0].g} highlight="India" />
      <p className="mt-2 text-xs text-muted-foreground">Top 10 of 46 nations. Full table on the <Link href="/medals/asian-games" className="font-bold text-primary hover:underline">Asian Games medals page →</Link></p>

      <SectionHead className="mt-14" kicker="All time · Asian Games" title="A century of Asian Games medals" dek="India sits 5th all time, behind China, Japan, South Korea and Iran." />
      <MedalTable rows={asiaAll.slice(0, 10)} maxGold={asiaAll[0].g} highlight="India" />
      <p className="mt-2 text-xs text-muted-foreground">Top 10 of 46 nations, all Asian Games to Aichi-Nagoya 2026. India's all-time total is 864 medals.</p>

      <SectionHead className="mt-14" kicker="Commonwealth Games 2026 · Glasgow" title="The Glasgow 2026 top six" dek="India finished 4th with 13 gold, 17 silver and 9 bronze — 39 medals." />
      <MedalTable rows={glasgowRows} maxGold={glasgowRows[0].g} highlight="India" />
      <p className="mt-2 text-xs text-muted-foreground">Full table on the <Link href="/medals/commonwealth" className="font-bold text-primary hover:underline">Commonwealth medals page →</Link></p>

      <SectionHead className="mt-14" kicker="Browse nations" title="Every nation, by region" dek="Tap a nation to see its verified record in the tables above." />
      <Tabs tabs={[["asia", `Asian Games (${asia.length})`], ["cw", `Commonwealth (${Object.values(COMMONWEALTH_ALL).flat().length})`]]} value={tab} onChange={v => { setTab(v); setSel(null); }} />
      <label className="relative mt-6 block max-w-md"><span className="sr-only">Search nations</span><Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search a nation" data-testid="input-nations-search" className="h-11 w-full rounded-full border border-input bg-background pl-11 pr-4 outline-none focus:ring-2 focus:ring-primary" /></label>
      {/* M73 (v1.4.75): a search with no matches used to render a blank
          page below the search box. */}
      {matchCount === 0 ? (
        <div className="mi-empty mt-8" role="status"><p>No nation matches “{q}”.</p><span className="mi-empty--sub">Try another spelling, or clear the search to see all {tab === "asia" ? 46 : 72} nations.</span></div>
      ) : tab === "asia" ? (
        <div className="mt-8 space-y-10">{asiaMatches.map(({ region, items }) => (
          <div key={region}><p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">{region}</p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{items.map(c => (
              <li key={c}><a href="#nation-detail" onClick={() => setSel({ name: NOC[c][0], region })} aria-current={sel?.name === NOC[c][0] ? true : undefined}
                className={cn("flex items-center gap-2 rounded-md border p-3 text-sm font-bold transition hover:border-primary", c === "IND" ? "border-primary bg-primary/10" : "border-border bg-card", sel?.name === NOC[c][0] && "border-primary ring-1 ring-primary")}>
                <span aria-hidden="true" className="text-lg">{flag(c)}</span>{NOC[c][0]}</a></li>))}</ul></div>))}</div>
      ) : (
        <div className="mt-8 space-y-10">{cwMatches.map(({ region, items }) => (
          <div key={region}><p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">{region}</p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{items.map(n => (
              <li key={n}><a href="#nation-detail" onClick={() => setSel({ name: n, region })} aria-current={sel?.name === n ? true : undefined}
                className={cn("flex items-center gap-2 rounded-md border p-3 text-sm font-bold transition hover:border-primary", n === "India" ? "border-primary bg-primary/10" : "border-border bg-card", sel?.name === n && "border-primary ring-1 ring-primary")}>
                <span aria-hidden="true" className="text-lg">{flagForName(n)}</span>{n}</a></li>))}</ul></div>))}</div>
      )}

      {sel && (
        <section ref={detailRef} id="nation-detail" className="mt-12 scroll-mt-24 rounded-xl border border-border bg-card p-5 md:p-6" aria-label={`Detail for ${sel.name}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 font-display text-2xl font-semibold"><span aria-hidden="true" className="text-3xl">{flagForName(sel.name)}</span>{sel.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{sel.region} · {selCode ? "Asian Games nation" : ""}{selCode && selIsCw ? " · " : ""}{selIsCw ? "Commonwealth nation" : ""}</p>
            </div>
            <button type="button" onClick={() => setSel(null)} className="mi-btn mi-btn--ghost">Close</button>
          </div>
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-muted/50 p-4">
              <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Asian Games 2026 · Aichi-Nagoya</dt>
              <dd className="mt-1 font-bold">{sel26 ? `#${sel26.rank} — ${sel26.g} gold, ${sel26.s} silver, ${sel26.b} bronze (${sel26.total} medals)` : selCode ? "No medals at Aichi-Nagoya 2026" : "Not an Asian Games nation"}</dd>
            </div>
            <div className="rounded-lg bg-muted/50 p-4">
              <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Asian Games · all time</dt>
              <dd className="mt-1 font-bold">{selAll ? `#${selAll.rank} — ${selAll.g} gold, ${selAll.s} silver, ${selAll.b} bronze (${selAll.total} medals)` : selCode ? "No Asian Games medals" : "Not an Asian Games nation"}</dd>
            </div>
            <div className="rounded-lg bg-muted/50 p-4">
              <dt className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Commonwealth Games 2026 · Glasgow</dt>
              <dd className="mt-1 font-bold">{selGlasgow ? `#${selGlasgow.rank} — ${selGlasgow.g} gold, ${selGlasgow.s} silver, ${selGlasgow.b} bronze (${selGlasgow.total} medals)` : selIsCw ? "Outside the Glasgow 2026 top six" : "Not a Commonwealth nation"}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm">
            {selCode && <Link href="/medals/asian-games" className="font-bold text-primary hover:underline">Full Asian Games table →</Link>}
            {selCode && selIsCw && <span className="mx-2 text-muted-foreground">·</span>}
            {selIsCw && <Link href="/medals/commonwealth" className="font-bold text-primary hover:underline">Full Commonwealth table →</Link>}
          </p>
        </section>
      )}
    </Container>
  );
}

// M83 / B62: answers name two pages in plain text — render them as
// links on the page. The FAQPage JSON-LD (lib/seo.ts) keeps the plain
// text from FAQS, so search engines still get the full answer.
const FAQ_LINKS: [string, string][] = [["See Data sources", "/about/sources"], ["Commonwealth Games medals page", "/medals/commonwealth"]];
function FaqAnswer({ a }: { a: string }) {
  let out: ReactNode[] = [a];
  for (const [text, href] of FAQ_LINKS) {
    const next: ReactNode[] = [];
    out.forEach((n, ni) => {
      if (typeof n !== "string") { next.push(n); return; }
      const parts = n.split(text);
      parts.forEach((s, i) => {
        if (s) next.push(s);
        if (i < parts.length - 1) next.push(<Link key={`${href}-${ni}-${i}`} href={href} className="font-bold text-primary hover:underline">{text}</Link>);
      });
    });
    out = next;
  }
  return <>{out}</>;
}

// v1.4.98 — Sports Desk Q&A weekly page. Port of the
// sports-desk-q-a-weekly-preview (rewritten ~01:58 SGT 23 Nov 2026):
// 50 trending questions, paginated 10/page, live search + category
// chips, and the 8 standing site FAQs in "About Momentum India".
// Answers are original Desk writing; the Sunday 6am job drafts each
// week's set for Aman's approval — it does NOT auto-publish (see
// PATCH_NOTES.md §98). v1.4.145 removed the weekly-set mechanics
// section (Aman, 30 Nov 2026) — the mechanics no longer show on the
// page; the set, pagination, search and About section are unchanged.
const QA_CHIP_SLUGS: Record<string, string> = {
  All: "all",
  Cricket: "cricket",
  Badminton: "badminton",
  Hockey: "hockey",
  Football: "football",
  "Formula 1": "formula-1",
  Chess: "chess",
  Boxing: "boxing",
  Olympics: "olympics",
  "Games & History": "games-history",
};

// v1.4.142 — the active weekly set comes from GET /api/qa-weekly (the
// panel-pushed set); the code set in qa-weekly.ts is the fallback when
// the DB table is empty (a Render free-tier restart wipes it) or the
// fetch fails. The page must never go blank.
interface QaSetResponse {
  weekOf: string;
  weekLabel: string;
  nextRefresh: string;
  perPage: number;
  categories: string[];
  questions: QaQuestion[];
}

function isValidQaSet(d: unknown): d is QaSetResponse {
  if (!d || typeof d !== "object") return false;
  const s = d as Partial<QaSetResponse>;
  return typeof s.weekOf === "string" && typeof s.weekLabel === "string"
    && typeof s.nextRefresh === "string"
    && Array.isArray(s.questions) && s.questions.length === 50
    && s.questions.every((q) => q && typeof q.id === "number" && typeof q.category === "string" && typeof q.q === "string" && typeof q.a === "string");
}

// A future set may add a category the map does not know yet — slugify
// it instead of rendering an "undefined" testid.
const qaChipSlug = (c: string) => QA_CHIP_SLUGS[c] ?? (c.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "other");

function formatQaNextUpdate(iso: string): string {
  const d = new Date(iso);
  const weekday = d.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", weekday: "long" });
  const day = d.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", day: "numeric" });
  const month = d.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", month: "long" });
  const year = d.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", year: "numeric" });
  return `${weekday} ${day} ${month} ${year}, 6am IST`;
}

export function Faq() {
  // White-stripe fix (v1.4.98): the page ends in the navy footer strip,
  // so the body behind the page-to-footer gap is the page's own navy
  // (#081226) while /faq is mounted. Removed on unmount.
  useEffect(() => {
    document.body.classList.add("faq-page");
    return () => document.body.classList.remove("faq-page");
  }, []);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  const [aboutOpen, setAboutOpen] = useState<ReadonlySet<number>>(new Set([0]));
  const searchRef = useRef<HTMLInputElement>(null);
  const listHeadRef = useRef<HTMLDivElement>(null);

  // v1.4.142: the active set is fetched from the panel-pushed DB row;
  // while it loads (or when it is missing) the code set is the
  // fallback, so the page renders 50 questions from the first paint.
  const { data: qaRemote } = useQuery<QaSetResponse | null>({
    queryKey: ["/api/qa-weekly"],
    queryFn: async () => {
      try {
        const res = await apiRequest("GET", "/api/qa-weekly");
        const json = await res.json();
        return isValidQaSet(json) ? json : null;
      } catch {
        return null;
      }
    },
    staleTime: 60000,
  });
  const activeQuestions = qaRemote?.questions ?? QA_QUESTIONS;
  const activeCategories = qaRemote?.categories ?? [...QA_CATEGORIES];
  const activeWeekOf = qaRemote?.weekOf ?? QA_WEEK_OF;
  const activeWeekLabel = qaRemote?.weekLabel ?? QA_WEEK_LABEL;
  const activeNextRefresh = qaRemote?.nextRefresh ?? QA_NEXT_REFRESH;
  const activePerPage = qaRemote?.perPage ?? QA_PER_PAGE;

  const q = query.trim().toLowerCase();
  const filtered = activeQuestions.filter((item) => {
    if (category !== "All" && item.category !== category) return false;
    if (!q) return true;
    return `${item.q} ${item.a} ${item.category}`.toLowerCase().includes(q);
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / activePerPage));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * activePerPage;
  const pageItems = filtered.slice(start, start + activePerPage);
  const isFiltered = q !== "" || category !== "All";
  const showingEnd = Math.min(start + activePerPage, filtered.length);

  const resetAll = () => { setQuery(""); setCategory("All"); setPage(1); setOpenId(null); };
  const goPage = (p: number) => {
    setPage(p);
    setOpenId(null);
    listHeadRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const toggleAbout = (i: number) => {
    setAboutOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i); else next.add(i);
      return next;
    });
  };

  const counts = new Map<string, number>();
  for (const item of activeQuestions) counts.set(item.category, (counts.get(item.category) ?? 0) + 1);

  return (
    <div className="qa-page">
      <div className="qa-hero">
        <div className="qa-hero-inner">
          <span className="qa-eyebrow">Momentum India · Sports Desk</span>
          <h1 className="qa-h1">Sports Desk Q<span className="qa-amp">&amp;</span>A</h1>
          <p className="qa-dek">Your questions, answered by the Desk — the 50 sports questions India is asking this week.</p>
          <dl className="qa-meta">
            <div><dt>Refresh</dt><dd>Updated every Sunday at 6am IST</dd></div>
            <div><dt>Current set</dt><dd>{activeWeekLabel}</dd></div>
            <div><dt>Next update</dt><dd>{formatQaNextUpdate(activeNextRefresh)}</dd></div>
          </dl>
        </div>
      </div>

      <Container className="max-w-[1060px] pb-12 md:pb-16">
        <div className="qa-toolbar">
          <div className="qa-search">
            <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              aria-label="Search questions"
              data-testid="qa-search"
              value={query}
              placeholder="Search the 50 questions — try “Dhoni”, “medals”, “auction”…"
              onChange={(e) => { setQuery(e.target.value); setPage(1); setOpenId(null); }}
            />
            {query !== "" && (
              <button type="button" className="qa-clear" aria-label="Clear search" onClick={() => { resetAll(); searchRef.current?.focus(); }}>×</button>
            )}
          </div>
          <div className="qa-chips" role="group" aria-label="Filter by category">
            {(["All", ...activeCategories] as string[]).map((c) => {
              const count = c === "All" ? activeQuestions.length : counts.get(c) ?? 0;
              return (
                <button key={c} type="button" className="qa-chip" data-testid={`qa-chip-${qaChipSlug(c)}`} aria-pressed={category === c}
                  onClick={() => { setCategory(c); setPage(1); setOpenId(null); }}>
                  {c} {count}
                </button>
              );
            })}
          </div>
        </div>

        <div className="qa-list-head" ref={listHeadRef}>
          <h2>{isFiltered ? "Matching questions" : "This week's 50"}</h2>
          <p className="qa-showing" aria-live="polite" data-testid="qa-showing">
            {filtered.length === 0 ? "Showing 0 of 0" : `Showing ${start + 1}–${showingEnd} of ${filtered.length}`}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="qa-empty" data-testid="qa-empty">
            <b>No questions match that search.</b>
            <p>Try a shorter keyword, or clear the search and filters to see the full set of 50.</p>
            <button type="button" className="qa-empty-btn" onClick={resetAll}>Show all 50 questions</button>
          </div>
        ) : (
          <div className="qa-list">
            {pageItems.map((item) => {
              const open = openId === item.id;
              return (
                <div key={item.id} className={`qa-item${open ? " open" : ""}`}>
                  <button type="button" className="qa-btn" data-testid={`qa-item-${item.id}`} aria-expanded={open}
                    onClick={() => setOpenId(open ? null : item.id)}>
                    <span className="qa-num" aria-hidden="true">{item.id}</span>
                    <span className="qa-btn-body">
                      <span className="qa-pill">{item.category}</span>
                      <span className="qa-q">{item.q}</span>
                    </span>
                    <span className="qa-chev" aria-hidden="true"><ChevronDown className="h-5 w-5" /></span>
                  </button>
                  <div className="qa-ans-wrap" aria-hidden={!open}>
                    <div className="qa-ans-inner">
                      <p className="qa-ans">{item.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="qa-pager" aria-label="Question pages" data-testid="qa-pager">
            <button type="button" className="qa-page-btn" disabled={safePage <= 1} onClick={() => goPage(safePage - 1)}>‹ Prev</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button key={p} type="button" className="qa-page-btn" data-testid={`qa-page-${p}`} aria-current={p === safePage ? "page" : undefined} onClick={() => goPage(p)}>{p}</button>
            ))}
            <button type="button" className="qa-page-btn" disabled={safePage >= totalPages} onClick={() => goPage(safePage + 1)}>Next ›</button>
          </nav>
        )}

        <section className="qa-section" aria-labelledby="qa-about">
          <div className="qa-section-head"><h2 id="qa-about">About Momentum India</h2></div>
          <p className="qa-about-sub">The standing questions about the site itself — these don’t change with the weekly set.</p>
          <div className="qa-list qa-about-list">
            {FAQS.map(([q, a], i) => {
              const open = aboutOpen.has(i);
              return (
                <div key={i} className={`qa-item${open ? " open" : ""}`}>
                  <button type="button" className="qa-btn" data-testid={`qa-about-${i}`} aria-expanded={open} onClick={() => toggleAbout(i)}>
                    <span className="qa-num" aria-hidden="true">{i + 1}</span>
                    <span className="qa-btn-body"><span className="qa-q">{q}</span></span>
                    <span className="qa-chev" aria-hidden="true"><ChevronDown className="h-5 w-5" /></span>
                  </button>
                  <div className="qa-ans-wrap" aria-hidden={!open}>
                    <div className="qa-ans-inner">
                      <p className="qa-ans"><FaqAnswer a={a} /></p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </Container>

      <div className="qa-foot">
        <p>All answers are written by the <strong>Momentum India Desk</strong>.</p>
      </div>
    </div>
  );
}

export function About() {
  const { tab } = useParams<{ tab?: string }>();
  const [t, setT] = useState<"about" | "standards" | "legal">(tab === "legal" || tab === "standards" ? tab : "about");
  return (
    <Container className="max-w-4xl py-12 md:py-16">
      <Title k="About" t="About Momentum India" />
      <Tabs tabs={[["about", "About"], ["standards", "Standards and corrections"], ["legal", "Privacy and terms"]]} value={t} onChange={setT} />
      <div className="mt-8 space-y-5 text-lg leading-relaxed">
        {t === "about" && <>
          <p>Momentum India is an independent fan publication covering India at the Olympic Games, the Asian Games and the Commonwealth Games. We bring results, medal history and athlete stories together in one place. The site is currently published in English; Hindi and Gujarati editions are planned but not yet switched on, so we no longer claim them as live.</p>
          <p>Corrections and feedback: use the Report button on any news or feed card, or the correction form linked from the Standards tab. We do not currently publish a contact email address.</p>
          <p>We are not affiliated with the Indian Olympic Association, the Olympic Council of Asia, Commonwealth Sport or the International Olympic Committee.</p>
          <p className="text-base text-muted-foreground">News photography on this site is real photography, sourced from Wikimedia Commons and the Press Information Bureau — not AI-generated illustration. Artwork elsewhere on the site that is illustrative is labelled as such.</p>
        </>}
        {t === "standards" && <StandardsBody />}
        {t === "legal" && <>
          <p><b>Privacy.</b> If you subscribe to the briefing, we store your email address, chosen topics and language on our server, only to send the newsletter. If you follow athletes or sports, we store your email, what you follow and, if you choose WhatsApp alerts, your mobile number, only to send those alerts. We do not sell or share it. To stop following something, or to ask us to delete everything, use the <Link href="/contact" className="font-bold text-primary hover:underline">contact form</Link>.</p>
          <p><b>Terms.</b> Content is provided for information. Medal data may contain errors; official sources take precedence. Team and event names belong to their respective owners.</p>
        </>}
      </div>
    </Container>
  );
}
