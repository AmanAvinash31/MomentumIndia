/* Search and social metadata for every route.
   Pure data, no browser APIs: imported by the client (titles while navigating)
   and by the server (meta tags, JSON-LD, crawler-readable HTML, sitemap). */
import { ARTICLES, PEOPLE, FAQS, UPDATED, personMedals, fmtDate, type Person } from "../data";
import { QA_QUESTIONS } from "../data/qa-weekly";
import { primarySport, verifiedMedalCount, isKnownMedallistWithUnverifiedCounts, gamesYears, type RosterAthlete } from "../data/athletes-all-core";
import { parseHubPath, hubParamsFromSlugs, hubTitle, hubDescription, hubCrumbs } from "@shared/events-hubs";

export const SITE_NAME = "The Momentum India";
export const TAGLINE = "Celebrating the rise of a sporting nation";
const DEFAULT_IMG = "/img/hero-javelin.webp";

export type Crumb = [string, string];
export interface Seo {
  path: string;            // canonical path
  title: string;           // full <title>
  description: string;
  keywords?: string;
  image: string;           // site-relative
  type: "website" | "article" | "profile";
  status: 200 | 404;
  noindex?: boolean;
  h1: string;
  body: string[];          // crawler-readable paragraphs
  links?: Crumb[];         // related internal links [label, path]
  crumbs?: Crumb[];
  jsonld?: Record<string, unknown>[];
  published?: string;
}

