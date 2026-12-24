/* Search and social metadata for every route.
   Pure data, no browser APIs: imported by the client (titles while navigating)
   and by the server (meta tags, JSON-LD, crawler-readable HTML, sitemap). */
import { ARTICLES, PEOPLE, FAQS, SPORTS, personMedals, fmtDate, sportImage, type Person } from "../data";
import { getAthleteExtras } from "../data/athlete-profile-extras";
import { OPEN_FACILITIES, cleanFacilityName, findFacilityBySlug, isIndexableFacility, FAC_DATE, type FacilityEntry } from "../data/rise";
import { primarySport, verifiedMedalCount, isKnownMedallistWithUnverifiedCounts, gamesYears, rosterProfileSummary, type RosterAthlete, type SportContext } from "../data/athletes-all-core";
import { parseHubPath, parseLocalPlacePath, hubParamsFromSlugs, hubSportOf, hubTitle, hubDescription, hubCrumbs, slugify } from "@shared/events-hubs";
import { clipSeoText, formatTitleWithCap, eventMetaTitle, eventMetaDescription } from "@shared/events-directory";
import { isIndexableAthlete, maxYearFromMap } from "@shared/athlete-seo";

import { SITE_NAME, SITE_ORIGIN, HOME_TITLE, HOME_DESCRIPTION, ORG_ID, brandEntities } from "@shared/brand";
import { pageSchema } from "@shared/route-schema";
import { eventBrief, eventSubEventsFor, startStamp, type CoveredEvent } from "@shared/coverage";
import { eventSchema } from "@shared/event-schema";
import { eventCanonicalPath } from "@shared/events-directory";
import { articleDate, INDEX_ROBOTS, indexEvent, ASIAN_PARA, protectedPages, robotsValue } from "@shared/search-policy";
import type { LinkGroup } from "../components/discovery-links";
import { editorialImage, sourceLinks } from "./editorial";
import { decodeHtmlEntities } from "@shared/article-guards";
import { eventOgImage } from "@shared/event-photo";
export function coveredSeo(ev:CoveredEvent, today?:string):Seo {
  const b=eventBrief(ev,today);
  const image=eventOgImage(ev);
  const schema=eventSchema(ev,image,{status:b.status,description:b.description,start:startStamp(ev),subEvents:eventSubEventsFor(ev.event_id)});
  return {title:b.title,description:b.description,path:eventCanonicalPath(ev),image,h1:ev.event_name,
    status:200,type:"website",...(!indexEvent(ev, today)?{noindex:true}:{}),crumbs:[["Events","/events"]],body:[],jsonld:schema?[schema]:[]};
}
export { SITE_NAME };
export const TAGLINE = "Celebrating the rise of a sporting nation";
const DEFAULT_IMG = "/img/hero-javelin.webp";

export type Crumb = [string, string];
export interface Seo {
  groups?: LinkGroup[];
  path: string;            // canonical path
  title: string;           // full <title>
  description: string;
  keywords?: string;
  image: string;           // site-relative
  type: "website" | "article" | "profile";
  status: 200 | 404;
  noindex?: boolean;
  nofollow?: boolean;
  h1: string;
  body: string[];          // crawler-readable paragraphs
  links?: Crumb[];         // related internal links [label, path]
  crumbs?: Crumb[];
  jsonld?: Record<string, unknown>[];
  published?: string;
  sources?: Crumb[];
  sport?: string | null;
  gender?: "M" | "F" | "X";
}

