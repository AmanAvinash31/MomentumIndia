import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Accessibility, CalendarPlus, Check, ExternalLink, HeartHandshake, Trophy, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/queryClient";
import { Container, Kicker, SectionHead, PageHero, Tabs, useCountdown } from "@/components/site";
import { PEOPLE, IMG } from "@/data";
import content from "@/data/content.json";
import { SAI, TRIALS, TRIALS_PAGE, RIMG, FAC_DATE, type SaiCentre } from "@/data/rise";
import { cn } from "@/lib/utils";
import { readSsrData } from "@/lib/seo";
export { CalButton, downloadIcs, KEY_EVENTS, FollowButton, EmailDialog, ClaimDialog, StandardsBody, type CalEvent, type FollowKind, type FollowItem, followedCache } from "@/components/action-buttons";
import { CalButton, FollowButton, KEY_EVENTS } from "@/components/action-buttons";

const Src = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline decoration-border underline-offset-2 hover:text-primary">{children}<ExternalLink className="h-3 w-3" /></a>
);
const Stat = ({ v, l, className }: { v: string | number; l: string; className?: string }) => (
  <div className={cn("rounded-lg border border-border bg-card p-4", className)}><p className="font-display text-3xl font-semibold tnum md:text-4xl">{v}</p><p className="mt-1 text-sm text-muted-foreground">{l}</p></div>
);
const field = "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30";
const btn = "inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60";
const errMsg = (e: unknown) => { const m = String((e as Error)?.message ?? e); try { return JSON.parse(m.slice(m.indexOf("{"))).message; } catch { return "Something went wrong. Check your connection and try again."; } };


/* ================================================= Para hub */
const PARIS: [string, "G" | "S" | "B", string, string][] = [
  ["Avani Lekhara", "G", "Shooting", "Women's 10m air rifle standing SH1"], ["Nitesh Kumar", "G", "Badminton", "Men's singles SL3"], ["Sumit Antil", "G", "Athletics", "Men's javelin F64"],
  ["Harvinder Singh", "G", "Archery", "Men's individual recurve open"], ["Dharambir", "G", "Athletics", "Men's club throw F51"], ["Praveen Kumar", "G", "Athletics", "Men's high jump T64"], ["Navdeep Singh", "G", "Athletics", "Men's javelin F41"],
  ["Manish Narwal", "S", "Shooting", "Men's 10m air pistol SH1"], ["Nishad Kumar", "S", "Athletics", "Men's high jump T47"], ["Yogesh Kathuniya", "S", "Athletics", "Men's discus F56"], ["Thulasimathi Murugesan", "S", "Badminton", "Women's singles SU5"],
  ["Suhas Yathiraj", "S", "Badminton", "Men's singles SL4"], ["Sharad Kumar", "S", "Athletics", "Men's high jump T63"], ["Ajeet Singh", "S", "Athletics", "Men's javelin F46"], ["Sachin Khilari", "S", "Athletics", "Men's shot put F46"], ["Parnav Soorma", "S", "Athletics", "Men's club throw F51"],
  ["Mona Agarwal", "B", "Shooting", "Women's 10m air rifle standing SH1"], ["Preethi Pal", "B", "Athletics", "Women's 100m T35"], ["Rubina Francis", "B", "Shooting", "Women's 10m air pistol SH1"], ["Preethi Pal", "B", "Athletics", "Women's 200m T35"],
  ["Manisha Ramadass", "B", "Badminton", "Women's singles SU5"], ["Rakesh Kumar and Sheetal Devi", "B", "Archery", "Mixed team compound open"], ["Nithya Sre Sivan", "B", "Badminton", "Women's singles SH6"], ["Deepthi Jeevanji", "B", "Athletics", "Women's 400m T20"],
  ["Mariyappan Thangavelu", "B", "Athletics", "Men's high jump T63"], ["Sundar Singh Gurjar", "B", "Athletics", "Men's javelin F46"], ["Kapil Parmar", "B", "Judo", "Men's -60kg J1"], ["Hokato Hotozhe Sema", "B", "Athletics", "Men's shot put F57"], ["Simran", "B", "Athletics", "Women's 200m T12"],
];
const MEDAL_BG = { G: "bg-gold", S: "bg-silver", B: "bg-bronze" } as const;
const MEDAL_NAME = { G: "Gold", S: "Silver", B: "Bronze" } as const;
const PARA_SRC = {
  paris: "https://www.olympics.com/en/news/paris-2024-paralympics-medal-india-tally-winners-table",
  tokyo: "https://www.olympics.com/en/news/india-tokyo-2020-paralympics-medal",
  hangzhou: "https://www.espn.com/espn/story/_/id/38762397/asian-para-games-india-medals-111-record-breaking-campaign",
  apg: "https://www.pib.gov.in/FactsheetDetails.aspx?id=151080&NoteId=151080&ModuleId=16",
  flag: "https://www.tribuneindia.com/news/sports/pramod-bhagat-bhavina-patel-to-be-indias-flag-bearers-at-aichi-nagoya-2026-asian-para-games/",
  ipc: "https://www.paralympic.org/athletics/classification",
  pci: "https://www.paralympicindia.com/about",
};
const CLASS_CODES: [string, string][] = [
  ["T and F", "Athletics. T is track and jumps, F is field throws. The number shows the impairment type and its impact: T11 to T13 are visual impairment, F51 to F57 are seated throws."],
  ["SH1 and SH2", "Shooting. SH1 athletes can hold the gun themselves, SH2 athletes use a stand."],
  ["SL, SU, WH, SH6", "Badminton. SL and SU are standing classes for lower and upper limb impairment, WH is wheelchair and SH6 is short stature."],
  ["J1 to J3", "Judo for athletes with visual impairment. J1 is the most severe."],
];
/** "2026-10-30 19:48:59" -> "30 Oct 2026" (v1.4.144): the date part
 * only, so no timezone can shift the day. Null when unparseable. */
