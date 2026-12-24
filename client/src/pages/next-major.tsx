import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import "./next-major.css";
import { StatusTag } from "@/components/design-system";

/* Next Major — Road to LA28 (v1.4.28).
   Ported from the approved Road to the Games master-template preview
   (artifact road-to-the-games-master-template-preview, latest build),
   same pattern as the Vision 2030 page: a static page component, no
   database layer. All data is verified LA28 facts as of 16 Nov 2026;
   countdowns are computed live in the browser. TBA where unconfirmed,
   nothing labelled LIVE.
   What was NOT ported from the preview: its own header/menu/search
   and preview strip (the site Header provides those), its footer
   (the site Footer provides it), and the preview-only disclaimer.
   The sources line and last-verified date are kept as a page note.
   Class names differ from the preview where the site's global CSS
   strips borders (no class contains "card"; see next-major.css). */

const ICONS: Record<string, string> = {
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4.5A1.5 1.5 0 0 0 3 7.5C3 9.4 4.6 11 6.5 11H7M17 6h2.5A1.5 1.5 0 0 1 21 7.5C21 9.4 19.4 11 17.5 11H17"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.7 2.6 4 5.6 4 9s-1.3 6.4-4 9c-2.7-2.6-4-5.6-4-9s1.3-6.4 4-9z"/>',
  activity: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  medal: '<circle cx="12" cy="14.5" r="4.5"/><path d="M9.5 10.8L6 3h4l2 4 2-4h4l-3.5 7.8"/>',
  flag: '<path d="M5 21.5v-17"/><path d="M5 4.5h11.5L14 8.5l2.5 4H5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  venue: '<path d="M3 21h18M5 21v-8.5M19 21v-8.5M5 12.5c2.3-1.6 4.6-2.4 7-2.4s4.7.8 7 2.4M12 10.1V6.5M8.5 21v-4M15.5 21v-4M12 21v-5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  pin: '<path d="M12 21s-6.5-5.4-6.5-10.3A6.5 6.5 0 0 1 12 4a6.5 6.5 0 0 1 6.5 6.7C18.5 15.6 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.3"/>',
  users: '<circle cx="9" cy="8" r="3.4"/><path d="M3.5 20c.6-3.4 2.8-5.2 5.5-5.2s4.9 1.8 5.5 5.2"/><path d="M15.5 5.2a3.4 3.4 0 0 1 0 5.9M17.8 14.6c1.7.7 2.8 2.2 3.2 4.4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
};

function NmIcon({ name, size = 22 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] ?? "" }} />
  );
}

const COUNTDOWN_TARGET = Date.UTC(2028, 6, 15, 0, 0, 0); // 15 Jul 2028 00:00 UTC = 14 Jul 17:00 LA time
const NEXT_UP_TARGET = Date.UTC(2026, 11, 31);

const OVERVIEW = [
  { icon: "calendar", label: "Olympic Games", value: "14–30 July 2028" },
  { icon: "calendar", label: "Paralympic Games", value: "15–27 August 2028" },
  { icon: "pin", label: "Host City", value: "Los Angeles, USA" },
  { icon: "venue", label: "Opening Ceremony", value: "LA Memorial Coliseum + SoFi Stadium", sub: "Closing ceremony: LA Memorial Coliseum" },
];

const KPIS = [
  { icon: "trophy", dynamic: "days", label: "Days Left" },
  // v1.4.188: no "Countries" stat — LA28 has not published a confirmed
  // NOC count, so no number is shown rather than a TBA placeholder.
  { icon: "activity", value: "36", label: "Sports" },
  { icon: "medal", value: "351", label: "Medal Events" },
  { icon: "flag", value: "TBA", tba: true, label: "Indian Athletes" },
  { icon: "star", value: "7", label: "Qualification Slots" },
  { icon: "venue", value: "40+", label: "Venues" },
];

const PARA_KPIS = [
  { icon: "activity", value: "23", label: "Paralympic Sports" },
  { icon: "medal", value: "560", label: "Paralympic Medal Events" },
  { icon: "users", value: "4,480", label: "Paralympic Athletes" },
];

const ROADMAP = [
  { when: "2–3 Oct 2026", title: "Hockey golds — and the first LA28 places", desc: "Both hockey teams and the compound mixed archery team win Asian Games gold at Aichi-Nagoya and qualify for LA28; the women’s cricket team also qualifies, as the best Asian team at the ICC Women’s T20 World Cup.", status: "done", label: "Completed" },
  { when: "Nov 2026", title: "Three shooting quota places at Doha", desc: "Jaypal Malviya, Niraj Kumar and Vivaan Kapoor win India’s first shooting quota places at the ISSF World Championship in Doha — three quota places in total.", status: "done", label: "Completed" },
  { when: "2026 – 2028", title: "Qualification windows open", desc: "Shooting’s MQS window runs to 1 May 2028; the weightlifting ranking window opened 27 Jul 2026 and the judo ranking window on 15 Jun 2026.", status: "now", label: "In progress" },
  { when: "31 Dec 2026", title: "Men’s cricket rankings cut-off", desc: "ICC T20I rankings decide Asia’s place — India’s men must be Asia’s top side, inside the world top 15.", status: "next", label: "Upcoming" },
  { when: "2027", title: "World Championships season", desc: "Shooting (Daegu/Cairo), boxing (Astana), archery (Medellín) and wrestling — the biggest single source of quota places. Exact dates TBA.", status: "next", label: "Upcoming" },
  { when: "Nov 2027 – May 2028", title: "Final qualifiers and ranking windows close", desc: "Cricket’s last places decided in Bangladesh and the USA; rankings settle shooting, badminton, weightlifting and squash.", status: "next", label: "Upcoming" },
  { when: "28 Nov – 5 Dec 2027", title: "Table tennis Mixed Team World Cup, Chengdu", desc: "Top six unqualified nations qualify for LA28.", status: "next", label: "Upcoming" },
  { when: "Feb – Mar 2028", title: "Cricket’s last places decided", desc: "Men’s qualifier in Bangladesh (5–13 Feb); women’s qualifier in the USA (26 Feb – 5 Mar).", status: "next", label: "Upcoming" },
  { when: "Apr – May 2028", title: "Rankings decide the final fields", desc: "Shooting (1 May), badminton (2 May), weightlifting window ends (7 May), squash rankings (22 May).", status: "next", label: "Upcoming" },
  { when: "26 Jun 2028", title: "Sport entries deadline", desc: "Final entries due for most sports.", status: "next", label: "Upcoming" },
  { when: "14 Jul 2028", title: "Opening ceremony", desc: "LA Memorial Coliseum and SoFi Stadium. The Games run to 30 Jul.", status: "next", label: "Upcoming" },
  { when: "15–27 Aug 2028", title: "Paralympic Games", desc: "Los Angeles hosts the Paralympics.", status: "next", label: "Upcoming" },
];

