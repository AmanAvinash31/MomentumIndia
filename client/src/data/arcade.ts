import { PEOPLE, personalPhoto, athleteFallbackImg } from "./index";
import { QUIZ_BANK } from "./quiz";
import { getAthleteExtras } from "./athlete-profile-extras";

// The state is the athlete's home or training state. Keep dated achievements
// separate from career totals, which grow as more editions are added.
const hints: Record<string, string[]> = {
  "neeraj-chopra": ["Haryana", "India’s first Olympic champion in athletics", "Tokyo 2020 javelin gold", "90.23 m in Doha in 2025"],
  "pv-sindhu": ["Telangana", "World champion in Basel in 2019", "Rio silver and Tokyo bronze", "Won the 2019 world final 21–7, 21–7"],
  "mirabai-chanu": ["Manipur", "World champion in 2017", "Tokyo silver in the 49 kg class", "202 kg total at Tokyo 2020"],
  "manu-bhaker": ["Haryana", "Youth Olympic champion in 2018", "Paris 2024 individual and mixed team bronze", "Two medals at one Olympics, aged 22"],
  "abhinav-bindra": ["Punjab", "India’s first individual Olympic champion", "Beijing 2008 gold", "700.5 in the 10 m air rifle final"],
  "mary-kom": ["Manipur", "Won the world title in 2002", "Olympic bronze in London", "Six world championship titles"],
  "saina-nehwal": ["Telangana", "Became world number one in 2015", "Bronze at London 2012", "Two Commonwealth singles titles, in 2010 and 2018"],
  "bajrang-punia": ["Haryana", "Asian Games champion in Jakarta", "Tokyo 2020 bronze", "Won the 65 kg bronze bout 8–0"],
  "lovlina-borgohain": ["Assam", "World champion in New Delhi in 2023", "Tokyo welterweight bronze", "Won the 75 kg world final by a 5–2 decision"],
  "vijender-singh": ["Haryana", "India’s first Olympic medallist in this sport", "Beijing 2008 bronze", "Competed at three consecutive Olympics from 2004"],
  "sushil-kumar": ["Delhi", "Won a world championship in 2010", "Beijing bronze and London silver", "Two Olympic medals in the 66 kg category"],
  "p-t-usha": ["Kerala", "Reached an Olympic final in Los Angeles", "Four golds at the 1986 Asian Games", "Missed the 400 m hurdles podium by 0.01 seconds"],
  "gagan-narang": ["Telangana", "Competed at the Athens Olympics", "London 2012 bronze", "Four golds at the 2010 Commonwealth Games"],
  "yogeshwar-dutt": ["Haryana", "Asian Games champion in Incheon", "London 2012 bronze", "Won Olympic bronze in the 60 kg freestyle category"],
};

export const mysteryPool = Object.entries(hints).flatMap(([slug, [state, ...rest]]) => {
  const p = PEOPLE.find((x) => x.slug === slug);
  return p ? [{ slug, name: p.name, clues: [p.sport.split(",")[0], getAthleteExtras(slug)?.state || state, ...rest] }] : [];
});
export const mysteryFor = (date: string) => mysteryPool[Math.floor(Date.parse(date) / 86400000) % mysteryPool.length];
export const cleanName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export type Stat = {
  slug?: string;
  name: string;
  sport?: string;
  value: number;
  unit?: string;
  photo: string | null;
};

const stats = (sport: string, unit: string, rows: [string, string, number][]): Stat[] =>
  rows.map(([slug, name, value]) => ({
    slug,
    name,
    sport,
    value,
    unit,
    photo: personalPhoto(slug) ?? athleteFallbackImg(slug, sport),
  }));

const medallists = PEOPLE.filter((p) => !p.isTeam && p.career.some((c) => c.medal) && personalPhoto(p.slug)).slice(0, 40);
const goldMedallists = PEOPLE.filter((p) => !p.isTeam && p.career.filter((c) => c.medal === "G").length > 0 && personalPhoto(p.slug)).slice(0, 35);
const multiGamesStars = PEOPLE.filter((p) => {
  if (p.isTeam || !personalPhoto(p.slug)) return false;
  const editions = new Set(p.career.map((c) => `${c.games}-${c.year}`)).size;
  return editions >= 2;
}).slice(0, 35);

