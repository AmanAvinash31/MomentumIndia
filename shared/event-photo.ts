import library from "../client/src/data/event-sport-image-credits.json";
import commons from "../client/src/data/live-photo-credits.json";

export const safePhoto="/img/sports/track.jpg";
const pool:Record<string,string[]> = Object.create(null);
for(const photo of library.credits) {
  if(/multi-sport|para-sports|indigenous-games|gatka|yoga/.test(photo.file)) continue;
  for(const key of [photo.sport,...(photo.also_covers??[])]) (pool[key.toLowerCase()]??=[]).push(photo.file);
}
for(const photo of commons) {
  const key=photo.sport.toLowerCase();
  if(!key.endsWith(" women") && key!=="athletics") pool[key]=[photo.file];
}
const track=["/img/real-relay-action.webp",safePhoto,"/img/sports/sprint.jpg","/img/running.webp"];
Object.assign(pool,{
  athletics:track,"multi-sport":track,"para-sports":["/img/para-athletics.webp","/img/para-swimming.webp"],
  cycling:["/img/cycling-mtb-alpine.webp"],golf:["/img/golf-mcilroy-players-2014.webp"],
  kabaddi:["/img/kabaddi-asian-games-2006.webp"],swimming:["/img/swimming-warrior-games-2017.webp"],
  tennis:["/img/tennis-montevideo-2021.webp"],triathlon:["/img/triathlon-challenge-taiwan-2013.webp"],
  "kho kho":["/img/kho-kho.webp"],"soft tennis":["/img/tennis-montevideo-2021.webp"],
  "roll ball":["/img/roller-sports.webp"],"canoeing and kayaking":["/img/canoeing.webp"],
  "running / marathon":["/img/marathon-austin-2019.webp"],"trail & ultra running":["/img/running-2.webp"],
  "indigenous games":["/img/kho-kho.webp"],gatka:["/img/gatka.webp"],yoga:["/img/yoga.webp"],yogasana:["/img/yoga.webp"],
});
const women:Record<string,string[]>={
  cricket:["real-women-s-cricket-t20-team","real-shafali-verma"],
  football:["real-nongmaithem-ratanbala-devi"],hockey:["real-women-s-hockey-team"],
  kabaddi:["real-women-s-kabaddi-team"],badminton:["real-tanvi-lad","real-saina-nehwal"],
  chess:["real-harika-dronavalli","real-rameshbabu-vaishali"],weightlifting:["real-mirabai-chanu"],
  "table tennis":["real-manika-batra"],tennis:["real-sania-mirza"],judo:["real-sushila-likmabam"],
};
for(const [k,files] of Object.entries(women)) pool[k+" women"]=files.map(f=>"/img/"+f+".webp");
for(const k of ["boxing","wrestling","shooting"])pool[k+" women"]=["/img/sports/"+k+"-women.jpg"];
pool["athletics women"]=["/img/sports/sprint.jpg"];
export function eventPhoto(e:{sport:string; event_id:string; event_name:string; gender_category?:string|null; age_category?:string|null},variant?:number) {
  const sport=e.sport.trim().toLowerCase();
  const female=/\b(women|women's|womens|girls?|female|ladies)\b/i.test(e.event_name+" "+(e.gender_category||""));
  const multi=/^multi[ -]?sport/.test(sport);
  const options=multi ? track : (female && pool[sport+" women"]) || pool[sport] || track;
  const h=Array.from(e.event_id).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
  return options[(multi && variant!=null ? variant:h)%options.length] || safePhoto;
}

// Measured landscape >=1200px wide images for Open Graph, Twitter cards, NewsArticle,
// and Google Discover eligibility (minimum 1200px wide).
const DISCOVER_BY_SPORT: Record<string, string> = {
  athletics: "/img/hero-javelin-1200.webp",
  "para athletics": "/img/hero-javelin-1200.webp",
  badminton: "/img/badminton-rally-1200.webp",
  "para badminton": "/img/badminton-rally-1200.webp",
  hockey: "/img/hockey-1200.webp",
  "ice hockey": "/img/ice-hockey.webp",
  archery: "/img/archery.webp",
  "para archery": "/img/archery.webp",
  shooting: "/img/shooting-1200.webp",
  "para shooting": "/img/shooting-1200.webp",
  chess: "/img/chess-olympiad-2026.webp",
  football: "/img/stadium-1200.webp",
  cricket: "/img/stadium-1200.webp",
  running: "/img/marathon-austin-2019.webp",
  "running / marathon": "/img/marathon-austin-2019.webp",
  "trail & ultra running": "/img/marathon-austin-2019.webp",
  cycling: "/img/cycling-mtb-alpine.webp",
  golf: "/img/golf-mcilroy-players-2014-1200.webp",
  swimming: "/img/real-srihari-nataraj.webp",
  "para swimming": "/img/real-srihari-nataraj.webp",
  motorsport: "/img/karting-eastern-creek-2018.webp",
  "multi-sport": "/img/hero-javelin.webp",
  "multi-sport (para)": "/img/hero-javelin.webp",
  "multi-sport (beach sports)": "/img/crowd-1200.webp",
};

export function eventOgImage(e: { sport: string; event_id: string; event_name: string; gender_category?: string | null; age_category?: string | null }): string {
  const nameLow = (e.event_name || "").toLowerCase();
  const sp = (e.sport || "").trim().toLowerCase();
  const female = /\b(women|women's|womens|girls?|female|ladies)\b/i.test(`${e.event_name} ${e.gender_category || ""}`);
  if (nameLow.includes("asian games") && nameLow.includes("nagoya")) return "/img/real-nagoya-stadium-1200.webp";
  if (nameLow.includes("glasgow") && nameLow.includes("commonwealth")) return "/img/ovo-hydro-glasgow-1200.webp";
  if (female) {
    if (sp === "cricket") return "/img/real-women-s-cricket-t20-team-1200.webp";
    if (sp === "hockey") return "/img/real-women-s-hockey-team.webp";
    if (sp === "kabaddi") return "/img/real-women-s-kabaddi-team-1200.webp";
  }
  return DISCOVER_BY_SPORT[sp] || "/img/hero-javelin.webp";
}