// Roadmap More/Less: first 5 of the 12 entries shown at first (preview).
const ROADMAP_VISIBLE = 5;

type TrackerStatus = "qualified" | "selection" | "contention";
interface TrackerEntry {
  sport: string;
  team: string;
  status: TrackerStatus;
  desc: string;
  names?: string;
  src: string;
}

const TRACKER: TrackerEntry[] = [
  { sport: "Hockey", team: "Men's team", status: "qualified", desc: "Won the Asian Games gold and qualified for LA28. Asia's continental quota.", src: "FIH" },
  { sport: "Hockey", team: "Women's team", status: "qualified", desc: "Won the Asian Games gold and qualified for LA28. Back after missing Paris 2024.", src: "FIH" },
  { sport: "Cricket", team: "Women's T20 team", status: "qualified", desc: "Asia's place — best Asian team at the 2026 ICC Women's T20 World Cup.", src: "ICC" },
  { sport: "Archery", team: "Compound mixed team", status: "qualified", names: "Sahil Jadhav & Chikitha Taniparthi", desc: "Won the Asian Games gold and qualified for LA28.", src: "World Archery" },
  { sport: "Shooting", team: "3 quota places", status: "selection", names: "Places won by Jaypal Malviya · Niraj Kumar · Vivaan Kapoor", desc: "Won at the ISSF World Championship, Doha (Nov 2026): Malviya silver, men's 10m air pistol; Kumar bronze, men's 50m rifle 3 positions; Kapoor silver, men's trap. The places belong to India — NRAI trials decide who goes. More quotas at the 2027 World Championships (Daegu/Cairo) and World Cups, including a Delhi World Cup; MQS window open to 1 May 2028.", src: "ISSF" },
  { sport: "Cricket", team: "Men's T20 team", status: "contention", desc: "Not yet in. Decided by the ICC T20I rankings cut-off on 31 Dec 2026 (Asia's top side, inside the world top 15); last place via the ICC Olympics Qualifier, Bangladesh, 5–13 Feb 2028.", src: "ICC" },
  { sport: "Archery", team: "Recurve teams", status: "contention", desc: "World Championships, Medellín 2027, then continental and final qualifiers in 2028. No ranking route for recurve teams.", src: "World Archery" },
  { sport: "Wrestling", team: "All weights", status: "contention", desc: "2027 World Championships (4 places per weight), then world rankings, the Asian qualifier and a final world qualifier. Jan 2027 – May 2028.", src: "UWW" },
  { sport: "Boxing", team: "All weights", status: "contention", desc: "2027 World Championships, Astana (44 places), five continental qualifiers, two world qualification tournaments in 2028. Apr 2027 – May 2028.", src: "World Boxing" },
  { sport: "Badminton", team: "Singles & doubles", status: "contention", desc: "Ranking only. The LA28 ranking runs 3 May 2027 – 30 Apr 2028 and is published 2 May 2028.", src: "BWF" },
  { sport: "Athletics", team: "Track & field", status: "contention", desc: "Entry standard or world ranking. Javelin standard: 85.50 m (men), 63.80 m (women). Window 19 Jun 2027 – 18 Jun 2028 (marathon from 1 Nov 2026).", src: "World Athletics" },
  { sport: "Weightlifting", team: "All categories", status: "contention", desc: "Cumulative ranking on best five totals. Window 27 Jul 2026 – 7 May 2028.", src: "IWF" },
  { sport: "Table tennis", team: "Singles, doubles & mixed team", status: "contention", desc: "Continental events, the Mixed Team World Cup in Chengdu (28 Nov – 5 Dec 2027), then world rankings through Jun 2028.", src: "ITTF" },
  { sport: "Squash", team: "Singles", status: "contention", desc: "PSA rankings on 22 May 2028, then a final qualifying tournament in Jun 2028.", src: "World Squash" },
  { sport: "Judo", team: "All weights", status: "contention", desc: "Ranking only, window 15 Jun 2026 – 12 Jun 2028. No Indian in the world's top 17 in any weight — not a medal hope.", src: "IJF" },
];

const PATHWAY_MAP: Record<string, [string, number][]> = {
  "Hockey|Men's team": [["Asian Games gold", 1], ["LA28 place secured", 1], ["Squad to be named", 0]],
  "Hockey|Women's team": [["Asian Games gold", 1], ["LA28 place secured", 1], ["Squad to be named", 0]],
  "Cricket|Women's T20 team": [["Best Asian team at T20 World Cup", 1], ["Asia place secured", 1], ["Squad to be named", 0]],
  "Archery|Compound mixed team": [["Asian Games gold", 1], ["Quota place won", 1], ["Final squad confirmed", 0]],
  "Shooting|3 quota places": [["Quota places won — Doha", 1], ["NRAI trials", 2], ["Squad announced", 0]],
  "Cricket|Men's T20 team": [["Rankings cut-off 31 Dec 2026", 2], ["Qualifier Feb 2028 if needed", 0], ["LA28 place decided", 0]],
  "Archery|Recurve teams": [["World Champs Medellín 2027", 0], ["Continental / final qualifiers 2028", 0], ["Quota places", 0]],
  "Wrestling|All weights": [["World Champs 2027", 0], ["Rankings / Asian qualifier", 0], ["Final world qualifier", 0]],
  "Boxing|All weights": [["World Champs Astana 2027", 0], ["Continental qualifiers", 0], ["World qualifiers 2028", 0]],
  "Badminton|Singles & doubles": [["Ranking window 3 May 2027 – 30 Apr 2028", 0], ["Rankings published 2 May 2028", 0], ["Places confirmed", 0]],
  "Athletics|Track & field": [["Standard / ranking window", 2], ["Window closes 18 Jun 2028", 0], ["Entries confirmed", 0]],
  "Weightlifting|All categories": [["Ranking window to 7 May 2028", 2], ["Best five totals count", 0], ["Places confirmed", 0]],
  "Table tennis|Singles, doubles & mixed team": [["Continental events", 0], ["Mixed Team World Cup 28 Nov – 5 Dec 2027", 0], ["Rankings to Jun 2028", 0]],
  "Squash|Singles": [["PSA rankings to 22 May 2028", 2], ["Final qualifier Jun 2028", 0], ["Places confirmed", 0]],
  "Judo|All weights": [["Ranking window to 12 Jun 2028", 2], ["Top-17 threshold", 0], ["Places confirmed", 0]],
};

/* v1.4.102: the watchlist is the merged /road-to-la-2028 watchlist.
   The 11 sports and their notes are /next-major's own copy; the photos
   and athlete links come from the old page's LA_WATCH cards (photos are
   the site's sport images — the badminton card uses the generic rally
   shot, never the Sindhu photo, for a four-athlete card; squash uses
   Abhay Singh's verified photo). Table tennis has no photo in the
   library, so its card shows the page's letter tile instead. Slugs are
   verified athlete profiles (findPerson); sports with no single lead
   athlete (Hockey, Archery) render their names unlinked, as before. */
