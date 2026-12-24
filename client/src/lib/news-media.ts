import { ATHLETE_PHOTOS, PEOPLE } from "@/data";

/** Cultural/ceremony/generic placeholder images purged from automatic event and news mapping. */
export const PURGED_FALLBACK_IMAGES = new Set<string>([
  "/img/stadium.webp",
  "/img/crowd.webp",
  "/img/celebration.webp",
  "/img/youth-training.webp",
  "/img/academy.webp",
  "/img/multi-sport.webp",
  "/img/multi-sport-2.webp",
  "/img/multi-sport-3.webp",
  "/img/multi-sport-para.webp",
  "/img/multi-sport-school.webp",
  "/img/para-sports.webp",
  "/img/gatka.webp",
  "/img/gilli-danda.webp",
  "/img/indigenous-games.webp",
  "/img/yoga.webp",
  "/img/bridge.webp",
  "/img/bodybuilding.webp",
]);

/** Curated, hand-verified real sports action photography allowlist by sport. */
export const VERIFIED_SPORT_PHOTOS: Record<string, string> = {
  archery: "/img/archery.webp",
  shooting: "/img/shooting.webp",
  football: "/img/football.webp",
  cricket: "/img/cricket.webp",
  badminton: "/img/badminton-rally.webp",
  athletics: "/img/relay.webp",
  "track and field": "/img/relay.webp",
  kabaddi: "/img/kabaddi-asian-games-2006.webp",
  wrestling: "/img/wrestling.webp",
  chess: "/img/chess-olympiad-2026.webp",
  hockey: "/img/hockey.webp",
  "field hockey": "/img/hockey.webp",
  "ice hockey": "/img/ice-hockey.webp",
  swimming: "/img/swimming-warrior-games-2017.webp",
  aquatics: "/img/swimming-warrior-games-2017.webp",
  running: "/img/marathon-austin-2019.webp",
  marathon: "/img/marathon-austin-2019.webp",
  "table tennis": "/img/table-tennis.webp",
  boxing: "/img/boxing.webp",
  weightlifting: "/img/weightlifting.webp",
  powerlifting: "/img/powerlifting.webp",
  cycling: "/img/cycling-mtb-alpine.webp",
  squash: "/img/squash.webp",
  tennis: "/img/tennis-montevideo-2021.webp",
  basketball: "/img/basketball.webp",
  volleyball: "/img/volleyball.webp",
  handball: "/img/handball.webp",
  rowing: "/img/rowing.webp",
  canoeing: "/img/canoeing.webp",
  judo: "/img/judo.webp",
  rugby: "/img/rugby.webp",
  taekwondo: "/img/taekwondo.webp",
  fencing: "/img/fencing.webp",
  golf: "/img/golf-mcilroy-players-2014.webp",
  triathlon: "/img/triathlon-challenge-taiwan-2013.webp",
  gymnastics: "/img/gymnastics.webp",
  "para athletics": "/img/para-athletics.webp",
  "para swimming": "/img/para-swimming.webp",
  sailing: "/img/sailing.webp",
  surfing: "/img/surfing.webp",
  snooker: "/img/snooker-table-start.webp",
  "billiards and snooker": "/img/snooker-table-start.webp",
  motorsport: "/img/motorsport.webp",
  esports: "/img/esports.webp",
  polo: "/img/polo.webp",
  "sport climbing": "/img/sport-climbing.webp",
  "sepak takraw": "/img/sepak-takraw.webp",
  pickleball: "/img/pickleball.webp",
  "kho kho": "/img/kho-kho.webp",
  karate: "/img/karate.webp",
  wushu: "/img/wushu.webp",
};