// Fixed snapshots let both cards refer to the same competition, unit and date.
export const comparisons: { metric: string; rows: Stat[] }[] = [
  {
    metric: "Medals in our career archive",
    rows: medallists.map((p) => ({
      slug: p.slug,
      name: p.name,
      sport: p.sport.split(",")[0].trim(),
      value: p.career.filter((c) => c.medal).length,
      unit: "medals",
      photo: personalPhoto(p.slug),
    })),
  },
  {
    metric: "Gold medals in our career archive",
    rows: goldMedallists.map((p) => ({
      slug: p.slug,
      name: p.name,
      sport: p.sport.split(",")[0].trim(),
      value: p.career.filter((c) => c.medal === "G").length,
      unit: "golds",
      photo: personalPhoto(p.slug),
    })),
  },
  {
    metric: "Major Games editions competed",
    rows: multiGamesStars.map((p) => ({
      slug: p.slug,
      name: p.name,
      sport: p.sport.split(",")[0].trim(),
      value: new Set(p.career.map((c) => `${c.games}-${c.year}`)).size,
      unit: "editions",
      photo: personalPhoto(p.slug),
    })),
  },
  {
    metric: "FIDE standard rating · July 2026",
    rows: stats("Chess", "Elo", [
      ["arjun-erigaisi", "Arjun Erigaisi", 2757],
      ["rameshbabu-praggnanandhaa", "R Praggnanandhaa", 2750],
      ["viswanathan-anand", "Viswanathan Anand", 2739],
    ]),
  },
  {
    metric: "Men’s ODI career caps",
    rows: stats("Cricket", "ODIs", [
      ["sachin-tendulkar", "Sachin Tendulkar", 463],
      ["sourav-ganguly", "Sourav Ganguly", 311],
      ["virender-sehwag", "Virender Sehwag", 251],
    ]),
  },
  {
    metric: "Javelin personal best in metres · Sep 2025",
    rows: stats("Athletics", "m", [
      ["neeraj-chopra", "Neeraj Chopra", 90.23],
      ["kishore-jena", "Kishore Jena", 87.54],
      ["sachin-yadav", "Sachin Yadav", 86.27],
    ]),
  },
];

const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

export function showdown(last = "") {
  const pool = comparisons.filter((c) => c.metric !== last && new Set(c.rows.map((r) => r.value)).size >= 2);
  const { metric, rows } = pick(pool.length ? pool : comparisons);
  const a = pick(rows);
  const others = rows.filter((r) => r.value !== a.value);
  const b = pick(others.length ? others : rows.filter((r) => r.name !== a.name));
  return { metric, a, b };
}

export interface BlindRankAthlete {
  slug: string;
  name: string;
  sport: string;
  honour: string;
  photo: string;
  pack: "olympic" | "cricket_chess" | "icons";
}