type Page = { t: string; d: string; img?: string; h1?: string; body?: string[]; links?: Crumb[]; crumbs?: Crumb[] };
const P: Record<string, Page> = {
  "/": { t: HOME_TITLE, h1: SITE_NAME, d: HOME_DESCRIPTION, body: [HOME_DESCRIPTION],
    links: [
      ["Live & Trending Now", "/live"],
      ["India Sports Events 2026–27", "/events"],
      ["SAI & Khelo India Facilities", "/facilities"],
      ["Major Events & Road to LA 2028", "/major-events"],
      ["Meet Indian athletes", "/athletes"],
      ["Read sports news", "/news"],
    ] },
  "/live": {t:"Live & Trending Now — Everything Updating Today", h1:"Live & Trending Now — Everything Updating Today", d:"Follow Indian sport today, check tournament days and IST schedules, track the next 14 days and catch up on results.",img:"/img/hero-javelin.webp"},
  "/funzone": {t:"Funzone | Daily Indian sports games",h1:"Funzone",d:"Guess the athlete, compare records, play a 60-second sports quiz and join the fan vote.",img:"/img/crowd-1200.webp"},
  "/news": { t: "Indian sports news, updated daily: results, medals and stories", d: "The latest Indian sports news from the Momentum India Desk — results, medals and stories from the Olympics, Asian Games, Commonwealth Games and Indian sport, updated daily.", img: "/img/crowd.webp" },
  "/legacy": { t: "India's Sporting Legacy: 1,507 medals, 1900–2026", d: "India's sporting legacy in one page — the 1,507-medal hexagon orbit, defining moments, 138 champions, sport-wise medals and 155 fourth-place near misses across the Olympics, Asian Games and Commonwealth Games.", img: "/img/hockey.webp" },
  "/khelo-india-medal-tally": {
    t: "KIYG 2026 Medal Tally: Final Results, States & Sports",
    h1: "Khelo India Youth Games 2026 Medal Tally",
    d: "Completed · Final Results for the 8th Khelo India Youth Games 2026 (Telangana, 11–22 Dec 2026). Maharashtra finished #1: 58G, 35S, 50B — 143 total.",
    img: "/img/hero-javelin-1200.webp",
    body: [
      "Final official results from the 8th Khelo India Youth Games 2026 in Telangana (11–22 Dec 2026): Maharashtra finished #1 with 58 gold, 35 silver and 50 bronze (143 total medals).",
    ],
    crumbs: [["Events", "/events"]],
    links: [
      ["8th Khelo India Youth Games 2026 Event Hub", "/events/khelo-india-youth-games-2026"],
      ["SAI & Khelo India Facilities", "/facilities"],
      ["India's All-Time Medal Tally", "/medals"],
      ["Live & Trending Now", "/live"],
    ],
  },
  "/medals": {
    t: "India Medals & Gold Count: 41 Olympic, 864 Asian, 602 CWG & 60 Paralympic",
    h1: "India's All-Time Medal Tally",
    d: "How many medals has India won? 41 Olympic medals (10 gold, 10 silver, 21 bronze), 864 Asian Games (204G), 602 CWG (215G) — 1,507 total, plus 60 Paralympic medals (16 gold).",
    img: "/img/hockey.webp",
    body: [
      "India has won 1,507 medals across the three Games: 41 at the Olympics (10 gold, 10 silver, 21 bronze), 864 at the Asian Games (204 gold, 266 silver, 394 bronze), and 602 at the Commonwealth Games (215 gold, 207 silver, 180 bronze).",
      "Paralympic and Asian Para Games medals are counted separately: 60 Paralympic medals (16 gold, 21 silver, 23 bronze) plus 114 medals at the 5th Asian Para Games Aichi-Nagoya 2026 (30 gold, 35 silver, 49 bronze).",
    ],
    links: [["India's Sporting Legacy (1,507)", "/legacy"], ["India Para Sports & Tally", "/para"], ["All 3,600+ Indian Athletes", "/athletes"]],
  },
  "/watch": { t: "Where to watch Indian sport: TV channels, streaming and times in IST", h1: "Where to watch",
    d: "Which channel and app shows the ISL, Asian Para Games, Pro Kabaddi, Hockey India League and LA 2028 in India, with start times in IST and calendar reminders.", img: "/img/crowd.webp",
    body: ["The Indian Super League 2026-27 is on Sony Sports Network and SonyLIV, and free on YouTube. The season starts on 10 October 2026."] },
  "/leagues": { t: "Indian sports leagues: ISL, Pro Kabaddi and Hockey India League", h1: "India's leagues",
    d: "Fixtures, results, tables and where to watch for the Indian Super League, Pro Kabaddi League and Hockey India League — every round, updated through the season.", img: "/img/stadium.webp",
    body: ["The ISL 2026-27 season starts on 10 October 2026 with 13 clubs. Pro Kabaddi Season 13 dates are yet to be announced. The Hockey India League returns in January 2027."] },
  "/match-centre": { t: "Match Centre & Results: 55 Sports Daily Ledger", h1: "What happened. What is next.",
    d: "Results and fixtures verified by the Momentum India Desk — what happened, and what is next, across Indian sport.", img: "/img/stadium.webp" },
  "/events": { t: "India Sports Events 2026–27: National Calendar & Directory", h1: "India Sports Events 2026–27",
    d: "India's verified sports events directory for 2026–27 — national championships, marathons, Khelo India and multi-sport Games across all 36 states & UTs.",
    img: "/img/stadium.webp",
    body: ["Explore national championships, marathons, Khelo India, BCCI, AIFF, AFI, AICF, SAI, HYROX, and IRONMAN events across all 36 States and Union Territories of India."],
    links: [["Live & Trending Now", "/live"], ["Major Events & Road to LA 2028", "/major-events"], ["Local & Domestic Events", "/local-events"], ["SAI & Khelo India Facilities", "/facilities"]] },
  "/major-events": { t: "Major Events: Schedule, Medal Tally & Watch | The Momentum India", h1: "Major Events & Road to LA 2028",
    d: "Major international events & Road to LA 2028: schedule, medal tally, qualification tracker, dates & where to watch India compete globally.",
    img: "/img/hero-javelin.webp",
    body: ["Follow India's major multi-sport Games, World Championships and Road to LA 2028 qualification milestones, dates, medal tallies and broadcast guides."],
    links: [["All India Sports Events 2026–27", "/events"], ["Local & Domestic Events", "/local-events"], ["Aichi-Nagoya 2026 Asian Games", "/games/asian-games/aichi-nagoya-2026"], ["Glasgow 2026 Commonwealth Games", "/games/commonwealth-games/glasgow-2026"]] },
  "/local-events": { t: "Local Sports Events India: Dates & Entry | The Momentum India", h1: "Local & National Events in India",
    d: "Verified domestic & local Indian sports events 2026–27: dates, venue, entry & how to reach marathons, nationals and state championships across India.",
    img: "/img/hero-javelin.webp",
    body: ["Browse verified domestic competitions, marathons, federation championships and open participation events across India's 28 states and 8 Union Territories."],
    links: [["Major Events & Road to LA 2028", "/major-events"], ["Full 2026–27 Events Directory", "/events"], ["Sports Facilities by State", "/facilities"]] },
  "/submit-event": { t: "Submit a Local or National Tournament | The Momentum India", h1: "Submit an Indian Sports Event",
    d: "Organisers, coaches and athletes in any Tier-2, Tier-3 or district town in India can submit tournaments with prize pool, watch link and registration details.",
    img: "/img/hero-javelin.webp",
    body: ["Submit local, district, state or national tournaments across all 36 States and Union Territories of India for verification on The Momentum India directory."],
    links: [["Browse All India Events", "/events"], ["Local & Domestic Events", "/local-events"], ["Build a sporting nation", "/sporting-nation"]] },
  "/support": { t: "Support Indian Sport: Adopt a Ground & Gear | The Momentum India", h1: "Support grassroots Indian sport",
    d: "Fund upkeep, floodlights or kit for a local Indian sports ground and pass on outgrown sports gear to young athletes across India.",
    img: "/img/youth-training.webp",
    body: ["Support grassroots athletes in India by adopting a local sports ground or exchanging outgrown kit with verified community academies and schools."],
    links: [["Build a sporting nation", "/sporting-nation"], ["Facilities by state", "/facilities"], ["Pathway for parents", "/pathway"]] },
  "/states": { t: "State medal leaderboards: Khelo India Youth Games and National Games", h1: "State leaderboards",
    d: "Which Indian states win the most medals: Khelo India Youth Games 2025 and National Games 2025 tables, plus districts producing local stars.", img: "/img/youth-training.webp",
    body: ["Maharashtra topped the 2025 Khelo India Youth Games with 158 medals, 58 of them gold. Services won the 2025 National Games with 68 gold medals."] },
  "/fan-zone": { t: "Fan zone: predictions, sports quiz and on this day", h1: "Fan zone",
    d: "Predict India's results and climb the leaderboard, take a quiz on India's Olympic history, and see what happened on this day.", img: "/img/celebration.webp" },
  "/polls": { t: "The People's Verdict: live polls on Indian sport", h1: "The People's Verdict",
    d: "Have your say on the future of Indian sport — live polls on the next Olympic gold, LA 2028 medals and the big events, with results from past polls in the archive.",
    img: "/img/celebration.webp", crumbs: [["Fan zone", "/fan-zone"]],
    links: [["Fan zone", "/fan-zone"], ["India Sports Events 2026–27", "/events"], ["India's medal legacy", "/legacy"]] },
  "/adopt-a-ground": { t: "Adopt a ground and donate sports gear", h1: "Adopt a ground and gear exchange",
    d: "Fund the upkeep, floodlights or kit for a local sports ground, and pass on outgrown sports gear to young athletes in India.", img: "/img/youth-training.webp" },
  "/games/ahmedabad-2030": { t: "Ahmedabad 2030 CWG: Dates, Venues & Guide | The Momentum India", h1: "Ahmedabad 2030 Commonwealth Games", d: "Ahmedabad 2030 Centenary Commonwealth Games: dates, venues, confirmed sports schedule, medal history, tickets & host city guide.", img: "/img/hero-javelin.webp" },
  "/games/asian-games/aichi-nagoya-2026": { t: "Aichi-Nagoya 2026 Medal Tally & Results | The Momentum India", h1: "Aichi-Nagoya 2026 Asian Games", d: "Aichi-Nagoya 2026 Asian Games India Medal Tally, Winners & Results: 85 medals (21 gold, 27 silver, 37 bronze), 4th overall.", img: "/img/real-nagoya-stadium-1200.webp", crumbs: [["Legacy", "/legacy"]], links: [["India's medal legacy", "/legacy"], ["The Games in the events directory", "/events/asian-games-2026-aichi-nagoya"]] },
  "/games/commonwealth-games/glasgow-2026": { t: "Glasgow 2026 India Medal Tally & Results | The Momentum India", h1: "Glasgow 2026 Commonwealth Games", d: "Glasgow 2026 Commonwealth Games India Medal Tally, Winners & Results: 39 medals (13 gold, 17 silver, 9 bronze), 4th overall.", img: "/img/ovo-hydro-glasgow-1200.webp", crumbs: [["Legacy", "/legacy"]], links: [["India's medal legacy", "/legacy"], ["Ahmedabad 2030 — India hosts next", "/games/ahmedabad-2030"], ["The Games in the events directory", "/events/glasgow-commonwealth-games-2026"]] },
  "/athletes": { t: "Indian athletes: the full directory of 3,630 athletes and teams", d: "The full directory of Indian athletes — 3,630 athletes and teams: every India representative at the Olympics, Paralympics, Asian Games, Asian Para Games and Commonwealth Games, plus senior national-team players and chess grandmasters.", img: "/img/relay.webp" },
  "/athletes/compare": { t: "Compare Indian athletes: medals, sport and Games side by side", d: "Pick any two Indian athletes and compare their verified medal records — gold, silver, bronze — sport and Games, side by side.", img: "/img/relay.webp", crumbs: [["Athletes", "/athletes"]] },
  "/guide": { t: "New to Indian sport? A beginner's guide", d: "Plain answers for new fans of Indian sport: how the Olympics, Asian Games and Commonwealth Games work, what a repechage is, and how to follow India at a Games.", img: "/img/crowd.webp" },
  "/next-major": { t: "Next Major: India's road to LA28 — countdown, qualification and fixtures", h1: "Next Major", d: "India's road to the Los Angeles 2028 Olympic and Paralympic Games: live countdown, qualification tracker, fixtures calendar and medal tracker.", img: "/img/hero-javelin.webp", links: [["India Sports Events 2026–27", "/events"]] },
  "/sporting-nation": { t: "Build a sporting nation: grassroots sport in India", h1: "Build a sporting nation",
    d: "What the US, China and the Netherlands do differently, and how India can catch up: a grassroots playbook, local stars, competitions and sponsors for budding talent.", img: "/img/youth-training.webp",
    body: ["At Paris 2024 the United States won 126 Olympic medals, China 91, the Netherlands 34 and India 6. Each leading nation built a system: college sport in the US, mass talent identification and play spaces in China, and volunteer community clubs in the Netherlands.",
      "Take the grassroots pledge as a parent, school, panchayat, company or fan. Nominate a local star, list a local tournament in the community calendar, or sponsor a budding athlete for kit, a season or a full year."],
    links: [["Pathway for parents", "/pathway"], ["Facilities by state", "/facilities"], ["Where champions began", "/stories"]] },
  "/india-sports-vision-2030": { t: "India Sports Vision 2030: the short version", h1: "India Sports Vision 2030",
    d: "Where India stands, eight priorities, a three-phase plan to 2030, the aim and the pathway: the concise summary of Momentum India's India Sports Vision 2030 research.", img: "/img/youth-training.webp",
    body: ["India Sports Vision 2030 in short: 49.4% of adults are not active enough, 554 of 1,174 SAI coach posts are vacant (47.2%), and India won 6 medals at Paris 2024. Eight priorities, a 2027–2030 roadmap, and the aim — Top 10 by 2036, Top 5 by 2047.",
      "The pathway runs from school sport and Khelo India Centres through district and state events, the Khelo India Games, national camps and the Target Olympic Podium Scheme."],
    links: [["Build a sporting nation", "/sporting-nation"], ["Pathway for parents", "/pathway"], ["Facilities by state", "/facilities"]] },
  "/pathway": { t: "Sports pathway for young athletes and parents in India", d: "From school sport to Khelo India and TOPS: the pathway, schemes, scholarships, safety and a find-my-sport quiz — for parents and young athletes, from first tryout to national camp.", img: "/img/youth-training.webp" },
  "/facilities": {
    t: `SAI Centres, Khelo India Academies & Selection Trials (${OPEN_FACILITIES.length} Facilities)`,
    h1: "SAI Centres, Khelo India Academies & Facilities",
    d: `Explore ${OPEN_FACILITIES.length} verified Sports Authority of India (SAI) centres & Khelo India accredited academies across India, plus selection trials by state.`,
    img: "/img/academy.webp",
    body: [`Search ${OPEN_FACILITIES.length} verified SAI training centres, Khelo India accredited academies and National Centres of Excellence (NCOEs) across Indian states, alongside open selection trials and athlete pathways.`],
    links: [["Local & Open Selection Trials", "/local-events"], ["All India Sports Events 2026–27", "/events"], ["Sports Pathway for Young Athletes", "/pathway"]],
  },
  "/stories": { t: "Where champions began: origin stories of Indian athletes", d: "Sourced stories of how India's champions started, from village grounds to the podium — the grounds, coaches and first breaks behind the medals.", img: "/img/wrestling.webp" },
  [ASIAN_PARA]: {
    t: "Asian Para Games 2026: India 4th, 114 Medals (30G, 35S, 49B)",
    h1: "Asian Para Games 2026 in Aichi-Nagoya",
    d: "India finished 4th at the 5th Asian Para Games 2026 in Aichi-Nagoya (18–24 Oct) with 114 medals: 30 gold, 35 silver & 49 bronze. Full standings.",
    img: "/img/real-nagoya-stadium-1200.webp", crumbs: [["Para sport", "/para"]],
    body: ["India finished fourth at the fifth Asian Para Games, held in Aichi-Nagoya, Japan, from 18 to 24 October 2026.",
      "India won 30 gold, 35 silver and 49 bronze medals. The total of 114 surpassed the previous best of 111 at Hangzhou by three medals."],
    links: [["India’s Paralympic record and classification guide", "/para"], ["India’s medal history", "/medals"]],
  },
  "/para": {
    t: "India Para Sports, Asian Para Games 2026 Tally (114) & Khelo India Para Games",
    h1: "India Para Sports & Asian Para Games 2026 (114 Medals)",
    d: "India Para Sports hub: 5th Asian Para Games 2026 India medal tally (114 medals — 30 gold, 35 silver, 49 bronze, 4th place), 60 Paralympic medals & Khelo India Para Games schedule.",
    img: "/img/relay.webp",
    links: [["Khelo India Para Games 2026", "/events/khelo-india-para-games-2026"], ["India's All-Time Medal Tally", "/medals"], ["India's Sporting Legacy", "/legacy"], ["India Sports Events 2026–27", "/events"]],
  },
  "/women": { t: "Women in Indian sport", d: "Every Olympic medal won by Indian women, girls' places in sport and safe-sport resources — from Karnam Malleswari's bronze in 2000 to Manu Bhaker's two bronzes at Paris 2024.", img: "/img/badminton.webp" },
  "/schedule": { t: "Schedule and countdowns: upcoming Games for India", d: "Dates and countdowns for the Asian Para Games, LA 2028 Olympics and Ahmedabad 2030 — every major Games on India's calendar, with start dates in IST.", img: "/img/stadium.webp" },
  "/sports": { t: "Sports guide: where India wins medals", d: "Every sport India competes in at the Olympics, Asian Games and Commonwealth Games, with India's medal record in each — from hockey and cricket to shooting and badminton.", img: "/img/archery.webp" },
  "/nations": { t: "Nations: India against Asia and the Commonwealth", d: "How India compares with other nations at the Asian Games and Commonwealth Games, with medal tables against China, Japan, Australia and England.", img: "/img/crowd.webp" },
  "/faq": { t: "Indian sports questions, answered: cricket, badminton, hockey, F1, chess and the Olympics", d: "The 50 sports questions India is asking this week, answered in plain words by the Momentum India Desk — cricket, badminton, hockey, football, Formula 1, chess, boxing and the Olympics. Refreshed every Sunday at 6am IST." },
  "/about": { t: "About The Momentum India", d: "An independent fan publication covering India at the Olympics, Asian Games and Commonwealth Games — news, medals and verified events, written by the Momentum India Desk." },
  "/about/standards": { t: "Editorial standards and corrections", d: "How The Momentum India sources, checks and corrects its reporting on Indian sport: our editorial standards, how we handle errors, and how to report a mistake.", crumbs: [["About", "/about"]] },
  "/about/sources": { t: "Data Sources & Methodology", d: "Verified open automated data providers powering The Momentum India: Wikipedia, Wikidata, TheSportsDB, GDELT — how each source is used, and the checks every number passes first.", crumbs: [["About", "/about"]] },
  "/about/corrections": { t: "Corrections log: what we fixed", d: "Every correction The Momentum India has published: what was wrong, what it now says, and when it was fixed.", crumbs: [["About", "/about"]] },
  "/about/legal": { t: "Privacy and terms", d: "How The Momentum India handles your data, and the terms of use for the site: what we collect, how it is used, your choices, and the rules for using our content.", crumbs: [["About", "/about"]] },
  "/privacy": { t: "Privacy policy", d: "What The Momentum India collects, why it collects it, and what it never does with it. Plain-language privacy policy covering data, cookies, alerts and your choices.", crumbs: [["About", "/about"]] },
  /* v1.4.188 (G) — legal split: the full privacy policy also lives at
     /about/privacy (same PrivacyPolicy component as /privacy, which
     keeps working exactly as-is); /about/terms is a shell until the
     terms copy is approved — its description says so honestly. Both
     enter the sitemap through the Object.keys(P) pattern, like
     /privacy, /about/legal, /about/sources and /about/corrections. */
  "/about/privacy": { t: "Privacy policy", d: "What The Momentum India collects, why it collects it, and what it never does with it. Plain-language privacy policy covering data, cookies, alerts and your choices.", crumbs: [["About", "/about"]] },
  "/about/terms": { t: "Terms of use", d: "The terms of use for The Momentum India are being prepared — this page will carry them once they are ready.", crumbs: [["About", "/about"]] },
  "/contact": { t: "Contact us", d: "A wrong score, a missing event, a correction, or just feedback — tell The Momentum India, and the Desk will look into every message.", },
};
const ALIASES: Record<string, string> = {
  "/sporting-nation/benchmark": "/sporting-nation",
  "/sporting-nation/playbook": "/sporting-nation",
  "/sporting-nation/stars": "/sporting-nation",
  "/sporting-nation/compete": "/sporting-nation",
  "/sporting-nation/sponsor": "/sporting-nation",
  "/sources": "/about/sources",

};

