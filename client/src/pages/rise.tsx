import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Link, useParams } from "wouter";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowRight, Building2, CalendarDays, ExternalLink, List, Mail, Map as MapIcon, MapPin, Navigation, Phone, RotateCcw, Search } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { usePrefs } from "@/lib/prefs";
import { Container, Kicker, SectionHead, Img, PageHero, MoreLink } from "@/components/site";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { PaginationControl } from "@/components/pagination-control";
import { ClaimDialog, FollowButton } from "@/components/action-buttons";
import {
  RIMG, SRC, SAI, ACADEMIES, STATES, FAC_SPORTS, stateCounts, sportCount, baseSport, KIC_TOTAL, KIC_STATES, FAC_DATE, finderPrefill, storyPrefill,
  OPEN_FACILITIES, cleanFacilityName, findFacilityBySlug,
  STORIES, REGIONS, HELPLINES, TRIALS, TRIALS_PAGE, TRIALS_DATE, DIRECTORY_TRIALS, SAI_DATA, mapsDir, mapsSearch, type SaiCentre, LADDER, SCHEMES, PARENT_FAQ, QUIZ, scoreQuiz, type Trait,
} from "@/data/rise";
import NotFound from "@/pages/not-found";

const Src = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline decoration-border underline-offset-2 hover:text-primary">{children}<ExternalLink className="h-3 w-3" /></a>
);
const Stat = ({ v, l, className }: { v: string | number; l: string; className?: string }) => (
  <div className={cn("rounded-lg border border-border bg-card p-4", className)}><p className="font-display text-3xl font-semibold tnum md:text-4xl">{v}</p><p className="mt-1 text-sm text-muted-foreground">{l}</p></div>
);

