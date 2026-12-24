import { Link } from "wouter";
import { MapPin, Ticket, Users, Plane, Utensils, Camera, CalendarDays, ExternalLink } from "lucide-react";
import {
  IMG, CITY, FAQS,
} from "@/data";
import { Container, PageHero, SectionHead, Kicker, NewsletterForm } from "@/components/site";
import { SourceBadge } from "@/components/design-system";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

/* ================= Ahmedabad 2030 =================
 * v1.4.95: port of the approved Ahmedabad 2030 page redesign preview
 * (artifact ahmedabad-2030-page-redesign-preview, updated 23 Nov 2026),
 * mirroring the /next-major page section by
 * section: hero, 4-stat strip, eight confirmed sports, timeline +
 * sports programme + dark panel, bottom links — plus the current page's
 * venues / city / tickets / FAQ preserved below. NO timer anywhere:
 * the exact dates are not announced, so the hero carries a static
 * "October 2030 · Exact dates to be announced" panel instead. Never a
 * timer to an invented date. All facts as verified Nov 2026. */
const AStat = ({ v, l }: { v: string; l: string }) => (
  <div className="rounded-lg border border-border bg-card p-4"><p className="font-display text-3xl font-semibold tnum md:text-4xl">{v}</p><p className="mt-1 text-sm text-muted-foreground">{l}</p></div>
);

interface AhmSport { sport: string; para?: string; img?: string; note: string; follow: { name: string; href: string }[] | string }
const AHM_SPORTS: AhmSport[] = [
  { sport: "Athletics", para: "+ para athletics", img: IMG.hero, note: "52 Commonwealth medals (9 gold, 21 silver, 22 bronze) — India’s fifth-richest Games sport, and the javelin is the event to watch on home soil.", follow: [{ name: "Neeraj Chopra", href: "/athletes/neeraj-chopra" }] },
  { sport: "Swimming", para: "+ para swimming", img: IMG.swimming, note: "India has won a single Commonwealth Games swimming medal — one bronze. The home Games are the chance to add to it.", follow: [{ name: "Srihari Nataraj", href: "/athletes/srihari-nataraj" }] },
  // sportImage("table tennis") maps to badminton.webp, and the library
  // holds no table-tennis photo — the preview uses the same image.
  { sport: "Table tennis", para: "+ para table tennis", img: IMG.badminton, note: "28 Commonwealth medals (10 gold, 5 silver, 13 bronze), led by Sharath Kamal’s 13 — seven of them gold.", follow: [{ name: "Diya Chitale", href: "/athletes/diya-parag-chitale" }, { name: "Manush Shah", href: "/athletes/manush-utpalbhai-shah" }] },
  { sport: "Bowls", para: "+ para bowls", note: "First lawn bowls gold at Birmingham 2022 — the women’s fours. Two Commonwealth medals in all (1 gold, 1 silver).", follow: "No bowler has a profile page yet" },
  { sport: "Weightlifting", para: "+ para powerlifting", img: IMG.weightlifting, note: "141 Commonwealth medals (47 gold, 57 silver, 37 bronze) — India’s richest sport at the Games. Mirabai Chanu has medalled at four straight Games, with a 190kg Games-record gold in Glasgow 2026.", follow: [{ name: "Mirabai Chanu", href: "/athletes/mirabai-chanu" }] },
  { sport: "Artistic gymnastics", note: "Three Commonwealth medals in gymnastics (0 gold, 1 silver, 2 bronze) — all silver or bronze, no gold yet.", follow: "No gymnast has a profile page yet" },
  { sport: "Netball", note: "India has yet to win a Commonwealth Games medal in netball. The home Games are the chance to change that.", follow: "No netball profile yet" },
  { sport: "Boxing", img: IMG.boxing, note: "54 Commonwealth medals (18 gold, 16 silver, 20 bronze). Ten at Glasgow 2026 — the most by any nation at one Games.", follow: [{ name: "Lovlina Borgohain", href: "/athletes/lovlina-borgohain" }] },
];

/* v1.4.189 — structured timeline data: each row carries its ISO date
 * (month precision where only the month is published) for the <time>
 * element below. No new facts — the same dates the page already showed. */