type Page = { t: string; d: string; img?: string; h1?: string; body?: string[]; links?: Crumb[]; crumbs?: Crumb[] };
const P: Record<string, Page> = {
  "/": { t: "The Momentum India | Indian Sports, Live Scores & Records", h1: "The Momentum India | Indian Sports, Live Scores & Records",
    d: "The pulse of Indian sport. Independent coverage of India at the Olympics, Asian Games and Commonwealth Games — news, medals, verified events and LA 2028.",
    body: ["India achieved a historic record haul of 106 medals at the Hangzhou Asian Games and 60 medals at Birmingham. Follow every medal, athlete and Games, and help build the next generation."] },
  "/news": { t: "Indian sports news, updated daily: results, medals and stories", d: "The latest Indian sports news from the Momentum India Desk — results, medals and stories from the Olympics, Asian Games, Commonwealth Games and Indian sport, updated daily.", img: "/img/crowd.webp" },
  "/medals": { t: "India medal history: Olympics, Commonwealth and Asian Games", d: "Every Indian medal across the Olympics, Commonwealth Games and Asian Games, with edition-by-edition tables and downloadable data.", img: "/img/hockey.webp" },
  "/legacy": { t: "India's Sporting Legacy: 1,507 medals, 1900–2026", d: "India's sporting legacy in one page — the 1,507-medal hexagon orbit, defining moments, 138 champions, sport-wise medals and 155 fourth-place near misses across the Olympics, Asian Games and Commonwealth Games.", img: "/img/hockey.webp" },
  "/medals/olympics": { t: "India at the Olympics: all 41 medals since 1900", d: "Every Olympic medal India has won, by year, sport and athlete, from 1900 to Paris 2024 — all 41 medals, from Norman Pritchard's two silvers in 1900 to six medals at Paris 2024.", img: "/img/hockey.webp", crumbs: [["Medal history", "/medals"]] },
  "/medals/commonwealth": { t: "Glasgow 2026: India won 39 Commonwealth Games medals — 13 gold, 17 silver, 9 bronze", d: "Glasgow 2026 (23 July–2 August): India finished 4th with 39 medals — 13 gold, 17 silver, 9 bronze — from a 124-member contingent flagged off in Delhi on 7 July 2026, of whom 122 competed. Every Commonwealth Games edition since 1934, by sport and athlete.", img: "/img/weightlifting.webp", crumbs: [["Medal history", "/medals"]] },
  "/medals/asian-games": { t: "India at the Asian Games: medal history", d: "India's Asian Games medal tally across editions, headlined by the historic 106-medal haul at Hangzhou 2022 — every edition from 1951 to Aichi-Nagoya 2026, by sport and athlete.", img: "/img/cricket.webp", crumbs: [["Medal history", "/medals"]] },
  "/watch": { t: "Where to watch Indian sport: TV channels, streaming and times in IST", h1: "Where to watch",
    d: "Which channel and app shows the ISL, Asian Para Games, Pro Kabaddi, Hockey India League and LA 2028 in India, with start times in IST and calendar reminders.", img: "/img/crowd.webp",
    body: ["The Indian Super League 2026-27 is on Sony Sports Network and SonyLIV, and free on YouTube. The season starts on 10 October 2026."] },
  "/leagues": { t: "Indian sports leagues: ISL, Pro Kabaddi and Hockey India League", h1: "India's leagues",
    d: "Fixtures, results, tables and where to watch for the Indian Super League, Pro Kabaddi League and Hockey India League — every round, updated through the season.", img: "/img/stadium.webp",
    body: ["The ISL 2026-27 season starts on 10 October 2026 with 13 clubs. Pro Kabaddi Season 13 dates are yet to be announced. The Hockey India League returns in January 2027."] },
  "/match-centre": { t: "Match Centre & Results: 55 Sports Daily Ledger", h1: "All 55 Sports Daily Results",
    d: "Real daily match outcomes, scorelines, and competition milestones across Indian sports, updated automatically via news agency RSS feeds.", img: "/img/stadium.webp" },
  "/events": { t: "India Sports Events 2026–27: National Calendar, Map & Directory", h1: "India Sports Events 2026–27",
    d: "India's verified sports events directory for 2026–27 — national championships, marathons, Khelo India Games and multi-sport Games across all 28 states and 8 Union Territories, with an interactive map, calendar and entries to follow or join.",
    img: "/img/stadium.webp",
    body: ["Explore national championships, marathons, Khelo India, BCCI, AIFF, AFI, AICF, SAI, HYROX, and IRONMAN events across all 36 States and Union Territories of India."],
    links: [["ICC Men's Cricket World Cup 2027", "/events/v-377"], ["World Athletics Championships 2027", "/events/v-370"], ["39th National Games 2027", "/events/v-347"], ["India Open 2027", "/events/v-345"], ["Khelo India Para Games", "/events/v-322"]] },
  "/states": { t: "State medal leaderboards: Khelo India Youth Games and National Games", h1: "State leaderboards",
    d: "Which Indian states win the most medals: Khelo India Youth Games 2025 and National Games 2025 tables, plus districts producing local stars.", img: "/img/youth-training.webp",
    body: ["Maharashtra topped the 2025 Khelo India Youth Games with 158 medals, 58 of them gold. Services won the 2025 National Games with 68 gold medals."] },
  "/fan-zone": { t: "Fan zone: predictions, sports quiz and on this day", h1: "Fan zone",
    d: "Predict India's results and climb the leaderboard, take a quiz on India's Olympic history, and see what happened on this day.", img: "/img/celebration.webp" },
  "/polls": { t: "The People's Verdict: live polls on Indian sport", h1: "The People's Verdict",
    d: "Have your say on the future of Indian sport — live polls on the next Olympic gold, LA 2028 medals and the big events, with results from past polls in the archive.",
    img: "/img/celebration.webp", crumbs: [["Fan zone", "/fan-zone"]],
    links: [["Fan zone", "/fan-zone"], ["India Sports Events 2026–27", "/events"], ["India's medal story", "/medals"]] },
  "/adopt-a-ground": { t: "Adopt a ground and donate sports gear", h1: "Adopt a ground and gear exchange",
    d: "Fund the upkeep, floodlights or kit for a local sports ground, and pass on outgrown sports gear to young athletes in India.", img: "/img/youth-training.webp" },
  "/games/ahmedabad-2030": { t: "Ahmedabad 2030: India hosts the Centenary Commonwealth Games", d: "Guide to the 2030 Commonwealth Games in Ahmedabad: venues, tickets, volunteering and the city — India's second Commonwealth Games, a century after Hamilton 1930.", img: "/img/stadium.webp" },
  // v1.4.158: 2026 Games wrap-up story pages. Nested URLs — the short
  // /games/…-2026 paths 301-redirect to the medals pages and are NOT
  // these pages. BreadcrumbList is built by headTags from crumbs
  // (server/seo.ts); do not add one in jsonld.
  "/games/asian-games/aichi-nagoya-2026": { t: "Aichi-Nagoya 2026: India won 85 Asian Games medals — 21 gold, 27 silver, 37 bronze", d: "India's Asian Games 2026 wrap-up: 85 medals — 21 gold, 27 silver, 37 bronze, fourth — the archers' five golds, boxing's comeback and both hockey titles, with the full 85-name medallist list.", img: "/img/real-nagoya-stadium-1200.webp", crumbs: [["Medal history", "/medals"], ["Asian Games", "/medals/asian-games"]], links: [["India's Asian Games medal history", "/medals/asian-games"], ["The Games in the events directory", "/events/asian-games-2026"]] },
  "/games/commonwealth-games/glasgow-2026": { t: "Glasgow 2026: India won 39 Commonwealth Games medals — 13 gold, 17 silver, 9 bronze", d: "India's Commonwealth Games 2026 wrap-up: 39 medals — 13 gold, 17 silver, 9 bronze, fourth — boxing's perfect day, Mirabai Chanu's third straight gold and the para breakthrough, with the full 39-name medallist list.", img: "/img/ovo-hydro-glasgow-1200.webp", crumbs: [["Medal history", "/medals"], ["Commonwealth Games", "/medals/commonwealth"]], links: [["India's Commonwealth Games medal history", "/medals/commonwealth"], ["Ahmedabad 2030 — India hosts next", "/games/ahmedabad-2030"], ["The Games in the events directory", "/events/glasgow-commonwealth-games-2026"]] },
  "/athletes": { t: "Indian athletes: the full directory of 3,630 athletes and teams", d: "The full directory of Indian athletes — 3,630 athletes and teams: every India representative at the Olympics, Paralympics, Asian Games, Asian Para Games and Commonwealth Games, plus senior national-team players and chess grandmasters.", img: "/img/relay.webp" },
  "/guide": { t: "New to Indian sport? A beginner's guide", d: "Plain answers for new fans of Indian sport: how the Olympics, Asian Games and Commonwealth Games work, what a repechage is, and how to follow India at a Games.", img: "/img/crowd.webp" },
  "/next-major": { t: "Next Major: India's road to LA28 — countdown, qualification and fixtures", h1: "Next Major", d: "India's road to the Los Angeles 2028 Olympic and Paralympic Games: live countdown, qualification tracker, fixtures calendar and medal tracker.", img: "/img/hub-la28.webp", links: [["India Sports Events 2026–27", "/events"]] },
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
  "/facilities": { t: "Sports facilities by state: SAI centres and Khelo India academies", d: "Find SAI training centres, Khelo India academies and centres in every Indian state, with maps and contacts — search by state to find where to train.", img: "/img/academy.webp" },
  "/stories": { t: "Where champions began: origin stories of Indian athletes", d: "Sourced stories of how India's champions started, from village grounds to the podium — the grounds, coaches and first breaks behind the medals.", img: "/img/wrestling.webp" },
  "/para": { t: "India won 114 medals at the Asian Para Games 2026 — 30 gold, 35 silver, 49 bronze", d: "India finished 4th at the Asian Para Games in Aichi-Nagoya 2026 with 114 medals — 30 gold, 35 silver, 49 bronze. The full medal table, India's top para athletes and the road to LA 2028.", img: "/img/relay.webp",
    links: [["Medal history", "/medals"], ["India at the Asian Games", "/medals/asian-games"], ["Khelo India Para Games", "/events/v-322"], ["India Sports Events 2026–27", "/events"]] },
  "/women": { t: "Women in Indian sport", d: "Every Olympic medal won by Indian women, girls' places in sport and safe-sport resources — from Karnam Malleswari's bronze in 2000 to Manu Bhaker's two bronzes at Paris 2024.", img: "/img/badminton.webp" },
  "/schedule": { t: "Schedule and countdowns: upcoming Games for India", d: "Dates and countdowns for the Asian Para Games, LA 2028 Olympics and Ahmedabad 2030 — every major Games on India's calendar, with start dates in IST.", img: "/img/stadium.webp" },
  "/sports": { t: "Sports guide: where India wins medals", d: "Every sport India competes in at the Olympics, Asian Games and Commonwealth Games, with India's medal record in each — from hockey and cricket to shooting and badminton.", img: "/img/archery.webp" },
  "/nations": { t: "Nations: India against Asia and the Commonwealth", d: "How India compares with other nations at the Asian Games and Commonwealth Games, with medal tables against China, Japan, Australia and England.", img: "/img/crowd.webp" },
  "/faq": { t: "Indian sports questions, answered: cricket, badminton, hockey, F1, chess and the Olympics", d: "The 50 sports questions India is asking this week, answered in plain words by the Momentum India Desk — cricket, badminton, hockey, football, Formula 1, chess, boxing and the Olympics. Refreshed every Sunday at 6am IST." },
  "/about": { t: "About The Momentum India", d: "An independent fan publication covering India at the Olympics, Asian Games and Commonwealth Games — news, medals and verified events, written by the Momentum India Desk." },
  "/about/standards": { t: "Editorial standards and corrections", d: "How The Momentum India sources, checks and corrects its reporting on Indian sport: our editorial standards, how we handle errors, and how to report a mistake.", crumbs: [["About", "/about"]] },
  "/about/sources": { t: "Data Sources & Methodology", d: "Verified open automated data providers powering The Momentum India: Wikipedia, Wikidata, TheSportsDB, GDELT — how each source is used, and the checks every number passes first.", crumbs: [["About", "/about"]] },
  "/about/legal": { t: "Privacy and terms", d: "How The Momentum India handles your data, and the terms of use for the site: what we collect, how it is used, your choices, and the rules for using our content.", crumbs: [["About", "/about"]] },
  "/privacy": { t: "Privacy policy", d: "What The Momentum India collects, why it collects it, and what it never does with it. Plain-language privacy policy covering data, cookies, alerts and your choices.", crumbs: [["About", "/about"]] },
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

const clip = (s: string, n = 158) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n - 1)) + "…");
const imgPath = (p: string) => p.replace(/^\.\//, "/");
export const DEFAULT_TITLE = "The Momentum India | Indian Sports, Live Scores & Records";
export const TITLE_SUFFIX = `| ${SITE_NAME}`;

export const withSite = (t: string): string => {
  if (!t || t === "/") return DEFAULT_TITLE;
  if (t === DEFAULT_TITLE) return DEFAULT_TITLE;
  if (t.includes(TITLE_SUFFIX)) return t;
  if (t.includes(` · ${SITE_NAME}`)) return t.replace(` · ${SITE_NAME}`, ` ${TITLE_SUFFIX}`);
  if (t.endsWith(SITE_NAME)) return t;
  return `${t} ${TITLE_SUFFIX}`;
};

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
}