function formatTelemetryDate(value: string | null | undefined): string | null {
  const m = (value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}`;
}

export function ParaHub() {
  // v1.4.74 (B50): the Asian Para Games ended 24 October 2026 — the
  // countdown now points at the LA 2028 Paralympics, the next Games.
  const cd = useCountdown("2028-08-15T00:00:00-07:00");
  const [m, setM] = useState<"all" | "G" | "S" | "B">("all");

  const { data: paraData, isLoading: paraLoading } = useQuery<{
    active: {
      id: string;
      games_name: string;
      year: number;
      host: string;
      dates: string;
      india_rank: number;
      gold: number;
      silver: number;
      bronze: number;
      total: number;
      sports_count: number;
      source?: string;
      source_url?: string;
      table?: { rank: number; nation: string; gold: number; silver: number; bronze: number; total: number }[];
      topAthletes?: { name: string; sport: string; medal: string; event: string; profileSlug?: string | null }[];
      updated_at?: string;
    } | null;
    // v1.4.74: the API returns `editions`, not `history` — the old name
    // meant the Paris row never matched and the stats always fell back to
    // the hardcoded 29/7 (correct values, but never live data).
    editions?: {
      id: string;
      name: string;
      year: number;
      host: string;
      dates: string;
      indiaRank: number;
      gold: number;
      silver: number;
      bronze: number;
      total: number;
      source: string;
    }[];
    source?: string;
    updated_at?: string;
  }>({
    queryKey: ["/api/paralympics"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/paralympics");
      return res.json();
    },
    initialData: () => {
      const ssr = readSsrData<{ kind?: string; paralympics?: any }>();
      return ssr?.kind === "para" && ssr.paralympics ? ssr.paralympics : undefined;
    },
    staleTime: 60000,
  });

  const paris = paraData?.editions?.find(h => h.year === 2024);
  const parisTotal = paris?.total ?? 29;
  const parisGold = paris?.gold ?? 7;
  const apgTotal = paraData?.active?.total ?? 114;
  const apgGold = paraData?.active?.gold ?? 30;
  const apgSilver = paraData?.active?.silver ?? 35;
  const apgBronze = paraData?.active?.bronze ?? 49;
  const apgRank = paraData?.active?.india_rank ?? 4;
  const apgTable = paraData?.active?.table ?? [];
  const apgTopAthletes = paraData?.active?.topAthletes ?? [];
  const apgSourceName = paraData?.active?.source ?? "Asian Paralympic Committee & MediaWiki Official API";
  const apgSourceUrl = paraData?.active?.source_url ?? "https://en.wikipedia.org/wiki/2026_Asian_Para_Games_medal_table";
  // v1.4.144 (item 11): the medal table's last-updated date comes from
  // the telemetry row itself (updated_at), formatted from the date part
  // only so no timezone can shift the day.
  const apgUpdated = paraData?.active?.updated_at ? formatTelemetryDate(paraData.active.updated_at) : null;
  const parisCounts = { all: PARIS.length, G: PARIS.filter(x => x[1] === "G").length, S: PARIS.filter(x => x[1] === "S").length, B: PARIS.filter(x => x[1] === "B").length };
  const parisTitle = m === "all" ? `All ${parisCounts.all} medals` : m === "G" ? `${parisCounts.G} gold medals` : m === "S" ? `${parisCounts.S} silver medals` : `${parisCounts.B} bronze medals`;

  const paraCentres = SAI.filter(c => c.st === "open" && c.d.some(d => /para/i.test(d)));
  const list = PARIS.filter(x => m === "all" || x[1] === m);
  return (
    <>
      <PageHero kicker="Para sport · Asian Para Games · Aichi-Nagoya 2026 · Final results" img="/img/real-sheetal-devi.webp" accent="hsl(var(--indgreen))"
        title={<>India's <span className="text-saffron">para champions</span>, all in one place.</>}
        dek="India won 114 medals at the Asian Para Games in Aichi-Nagoya 2026 — 30 gold, 35 silver, 49 bronze — for 4th place. The Paralympic record, the classes explained, where to train and how to start.">
        <div className="mt-4 flex items-center gap-2 text-xs text-paper/70">
          <Link className="underline" href="/games/asian-para-games-2026">Final standings and Indian medallists</Link>
        </div>
      </PageHero>
      <Container className="pb-0 pt-12 md:pt-16">
        {paraLoading ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">
            <p className="font-semibold text-foreground">Loading Paralympic tables…</p>
            <p className="mt-1 text-xs">Loading the Paralympic medal tables.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat v={parisTotal} l="Medals at Paris 2024, India's best Paralympics" />
            <Stat v={parisGold} l="Golds at Paris 2024" />
            <Stat v="19" l="Medals at Tokyo 2020" />
            <Stat v={apgTotal} l={`Medals at the Asian Para Games, ${apgGold} gold`} />
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">Sources: <Src href={PARA_SRC.paris}>Olympics.com, Paris 2024</Src> (29 medals) · <Src href={PARA_SRC.tokyo}>Olympics.com, Tokyo 2020</Src> (19 medals) · <Src href={apgSourceUrl}>{apgSourceName}</Src> (114 medals, Aichi-Nagoya 2026)</p>

        {/* v1.4.189 (C4): static para-sport summary — the same four
            items the crawler shell should carry (Paralympic Games,
            Asian Para Games, Commonwealth para events, the Aichi-Nagoya
            2026 result), plus the relationship to the 1,507 total.
            Figures are the verified ones only: Asian Para 114
            (30/35/49), Paralympic 60 (16/21/23). There is no all-time
            para total on this page — 114 + 60 is 174, not a combined
            total, and no such combined figure is published. The
            server-side crawler shell (server/seo.ts) still needs the
            matching extension — this section is the client-rendered
            copy of it. */}
        <section className="mt-8 rounded-xl border border-border bg-card p-5 md:p-6" data-testid="para-ssr-summary" aria-label="Para sport in brief">
          <p className="font-display text-2xl font-semibold">Para sport in brief</p>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
            <li><b className="text-foreground">Paralympic Games:</b> India has won 60 Paralympic medals in total — 16 gold, 21 silver, 23 bronze — including 29 at Paris 2024 and 19 at Tokyo 2020.</li>
            <li><b className="text-foreground">Asian Para Games:</b> India won 114 medals at Aichi-Nagoya 2026 — 30 gold, 35 silver, 49 bronze — finishing 4th, the country&apos;s biggest Asian Para Games haul.</li>
            <li><b className="text-foreground">Commonwealth para events:</b> para sports are contested at the Commonwealth Games, and India&apos;s para medals there are counted in the Commonwealth Games record on the <Link href="/legacy" className="font-bold text-primary hover:underline">Legacy page</Link>.</li>
            <li><b className="text-foreground">Asian Para Games 2026 result:</b> 114 medals (30 gold, 35 silver, 49 bronze), 4th place, Aichi-Nagoya, 18–24 October 2026.</li>
          </ul>
          <p className="mt-3 text-sm font-bold">Para medals are counted separately. They are NOT part of the 1,507 three-Games archive total (Olympics 41, Asian Games 864, Commonwealth Games 602).</p>
        </section>

        {apgTable.length > 0 && (
          <section className="mt-8" aria-label="Aichi-Nagoya 2026 results" id="asian-para-games-medal-table">
            <SectionHead kicker="Aichi-Nagoya 2026 · Final results" title="Asian Para Games medal table" dek={`India finished ${apgRank === 1 ? "1st" : apgRank === 2 ? "2nd" : apgRank === 3 ? "3rd" : `${apgRank}th`} with ${apgTotal} medals — ${apgGold} gold, ${apgSilver} silver, ${apgBronze} bronze.`} />
            {/* v1.4.144 (item 11): participation context — verified figures
                only. 114 passes the 111 won at Hangzhou 2022 (ESPN, cited),
                so it is India's biggest Asian Para Games haul. */}
            <p className="mb-4 max-w-3xl text-base leading-relaxed text-muted-foreground">
              India&apos;s 114 medals are the country&apos;s biggest Asian Para Games haul, passing the 111 won at Hangzhou 2022. The 5th Asian Para Games ran 18–24 October 2026 in Aichi-Nagoya, Japan, with India finishing 4th on the table. Source for the Hangzhou comparison: <Src href={PARA_SRC.hangzhou}>ESPN</Src>
            </p>
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[560px] text-sm" data-testid="apg-medal-table">
                <thead><tr className="text-left text-xs uppercase tracking-[0.08em] text-muted-foreground">
                  <th className="px-4 py-3 font-bold">Rank</th><th className="px-4 py-3 font-bold">Nation</th>
                  <th className="px-4 py-3 text-right font-bold">Gold</th><th className="px-4 py-3 text-right font-bold">Silver</th><th className="px-4 py-3 text-right font-bold">Bronze</th><th className="px-4 py-3 text-right font-bold">Total</th>
                </tr></thead>
                <tbody>{apgTable.map(row => (
                  <tr key={row.nation} className={cn(row.nation === "India" && "bg-primary/10 font-bold")}>
                    <td className="px-4 py-2.5 tnum">{row.rank}</td>
                    <td className="px-4 py-2.5">{row.nation}</td>
                    <td className="px-4 py-2.5 text-right tnum">{row.gold}</td>
                    <td className="px-4 py-2.5 text-right tnum">{row.silver}</td>
                    <td className="px-4 py-2.5 text-right tnum">{row.bronze}</td>
                    <td className="px-4 py-2.5 text-right tnum">{row.total}</td>
                  </tr>))}</tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Top four nations.{apgUpdated ? ` Medal table last updated ${apgUpdated}.` : ""} Source: <Src href={apgSourceUrl}>{apgSourceName}</Src></p>
            {apgTopAthletes.length > 0 && <>
              <h3 className="mt-8 font-display text-xl font-semibold">Top athletes for India</h3>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3" data-testid="apg-top-athletes">
                {apgTopAthletes.map(a => {
                  // v1.4.144: the API resolves the profile slug
                  // server-side (the client never imports the roster);
                  // PEOPLE is the fallback for featured profiles.
                  const p = a.profileSlug ?? PEOPLE.find(x => x.name.toLowerCase() === a.name.toLowerCase())?.slug;
                  return (
                  <li key={a.name} className="rounded-lg border border-border bg-card p-4">
                    <p className="font-bold">{p ? <Link href={`/athletes/${p}`} className="hover:text-primary hover:underline">{a.name}</Link> : a.name}</p>
                    <p className="text-sm text-muted-foreground">{a.sport} · {a.event}</p>
                    <p className="mt-1 text-sm font-bold text-primary">{a.medal}</p>
                  </li>);
                })}
              </ul>
            </>}
            {/* v1.4.189 (C4): athlete-explorer fallback — when the API
                returns no top athletes, the explorer falls back to the
                seven Paris 2024 gold medallists (from the static PARIS
                list on this page), linked to profiles where one exists
                and plain text where it does not. Never a blank section. */}
            {apgTopAthletes.length === 0 && <>
              <h3 className="mt-8 font-display text-xl font-semibold">Athletes to know</h3>
              <p className="mt-1 text-sm text-muted-foreground">India&apos;s seven Paralympic champions from Paris 2024. Full profiles are being added — <Link href="/athletes" className="font-bold text-primary hover:underline">browse all athletes</Link>.</p>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3" data-testid="apg-athlete-fallback">
                {PARIS.filter(([, md]) => md === "G").map(([n, , sp, ev]) => {
                  const p = PEOPLE.find(x => x.name.toLowerCase() === n.toLowerCase())?.slug;
                  return (
                  <li key={n} className="rounded-lg border border-border bg-card p-4">
                    <p className="font-bold">{p ? <Link href={`/athletes/${p}`} className="hover:text-primary hover:underline">{n}</Link> : n}</p>
                    <p className="text-sm text-muted-foreground">{sp} · {ev}</p>
                    <p className="mt-1 text-sm font-bold text-primary">Gold — Paris 2024</p>
                  </li>);
                })}
              </ul>
            </>}
            {/* v1.4.144 (item 2): internal links from the medal table to
                the medal history, the Asian Games page and the Khelo
                India Para Games event page. */}
            <p className="mt-6 flex flex-wrap gap-2 text-sm">
              <span className="font-bold text-muted-foreground">More on Momentum India:</span>
              <Link href="/legacy" className="font-bold hover:text-primary hover:underline">India's medal legacy</Link>
              <Link href="/events/khelo-india-para-games-2026" className="font-bold hover:text-primary hover:underline">Khelo India Para Games</Link>
              <Link href="/events" className="font-bold hover:text-primary hover:underline">All events</Link>
            </p>
          </section>
        )}

        <div className="mt-12 grid gap-4 rounded-xl border border-border bg-card p-6 md:grid-cols-[auto_1fr] md:items-center md:p-8">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-indgreen/15 text-indgreen"><Trophy className="h-7 w-7" /></span>
          <div><Kicker className="text-gold-ink">Next up</Kicker><p className="mt-1 font-display text-2xl font-semibold">LA 2028 Paralympics, 15 to 28 August 2028</p>
            <p className="mt-1 text-muted-foreground">The next Paralympic Games, in Los Angeles. The badminton and table tennis Paralympic champions Pramod Bhagat and Bhavina Patel carried India's flag at Aichi-Nagoya 2026; between them they have won eight Asian Para Games medals. Sources: <Src href={PARA_SRC.flag}>The Tribune</Src> · <Src href={PARA_SRC.apg}>PIB</Src></p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {cd && !cd.done && <div className="flex gap-2 tnum" data-testid="la28p-countdown">{([["days", cd.d], ["hrs", cd.h], ["min", cd.m]] as const).map(([l, v]) => <div key={l} className="min-w-[4rem] rounded-lg bg-muted px-3 py-2 text-center"><p className="font-display text-2xl font-semibold">{String(v).padStart(2, "0")}</p><p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{l}</p></div>)}</div>}
              <CalButton evs={[KEY_EVENTS[2]]} name="la-2028-paralympics" />
            </div></div>
        </div>

        <SectionHead className="mt-16" kicker="Paris 2024" title={parisTitle} action={<Tabs tabs={[["all", "All"], ["G", "Gold"], ["S", "Silver"], ["B", "Bronze"]]} value={m} onChange={setM} className="border-none" />} />
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3" data-testid="paris-list">{list.map(([n, md, sp, ev], i) => (
          <li key={i} className="flex min-w-0 items-center gap-3 rounded-lg border border-border bg-card p-3"><span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold text-ink", MEDAL_BG[md])} aria-label={MEDAL_NAME[md]}>{md}</span>
            <span className="min-w-0"><span className="block font-bold">{n}</span><span className="block truncate text-sm text-muted-foreground">{sp} · {ev}</span></span></li>))}</ul>

        <div className="mt-16 grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHead kicker="Classification" title="What the letters mean" dek="Classification groups athletes with similar impairments so that results come down to skill and training." />
            <dl className="space-y-3">{CLASS_CODES.map(([k, v]) => <div key={k} className="rounded-lg border border-border p-4"><dt className="font-display text-xl font-semibold">{k}</dt><dd className="mt-1 text-sm text-muted-foreground">{v}</dd></div>)}</dl>
            <p className="mt-3 text-xs text-muted-foreground">Para sport is open to athletes with physical, visual or intellectual impairments. Each sport sets its own classes. Source: <Src href={PARA_SRC.ipc}>International Paralympic Committee</Src></p>
          </div>
          <div>
            <SectionHead kicker="Start here" title="How a para athlete gets going" />
            <ol className="space-y-3">{[
              ["Find a sport and a club", "Try several. Athletics, shooting, badminton, archery and table tennis have strong Indian pathways."],
              ["Get a medical diagnosis on file", "Classification needs medical records of the impairment. Keep certificates up to date."],
              ["Compete at state and national level", "Para nationals are run with the Paralympic Committee of India and state associations."],
              ["Get classified", "National classification comes first, then international classification before major Games."],
              ["Apply for support", "Top athletes can be picked for TOPS and Khelo India support, the same as Olympic athletes."],
            ].map(([t, d], i) => <li key={t} className="flex gap-4"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary font-bold text-primary-foreground">{i + 1}</span><div><p className="font-bold">{t}</p><p className="text-sm text-muted-foreground">{d}</p></div></li>)}</ol>
            <a href={PARA_SRC.pci} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-1.5 font-bold hover:text-primary"><Accessibility className="h-4 w-4" />Paralympic Committee of India<ExternalLink className="h-3.5 w-3.5" /></a>
          </div>
        </div>

        <SectionHead className="mt-16" kicker="Train" title={`${paraCentres.length} SAI centres with para disciplines`} action={<Link href="/facilities" className="text-sm font-bold hover:text-primary">All facilities</Link>} />
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{paraCentres.map(c => (
          <li key={c.n + c.s} className="rounded-lg border border-border bg-card p-4"><p className="font-bold">{c.n}</p><p className="text-sm text-muted-foreground">{c.s}</p>
            <div className="mt-2 flex flex-wrap gap-1">{c.d.filter(d => /para/i.test(d)).map(d => <span key={d} className="rounded bg-indgreen/15 px-2 py-0.5 text-xs font-bold text-indgreen">{d}</span>)}</div></li>))}</ul>
        {TRIALS.some(t => /para/i.test(t.sport)) && <p className="mt-4 text-sm">Open now: <a href={TRIALS.find(t => /para/i.test(t.sport))!.href} target="_blank" rel="noreferrer" className="font-bold text-primary">Para archery trials at NCOE Kolkata</a>. More on <a href={TRIALS_PAGE} target="_blank" rel="noreferrer" className="underline">SAI's trials page</a>.</p>}
      </Container>
    </>
  );
}

/* ================================================= Women in sport */
const OLY_RAW: string = (content as any).OLY_MEDALLISTS_RAW;
const WOMEN_OLY = OLY_RAW.split("\n").map(l => l.split("|")).filter(r => /women/i.test(r[4] ?? ""));
function seatTotals(list: SaiCentre[]) { let b = 0, g = 0; for (const c of list) for (const [, x, y] of c.seats ?? []) { b += x; g += y; } return { b, g }; }

export function WomenInSport() {
  const open = SAI.filter(c => c.st === "open");
  const nat = seatTotals(open);
  const byState = useMemo(() => {
    const m = new Map<string, SaiCentre[]>(); open.forEach(c => m.set(c.s, [...(m.get(c.s) ?? []), c]));
    return [...m.entries()].map(([s, cs]) => ({ s, ...seatTotals(cs) })).filter(x => x.b + x.g >= 100).map(x => ({ ...x, share: x.g / (x.b + x.g) })).sort((a, b) => b.share - a.share);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const topCentres = open.map(c => ({ c, ...seatTotals([c]) })).sort((a, b) => b.g - a.g).slice(0, 8);
  const women = PEOPLE.filter(p => !p.isTeam && (p.gender === "F" || p.career.some(c => /women/i.test(c.event)))).slice(0, 12);
  return (
    <>
      <PageHero kicker="Women in sport" img={RIMG.celebration} title={<>From Malleswari to Manu, <span className="text-saffron">she</span> changed Indian sport.</>}
        dek="Every Olympic medal Indian women have won, where girls can train, and how to keep young athletes safe." />
      <Container className="py-12 md:py-16">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {/* v1.4.189 (#18): the 43% share carries its denominator —
              3,315 girls' places out of 7,691 sanctioned places at
              open SAI centres, both computed from the data above. */}
          <Stat v={WOMEN_OLY.length} l="Olympic medals in women's events, since 2000" /><Stat v={`${Math.round(100 * nat.g / (nat.b + nat.g))}%`} l={`Share of SAI centre places for girls — ${(Number(nat.g ?? 0) || 0).toLocaleString("en-IN")} of ${(nat.b + (Number(nat.g) ?? 0) || 0).toLocaleString("en-IN")} sanctioned places`} />
          <Stat v={(Number(nat.g ?? 0) || 0).toLocaleString("en-IN")} l="Places for girls at open SAI centres" /><Stat v="2" l="Paralympic golds for Avani Lekhara, a first for an Indian woman" />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Sources: Momentum India Olympic medal data · <Src href="https://sportsauthorityofindia.nic.in/sai_new/public/assets/front/js/sai_centres_data.js">SAI centre data, 2025</Src> · <Src href={PARA_SRC.paris}>Olympics.com</Src></p>
        {/* v1.4.189 (C3): last-checked date per data cluster. The Olympic
            medals are final results, so they carry no check date — final
            standings do not go stale. The SAI places cluster carries
            the facilities list check date. */}
        <ul className="mt-3 space-y-1 text-xs text-muted-foreground" data-testid="women-last-checked">
          <li><b className="text-foreground">Olympic medals:</b> final results — Paris 2024 and earlier Games are over, so these standings do not change.</li>
          <li><b className="text-foreground">SAI girls&apos; places:</b> last checked {FAC_DATE} (SAI centre data, 2025).</li>
          <li><b className="text-foreground">Avani Lekhara:</b> Paris 2024, final — two golds, listed in the <Link href="/para" className="font-bold text-primary hover:underline">Para sport hub</Link>.</li>
        </ul>
        {/* M88: Avani Lekhara has no athlete profile on the site yet, so the
            stat links onward to where her record is listed instead of to a
            profile that does not exist. */}
        <p className="mt-2 text-sm text-muted-foreground">Avani Lekhara's Paris 2024 medals are listed in the <Link href="/para">Para sport hub</Link>.</p>

        <SectionHead className="mt-16" kicker="Olympic history" title="Every Olympic medal in a women's event" />
        <ol className="grid gap-3 md:grid-cols-2">{WOMEN_OLY.map(([y, md, n, sp, ev], i) => (
          <li key={i} className="relative flex items-center gap-4 rounded-lg border border-border bg-card p-4">
            <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold text-ink", MEDAL_BG[md as "G"])}>{md}</span>
            <div><p className="font-display text-xl font-semibold">{n}</p><p className="text-sm text-muted-foreground"><b className="tnum text-foreground">{y === "2020" ? "Tokyo 2020" : y}</b> · {sp} · {ev}</p></div></li>))}</ol>
        <p className="mt-3 text-sm text-muted-foreground">Manu Bhaker also won bronze in the mixed 10m air pistol with Sarabjot Singh at Paris 2024.</p>

        <div className="mt-16 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <SectionHead kicker="Opportunity" title="Girls' share of SAI places, by state" dek="States with at least 100 sanctioned places. The national figure is the dashed line." />
            <ul className="space-y-2" data-testid="girls-share">{byState.map(x => (
              <li key={x.s} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm"><span className="truncate font-bold">{x.s}</span>
                <span className="relative h-3 rounded-full bg-muted"><span className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${x.share * 100}%` }} />
                  <span className="absolute inset-y-[-3px] border-l-2 border-dashed border-foreground/60" style={{ left: `${100 * nat.g / (nat.b + nat.g)}%` }} /></span>
                <span className="text-right tnum">{Math.round(x.share * 100)}%</span></li>))}</ul>
              {/* M86: Rajasthan and Puducherry record 0 places for girls, so
                  their bars are 0% wide — the data, not a rendering fault. */}
              <p className="mt-3 text-xs text-muted-foreground">A state at 0% shows no bar because SAI data records no places for girls there — that is the data, not a display fault.</p>
          </div>
          <div>
            <SectionHead kicker="Most places for girls" title="Top SAI centres" />
            <ul className="divide-y divide-border rounded-lg border border-border">{topCentres.map(({ c, g }) => (
              <li key={c.n + c.s} className="flex items-center justify-between p-3"><span><b>{c.n}</b><span className="block text-xs text-muted-foreground">{c.s} · {c.t === "NCOE" ? "National Centre of Excellence" : "Training centre"}</span></span><span className="font-display text-xl font-semibold tnum">{g}</span></li>))}</ul>
            <Link href="/facilities" className="mt-3 inline-block text-sm font-bold hover:text-primary">Find a centre near you</Link>
          </div>
        </div>

        {/* v1.4.189 (C3): Emergency 112, visually separate and prominent
            — its own box, not a line inside the safety panel. */}
        <div className="mt-16 rounded-xl border-2 border-[hsl(2_75%_55%)] bg-[hsl(2_75%_55%/0.07)] p-5 md:p-6" role="note" data-testid="emergency-112">
          <p className="font-display text-2xl font-semibold">Emergency: call 112</p>
          <p className="mt-1 max-w-2xl text-muted-foreground">112 is India&apos;s national emergency number — police, fire and ambulance, from any phone, even without a SIM balance. If you or someone else is in immediate danger, call 112 first, then tell a trusted adult.</p>
        </div>

        <div className="mt-6 grid gap-6 rounded-xl border border-border bg-card p-6 md:grid-cols-[1.2fr_1fr] md:p-8">
          <div>
            <p className="flex items-center gap-2 font-display text-2xl font-semibold"><HeartHandshake className="h-6 w-6 text-primary" />Safe sport checklist for parents</p>
            <ul className="mt-4 space-y-2 text-sm">{[
              "Is there a woman coach or chaperone at training, in the hostel and on trips?",
              "Are changing rooms and hostel floors separate for girls?",
              "Does the academy have an internal complaints committee, and do athletes know who sits on it?",
              "Is one-to-one coaching held in open, visible spaces?",
              "Does the academy share travel plans and rooming lists with parents before tournaments?",
            ].map(q => <li key={q} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-indgreen" />{q}</li>)}</ul>
            <p className="mt-4 text-sm text-muted-foreground">Under-18 and parent guidance: see the <Link href="/pathway#parents" className="font-bold text-primary hover:underline">Pathway page, Parents&apos; corner</Link>.</p>
          </div>
          <div className="rounded-lg bg-muted p-5">
            <p className="font-bold">If something goes wrong</p>
            <p className="mt-2 text-sm text-muted-foreground">Any woman can file a sexual harassment complaint online through SHe-Box, the government&apos;s single-window portal, and track it.</p>
            <a href="https://shebox.wcd.gov.in" target="_blank" rel="noopener noreferrer" className={cn(btn, "mt-4")}>Open SHe-Box<ExternalLink className="h-4 w-4" /></a>
            <p className="mt-3 text-xs text-muted-foreground">Source: <Src href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2227013&reg=3&lang=1">PIB</Src>. In an emergency call 112.</p>
          </div>
        </div>

        {/* v1.4.189 (C3): report-safety resources, with a disclaimer.
            Momentum India runs no helpline and takes no reports. */}
        <div className="mt-6 rounded-xl border border-border bg-card p-5 md:p-6" data-testid="report-safety-resources">
          <p className="font-display text-2xl font-semibold">Where to report, and where to get help</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><b className="text-foreground">Emergency — call 112.</b> Police, fire and ambulance, from any phone.</li>
            <li><b className="text-foreground">SHe-Box.</b> The government&apos;s online portal for sexual harassment complaints — file and track a complaint at <a href="https://shebox.wcd.gov.in" target="_blank" rel="noopener noreferrer" className="font-bold text-primary hover:underline">shebox.wcd.gov.in</a>.</li>
            <li><b className="text-foreground">Internal complaints committee.</b> The POSH Act applies to every National Sports Federation — ask the academy or federation who sits on its committee and how to reach them.</li>
            <li><b className="text-foreground">SAI athlete wellbeing.</b> SAI&apos;s athlete wellbeing policy requires access to counselling — ask the centre who its safeguarding officer is.</li>
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Disclaimer: Momentum India does not run a helpline and cannot take, investigate or follow up on reports. These are official routes listed for information only. To tell us about an error on this page, use the <Link href="/contact" className="font-bold text-primary hover:underline">contact form</Link>.</p>
        </div>

        {women.length > 0 && <>
          <SectionHead className="mt-16" kicker="Spotlight" title="Women in Indian sport" />
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{women.map(p => (
            <li key={p.slug} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4"><Link href={`/athletes/${p.slug}`} className="min-w-0"><b className="block truncate hover:text-primary">{p.name}</b><span className="text-sm text-muted-foreground">{p.sport}</span></Link><Link href={`/athletes/${p.slug}`} className="text-xs font-bold text-primary hover:underline">Profile &rarr;</Link></li>))}</ul>
        </>}
      </Container>
    </>
  );
}