/* ===================================================== Pathway, quiz and parents */
function SportQuiz() {
  const [ans, setAns] = useState<(Trait | null)[]>(QUIZ.map(() => null));
  const done = ans.every(Boolean);
  const res = useMemo(() => (done ? scoreQuiz(ans as Trait[]) : []), [ans, done]);
  return (
    <div className="rounded-xl border border-border bg-card p-5 md:p-8" data-testid="sport-quiz">
      {/* v1.4.189 (C1): under-18 safeguards — guardian note before any
          contact collection (this tool collects no contact details at
          all), and the answers stay local. */}
      <p className="mb-4 text-sm text-muted-foreground">If you are under 18, do this with a parent or guardian. Your answers are saved locally in this browser — they are never sent to us or stored on our servers, and this tool has no submit button.</p>
      <div className="grid gap-6 md:grid-cols-2">
        {QUIZ.map((q, i) => (
          <fieldset key={q.q}><legend className="mb-2 font-bold">{i + 1}. {q.q}</legend>
            <div className="flex flex-wrap gap-2">{q.opts.map(([l, v]) => (
              <button key={v} type="button" data-testid={`quiz-${i}-${v}`} aria-pressed={ans[i] === v} onClick={() => setAns(a => a.map((x, j) => (j === i ? v : x)))}
                className={cn("rounded-full border px-3 py-1.5 text-sm transition", ans[i] === v ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground")}>{l}</button>))}
            </div>
          </fieldset>))}
      </div>
      <div className="mt-8 border-t border-border pt-6" aria-live="polite">
        {!done ? <p className="text-muted-foreground">Answer all four to see three sports worth trying. {ans.filter(Boolean).length} of 4 done.</p> : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="font-display text-2xl font-semibold">Three sports to try first</p>
              <button onClick={() => setAns(QUIZ.map(() => null))} className="mi-btn mi-btn--ghost"><RotateCcw className="h-4 w-4" />Start again</button></div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">{res.map((s, i) => (
              <Link key={s.n} href="/facilities" onClick={() => { finderPrefill.sport = s.fac; }} className="block rounded-lg border border-border p-4 transition hover:border-primary" data-testid={`quiz-result-${i}`}>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">Match {i + 1}</p><p className="mt-1 font-display text-xl font-semibold">{s.n}</p>
                <p className="mt-1 text-sm text-muted-foreground">{s.note}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary">
                  {sportCount(s.fac)} facilities offer it<ArrowRight className="h-4 w-4" /></span>
              </Link>))}</div>
            <p className="mt-4 text-xs text-muted-foreground">This is a starting point for a conversation, not a talent test. Ask a qualified coach to assess your child.</p>
            <p className="mt-2 text-xs text-muted-foreground">Saved locally: your answers stay in this browser unless you choose to share them — nothing here is sent to us.</p>
          </>)}
      </div>
    </div>
  );
}

/* v1.4.189 (C1): source dates for the scheme cards, taken only from
   each scheme's own description in client/src/data/rise.ts — TOPS has
   run since September 2014, Khelo Bharat Niti launched 10 July 2025,
   the Khelo India Games card cites the 2025 youth edition. The two
   Khelo India cards carry no date in their description or source, so
   they say so rather than carrying a guessed date. */
const SCHEME_DATES: Record<string, string> = {
  "Khelo India Games": "2025 youth edition",
  "Target Olympic Podium Scheme": "Running since September 2014",
  "Khelo Bharat Niti 2025": "Launched 10 July 2025",
};

export function Pathway() {
  return (
    <>
      <PageHero kicker="For young athletes and parents" img={RIMG.youth} title="From the school ground to the podium"
        dek="How talent is found in India, the support available at each stage, and how to find the right sport and the right centre." />
      <Container className="py-12 md:py-16">
        <SectionHead kicker="The pathway" title="Six steps most Indian medallists took" />
        <ol className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
          {LADDER.map((s, i) => (
            <li key={s.t} className="relative rounded-lg border border-border bg-card p-4">
              <span className="font-display text-4xl font-semibold text-primary tnum">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-2 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">{s.age}</p>
              <p className="font-display text-lg font-semibold leading-tight">{s.t}</p><p className="mt-2 text-sm text-muted-foreground">{s.d}</p>
            </li>))}
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">Sources: <Src href={SRC.kiHow}>Khelo India guide</Src> · <Src href={SRC.kiScholar}>Lok Sabha reply on Khelo India support</Src> · <Src href={SRC.topsLs}>Lok Sabha reply on TOPS</Src></p>

        <SectionHead className="mt-16" kicker="Find my sport" title="Which sport suits your child?" dek="Four quick questions. The results link to centres that offer each sport." />
        <SportQuiz />

        <SectionHead className="mt-16" kicker="Support" title="Schemes worth knowing" />
        <div className="mb-6"><TrialsPanel compact /></div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SCHEMES.map(s => (
            <div key={s.t} className="flex flex-col rounded-lg border border-border bg-card p-5">
              <p className="font-display text-xl font-semibold">{s.t}</p><p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-primary">{s.who}</p>
              <p className="mt-3 flex-1 text-muted-foreground">{s.what}</p><p className="mt-4 text-xs text-muted-foreground"><Src href={s.href}>{s.src}</Src></p>
              {/* v1.4.189 (C1): a source date beside every scheme card.
                  Dates come only from the scheme's own description or
                  its linked source — where the source gives no date the
                  card says so instead of guessing one. */}
              <p className="mt-1 text-xs text-muted-foreground" data-testid={`scheme-date-${s.t.replace(/\W+/g, "-").toLowerCase()}`}>Source date: {SCHEME_DATES[s.t] ?? "Not stated in the source"}</p>
            </div>))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Scheme details are as published in the sources linked on each card. Dates are taken from the scheme&apos;s own description; where the source gives no date, the card says so.</p>

        <div className="mt-10 rounded-xl border border-border bg-card p-5 md:p-6" data-testid="find-a-centre-cta">
          <p className="font-display text-2xl font-semibold">Find a centre near you</p>
          <p className="mt-1 max-w-2xl text-muted-foreground">Every SAI centre and Khelo India academy in one place, with directions, regional contacts and open selection trials.</p>
          <div className="mt-4"><MoreLink href="/facilities">Find facilities in your state</MoreLink></div>
        </div>

        <div className="mt-16 grid gap-10 lg:grid-cols-[1fr_1.4fr]" id="parents">
          <div className="overflow-hidden rounded-xl"><div className="aspect-[4/3]"><Img src={RIMG.academy} alt="A parent and child walking into an indoor sports academy (illustrative image)" /></div></div>
          <div>
            <Kicker className="text-gold-ink">Parents' corner</Kicker>
            <h2 className="mt-2 font-display text-[clamp(1.6rem,1.1rem+1.8vw,2.6rem)] font-semibold leading-tight">Questions parents ask most</h2>
            <Accordion type="single" collapsible className="mt-4">
              {PARENT_FAQ.map(([q, a, s], i) => (
                <AccordionItem key={q} value={`p${i}`}><AccordionTrigger className="text-left font-bold" data-testid={`parent-q-${i}`}>{q}</AccordionTrigger>
                  <AccordionContent className="text-base text-muted-foreground">{a}{s && <span className="mt-2 block text-xs"><Src href={s[1]}>{s[0]}</Src></span>}</AccordionContent></AccordionItem>))}
            </Accordion>
          </div>
        </div>
        <div className="mt-14 rounded-xl border border-border bg-card p-5 md:p-8" data-testid="pathway-safety-checklist">
          <Kicker className="text-gold-ink">Safety checklist</Kicker>
          <h2 className="mt-2 font-display text-[clamp(1.6rem,1.1rem+1.8vw,2.6rem)] font-semibold leading-tight">Before your child joins a centre</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">Ask these five questions at any academy or centre — and walk away from one that cannot answer them. The full safe-sport guidance, including what to do if something goes wrong, is on the <Link href="/women" className="font-bold text-primary hover:underline">Women in sport page</Link>.</p>
          <ul className="mt-4 space-y-2 text-sm">{[
            "Is there a woman coach or chaperone at training, in the hostel and on trips?",
            "Are changing rooms and hostel floors separate for girls?",
            "Does the academy have an internal complaints committee, and do athletes know who sits on it?",
            "Is one-to-one coaching held in open, visible spaces?",
            "Does the academy share travel plans and rooming lists with parents before tournaments?",
          ].map(q => <li key={q} className="flex gap-2"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-indgreen/15 text-xs font-bold text-indgreen">✓</span>{q}</li>)}</ul>
        </div>
        <div className="mt-14 flex flex-wrap gap-4"><MoreLink href="/facilities">Find facilities in your state</MoreLink><MoreLink href="/stories">Read how champions started</MoreLink></div>
        <section className="mt-14 border-t border-border pt-8" aria-label="Sources">
          <SectionHead kicker="Sources" title="Where the pathway figures come from" />
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Src href={SRC.kiHow}>Khelo India guide — how to become a Khelo India athlete</Src></li>
            <li><Src href={SRC.kiScholar}>Lok Sabha reply on Khelo India support</Src></li>
            <li><Src href={SRC.topsLs}>Lok Sabha reply on TOPS</Src></li>
            <li><Src href={SRC.tops}>Sports Authority of India — Target Olympic Podium Scheme</Src></li>
            <li><Src href={SAI_DATA}>SAI centre data, 2025</Src> — centres, regions and sanctioned places on the <Link href="/facilities" className="font-bold text-primary hover:underline">Facilities page</Link></li>
          </ul>
        </section>
      </Container>
    </>
  );
}

/* ===================================================== Facilities finder */
const TYPE_LABEL = { NCOE: "National Centre of Excellence", STC: "SAI Training Centre", Extension: "SAI extension centre" } as const;
const TYPE_COLOR = { NCOE: "var(--mi-saffron-text)", STC: "var(--mi-blue-800)", Extension: "var(--mi-green-ui)" } as const;

function CentreMap({ list, onPick, theme }: { list: SaiCentre[]; onPick: (c: SaiCentre) => void; theme: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const tiles = useRef<L.TileLayer | null>(null);
  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { scrollWheelZoom: false, attributionControl: true, zoomControl: false }).setView([22.6, 80.5], 4.6);
    L.control.zoom({ position: "topright" }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current?.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    if (!map.current) return;
    tiles.current?.remove();
    tiles.current = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom: 18, className: theme === "dark" ? "map-dark" : "",
    }).addTo(map.current);
  }, [theme]);
  useEffect(() => {
    if (!layer.current || !map.current) return;
    layer.current.clearLayers();
    const pts = list.filter(c => c.ll);
    pts.forEach(c => {
      const m = L.circleMarker(c.ll!, { radius: c.t === "NCOE" ? 8 : 6, color: "#fff", weight: 1.5, fillColor: TYPE_COLOR[c.t], fillOpacity: 0.95 });
      m.bindTooltip(`<b>${c.n}</b><br/>${TYPE_LABEL[c.t]} · ${c.s}`, { direction: "top", offset: [0, -6] });
      m.on("click", () => onPick(c));
      m.addTo(layer.current!);
    });
    if (pts.length) map.current.fitBounds(L.latLngBounds(pts.map(c => c.ll!)).pad(0.15), { maxZoom: 9 });
  }, [list, onPick]);
  return (
    <div className="relative isolate z-0 overflow-hidden rounded-xl border border-border">
      <style>{`.map-dark{filter:invert(1) hue-rotate(180deg) brightness(.85) contrast(.9)}`}</style>
      <div ref={el} className="h-[520px] w-full bg-muted" data-testid="centre-map" role="region" aria-label="Map of SAI centres" />
      <div className="pointer-events-none absolute left-3 top-3 z-[500] flex flex-col gap-1 rounded-md bg-background/90 p-2 text-xs shadow">
        {(Object.keys(TYPE_COLOR) as (keyof typeof TYPE_COLOR)[]).map(k => <span key={k} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: TYPE_COLOR[k] }} />{TYPE_LABEL[k]}</span>)}
      </div>
    </div>
  );
}