const clip = (s: string, n = 155) => clipSeoText(s, n);
const imgPath = (p: string) => p.replace(/^\.\//, "/");
export const DEFAULT_TITLE = HOME_TITLE;
export const TITLE_SUFFIX = `| ${SITE_NAME}`;

export const withSite = (t: string): string => {
  if (!t || t === "/") return DEFAULT_TITLE;
  if (t === DEFAULT_TITLE) return DEFAULT_TITLE;
  if (t.includes("| Momentum India")) return t.replace(/\|\s*Momentum India\b/g, TITLE_SUFFIX);
  if (t.includes(TITLE_SUFFIX)) return t;
  if (t.includes(` · ${SITE_NAME}`)) return t.replace(` · ${SITE_NAME}`, ` ${TITLE_SUFFIX}`);
  if (t.endsWith(SITE_NAME)) return t;
  return `${t} ${TITLE_SUFFIX}`;
};

export function shareTitleFor(title: string): string {
  const normalized = String(title ?? "").replace(/\|\s*Momentum India\b/g, TITLE_SUFFIX).trim();
  if (!normalized) return `Indian Sports Events, Athletes & News ${TITLE_SUFFIX}`;
  if (normalized.endsWith(TITLE_SUFFIX)) return normalized;
  if (normalized.startsWith(`${SITE_NAME} – `)) {
    return `${normalized.slice(`${SITE_NAME} – `.length)} ${TITLE_SUFFIX}`;
  }
  if (normalized.startsWith(`${SITE_NAME} - `)) {
    return `${normalized.slice(`${SITE_NAME} - `.length)} ${TITLE_SUFFIX}`;
  }
  if (normalized === SITE_NAME) {
    return `Indian Sports Events, Athletes & News ${TITLE_SUFFIX}`;
  }
  return `${normalized} ${TITLE_SUFFIX}`;
}

/** A Desk-published article row, as articlesStorage.get() returns it
 * (v1.4.141). `paras` is JSON text in the DB — parsed defensively here,
 * falling back to the body. Only the fields the SEO builder needs. */
export interface DeskArticle {
  slug: string;
  title: string;
  dek?: string | null;
  body?: string | null;
  paras?: string[] | string | null;
  image?: string | null;
  published_at?: string | null;
  updated_at?: string | null;
  author?: string | null;
  sport?: string | null;
  sources?: unknown;
}

/**
 * SEO for a Desk-published (DB) article — the same shape as
 * the code-seeded article branch: title/dek/image from the DB row,
 * type "article", status 200, NewsArticle JSON-LD, published from
 * published_at. The photo is selected from the measured editorial library.
 */
export function deskArticleSeo(path: string, row: DeskArticle): Seo {
  let paras: string[] = [];
  try {
    const parsed = typeof row.paras === "string" ? JSON.parse(row.paras || "[]") : row.paras;
    if (Array.isArray(parsed)) paras = parsed.filter((p) => typeof p === "string" && p.trim());
  } catch {}
  const lead = decodeHtmlEntities(row.dek || row.body || paras[0] || "");
  const body = paras.length ? paras : [row.body || lead].filter(Boolean);
  const d = clip(lead.length < 110 ? [lead, ...body.filter(x => x !== lead)].join(" ") : lead);
  const img = editorialImage(row.title, row.image, row.sport);
  const published = articleDate(row.published_at);
  const updated = articleDate(row.updated_at);
  const modified = updated && published && Date.parse(updated) >= Date.parse(published) ? updated : published;
  const author = row.author?.trim() || "Momentum India Desk";
  const authorType = /desk|momentum india|staff|editorial/i.test(author) ? "Organization" : "Person";
  return {
    path, title: withSite(row.title), description: d, image: img, type: "article", status: 200, h1: row.title, body,
    published, crumbs: [["News", "/news"]], sport: row.sport, sources: sourceLinks(row.sources),
    jsonld: [{ "@context": "https://schema.org", "@type": "NewsArticle", headline: row.title, description: d,
      datePublished: published, dateModified: modified, image: [img],
      author: { "@type": authorType, name: author, ...(authorType === "Organization" ? { url: SITE_ORIGIN + "/" } : {}) },
      publisher: { "@id": ORG_ID, "@type": "Organization", name: SITE_NAME, url: SITE_ORIGIN, logo: { "@type": "ImageObject", url: "/icon-512.png", width: 512, height: 512 } },
      mainEntityOfPage: path }],
  };
}

export const CORE_STATIC_SITEMAP_PATHS: readonly string[] = [
  "/", "/khelo-india-medal-tally", "/medals", "/para", "/facilities", "/sports", "/legacy", "/events", "/local-events", "/major-events",
  "/live", "/news", "/match-centre", "/faq", "/athletes", "/about", "/states", "/india-sports-vision-2030",
  "/games/asian-games/aichi-nagoya-2026", "/games/commonwealth-games/glasgow-2026", "/games/ahmedabad-2030", ASIAN_PARA,
];

export const NOINDEX_STATIC_PATHS = new Set<string>([
  "/admin", "/about/terms", "/about/privacy", "/about/legal", "/about/corrections",
  "/athletes/compare",
]);

export const TOP_ATHLETE_SITEMAP_LIMIT = 0;
export const TOP_ARTICLE_SITEMAP_LIMIT = Number.POSITIVE_INFINITY;

export const FLAGSHIP_ROSTER_SLUGS = new Set<string>([
  "gukesh-d",
  "rameshbabu-praggnanandhaa",
  "arjun-erigaisi",
  "koneru-humpy",
  "harika-dronavalli",
  "r-vaishali",
  "vidit-gujrathi",
  "pentala-harikrishna",
]);

/** Qualified curated PEOPLE slugs that pass data-gated permanent indexing. */
export function indexablePeopleSlugs(): string[] {
  return PEOPLE.filter((per) => {
    const m = personMedals(per);
    const extras = getAthleteExtras(per.slug);
    return isIndexableAthlete({
      slug: per.slug,
      bio: per.tagline,
      featured: per.featured,
      isTeam: per.isTeam,
      careerCount: per.career.length,
      medalsCount: m.G + m.S + m.B,
      honoursCount: per.honours.length,
      recentYear: per.career.reduce((mx, c) => Math.max(mx, c.year || 0), 0),
      hasLinkedContent: Boolean(extras?.pb),
    });
  }).map((per) => per.slug);
}

/** Curated featured champions & qualified athletes for discovery files. */
export function flagshipAthleteSlugs(_limit = TOP_ATHLETE_SITEMAP_LIMIT): Set<string> {
  return new Set(indexablePeopleSlugs());
}

export function isEditorialArticle(a: { body?: string | null; paras?: string[] | null }): boolean {
  const bodyLen = String(a.body ?? "").trim().length;
  const parasLen = Array.isArray(a.paras) ? a.paras.reduce((n, p) => n + String(p ?? "").trim().length, 0) : 0;
  return bodyLen + parasLen >= 800;
}

export function editorialArticleSlugs(dbSlugs: readonly string[] = [], limit: number = TOP_ARTICLE_SITEMAP_LIMIT): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const s of dbSlugs) {
    if (s && !seen.has(s)) { seen.add(s); out.push(s); }
  }
  const sorted = [...ARTICLES]
    .filter((a) => isEditorialArticle(a))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug)));
  for (const a of sorted) {
    if (Number.isFinite(limit) && out.length >= limit) break;
    if (!seen.has(a.slug)) { seen.add(a.slug); out.push(a.slug); }
  }
  return out;
}