const AHM_TIMELINE: [string, string, string, string][] = [
  ["Oct 2025", "Executive Board recommends Amdavad", "The Commonwealth Sport Executive Board recommends Amdavad as host of the 2030 Games.", "2025-10"],
  ["26 Nov 2025", "Ahmedabad confirmed as host", "At the Commonwealth Sport General Assembly in Glasgow; delegates from 74 Commonwealth nations and territories approved, unanimous per Commonwealth Sport.", "2025-11-26"],
  ["Apr 2026", "Commonwealth Sport delegation visits Ahmedabad", "A delegation led by president Donald Rukare and CEO Katie Sadleir inspects preparations. Sports Minister Mansukh Mandaviya says cricket and hockey will return and two indigenous sports will feature.", "2026-04"],
  ["2 Aug 2026", "Games flag handed over", "At the close of Glasgow 2026.", "2026-08-02"],
  ["12 Aug 2026", "Organising Company constituted", "A Gujarat government resolution constitutes the Organising Company.", "2026-08-12"],
  ["31 Aug 2026", "Amdavad 2030 Organising Company incorporated", "A Section 8 not-for-profit company.", "2026-08-31"],
  ["Late Sep 2026", "First board meeting", "The Organising Company holds its first board meeting.", "2026-09"],
  ["Nov 2026", "Athlete representatives nominated", "Rahul Dravid and Saina Nehwal are nominated as the athlete representatives on the board; Jinal Mehta (Gujarat Titans owner, Torrent Power) and Ananya Birla are the private-sector nominees.", "2026-11"],
  ["2026", "Full sports programme to be announced", "Commonwealth Sport said the full line-up would be announced in 2026; as of November 2026 it is still pending.", "2026"],
  ["Sep 2028 · planned", "Karai athletics stadium due", "The 50,000-capacity athletics stadium at the Gujarat Police Academy, Karai, is expected to be ready.", "2028-09"],
  ["2029 · planned", "Key enclave venues ready", "Aquatics centre in the second quarter; tennis complex and multipurpose arena in the third quarter.", "2029"],
  ["Oct 2030", "The Games", "Exact dates to be announced.", "2030-10"],
];

const AHM_PROGRAMME: [string, string[]][] = [
  ["Confirmed", ["Athletics + para athletics", "Swimming + para swimming", "Table tennis + para table tennis", "Bowls + para bowls", "Weightlifting + para powerlifting", "Artistic gymnastics", "Netball", "Boxing"]],
  // T20 cricket and Hockey appear in BOTH the "Likely" group and the
  // "Under consideration" group, as in the approved preview.
  ["Likely to join — per the Sports Minister", ["T20 cricket", "Hockey"]],
  ["Under consideration — not confirmed", ["Archery", "Badminton", "3x3 basketball + wheelchair", "Beach volleyball", "T20 cricket", "Cycling", "Diving", "Hockey", "Judo", "Rhythmic gymnastics", "Rugby sevens", "Shooting", "Squash", "Triathlon + para", "Wrestling"]],
  ["Host’s additional sports — two to be chosen", ["Kabaddi", "Mallakhamb", "Kho-kho", "Yoga"]],
];

const AHM_VENUES: [string, string, string][] = [
  ["Narendra Modi Stadium", IMG.stadium, "Motera. 132,000 seats — the world’s largest stadium (opened 2020). Hosts the opening and closing ceremonies and the cricket matches and final."],
  ["Sardar Vallabhbhai Patel Sports Enclave", IMG.crowd, "Motera — about 350 acres around the Narendra Modi Stadium, master plan by BDP, Cox Architecture and Collage Design, organised around a central green boulevard. New builds: an 18,000-seat Indoor Arena (gymnastics and basketball at the Games); an Aquatic Centre for 12,000 spectators, reduced to 4,000 after the Games, with coloured glass louvres evoking Diwali lanterns; an International Tennis Centre with a 10,000-seat centre court, 5,000- and 3,000-seat show courts and eight more courts; and a National Institute of Sports Excellence training campus (gyms, recovery, biomedical facilities). Athletes’ Village for up to 3,000 athletes. Enclave cost Rs 4,600 crore; construction started in 2026; key venues ready by 2029."],
  // Badminton is the one sport both bid sources agree on for Naranpura;
  // the sources differ on the rest, so no other allocation is stated.
  ["Naranpura Sports Complex", IMG.relay, "A new sports complex in the bid’s venue plan. Badminton is the one sport both bid sources agree on; the sources differ on the rest, so no other allocation is stated here."],
  ["Gujarat Police Academy, Karai", IMG.relay, "Near Gandhinagar — a new 50,000-capacity athletics stadium, expected to be ready by September 2028."],
  ["Sabarmati Riverfront", IMG.badminton, "The existing riverfront promenade along the Sabarmati — a city landmark, not a confirmed Games venue."],
  ["EKA Arena by TransStadia", IMG.stadium, "An indoor arena in Ahmedabad that fan guides list as a candidate for indoor racket sports. Not confirmed by organisers."],
];