/**
 * SEO for a Desk-published (DB) article (v1.4.141) — the same shape as
 * the code-seeded article branch: title/dek/image from the DB row,
 * type "article", status 200, NewsArticle JSON-LD, published from
 * published_at. The image is the DB's '/img/…'-prefixed library image,
 * or the default hero when the article has none (imageless Desk
 * stories). Unpublished/pending rows never reach this builder — the
 * server render path checks row.status === "published" first.
 */
export function deskArticleSeo(path: string, row: DeskArticle): Seo {
  let paras: string[] = [];
  try {
    const parsed = typeof row.paras === "string" ? JSON.parse(row.paras || "[]") : row.paras;
    if (Array.isArray(parsed)) paras = parsed.filter((p) => typeof p === "string" && p.trim());
  } catch {}
  const lead = row.dek || row.body || "";
  const body = paras.length ? paras : lead ? [lead] : [];
  const d = clip(lead.length < 110 ? [lead, ...paras.filter((x) => x !== lead)].join(" ") : lead);
  const img = row.image && row.image.startsWith("/img/") ? row.image : DEFAULT_IMG;
  const date = String(row.published_at ?? "").slice(0, 10);
  return {
    path, title: withSite(row.title), description: d, image: img, type: "article", status: 200, h1: row.title, body,
    published: date || undefined, crumbs: [["News", "/news"]],
    jsonld: [{ "@context": "https://schema.org", "@type": "NewsArticle", headline: row.title, description: d, datePublished: date, dateModified: date,
      image: [img], author: { "@type": "Organization", name: SITE_NAME }, publisher: { "@type": "Organization", name: SITE_NAME, logo: { "@type": "ImageObject", url: "/favicon.svg" } }, mainEntityOfPage: path }],
  };
}