export function facilityMetaTitle(fac: FacilityEntry): string {
  const cleanName = cleanFacilityName(fac.name);
  const shortName = cleanName.replace(/\s*\((?:Boys\s*&\s*Girls|Boys|Girls)\)\s*$/i, "").trim() || cleanName;
  const city = fac.district || fac.state;
  const suffix = " | The Momentum India";
  const withCity = shortName.toLowerCase().includes(city.toLowerCase()) ? shortName : `${shortName}, ${city}`;
  if (`${withCity}: Sports & Location${suffix}`.length <= 72) {
    return `${withCity}: Sports & Location${suffix}`;
  }
  if (`${withCity}${suffix}`.length <= 80) {
    return `${withCity}${suffix}`;
  }
  return `${shortName}${suffix}`;
}

export function facilityMetaDescription(fac: FacilityEntry): string {
  const cleanName = cleanFacilityName(fac.name);
  const city = fac.district ? `${fac.district}, ${fac.state}` : fac.state;
  const sportsList = fac.sports.length ? fac.sports.join(", ") : "multiple Olympic and national sports";
  return clipSeoText(
    `${cleanName}, ${city}: Sports Offered (${sportsList}), Location & How to Reach. Official registry verified ${FAC_DATE}.`,
    155,
  );
}

export function buildFacilitySeo(fac: FacilityEntry): Seo {
  const path = `/facilities/${fac.slug}`;
  const cleanName = cleanFacilityName(fac.name);
  const city = fac.district || fac.state;
  const desc = facilityMetaDescription(fac);
  const sportsText = fac.sports.length ? fac.sports.join(", ") : "Disciplines listed by SAI / Khelo India";
  const body = [
    `${cleanName} is a verified ${fac.kind === "sai" ? `Sports Authority of India (${fac.type}) centre` : "Khelo India accredited academy"} in ${fac.district ? `${fac.district}, ` : ""}${fac.state}.`,
    `Sports offered: ${sportsText}.`,
    `Location & how to reach: ${city}, India. Official registry checked ${FAC_DATE}.`,
  ];
  const jsonld: Record<string, unknown>[] = [
    {
      "@context": "https://schema.org",
      "@type": "SportsActivityLocation",
      name: cleanName,
      description: desc,
      url: path,
      hasMap: fac.mapsUrl,
      address: {
        "@type": "PostalAddress",
        ...(fac.district ? { addressLocality: fac.district } : {}),
        addressRegion: fac.state,
        addressCountry: "IN",
      },
      ...(fac.sports.length ? { sport: fac.sports } : {}),
      ...(fac.kind === "sai" && fac.sai.ll
        ? { geo: { "@type": "GeoCoordinates", latitude: fac.sai.ll[0], longitude: fac.sai.ll[1] } }
        : {}),
    },
  ];
  return {
    path,
    title: facilityMetaTitle(fac),
    description: desc,
    image: "/img/academy.webp",
    type: "website",
    status: 200,
    noindex: !isIndexableFacility(fac),
    h1: cleanName,
    body,
    crumbs: [["Facilities", "/facilities"]],
    links: [["All Indian sports facilities", "/facilities"], ["Pathway for young athletes", "/pathway"]],
    jsonld,
  };
}

export function athleteFaqJsonLd(opts: {
  name: string;
  sport?: string | null;
  state?: string | null;
  pbText?: string | null;
  medalsText?: string | null;
}): Record<string, unknown> {
  const sportAns = opts.sport
    ? `${opts.name} competes for India in ${opts.sport}${opts.state ? ` and hails from ${opts.state}` : ""}.`
    : `${opts.name} represents India in international and national competition.`;
  const pbAns = opts.pbText || `Official career records, Games appearances and verified highlights for ${opts.name} are tracked on The Momentum India.`;
  const medalAns = opts.medalsText || `Verified Olympic, Paralympic, Asian Games and Commonwealth Games honours for ${opts.name} are listed in the profile table.`;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `Which sport and state does ${opts.name} represent?`,
        acceptedAnswer: { "@type": "Answer", text: sportAns },
      },
      {
        "@type": "Question",
        name: `What is ${opts.name}'s personal best or career milestone?`,
        acceptedAnswer: { "@type": "Answer", text: pbAns },
      },
      {
        "@type": "Question",
        name: `What major medals has ${opts.name} won for India?`,
        acceptedAnswer: { "@type": "Answer", text: medalAns },
      },
    ],
  };
}

export function hasFilters(query: string) {
  return [...new URLSearchParams(query).keys()].some(key => !/^(page|utm_.*|gclid|fbclid|msclkid)$/i.test(key));
}

function cleanPaginationPath(path: string, _queryPart: string, _hasQuery: boolean): string {
  return path;
}