const WATCHLIST = [
  { sport: "Athletics · Javelin", names: "Neeraj Chopra", note: "Gold in Tokyo, silver in Paris. India's most consistent Olympic event of the decade.", img: "/img/hero-javelin.webp", slug: "neeraj-chopra" },
  { sport: "Shooting", names: "Manu Bhaker · Sarabjot Singh · Swapnil Kusale", note: "Three of India's six medals in Paris — and three quota places already won for LA28 at Doha.", img: "/img/shooting.webp", slug: "manu-bhaker" },
  { sport: "Hockey", names: "Men's and women's teams", note: "Men's bronze in Tokyo and Paris. Both teams won the Asian Games gold and qualified for LA28.", img: "/img/hockey.webp" },
  { sport: "Wrestling", names: "Aman Sehrawat", note: "A medal at every Games since 2008. Aman Sehrawat won bronze at 21 in Paris.", img: "/img/wrestling.webp", slug: "aman-sehrawat" },
  { sport: "Cricket", names: "Men's and women's T20 squads", note: "The women's team is already qualified for LA28; the men's place is decided by the 31 Dec 2026 rankings cut-off.", img: "/img/cricket.webp", slug: "shafali-verma" },
  { sport: "Archery", names: "Compound and recurve squads", note: "India already holds the mixed team place.", img: "/img/archery.webp" },
  { sport: "Boxing", names: "Lovlina Borgohain", note: "Bronze in Tokyo. LA28 qualification runs through the 2027 World Championships, Astana, and the continental qualifiers.", img: "/img/boxing.webp", slug: "lovlina-borgohain" },
  { sport: "Weightlifting", names: "Mirabai Chanu", note: "Silver in Tokyo. Her Tokyo weight, 49 kg, is no longer an Olympic category; she now lifts at 53 kg.", img: "/img/weightlifting.webp", slug: "mirabai-chanu" },
  { sport: "Badminton", names: "P. V. Sindhu · Lakshya Sen · Satwiksairaj Rankireddy & Chirag Shetty", note: "Sindhu owns two Olympic medals. Qualification for LA28 is by ranking alone, May 2027 to April 2028.", img: "/img/badminton-rally.webp", slug: "pv-sindhu" },
  { sport: "Table tennis", names: "Manush Shah & Diya Chitale", note: "At LA28 the doubles return and a mixed team event debuts — India's opening is in the doubles.", img: "", slug: "manush-utpalbhai-shah" },
  { sport: "Squash", names: "Anahat Singh · Abhay Singh", note: "India's route is the world rankings, settled on 22 May 2028.", img: "/img/real-abhay-singh.webp", slug: "anahat-singh" },
];

 // New and returning sports (section 04 Programme card) — filterable list
 // as in the preview's latest build (v1.4.30): letter tile, gold name,
 // detail line, colour-coded badge; categories 4 returns / 3 debut / 1 para.
 // Boxing uses tile "X" because "B" is taken by Baseball & softball.
 type NrCat = "returns" | "debut" | "para";
 interface NewSport { tile: string; name: string; detail: string; badge: string; badgeClass: "returns" | "debut" | "para"; cat: NrCat; }
 const NEW_RETURNING: NewSport[] = [
   { tile: "C", name: "Cricket", detail: "T20 · Fairplex, Pomona · India’s big one", badge: "128YR", badgeClass: "returns", cat: "returns" },
   { tile: "S", name: "Squash", detail: "Singles, 16 players each · Universal Studios", badge: "DEBUT", badgeClass: "debut", cat: "debut" },
   { tile: "A", name: "Compound archery", detail: "India already holds the mixed team place", badge: "DEBUT", badgeClass: "debut", cat: "debut" },
   { tile: "F", name: "Flag football", detail: "5-a-side · BMO Stadium", badge: "DEBUT", badgeClass: "debut", cat: "debut" },
   { tile: "L", name: "Lacrosse", detail: "Fast sixes · BMO Stadium", badge: "120YR", badgeClass: "returns", cat: "returns" },
   { tile: "B", name: "Baseball & softball", detail: "Dodger Stadium; Oklahoma City", badge: "BACK", badgeClass: "returns", cat: "returns" },
   { tile: "X", name: "Boxing", detail: "Confirmed by the IOC Session, Mar 2025", badge: "BACK", badgeClass: "returns", cat: "returns" },
   { tile: "P", name: "Para climbing", detail: "15–27 Aug 2028", badge: "PARA", badgeClass: "para", cat: "para" },
 ];

type FixtureType = "cricket" | "ceremony" | "paralympics";
interface FixtureEvent {
  type: FixtureType;
  typeLabel: string;
  title: string;
  start: string;
  end: string;
  rangeLabel: string;
  venue: string;
  teams: string;
  athletes: string;
  outcome: string;
  tagStart?: string;
  tagEnd?: string;
}

const FIXTURE_EVENTS: FixtureEvent[] = [
  { type: "cricket", typeLabel: "Cricket", title: "Women's cricket T20", start: "2028-07-12", end: "2028-07-20", rangeLabel: "12–20 Jul 2028", venue: "Fairplex, Pomona", teams: "India women's T20 team · Opponents TBA — draw not published", athletes: "Squad to be announced", outcome: "Not played yet", tagStart: "Women's T20 starts", tagEnd: "Women's T20 ends" },
  { type: "ceremony", typeLabel: "Ceremony", title: "Opening ceremony", start: "2028-07-14", end: "2028-07-14", rangeLabel: "14 Jul 2028", venue: "LA Memorial Coliseum + SoFi Stadium", teams: "No teams competing — ceremonial event", athletes: "India contingent — to be announced", outcome: "Not played yet", tagStart: "Opening" },
  { type: "cricket", typeLabel: "Cricket", title: "Men's cricket T20", start: "2028-07-22", end: "2028-07-29", rangeLabel: "22–29 Jul 2028", venue: "Fairplex, Pomona", teams: "India men's T20 team · Opponents TBA — draw not published", athletes: "Squad to be announced", outcome: "Not played yet", tagStart: "Men's T20 starts", tagEnd: "Men's T20 ends" },
  { type: "ceremony", typeLabel: "Ceremony", title: "Closing ceremony", start: "2028-07-30", end: "2028-07-30", rangeLabel: "30 Jul 2028", venue: "LA Memorial Coliseum", teams: "No teams competing — ceremonial event", athletes: "India contingent — to be announced", outcome: "Not played yet", tagStart: "Closing" },
  { type: "paralympics", typeLabel: "Paralympic Games", title: "Paralympic Games", start: "2028-08-15", end: "2028-08-27", rangeLabel: "15–27 Aug 2028", venue: "Los Angeles", teams: "India Paralympic team · Opponents / fields TBA", athletes: "Squad to be announced — para qualification is per sport", outcome: "Not played yet", tagStart: "Paralympics start", tagEnd: "Paralympics end" },
];

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function isoOf(y: number, m: number, d: number): string {
  return y + "-" + (m + 1 < 10 ? "0" : "") + (m + 1) + "-" + (d < 10 ? "0" : "") + d;
}
function fixturesOn(iso: string): FixtureEvent[] {
  return FIXTURE_EVENTS.filter(f => iso >= f.start && iso <= f.end);
}
function inGamesPeriod(iso: string): boolean {
  return (iso >= "2028-07-14" && iso <= "2028-07-30") || (iso >= "2028-08-15" && iso <= "2028-08-27");
}
function prettyDate(iso: string): string {
  const parts = iso.split("-");
  const y = +parts[0], m = +parts[1] - 1, d = +parts[2];
  const dt = new Date(Date.UTC(y, m, d));
  return DAY_NAMES[dt.getUTCDay()] + ", " + d + " " + MONTH_NAMES[m] + " " + y;
}