export const BLIND_RANK_POOL: BlindRankAthlete[] = [
  { slug: "neeraj-chopra", name: "Neeraj Chopra", sport: "Athletics", honour: "Olympic Gold & Silver · World Champion", photo: "/img/real-neeraj-chopra.webp", pack: "olympic" },
  { slug: "pv-sindhu", name: "PV Sindhu", sport: "Badminton", honour: "2× Olympic Medallist · World Champion", photo: "/img/real-pv-sindhu.webp", pack: "olympic" },
  { slug: "abhinav-bindra", name: "Abhinav Bindra", sport: "Shooting", honour: "India’s 1st Individual Olympic Gold", photo: "/img/real-abhinav-bindra.webp", pack: "olympic" },
  { slug: "manu-bhaker", name: "Manu Bhaker", sport: "Shooting", honour: "Double Paris 2024 Olympic Medallist", photo: "/img/real-manu-bhaker.webp", pack: "olympic" },
  { slug: "mary-kom", name: "Mary Kom", sport: "Boxing", honour: "6× World Champion · Olympic Bronze", photo: "/img/real-mary-kom.webp", pack: "olympic" },
  { slug: "mirabai-chanu", name: "Mirabai Chanu", sport: "Weightlifting", honour: "Tokyo Olympic Silver · World Champion", photo: "/img/real-mirabai-chanu.webp", pack: "olympic" },
  { slug: "p-t-usha", name: "P. T. Usha", sport: "Athletics", honour: "4× Asian Games Gold · IOA President", photo: "/img/real-p-t-usha.webp", pack: "icons" },
  { slug: "milkha-singh", name: "Milkha Singh", sport: "Athletics", honour: "The Flying Sikh · CWG Champion", photo: "/img/real-milkha-singh.webp", pack: "icons" },
  { slug: "saina-nehwal", name: "Saina Nehwal", sport: "Badminton", honour: "World No. 1 · London 2012 Bronze", photo: "/img/real-saina-nehwal.webp", pack: "olympic" },
  { slug: "lovlina-borgohain", name: "Lovlina Borgohain", sport: "Boxing", honour: "Olympic Bronze · World Champion", photo: "/img/real-lovlina-borgohain.webp", pack: "olympic" },
  { slug: "karnam-malleswari", name: "Karnam Malleswari", sport: "Weightlifting", honour: "1st Indian Woman Olympic Medallist", photo: "/img/real-karnam-malleswari.webp", pack: "icons" },
  { slug: "leander-paes", name: "Leander Paes", sport: "Tennis", honour: "18× Grand Slam Winner · Olympic Bronze", photo: "/img/real-leander-paes.webp", pack: "icons" },
  { slug: "sheetal-devi", name: "Sheetal Devi", sport: "Para Archery", honour: "Paralympic Bronze · 2× Asian Para Gold", photo: "/img/real-sheetal-devi.webp", pack: "olympic" },
  { slug: "sumit-antil", name: "Sumit Antil", sport: "Para Athletics", honour: "2× Paralympic Gold · World Record", photo: "/img/real-sumit-antil.webp", pack: "olympic" },
  { slug: "avani-lekhara", name: "Avani Lekhara", sport: "Para Shooting", honour: "2× Paralympic Gold Medallist", photo: "/img/real-avani-lekhara.webp", pack: "olympic" },
  { slug: "harmanpreet-singh", name: "Harmanpreet Singh", sport: "Hockey", honour: "2× Olympic Bronze · India Captain", photo: "/img/real-harmanpreet-singh.webp", pack: "olympic" },
  { slug: "sachin-tendulkar", name: "Sachin Tendulkar", sport: "Cricket", honour: "100 International Centuries · WC Winner", photo: "/img/real-sachin-tendulkar.webp", pack: "cricket_chess" },
  { slug: "ms-dhoni", name: "MS Dhoni", sport: "Cricket", honour: "3× ICC Trophy Winning Captain", photo: "/img/real-ms-dhoni.webp", pack: "cricket_chess" },
  { slug: "virat-kohli", name: "Virat Kohli", sport: "Cricket", honour: "50+ ODI Centuries · World Champion", photo: "/img/real-virat-kohli.webp", pack: "cricket_chess" },
  { slug: "kapil-dev", name: "Kapil Dev", sport: "Cricket", honour: "1983 World Cup Winning Captain", photo: "/img/real-kapil-dev.webp", pack: "icons" },
  { slug: "rohit-sharma", name: "Rohit Sharma", sport: "Cricket", honour: "2024 T20 WC Captain · 3 ODI Double Tons", photo: "/img/real-rohit-sharma.webp", pack: "cricket_chess" },
  { slug: "smriti-mandhana", name: "Smriti Mandhana", sport: "Cricket", honour: "ICC Cricketer of the Year · Opener", photo: "/img/real-smriti-mandhana.webp", pack: "cricket_chess" },
  { slug: "viswanathan-anand", name: "Viswanathan Anand", sport: "Chess", honour: "5× World Chess Champion · India’s 1st GM", photo: "/img/real-viswanathan-anand.webp", pack: "cricket_chess" },
  { slug: "gukesh-d", name: "D Gukesh", sport: "Chess", honour: "Youngest World Chess Champion", photo: "/img/real-gukesh-d.webp", pack: "cricket_chess" },
  { slug: "rameshbabu-praggnanandhaa", name: "R Praggnanandhaa", sport: "Chess", honour: "Chess Olympiad Gold · World Cup Finalist", photo: "/img/real-rameshbabu-praggnanandhaa.webp", pack: "cricket_chess" },
  { slug: "arjun-erigaisi", name: "Arjun Erigaisi", sport: "Chess", honour: "2800+ Peak Rating · Olympiad Gold", photo: "/img/real-arjun-erigaisi.webp", pack: "cricket_chess" },
  { slug: "koneru-humpy", name: "Koneru Humpy", sport: "Chess", honour: "2× World Rapid Chess Champion", photo: "/img/real-koneru-humpy.webp", pack: "cricket_chess" },
  { slug: "sunil-chhetri", name: "Sunil Chhetri", sport: "Football", honour: "India’s All-Time Top Scorer (94 Goals)", photo: "/img/real-sunil-chhetri.webp", pack: "icons" },
  { slug: "pankaj-advani", name: "Pankaj Advani", sport: "Cue Sports", honour: "27+ World Billiards & Snooker Titles", photo: "/img/real-pankaj-advani.webp", pack: "icons" },
  { slug: "lakshya-sen", name: "Lakshya Sen", sport: "Badminton", honour: "Thomas Cup Champion · CWG Gold", photo: "/img/real-lakshya-sen.webp", pack: "olympic" },
];