const SPECIAL_NEWS_ATHLETE_PHOTOS: [string, string, string][] = [
  ["vinesh phogat", "Vinesh Phogat", "/img/real-vinesh-phogat.webp"],
  ["neeraj chopra", "Neeraj Chopra", "/img/real-neeraj-chopra.webp"],
  ["manu bhaker", "Manu Bhaker", "/img/real-manu-bhaker.webp"],
  ["pv sindhu", "PV Sindhu", "/img/real-pv-sindhu.webp"],
  ["p.v. sindhu", "PV Sindhu", "/img/real-pv-sindhu.webp"],
  ["p v sindhu", "PV Sindhu", "/img/real-pv-sindhu.webp"],
  ["mirabai chanu", "Mirabai Chanu", "/img/real-mirabai-chanu.webp"],
  ["lakshya sen", "Lakshya Sen", "/img/lakshya-sen.webp"],
  ["bajrang punia", "Bajrang Punia", "/img/real-bajrang-punia.webp"],
  ["lovlina borgohain", "Lovlina Borgohain", "/img/real-lovlina-borgohain.webp"],
  ["sheetal devi", "Sheetal Devi", "/img/real-sheetal-devi.webp"],
  ["sumit antil", "Sumit Antil", "/img/real-sumit-antil.webp"],
  ["pramod bhagat", "Pramod Bhagat", "/img/real-pramod-bhagat.webp"],
  ["aman sehrawat", "Aman Sehrawat", "/img/real-aman-sehrawat.webp"],
  ["abhay singh", "Abhay Singh", "/img/real-abhay-singh.webp"],
  ["abhinav bindra", "Abhinav Bindra", "/img/real-abhinav-bindra.webp"],
  ["gagan narang", "Gagan Narang", "/img/real-gagan-narang.webp"],
  ["pt usha", "P. T. Usha", "/img/real-p-t-usha.webp"],
  ["p. t. usha", "P. T. Usha", "/img/real-p-t-usha.webp"],
  ["ms dhoni", "MS Dhoni", "/img/dhoni-batting.webp"],
  ["satwik", "Satwiksairaj Rankireddy & Chirag Shetty", "/img/badminton-rally.webp"],
  ["chirag shetty", "Satwiksairaj Rankireddy & Chirag Shetty", "/img/badminton-rally.webp"],
  ["aditi ashok", "Aditi Ashok", "/img/real-aditi-ashok.webp"],
  ["nikhat zareen", "Nikhat Zareen", "/img/real-nikhat-zareen.webp"],
  ["swapnil kusale", "Swapnil Kusale", "/img/real-swapnil-kusale.webp"],
  ["sarabjot singh", "Sarabjot Singh", "/img/real-sarabjot-singh.webp"],
  ["jyothi surekha", "Jyothi Surekha Vennam", "/img/real-jyothi-surekha-vennam.webp"],
  ["elavenil valarivan", "Elavenil Valarivan", "/img/real-elavenil-valarivan.webp"],
  ["esha singh", "Esha Singh", "/img/real-esha-singh.webp"],
  ["manika batra", "Manika Batra", "/img/real-manika-batra.webp"],
  ["d gukesh", "D Gukesh", "/img/real-d-gukesh.webp"],
  ["gukesh dommaraju", "D Gukesh", "/img/real-d-gukesh.webp"],
  ["praggnanandhaa", "R Praggnanandhaa", "/img/real-r-praggnanandhaa.webp"],
  ["avinash sable", "Avinash Sable", "/img/real-avinash-sable.webp"],
  ["harmanpreet singh", "Harmanpreet Singh", "/img/real-harmanpreet-singh.webp"],
  ["p r sreejesh", "PR Sreejesh", "/img/real-pr-sreejesh.webp"],
  ["sania mirza", "Sania Mirza", "/img/real-sania-mirza.webp"],
  ["saina nehwal", "Saina Nehwal", "/img/real-saina-nehwal.webp"],
  ["deepika kumari", "Deepika Kumari", "/img/real-deepika-kumari.webp"],
  ["antim panghal", "Antim Panghal", "/img/real-antim.webp"],
  ["dhiraj bommadevara", "Dhiraj Bommadevara", "/img/real-dhiraj-bommadevara.webp"],
  ["ankita bhakat", "Ankita Bhakat", "/img/real-ankita-bhakat.webp"],
];