function pad2(n: number): string {
  return (n < 10 ? "0" : "") + n;
}

export default function NextMajor() {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // White-stripe fix (v1.4.32): while on this page the body behind the
  // page-to-footer gap is the page's own dark tone (#04091a) in both
  // themes. The gap is 84px .pb-safe-bottom padding + 44px footer
  // margin-top; both are transparent, so the light theme's cream body
  // (#FBF8F3) showed through as a white band. Spacing is untouched;
  // the class is removed on unmount so no other page is affected.
  useEffect(() => {
    document.body.classList.add("nm-page");
    return () => document.body.classList.remove("nm-page");
  }, []);

  // Countdown to the opening ceremony (15 Jul 2028 00:00 UTC = 14 Jul 17:00 LA time).
  const diff = Math.max(0, COUNTDOWN_TARGET - nowMs);
  const cdD = Math.floor(diff / 86400000);
  const cdH = Math.floor((diff % 86400000) / 3600000);
  const cdM = Math.floor((diff % 3600000) / 60000);
  const cdS = Math.floor((diff % 60000) / 1000);

  // Next-up days to the 31 Dec 2026 men's cricket rankings cut-off.
  const nextUpDays = useMemo(() => {
    const d = new Date(nowMs);
    const today = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    const days = Math.round((NEXT_UP_TARGET - today) / 86400000);
    if (days > 1) return days + " days to go";
    if (days === 1) return "1 day to go";
    if (days === 0) return "Today";
    return "Cut-off passed";
  }, [nowMs]);

  // Roadmap More/Less (preview: first 5 of 12 shown, gold More button).
  const [roadmapExpanded, setRoadmapExpanded] = useState(false);
  // Stepper: tap a milestone to expand its detail; the in-progress step starts open.
  const [activeStep, setActiveStep] = useState(() => Math.max(0, ROADMAP.findIndex((r) => r.status === "now")));
  const roadmapDone = ROADMAP.filter((r) => r.status === "done").length;
  const roadmapNow = ROADMAP.filter((r) => r.status === "now").length;

  // Tracker filters + expandable cards.
  const [sportFilter, setSportFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [nrFilter, setNrFilter] = useState<"all" | NrCat>("all");
  const nrRows = NEW_RETURNING.filter(s => nrFilter === "all" || s.cat === nrFilter);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const sports = useMemo(() => Array.from(new Set(TRACKER.map(t => t.sport))), []);
  const rows = TRACKER.filter(t =>
    (sportFilter === "all" || t.sport === sportFilter) &&
    (statusFilter === "all" || t.status === statusFilter));
  const isOpen = (key: string, fallback: boolean) => (key in toggled ? toggled[key] : fallback);
  const toggleCard = (key: string, fallback: boolean) =>
    setToggled(prev => ({ ...prev, [key]: !(key in prev ? prev[key] : fallback) }));

  // Fixtures calendar (section 04).
  const [calMonth, setCalMonthState] = useState<6 | 7>(6);
  const [calSelected, setCalSelected] = useState("2028-07-14");
  const setCalMonth = (m: 6 | 7) => {
    setCalMonthState(m);
    setCalSelected(m === 6 ? "2028-07-14" : "2028-08-15");
  };
  const calYear = 2028;
  const calFirst = new Date(Date.UTC(calYear, calMonth, 1));
  const calLead = (calFirst.getUTCDay() + 6) % 7; // Monday-first
  const calDaysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
  const calSelectedFixtures = fixturesOn(calSelected);

  // Fixtures table scroll fade (Sport column pinned; hint fades at the end).
  const fixScrollRef = useRef<HTMLDivElement | null>(null);
  const fixWrapRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const sc = fixScrollRef.current;
    const wrap = fixWrapRef.current;
    if (!sc || !wrap) return;
    const update = () => {
      const max = sc.scrollWidth - sc.clientWidth;
      const x = sc.scrollLeft;
      wrap.classList.toggle("is-scrolled-end", max > 4 && x >= max - 6);
      wrap.classList.toggle("is-scrolled-mid", x > 8 && x < max - 6);
      const hint = wrap.querySelector(".fix-scroll-hint") as HTMLElement | null;
      if (hint) hint.style.opacity = max > 4 && x >= max - 6 ? "0.35" : "1";
    };
    sc.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      sc.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const scrollToRoadmap = () => {
    document.getElementById("sec-qual")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="nm">
      <div className="wrap">
        {/* Hero + Games Overview */}
        <div className="hero" id="hero">
          <div className="hero-grid">
            <div>
              <p className="hero-kicker">Olympic Games · Los Angeles · 2028</p>
              <h1>Road to<br /><span className="grad">LA28</span><span className="status-badge upcoming">Upcoming</span></h1>
              <div className="cd-bar" role="timer" aria-label="Countdown to the opening ceremony">
                <div className="cd-cell"><span className="num" id="cdD">{cdD}</span><span className="unit">Days</span></div>
                <div className="cd-cell"><span className="num" id="cdH">{pad2(cdH)}</span><span className="unit">Hours</span></div>
                <div className="cd-cell"><span className="num" id="cdM">{pad2(cdM)}</span><span className="unit">Mins</span></div>
                <div className="cd-cell"><span className="num" id="cdS">{pad2(cdS)}</span><span className="unit">Secs</span></div>
              </div>
              <p className="cd-note">Opening ceremony: 14 July 2028, 17:00 Los Angeles time — the first dual-venue opening, at the LA Memorial Coliseum and SoFi Stadium.</p>
              <button type="button" className="btn-follow" onClick={scrollToRoadmap}>
                Follow India’s Journey <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
              </button>
            </div>
            <div className="overview">
              <h2>Games Overview</h2>
              {OVERVIEW.map(o => (
                <div className="ov-row" key={o.label}>
                  <span className="ov-ic"><NmIcon name={o.icon} size={18} /></span>
                  <div>
                    <div className="ov-label">{o.label}</div>
                    <div className="ov-value">{o.value}{o.sub ? <small>{o.sub}</small> : null}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 01 What is confirmed */}
        <section className="block" id="sec-confirmed" aria-labelledby="h-confirmed">
          <div className="sec-head">
            <span className="sec-num">01</span>
            <div>
              <h2 id="h-confirmed">What is confirmed</h2>
              <p className="sec-sub">Dates, venues and programme — confirmed by the IOC and LA28</p>
            </div>
          </div>
          {/* v1.4.189 — confidence badge + per-section last verified
              (review). The date is the page's verified date. */}
          <div className="nm-sec-meta">
            <StatusTag status="verified" label="Confirmed by IOC" />
            <span className="src">Last verified: 16 Nov 2026</span>
          </div>
          <div className="kpi-strip" id="kpiStrip">
            {KPIS.map(k => (
              <div className="kpi" key={k.label}>
                <span className="k-ic"><NmIcon name={k.icon} size={26} /></span>
                <div>
                  <div className={"k-num" + (k.tba ? " tba" : "")}>{k.dynamic === "days" ? <span id="kpiDays">{cdD}</span> : k.value}</div>
                  <div className="k-label">{k.label}</div>
                </div>
              </div>
            ))}
          </div>
          <p className="para-label">Paralympic Games</p>
          <div className="kpi-strip para-strip" id="paraStrip">
            {PARA_KPIS.map(k => (
              <div className="kpi" key={k.label}>
                <span className="k-ic"><NmIcon name={k.icon} size={26} /></span>
                <div>
                  <div className="k-num">{k.value}</div>
                  <div className="k-label">{k.label}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 02 India qualification tracker */}
        <section className="block" id="sec-qual" aria-labelledby="h-qual">
          <div className="sec-head">
            <span className="sec-num">02</span>
            <div>
              <h2 id="h-qual">India qualification tracker</h2>
              <p className="sec-sub">Sport-wise tracker · Teams · Individual athletes — quota places belong to India, not to the athlete</p>
            </div>
          </div>
          <div className="nm-sec-meta">
            <StatusTag status="reported" label="Federation-published" />
            <span className="src">Last verified: 16 Nov 2026</span>
          </div>
          <div className="filters" id="trackerFilters">
            <label><span>Sport</span>
              <select id="sportFilter" value={sportFilter} onChange={e => setSportFilter(e.target.value)}>
                <option value="all">All sports</option>
                {sports.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label>Status
              <select id="statusFilter" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                <option value="all">All statuses</option>
                <option value="qualified">Qualified</option>
                <option value="selection">Selection pending</option>
                <option value="contention">In contention</option>
                <option value="notyet">Not yet qualified</option>
              </select>
            </label>
            <span className="f-count" id="trackerCount">Showing {rows.length} of {TRACKER.length}</span>
          </div>
          <div className="tracker" id="trackerGrid">
            {rows.length === 0 ? (
              <div className="nm-panel empty-note" style={{ gridColumn: "1/-1" }}>No entries match this filter yet.</div>
            ) : rows.map((t, idx) => {
              const key = t.sport + "|" + t.team;
              const isQ = t.status === "qualified";
              const fallback = isQ || idx === 0;
              const open = isOpen(key, fallback);
              const chipLabel = isQ ? "QUALIFIED" : t.status === "selection" ? "SELECTION PENDING" : "IN CONTENTION";
              const chipCls = isQ ? "qualified" : t.status === "selection" ? "selection" : "contention";
              const steps = PATHWAY_MAP[key] ?? [["Qualification route", 0], ["Key dates", 0], ["Place decided", 0]];
              const doneCount = steps.filter(s => s[1] === 1).length;
              const pct = Math.round((doneCount / steps.length) * 100);
              const barCls = isQ ? "q" : t.status === "selection" ? "s" : "c";
              const grad = isQ
                ? "linear-gradient(90deg,#0f5132,#12805c 55%,#b57f16)"
                : t.sport === "Shooting"
                  ? "linear-gradient(90deg,#1e3a5f,#2563eb 60%,#7c3aed)"
                  : t.sport === "Cricket"
                    ? "linear-gradient(90deg,#7c2d12,#ea580c 60%,#b57f16)"
                    : t.sport === "Archery"
                      ? "linear-gradient(90deg,#713f12,#ca8a04 60%,#12805c)"
                      : "linear-gradient(90deg,#12264e,#1e3a6e 60%,#3a2a0a)";
              return (
                <article className={"nm-track" + (isQ ? " is-qualified" : "")} key={key}>
                  <button type="button" className="track-head" style={{ background: grad }} aria-expanded={open ? "true" : "false"} onClick={() => toggleCard(key, fallback)}>
                    <span className="track-head-main">
                      <span className="track-sport">{t.sport}{isQ ? " ✓" : ""}</span>
                      <span className="track-team" style={{ display: "block" }}>{t.team}</span>
                    </span>
                    <span className="track-head-right">
                      <span className={"q-chip " + chipCls}>{chipLabel}</span>
                      <span className="track-chevron" aria-hidden="true">{open ? "▾" : "▸"}</span>
                    </span>
                  </button>
                  <div className="track-body" hidden={!open}>
                    {isQ ? <div className="track-qualified-banner">✓ Qualified for LA28 — place secured for India. Final squad is named after selection.</div> : null}
                    {t.names ? <p className="t-names" style={{ marginTop: 0 }}>{t.names}</p> : null}
                    <p>{t.desc}</p>
                    <ol className="pathway" aria-label="Qualification pathway">
                      {steps.map((s, si) => {
                        const cls = s[1] === 1 ? "done" : s[1] === 2 ? "current" : "";
                        const sym = s[1] === 1 ? "✓" : s[1] === 2 ? "●" : String(si + 1);
                        return (
                          <li key={s[0]} className={cls}>
                            <span className="pw-dot">{sym}</span>
                            <span className="pw-label">{s[0]}</span>
                          </li>
                        );
                      })}
                    </ol>
                    <div className="progress-row">
                      <div className="progress-track" aria-hidden="true"><div className={"progress-fill " + barCls} style={{ width: pct + "%" }} /></div>
                      <span className="progress-text">{doneCount} of {steps.length} stages complete</span>
                    </div>
                    <div className="t-foot">
                      <span className="src">Source: {t.src}</span>
                      {/* v1.4.189 — confidence badge (review): the
                          qualification route is published by the
                          federation named beside it. */}
                      <StatusTag status="reported" label="Federation-published" />
                      <span style={{ fontSize: ".78rem", fontWeight: 700, color: "var(--ink-3)" }}>
                        {isQ ? "Place secured" : t.status === "selection" ? "Quota won · athletes to be decided" : "Route open — see pathway"}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="next-up" aria-label="Next up">
            <div className="next-up-label" aria-hidden="true">★ Next up — nearest date ahead</div>
            <div className="next-up-top">
              <span className="next-up-chip qual">Qualification Event</span>
              <span className="next-up-chip sport">Cricket</span>
              <span className="next-up-date">31 Dec 2026</span>
            </div>
            <div className="next-up-title">Men’s T20I rankings cut-off</div>
            <div className="next-up-text">Decides Asia’s men’s place at LA28</div>
            <div><span className="next-up-days" id="nextUpDays">{nextUpDays}</span></div>
          </div>
          <div className="nm-panel pad" data-stepper>
            <h3>The journey so far — and what’s next</h3>
            <div className="stepper-progress" aria-label={`${roadmapDone} of ${ROADMAP.length} milestones done, ${roadmapNow} in progress`}>
              <div className="stepper-track" aria-hidden="true">
                <span className="stepper-fill done" style={{ width: `${(roadmapDone / ROADMAP.length) * 100}%` }} />
                <span className="stepper-fill now" style={{ width: `${(roadmapNow / ROADMAP.length) * 100}%` }} />
              </div>
              <p className="stepper-count"><strong>{roadmapDone} done</strong> · {roadmapNow} in progress · {ROADMAP.length - roadmapDone - roadmapNow} upcoming</p>
            </div>
            <ol className="steps" id="roadmapSteps">
              {ROADMAP.map((r, i) => (
                <li key={r.when + r.title} hidden={!roadmapExpanded && i >= ROADMAP_VISIBLE} className={activeStep === i ? "active" : ""}>
                  <button type="button" className="step-btn" aria-expanded={activeStep === i} aria-controls={`roadmap-step-${i}`} onClick={() => setActiveStep(activeStep === i ? -1 : i)}>
                    <span className={"dot " + r.status} />
                    <span className="step-text">
                      <span className="st-when">{r.when}</span>
                      <span className={"pill " + r.status}>{r.label}</span>
                      <span className="st-title">{r.title}</span>
                      <span className="st-desc" id={`roadmap-step-${i}`} hidden={activeStep !== i}>{r.desc}</span>
                    </span>
                    <span className="step-chev" aria-hidden="true">{activeStep === i ? "−" : "+"}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="roadmap-more-wrap" id="roadmapMoreWrap" hidden={ROADMAP.length <= ROADMAP_VISIBLE}>
              <button type="button" className="roadmap-more-btn" id="roadmapMoreBtn" aria-expanded={roadmapExpanded ? "true" : "false"} aria-controls="roadmapSteps" onClick={() => setRoadmapExpanded(v => !v)}>{roadmapExpanded ? "Less" : "More"}</button>
            </div>
          </div>
        </section>

        {/* 03 Athletes and teams to watch */}
        <section className="block" id="sec-watch" aria-labelledby="h-watch">
          <div className="sec-head">
            <span className="sec-num">03</span>
            <div>
              <h2 id="h-watch">Athletes and teams to watch</h2>
              <p className="sec-sub">Form guide, not a prediction — every name is a verified profile or a named squad</p>
            </div>
          </div>
          <div className="nm-sec-meta">
            <StatusTag status="provisional" label="Watchlist" />
            <span className="src">Last verified: 16 Nov 2026</span>
          </div>
          <div id="watchlistWrap">
            <h3 style={{ margin: "26px 0 4px", fontSize: "1.15rem", fontWeight: 800 }}>Watchlist — India’s medal hopes</h3>
            <p style={{ margin: 0, color: "var(--ink-2)", fontSize: ".92rem" }}>Based on Olympic form at Tokyo 2020 and Paris 2024, and on LA28 qualification status. A guide to form, not a prediction.</p>
            <div className="watch-grid">
              {WATCHLIST.map(w => (
                <div className="nm-watch" key={w.sport}>
                  <div className="nm-watch-img">
                    {w.img ? <img src={w.img} alt="" loading="lazy" /> : <span className="nm-watch-tile" aria-hidden="true">{w.sport.charAt(0)}</span>}
                  </div>
                  <div className="nm-watch-body">
                    <div className="w-sport">{w.sport}</div>
                    {/* v1.4.189 — confidence badge (review): the watchlist
                        is a form guide, not a confirmed squad. */}
                    <div style={{ margin: "6px 0 2px" }}><StatusTag status="provisional" label="Watchlist" /></div>
                    <h4>{w.slug ? <Link href={`/athletes/${w.slug}`}>{w.names}</Link> : w.names}</h4>
                    <p>{w.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {/* v1.4.102: TOPS panel ported verbatim from the old /road-to-la-2028 page — the one /next-major section it had no equivalent of. */}
          <div className="nm-tops" data-testid="tops-panel">
            <p className="tops-kicker">How India backs its contenders</p>
            <h3>Target Olympic Podium Scheme</h3>
            <p>Running since 2014. A recent Lok Sabha reply lists 162 athletes plus the men&rsquo;s and women&rsquo;s hockey teams in the core group, and 254 athletes in the development group. Core group athletes receive ₹50,000 a month.</p>
            <p className="tops-src"><a href="https://sansad.in/getFile/loksabhaquestions/annex/176/AU1821.pdf?source=pqals" target="_blank" rel="noreferrer">Lok Sabha reply</a> · <a href="https://www.sportsauthorityofindia.nic.in/sai_new/target-olympic-podium" target="_blank" rel="noreferrer">SAI</a></p>
          </div>
        </section>

        {/* 04 Competition centre */}
        <section className="block" id="sec-comp" aria-labelledby="h-comp">
          <div className="sec-head">
            <span className="sec-num">04</span>
            <div>
              <h2 id="h-comp">Competition centre</h2>
              <p className="sec-sub">Fixtures · Results · Rankings — the Games have not started; this is the confirmed programme</p>
            </div>
          </div>
          <div className="nm-sec-meta">
            <StatusTag status="verified" label="Confirmed by IOC" />
            <StatusTag status="provisional" label="TBA" />
            <span className="src">Last verified: 16 Nov 2026</span>
          </div>
          <div id="compBody">
            <div className="nm-panel pad" style={{ marginBottom: 14 }}>
              <h3>India fixtures — LA28</h3>
              <p className="cal-intro">Tap a date in the Games period to see the details below the calendar — venue, teams competing, athletes performing and outcome. Only confirmed fixtures are marked; every other day is honestly empty for now.</p>
              <div className="cal-nav">
                <button type="button" className="cal-nav-btn" id="calPrev" aria-label="Previous month" disabled={calMonth === 6} onClick={() => { if (calMonth > 6) setCalMonth(5 as 6 | 7); }}>‹</button>
                <div className="cal-title">
                  <div className="cal-month" id="calMonthTitle">{MONTH_NAMES[calMonth]} 2028</div>
                  <div className="cal-range" id="calMonthRange">{calMonth === 6 ? "Olympic Games · 14–30 Jul 2028" : "Paralympic Games · 15–27 Aug 2028"}</div>
                </div>
                <button type="button" className="cal-nav-btn" id="calNext" aria-label="Next month" disabled={calMonth === 7} onClick={() => { if (calMonth < 7) setCalMonth(7); }}>›</button>
                <div className="cal-tabs" role="group" aria-label="Choose month">
                  <button type="button" className="cal-month-tab" data-cal-month="6" aria-pressed={calMonth === 6 ? "true" : "false"} onClick={() => setCalMonth(6)}>July 2028 · Olympics</button>
                  <button type="button" className="cal-month-tab" data-cal-month="7" aria-pressed={calMonth === 7 ? "true" : "false"} onClick={() => setCalMonth(7)}>August 2028 · Paralympics</button>
                </div>
              </div>
              <div className="cal-legend" aria-label="Calendar legend">
                <span><i className="cal-dot ceremony" /> Ceremony</span>
                <span><i className="cal-dot cricket" /> Cricket</span>
                <span><i className="cal-dot paralympics" /> Paralympic Games</span>
                <span><i className="cal-dot games" /> Games period</span>
              </div>
              <div className="cal-week" aria-hidden="true"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
              <div className="cal-grid" id="fixCalGrid" role="group" aria-label="Fixtures calendar">
                {Array.from({ length: calLead }, (_, b) => <span className="cal-blank" aria-hidden="true" key={"blank-" + b} />)}
                {Array.from({ length: calDaysInMonth }, (_, i) => {
                  const d = i + 1;
                  const iso = isoOf(calYear, calMonth, d);
                  const list = fixturesOn(iso);
                  let tag = "";
                  list.forEach(f => {
                    if (iso === f.start && f.tagStart) tag = f.tagStart;
                    else if (iso === f.end && f.tagEnd && !tag) tag = f.tagEnd;
                  });
                  const tagType = list.find(f => (iso === f.start && f.tagStart) || (iso === f.end && f.tagEnd))?.type ?? "";
                  const label = prettyDate(iso) + (list.length ? " — " + list.map(f => f.title).join(", ") : " — no confirmed India fixture");
                  const cls = "cal-day" + (inGamesPeriod(iso) ? " in-games" : "") + (list.length ? " has-event" : "") + (iso === calSelected ? " selected" : "");
                  return (
                    <button type="button" key={iso} className={cls} data-cal-date={iso} aria-label={label} aria-pressed={iso === calSelected ? "true" : "false"} onClick={() => setCalSelected(iso)}>
                      <span className="cal-dnum">{d}</span>
                      <span className="cal-dots">{list.map(f => <i className={"cal-dot " + f.type} key={f.title} />)}</span>
                      {tag ? <span className={"cal-tag " + tagType}>{tag}</span> : null}
                    </button>
                  );
                })}
              </div>
              <div className="cal-detail" id="fixCalDetail" aria-live="polite">
                {calSelectedFixtures.length === 0 ? (
                  <>
                    <div className="cal-detail-head"><span className="cd-date">{prettyDate(calSelected)}</span></div>
                    <p className="cal-empty"><strong>No confirmed India fixture on this date yet.</strong> Fixtures are added here as the official LA28 schedule confirms them — nothing is pencilled in before then.</p>
                  </>
                ) : (
                  <>
                    <div className="cal-detail-head">
                      <span className="cd-date">{prettyDate(calSelected)}</span>
                      {calSelectedFixtures.map(f => <span className={"cal-type-chip " + f.type} key={f.title}>{f.typeLabel}</span>)}
                    </div>
                    {calSelectedFixtures.map(f => (
                      <div className="cal-fixture" key={f.title}>
                        <h4>{f.title}</h4>
                        <dl className="cal-fields">
                          <div><dt>Date</dt><dd>{f.start === f.end ? f.rangeLabel : f.rangeLabel + " · this date is inside the event window"}</dd></div>
                          <div><dt>Venue</dt><dd>{f.venue}</dd></div>
                          <div><dt>Teams competing</dt><dd>{f.teams}</dd></div>
                          <div><dt>Athletes performing</dt><dd>{f.athletes}</dd></div>
                          <div><dt>Outcome</dt><dd>{f.outcome}</dd></div>
                        </dl>
                      </div>
                    ))}
                  </>
                )}
              </div>
              <div className="fix-table-head">
                <h4>All fixtures</h4>
                <p>Every India fixture for LA28 in one table.</p>
                <div className="fix-table-wrap" id="fixTableWrap" ref={fixWrapRef}>
                  <div className="fix-scroll-meta">
                    <span className="fix-cols-note">Sport stays pinned as you scroll — now with Round &amp; Opponent</span>
                    <span className="fix-scroll-hint" aria-hidden="true">Scroll sideways →</span>
                  </div>
                  <div className="fix-scroll-outer">
                    <div className="fix-scroll" id="fixScroll" ref={fixScrollRef} tabIndex={0} role="region" aria-label="All fixtures table — scroll sideways to see Round, Opponent and all columns. Sport column stays pinned.">
                      <table className="fix">
                        <thead>
                          <tr><th scope="col">Sport</th><th scope="col">Date</th><th scope="col">Venue</th><th scope="col">Round</th><th scope="col">Opponent</th><th scope="col">Result</th><th scope="col">Rankings / Standings</th></tr>
                        </thead>
                        <tbody>
                          <tr data-cat="ceremonies"><td className="fx-sport">Opening ceremony</td><td className="fx-date">14 Jul 2028</td><td className="fx-venue">LA Memorial Coliseum + SoFi Stadium</td><td className="fx-tba">—</td><td className="fx-tba">—</td><td className="fx-tba">Not played yet</td><td className="fx-tba">TBA</td></tr>
                          <tr data-cat="cricket"><td className="fx-sport">Cricket · Women</td><td className="fx-date">12–20 Jul 2028</td><td className="fx-venue">Fairplex, Pomona</td><td className="fx-round fx-tba">TBA</td><td className="fx-opp fx-tba">TBA</td><td className="fx-tba">Not played yet</td><td className="fx-tba">TBA</td></tr>
                          <tr data-cat="cricket"><td className="fx-sport">Cricket · Men</td><td className="fx-date">22–29 Jul 2028</td><td className="fx-venue">Fairplex, Pomona</td><td className="fx-round fx-tba">TBA</td><td className="fx-opp fx-tba">TBA</td><td className="fx-tba">Not played yet</td><td className="fx-tba">TBA</td></tr>
                          <tr data-cat="sport"><td className="fx-sport">Hockey · Men &amp; Women</td><td className="fx-date fx-tba">TBA</td><td className="fx-venue fx-tba">TBA</td><td className="fx-round fx-tba">TBA</td><td className="fx-opp fx-tba">TBA</td><td className="fx-tba">Not played yet</td><td className="fx-tba">TBA</td></tr>
                          <tr data-cat="sport"><td className="fx-sport">Archery · Compound mixed</td><td className="fx-date fx-tba">TBA</td><td className="fx-venue fx-tba">TBA</td><td className="fx-round fx-tba">TBA</td><td className="fx-opp fx-tba">TBA</td><td className="fx-tba">Not played yet</td><td className="fx-tba">TBA</td></tr>
                          <tr data-cat="sport"><td className="fx-sport">Shooting</td><td className="fx-date fx-tba">TBA</td><td className="fx-venue fx-tba">TBA</td><td className="fx-round fx-tba">TBA</td><td className="fx-opp fx-tba">TBA</td><td className="fx-tba">Not played yet</td><td className="fx-tba">TBA</td></tr>
                          <tr data-cat="sport"><td className="fx-sport">Athletics · Javelin</td><td className="fx-date fx-tba">TBA</td><td className="fx-venue">LA Memorial Coliseum</td><td className="fx-round fx-tba">TBA</td><td className="fx-opp fx-tba">TBA</td><td className="fx-tba">Not played yet</td><td className="fx-tba">TBA</td></tr>
                          <tr data-cat="ceremonies"><td className="fx-sport">Closing ceremony</td><td className="fx-date">30 Jul 2028</td><td className="fx-venue">LA Memorial Coliseum</td><td className="fx-tba">—</td><td className="fx-tba">—</td><td className="fx-tba">Not played yet</td><td className="fx-tba">TBA</td></tr>
                          <tr data-cat="games"><td className="fx-sport">Paralympic Games</td><td className="fx-date">15–27 Aug 2028</td><td className="fx-venue">Los Angeles</td><td className="fx-tba">—</td><td className="fx-tba">—</td><td className="fx-tba">Not played yet</td><td className="fx-tba">TBA</td></tr>
                        </tbody>
                      </table>
                    </div>
                    <div className="fix-fade" aria-hidden="true" />
                  </div>
                </div>
                <p className="fix-note">Competition has not begun. TBA means LA28 and the federations have not yet published the day-by-day schedule. Venues are listed only where confirmed. Medal outcomes fill in from 14 Jul 2028.</p>
              </div>
            </div>
            <div className="nm-panel pad">
              <h3>Results</h3>
                <p>Results: <strong>competition has not begun.</strong> No results, rankings or standings exist for LA28 yet — they appear in the fixtures table above once the Games start on 14 July 2028.</p>
              <p className="src">LA28 · IOC</p>
            </div>
          </div>
        </section>
        {/* 05 Programme changes */}
        <section className="block" id="sec-programme" aria-labelledby="h-programme">
          <div className="sec-head">
            <span className="sec-num">05</span>
            <div>
              <h2 id="h-programme">Programme changes</h2>
              <p className="sec-sub">New and returning sports at LA28</p>
            </div>
          </div>
          <div className="nm-sec-meta">
            <StatusTag status="verified" label="Confirmed by IOC" />
            <span className="src">Last verified: 16 Nov 2026</span>
          </div>
              <div className="nm-panel pad nm-prog">
                <span className="p-when">Programme</span>
                <h3>New and returning sports</h3>
                <div className="nr-filters" role="group" aria-label="Filter new and returning sports">
                  {(["all", "debut", "returns", "para"] as const).map(f => (
                    <button key={f} type="button" className="nr-pill" aria-pressed={nrFilter === f} onClick={() => setNrFilter(f)}>
                      {f === "all" ? "All" : f === "debut" ? "Debut" : f === "returns" ? "Returns" : "Para"}
                    </button>
                  ))}
                </div>
                <ul className="nr-list">
                  {nrRows.map(s => (
                    <li key={s.name} className="nr-row">
                      <span className="nr-tile" aria-hidden="true">{s.tile}</span>
                      <span className="nr-main">
                        <span className="nr-name">{s.name}</span>
                        <span className="nr-detail">{s.detail}</span>
                      </span>
                      <span className={`nr-badge ${s.badgeClass}`}>{s.badge}</span>
                    </li>
                  ))}
                </ul>
                <p className="nr-note">Breaking, which debuted at Paris 2024, is not on the LA28 programme.</p>
                <p className="nr-note">Women’s football: 16 teams to the men’s 12 — larger for the first time</p>
                {/* v1.4.102: the two Aichi-Nagoya facts from the old /road-to-la-2028 "Five sports join the programme" list — the five sports themselves are already in this card above, so only these two facts needed a home. */}
                <p className="nr-note">Cricket returns after more than a century — India hold both Asian Games T20 golds from Aichi-Nagoya 2026. Squash makes its Olympic debut after India won 5 squash medals at Aichi-Nagoya 2026.</p>
                <p className="src">IOC</p>
              </div>
        </section>

        {/* 06 Medal tracker */}
        <section className="block" id="sec-medal" aria-labelledby="h-medal">
          <div className="sec-head">
            <span className="sec-num">06</span>
            <div>
              <h2 id="h-medal">Medal tracker</h2>
              <p className="sec-sub">India medal tally · Winners · Records</p>
            </div>
          </div>
          <div className="nm-sec-meta">
            <StatusTag status="provisional" label="Locked until the Games start" />
            <span className="src">Last verified: 16 Nov 2026</span>
          </div>
          <div id="medalBody">
            <div className="grid-2">
              <div className="nm-panel pad">
                <h3>LA28 medal tally — India</h3>
                <p>Medals at LA28: <strong>competition has not begun.</strong> India’s tally opens with the first medal events in July 2028.</p>
                <div className="tally">
                  <div className="t-cell gold"><span className="n">–</span><span className="l">Gold</span></div>
                  <div className="t-cell silver"><span className="n">–</span><span className="l">Silver</span></div>
                  <div className="t-cell bronze"><span className="n">–</span><span className="l">Bronze</span></div>
                  <div className="t-cell"><span className="n">–</span><span className="l">Total</span></div>
                </div>
                <p className="src">Tally goes live 14 Jul 2028 · IOC</p>
              </div>
              <div className="nm-panel pad">
                <h3>India’s last two Games</h3>
                <table className="prev">
                  <thead><tr><th>Games</th><th className="num">Gold</th><th className="num">Silver</th><th className="num">Bronze</th><th className="num">Total</th></tr></thead>
                  <tbody>
                    <tr><td>Paris 2024 Olympics (rank 71)</td><td className="num">0</td><td className="num">1</td><td className="num">5</td><td className="num">6</td></tr>
                    <tr><td>Tokyo 2020 Olympics</td><td className="num">1</td><td className="num">2</td><td className="num">4</td><td className="num">7</td></tr>
                    <tr><td>Last two Games combined</td><td className="num">1</td><td className="num">3</td><td className="num">9</td><td className="num">13</td></tr>
                  </tbody>
                </table>
                <p className="src">IOC</p>
              </div>
            </div>
          </div>
        </section>

        {/* v1.4.189 — section 8, Sources (review). The page-level
            "Last verified: 16 Nov 2026" stays; each section above now
            carries its own. */}
        <div className="nm-pagefoot" id="sec-sources">
          <p className="src">Sources: LA28 · IOC · IPC · FIH · ICC · World Archery · ISSF · SAI</p>
          <p>Last verified: 16 Nov 2026</p>
        </div>
      </div>
    </div>
  );
}
