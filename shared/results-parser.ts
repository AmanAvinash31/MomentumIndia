import { decodeHtmlEntities } from "./article-guards";

/** Pure Worker-safe sports result & headline parser (no Node-only imports). */

export function normalizeHeadlineKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
}

export function cleanRssSummary(raw?: string | null): string {
  if (!raw) return "";
  return decodeHtmlEntities(String(raw))
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isOffTopicSportsGossip(text: string): boolean {
  return /\b(wwe|wrestlemania|smackdown|monday night raw|aew|nxt|cody rhodes|sami zayn|chelsea green|blake monroe|bigg boss|big boss|reality show|reality tv|twitch|influencer|kaun banega|kbc contestant)\b/i.test(text);
}

export function isMixedSportResultHeadline(headline: string): boolean {
  const h = headline.toLowerCase();
  const cricket = /\b(batter|batsman|batswoman|batsmen|wicket|wickets|innings|batting|bowling|bowler|bowlers|t20|odi|test match|follow-on|declaration|not out|super over|powerplay)\b/.test(h);
  if (!cricket) return false;
  return /\b(football|friendly|isl|i-league|saff|fifa|premier league|la liga|serie a|bundesliga|champions league|europa league|fa cup|durand cup|aiff|blue tigers)\b/.test(h);
}

export function hasIndiaSportsRelevance(text: string): boolean {
  return (
    /\b(india|indians?|bcci|isl|pkl|iwl|ifl|aiff|sai|ttfi|bai|afi|nrai|wfi|pci|khelo india|kiyg|national games|ranji|vijay hazare|duleep|santosh trophy|national championship|inter-state|delhi|mumbai|bengaluru|kolkata|chennai|hyderabad|telangana|maharashtra|haryana|punjab|karnataka|odisha|jharkhand|tamil nadu|kerala)\b/i.test(text) ||
    /\b(harmanpreet|chhetri|neeraj|manu bhaker|satwik|chirag|lovlina|mirabai|aman sehrawat|sheetal devi|nataraj|shubhankar|nagal|bopanna|manika|sharath|lakshya|prannoy|srikanth|deepika kumari|nikhat|vinesh|antim|avinash sable|mandhana|rohit|kohli|bumrah|shubman gill|minakshi|jaismine|aditi hegde)\b/i.test(text)
  );
}

export function isPreviewOrNonResultHeadline(text: string): boolean {
  if (/\b(predict(s|ion|ions|ed)?|preview(s|ed)?|playing xi|playing 11|dream11|fantasy|lineups?|injur(y|ies)|ahead of|can ind\b|will .* play|to lead|possible|probably|schedule|how to watch|where to watch|live stream(ing)?|pitch report|auction|offer from|banning|weaponisation|advice to|felicitat(es?|ed|ing)|feted|lauds?|honours?|cash award|cash reward|warship|cargo|freight|match-fixing|doping ban|handed suspension)\b/i.test(text)) {
    return true;
  }
  return false;
}

export function extractLiteralResultScore(text: string): string | null {
  if (!text) return null;

  const marginMatch =
    text.match(/\b(?:won|win|wins|beat|beats|defeats?)\s+(?:[A-Za-z\s]{1,25}\s+)?by\s+\d+\s+(?:wickets?|wkts?|runs?|goals?|points?|pts?|sets?)\b/i) ||
    text.match(/\bby\s+\d+\s+(?:wickets?|wkts?|runs?|goals?|points?|pts?|sets?)\b/i);
  if (marginMatch) return marginMatch[0].trim();

  const cricketScore =
    text.match(/\b\d{1,3}\/\d{1,2}(?:\s*\(\d+(?:\.\d+)?\s*(?:ov|overs)\))?\b/i) ||
    text.match(/\b\d{1,3}\s+for\s+\d{1,2}\b/i);
  if (cricketScore) {
    const idx = text.indexOf(cricketScore[0]);
    const after = text.slice(idx + cricketScore[0].length, idx + cricketScore[0].length + 15);
    const before = text.slice(Math.max(0, idx - 15), idx);
    if (!/^\s*(?:stars?|ratings?|reviews?|pts?|points?)/i.test(after) && !/(?:rated|rating|give|gave)\s*$/i.test(before)) {
      return cricketScore[0].trim();
    }
  }

  if (/\d+-\d+\s*,\s*\d+-\d+/.test(text)) return null;

  const singleScoreMatch = text.match(/(?<!\d)(?:[1-9]\d?)\s*-\s*(?:[1-9]\d?|\d)(?!\d)/g);
  if (singleScoreMatch) {
    for (const m of singleScoreMatch) {
      const idx = text.indexOf(m);
      const after = text.slice(idx + m.length, idx + m.length + 15);
      const before = text.slice(Math.max(0, idx - 15), idx);
      if (/-(?:year|yr|month|day|old)/i.test(after) || /^\s*(?:year|yr|season|oct|nov|dec|jan|feb|mar|apr|may|jun|jul|aug|sep)/i.test(after)) continue;
      if (/(?:season|fy|year|u|under|age|aged)\s*$/i.test(before)) continue;
      const [left, right] = m.split("-").map((s) => parseInt(s.trim(), 10));
      if (left >= 1900 || right >= 1900) continue;
      if (Math.abs(right - left) === 1 && left >= 20 && left <= 30 && /(?:isl|pkl|league|season|edition)/i.test(before + after)) continue;
      return m.trim();
    }
  }

  const distanceMatch = text.match(/\b\d{1,2}\.\d{2}\s*m(?:eters)?\b/i);
  if (distanceMatch) return distanceMatch[0].trim();

  const pointsMatch = text.match(/\b\d{2,3}(?:\.\d)?\s*(?:points|pts|\/\s*150)\b/i);
  if (pointsMatch) return pointsMatch[0].trim();

  return null;
}

const SPORT_MATCH_RULES: readonly { pattern: RegExp; sport: string }[] = [
  { pattern: /\b(cricket|ranji|vijay hazare|duleep|ipl|wpl|bcci|t20|t20i|odi|test match|wicket|runs|innings|mandhana|kohli|rohit|bumrah|shubman gill|sri lanka|south africa)\b/i, sport: "Cricket" },
  { pattern: /\b(football|isl|iwl|ifl|aiff|durand|santosh|mohun bagan|east bengal|gokulam|indian women'?s league|chhetri|soccer)\b/i, sport: "Football" },
  { pattern: /\b(hockey|hil|fih|jharkhand.*odisha|odisha.*hockey|sreejesh|harmanpreet singh)\b/i, sport: "Hockey" },
  { pattern: /\b(badminton|bwf|sindhu|lakshya|satwik|chirag|shuttler|india open|world tour finals)\b/i, sport: "Badminton" },
  { pattern: /\b(shoot(ing)?|nrai|issf|rifle|pistol|trap|skeet|manu bhaker)\b/i, sport: "Shooting" },
  { pattern: /\b(athletics|high jump|long jump|shot put|javelin|neeraj|marathon|sprint|meet record|100m|400m|1000m|1500m|afi)\b/i, sport: "Athletics" },
  { pattern: /\b(chess|fide|gukesh|praggnanandhaa|koneru|sindarov|grandmaster|aicf)\b/i, sport: "Chess" },
  { pattern: /\b(wrestl|freestyle|greco-roman|vinesh|bajrang|aman sehrawat)\b/i, sport: "Wrestling" },
  { pattern: /\b(box(ing|ers)|nikhat|jaismine|minakshi|lovlina|amit panghal)\b/i, sport: "Boxing" },
  { pattern: /\b(kabaddi|pkl|pro kabaddi)\b/i, sport: "Kabaddi" },
  { pattern: /\b(table tennis|ittf|manika batra|sharath kamal)\b/i, sport: "Table Tennis" },
  { pattern: /\b(archery|recurve|compound|deepika kumari|sheetal devi)\b/i, sport: "Archery" },
  { pattern: /\b(fenc(ing|ers)|epee|sabre|foil)\b/i, sport: "Fencing" },
  { pattern: /\b(tennis|atp|wta|davis cup|bopanna|sumit nagal|world tennis league)\b/i, sport: "Tennis" },
  { pattern: /\b(swim(ming)?|aquatics|freestyle|backstroke|breaststroke|butterfly|medley|aditi hegde|saanvi)\b/i, sport: "Swimming" },
  { pattern: /\b(volleyball|pvl|prime volleyball|meteors|guardians)\b/i, sport: "Volleyball" },
  { pattern: /\b(basketball)\b/i, sport: "Basketball" },
  { pattern: /\b(weightlift|snatch|clean and jerk|mirabai)\b/i, sport: "Weightlifting" },
  { pattern: /\b(cycling|keirin|velodrome|track asia)\b/i, sport: "Cycling" },
  { pattern: /\b(squash|psa|saurav ghosal|anahat|velavan)\b/i, sport: "Squash" },
  { pattern: /\b(rowing|scull|coxless)\b/i, sport: "Rowing" },
  { pattern: /\b(judo)\b/i, sport: "Judo" },
  { pattern: /\b(golf)\b/i, sport: "Golf" },
  { pattern: /\b(khelo india|kiyg|national games|asian games|commonwealth|olympic)\b/i, sport: "Multi-sport" },
];

export function classifyResultSportName(headline: string, summary = "", fallbackSport = ""): string | null {
  const full = `${headline} ${summary}`.toLowerCase();
  if (isOffTopicSportsGossip(full) || isMixedSportResultHeadline(headline)) return null;
  // Drop foreign club leagues unless India/Indian athlete is explicitly mentioned.
  if (
    /\b(premier league|la liga|serie a|bundesliga|champions league|uefa|nba|wnba|nfl|big bash|liverpool|tottenham|chelsea|arsenal|manchester city|hull city|real madrid|barcelona)\b/i.test(full) &&
    !/\b(india|indian|bcci|isl|aiff|i-league|iwl|ifl)\b/i.test(full)
  ) {
    return null;
  }
  for (const rule of SPORT_MATCH_RULES) {
    if (rule.pattern.test(full)) return rule.sport;
  }
  return fallbackSport || null;
}

export function hasOutcomeSignal(headline: string): boolean {
  return /\b(won|wins?|beat|beats|defeat(ed|s)?|clinch(ed|es)?|medals?|medall?ist|gold|silver|bronze|champion(s|ship)?|title|semi-finals?|finals?|lost|loses?|loss|draw(s|n)?|drew|triumph(ed|s)?|crowned|edge|rout(ed)?|meet records?|stun(s|ned)?|clean sweep)\b/i.test(headline);
}