const EXTRA_PEOPLE_MATCHERS: { lower: string; name: string; photo: string }[] = (() => {
  const out: { lower: string; name: string; photo: string }[] = [];
  const seen = new Set<string>();
  for (const [key, name, photo] of SPECIAL_NEWS_ATHLETE_PHOTOS) {
    if (photo.startsWith("/img/") && !PURGED_FALLBACK_IMAGES.has(photo)) {
      out.push({ lower: key, name, photo });
      seen.add(key);
    }
  }
  for (const p of PEOPLE) {
    if (p.isTeam) continue;
    const photo = ATHLETE_PHOTOS[p.slug];
    if (!photo) continue;
    const lower = p.name.toLowerCase().trim();
    if (lower.length < 7 || !lower.includes(" ") || seen.has(lower)) continue;
    out.push({ lower, name: p.name, photo });
    seen.add(lower);
  }
  return out.sort((a, b) => b.lower.length - a.lower.length);
})();

export function matchAthletePhotoInText(text: string): { name: string; photo: string } | null {
  const norm = text.toLowerCase().replace(/[-_]+/g, " ");
  for (const m of EXTRA_PEOPLE_MATCHERS) {
    if (norm.includes(m.lower)) return { name: m.name, photo: m.photo };
  }
  return null;
}

export function isGovernanceOrLegalStory(text: string): boolean {
  return /\b(high court|supreme court|delhi high court|court|wfi|suspension|suspended|ban|banned|appeal|bcci|ioa|sai|aiff|tribunal|petition|stay order|governance|committee|inquiry|probe|doping|nada|wada|election|ad-hoc|ethics|verdict|notice|interim)\b/i.test(
    text,
  );
}

export function inferNewsSport(text: string, explicitSport?: string | null): string | null {
  const sp = (explicitSport ?? "").trim();
  if (sp && !/^(india sport|multi-sport|general|news)$/i.test(sp)) return sp;
  const t = text.toLowerCase().replace(/[-_]+/g, " ");
  if (/\bwfi\b|wrestl|phogat|panghal|sehrawat|punia/.test(t)) return "Wrestling";
  if (/\bbwf\b|badminton|sindhu|lakshya|satwik|chirag|srikanth|prannoy|saina/.test(t)) return "Badminton";
  if (/\bissf\b|\bnrai\b|shoot|rifle|pistol|shotgun|trap|skeet|bhaker|kusale|sarabjot/.test(t)) return "Shooting";
  if (/\baiff\b|\biwl\b|\bisl\b|\bsaff\b|football|santosh trophy|soccer/.test(t)) return "Football";
  if (/\bbcci\b|\bipl\b|\bwpl\b|cricket|ranji|mushtaq|test match|t20|odi|dhoni|kohli|rohit|bumrah/.test(t)) return "Cricket";
  if (/\bfih\b|hockey|sreejesh|harmanpreet singh/.test(t)) return "Hockey";
  if (/archery|sheetal devi|deepika kumari|jyothi surekha|bommadevara/.test(t)) return "Archery";
  if (/javelin|neeraj chopra|athletic|marathon|running|steeple|sable|yarraji|relay|track/.test(t)) return "Athletics";
  if (/box|nikhat|lovlina|mary kom|pugilist/.test(t)) return "Boxing";
  if (/weightlift|mirabai|snatch|clean and jerk/.test(t)) return "Weightlifting";
  if (/chess|\bfide\b|gukesh|praggnanandhaa|grandmaster/.test(t)) return "Chess";
  if (/kabaddi|\bpkl\b/.test(t)) return "Kabaddi";
  if (/\bittf\b|\bwtt\b|table tennis|manika batra|sharath kamal|sreeja akula/.test(t)) return "Table Tennis";
  if (/squash|abhay singh|pallikal|chinappa/.test(t)) return "Squash";
  if (/tennis|atp|wta|bopanna|nagals|paes|sania/.test(t)) return "Tennis";
  if (/swim|aquat/.test(t)) return "Swimming";
  if (/golf|wpgt|igpl/.test(t)) return "Golf";
  return sp || null;
}