// A sport may exist in the full roster without a curated athlete hub.
export function athleteDirectoryHref(sport:string){
  const slug=slugify(sport);
  const supported=SPORTS.some(s=>slugify(s.n)===slug||slugify(hubSportOf(s.n))===slug)
    || PEOPLE.some(p=>!p.isTeam&&p.sport&&[slugify(p.sport.split(",")[0].trim()),slugify(hubSportOf(p.sport.split(",")[0].trim()))].includes(slug));
  return supported?"/athletes/sport/"+slug:"/athletes?sport="+encodeURIComponent(sport);
}
export function seoFor(rawPath: string, deskArticle?: DeskArticle | null): Seo {
  const queryPart = rawPath.includes("?") ? rawPath.slice(rawPath.indexOf("?") + 1).split("#")[0] : "";
  const hasQuery = hasFilters(queryPart) && !protectedPages.has(rawPath.split(/[?#]/)[0] || "/");
  let path = (rawPath.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  if (Object.hasOwn(ALIASES, path)) path = ALIASES[path];
  const canonicalPath = cleanPaginationPath(path, queryPart, hasQuery);
  const withQueryNoindex = (s: Seo): Seo => (hasQuery ? { ...s, noindex: true } : s);

  if (path === "/athletes/ankush-panghal") return { ...seoFor("/athletes/ankush"), path, noindex: true };
  const a = path.match(/^\/news\/([^/]+)$/);
  if (a) {
    const art = ARTICLES.find(x => x.slug === a[1]);
    if (art) {
      return withQueryNoindex(deskArticleSeo(path, {
        ...art, image: art.img, published_at: art.date,
      }));
    }
    // Desk-published (DB) article (v1.4.141): the row is passed in by the
    // server render path — seoFor is pure and never touches the DB, so
    // the caller looks the slug up. A mismatched slug is ignored, so a
    // stale row can never leak onto another article's page.
    if (deskArticle && deskArticle.slug === a[1]) {
      return withQueryNoindex(deskArticleSeo(path, deskArticle));
    }
  }
  const asp = path.match(/^\/athletes\/sport\/([^/]+)$/);
  if (asp) {
    const slugParam = asp[1].toLowerCase();
    const candidateSports = new Set<string>([
      ...SPORTS.map(s => s.n),
      ...PEOPLE.filter(p => !p.isTeam && p.sport).map(p => p.sport.split(",")[0].trim()),
    ]);
    let sportLabel: string | undefined;
    for (const s of candidateSports) {
      if (slugify(s) === slugParam || slugify(hubSportOf(s)) === slugParam) {
        sportLabel = s;
        break;
      }
    }
    if (sportLabel) {
      const sportLower = sportLabel.toLowerCase();
      const matching = PEOPLE
        .filter(x => !x.isTeam && (x.sport.toLowerCase().includes(sportLower) || slugify(hubSportOf(x.sport)) === slugParam))
        .slice(0, 60);
      const d = clip(`Explore ${matching.length > 0 ? matching.length + "+ " : ""}verified Indian ${sportLabel} athletes, Olympic & Asian Games medallists, career records and upcoming 2026–27 ${sportLabel} events.`);
      const eventHubSlug = slugify(hubSportOf(sportLabel));
      return withQueryNoindex({
        path,
        title: withSite(`Indian ${sportLabel} Athletes: Medals & Profiles`),
        description: d,
        image: sportImage(sportLabel),
        type: "website",
        status: 200,
        h1: `Indian ${sportLabel} Athletes`,
        body: [d],
        crumbs: [["Athletes", "/athletes"]],
        links: [
          [`${sportLabel} 2026–27 events calendar`, `/events/sport/${eventHubSlug}`],
          [`${sportLabel} medal guide`, `/sports/${slugify(sportLabel)}`],
          ...matching.slice(0, 30).map((x): Crumb => [`${x.name} · ${x.sport}`, `/athletes/${x.slug}`]),
        ],
        jsonld: [{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `Indian ${sportLabel} Athletes`,
          numberOfItems: matching.length,
          itemListElement: matching.slice(0, 20).map((x, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: x.name,
            url: `/athletes/${x.slug}`,
          })),
        }],
      });
    }
  }
  const p = path.match(/^\/athletes\/([^/]+)$/);
  if (p) {
    const per = PEOPLE.find(x => x.slug === p[1]);
    if (per) {
      const m = personMedals(per); const tot = m.G + m.S + m.B;
      const extras = getAthleteExtras(per.slug);
      const isFlagship =
        isIndexableAthlete({
          slug: per.slug,
          bio: per.tagline,
          featured: per.featured,
          isTeam: per.isTeam,
          careerCount: per.career.length,
          medalsCount: tot,
          honoursCount: per.honours.length,
          recentYear: per.career.reduce((mx, c) => Math.max(mx, c.year || 0), 0),
          hasLinkedContent: Boolean(extras?.pb),
        });
      const GAMES = ["Olympics", "Paralympics", "Asian Games", "Asian Para Games", "Commonwealth Games"];
      const byGame = new Map<string, number[]>();
      for (const c of per.career) {
        if (!GAMES.includes(c.games)) continue;
        const ys = byGame.get(c.games) ?? [];
        if (!ys.includes(c.year)) ys.push(c.year);
        byGame.set(c.games, ys);
      }
      const yearsParts = [...byGame.entries()].map(([g, ys]) => `${g} (${[...ys].sort((a, b) => a - b).join(", ")})`);
      const medalParts = ([["gold", m.G], ["silver", m.S], ["bronze", m.B]] as [string, number][]).filter(([, n]) => n > 0);
      const medalsSummary = tot > 0
        ? `${tot} major Games medal${tot > 1 ? "s" : ""}: ${medalParts.map(([label, n]) => `${n} ${label}`).join(", ")}.`
        : per.honours.length > 0
          ? per.honours.slice(0, 3).join("; ")
          : undefined;
      const d = [
        `${per.name}, ${per.sport}.`,
        ...(per.tagline ? [per.tagline] : []),
        ...(yearsParts.length ? [`Represented India at ${yearsParts.join(", ")}.`] : []),
        ...(tot > 0 ? [`${tot} major Games medal${tot > 1 ? "s" : ""}: ${medalParts.map(([label, n]) => `${n} ${label}`).join(", ")}.`] : []),
        "Full profile and results on Momentum India — the Pulse of Indian Sport.",
      ].join(" ");
      const primarySp = per.sport.split(",")[0].trim();
      const crossLinks: Crumb[] = [];
      if (primarySp) {
        crossLinks.push([`${primarySp} events`, `/events/sport/${slugify(hubSportOf(primarySp))}`]);
        crossLinks.push([`All Indian ${primarySp} athletes`, `/athletes/sport/${slugify(primarySp)}`]);
      }
      if (extras?.state) {
        crossLinks.push([`${extras.state} sports events`, `/events/state/${slugify(extras.state)}`]);
      }
      for (const rel of PEOPLE.filter(x => x.slug !== per.slug && !x.isTeam && x.sport.split(",")[0].trim() === primarySp).slice(0, 4)) {
        crossLinks.push([`${rel.name} · ${rel.sport}`, `/athletes/${rel.slug}`]);
      }
      const pbText = extras?.pb ? `${extras.pb.label}: ${extras.pb.value}${extras.pb.note ? ` (${extras.pb.note})` : ""}` : per.honours[0] ?? null;
      const jsonld: Record<string, unknown>[] = [
        { "@context": "https://schema.org", "@type": per.isTeam ? "SportsTeam" : "Person", name: per.name, ...(per.isTeam ? { sport: per.sport } : { nationality: "Indian", jobTitle: `${per.sport} athlete` }), ...(tot > 0 ? { award: `${tot} major Games medal${tot > 1 ? "s" : ""} (${medalParts.map(([label, n]) => `${n} ${label}`).join(", ")})` } : {}), description: d, url: path },
      ];
      return withQueryNoindex({ path, title: withSite(`${per.name}: ${per.sport} profile, medals & records`), description: d, image: imgPath(per.img), type: "profile", status: 200, noindex: !isFlagship, h1: per.name,
        body: [d, ...per.career.slice(0, 12).map(c => `${c.games} ${c.year}: ${c.medal ? ({ G: "Gold", S: "Silver", B: "Bronze" } as const)[c.medal] + ", " : ""}${c.event}`), ...per.honours.slice(0, 8)],
        links: crossLinks,
        crumbs: [["Athletes", "/athletes"]],
        jsonld });
    }
  }
  const evm = path.match(/^\/events\/([^/]+)$/) ?? path.match(/^\/major-events\/([^/]+)$/);
  if (evm) {
    const label = evm[1].replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    const isMajor = path.startsWith("/major-events/");
    const title = eventMetaTitle({
      event_name: label,
      competition_level: isMajor ? "International" : "National",
      event_type: isMajor ? "Multi-sport Games" : "National Championship",
      event_status: "UPCOMING",
    });
    const description = eventMetaDescription({
      event_name: label,
      sport: "Indian Sport",
      city: null,
      state_or_union_territory: null,
      start_date: null,
      end_date: null,
      date_status: "TBA",
      date_precision: "TBA",
      event_description: null,
      competition_level: isMajor ? "International" : "National",
    });
    return withQueryNoindex({ path, title, description, image: DEFAULT_IMG, type: "website", status: 200, h1: label, body: [`${label} is listed in The Momentum India 2026–27 events directory.`], crumbs: [[isMajor ? "Major Events" : "Events", isMajor ? "/major-events" : "/events"]] });
  }
  const fm = path.match(/^\/facilities\/([^/]+)$/);
  if (fm) {
    const fac = findFacilityBySlug(fm[1]);
    if (fac) return withQueryNoindex(buildFacilitySeo(fac));
  }
  // Sport hub pages (v1.4.189 C8): /sports/:slug for the 22 sports in
  // the directory data. Unknown slugs fall through to the 404 below —
  // the page itself renders the static fallback grid.
  const sm = path.match(/^\/sports\/([^/]+)$/);
  if (sm) {
    const spSlug = sm[1].toLowerCase();
    const sp = SPORTS.find(s => slugify(s.n) === spSlug);
    if (sp) {
      const d = clip(`${sp.n} — ${sp.t} India's medal record, top athletes and 2026–27 events.`);
      return withQueryNoindex({ path, title: formatTitleWithCap(`${sp.n} India`, [": Athletes, Medals & Events", ": Records & Events", ""]), description: d, image: sportImage(sp.n), type: "website", status: 200, h1: sp.n,
        body: [d, `Games where India medals in ${sp.n}: ${sp.gm.join(", ")}.`],
        links: [["Athletes", `/athletes?sport=${encodeURIComponent(sp.n)}`], ["Legacy", "/legacy"], ["Events", `/events/sport/${slugify(sp.n)}`], ["All sports", "/sports"]],
        crumbs: [["Sports", "/sports"]] });
    }
    const DIR_SPORT_NAMES: Record<string, string> = {
      chess: "Chess", running: "Running", marathon: "Marathon", kabaddi: "Kabaddi", "kho-kho": "Kho-Kho",
      "lawn-tennis": "Lawn Tennis", motorsport: "Motorsport", "cue-sports": "Cue Sports",
      fencing: "Fencing", cycling: "Cycling", taekwondo: "Taekwondo", karate: "Karate", judo: "Judo",
      gymnastics: "Gymnastics", volleyball: "Volleyball", handball: "Handball", basketball: "Basketball",
      rugby: "Rugby", golf: "Golf", sailing: "Sailing", rowing: "Rowing", triathlon: "Triathlon",
      "canoeing-kayaking": "Canoeing & Kayaking", wushu: "Wushu", sepaktakraw: "Sepaktakraw",
      "pencak-silat": "Pencak Silat", yogasana: "Yogasana", mallakhamb: "Mallakhamb",
      "arm-wrestling": "Arm Wrestling", "muay-thai": "Muay Thai", netball: "Netball",
      skateboarding: "Skateboarding", "sport-climbing": "Sport Climbing", esports: "Esports",
      "para-athletics": "Para Athletics", "para-badminton": "Para Badminton", "para-shooting": "Para Shooting",
      "para-swimming": "Para Swimming", "para-table-tennis": "Para Table Tennis", "para-archery": "Para Archery",
      "para-powerlifting": "Para Powerlifting", "multi-sport": "Multi-sport",
    };
    const dirName = DIR_SPORT_NAMES[spSlug];
    if (dirName) {
      const d = clip(`Explore ${dirName} tournaments in India: upcoming 2026–27 events, schedules, venues, results, and top Indian athletes.`);
      return withQueryNoindex({ path, title: formatTitleWithCap(`${dirName} in India`, [": 2026–27 Tournaments, Schedule & Results", ": Tournaments & Schedule", ""]), description: d, image: sportImage(dirName), type: "website", status: 200, h1: `${dirName} in India`,
        body: [d, `Browse live and upcoming ${dirName} competitions across India on The Momentum India.`],
        links: [["Events", `/events/sport/${spSlug}`], ["Athletes", `/athletes?sport=${encodeURIComponent(dirName)}`], ["All sports", "/sports"]],
        crumbs: [["Sports", "/sports"]] });
    }
  }
  // Events hub pages (v1.4.54): /events/sport/:sport, /events/state/:state,
  // /events/month/:yyyy-mm and the two-/three-dimension combinations.
  // Excluded from sitemap.xml -> live for visitors, noindex, follow for crawlers.
  const lp = parseLocalPlacePath(path);
  if (lp) {
    const label = lp.slug
      .split("-")
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
      .join(" ");
    const title = withSite(`Sports Events & Tournaments in ${label} (2026–27)`);
    const desc = clip(`Verified domestic & local sports events and tournaments in ${label} (2026–27) — dates, venues, sports and registration details.`);
    return withQueryNoindex({
      path,
      title,
      description: desc,
      image: "/img/hero-javelin.webp",
      type: "website",
      status: 200,
      h1: `Sports Events & Tournaments in ${label} (2026–27)`,
      body: [desc],
      crumbs: [["Local Events", "/local-events"]],
      links: [["All Local Events", "/local-events"], ["Full 2026–27 Events Directory", "/events"]],
    });
  }
  const hubSlugs = parseHubPath(path);
  if (hubSlugs) {
    const params = hubParamsFromSlugs(hubSlugs);
    const title = hubTitle(params);
    const d = hubDescription(params);
    const singleDim = Object.keys(hubSlugs).length === 1 && !params.month;
    return withQueryNoindex({ path, title: withSite(title), description: d, image: params.sport ? sportImage(params.sport) : "/img/relay.webp", type: "website", status: 200, ...(singleDim ? {} : { noindex: true }), h1: title, body: [d], crumbs: hubCrumbs(params) });
  }
  if (/^\/month(\/|$)/.test(path)) {
    return { path, title: withSite("Monthly Sports Calendar Archive"), description: "Monthly sports calendar archive on The Momentum India.", image: "/img/relay.webp", type: "website", status: 200, noindex: true, h1: "Monthly Sports Calendar Archive", body: ["Browse the full verified events calendar at /events."], links: [["All events", "/events"]] };
  }
  if (path === "/admin") return { path, title: withSite("Admin"), description: "Moderation dashboard.", image: DEFAULT_IMG, type: "website", status: 200, noindex: true, nofollow: true, h1: "Admin", body: [] };
  const page = Object.hasOwn(P, path) ? P[path] : undefined;
  if (!page) return { path, title: withSite("Page not found"), description: "This page doesn't exist.", image: DEFAULT_IMG, type: "website", status: 404, noindex: true, h1: "Page not found", body: [] };

  const s: Seo = { path: canonicalPath, title: withSite(page.t), description: page.d, image: page.img ?? DEFAULT_IMG, type: "website", status: 200, ...(hasQuery || NOINDEX_STATIC_PATHS.has(path) ? { noindex: true } : {}), h1: page.h1 ?? page.t, body: page.body ?? [page.d], links: page.links, crumbs: page.crumbs, jsonld: [] };
  if (path === "/news") s.links = ARTICLES.slice(0, 30).map(x => [`${x.title} (${fmtDate(x.date)})`, `/news/${x.slug}`]);
  if (path === "/athletes") {
    s.links = PEOPLE.slice(0, 80).map(x => [`${x.name}, ${x.sport}`, `/athletes/${x.slug}`]);
    s.jsonld!.push({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Indian Athletes Directory",
      numberOfItems: PEOPLE.length,
      itemListElement: PEOPLE.slice(0, 30).map((x, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: x.name,
        url: `/athletes/${x.slug}`,
      })),
    });
  }
  if (path === "/faq") {
    s.body = FAQS.flatMap(([q, ans]) => [q, ans]);
  }
  if (path === ASIAN_PARA) {
    s.jsonld!.push({ "@context": "https://schema.org", "@type": "SportsEvent", name: s.h1, url: path,
      startDate: "2026-10-18T00:00:00+05:30", endDate: "2026-10-24T23:59:59+05:30", eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", description: s.description,
      location: { "@type": "Place", name: "Aichi-Nagoya, Japan", address: { "@type": "PostalAddress", addressLocality: "Aichi-Nagoya", addressCountry: "JP" } } });
  }
  // Single-event markup belongs on each event's own dated detail page.
  if (path === "/") s.jsonld!.push(...brandEntities());
  if (path === "/para") {
    s.jsonld!.push(
      { "@context": "https://schema.org", "@type": "SportsEvent", name: "5th Asian Para Games (Aichi-Nagoya 2026)", startDate: "2026-10-18T00:00:00+05:30", endDate: "2026-10-24T23:59:59+05:30", eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", description: "India finished 4th at the 5th Asian Para Games in Aichi-Nagoya 2026 with 114 medals — 30 gold, 35 silver, 49 bronze.", location: { "@type": "Place", name: "Aichi-Nagoya, Japan", address: { "@type": "PostalAddress", addressLocality: "Aichi-Nagoya", addressCountry: "JP" } }, url: "/para" },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: "/" }, { "@type": "ListItem", position: 2, name: "Para sport", item: "/para" }] },
    );
  }
  if (path === "/games/asian-games/aichi-nagoya-2026") {
    s.jsonld!.push(
      { "@context": "https://schema.org", "@type": "SportsEvent", name: "20th Asian Games (Aichi-Nagoya 2026)", startDate: "2026-09-19T00:00:00+05:30", endDate: "2026-10-04T23:59:59+05:30", eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", description: "India finished 4th at the 20th Asian Games in Aichi-Nagoya 2026 with 85 medals — 21 gold, 27 silver, 37 bronze — its second-best Asian Games.", location: { "@type": "Place", name: "Aichi-Nagoya, Japan", address: { "@type": "PostalAddress", addressLocality: "Aichi-Nagoya", addressCountry: "JP" } }, url: "/games/asian-games/aichi-nagoya-2026" },
      { "@context": "https://schema.org", "@type": "Article", headline: s.title, description: s.description, datePublished: "2026-11-30", image: ["/img/real-nagoya-stadium-1200.webp"], author: { "@type": "Organization", name: SITE_NAME, url: "/" }, publisher: { "@id": ORG_ID, "@type": "Organization", name: SITE_NAME, url: "/" }, url: "/games/asian-games/aichi-nagoya-2026" },
    );
  }
  if (path === "/games/commonwealth-games/glasgow-2026") {
    s.jsonld!.push(
      { "@context": "https://schema.org", "@type": "SportsEvent", name: "23rd Commonwealth Games (Glasgow 2026)", startDate: "2026-07-23T00:00:00+05:30", endDate: "2026-08-02T23:59:59+05:30", eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", description: "India finished 4th at the 23rd Commonwealth Games in Glasgow 2026 with 39 medals — 13 gold, 17 silver, 9 bronze — ahead of hosts Scotland on silvers.", location: { "@type": "Place", name: "Glasgow, Scotland", address: { "@type": "PostalAddress", addressLocality: "Glasgow", addressCountry: "GB" } }, url: "/games/commonwealth-games/glasgow-2026" },
      { "@context": "https://schema.org", "@type": "Article", headline: s.title, description: s.description, datePublished: "2026-11-30", image: ["/img/ovo-hydro-glasgow-1200.webp"], author: { "@type": "Organization", name: SITE_NAME, url: "/" }, publisher: { "@id": ORG_ID, "@type": "Organization", name: SITE_NAME, url: "/" }, url: "/games/commonwealth-games/glasgow-2026" },
    );
  }
  // v1.4.154: the Vision 2030 page carried no JSON-LD at all. The
  // Report is the research itself (research cut-off 13 Nov 2026),
  // with the stated national goals in the description and
  // datePublished set to the research cut-off; the
  // headline is the served title so it can never drift. The
  // BreadcrumbList is Home → India Sports Vision 2030.
  if (path === "/india-sports-vision-2030") {
    s.jsonld!.push(
      { "@context": "https://schema.org", "@type": "Report", name: "India Sports Vision 2030: the short version", headline: s.title, description: "Where India stands, eight priorities, a three-phase plan to 2030, the aim and the pathway: the concise summary of Momentum India's India Sports Vision 2030 research. The stated national goals are a top-10 sporting nation by 2036 and top 5 by 2047.", datePublished: "2026-11-13", author: { "@type": "Organization", name: "The Momentum India", url: "/" }, publisher: { "@type": "Organization", name: "The Momentum India", url: "/" }, url: "/india-sports-vision-2030" },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: "/" }, { "@type": "ListItem", position: 2, name: "India Sports Vision 2030", item: "/india-sports-vision-2030" }] },
    );
  }
  // v1.4.144: top-level touched pages carry an explicit BreadcrumbList
  // (Home → this page). headTags only builds one from s.crumbs, which
  // these pages do not have — so without this they had none.
  const BREADCRUMB_PAGES: Record<string, string> = { "/events": "India Sports Events 2026–27", "/faq": "Sports Desk Q&A", "/news": "Indian sports news" };
  if (BREADCRUMB_PAGES[path]) {
    s.jsonld!.push({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: "/" }, { "@type": "ListItem", position: 2, name: BREADCRUMB_PAGES[path], item: path }] });
  }
  return s;
}