export type BlindRankPack = "all" | "olympic" | "cricket_chess" | "icons";

export function dealBlindRankFive(pack: BlindRankPack = "all"): BlindRankAthlete[] {
  const filtered = pack === "all" ? BLIND_RANK_POOL : BLIND_RANK_POOL.filter((a) => a.pack === pack);
  const pool = [...(filtered.length >= 5 ? filtered : BLIND_RANK_POOL)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 5);
}

export function blitzDeck() {
  const footballQs = [
    { sport: "Football", q: "Who scored twice against Kenya on his 100th India appearance in 2018?", options: ["Sunil Chhetri", "Bhaichung Bhutia", "Gurpreet Singh Sandhu", "Sandesh Jhingan"], answer: "Sunil Chhetri" },
    { sport: "Football", q: "Which team faced India in Sunil Chhetri’s 151st international?", options: ["Kuwait", "Kenya", "Qatar", "Oman"], answer: "Kuwait" },
    { sport: "Football", q: "Which player has kept goal for the Indian men’s team?", options: ["Gurpreet Singh Sandhu", "Sunil Chhetri", "Bhaichung Bhutia", "Jeje Lalpekhlua"], answer: "Gurpreet Singh Sandhu" },
  ];
  const questions = [...QUIZ_BANK, ...footballQs];
  const sports = [...new Set(questions.map((q) => q.sport))];
  function shuffle<T>(rows: T[]) {
    for (let i = rows.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rows[i], rows[j]] = [rows[j], rows[i]];
    }
    return rows;
  }
  const first = shuffle([...sports]).map((s) => pick(questions.filter((q) => q.sport === s)));
  return [...first, ...shuffle(questions.filter((q) => !first.includes(q)))].map((q) => ({ ...q, options: shuffle([...q.options]) }));
}

export const combo = (n: number) => (n >= 8 ? 5 : n >= 5 ? 3 : n >= 3 ? 2 : 1);
export const ranks = ["Rookie", "District", "State", "National", "Olympian"];
export const rankThresholds = [0, 100, 400, 1000, 2500] as const;
export const rankFor = (xp: number) => ranks[[100, 400, 1000, 2500].filter((n) => xp >= n).length];
export function rankProgress(xp: number) {
  const idx = [100, 400, 1000, 2500].filter((n) => xp >= n).length;
  const currentRank = ranks[idx];
  const nextRank = ranks[idx + 1] ?? null;
  const floor = rankThresholds[idx];
  const ceiling = rankThresholds[idx + 1] ?? rankThresholds[idx];
  const pct = nextRank ? Math.max(0, Math.min(100, Math.round(((xp - floor) / (ceiling - floor)) * 100))) : 100;
  return { idx, currentRank, nextRank, floor, ceiling, pct, xpToNext: nextRank ? Math.max(0, ceiling - xp) : 0 };
}