export interface NewsMediaInput {
  slug?: string | null;
  title?: string | null;
  dek?: string | null;
  body?: string | null;
  sport?: string | null;
  tags?: string | null;
  image?: string | null;
  img?: string | null;
  image_type?: string | null;
}

export interface ResolvedNewsMedia {
  mode: "photo" | "editorial";
  src: string | null;
  matchedAthleteName: string | null;
  matchedAthletePhoto: string | null;
  sportPhoto: string | null;
  sport: string;
  categoryBadge: string;
}

export function isAllowedCustomNewsImage(src: string | null | undefined): src is string {
  if (!src) return false;
  const clean = src.trim();
  if (!clean) return false;
  const lower = clean.toLowerCase();
  if (PURGED_FALLBACK_IMAGES.has(lower)) return false;
  return clean.startsWith("/img/") || clean.startsWith("https://");
}

export function resolveNewsMedia(input: NewsMediaInput): ResolvedNewsMedia {
  const headlineText = `${input.slug ?? ""} ${input.title ?? ""} ${input.dek ?? ""} ${input.tags ?? ""}`;
  const fullText = `${headlineText} ${input.body ?? ""}`;
  const sport = inferNewsSport(headlineText, input.sport) ?? "Indian Sport";
  const matchedAthlete = matchAthletePhotoInText(headlineText) ?? matchAthletePhotoInText(fullText);
  const sportKey = sport.toLowerCase();
  const sportPhoto =
    VERIFIED_SPORT_PHOTOS[sportKey] ??
    Object.entries(VERIFIED_SPORT_PHOTOS).find(([k]) => sportKey.includes(k))?.[1] ??
    null;
  const governance = isGovernanceOrLegalStory(headlineText);
  const categoryBadge = governance
    ? `${sport.toUpperCase()} · GOVERNANCE`
    : `${sport.toUpperCase()} · DESK`;

  if (input.image_type === "editorial") {
    return {
      mode: "editorial",
      src: null,
      matchedAthleteName: matchedAthlete?.name ?? null,
      matchedAthletePhoto: matchedAthlete?.photo ?? null,
      sportPhoto,
      sport,
      categoryBadge,
    };
  }

  const rawExplicit = (input.image ?? "").trim();
  if (isAllowedCustomNewsImage(rawExplicit)) {
    return {
      mode: "photo",
      src: rawExplicit,
      matchedAthleteName: matchedAthlete?.name ?? null,
      matchedAthletePhoto: matchedAthlete?.photo ?? null,
      sportPhoto,
      sport,
      categoryBadge,
    };
  }

  if (matchedAthlete) {
    return {
      mode: "photo",
      src: matchedAthlete.photo,
      matchedAthleteName: matchedAthlete.name,
      matchedAthletePhoto: matchedAthlete.photo,
      sportPhoto,
      sport,
      categoryBadge,
    };
  }

  if (governance) {
    return {
      mode: "editorial",
      src: null,
      matchedAthleteName: null,
      matchedAthletePhoto: null,
      sportPhoto,
      sport,
      categoryBadge,
    };
  }

  const seededFallback = (input.img ?? "").trim();
  if (isAllowedCustomNewsImage(seededFallback)) {
    return {
      mode: "photo",
      src: seededFallback,
      matchedAthleteName: null,
      matchedAthletePhoto: null,
      sportPhoto,
      sport,
      categoryBadge,
    };
  }

  if (sportPhoto) {
    return {
      mode: "photo",
      src: sportPhoto,
      matchedAthleteName: null,
      matchedAthletePhoto: null,
      sportPhoto,
      sport,
      categoryBadge,
    };
  }

  return {
    mode: "editorial",
    src: null,
    matchedAthleteName: null,
    matchedAthletePhoto: null,
    sportPhoto: null,
    sport,
    categoryBadge,
  };
}