/** v1.4.124 batch 3 — SEO for a roster profile page (server-rendered shell
    and the client title fix in roster-athlete-profile.tsx share this one
    helper, so the tab title and the served meta can never drift apart).
    Pure: no data import — the caller supplies the row (and the site
    Person's sport where one exists; it wins as the primary sport, per
    the resolved primary-sport rule in athletes-all-core.ts). Only
    verified facts enter the copy: the name, the primary sport, the Games
    list, and a verified medal count — only its non-zero parts, so a
    verified 1/0/0 never renders a "0 gold" or "0 medals" anywhere. A
    known medallist with unverified counts gets "Medal record being
    verified"; everyone else gets no medal clause at all. An empty sport
    is never guessed: the title/description fall back to the bare name
    ("{Name} profile" / "{Name} — Indian athlete."), and the JSON-LD
    omits jobTitle. The image is the directory image, never a photo —
    a roster row must never inherit another athlete's portrait. The
    canonical path is the merged profile slug: the site slug where the
    athlete is on site, else the roster slug.
    v1.4.147 — meta descriptions too short (Bing): the description now
    also carries the verified participation years (in parens after each
    Games, only where the roster has them), the senior-national-team
    clause and the Chess Grandmaster clause (with GM year where known),
    plus one identical site-context tail on every profile so even the
    sparsest profile clears 120 characters. The tail says "Full profile
    and results on Momentum India — the Pulse of Indian Sport." — it
    deliberately does NOT say "medal record", so a non-medallist's
    description never contains the word "medal" (the v1.4.124 guard for
    senior-only players stays meaningful). If a field is absent, its
    clause is absent; nothing is ever invented to fill the description. */
export function rosterProfileSeo(r: RosterAthlete, siteSport?: string, sportCtx?: SportContext | null): Seo {
  const slug = r.on_site && r.site_slug ? r.site_slug : r.slug;
  const path = `/athletes/${slug}`;
  const sport = primarySport(r, siteSport);
  const medals = verifiedMedalCount(r);
  const total = medals ? medals.g + medals.s + medals.b : 0;
  const medalParts = medals
    ? (
        [
          ["gold", medals.g],
          ["silver", medals.s],
          ["bronze", medals.b],
        ] as [string, number][]
      ).filter(([, n]) => n > 0)
    : [];
  const medalClause =
    medals && total > 0
      ? ` ${total} major Games medal${total > 1 ? "s" : ""}: ${medalParts.map(([label, n]) => `${n} ${label}`).join(", ")}.`
      : isKnownMedallistWithUnverifiedCounts(r)
        ? " Medal record being verified."
        : "";
  // v1.4.147: participation years in parens after each Games, only where
  // the roster has them — a Games with unknown years renders bare, never
  // a guessed edition. Same comma join as before, so existing copy is a
  // prefix of the new description.
  const gamesClause = r.games.length
    ? ` Represented India at ${r.games
        .map((g) => {
          const ys = gamesYears(r, g);
          return ys.length ? `${g} (${ys.join(", ")})` : g;
        })
        .join(", ")}.`
    : "";
  // v1.4.147: senior national team, from senior_teams only — the stints
  // themselves (with cap years) stay on the profile page, not in the meta.
  const seniorClause = (r.senior_teams ?? "").trim() ? " Senior national team player." : "";
  // v1.4.147: Chess Grandmaster, with the GM year where the roster has it.
  const gmClause = r.chess_gm ? (r.gm_year ? ` Chess Grandmaster (since ${r.gm_year}).` : " Chess Grandmaster.") : "";
  // v1.4.147: identical site-context tail on every profile. 74 chars —
  // the sparsest profile (50 chars of verified facts) lands at 124.
  const TAIL = " Full profile and results on Momentum India — the Pulse of Indian Sport.";
  // v1.4.182: Bing Webmaster flagged short meta descriptions. Sparse
  // profiles (122 chars minimum) get one extra site-context sentence
  // when under 150 — site facts only, nothing about the athlete invented.
  const DIR_TAIL = " Browse the directory of Indian Olympic, Paralympic, Asian and Commonwealth Games athletes.";
  const facts = `${gamesClause}${medalClause}${seniorClause}${gmClause}`;
  const lead = sport ? `${r.name}, ${sport} athlete.` : `${r.name} — Indian athlete.`;
  // The identical site-context tail stays last; the directory sentence
  // goes before it, only for profiles that would be under 150 chars.
  const description = (lead + facts + TAIL).length < 150 ? lead + facts + DIR_TAIL + TAIL : lead + facts + TAIL;
  const summary = rosterProfileSummary(r, sportCtx ?? null);
  const body = [
    ...summary.paragraphs,
    ...(medals && total > 0 && r.medals_source ? [`Medal source: ${r.medals_source}.`] : []),
    ...summary.faq.map(([q, a]) => `${q} ${a}`),
  ];
  const sources: Crumb[] | undefined = r.wikidata_id
    ? [[`Wikidata ${r.wikidata_id}`, `https://www.wikidata.org/wiki/${r.wikidata_id}`]]
    : undefined;
  const yearsCount = Object.values(r.years ?? {}).reduce((sum, list) => sum + (Array.isArray(list) ? list.length : 0), 0);
  const olympicYearsCount =
    (Array.isArray(r.years?.Olympics) ? r.years.Olympics.length : 0) +
    (Array.isArray(r.years?.Paralympics) ? r.years.Paralympics.length : 0);
  const isRich = isIndexableAthlete({
    slug,
    featured: FLAGSHIP_ROSTER_SLUGS.has(slug),
    medalsCount: total,
    chessGm: r.chess_gm,
    gamesCount: r.games.length,
    yearsCount,
    olympicYearsCount,
    recentYear: maxYearFromMap(r.years),
    photoVerified: Boolean(r.photo_verified),
    hasUnverifiedMedals: isKnownMedallistWithUnverifiedCounts(r),
  });
  const medalsSummary = medals && total > 0
    ? `${total} major Games medal${total > 1 ? "s" : ""}: ${medalParts.map(([label, n]) => `${n} ${label}`).join(", ")}.`
    : undefined;
  const rosterOverride = slug === "suraj-karkera"
    ? {
        title: "Suraj Karkera: India Hockey Goalkeeper Stats, 100 Caps & Profile",
        description: "Suraj Karkera earned his 100th senior India hockey cap at the 2026 Asian Games (Aichi-Nagoya). View goalkeeper stats, gold medal & tournament record.",
        leadNote: "Suraj Karkera earned his 100th senior international cap for India at the 2026 Asian Games in Aichi-Nagoya, helping India win men's hockey gold.",
      }
    : undefined;
  const finalTitle = rosterOverride?.title ?? withSite(sport ? `${r.name}: ${sport} profile` : `${r.name} profile`);
  const finalDescription = rosterOverride?.description ?? description;
  const finalBody = rosterOverride?.leadNote ? [rosterOverride.leadNote, ...body] : body;
  const jsonld: Record<string, unknown>[] = [
    {
      "@context": "https://schema.org",
      "@type": "Person",
      name: r.name,
      nationality: "Indian",
      ...(sport ? { jobTitle: `${sport} athlete` } : {}),
      ...(medals && total > 0 ? { award: `${total} major Games medal${total > 1 ? "s" : ""} (${medalParts.map(([label, n]) => `${n} ${label}`).join(", ")})` } : {}),
      description: finalDescription,
      url: path,
    },
  ];
  const gender = r.senior_gender === "M" || r.senior_gender === "F" ? r.senior_gender : undefined;
  return {
    path,
    title: finalTitle,
    description: finalDescription,
    image: "/img/relay-1200.webp",
    type: "profile",
    status: 200,
    noindex: !isRich,
    h1: r.name,
    body: finalBody,
    crumbs: [["Athletes", "/athletes"]],
    sources,
    sport: sport || undefined,
    gender,
    jsonld,
  };
}