export function Ahmedabad2030() {
  const city = CITY.ahm;
  const faqs = FAQS;
  return (
    <>
      <PageHero kicker="Centenary Commonwealth Games · Ahmedabad, India · 2030" img={IMG.stadium} accent="hsl(var(--indgreen))" title={<>The Games are <span className="text-saffron">coming home.</span></>}
        dek="Ahmedabad hosts the 2030 Commonwealth Games, 100 years after the first edition in Hamilton. Here's what we know so far.">
        <div className="mt-8 flex flex-wrap gap-2 tnum" aria-label="Games dates" data-testid="ahm-date-panel">
          <div className="min-w-[4.5rem] rounded-lg bg-paper/10 px-3 py-2 text-center backdrop-blur"><p className="font-display text-3xl font-semibold">October 2030</p><p className="text-xs uppercase tracking-[0.14em] text-paper/70">Exact dates to be announced</p></div>
        </div>
      </PageHero>
      <Container className="py-12 md:py-16">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="ahm-stats">
          <AStat v="Oct 2030" l="Centenary Games, Ahmedabad (exact dates TBA)" /><AStat v="2nd" l="Commonwealth Games in India" /><AStat v="101" l="India's medals at Delhi 2010" /><AStat v="15–17" l="sports planned, eight confirmed" />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Sources: Commonwealth Sport · Reuters</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          <SourceBadge source="Official — Commonwealth Sport" confidence="verified" lastChecked="Nov 2026" />
          <SourceBadge source="Reported — Reuters" confidence="reported" lastChecked="Nov 2026" />
        </div>

                <SectionHead className="mt-16" kicker="What is confirmed" title="What is confirmed" dek="The facts Commonwealth Sport and the organisers have confirmed — nothing here is reported as fact that is still only a statement of intent." />
        <ul className="grid gap-3 md:grid-cols-2" data-testid="ahm-confirmed">
          <li className="rounded-lg border border-border bg-card p-5"><p className="font-bold">Host confirmed</p><p className="mt-1 text-sm text-muted-foreground">Ahmedabad (Amdavad) was confirmed as host on 26 Nov 2025 — unanimous, with delegates from 74 Commonwealth nations and territories approving.</p></li>
          <li className="rounded-lg border border-border bg-card p-5"><p className="font-bold">October 2030</p><p className="mt-1 text-sm text-muted-foreground">The centenary Games run in October 2030. Exact dates are to be announced.</p></li>
          <li className="rounded-lg border border-border bg-card p-5"><p className="font-bold">Eight sports confirmed</p><p className="mt-1 text-sm text-muted-foreground">Athletics, swimming, table tennis, bowls, weightlifting, artistic gymnastics, netball and boxing — five with para versions.</p></li>
          <li className="rounded-lg border border-border bg-card p-5"><p className="font-bold">Organiser in place</p><p className="mt-1 text-sm text-muted-foreground">The Amdavad 2030 Organising Company was incorporated on 31 Aug 2026, a Section 8 not-for-profit. The Games flag was handed over at the close of Glasgow 2026, on 2 Aug 2026.</p></li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          <SourceBadge source="Official — Commonwealth Sport" confidence="verified" lastChecked="Nov 2026" />
        </div>

<SectionHead className="mt-16" kicker="The centenary" title="A hundred years in the making" dek="Amdavad 2030 is the 24th edition of the Games — the centenary edition, 100 years after the first." />
        <div className="max-w-3xl space-y-4 text-lg leading-relaxed" data-testid="ahm-centenary">
          <p>The first Games — the British Empire Games — were held in Hamilton, Ontario, Canada, from 16 to 23 August 1930: 11 nations, 400 athletes, 6 sports (athletics, boxing, lawn bowls, rowing, swimming and diving, and wrestling) and 59 events, opened by Lord Willingdon. The first gold went to Canadian triple jumper Gordon Smallacombe, and women competed only in the aquatic events.</p>
          <p>A century on, Amdavad 2030 brings together 74 Commonwealth Games Associations. “Amdavad” is the city’s name in Gujarati, and the name Commonwealth Sport uses in its official announcements. India, the world’s most populous nation, stages the landmark edition, and Ahmedabad is the second Indian city to host, after Delhi 2010.</p>
          <p>Commonwealth Sport president Donald Rukare called it “the start of a new golden era” and “a special Centenary edition”, saying the Games “will not only celebrate a hundred years of the Commonwealth Movement but also lay the foundation for the next century.” When the host was announced in Glasgow, 20 Garba dancers and 30 dhol drummers performed in the hall.</p>
          <p className="text-xs text-muted-foreground">Sources: Commonwealth Sport · Wikipedia (1930 British Empire Games) · Britannica</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          <SourceBadge source="Official — Commonwealth Sport" confidence="verified" lastChecked="Nov 2026" />
          <SourceBadge source="Background — Wikipedia / Britannica" confidence="reported" lastChecked="Nov 2026" />
        </div>
        </div>

                <SectionHead className="mt-16" kicker="The road" title="Timeline" dek="From the host decision to the opening ceremony — every dated step so far, and the ones still planned." />
            <ol className="relative space-y-6 border-l-2 border-border pl-6" data-testid="ahm-timeline">
              {AHM_TIMELINE.map(([d, t, x, iso]) => (
                <li key={t} className="relative"><span className="absolute -left-[33px] top-1 h-4 w-4 rounded-full border-4 border-background bg-[hsl(var(--indgreen))]" />
                  <p className="text-sm font-bold text-[hsl(var(--indgreen))] tnum"><time dateTime={iso}>{d}</time></p><p className="font-display text-xl font-semibold">{t}</p><p className="text-muted-foreground">{x}</p></li>))}
            </ol>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          <SourceBadge source="Official — Commonwealth Sport" confidence="verified" lastChecked="Nov 2026" />
        </div>

        <SectionHead className="mt-16" kicker="Sports programme" title="Sports programme status" dek="What is confirmed, what is likely, and what is still under consideration — the programme was expected in 2026 and had not been finalised as of mid-November 2026." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="ahm-sports">
          {AHM_SPORTS.map((w, i) => (
            <div key={w.sport} className="group h-full overflow-hidden rounded-lg border border-border bg-card" data-testid={`ahm-sport-${i}`}>
              {w.img ? (
                <div className="aspect-[3/2] overflow-hidden bg-ink"><img src={w.img} alt={w.sport} className="h-full w-full object-contain transition-transform duration-700 group-hover:scale-105" loading="lazy" /></div>
              ) : (
                <div className="flex aspect-[3/2] flex-col justify-between bg-ink p-4 text-paper"><span className="w-fit rounded-full bg-paper/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider">Confirmed sport</span><span className="font-display text-3xl font-semibold">{w.sport}</span></div>
              )}
              <div className="p-4">
                <p className="font-display text-xl font-semibold">{w.sport}{w.para ? <span className="ml-2 text-sm font-normal text-muted-foreground">{w.para}</span> : null}</p>
                <p className="mt-1 text-sm text-muted-foreground">{w.note}</p>
                <p className="mt-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Names to follow</p>
                {typeof w.follow === "string" ? <p className="text-sm text-muted-foreground">{w.follow}</p> : (
                  <p className="text-sm font-bold">{w.follow.map((f, j) => <span key={f.href}>{j > 0 && " · "}<Link href={f.href} className="hover:text-primary">{f.name}</Link></span>)}</p>
                )}
              </div>
            </div>))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Five of the eight confirmed sports have para versions: athletics, swimming, table tennis, bowls and weightlifting (para powerlifting).</p>

                    <ul className="divide-y divide-border rounded-lg border border-border bg-card" data-testid="ahm-programme">
              {AHM_PROGRAMME.map(([h, items]) => (
                <li key={h} className="p-4"><p className="font-bold">{h}</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">{items.map(s => <li key={s} className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">{s}</li>)}</ul>
                </li>))}
            </ul>
            <div className="mt-6 space-y-4 text-muted-foreground">
              <p>Cricket and hockey: in April 2026, during a Commonwealth Sport delegation visit to Ahmedabad, Sports Minister Mansukh Mandaviya said both are certain to return — “Both cricket and hockey will be there” — in what is likely a 17-sport roster. That is the Minister’s statement, not a Commonwealth Sport confirmation. Commonwealth Sport requires two of hockey, T20 cricket and rugby sevens in the programme.</p>
              <p>The host may propose up to two additional or traditional sports. The Minister said two indigenous Indian sports will feature, chosen from four under consideration — kabaddi, mallakhamb, kho-kho and yoga: “Two of them should make the cut.” Kabaddi is a named candidate — not confirmed, not ruled out.</p>
              <p>The full programme was expected to be announced in 2026 but had not been finalised as of mid-November 2026.</p>
            </div>
                    <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          <SourceBadge source="Official — Commonwealth Sport" confidence="verified" lastChecked="Nov 2026" />
          <SourceBadge source="Reported — media" confidence="reported" lastChecked="Nov 2026" />
        </div>

        <SectionHead className="mt-16" kicker="The organisers" title="Organisation and funding" />
<div className="mt-8 rounded-lg bg-ink p-6 text-paper" data-testid="ahm-org-panel">
              <Kicker className="text-paper/70">Amdavad 2030</Kicker>
              <p className="mt-3 font-display text-2xl font-semibold">How Ahmedabad is building the Games</p>
              <div className="mt-2 space-y-3 text-paper/80">
                <p>The Amdavad 2030 Commonwealth Games Organisation is a Section 8 not-for-profit company, incorporated on 31 August 2026, with its registered office at the Sports Authority of Gujarat building, Gandhinagar. It follows the 2006 Melbourne Games model, with a sunset clause to wind up by 31 March 2032. The board has 12–15 members.</p>
                <p>Chair: Harsh Sanghavi, Gujarat Deputy Chief Minister (sports portfolio). Chief executive: M Thennarasan, senior IAS officer (2000 batch), former municipal commissioner of Amdavad and Surat and former Principal Secretary for Sports, Youth and Cultural Activities in Gujarat. Vice-chairs: Hari Ranjan Rao, Union Sports Secretary, and P. T. Usha, Indian Olympic Association president, who heads the Commonwealth Games Association of India.</p>
                <p>Athlete representatives nominated in November 2026: Rahul Dravid, former India captain and coach, and Saina Nehwal, Olympic bronze medallist and former world No. 1 — both nominated; neither had confirmed acceptance when reported. Private sector: Jinal Mehta and Ananya Birla.</p>
                <p>Funding: Gujarat has allocated Rs 301 crore, including Rs 200 crore for the host fee under the Host Collaboration Agreement (signed, fee paid); operational spending is estimated at Rs 3,000–5,000 crore. The Sardar Vallabhbhai Patel Sports Enclave — the main hub — is under construction. The venue plan is built with the 2036 Summer Olympics bid in mind.</p>
              </div>
              <p className="mt-3 text-xs text-paper/60">Sources: Commonwealth Sport · Outlook India · Sportstar · The Indian Express · Gujarat Samachar · Economic Times · SportzPower</p>
            </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          <SourceBadge source="Official — Commonwealth Sport" confidence="verified" lastChecked="Nov 2026" />
          <SourceBadge source="Government — Gujarat" confidence="verified" lastChecked="Nov 2026" />
          <SourceBadge source="Reported — media" confidence="reported" lastChecked="Nov 2026" />
        </div>

<SectionHead className="mt-16" kicker="Venues" title="Where the Games will be played" dek="The Games are unusually compact — nearly all events sit inside the Ahmedabad–Gandhinagar cluster, with only cycling at the Statue of Unity (Kevadia) and women’s cricket in Vadodara outside it." />
        <div className="grid gap-4 md:grid-cols-2" data-testid="ahm-venues">
          {AHM_VENUES.map(([n, img, d]) => (
            <div key={n} className="overflow-hidden rounded-lg border border-border bg-card" data-testid="ahm-venue">
              <div className="aspect-[3/2] overflow-hidden bg-ink"><img src={img} alt="" className="h-full w-full object-contain" loading="lazy" /></div>
              <div className="p-5"><p className="flex items-center gap-2 font-bold"><MapPin className="h-4 w-4 text-primary" />{n}</p><p className="mt-1 text-sm text-muted-foreground">{d}</p></div>
            </div>))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">The venue list is provisional until organisers confirm it — Commonwealth Sport has not published an official venue list.</p>
        <p className="mt-1 text-sm text-muted-foreground">Legacy: the enclave is built with India’s 2036 Olympics bid in mind, and Gujarat also hosts the 2029 World Police and Fire Games.</p>
        <p className="mt-3 text-xs text-muted-foreground">Sources: ArchDaily · Dezeen · Wikipedia (Sardar Vallabhbhai Patel Sports Enclave) · Madhyamam · Times of India · TV9</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          <SourceBadge source="Reported — media" confidence="reported" lastChecked="Nov 2026" />
          <SourceBadge source="Background — Wikipedia" confidence="reported" lastChecked="Nov 2026" />
        </div>

        <SectionHead className="mt-16" kicker="City guide" title="Ahmedabad, the host city" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" data-testid="ahm-city">
          {([["Know the city", city.facts, CalendarDays], ["Getting there", city.go, Plane], ["Must-see", city.see, Camera], ["Must-eat", city.eat, Utensils]] as const).map(([h, items, Icon]) => (
            <div key={h} className="rounded-lg border border-border bg-card p-6"><Icon className="h-5 w-5 text-primary" /><p className="mt-3 font-display text-xl font-semibold">{h}</p><ul className="mt-3 space-y-2 text-muted-foreground">{(items as string[]).map(x => <li key={x}>{x}</li>)}</ul></div>))}
          <div className="rounded-lg bg-ink p-6 text-paper"><p className="font-display text-xl font-semibold">When to visit</p><p className="mt-3 text-paper/80">{city.when}</p></div>
        </div>

        <SectionHead className="mt-16" kicker="Tickets" title="Tickets and volunteers" />
        <div className="grid gap-6 lg:grid-cols-2" data-testid="ahm-tickets">
          <div className="rounded-lg border border-border bg-card p-6"><Ticket className="h-6 w-6 text-primary" /><p className="mt-3 font-display text-2xl font-semibold">Tickets are not on sale yet</p><p className="mt-2 text-muted-foreground">No ticketing partner or dates have been announced. Sign up and we’ll email you as soon as official sales open.</p><p className="mt-2 text-muted-foreground">No ticket-sale dates and no volunteer registration have been announced (confirmed as of 11 November 2026); fans can register their interest in the Games on Commonwealth Sport’s Amdavad 2030 page.</p></div>
          <div className="rounded-lg border border-border bg-card p-6"><Users className="h-6 w-6 text-primary" /><p className="mt-3 font-display text-2xl font-semibold">No volunteer programme yet</p><p className="mt-2 text-muted-foreground">There is no official volunteer registration at the moment. We’ll remind you to check official channels when one opens.</p></div>
          {/* M94: there is no official ticket portal or volunteer
              registration yet, so the page names the one official channel
              instead of leaving visitors with only the newsletter. */}
          <p className="text-sm text-muted-foreground lg:col-span-2">Official channel: <a href="https://www.commonwealthsport.com/commonwealth-games/amdavad-2030" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-primary hover:underline">Commonwealth Sport’s Amdavad 2030 page<ExternalLink className="h-3.5 w-3.5" /></a> — the only place tickets and volunteering will be announced. Never pay anyone selling “confirmed” tickets before official sales open.</p>
          <div className="rounded-lg bg-ink p-6 text-paper lg:col-span-2 md:p-8"><Kicker className="text-paper/70">Alerts</Kicker><p className="mb-4 mt-2 font-display text-2xl font-semibold">Get Ahmedabad 2030 ticket and volunteer alerts</p><NewsletterForm id="tickets" />
          {/* v1.4.189 — alert-preference storage disclosure (review).
              The form posts the email to /api/subscribe and stores a
              manage token in this browser (NewsletterForm); the privacy
              page says unsubscribe / delete via the contact form. */}
          <p className="mt-3 text-xs text-paper/60">Your email is stored only to send Ahmedabad 2030 ticket and volunteer alerts. A manage token is saved in this browser. To unsubscribe, or to ask us to delete your details, use the <Link href="/contact" className="font-bold text-paper underline">contact form</Link>.</p></div>
        </div>

        <SectionHead className="mt-16" kicker="India at the Games" title="India at the Commonwealth Games" dek="India has won 602 Commonwealth Games medals in all — 215 gold, 207 silver, 180 bronze — 4th on the all-time table after Glasgow 2026." />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="ahm-india-stats">
          <AStat v="602" l="Commonwealth medals in all (215 G · 207 S · 180 B)" /><AStat v="101" l="medals at Delhi 2010 — India's best ever Games" /><AStat v="2nd" l="India's finish at Delhi 2010, its only home Games so far" /><AStat v="39" l="medals at Glasgow 2026, led by boxing's 10" />
        </div>
        <div className="mt-6 max-w-3xl space-y-4 rounded-lg border border-border bg-card p-6 text-lg leading-relaxed" data-testid="ahm-india">
          <p>Delhi 2010 was India’s best ever Games: 101 medals — 38 gold, 27 silver and 36 bronze — and second place on the table, the only time India has passed 100 medals at a Commonwealth Games. Shooting led the way with 30 medals, including 14 gold, and wrestling won 19, including 10 gold. Saina Nehwal’s singles gold on the final day pushed India past England into second.</p>
          <p>Delhi also brought a string of firsts: Ashish Kumar won India’s first gymnastics medal, a silver and a bronze; Rahul Banerjee and Deepika Kumari won the first archery golds; Somdev Devvarman won the first tennis gold; and Krishna Poonia, Harwant Kaur and Seema Antil swept the women’s discus.</p>
          <p>India debuted at the Games in London in 1934, where Rashid Anwar won the first medal — a wrestling bronze in the 74kg freestyle. At Glasgow 2026 India won 39 medals, with boxing leading the way on 10 — the most by any nation at one Games.</p>
          <p className="text-xs text-muted-foreground">Sources: Wikipedia (India at the Commonwealth Games) · The Hindu Sportstar · Times of India</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          <SourceBadge source="Background — Wikipedia" confidence="reported" lastChecked="Nov 2026" />
          <SourceBadge source="Reported — media" confidence="reported" lastChecked="Nov 2026" />
        </div>
        </div>

        <div className="mt-14 flex flex-wrap gap-4" data-testid="ahm-bottom-links">
          <Link href="/pathway" className="group inline-flex items-center gap-1.5 text-sm font-bold text-foreground hover:text-primary">How young athletes get here<span aria-hidden="true">→</span></Link>
          <Link href="/athletes" className="group inline-flex items-center gap-1.5 text-sm font-bold text-foreground hover:text-primary">Track every athlete<span aria-hidden="true">→</span></Link>
          <Link href="/schedule" className="group inline-flex items-center gap-1.5 text-sm font-bold text-foreground hover:text-primary">All countdowns<span aria-hidden="true">→</span></Link>
        </div>

        <SectionHead className="mt-16" kicker="FAQ" title="Questions, answered" />
        <div data-testid="ahm-faq">
          {faqs.length > 0 && <Accordion type="single" collapsible className="rounded-lg border border-border px-4">{faqs.map(([q, a], i) => <AccordionItem key={i} value={`f${i}`}><AccordionTrigger className="text-left font-bold">{q}</AccordionTrigger><AccordionContent className="text-muted-foreground">{a}</AccordionContent></AccordionItem>)}</Accordion>}
        </div>
      </Container>
    </>
  );
}