function CentreSheet({ c, onClose }: { c: SaiCentre | null; onClose: () => void }) {
  const r = c?.rg ? REGIONS[c.rg] : undefined;
  const seats = c?.seats ?? [];
  return (
    <Sheet open={!!c} onOpenChange={o => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg" data-testid="centre-sheet">
        {c && <>
          <SheetHeader className="text-left">
            <span className="w-fit rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white" style={{ background: TYPE_COLOR[c.t] }}>{TYPE_LABEL[c.t]}</span>
            <SheetTitle className="font-display text-3xl">{c.n}</SheetTitle>
            <SheetDescription className="flex items-center gap-1"><MapPin className="h-4 w-4" />{c.s}</SheetDescription>
            <p className="mt-2 text-xs text-muted-foreground">Confirm before you travel — check with the regional centre that this centre is open and running your sport.</p>
          </SheetHeader>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <a href={mapsDir(c)} target="_blank" rel="noreferrer" data-testid="link-directions" className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"><Navigation className="h-4 w-4" />Directions</a>
            <a href={TRIALS_PAGE} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-bold hover:border-foreground"><CalendarDays className="h-4 w-4" />Selection trials</a>
          </div>

          <section className="mt-8">
            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Who to contact</h3>
            {r ? <div className="mt-2 rounded-lg border border-border p-4">
              <p className="font-bold">{r.name}</p><p className="mt-1 text-sm text-muted-foreground">{r.addr}</p>
              {r.states && <p className="mt-1 text-xs text-muted-foreground">Covers {r.states}</p>}
              <a href={r.href} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-bold hover:text-primary">Regional centre page<ExternalLink className="h-3.5 w-3.5" /></a>
            </div> : <p className="mt-2 text-sm text-muted-foreground">Regional office not listed. Use SAI's head office contact below.</p>}
            <ul className="mt-3 space-y-2">{HELPLINES.map(h => (
              <li key={h.t}><a href={h.href} target={h.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="flex items-center gap-3 rounded-lg border border-border p-3 hover:border-primary">
                {h.href.startsWith("tel") ? <Phone className="h-4 w-4 shrink-0 text-primary" /> : h.href.startsWith("mailto") ? <Mail className="h-4 w-4 shrink-0 text-primary" /> : <Building2 className="h-4 w-4 shrink-0 text-primary" />}
                <span className="min-w-0"><span className="block text-sm font-bold">{h.v}</span><span className="block text-xs text-muted-foreground">{h.t} · {h.note}</span></span></a></li>))}</ul>
            <p className="mt-3 text-xs text-muted-foreground">SAI does not publish a phone number or email for individual centres. The regional centre manages admissions for the centres in its area.</p>
          </section>

          <section className="mt-8">
            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Sports and sanctioned places</h3>
            {(() => {
              /* M67 (v1.4.75): several centres — all 10 open extension centres
                 included — publish seat rows that are all zero. A table of
                 zeroes reads as data; show only rows with places, and say so
                 plainly when SAI has published none. */
              const rows = seats.filter(([, b, g]) => b > 0 || g > 0);
              const rb = rows.reduce((t, [, b]) => t + b, 0), rg = rows.reduce((t, [, , g]) => t + g, 0);
              if (seats.length && rows.length === 0) return <p className="mt-2 text-sm text-muted-foreground">SAI lists {c.d.join(", ")} here but has not published sanctioned places for this centre. Source: <Src href={SAI_DATA}>SAI centre data, 2025</Src>.</p>;
              return seats.length ? <>
                <table className="mt-2 w-full text-sm">
                  <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="py-2 font-bold">Sport</th><th className="py-2 text-right font-bold">Boys</th><th className="py-2 text-right font-bold">Girls</th></tr></thead>
                  <tbody>{rows.map(([d, b, g]) => <tr key={d} className="border-b border-border/60"><td className="py-2">{d}</td><td className="py-2 text-right tnum">{b}</td><td className="py-2 text-right tnum">{g}</td></tr>)}</tbody>
                  <tfoot><tr className="font-bold"><td className="py-2">Total</td><td className="py-2 text-right tnum">{rb}</td><td className="py-2 text-right tnum">{rg}</td></tr></tfoot>
                </table>
                <p className="mt-2 text-xs text-muted-foreground">Places approved by SAI for each sport. Source: <Src href={SAI_DATA}>SAI centre data, 2025</Src>.</p>
              </> : <div className="mt-2 flex flex-wrap gap-1">{c.d.map(d => <span key={d} className="rounded bg-muted px-2 py-0.5 text-xs">{d}</span>)}</div>;
            })()}
          </section>

          <ClaimCta listing={`SAI ${TYPE_LABEL[c.t]}, ${c.n}, ${c.s}`} kind="sai" />
          <section className="mt-8 rounded-lg bg-muted p-4 text-sm">
            <p className="font-bold">How to get in</p>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-muted-foreground">
              <li>Watch SAI's selection trials page for your sport and age group.</li>
              <li>Attend the trial with proof of age, ID and your competition certificates.</li>
              <li>Selected athletes are offered a place, many of them residential.</li>
            </ol>
          </section>
        </>}
      </SheetContent>
    </Sheet>
  );
}

function ClaimCta({ listing, kind, inline }: { listing: string; kind: "sai" | "academy"; inline?: boolean }) {
  const [open, setOpen] = useState(false);
  return (<>
    {inline ? <button onClick={() => setOpen(true)} data-testid="button-claim" className="inline-flex items-center gap-1 text-sm font-bold text-muted-foreground hover:text-primary">Run this academy? Add contacts</button>
      : <div className="mt-8 rounded-lg border border-dashed border-border p-4 text-sm"><p className="font-bold">Coach or administrator here?</p><p className="mt-1 text-muted-foreground">Add a direct phone, email, fees and coaches. We verify every update before it's published.</p>
        <button onClick={() => setOpen(true)} data-testid="button-claim" className="mt-3 rounded-full border border-border px-4 py-2 font-bold hover:border-primary">Update this listing</button></div>}
    <ClaimDialog listing={listing} kind={kind} open={open} setOpen={setOpen} />
  </>);
}

/* B52 (v1.4.75): the old panel headed 3–7 Oct 2026 notices "Open" with a
   badge claiming "5 notices" while only 3 were listed. The badge now counts
   exactly what is shown, the heading makes no open/closed claim SAI's
   notices do not support, and the two dated trial mentions from the
   verified events directory notes are listed alongside. */
export function TrialsPanel({ compact }: { compact?: boolean }) {
  const shown = TRIALS.slice(0, compact ? 3 : undefined);
  return (
    <div className="rounded-xl border border-border bg-card p-4" data-testid="trials-panel">
      <div className="flex items-center justify-between gap-2"><h3 className="font-display text-xl font-semibold">Selection trial notices</h3><span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">Archived · Oct–Dec 2026</span></div>
      <p className="mt-1.5 text-xs text-muted-foreground">The Oct–Dec 2026 notices below have passed. Check <Src href={TRIALS_PAGE}>SAI&apos;s official selection trials portal</Src> for new 2027 windows before travelling.</p>
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-bold text-primary hover:underline">View archived Oct–Dec 2026 notices ({TRIALS.length + DIRECTORY_TRIALS.length})</summary>
        <ul className="mt-2 divide-y divide-border">{shown.map(t => (
          <li key={t.href} className="py-2"><a href={t.href} target="_blank" rel="noreferrer" className="group block">
            <span className="flex items-center justify-between gap-2"><span className="text-sm font-bold group-hover:text-primary">{t.sport}</span><span className="text-xs text-muted-foreground tnum">{t.d}</span></span>
            <span className="block text-xs text-muted-foreground">{t.t}</span></a></li>))}</ul>
        {compact && <p className="mt-2 text-xs"><Link href="/facilities" className="font-bold text-primary hover:underline">See all {TRIALS.length} archived SAI notices on Facilities →</Link></p>}
        <p className="mt-2 text-xs text-muted-foreground">From <Src href={TRIALS_PAGE}>SAI selection trials</Src>, last checked {TRIALS_DATE}.</p>
        <div className="mt-3 border-t border-border pt-3">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Past trials noted in the directory</p>
          <ul className="mt-2 space-y-2">{DIRECTORY_TRIALS.map(t => (
            <li key={t.t} className="text-sm"><span className="font-bold">{t.sport}</span><span className="text-muted-foreground"> — {t.t}</span><span className="block text-xs text-muted-foreground tnum">{t.d} · {t.place} · Past window</span></li>))}</ul>
          <p className="mt-2 text-xs text-muted-foreground"><Link href="/events" className="font-bold text-primary hover:underline">Browse upcoming 2027 events →</Link></p>
        </div>
      </details>
    </div>
  );
}

export function Facilities() {
  const { theme } = usePrefs();
  const [state, setState] = useState<string>(finderPrefill.state ?? "all");
  const [sport, setSport] = useState<string>(finderPrefill.sport ?? "all");
  const [kind, setKind] = useState<"all" | "sai" | "ki">("all");
  const [view, setView] = useState<"list" | "map">("list");
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<SaiCentre | null>(null);
  const [saiPage, setSaiPage] = useState(1);
  const [kiPage, setKiPage] = useState(1);
  useEffect(() => { finderPrefill.sport = undefined; finderPrefill.state = undefined; }, []);
  /* v1.4.189 (C2): filter URL state, mirroring the /athletes pattern
     (replaceState — no history spam): a shared link re-applies the
     same filters. Values are validated against the live lists;
     invalid values are dropped, never applied. */
  const [urlRestored, setUrlRestored] = useState(false);
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const st = params.get("state");
      if (st && STATES.includes(st)) setState(st);
      const sp = params.get("sport");
      if (sp && FAC_SPORTS.includes(sp)) setSport(sp);
      const k = params.get("kind");
      if (k === "sai" || k === "ki") setKind(k);
      const v = params.get("view");
      if (v === "map" || v === "list") setView(v);
      const qq = params.get("q");
      if (qq) setQ(qq);
    } catch {
      /* unreadable URL — start unfiltered */
    }
    setUrlRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!urlRestored) return;
    try {
      const params = new URLSearchParams();
      if (state !== "all") params.set("state", state);
      if (sport !== "all") params.set("sport", sport);
      if (kind !== "all") params.set("kind", kind);
      if (view !== "list") params.set("view", view);
      if (q.trim()) params.set("q", q.trim());
      const qs = params.toString();
      const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", url);
    } catch {
      /* history unavailable — filters still work in-memory */
    }
  }, [state, sport, kind, view, q, urlRestored]);
  const hasSport = (d: string[]) => sport === "all" || d.some(x => baseSport(x) === sport);
  const match = (s: string) => !q || s.toLowerCase().includes(q.toLowerCase());
  /* M71 (v1.4.75): search used to match name/state only. A sport term now
     matches too, against the centre's own discipline list. */
  const matchSport = (d: string[]) => !q || d.some(x => x.toLowerCase().includes(q.toLowerCase()));
  const sai = useMemo(() => SAI.filter(x => x.st === "open" && (state === "all" || x.s === state) && hasSport(x.d) && (match(x.n) || match(x.s) || matchSport(x.d))).sort((a, b) => a.t.localeCompare(b.t) || a.s.localeCompare(b.s)), [state, sport, q]);
  const ki = ACADEMIES.filter(x => (state === "all" || x.s === state) && hasSport(x.d) && (match(x.n) || match(x.dist) || match(x.s) || matchSport(x.d)));
  // Facilities pagination (v1.3.12): 12 per page per list, reset on any filter change.
  useEffect(() => { setSaiPage(1); setKiPage(1); }, [state, sport, kind, q]);
  const FAC_PAGE_SIZE = 12;
  const saiPageShown = Math.min(saiPage, Math.max(1, Math.ceil(sai.length / FAC_PAGE_SIZE)));
  const kiPageShown = Math.min(kiPage, Math.max(1, Math.ceil(ki.length / FAC_PAGE_SIZE)));
  const saiPageList = sai.slice((saiPageShown - 1) * FAC_PAGE_SIZE, saiPageShown * FAC_PAGE_SIZE);
  const kiPageList = ki.slice((kiPageShown - 1) * FAC_PAGE_SIZE, kiPageShown * FAC_PAGE_SIZE);
  const ranking = STATES.map(s => ({ s, ...stateCounts(s) })).map(r => ({ ...r, tot: r.ncoe + r.stc + r.ext + r.acad })).sort((a, b) => b.tot - a.tot);
  /* M68 (v1.4.75): the map plots 98 of the 99 open SAI centres — Cooch
     Behar NCOE (West Bengal) has no coordinates in SAI's data. Name it
     instead of leaving a silent 98-vs-99 gap. */
  const unplotted = sai.filter(x => !x.ll);
  const max = ranking[0].tot;
  const champs = STORIES.filter(s => state === "all" || s.state === state);
  const c = state === "all" ? null : stateCounts(state);
  const onPick = useCallback((x: SaiCentre) => setPick(x), []);
  /* v1.4.189 (C2): data-quality report, computed from the same data
     the lists render — never hardcoded. Open SAI centres without
     coordinates (Cooch Behar), academies without coordinates (the
     official list publishes none), and listings without sports. The
     data carries no per-listing last_verified field, so no
     last-verified date is shown on a listing — the list-level check
     date (FAC_DATE) is the only date the data supports. */
  const saiOpen = SAI.filter(x => x.st === "open");
  /* v1.4.189 (#15): the open-SAI split, computed from the same data
     — 25 NCOE + 64 STC + 10 extension = 99. Never hardcoded: a
     list change moves these with it. */
  const ncoeOpen = saiOpen.filter(x => x.t === "NCOE").length;
  const stcOpen = saiOpen.filter(x => x.t === "STC").length;
  const extOpen = saiOpen.filter(x => x.t === "Extension").length;
  const dq = useMemo(() => ({
    openSai: saiOpen.length,
    academies: ACADEMIES.length,
    noCoordSai: saiOpen.filter(x => !x.ll),
    noCoordAcad: ACADEMIES.length,
    noSportSai: saiOpen.filter(x => !x.d.length),
    noSportAcad: ACADEMIES.filter(x => !x.d.length),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <PageHero kicker="Facilities" img={RIMG.academy} title="Find a training centre near you"
        dek={`Every SAI centre and Khelo India academy in one place, with directions, regional contacts and open selection trials. Official lists as of ${FAC_DATE}.`} />
      <Container className="py-10 md:py-14">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat v={ncoeOpen} l="SAI National Centres of Excellence open" />
          <Stat v={stcOpen + extOpen} l={`SAI training and extension centres open (${stcOpen} Training Centres + ${extOpen} extension centres)`} />
          <Stat v={ACADEMIES.length} l="Khelo India academies (state-wise list)" />
          <Stat v={(Number(KIC_TOTAL ?? 0) || 0).toLocaleString("en-IN")} l={`Khelo India Centres — programme count, not listings — across ${KIC_STATES} states and UTs`} />
        </div>
        {/* v1.4.189 (#15): the 313 directory listings are the 99 open
            SAI centres plus the 214 Khelo India academies. The 1,066
            Khelo India Centres are a programme-wide count from the
            Khelo India scheme, NOT individual listings on this page —
            they must never be added to the 313. */}
        <p className="mt-4 text-sm text-muted-foreground" data-testid="facility-totals">{(dq.openSai + (Number(dq.academies) ?? 0) || 0).toLocaleString("en-IN")} verified listings — {saiOpen.length} open SAI centres ({ncoeOpen} National Centres of Excellence, {stcOpen} Training Centres, {extOpen} extension centres) + {ACADEMIES.length} Khelo India academies. The {(Number(KIC_TOTAL ?? 0) || 0).toLocaleString("en-IN")} Khelo India Centres are a programme count, not listings on this page. · Official lists checked {FAC_DATE}</p>

        <div className="sticky top-16 z-20 mt-8 grid min-w-0 gap-3 rounded-xl border border-border bg-background/95 p-3 backdrop-blur md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.2fr_auto_auto]">
          <label className="min-w-0 text-sm"><span className="sr-only">State</span>
            <select data-testid="select-state" value={state} onChange={e => setState(e.target.value)} className="h-10 min-w-0 w-full rounded-md border border-border bg-card px-3"><option value="all">All states and UTs</option>{STATES.map(s => <option key={s}>{s}</option>)}</select></label>
          <label className="min-w-0 text-sm"><span className="sr-only">Sport</span>
            <select data-testid="select-sport" value={sport} onChange={e => setSport(e.target.value)} className="h-10 min-w-0 w-full rounded-md border border-border bg-card px-3"><option value="all">All sports</option>{FAC_SPORTS.map(s => <option key={s}>{s}</option>)}</select></label>
          <label className="relative min-w-0 text-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><span className="sr-only">Search by city, sport or name</span>
            <input data-testid="input-facility" value={q} onChange={e => setQ(e.target.value)} placeholder="City, sport or centre" className="h-10 min-w-0 w-full rounded-md border border-border bg-card pl-9 pr-3" /></label>
          <div className="flex gap-1 rounded-md bg-muted p-1 text-sm">{([["all", "All"], ["sai", "SAI"], ["ki", "Khelo India"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={cn("min-h-[38px] flex-1 whitespace-nowrap rounded px-3 py-1.5 font-bold", kind === k ? "bg-background shadow-sm" : "text-muted-foreground")}>{l}</button>))}</div>
          <div className="flex gap-1 rounded-md bg-muted p-1 text-sm">{([["list", "List", List], ["map", "Map", MapIcon]] as const).map(([k, l, I]) => (
            <button key={k} data-testid={`view-${k}`} onClick={() => setView(k)} aria-pressed={view === k} className={cn("inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded px-3 py-1.5 font-bold", view === k ? "bg-background shadow-sm" : "text-muted-foreground")}><I className="h-4 w-4" />{l}</button>))}</div>
        </div>

        <div className="mt-6 rounded-xl border border-border bg-card p-5" data-testid="before-you-go">
          <p className="font-display text-xl font-semibold">Before you go</p>
          <p className="mt-1 text-sm text-muted-foreground">Confirm before you travel: check with the regional centre that the centre is still open and running your sport, check trial dates on SAI&apos;s selection trials page, and check the address — map pins may mark the city rather than the exact gate, and details change without notice.</p>
        </div>

        {c && <div className="mt-6 flex flex-wrap gap-2 text-sm" data-testid="state-summary"><span className="font-bold">{state}:</span>
          <span className="rounded-full bg-muted px-3 py-1">{c.ncoe} NCOE</span><span className="rounded-full bg-muted px-3 py-1">{c.stc} training centres</span><span className="rounded-full bg-muted px-3 py-1">{c.ext} extension centres</span><span className="rounded-full bg-muted px-3 py-1">{c.acad} Khelo India academies</span></div>}

        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            <p className="mb-4 text-sm text-muted-foreground" data-testid="facility-count">{view === "map" ? `${sai.filter(x => x.ll).length} of ${sai.length} SAI centres on the map${unplotted.length ? ` — not plotted: ${unplotted.map(x => `${x.n} (${x.s})`).join(", ")}` : ""}` : `${(kind !== "ki" ? sai.length : 0) + (kind !== "sai" ? ki.length : 0)} results`}{sport !== "all" && <> for <b className="text-foreground">{sport}</b></>}</p>
            {view === "map" ? <>
              <CentreMap list={sai} onPick={onPick} theme={theme} />
              <p className="mt-2 text-xs text-muted-foreground">Tap a dot for contacts, places and directions. Khelo India academies are not on the map because the official list has no coordinates.{unplotted.length > 0 && <> {unplotted.map(x => `${x.n} (${x.s})`).join(", ")} {unplotted.length === 1 ? "has" : "have"} no coordinates in SAI's data, so {unplotted.length === 1 ? "it is" : "they are"} not plotted — find {unplotted.length === 1 ? "it" : "them"} in the list view.</>} Base map from OpenStreetMap; international boundaries are not authenticated by the Survey of India and are shown for orientation only.</p>
            </> : <>
            {kind !== "ki" && sai.length > 0 && <>
              <h3 className="mb-3 font-display text-xl font-semibold">Sports Authority of India centres</h3>
              <ul className="grid gap-3 sm:grid-cols-2">{saiPageList.map(x => {
                const seats = x.seats?.reduce((t, [, b, g]) => t + b + g, 0);
                return (
                <li key={x.t + x.n + x.s} className="flex flex-col rounded-lg border border-border bg-card p-4">
                  <span className="w-fit rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white" style={{ background: TYPE_COLOR[x.t] }}>{TYPE_LABEL[x.t]}</span>
                  <p className="mt-2 font-display text-lg font-semibold"><button type="button" onClick={() => setPick(x)} className="text-left hover:text-primary hover:underline">{cleanFacilityName(x.n)}</button></p><p className="flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{x.s}{x.rg && REGIONS[x.rg] && <> · {REGIONS[x.rg].name.replace(/^(Netaji Subhash |SAI )/, "")}</>}</p>
                  <div className="mt-2 flex flex-wrap gap-1">{x.d.map(d => <span key={d} className={cn("rounded px-1.5 py-0.5 text-xs", baseSport(d) === sport ? "bg-primary/15 font-bold text-foreground" : "bg-muted text-muted-foreground")}>{d}</span>)}</div>
                  <p className="mt-2 text-xs text-muted-foreground">Confirm before you travel — check with the regional centre.</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-sm">
                    {seats ? <span className="text-xs text-muted-foreground tnum">{seats} sanctioned places</span> : <span />}
                    <span className="flex items-center gap-3">
                      <a href={mapsDir(x)} target="_blank" rel="noreferrer" className="inline-flex min-h-[38px] items-center gap-1 px-1.5 font-bold hover:text-primary"><Navigation className="h-3.5 w-3.5" />Directions</a>
                      <button data-testid={`contact-${x.n.replace(/\W+/g, "-")}`} onClick={() => setPick(x)} className="inline-flex min-h-[38px] items-center gap-1 px-2 font-bold text-primary hover:underline"><Phone className="h-3.5 w-3.5" />Contact</button>
                    </span>
                  </div>
                </li>); })}</ul>
              <PaginationControl page={saiPageShown} setPage={setSaiPage} pageSize={FAC_PAGE_SIZE} totalItems={sai.length} label="SAI centres" alwaysShow /></>}
            {kind !== "sai" && ki.length > 0 && <>
              <h3 className="mb-3 mt-8 font-display text-xl font-semibold">Khelo India academies</h3>
              <ul className="divide-y divide-border rounded-lg border border-border bg-card">{kiPageList.map(x => (
                <li key={x.s + x.dist + x.n} className="grid gap-2 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div><p className="font-bold">{cleanFacilityName(x.n)}</p><p className="text-sm text-muted-foreground">{x.dist}, {x.s}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">{x.d.map(d => <span key={d} className={cn("rounded px-1.5 py-0.5 text-xs", baseSport(d) === sport ? "bg-primary/15 font-bold" : "bg-muted text-muted-foreground")}>{d}</span>)}</div>
                    <p className="mt-1.5 text-xs text-muted-foreground">Confirm before you travel — check with the academy first.</p></div>
                  <a href={mapsSearch(`${x.n.replace(/\(.*?\)/g, "")} ${x.dist} ${x.s}`)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-bold hover:text-primary sm:justify-self-end"><Navigation className="h-3.5 w-3.5" />Find on map</a>
                  <span className="sm:col-span-2"><ClaimCta inline listing={`Khelo India academy: ${x.n}, ${x.dist}, ${x.s}`} kind="academy" /></span>
                </li>))}</ul>
              <PaginationControl page={kiPageShown} setPage={setKiPage} pageSize={FAC_PAGE_SIZE} totalItems={ki.length} label="Khelo India academies" alwaysShow />
              <p className="mt-2 text-xs text-muted-foreground">For academy admissions, contact Khelo India on <a className="font-bold hover:text-primary" href="tel:+911123383336">011 2338 3336</a> or <a className="font-bold hover:text-primary" href="mailto:kheloindia@gov.in">kheloindia@gov.in</a>.</p></>}
            {sai.length + ki.length === 0 && <div className="mi-empty" role="status"><p>No listed centre matches. Try another sport, or ask about your nearest Khelo India Centre at the district sports office.</p></div>}
            </>}
            <p className="mt-6 text-xs text-muted-foreground">Sources: <Src href={SRC.saiList}>SAI centres list 2025–26</Src> · <Src href={SAI_DATA}>SAI centre finder data</Src> · <Src href={SRC.kiAcademies}>Khelo India state-wise academies</Src> · <Src href={SRC.kic}>Khelo India Centres</Src> · <Src href={SRC.kiTalent}>Khelo India contact</Src>. Inactive centres are hidden. Map pins use SAI's coordinates and may mark the city rather than the exact gate, so confirm before you travel.</p>
            {/* v1.4.189 (C2): data-quality report, computed from the data.
                The data carries no per-listing last_verified field, so
                no last-verified date is shown on a listing; the
                list-level check date above is the only date the data
                supports. */}
            <section className="mt-8 rounded-xl border border-border bg-card p-5" data-testid="facilities-data-quality" aria-label="Data quality report">
              <p className="font-display text-xl font-semibold">Data quality report</p>
              <p className="mt-1 text-sm text-muted-foreground">What is missing from the official lists, counted from the data on this page. Official lists checked {FAC_DATE}.</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li><b>{dq.noCoordSai.length} of {dq.openSai} open SAI centres</b> have no coordinates in SAI&apos;s data{dq.noCoordSai.length > 0 && <> — {dq.noCoordSai.map(x => `${x.n} (${x.s})`).join(", ")} — so {dq.noCoordSai.length === 1 ? "it is" : "they are"} not plotted on the map</>}.</li>
                <li><b>All {dq.noCoordAcad} Khelo India academies</b> have no coordinates — the official state-wise list publishes none, so academies are listed, never plotted.</li>
                <li><b>{dq.noSportSai.length} open SAI centre{dq.noSportSai.length === 1 ? "" : "s"}</b> {dq.noSportSai.length === 1 ? "has" : "have"} no sports listed.</li>
                <li><b>{dq.noSportAcad.length} Khelo India academy</b> has no sports listed{dq.noSportAcad.length > 0 && <> — {dq.noSportAcad.map(x => `${x.n}, ${x.dist}, ${x.s}`).join("; ")}</>}.</li>
                <li>Per-listing verification dates are not published by SAI, so no last-verified date is shown on a listing.</li>
              </ul>
            </section>
          </div>
          <aside className="space-y-8">
            <TrialsPanel />
            <div><h3 className="mb-3 font-display text-xl font-semibold">Facilities by state</h3>
              <ol className="space-y-1.5">{ranking.slice(0, 15).map(r => (
                <li key={r.s}><button onClick={() => setState(r.s)} className={cn("grid w-full grid-cols-[1fr_auto] items-center gap-2 rounded px-1 py-0.5 text-left text-sm hover:bg-muted", state === r.s && "bg-muted font-bold")}>
                  <span className="truncate">{r.s}</span><span className="tnum text-muted-foreground">{r.tot}</span>
                  <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${(r.tot / max) * 100}%` }} /></span></button></li>))}</ol>
              {state !== "all" && <button onClick={() => setState("all")} className="mi-btn mi-btn--ghost mt-3">Show all states</button>}
            </div>
            {champs.length > 0 && <div><h3 className="mb-3 font-display text-xl font-semibold">{state === "all" ? "Champions and where they started" : `Champions from ${state}`}</h3>
              <ul className="space-y-2">{champs.map(s => <li key={s.slug}><Link href="/stories" onClick={() => { storyPrefill.slug = s.slug; }} className="flex items-center gap-3 rounded-lg border border-border p-2 hover:border-primary"><span className="h-10 w-10 shrink-0 overflow-hidden rounded"><img src={s.img} alt="" loading="lazy" className="h-full w-full object-cover" /></span><span className="min-w-0"><span className="block truncate font-bold">{s.n}</span><span className="block truncate text-xs text-muted-foreground">{s.from}, {s.state}</span></span><span className="ml-auto shrink-0 text-xs font-bold text-primary">Read story →</span></Link></li>)}</ul></div>}
          </aside>
        </div>
      </Container>
      <CentreSheet c={pick} onClose={() => setPick(null)} />
    </>
  );
}

export function FacilityDetail() {
  const { slug } = useParams<{ slug: string }>();
  const fac = useMemo(() => findFacilityBySlug(slug ?? ""), [slug]);
  if (!fac) return <NotFound />;

  const sai = fac.kind === "sai" ? fac.sai : null;
  const reg = sai?.rg ? REGIONS[sai.rg] : undefined;
  const seats = sai?.seats?.filter(([, b, g]) => b > 0 || g > 0) ?? [];

  return (
    <Container className="py-12 md:py-16">
      <Kicker className="text-gold-ink">
        {fac.kind === "sai" ? TYPE_LABEL[fac.type] : "Khelo India Academy"}
      </Kicker>
      <h1 className="mt-3 font-display text-[clamp(2rem,1.1rem+3vw,3.4rem)] font-semibold leading-[1.02]">
        {cleanFacilityName(fac.name)}
      </h1>
      <p className="mt-2 flex items-center gap-1.5 text-base text-muted-foreground">
        <MapPin className="h-4 w-4" />
        {fac.district ? `${fac.district}, ` : ""}{fac.state}
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        <a
          href={fac.mapsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          <Navigation className="h-4 w-4" />
          Open in Google Maps
        </a>
        <Link
          href="/facilities"
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-5 py-2.5 text-sm font-bold hover:border-foreground"
        >
          ← All {OPEN_FACILITIES.length} facilities
        </Link>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-xl font-semibold">Sports offered</h2>
          {fac.sports.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {fac.sports.map((sp) => (
                <span key={sp} className="rounded-full bg-muted px-3 py-1 text-sm font-semibold">
                  {sp}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Sports disciplines are not listed in the official registry snapshot ({FAC_DATE}). Confirm directly before visiting.
            </p>
          )}
          {seats.length > 0 && (
            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Sanctioned places</h3>
              <table className="mt-2 w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-2 font-bold">Sport</th>
                    <th className="py-2 text-right font-bold">Boys</th>
                    <th className="py-2 text-right font-bold">Girls</th>
                  </tr>
                </thead>
                <tbody>
                  {seats.map(([d, b, g]) => (
                    <tr key={d} className="border-b border-border/60">
                      <td className="py-2">{d}</td>
                      <td className="py-2 text-right tnum">{b}</td>
                      <td className="py-2 text-right tnum">{g}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-xl font-semibold">How to reach &amp; contact</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Location: {fac.district ? `${fac.district}, ` : ""}{fac.state}, India. Official lists checked {FAC_DATE}.
          </p>
          {reg ? (
            <div className="mt-4 rounded-lg border border-border p-4">
              <p className="font-bold">{reg.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{reg.addr}</p>
              <a href={reg.href} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
                Regional centre page <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <div className="mt-4 space-y-2 text-sm">
              <p className="font-semibold">Khelo India Helpline</p>
              <p className="text-muted-foreground">Phone: <a href="tel:+911123383336" className="font-bold text-primary hover:underline">011 2338 3336</a> · Email: <a href="mailto:kheloindia@gov.in" className="font-bold text-primary hover:underline">kheloindia@gov.in</a></p>
            </div>
          )}
          <p className="mt-4 text-xs text-muted-foreground">
            Confirm before you travel: check with the regional centre or academy that admissions and your sport are currently active.
          </p>
        </section>
      </div>
    </Container>
  );
}

/* ===================================================== Success stories */
export function Stories() {
  /* M69 (v1.4.75): the facilities "champions" cards set storyPrefill.slug,
     so the tapped athlete's story opens instead of always the first one. */
  const [open, setOpen] = useState<string>(storyPrefill.slug && STORIES.some(x => x.slug === storyPrefill.slug) ? storyPrefill.slug : STORIES[0].slug);
  useEffect(() => { storyPrefill.slug = undefined; }, []);
  const s = STORIES.find(x => x.slug === open)!;
  /* v1.4.116: the MotionConfig the shell used to provide for this page
     (the only route that animates, via AnimatePresence below) now lives
     here, with the same lite-pref rule — so the motion-vendor chunk
     loads only with this lazy route, not on every page. */
  const { lite } = usePrefs();
  return (
    <MotionConfig reducedMotion={lite ? "always" : "user"}>
      <PageHero kicker="Success stories" img={IMG_FALLBACK} title="Where champions began"
        dek="Seven Indian medallists, the places they grew up and the moments that set them on their way. Every detail links to its source." />
      <Container className="py-12 md:py-16">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist">
          {STORIES.map(x => (
            <button key={x.slug} role="tab" aria-selected={open === x.slug} data-testid={`story-${x.slug}`} onClick={() => setOpen(x.slug)}
              className={cn("flex shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-4 text-sm font-bold transition", open === x.slug ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground")}>
              <span className="h-8 w-8 overflow-hidden rounded-full"><img src={x.img} alt="" loading="lazy" className="h-full w-full object-cover" /></span>{x.n}</button>))}
        </div>
        <AnimatePresence mode="wait">
          <motion.article key={s.slug} initial={{ opacity: 0.95 }} animate={{ opacity: 1 }} exit={{ opacity: 0.95 }} transition={{ duration: 0.2 }}
            className="mt-8 grid overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[1fr_1.3fr]" data-testid="story-card">
            <div className="relative min-h-[280px] bg-ink"><Img src={s.img} alt={s.n} className="absolute inset-0" /><div className="scrim-b absolute inset-0" />
              <div className="absolute inset-x-0 bottom-0 p-6 text-paper"><p className="text-xs font-bold uppercase tracking-[0.14em] text-paper/70">{s.sport}</p><h2 className="font-display text-4xl font-semibold">{s.n}</h2>
                <p className="mt-1 flex items-center gap-1 text-paper/80"><MapPin className="h-4 w-4" />{s.from}, {s.state}</p></div></div>
            <div className="p-6 md:p-8">
              <ol className="space-y-5">{([["Where it started", s.start], ["The turning point", s.turn], ["The podium", s.peak]] as const).map(([h, t], i) => (
                <li key={h} className="grid grid-cols-[2.5rem_1fr] gap-3"><span className="font-display text-3xl font-semibold text-primary tnum">{i + 1}</span><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">{h}</p><p className="mt-1 text-lg">{t}</p></div></li>))}</ol>
              <div className="mt-6 rounded-lg bg-muted p-4"><p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">For young athletes and parents</p><p className="mt-1 font-bold">{s.lesson}</p></div>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>Sources: {s.src.map(([n, u], i) => <span key={u}>{i > 0 && " · "}<Src href={u}>{n}</Src></span>)}</span>
                <div className="flex gap-4 text-sm"><Link href={`/athletes/${s.slug}`} className="font-bold text-foreground hover:text-primary">Athlete profile</Link><Link href="/facilities" onClick={() => { finderPrefill.state = s.state; }} className="font-bold text-foreground hover:text-primary">Facilities in {s.state}</Link></div>
              </div>
            </div>
          </motion.article>
        </AnimatePresence>
        <div className="mt-12 rounded-xl border border-dashed border-border p-6 md:p-8">
          <p className="font-display text-2xl font-semibold">Interviews are coming</p>
          <p className="mt-2 max-w-2xl text-muted-foreground">We are recording our own conversations with medallists, coaches and parents. Subscribe to the briefing to hear when the first one goes live. Know an athlete with a story to tell? Write to us via the <Link href="/contact" className="font-bold text-foreground hover:text-primary">contact form</Link>.</p>
        </div>
        <div className="mt-10 flex flex-wrap gap-4"><MoreLink href="/pathway">Follow the pathway</MoreLink></div>
      </Container>
    </MotionConfig>
  );
}
const IMG_FALLBACK = "/img/crowd.webp";