/** Profiles are excluded from all sitemaps, including the roster shards. */
export function athleteLastmod(_person: Pick<Person, "slug"> & Record<string, unknown>, _buildIso: string) {
  return "";
}
export const SITEMAP_MIN_LASTMOD = "2020-01-01";

/** A real calendar date in YYYY-MM-DD form (v1.4.174). The shape test
    alone lets impossible dates through ("2026-02-30", "2026-13-01"),
    and the sitemap used to trust whatever the database held after a
    blind `.slice(0, 10)` — Google Search Console flags those as
    "Invalid date" on /sitemap.xml. The calendar check (construct the
    UTC date, read it back) rejects impossible month/day values,
    including 29 Feb on a non-leap year. */
export function isRealDateString(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** The lastmod to emit for a stored timestamp: the YYYY-MM-DD date when
    it is a real calendar date in [2020-01-01, todayIso], else the
    fallback (empty by default). Handles ISO timestamps
    ("2026-12-03T00:59:15.672Z"), SQLite datetime('now')
    ("2026-12-03 11:40:00"), and Date objects, while rejecting wrong
    shapes, impossible dates, historical dates before 2020-01-01, and
    future dates. Passing fallback = "" returns "" on rejection. */
export function sitemapLastmod(
  value: unknown,
  fallback?: string,
  todayIso: string = new Date().toISOString().split("T")[0],
): string {
  const maxIso = isRealDateString(todayIso) ? todayIso : new Date().toISOString().split("T")[0];
  const safeFallback =
    fallback === ""
      ? ""
      : fallback !== undefined && isRealDateString(fallback) && fallback >= SITEMAP_MIN_LASTMOD && fallback <= maxIso
        ? fallback
        : "";

  let candidate = "";
  if (typeof value === "string") {
    candidate = value.trim().slice(0, 10);
  } else if (value instanceof Date && !Number.isNaN(value.getTime())) {
    candidate = value.toISOString().slice(0, 10);
  }

  if (!isRealDateString(candidate)) return safeFallback;
  if (candidate < SITEMAP_MIN_LASTMOD || candidate > maxIso) return safeFallback;
  return candidate;
}

/** Strict YYYY-MM-DD formatter for sitemap <lastmod> and news-sitemap dates.
 *  Never returns "Invalid Date". */
export function toIsoDate(
  value: unknown,
  fallback = "",
): string {
  return sitemapLastmod(value, fallback);
}

/** Static pages have no database edit timestamp. Dynamic rows are added by the host. */
export function sitemapEntries() {
  return CORE_STATIC_SITEMAP_PATHS.map(path => ({ path, lastmod: "", priority: path === "/" ? 1 : 0.8 }));
}

export interface NewsSitemapItem { slug: string; title: string; date: string } // date: YYYY-MM-DD publication date

/** Desk articles for the Google News sitemap: slug, title and publication
    date, from the same ARTICLES source sitemapEntries() uses (content.json),
    so the news sitemap and the main sitemap can never drift apart.
    v1.4.25: the news sitemap used to read only the DB articles table
    (7 rows, newest 5 Oct 2026), so it was empty while Desk articles
    existed — this is the source it was missing. */
export function newsSitemapArticles(): NewsSitemapItem[] {
  return ARTICLES.map(a => ({ slug: a.slug, title: a.title, date: a.date || "" }));
}

/** How far back the Google News sitemap reaches (v1.4.112). Google News
    only uses items from the last 2 days and ignores older ones, but a
    2-day window empties the sitemap — and Search Console flags an empty
    <urlset> ("Sitemap can be read, but has errors — Missing XML tag")
    — whenever the deployed build is more than 2 days past its newest
    article, which is the site's normal state between deploys (verified
    24 Nov 2026: the live build's newest article is 18 Nov, so the live
    news sitemap is empty while the Desk has newer stories in code).
    7 days matches the News page's own "last 7 days" rule; older items
    are still listed with their true publication dates, and Google
    simply ignores the ones past 2 days. Never widen this to cover the
    whole archive: the news sitemap is a recent-news feed, not a second
    main sitemap. */
export const NEWS_SITEMAP_WINDOW_DAYS = 7;
/** Newest articles listed when the window is empty (v1.4.112), so the
    sitemap is never an empty <urlset> while the site has any articles.
    Dates stay true; Google ignores items older than 2 days for News. */
export const NEWS_SITEMAP_FALLBACK_COUNT = 10;

/** First publication date still inside the Google News sitemap's
    window, as a YYYY-MM-DD date. Compared by *date*, not timestamp: the
    Desk stores publication dates at day granularity, so an article dated
    9 Nov is a 9 Nov article however late in the day it went up. */
export function newsSitemapCutoffDate(now = Date.now()): string {
  return new Date(now - NEWS_SITEMAP_WINDOW_DAYS * 24 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Today's date (UTC), the upper bound of the news-sitemap window
    (v1.4.112): a Desk article dated tomorrow — a preview for an event
    starting then — must not claim a future publication_date, which
    Google News rejects. It enters the sitemap on its own date. */
export function newsSitemapToday(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** Merge the Desk articles (content.json) with the DB articles table into
    the news-sitemap list: deduped by slug (Desk wins — it is the source
    the main sitemap lists first), kept only when the publication date
    falls in the window (cutoff .. today), newest first. DB rows arrive
    with their updated_at already reduced to a YYYY-MM-DD date by the
    caller; rows with no slug, no title or no ISO date are dropped.
    v1.4.112: when the window is empty (no article in the last 7 days)
    the newest NEWS_SITEMAP_FALLBACK_COUNT articles are listed instead,
    with their true dates — an empty <urlset> is a Search Console error,
    and the fallback is what keeps the sitemap valid between deploys. */
export function recentNewsItems(
  desk: NewsSitemapItem[],
  db: NewsSitemapItem[],
  now = Date.now(),
): NewsSitemapItem[] {
  const cutoff = newsSitemapCutoffDate(now);
  const today = newsSitemapToday(now);
  const bySlug = new Map<string, NewsSitemapItem>();
  for (const a of [...desk, ...db]) {
    const date = (a.date || "").slice(0, 10);
    // v1.4.174: a real calendar date, not just the shape — "2026-02-30"
    // and "2026-13-01" pass the old shape test and then either roll
    // over silently or throw inside buildNewsSitemapXml's new Date().
    if (!a.slug || !a.title || !isRealDateString(date)) continue;
    if (!bySlug.has(a.slug)) bySlug.set(a.slug, { slug: a.slug, title: a.title, date });
  }
  const sorted = [...bySlug.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  const inWindow = sorted.filter(a => a.date >= cutoff && a.date <= today);
  if (inWindow.length > 0) return inWindow;
  return sorted.slice(0, NEWS_SITEMAP_FALLBACK_COUNT);
}

/** Old addresses that permanently move. Used for client redirects and server 301s. */
export const LEGACY: [string, string][] = [
  ["/medals/overview", "/medals"], ["/medals/olympics", "/medals"], ["/medals/asian-games", "/medals"], ["/medals/commonwealth", "/medals"], ["/medals/history", "/medals"],
  ["/india-medal-history", "/medals"], ["/medal-history", "/medals"], ["/olympic-history", "/medals"], ["/cwg-history", "/medals"],
  ["/history", "/legacy"], ["/asian-games-2026", "/games/asian-games/aichi-nagoya-2026"], ["/glasgow-2026", "/games/commonwealth-games/glasgow-2026"], ["/cwg-2030", "/games/ahmedabad-2030"],
  ["/games", "/major-events"], ["/games/commonwealth-games-2026", "/games/commonwealth-games/glasgow-2026"], ["/commonwealth-games/glasgow-2026", "/games/commonwealth-games/glasgow-2026"],
  ["/games/aichi-nagoya-2026", "/games/asian-games/aichi-nagoya-2026"], ["/games/asian-games/2026", "/games/asian-games/aichi-nagoya-2026"], ["/asian-games/aichi-nagoya-2026", "/games/asian-games/aichi-nagoya-2026"],
  ["/games/asian-para-games/aichi-nagoya-2026", "/para"], ["/games/asian-para-games", "/para"], ["/games/para-games-2026", "/para"],
  ["/games/commonwealth-games/ahmedabad-2030", "/games/ahmedabad-2030"], ["/games/cwg-2030", "/games/ahmedabad-2030"], ["/ahmedabad-2030", "/games/ahmedabad-2030"],
  ["/games/la-2028", "/next-major"], ["/games/la28", "/next-major"], ["/games/los-angeles-2028", "/next-major"], ["/la28", "/next-major"],
  ["/tickets", "/games/ahmedabad-2030"], ["/volunteers", "/games/ahmedabad-2030"], ["/venues", "/games/ahmedabad-2030"], ["/city", "/games/ahmedabad-2030"],
  ["/blog", "/news"], ["/updates", "/news"], ["/hall", "/athletes"], ["/hall-of-fame", "/athletes"], ["/credits", "/about/sources"], ["/legal", "/about/legal"], ["/medals-table", "/medals"], ["/la-2028", "/major-events"], ["/road-to-la-2028", "/major-events"],  ["/parents", "/pathway"], ["/grassroots", "/sporting-nation"], ["/sponsor", "/sporting-nation/sponsor"], ["/local-stars", "/sporting-nation/stars"], ["/academies", "/facilities"], ["/success-stories", "/stories"], ["/gallery", "/fan-zone"], ["/paralympics", "/para"], ["/para-sport", "/para"], ["/women-in-sport", "/women"], ["/following", "/fan-zone"], ["/standards", "/about/standards"], ["/corrections", "/about/standards"], ["/asian-para-games", "/para"], ["/fan", "/fan-zone"], ["/quiz", "/fan-zone"], ["/predictions", "/fan-zone"], ["/coaches", "/facilities"], ["/gear", "/adopt-a-ground"], ["/tv", "/watch"], ["/isl", "/leagues"], ["/agent", "/match-centre"], ["/pkl", "/leagues"], ["/games/events", "/events"], ["/sources", "/about/sources"], ["/games/asian-games-2026", "/games/asian-games/aichi-nagoya-2026"], ["/games/glasgow-2026", "/games/commonwealth-games/glasgow-2026"], ["/sports/yoga", "/sports/yogasana"],
  ["/my-momentum", "/fan-zone"], ["/clubs", "/facilities"], ["/golden-moments", "/fan-zone"], ["/medal-story", "/legacy"],
  ["/event", "/events"], ["/athlete", "/athletes"], ["/sport", "/sports"], ["/poll", "/polls"],
  ["/events/39th-national-games-of-india-2027-meghalaya", "/events/39th-national-games-2027"],
  ["/events/61st-national-cross-country-championships-2027-ranchi", "/events/61st-national-cross-country-championships-2027"],
  ["/events/54th-hfi-senior-mens-national-handball-championship-2026-kurukshetra", "/events/54th-hfi-senior-mens-national-handball-championship-2026"],
  ["/sports/running-marathon", "/sports/running"],
  ["/local-events/city/new-delhi", "/local-events/state/delhi"],
  ["/local-events/city/delhi", "/local-events/state/delhi"],
];

/** Primary navigation for crawler-readable HTML. */
export const CRAWL_NAV: Crumb[] = [["Home", "/"], ["Live", "/live"], ["Major Events", "/major-events"], ["Events", "/events"], ["Athletes", "/athletes"], ["News", "/news"], ["Funzone", "/funzone"], ["Legacy", "/legacy"], ["Local Events","/local-events"], ["Sports", "/sports"], ["Facilities", "/facilities"], ["Support", "/support"], ["Where to watch", "/watch"], ["Leagues", "/leagues"], ["State leaderboards", "/states"], ["Ahmedabad 2030", "/games/ahmedabad-2030"], ["Build a sporting nation", "/sporting-nation"], ["India Sports Vision 2030", "/india-sports-vision-2030"], ["Pathway", "/pathway"], ["Para sport", "/para"], ["Women in sport", "/women"], ["FAQ", "/faq"], ["About", "/about"], ["Data Sources", "/about/sources"], ["Privacy policy", "/privacy"], ["Contact", "/contact"]];

export const CANONICAL_ORIGIN = SITE_ORIGIN;

/** Returns absolute canonical URL locked to https://themomentumindia.com (never window.location.origin) */
export function canonicalUrl(rawPath: string = "/"): string {
  let path = (rawPath.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  if (Object.hasOwn(ALIASES, path)) path = ALIASES[path];
  return path === "/" ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface SsrSeoState {
  groups?: LinkGroup[];
  path: string;
  h1?: string;
  noindex?: boolean;
  nofollow?: boolean;
  canonical?: string;
  title?: string;
  description?: string;
  image?: string;
  type?: Seo["type"];
  jsonld?: Record<string, unknown>[];
}

export function readSsrSeoState(): SsrSeoState | null {
  if (typeof document === "undefined") return null;
  try {
    const el = document.getElementById("__MI_SSR_SEO__");
    if (!el?.textContent) return null;
    return JSON.parse(el.textContent) as SsrSeoState;
  } catch {
    return null;
  }
}

export function readSsrData<T = unknown>(): T | null {
  if (typeof window !== "undefined") {
    try {
      const w = (window as unknown as { __MI_SSR_DATA__?: unknown }).__MI_SSR_DATA__;
      if (w !== undefined && w !== null) return w as T;
    } catch {}
  }
  if (typeof document === "undefined") return null;
  try {
    const el = document.getElementById("__MI_SSR_DATA__");
    if (!el?.textContent) return null;
    return JSON.parse(el.textContent) as T;
  } catch {
    return null;
  }
}

// History events and ScrollTop can run after the page has resolved its API row.
let resolvedHead: { path: string; page: Seo } | undefined;

/** Updates client-side document.title, robots meta, canonical link, and social meta tags */
export function updateClientSeo(rawPath?: string, resolved?: Seo): Seo {
  const path = rawPath ?? (typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/");
  if (typeof window !== "undefined") {
    const route = path.split("#")[0];
    if (resolved) resolvedHead = { path: route, page: resolved };
    else if (resolvedHead?.path === route) resolved = resolvedHead.page;
    else resolvedHead = undefined;
  }
  const s = resolved ?? seoFor(path);
  const currentNorm = (path.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  const ssr = readSsrSeoState();
  const ssrNorm = ssr?.path ? (ssr.path.replace(/\/+$/, "") || "/") : null;
  const ssrMatches = !!(!resolved && ssr && ssrNorm === currentNorm && (typeof window === "undefined" || !hasFilters(window.location.search)));

  const title = ssrMatches && ssr?.title ? ssr.title : s.title;
  const description = ssrMatches && ssr?.description ? ssr.description : s.description;
  const noindex = !protectedPages.has(currentNorm) && (ssrMatches ? !!ssr?.noindex : !!s.noindex);
  const nofollow = ssrMatches ? !!ssr?.nofollow : !!s.nofollow;
  const fullCanonical = ssrMatches && ssr?.canonical ? ssr.canonical : canonicalUrl(s.path);

  if (typeof document !== "undefined") {
    document.title = title;
    const image = ssrMatches && ssr?.image ? ssr.image : new URL(s.image, SITE_ORIGIN).href;
    document.querySelector('meta[name="title"]')?.setAttribute("content", title);
    document.querySelector('meta[property="og:type"]')?.setAttribute("content", ssrMatches && ssr?.type ? ssr.type : s.type);
    for (const tag of document.querySelectorAll('meta[property="og:image"],meta[name="twitter:image"]')) tag.setAttribute("content", image);
    const schema = ssrMatches && ssr?.jsonld ? ssr.jsonld : pageSchema(s);
    const previous = document.head.querySelector('script[type="application/ld+json"]');
    if ((resolved && !ssrMatches) || previous?.getAttribute("data-page") !== currentNorm) {
      document.head.querySelectorAll('script[type="application/ld+json"]').forEach(el => el.remove());
      for (const node of schema) {
        const el = document.createElement("script");
        el.type = "application/ld+json";
        el.dataset.page = currentNorm;
        if(node["@type"]==="SportsEvent") el.dataset.event="true";
        el.textContent = JSON.stringify(node);
        document.head.appendChild(el);
      }
    }

    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement("meta");
      robotsMeta.setAttribute("name", "robots");
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute("content", robotsValue(noindex, nofollow));

    let canonLink = document.querySelector('link[rel="canonical"]');
    if (!canonLink) {
      canonLink = document.createElement("link");
      canonLink.setAttribute("rel", "canonical");
      document.head.appendChild(canonLink);
    }
    canonLink.setAttribute("href", fullCanonical);

    const ogUrlTag = document.querySelector('meta[property="og:url"]');
    if (ogUrlTag) ogUrlTag.setAttribute("content", fullCanonical);
    const twUrlTag = document.querySelector('meta[name="twitter:url"]');
    if (twUrlTag) twUrlTag.setAttribute("content", fullCanonical);

    const descTag = document.querySelector('meta[name="description"]');
    if (descTag) descTag.setAttribute("content", description);
    const shareTitle = shareTitleFor(title);
    const ogTitleTag = document.querySelector('meta[property="og:title"]');
    if (ogTitleTag) ogTitleTag.setAttribute("content", shareTitle);
    const twTitleTag = document.querySelector('meta[name="twitter:title"]');
    if (twTitleTag) twTitleTag.setAttribute("content", shareTitle);
    const ogDescTag = document.querySelector('meta[property="og:description"]');
    if (ogDescTag) ogDescTag.setAttribute("content", description);
    const twDescTag = document.querySelector('meta[name="twitter:description"]');
    if (twDescTag) twDescTag.setAttribute("content", description);
  }

  return { ...s, title, description, noindex };
}

// Client-side automatic route change listener (browser only)
if (typeof window !== "undefined") {
  const onLocationChange = () => {
    try {
      updateClientSeo(`${window.location.pathname}${window.location.search}`);
    } catch {}
  };

  window.addEventListener("popstate", onLocationChange);

  const originalPushState = window.history.pushState;
  if (originalPushState) {
    window.history.pushState = function(...args) {
      const res = originalPushState.apply(this, args);
      setTimeout(onLocationChange, 0);
      return res;
    };
  }

  const originalReplaceState = window.history.replaceState;
  if (originalReplaceState) {
    window.history.replaceState = function(...args) {
      const res = originalReplaceState.apply(this, args);
      setTimeout(onLocationChange, 0);
      return res;
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onLocationChange);
  } else {
    setTimeout(onLocationChange, 0);
  }
}