export interface ArcadeAthleteOption {
  slug: string;
  name: string;
  sport: string;
  photo: string | null;
  searchText: string;
}

const ATHLETE_DISPLAY_ALIASES: Record<string, { display?: string; aliases: string[] }> = {
  "rameshbabu-praggnanandhaa": { display: "R Praggnanandhaa", aliases: ["Pragg", "Praggnanandhaa", "Rameshbabu Praggnanandhaa"] },
  "pv-sindhu": { display: "PV Sindhu", aliases: ["P V Sindhu", "Pusarla Venkata Sindhu", "Sindhu"] },
  "pusarla-venkata-sindhu": { display: "PV Sindhu", aliases: ["P V Sindhu", "Pusarla Venkata Sindhu", "Sindhu"] },
  "gukesh-d": { display: "D Gukesh", aliases: ["Gukesh D", "Gukesh Dommaraju", "Gukesh"] },
  "neeraj-chopra": { aliases: ["Neeraj Chopra", "Javelin"] },
  "pt-usha": { aliases: ["P T Usha", "PT Usha"] },
  "p-t-usha": { aliases: ["P T Usha", "PT Usha"] },
};

export function buildArcadeAthleteOptions(
  roster: { slug: string; name: string; sport: string; photo?: string | null; isTeam?: boolean; site_slug?: string | null }[] = [],
): ArcadeAthleteOption[] {
  const byClean = new Map<string, ArcadeAthleteOption>();
  const add = (slug: string, name: string, sport: string, photo: string | null) => {
    if (!slug || !name) return;
    const aliasCfg = ATHLETE_DISPLAY_ALIASES[slug];
    const displayName = aliasCfg?.display ?? name;
    const key = cleanName(displayName);
    if (!key) return;
    const terms = [displayName, name, sport, ...(aliasCfg?.aliases ?? [])].join(" ").toLowerCase();
    const existing = byClean.get(key);
    if (!existing) {
      byClean.set(key, { slug, name: displayName, sport: sport || "Athlete", photo, searchText: terms });
    } else if (!existing.photo && photo) {
      byClean.set(key, { ...existing, photo, searchText: `${existing.searchText} ${terms}` });
    }
  };

  for (const m of mysteryPool) {
    const p = PEOPLE.find((x) => x.slug === m.slug);
    add(m.slug, m.name, p?.sport || m.clues[0] || "Athlete", personalPhoto(m.slug));
  }
  for (const p of PEOPLE) {
    if (p.isTeam) continue;
    add(p.slug, p.name, p.sport, personalPhoto(p.slug));
  }
  for (const r of roster) {
    if (r.isTeam) continue;
    const slug = r.site_slug || r.slug;
    add(slug, r.name, r.sport, r.photo ?? personalPhoto(slug));
  }
  return [...byClean.values()];
}

export function searchArcadeAthletes(options: ArcadeAthleteOption[], query: string, limit = 8): ArcadeAthleteOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const qClean = cleanName(q);
  const scored: { item: ArcadeAthleteOption; score: number }[] = [];
  for (const item of options) {
    const nameLower = item.name.toLowerCase();
    const words = nameLower.split(/[\s.-]+/);
    let score = 0;
    if (nameLower === q || cleanName(item.name) === qClean) score = 100;
    else if (nameLower.startsWith(q)) score = 80;
    else if (words.some((w) => w.startsWith(q))) score = 65;
    else if (item.searchText.includes(q)) score = 45;
    else if (qClean.length >= 2 && cleanName(item.searchText).includes(qClean)) score = 30;
    if (score > 0) {
      if (item.photo) score += 5;
      scored.push({ item, score });
    }
  }
  scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  return scored.slice(0, limit).map((x) => x.item);
}