export function seoFor(rawPath: string, deskArticle?: DeskArticle | null): Seo {
  let path = (rawPath.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  path = ALIASES[path] ?? path;

  const a = path.match(/^\/news\/([^/]+)$/);
  if (a) {
    const art = ARTICLES.find(x => x.slug === a[1]);
    if (art) {
      const lead = art.body || ""; const d = clip(lead.length < 110 ? [lead, ...art.paras.filter(x => x !== lead)].join(" ") : lead);
      return { path, title: withSite(art.title), description: d, image: imgPath(art.img), type: "article", status: 200, h1: art.title, body: art.paras.length ? art.paras : [art.body],
        published: art.date, crumbs: [["News", "/news"]],
        jsonld: [{ "@context": "https://schema.org", "@type": "NewsArticle", headline: art.title, description: d, datePublished: art.date, dateModified: art.date,
          image: [imgPath(art.img)], author: { "@type": "Organization", name: SITE_NAME }, publisher: { "@type": "Organization", name: SITE_NAME, logo: { "@type": "ImageObject", url: "/favicon.svg" } }, mainEntityOfPage: path }] };
    }
    // Desk-published (DB) article (v1.4.141): the row is passed in by the
    // server render path — seoFor is pure and never touches the DB, so
    // the caller looks the slug up. A mismatched slug is ignored, so a
    // stale row can never leak onto another article's page.
    if (deskArticle && deskArticle.slug === a[1]) {
      return deskArticleSeo(path, deskArticle);
    }
  }
  const p = path.match(/^\/athletes\/([^/]+)$/);
  if (p) {
    const per = PEOPLE.find(x => x.slug === p[1]);
    if (per) {
      const m = personMedals(per); const tot = m.G + m.S + m.B;
      // v1.4.147 — meta descriptions too short (Bing): the on-site
      // PEOPLE profiles never went through rosterProfileSeo(), so the
      // roster fix alone left the most-visited on-site profiles short
      // (Saina Nehwal served 75 chars). Same treatment here, from the
      // verified career record: Games with years, the medal count with
      // zero parts filtered (the old code rendered "0 gold, 0 silver"
      // — never a verified 0, per the v1.4.124 rule), and the identical
      // site-context tail. No clip(): roster profiles are not clipped
      // either, and clipping would cut the tail off the longest ones.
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
      const d = [
        `${per.name}, ${per.sport}.`,
        ...(per.tagline ? [per.tagline] : []),
        ...(yearsParts.length ? [`Represented India at ${yearsParts.join(", ")}.`] : []),
        ...(tot > 0 ? [`${tot} major Games medal${tot > 1 ? "s" : ""}: ${medalParts.map(([label, n]) => `${n} ${label}`).join(", ")}.`] : []),
        "Full profile and results on Momentum India — the Pulse of Indian Sport.",
      ].join(" ");
      return { path, title: withSite(`${per.name}: ${per.sport} profile and medals`), description: d, image: imgPath(per.img), type: "profile", status: 200, h1: per.name,
        body: [d, ...per.career.slice(0, 12).map(c => `${c.games} ${c.year}: ${c.medal ? ({ G: "Gold", S: "Silver", B: "Bronze" } as const)[c.medal] + ", " : ""}${c.event}`), ...per.honours.slice(0, 8)],
        crumbs: [["Athletes", "/athletes"]],
        jsonld: [{ "@context": "https://schema.org", "@type": per.isTeam ? "SportsTeam" : "Person", name: per.name, ...(per.isTeam ? { sport: per.sport } : { nationality: "Indian", jobTitle: `${per.sport} athlete` }), description: d, url: path }] };
    }
  }
  const evm = path.match(/^\/events\/([^/]+)$/);
  if (evm) {
    const label = evm[1].replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    return { path, title: withSite(label), description: `${label} — India sports event 2026–27, with dates, city, venue and details.`, image: DEFAULT_IMG, type: "website", status: 200, h1: label, body: [`${label} is listed in The Momentum India 2026–27 events directory.`], crumbs: [["Events", "/events"]] };
  }
  // Events hub pages (v1.4.54): /events/sport/:sport, /events/state/:state,
  // /events/month/:yyyy-mm and the two-/three-dimension combinations.
  // Client-side SEO has no event data, so the title/description are
  // generic (no counts): the server shell (server/seo.ts) overrides
  // them with the real counts + ItemList for crawlers, and the hub
  // page sets the counted title once its data loads. A slug that
  // matches nothing in the data is 404'd server-side and shows the
  // in-app 404 panel client-side; seoFor cannot know that here.
  const hubSlugs = parseHubPath(path);
  if (hubSlugs) {
    const params = hubParamsFromSlugs(hubSlugs);
    const title = hubTitle(params);
    const d = hubDescription(params);
    return { path, title: withSite(title), description: d, image: "/img/stadium.webp", type: "website", status: 200, h1: title, body: [d], crumbs: hubCrumbs(params) };
  }
  if (path === "/admin") return { path, title: withSite("Admin"), description: "Moderation dashboard.", image: DEFAULT_IMG, type: "website", status: 200, noindex: true, h1: "Admin", body: [] };
  const page = P[path];
  if (!page) return { path, title: withSite("Page not found"), description: "This page doesn't exist.", image: DEFAULT_IMG, type: "website", status: 404, noindex: true, h1: "Page not found", body: [] };

  const s: Seo = { path, title: withSite(page.t), description: page.d, image: page.img ?? DEFAULT_IMG, type: "website", status: 200, h1: page.h1 ?? page.t, body: page.body ?? [page.d], links: page.links, crumbs: page.crumbs, jsonld: [] };
  if (path === "/news") s.links = ARTICLES.slice(0, 30).map(x => [`${x.title} (${fmtDate(x.date)})`, `/news/${x.slug}`]);
  if (path === "/athletes") s.links = PEOPLE.slice(0, 80).map(x => [`${x.name}, ${x.sport}`, `/athletes/${x.slug}`]);
  if (path === "/faq") {
    s.body = FAQS.flatMap(([q, ans]) => [q, ans]);
    // v1.4.144: the FAQPage covers the 8 standing FAQs AND the 50
    // weekly Desk questions (the code set from qa-weekly.ts) — the
    // page's own content, so the structured data matches what renders.
    // A panel-pushed newer set is served to readers before the next
    // code refresh; the shell then lags one set behind until then.
    s.jsonld!.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [
      ...FAQS.map(([q, ans]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: ans } })),
      ...QA_QUESTIONS.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
    ] });
  }
  if (path === "/events") {
    // v1.4.20: the fixtures are the 2027 headliners, verified 16 Nov
    // 2026 (research/2027-major-tournaments-events-trials.md) — names
    // + dates only, no venue invented. The 39th National Games has no
    // finalised dates (March 2027, TBA), so no start/end date is
    // asserted for it. Descriptions and organizers are the verified
    // facts only. Google's Events report flags image as missing on
    // SportsEvent entries.
    // v1.4.113: the addressCountry ternary only mapped Meghalaya→IN
    // and Beijing→CN and defaulted everything else to "ZA", so the
    // India Open in New Delhi was tagged ZA (South Africa). The
    // headliner cities map explicitly now — Beijing→CN,
    // Johannesburg→ZA, Indian cities (New Delhi, Meghalaya)→IN —
    // and the image is absolute (canonical origin), since a
    // relative image is what Google flags as missing.
    const headlinerCountry = (city: string): string =>
      city === "Beijing" ? "CN" : city === "Johannesburg" ? "ZA" : "IN";
    const fixtures: [string, string, string, string, string, string, string][] = [
      ["India Open", "2027-02-02", "2027-02-07", "New Delhi", "https://schema.org/EventScheduled", "BWF World Tour Super 750 badminton tournament.", "Badminton Association of India"],
      ["World Athletics Championships", "2027-09-10", "2027-09-19", "Beijing", "https://schema.org/EventScheduled", "The 21st World Athletics Championships.", "World Athletics"],
      ["ICC Men's Cricket World Cup", "2027-10-02", "2027-11-21", "Johannesburg", "https://schema.org/EventScheduled", "The ICC Men's Cricket World Cup 2027, hosted by South Africa, Zimbabwe and Namibia.", "International Cricket Council"],
      ["39th National Games", "", "", "Meghalaya", "https://schema.org/EventScheduled", "The 39th National Games, in Meghalaya in March 2027; exact dates not yet finalised.", "Indian Olympic Association"],
    ];
    for (const [name, start, end, city, status, description, organizer] of fixtures) s.jsonld!.push({ "@context": "https://schema.org", "@type": "SportsEvent", name, ...(start ? { startDate: start } : {}), ...(end ? { endDate: end } : {}), eventStatus: status, eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", description, organizer: { "@type": "Organization", name: organizer }, image: `${CANONICAL_ORIGIN}/img/stadium.webp`, location: { "@type": "Place", name: city, address: { "@type": "PostalAddress", addressLocality: city, addressCountry: headlinerCountry(city) } }, url: "/events" });
  }
  if (path === "/") {
    s.jsonld!.push({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "The Momentum India",
      alternateName: ["Momentum India Sports", "TheMomentumIndia"],
      url: "/",
      description: "The pulse of Indian sport. Independent coverage of India at the Olympics, Asian Games and Commonwealth Games — news, medals, verified events and LA 2028.",
      publisher: {
        "@type": "SportsOrganization",
        name: "The Momentum India",
        url: "/",
        logo: {
          "@type": "ImageObject",
          url: "/favicon.svg",
        },
      },
    });
  }
  // v1.4.144: the Asian Para Games page carried no JSON-LD at all. The
  // SportsEvent is the 5th Asian Para Games itself (Aichi-Nagoya,
  // 18–24 Oct 2026 — paralympic telemetry, verified against final
  // reporting 24 Oct 2026), with India's verified tally in the
  // description; the BreadcrumbList is Home → Para sport.
  if (path === "/para") {
    s.jsonld!.push(
      { "@context": "https://schema.org", "@type": "SportsEvent", name: "5th Asian Para Games (Aichi-Nagoya 2026)", startDate: "2026-10-18", endDate: "2026-10-24", eventStatus: "https://schema.org/EventCompleted", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", description: "India finished 4th at the 5th Asian Para Games in Aichi-Nagoya 2026 with 114 medals — 30 gold, 35 silver, 49 bronze.", location: { "@type": "Place", name: "Aichi-Nagoya, Japan", address: { "@type": "PostalAddress", addressLocality: "Aichi-Nagoya", addressCountry: "JP" } }, url: "/para" },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: "/" }, { "@type": "ListItem", position: 2, name: "Para sport", item: "/para" }] },
    );
  }
  // v1.4.158: the two 2026 Games wrap-up story pages. Each carries a
  // SportsEvent (the Games itself, completed) and an Article (the
  // wrap-up story, published 30 Nov 2026) with India's verified tally
  // in the description. BreadcrumbList comes from headTags via crumbs —
  // never add one here. Corrected figures only: Aichi-Nagoya 85 =
  // 21/27/37, Glasgow 39 = 13/17/9, Hangzhou 106, Birmingham 60.
  if (path === "/games/asian-games/aichi-nagoya-2026") {
    s.jsonld!.push(
      { "@context": "https://schema.org", "@type": "SportsEvent", name: "20th Asian Games (Aichi-Nagoya 2026)", startDate: "2026-09-19", endDate: "2026-10-04", eventStatus: "https://schema.org/EventCompleted", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", description: "India finished 4th at the 20th Asian Games in Aichi-Nagoya 2026 with 85 medals — 21 gold, 27 silver, 37 bronze — its second-best Asian Games.", location: { "@type": "Place", name: "Aichi-Nagoya, Japan", address: { "@type": "PostalAddress", addressLocality: "Aichi-Nagoya", addressCountry: "JP" } }, url: "/games/asian-games/aichi-nagoya-2026" },
      { "@context": "https://schema.org", "@type": "Article", headline: s.title, description: s.description, datePublished: "2026-11-30", author: { "@type": "Organization", name: "The Momentum India", url: "/" }, publisher: { "@type": "Organization", name: "The Momentum India", url: "/" }, url: "/games/asian-games/aichi-nagoya-2026" },
    );
  }
  if (path === "/games/commonwealth-games/glasgow-2026") {
    s.jsonld!.push(
      { "@context": "https://schema.org", "@type": "SportsEvent", name: "23rd Commonwealth Games (Glasgow 2026)", startDate: "2026-07-23", endDate: "2026-08-02", eventStatus: "https://schema.org/EventCompleted", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", description: "India finished 4th at the 23rd Commonwealth Games in Glasgow 2026 with 39 medals — 13 gold, 17 silver, 9 bronze — ahead of hosts Scotland on silvers.", location: { "@type": "Place", name: "Glasgow, Scotland", address: { "@type": "PostalAddress", addressLocality: "Glasgow", addressCountry: "GB" } }, url: "/games/commonwealth-games/glasgow-2026" },
      { "@context": "https://schema.org", "@type": "Article", headline: s.title, description: s.description, datePublished: "2026-11-30", author: { "@type": "Organization", name: "The Momentum India", url: "/" }, publisher: { "@type": "Organization", name: "The Momentum India", url: "/" }, url: "/games/commonwealth-games/glasgow-2026" },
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
export function rosterProfileSeo(r: RosterAthlete, siteSport?: string): Seo {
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
  const body = [
    sport ? `${r.name} — ${sport} athlete.` : `${r.name} — Indian athlete.`,
    ...(r.games.length ? [`Represented India at ${r.games.join(", ")}.`] : []),
    ...(medals && total > 0
      ? [`${total} major Games medal${total > 1 ? "s" : ""}: ${medalParts.map(([label, n]) => `${n} ${label}`).join(", ")}.`]
      : []),
    ...(medals === null && isKnownMedallistWithUnverifiedCounts(r) ? ["Medal record being verified."] : []),
  ];
  return {
    path,
    title: withSite(sport ? `${r.name}: ${sport} profile` : `${r.name} profile`),
    description,
    image: "/img/relay.webp",
    type: "profile",
    status: 200,
    h1: r.name,
    body,
    crumbs: [["Athletes", "/athletes"]],
    jsonld: [
      {
        "@context": "https://schema.org",
        "@type": "Person",
        name: r.name,
        nationality: "Indian",
        ...(sport ? { jobTitle: `${sport} athlete` } : {}),
        description,
        url: path,
      },
    ],
  };
}

/** Last-change date for an athlete page (v1.4.90): 31 December of the
    year of their latest verified career result, capped at the build
    date (buildIso) so no lastmod is ever in the future. The career
    data carries only the year — never a month or day — so the
    day/month is the year-end convention, documented here and in
    PATCH_NOTES §90, not a claim that a result happened on 31 Dec.
    Athletes with no career record use the build date. Before this,
    every athlete page shared the single build date, so the sitemap
    carried no per-athlete change signal at all. */
export function athleteLastmod(p: Person, buildIso: string): string {
  const maxY = p.career.length ? Math.max(...p.career.map(c => c.year)) : 0;
  if (!maxY) return buildIso;
  const yearEnd = `${maxY}-12-31`;
  return yearEnd < buildIso ? yearEnd : buildIso;
}

/** A real calendar date in YYYY-MM-DD form (v1.4.174). The shape test
    alone lets impossible dates through ("2026-02-30", "2026-13-01"),
    and the sitemap used to trust whatever the database held after a
    blind `.slice(0, 10)` — Google Search Console flags those as
    "Invalid date" on /sitemap.xml (314 of them, 3 Dec 2026, from an
    earlier fetch while the live database was being rebuilt). The
    calendar check (construct the UTC date, read it back) rejects
    impossible month/day values, including 29 Feb on a non-leap year. */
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

/** The lastmod to emit for a stored timestamp (v1.4.174): the first 10
    characters when they are a real YYYY-MM-DD date, else the fallback
    (today). Handles the shapes the database actually holds — ISO with a
    time part ("2026-12-03T00:59:15.672Z"), SQLite datetime('now')
    ("2026-12-03 11:40:00") — and refuses the shapes it must never
    emit: "Dec 3, 2026", "03/12/2026", a Unix timestamp number, null,
    an empty string, or an impossible date. Valid inputs pass through
    unchanged. */
export function sitemapLastmod(value: unknown, fallback: string): string {
  const s = typeof value === "string" ? value.slice(0, 10) : "";
  return isRealDateString(s) ? s : fallback;
}

/** Every indexable path, for sitemap.xml. */
export function sitemapEntries(): { path: string; lastmod: string; priority: number }[] {
  const updated = new Date(UPDATED + " UTC");
  const iso = !isNaN(+updated) ? updated.toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  return [
    ...Object.keys(P).map(path => ({ path, lastmod: iso, priority: path === "/" ? 1 : path.split("/").length > 2 ? 0.6 : 0.8 })),
    ...ARTICLES.map(a => ({ path: `/news/${a.slug}`, lastmod: sitemapLastmod(a.date, iso), priority: 0.7 })),
    ...PEOPLE.map(x => ({ path: `/athletes/${x.slug}`, lastmod: athleteLastmod(x, iso), priority: x.featured ? 0.6 : 0.4 })),
  ];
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
  ["/india-medal-history", "/medals"], ["/medal-history", "/medals"], ["/olympic-history", "/medals/olympics"], ["/cwg-history", "/medals/commonwealth"],
  ["/history", "/medals"], ["/asian-games-2026", "/medals/asian-games"], ["/glasgow-2026", "/medals/commonwealth"], ["/cwg-2030", "/games/ahmedabad-2030"],
  ["/tickets", "/games/ahmedabad-2030"], ["/volunteers", "/games/ahmedabad-2030"], ["/venues", "/games/ahmedabad-2030"], ["/city", "/games/ahmedabad-2030"],
  ["/blog", "/news"], ["/updates", "/news"], ["/hall", "/athletes"], ["/hall-of-fame", "/athletes"], ["/credits", "/about/sources"], ["/legal", "/about/legal"], ["/medals-table", "/medals"], ["/la-2028", "/next-major"], ["/road-to-la-2028", "/next-major"], ["/parents", "/pathway"], ["/grassroots", "/sporting-nation"], ["/sponsor", "/sporting-nation/sponsor"], ["/local-stars", "/sporting-nation/stars"], ["/academies", "/facilities"], ["/success-stories", "/stories"], ["/gallery", "/fan-zone"], ["/paralympics", "/para"], ["/para-sport", "/para"], ["/women-in-sport", "/women"], ["/following", "/fan-zone"], ["/standards", "/about/standards"], ["/corrections", "/about/standards"], ["/live", "/match-centre"], ["/asian-para-games", "/para"], ["/fan", "/fan-zone"], ["/quiz", "/fan-zone"], ["/predictions", "/fan-zone"], ["/coaches", "/facilities"], ["/gear", "/adopt-a-ground"], ["/tv", "/watch"], ["/isl", "/leagues"], ["/agent", "/match-centre"], ["/pkl", "/leagues"], ["/games/events", "/events"], ["/sources", "/about/sources"], ["/games/asian-games-2026", "/medals/asian-games"], ["/games/glasgow-2026", "/medals/commonwealth"], ["/games/asian-para-games-2026", "/para"],
  ["/my-momentum", "/fan-zone"], ["/clubs", "/facilities"], ["/golden-moments", "/fan-zone"], ["/medal-story", "/medals"],
  // v1.4.124 batch 2: the old roster slug for Ankush Panghal, retired when
  // he merged onto the site boxer's canonical slug 'ankush'. Served as a
  // 301 by the server (server/static.ts) and as a client-side redirect by
  // App.tsx, both from this table.
  ["/athletes/ankush-panghal", "/athletes/ankush"],
];

/** Primary navigation for crawler-readable HTML. */
export const CRAWL_NAV: Crumb[] = [["Home", "/"], ["News", "/news"], ["Medal history", "/medals"], ["Athletes", "/athletes"], ["Where to watch", "/watch"], ["Leagues", "/leagues"], ["State leaderboards", "/states"], ["Fan zone", "/fan-zone"], ["The People's Verdict", "/polls"], ["Adopt a ground", "/adopt-a-ground"], ["Ahmedabad 2030", "/games/ahmedabad-2030"], ["Road to LA 2028", "/next-major"], ["Next Major", "/next-major"], ["Build a sporting nation", "/sporting-nation"], ["India Sports Vision 2030", "/india-sports-vision-2030"], ["Pathway", "/pathway"], ["Facilities", "/facilities"], ["Para sport", "/para"], ["Women in sport", "/women"], ["FAQ", "/faq"], ["About", "/about"], ["Data Sources", "/about/sources"], ["Privacy policy", "/privacy"], ["Contact", "/contact"]];

export const CANONICAL_ORIGIN = "https://themomentumindia.com";

/** Returns absolute canonical URL locked to https://themomentumindia.com (never window.location.origin) */
export function canonicalUrl(rawPath: string = "/"): string {
  let path = (rawPath.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  path = ALIASES[path] ?? path;
  return path === "/" ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Updates client-side document.title, canonical link, and social meta tags */
export function updateClientSeo(rawPath?: string): Seo {
  const path = rawPath ?? (typeof window !== "undefined" ? window.location.pathname : "/");
  const s = seoFor(path);

  if (typeof document !== "undefined") {
    // 1. Dynamic Title (default on /, otherwise suffix with | The Momentum India)
    document.title = s.title;

    // 2. Canonical URL (locked to https://themomentumindia.com, never window.location.origin)
    const fullCanonical = canonicalUrl(s.path);
    let canonLink = document.querySelector('link[rel="canonical"]');
    if (!canonLink) {
      canonLink = document.createElement("link");
      canonLink.setAttribute("rel", "canonical");
      document.head.appendChild(canonLink);
    }
    canonLink.setAttribute("href", fullCanonical);

    // 3. Open Graph & Twitter URL (never window.location.origin)
    const ogUrlTag = document.querySelector('meta[property="og:url"]');
    if (ogUrlTag) {
      ogUrlTag.setAttribute("content", fullCanonical);
    }
    const twUrlTag = document.querySelector('meta[name="twitter:url"]');
    if (twUrlTag) {
      twUrlTag.setAttribute("content", fullCanonical);
    }

    // 4. Meta Description & Social Titles
    const descTag = document.querySelector('meta[name="description"]');
    if (descTag) descTag.setAttribute("content", s.description);

    const ogTitleTag = document.querySelector('meta[property="og:title"]');
    if (ogTitleTag) ogTitleTag.setAttribute("content", s.title);

    const twTitleTag = document.querySelector('meta[name="twitter:title"]');
    if (twTitleTag) twTitleTag.setAttribute("content", s.title);

    const ogDescTag = document.querySelector('meta[property="og:description"]');
    if (ogDescTag) ogDescTag.setAttribute("content", s.description);

    const twDescTag = document.querySelector('meta[name="twitter:description"]');
    if (twDescTag) twDescTag.setAttribute("content", s.description);
  }

  return s;
}

// Client-side automatic route change listener (browser only)
if (typeof window !== "undefined") {
  const onLocationChange = () => {
    try {
      updateClientSeo(window.location.pathname);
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
