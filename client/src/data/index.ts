import raw from "./content.json";

/* eslint-disable @typescript-eslint/no-explicit-any */
const D: any = raw;

export type MedalCode = "G" | "S" | "B";
export interface Edition {
  y: number; host: string; g: number; s: number; b: number;
  ath?: number; rank?: string; note?: string; dnp?: boolean; upcoming?: boolean;
}
export const total = (e: { g: number; s: number; b: number }) => e.g + e.s + e.b;
export const isPlayed = (e: Edition) => !e.dnp && !e.upcoming;

/* ---------- images ---------- */
export const IMG = {
  hero: "/img/hero-javelin.webp", hockey: "/img/hockey.webp", boxing: "/img/boxing.webp", weightlifting: "/img/weightlifting.webp",
  wrestling: "/img/wrestling.webp", shooting: "/img/shooting.webp", relay: "/img/relay.webp", cricket: "/img/cricket.webp",
  archery: "/img/archery.webp", football: "/img/football.webp", stadium: "/img/stadium.webp", badminton: "/img/badminton-rally.webp", crowd: "/img/crowd.webp",
  tableTennis: "/img/table-tennis.webp", squash: "/img/squash.webp", running: "/img/running.webp", multiSport: "/img/multi-sport.webp",
  hubLA28: "/img/hub-la28.webp", hubGlasgow2026: "/img/hub-glasgow-2026.webp",
  hubAsianGames2026: "/img/hub-asian-games-2026.webp", hubAsianParaGames2026: "/img/hub-asian-para-games-2026.webp",
  // v1.4.7: real photography (Wikimedia Commons) replacing the v1.3.74 branded graphics.
  tennis: "/img/tennis-montevideo-2021.webp", chess: "/img/chess-olympiad-2026.webp",
  kabaddi: "/img/kabaddi-asian-games-2006.webp", cycling: "/img/cycling-mtb-alpine.webp",
  triathlon: "/img/triathlon-challenge-taiwan-2013.webp", golf: "/img/golf-mcilroy-players-2014.webp",
  motorsport: "/img/karting-eastern-creek-2018.webp", swimming: "/img/swimming-warrior-games-2017.webp",
  snooker: "/img/snooker-table-start.webp", marathon: "/img/marathon-austin-2019.webp",
  medalTable: "/img/medals-1896-olympics.webp",
  // v1.4.23: real ice-hockey photo (All-Pro Reels, Wikimedia Commons).
  // "Hockey" on this site is field hockey (India's Olympic golds, the
  // Hockey India League) and keeps hockey.webp — ice hockey must be
  // checked FIRST, before the generic "hockey" branch below, or an
  // ice-hockey event would keep showing field hockey on turf.
  iceHockey: "/img/ice-hockey.webp",
} as const;
export const sportImage = (sport: string): string => {
  const s = sport.toLowerCase();
  if (s.includes("ice hockey")) return IMG.iceHockey;
  if (s.includes("hockey")) return IMG.hockey;
  if (s.includes("box")) return IMG.boxing;
  if (s.includes("weight") || s.includes("powerlift")) return IMG.weightlifting;
  if (s.includes("wrest") || s.includes("judo") || s.includes("kurash") || s.includes("martial") || s.includes("wushu")) return IMG.wrestling;
  if (s.includes("shoot") || s.includes("rifle") || s.includes("pistol")) return IMG.shooting;
  if (s.includes("cricket")) return IMG.cricket;
  if (s.includes("football") || s.includes("soccer")) return IMG.football;
  if (s.includes("arch")) return IMG.archery;
  if (s.includes("table")) return IMG.tableTennis;
  if (s.includes("squash")) return IMG.squash;
  if (s.includes("tennis")) return IMG.tennis;
  if (s.includes("badminton")) return IMG.badminton;
  if (s.includes("marathon") || s.includes("road run") || s.includes("run") || s.includes("track")) return IMG.marathon;
  if (s.includes("swim") || s.includes("aquat")) return IMG.swimming;
  if (s.includes("javelin")) return IMG.hero;
  if (s.includes("athlet") || s.includes("steeple") || s.includes("relay")) return IMG.relay;
  if (s.includes("chess")) return IMG.chess;
  if (s.includes("kabaddi")) return IMG.kabaddi;
  if (s.includes("triathlon")) return IMG.triathlon;
  if (s.includes("cycling")) return IMG.cycling;
  if (s.includes("multi")) return IMG.relay;
  return IMG.relay;
};

/* ---------- verified athlete photos (v1.4.82; expanded v1.4.125) ----------
 * One real, freely licensed photo per athlete or team, researched 22 Nov 2026
 * (~/workspace/athlete-photos/photo-map.md) and expanded 26 Nov 2026 from
 * Wikimedia Commons (~/workspace/athlete-photos-expansion/photo-manifest.json):
 * the library holds 1,100 verified Wikimedia Commons / PIB photos
 * — 1,097 athletes and 3 teams — of the 3,630 entries in the merged
 * athlete directory (3,623 people + 7 teams); the other 2,530 keep
 * the generic sport-image
 * fallback. 993 of the 1,100 need attribution in principle — that lives in
 * ONE small footer note (see site.tsx) and the full per-photo list on
 * /about/sources (client/src/data/athlete-photo-credits.json), never on
 * cards. Roster photo_verified is 1,097 people (57 after the two v1.4.125
 * flag corrections — Suruchi Singh true, Manpreet Kaur the footballer false,
 * net zero — plus 1,040 newly wired: 1,039 converted Commons photos and
 * Pramod Bhagat, wired to his pre-existing file. John Pradeep is skipped,
 * his non-sport weatherman portrait stays unwired; Suruchi's converted
 * file duplicates her already-wired photo, so it is not shipped. 8 alias
 * keys (Suruchi's roster slug + the 7 renamed roster slugs + the 3
 * on-site athletes' site slugs) point at files already in the library,
 * so the map has 1,111 keys for 1,100 files. Slugs
 * are the site's own Person slugs; filenames are real-<slug>.webp. Never
 * add a photo here without a verified free source
 * — a wrong or copyrighted photo is worse than the generic fallback.
 */
export const ATHLETE_PHOTOS: Record<string, string> = {
  "abhay-singh": "/img/real-abhay-singh.webp",
  "abhinav-bindra": "/img/real-abhinav-bindra.webp",
  "aditi-ashok": "/img/real-aditi-ashok.webp",
  "aishwary-pratap-singh-tomar": "/img/real-aishwary-pratap-singh-tomar.webp",
  "aman-sehrawat": "/img/real-aman-sehrawat.webp",
  "animesh-kujur": "/img/real-animesh-kujur.webp",
  "ankita-bhakat": "/img/real-ankita-bhakat.webp",
  "antim": "/img/real-antim.webp",
  "bajrang-punia": "/img/real-bajrang-punia.webp",
  "deepak-punia": "/img/real-deepak-punia.webp",
  "dhiraj-bommadevara": "/img/real-dhiraj-bommadevara.webp",
  "diksha-dagar": "/img/real-diksha-dagar.webp",
  "elavenil-valarivan": "/img/real-elavenil-valarivan.webp",
  "esha-singh": "/img/real-esha-singh.webp",
  "gagan-narang": "/img/real-gagan-narang.webp",
  "joshana-chinappa": "/img/real-joshana-chinappa.webp",
  "jyothi-surekha-vennam": "/img/real-jyothi-surekha-vennam.webp",
  "karnam-malleswari": "/img/real-karnam-malleswari.webp",
  "leander-paes": "/img/real-leander-paes.webp",
  "lovlina-borgohain": "/img/real-lovlina-borgohain.webp",
  "mairaj-ahmad-khan": "/img/real-mairaj-ahmad-khan.webp",
  "manpreet-kaur": "/img/real-manpreet-kaur.webp",
  "manu-bhaker": "/img/real-manu-bhaker.webp",
  "mary-kom": "/img/real-mary-kom.webp",
  "milkha-singh": "/img/real-milkha-singh.webp",
  "mirabai-chanu": "/img/real-mirabai-chanu.webp",
  "naorem-roshibina-devi": "/img/real-naorem-roshibina-devi.webp",
  "neeraj-chopra": "/img/real-neeraj-chopra.webp",
  "nethra-kumanan": "/img/real-nethra-kumanan.webp",
  "niraj-kumar": "/img/real-niraj-kumar.webp",
  "norman-pritchard": "/img/real-norman-pritchard.webp",
  "p-t-usha": "/img/real-p-t-usha.webp",
  "parul-chaudhary": "/img/real-parul-chaudhary.webp",
  "poovamma-raju-machettira": "/img/real-poovamma-raju-machettira.webp",
  "pv-sindhu": "/img/real-pv-sindhu.webp",
  "rajesh-ramesh": "/img/real-rajesh-ramesh.webp",
  "rajyavardhan-singh-rathore": "/img/real-rajyavardhan-singh-rathore.webp",
  "ravi-kumar-dahiya": "/img/real-ravi-kumar-dahiya.webp",
  "sahil-rajesh-jadhav": "/img/real-sahil-rajesh-jadhav.webp",
  "saina-nehwal": "/img/real-saina-nehwal.webp",
  "sakshi-malik": "/img/real-sakshi-malik.webp",
  "sarvesh-anil-kushare": "/img/real-sarvesh-anil-kushare.webp",
  "shafali-verma": "/img/real-shafali-verma.webp",
  "sreeshankar": "/img/real-sreeshankar.webp",
  "srihari-nataraj": "/img/real-srihari-nataraj.webp",
  "suruchi": "/img/real-suruchi.webp",
  "sushil-kumar": "/img/real-sushil-kumar.webp",
  "swapnil-kusale": "/img/real-swapnil-kusale.webp",
  "tajinderpal-singh-toor": "/img/real-tajinderpal-singh-toor.webp",
  "tejaswin-shankar": "/img/real-tejaswin-shankar.webp",
  "vijay-kumar": "/img/real-vijay-kumar.webp",
  "vijender-singh": "/img/real-vijender-singh.webp",
  "vishal-thennarasu-kayalvizhi": "/img/real-vishal-thennarasu-kayalvizhi.webp",
  "vithya-ramraj": "/img/real-vithya-ramraj.webp",
  "women-s-cricket-t20-team": "/img/real-women-s-cricket-t20-team.webp",
  "women-s-hockey-team": "/img/real-women-s-hockey-team.webp",
  "women-s-kabaddi-team": "/img/real-women-s-kabaddi-team.webp",
  "yogeshwar-dutt": "/img/real-yogeshwar-dutt.webp",
  "sheetal-devi": "/img/real-sheetal-devi.webp",
  "sumit-antil": "/img/real-sumit-antil.webp",
  // v1.4.125 — roster-slug aliases for files already in the library (no new
  // files; these keys exist so a roster-slug lookup finds the same photo):
  // Suruchi's roster slug (her roster profile is roster-only, so without
  // this alias personalPhoto("suruchi-singh") returns null), and the 7
  // roster slugs renamed from their site slugs in v1.4.124.
  "suruchi-singh": "/img/real-suruchi.webp",
  "antim-panghal": "/img/real-antim.webp",
  "joshna-chinappa": "/img/real-joshana-chinappa.webp",
  "karanam-malleswari": "/img/real-karnam-malleswari.webp",
  "m-r-poovamma": "/img/real-poovamma-raju-machettira.webp",
  "pusarla-venkata-sindhu": "/img/real-pv-sindhu.webp",
  "rajyavardhan-rathore": "/img/real-rajyavardhan-singh-rathore.webp",
  "murali-sreeshankar": "/img/real-sreeshankar.webp",
  // v1.4.125 — site-slug aliases for 2 on-site athletes whose verified
  // photo is wired by roster slug: their merged records and F1 profiles
  // resolve personalPhoto by SITE slug, so without these aliases the
  // photo would never display (Diya Chitale, K. D. Jadhav).
  // (Nitesh Kumar's alias was removed in the v1.4.164 fix-up: his site
  // slug is now his roster slug 'kumar-nitesh', so the photo resolves
  // by that slug — and the 'nitesh' alias had shown his photo on the
  // wrestler Nitesh's profile.)
  "diya-parag-chitale": "/img/real-diya-chitale.webp",
  "kd-jadhav": "/img/real-khashaba-dadasaheb-jadhav.webp",
  // v1.4.125 — Commons expansion: 1,039 converted photos (see
  // athlete-photo-conversion.json) + Pramod Bhagat, wired to his
  // pre-existing verified file (the conversion was skipped so as
  // not to overwrite it). Suruchi Singh's converted file is NOT
  // wired — it duplicates her already-wired photo (see the
  // "suruchi-singh" alias above); John Pradeep stays unwired.
  "aadil-bedi": "/img/real-aadil-bedi.webp",
  "aakarshi-kashyap": "/img/real-aakarshi-kashyap.webp",
  "abbas-mirja": "/img/real-abbas-mirja.webp",
  "abdul-najeeb-qureshi": "/img/real-abdul-najeeb-qureshi.webp",
  "abdulla-aboobacker": "/img/real-abdulla-aboobacker.webp",
  "abhijeet-gupta": "/img/real-abhijeet-gupta.webp",
  "abhijit-bhattacharya": "/img/real-abhijit-bhattacharya.webp",
  "abhijit-kunte": "/img/real-abhijit-kunte.webp",
  "abhilasha-mhatre": "/img/real-abhilasha-mhatre.webp",
  "abhimanyu-puranik": "/img/real-abhimanyu-puranik.webp",
  "abhinav-mukund": "/img/real-abhinav-mukund.webp",
  "abhinn-shyam-gupta": "/img/real-abhinn-shyam-gupta.webp",
  "abhishek-nain": "/img/real-abhishek-nain.webp",
  "abhishek-verma-archery": "/img/real-abhishek-verma-archery.webp",
  "abhishek-verma-shooting": "/img/real-abhishek-verma-shooting.webp",
  "abhishek-yadav": "/img/real-abhishek-yadav.webp",
  "achinta-sheuli": "/img/real-achinta-sheuli.webp",
  "adam-sinclair": "/img/real-adam-sinclair.webp",
  "aditi-swami": "/img/real-aditi-swami.webp",
  "aditya-mehta": "/img/real-aditya-mehta.webp",
  "aditya-mittal": "/img/real-aditya-mittal.webp",
  "aishwarya-nedunchezhiyan": "/img/real-aishwarya-nedunchezhiyan.webp",
  "ajay-jadeja": "/img/real-ajay-jadeja.webp",
  "ajay-kumar-saroj": "/img/real-ajay-kumar-saroj.webp",
  "ajeet-singh-yadav": "/img/real-ajeet-singh-yadav.webp",
  "ajinkya-rahane": "/img/real-ajinkya-rahane.webp",
  "ajit-agarkar": "/img/real-ajit-agarkar.webp",
  "ajit-pal-singh": "/img/real-ajit-pal-singh.webp",
  "ajmer-singh-chopra": "/img/real-ajmer-singh-chopra.webp",
  "akash-deep": "/img/real-akash-deep.webp",
  "akashdeep-singh-hockey": "/img/real-akashdeep-singh-hockey.webp",
  "akhil-kumar": "/img/real-akhil-kumar.webp",
  "akilan-pari": "/img/real-akilan-pari.webp",
  "akshayraj-kore": "/img/real-akshayraj-kore.webp",
  "alauddin-khan": "/img/real-alauddin-khan.webp",
  "alena-reji": "/img/real-alena-reji.webp",
  "alex-ambrose": "/img/real-alex-ambrose.webp",
  "amanjot-kaur": "/img/real-amanjot-kaur.webp",
  "amarjit-singh-kiyam": "/img/real-amarjit-singh-kiyam.webp",
  "ambati-prudhvi-reddy": "/img/real-ambati-prudhvi-reddy.webp",
  "ambati-rayudu": "/img/real-ambati-rayudu.webp",
  "amir-elahi": "/img/real-amir-elahi.webp",
  "amit-kumar-saroha": "/img/real-amit-kumar-saroha.webp",
  "amit-mishra": "/img/real-amit-mishra.webp",
  "amit-panghal": "/img/real-amit-panghal.webp",
  "amit-rohidas": "/img/real-amit-rohidas.webp",
  "amita-sharma": "/img/real-amita-sharma.webp",
  "amitpal-singh": "/img/real-amitpal-singh.webp",
  "amjyot-singh": "/img/real-amjyot-singh.webp",
  "amoj-jacob": "/img/real-amoj-jacob.webp",
  "amrita-shinde": "/img/real-amrita-shinde.webp",
  "anand-amritraj": "/img/real-anand-amritraj.webp",
  "anas-edathodika": "/img/real-anas-edathodika.webp",
  "ancy-sojan-edappilly": "/img/real-ancy-sojan-edappilly.webp",
  "angad-vir-singh-bajwa": "/img/real-angad-vir-singh-bajwa.webp",
  "angom-anita-chanu": "/img/real-angom-anita-chanu.webp",
  "anil-kumar-1979": "/img/real-anil-kumar-1979.webp",
  "anil-kumble": "/img/real-anil-kumble.webp",
  "anirban-lahiri": "/img/real-anirban-lahiri.webp",
  "anirudh-thapa": "/img/real-anirudh-thapa.webp",
  "anisa-sayyed": "/img/real-anisa-sayyed.webp",
  "anish-bhanwala": "/img/real-anish-bhanwala.webp",
  "anitha-pauldurai": "/img/real-anitha-pauldurai.webp",
  "anju-bobby-george": "/img/real-anju-bobby-george.webp",
  "anju-jain": "/img/real-anju-jain.webp",
  "anjum-chopra": "/img/real-anjum-chopra.webp",
  "anjum-moudgil": "/img/real-anjum-moudgil.webp",
  "ankita-raina": "/img/real-ankita-raina.webp",
  "ankur-mittal": "/img/real-ankur-mittal.webp",
  "annu-rani": "/img/real-annu-rani.webp",
  "anshu-malik": "/img/real-anshu-malik.webp",
  "anshul-kamboj": "/img/real-anshul-kamboj.webp",
  "anshul-kothari": "/img/real-anshul-kothari.webp",
  "anshuman-gaekwad": "/img/real-anshuman-gaekwad.webp",
  "anthony-amalraj": "/img/real-anthony-amalraj.webp",
  "anu-raghavan": "/img/real-anu-raghavan.webp",
  "anubhav-choudhary": "/img/real-anubhav-choudhary.webp",
  "anuj-kumar-chaudhary": "/img/real-anuj-kumar-chaudhary.webp",
  "anuja-jung": "/img/real-anuja-jung.webp",
  "anuja-thakur": "/img/real-anuja-thakur.webp",
  "anup-kumar-yama": "/img/real-anup-kumar-yama.webp",
  "anup-sridhar": "/img/real-anup-sridhar.webp",
  "anurag-mhamal": "/img/real-anurag-mhamal.webp",
  "anush-agarwalla": "/img/real-anush-agarwalla.webp",
  "anwar-ali-1984": "/img/real-anwar-ali-1984.webp",
  "anwar-ali-2000": "/img/real-anwar-ali-2000.webp",
  "aparna-popat": "/img/real-aparna-popat.webp",
  "appoorva-muralinath": "/img/real-appoorva-muralinath.webp",
  "apurvi-chandela": "/img/real-apurvi-chandela.webp",
  "araijeet-singh-hundal": "/img/real-araijeet-singh-hundal.webp",
  "arata-izumi": "/img/real-arata-izumi.webp",
  "archana-kamath": "/img/real-archana-kamath.webp",
  "arif-khan": "/img/real-arif-khan.webp",
  "arindam-bhattacharya": "/img/real-arindam-bhattacharya.webp",
  "arjun-erigaisi": "/img/real-arjun-erigaisi.webp",
  "arjun-halappa": "/img/real-arjun-halappa.webp",
  "arjun-kalyan": "/img/real-arjun-kalyan.webp",
  "arjun-lal": "/img/real-arjun-lal.webp",
  "arjun-matathil-ramachandran": "/img/real-arjun-matathil-ramachandran.webp",
  "arjun-muralidharan": "/img/real-arjun-muralidharan.webp",
  "arokia-rajiv": "/img/real-arokia-rajiv.webp",
  "arpinder-singh": "/img/real-arpinder-singh.webp",
  "arshdeep-singh-cricket": "/img/real-arshdeep-singh-cricket.webp",
  "arun-lal": "/img/real-arun-lal.webp",
  "arun-vishnu": "/img/real-arun-vishnu.webp",
  "arundhati-pantawane": "/img/real-arundhati-pantawane.webp",
  "arundhati-reddy": "/img/real-arundhati-reddy.webp",
  "arvind-bhat": "/img/real-arvind-bhat.webp",
  "arvind-krishna": "/img/real-arvind-krishna.webp",
  "aryan-chopra": "/img/real-aryan-chopra.webp",
  "ashan-kumar": "/img/real-ashan-kumar.webp",
  "ashique-kuruniyan": "/img/real-ashique-kuruniyan.webp",
  "ashish-kumar-ballal": "/img/real-ashish-kumar-ballal.webp",
  "ashish-malik": "/img/real-ashish-malik.webp",
  "ashish-nehra": "/img/real-ashish-nehra.webp",
  "ashok-chatterjee": "/img/real-ashok-chatterjee.webp",
  "ashok-kumar-hockey": "/img/real-ashok-kumar-hockey.webp",
  "ashwini-chidananda-akkunji": "/img/real-ashwini-chidananda-akkunji.webp",
  "ashwini-ponnappa": "/img/real-ashwini-ponnappa.webp",
  "asmita-dey": "/img/real-asmita-dey.webp",
  "atul-wassan": "/img/real-atul-wassan.webp",
  "auqib-nabi": "/img/real-auqib-nabi.webp",
  "avani-lekhara": "/img/real-avani-lekhara.webp",
  "avinash-sable": "/img/real-avinash-sable.webp",
  "avneet-sidhu": "/img/real-avneet-sidhu.webp",
  "axar-patel": "/img/real-axar-patel.webp",
  "ayhika-mukherjee": "/img/real-ayhika-mukherjee.webp",
  "ayush-shetty": "/img/real-ayush-shetty.webp",
  "ayyasamy-dharun": "/img/real-ayyasamy-dharun.webp",
  "b-sumeeth-reddy": "/img/real-b-sumeeth-reddy.webp",
  "babita-kumari": "/img/real-babita-kumari.webp",
  "bachi-khan": "/img/real-bachi-khan.webp",
  "bahadur-singh": "/img/real-bahadur-singh.webp",
  "bahadur-singh-chauhan": "/img/real-bahadur-singh-chauhan.webp",
  "balai-dey": "/img/real-balai-dey.webp",
  "balbir-singh-kullar": "/img/real-balbir-singh-kullar.webp",
  "balbir-singh-sr": "/img/real-balbir-singh-sr.webp",
  "baljeet-kaur": "/img/real-baljeet-kaur.webp",
  "baljit-sahni": "/img/real-baljit-sahni.webp",
  "balraj-panwar": "/img/real-balraj-panwar.webp",
  "balwant-singh-sagwal": "/img/real-balwant-singh-sagwal.webp",
  "basanta-bahadur-rana": "/img/real-basanta-bahadur-rana.webp",
  "baskaran-adhiban": "/img/real-baskaran-adhiban.webp",
  "bhagirath-samai": "/img/real-bhagirath-samai.webp",
  "bhaichung-bhutia": "/img/real-bhaichung-bhutia.webp",
  "bharat-chettri": "/img/real-bharat-chettri.webp",
  "bharath-subramaniyam": "/img/real-bharath-subramaniyam.webp",
  "bhaskar-ganguly": "/img/real-bhaskar-ganguly.webp",
  "bhavina-hasmukhbhai-patel": "/img/real-bhavina-hasmukhbhai-patel.webp",
  "bhawna-jat": "/img/real-bhawna-jat.webp",
  "bhim-singh-athletics": "/img/real-bhim-singh-athletics.webp",
  "bhim-singh-ii": "/img/real-bhim-singh-ii.webp",
  "bhimrao-kesarkar": "/img/real-bhimrao-kesarkar.webp",
  "bhogeswar-baruah": "/img/real-bhogeswar-baruah.webp",
  "bhuvneshwar-kumar": "/img/real-bhuvneshwar-kumar.webp",
  "bibiano-fernandes": "/img/real-bibiano-fernandes.webp",
  "bichu-devi-kharibam": "/img/real-bichu-devi-kharibam.webp",
  "bindyarani-devi-sorokhaibam": "/img/real-bindyarani-devi-sorokhaibam.webp",
  "bipin-singh": "/img/real-bipin-singh.webp",
  "bir-bhadur-chettri": "/img/real-bir-bhadur-chettri.webp",
  "birendra-lakra": "/img/real-birendra-lakra.webp",
  "bishan-singh-bedi": "/img/real-bishan-singh-bedi.webp",
  "bishwanath-singh": "/img/real-bishwanath-singh.webp",
  "bobby-aloysius": "/img/real-bobby-aloysius.webp",
  "bombayla-devi-laishram": "/img/real-bombayla-devi-laishram.webp",
  "brahmanand-sankhwalkar": "/img/real-brahmanand-sankhwalkar.webp",
  "brandon-fernandes": "/img/real-brandon-fernandes.webp",
  "bruno-coutinho": "/img/real-bruno-coutinho.webp",
  "c-a-bhavani-devi": "/img/real-c-a-bhavani-devi.webp",
  "c-k-nayudu": "/img/real-c-k-nayudu.webp",
  "c-k-vineeth": "/img/real-c-k-vineeth.webp",
  "c-s-nayudu": "/img/real-c-s-nayudu.webp",
  "cavin-lobo": "/img/real-cavin-lobo.webp",
  "chain-singh": "/img/real-chain-singh.webp",
  "chandan-kumar-singh": "/img/real-chandan-kumar-singh.webp",
  "chandgi-ram": "/img/real-chandgi-ram.webp",
  "charanjit-kumar": "/img/real-charanjit-kumar.webp",
  "charles-borromeo": "/img/real-charles-borromeo.webp",
  "charles-cornelius": "/img/real-charles-cornelius.webp",
  "chekrovol-sw-ro": "/img/real-chekrovol-sw-ro.webp",
  "chetan-anand": "/img/real-chetan-anand.webp",
  "chetan-chauhan": "/img/real-chetan-chauhan.webp",
  "chetan-sharma": "/img/real-chetan-sharma.webp",
  "cheteshwar-pujara": "/img/real-cheteshwar-pujara.webp",
  "chirag-shetty": "/img/real-chirag-shetty.webp",
  "chithambaram-aravindh": "/img/real-chithambaram-aravindh.webp",
  "chitrashi-rawat": "/img/real-chitrashi-rawat.webp",
  "chuni-goswami": "/img/real-chuni-goswami.webp",
  "dandamudi-rajagopal": "/img/real-dandamudi-rajagopal.webp",
  "dattu-baban-bhokanal": "/img/real-dattu-baban-bhokanal.webp",
  "dattu-phadkar": "/img/real-dattu-phadkar.webp",
  "david-tennant-cowan": "/img/real-david-tennant-cowan.webp",
  "debashis-das": "/img/real-debashis-das.webp",
  "debashree-mazumdar": "/img/real-debashree-mazumdar.webp",
  "deborah-herold": "/img/real-deborah-herold.webp",
  "deep-grace-ekka": "/img/real-deep-grace-ekka.webp",
  "deep-sengupta": "/img/real-deep-sengupta.webp",
  "deepa-malik": "/img/real-deepa-malik.webp",
  "deepak-chahar": "/img/real-deepak-chahar.webp",
  "deepak-kumar": "/img/real-deepak-kumar.webp",
  "deepak-mondal": "/img/real-deepak-mondal.webp",
  "deepak-nehra": "/img/real-deepak-nehra.webp",
  "deepak-thakur": "/img/real-deepak-thakur.webp",
  "deepali-deshpande": "/img/real-deepali-deshpande.webp",
  "deepender-singh": "/img/real-deepender-singh.webp",
  "deepika-kumari": "/img/real-deepika-kumari.webp",
  "deepthi-jeevanji": "/img/real-deepthi-jeevanji.webp",
  "deepti-sharma": "/img/real-deepti-sharma.webp",
  "denzil-franco": "/img/real-denzil-franco.webp",
  "dev-meena": "/img/real-dev-meena.webp",
  "devdutt-padikkal": "/img/real-devdutt-padikkal.webp",
  "devendra-jhajharia": "/img/real-devendra-jhajharia.webp",
  "devendro-singh": "/img/real-devendro-singh.webp",
  "devika-palshikar": "/img/real-devika-palshikar.webp",
  "devinder-walmiki": "/img/real-devinder-walmiki.webp",
  "dhakshineswar-suresh": "/img/real-dhakshineswar-suresh.webp",
  "dhanraj-pillay": "/img/real-dhanraj-pillay.webp",
  "dharam-singh-uppal": "/img/real-dharam-singh-uppal.webp",
  "dharambir-nain": "/img/real-dharambir-nain.webp",
  "dhruv-jurel": "/img/real-dhruv-jurel.webp",
  "dibyendu-barua": "/img/real-dibyendu-barua.webp",
  "dilip-sardesai": "/img/real-dilip-sardesai.webp",
  "dilip-tirkey": "/img/real-dilip-tirkey.webp",
  "dilip-vengsarkar": "/img/real-dilip-vengsarkar.webp",
  "dinesh-karthik": "/img/real-dinesh-karthik.webp",
  "dinesh-khanna": "/img/real-dinesh-khanna.webp",
  "dinesh-kumar-basketball": "/img/real-dinesh-kumar-basketball.webp",
  "dinesh-kumar-bowls": "/img/real-dinesh-kumar-bowls.webp",
  "dinesh-mongia": "/img/real-dinesh-mongia.webp",
  "dingko-singh": "/img/real-dingko-singh.webp",
  "dipa-karmakar": "/img/real-dipa-karmakar.webp",
  "dipankar-bhattacharjee": "/img/real-dipankar-bhattacharjee.webp",
  "dipika-pallikal": "/img/real-dipika-pallikal.webp",
  "dipsan-tirkey": "/img/real-dipsan-tirkey.webp",
  "divij-sharan": "/img/real-divij-sharan.webp",
  "divya-deshmukh": "/img/real-divya-deshmukh.webp",
  "divya-kakran": "/img/real-divya-kakran.webp",
  "divya-singh": "/img/real-divya-singh.webp",
  "divyakriti-singh": "/img/real-divyakriti-singh.webp",
  "diya-chitale": "/img/real-diya-chitale.webp",
  "dola-banerjee": "/img/real-dola-banerjee.webp",
  "dutee-chand": "/img/real-dutee-chand.webp",
  "e-a-s-prasanna": "/img/real-e-a-s-prasanna.webp",
  "eban-hyams": "/img/real-eban-hyams.webp",
  "eesha-karavade": "/img/real-eesha-karavade.webp",
  "ekambaram-karunakaran": "/img/real-ekambaram-karunakaran.webp",
  "eknath-solkar": "/img/real-eknath-solkar.webp",
  "ekta-bhyan": "/img/real-ekta-bhyan.webp",
  "ekta-bisht": "/img/real-ekta-bisht.webp",
  "eldhose-paul": "/img/real-eldhose-paul.webp",
  "elizabeth-koshy": "/img/real-elizabeth-koshy.webp",
  "esow-alben": "/img/real-esow-alben.webp",
  "farman-basha": "/img/real-farman-basha.webp",
  "felix-d-souza": "/img/real-felix-d-souza.webp",
  "fouaad-mirza": "/img/real-fouaad-mirza.webp",
  "g-e-sridharan": "/img/real-g-e-sridharan.webp",
  "gaganjeet-bhullar": "/img/real-gaganjeet-bhullar.webp",
  "gaurav-solanki": "/img/real-gaurav-solanki.webp",
  "gautam-gambhir": "/img/real-gautam-gambhir.webp",
  "gayathri-govindaraj": "/img/real-gayathri-govindaraj.webp",
  "gayatri-gopichand": "/img/real-gayatri-gopichand.webp",
  "geet-sethi": "/img/real-geet-sethi.webp",
  "geeta-phogat": "/img/real-geeta-phogat.webp",
  "geeta-rani": "/img/real-geeta-rani.webp",
  "geetha-narayanan-gopal": "/img/real-geetha-narayanan-gopal.webp",
  "geethu-anna-jose": "/img/real-geethu-anna-jose.webp",
  "geetika-jakhar": "/img/real-geetika-jakhar.webp",
  "ghulam-ahmed": "/img/real-ghulam-ahmed.webp",
  "ghulam-guard": "/img/real-ghulam-guard.webp",
  "ghulam-moinuddin-khanji": "/img/real-ghulam-moinuddin-khanji.webp",
  "girisha-nagarajegowda": "/img/real-girisha-nagarajegowda.webp",
  "gopal-saini": "/img/real-gopal-saini.webp",
  "gouher-sultana": "/img/real-gouher-sultana.webp",
  "gouramangi-singh": "/img/real-gouramangi-singh.webp",
  "govindan-lakshmanan": "/img/real-govindan-lakshmanan.webp",
  "gukesh-d": "/img/real-gukesh-d.webp",
  "gurdeep-singh": "/img/real-gurdeep-singh.webp",
  "gurdev-singh-gill": "/img/real-gurdev-singh-gill.webp",
  "gurjant-singh": "/img/real-gurjant-singh.webp",
  "gurjit-kaur": "/img/real-gurjit-kaur.webp",
  "gurjoat-siingh-khangura": "/img/real-gurjoat-siingh-khangura.webp",
  "gurmeet-singh-athletics": "/img/real-gurmeet-singh-athletics.webp",
  "gurpreet-singh-sandhu": "/img/real-gurpreet-singh-sandhu.webp",
  "gururaja-poojary": "/img/real-gururaja-poojary.webp",
  "gurvinder-singh-gill": "/img/real-gurvinder-singh-gill.webp",
  "h-m-jyothi": "/img/real-h-m-jyothi.webp",
  "h-s-prannoy": "/img/real-h-s-prannoy.webp",
  "hafiz-rashid": "/img/real-hafiz-rashid.webp",
  "hanuma-vihari": "/img/real-hanuma-vihari.webp",
  "harbhajan-singh-cricket": "/img/real-harbhajan-singh-cricket.webp",
  "harcharan-singh": "/img/real-harcharan-singh.webp",
  "hardeep-tauo-toganwalia": "/img/real-hardeep-tauo-toganwalia.webp",
  "hardik-pandya": "/img/real-hardik-pandya.webp",
  "hardik-singh": "/img/real-hardik-singh.webp",
  "hari-chand": "/img/real-hari-chand.webp",
  "hariharan-amsakarunan": "/img/real-hariharan-amsakarunan.webp",
  "harika-dronavalli": "/img/real-harika-dronavalli.webp",
  "harinder-pal-sandhu": "/img/real-harinder-pal-sandhu.webp",
  "haripal-kaushik": "/img/real-haripal-kaushik.webp",
  "harish-kumar": "/img/real-harish-kumar.webp",
  "harishchandra-birajdar": "/img/real-harishchandra-birajdar.webp",
  "harjeet-brar-bajakhana": "/img/real-harjeet-brar-bajakhana.webp",
  "harjinder-kaur": "/img/real-harjinder-kaur.webp",
  "harleen-deol": "/img/real-harleen-deol.webp",
  "harmanjot-singh-khabra": "/img/real-harmanjot-singh-khabra.webp",
  "harmanpreet-kaur": "/img/real-harmanpreet-kaur.webp",
  "harmanpreet-singh": "/img/real-harmanpreet-singh.webp",
  "harmeet-desai": "/img/real-harmeet-desai.webp",
  "harmilan-bains": "/img/real-harmilan-bains.webp",
  "harminder-singh": "/img/real-harminder-singh.webp",
  "harpreet-singh-shooting": "/img/real-harpreet-singh-shooting.webp",
  "harshit-raja": "/img/real-harshit-raja.webp",
  "harvinder-singh-para-archery": "/img/real-harvinder-singh-para-archery.webp",
  "harwant-kaur": "/img/real-harwant-kaur.webp",
  "hawa-singh": "/img/real-hawa-singh.webp",
  "heena-sidhu": "/img/real-heena-sidhu.webp",
  "hemang-badani": "/img/real-hemang-badani.webp",
  "hemu-adhikari": "/img/real-hemu-adhikari.webp",
  "henry-menezes": "/img/real-henry-menezes.webp",
  "hima-das": "/img/real-hima-das.webp",
  "himanshu-sharma": "/img/real-himanshu-sharma.webp",
  "hiranna-m-nimal": "/img/real-hiranna-m-nimal.webp",
  "hokato-hotozhe-sema": "/img/real-hokato-hotozhe-sema.webp",
  "holicharan-narzary": "/img/real-holicharan-narzary.webp",
  "hussain-ahmed": "/img/real-hussain-ahmed.webp",
  "i-m-vijayan": "/img/real-i-m-vijayan.webp",
  "iftikhar-ali-khan-pataudi": "/img/real-iftikhar-ali-khan-pataudi.webp",
  "ignace-tirkey": "/img/real-ignace-tirkey.webp",
  "imran-hassan-khan": "/img/real-imran-hassan-khan.webp",
  "inder-singh-hockey": "/img/real-inder-singh-hockey.webp",
  "irfan-pathan": "/img/real-irfan-pathan.webp",
  "irungbam-surkumar-singh": "/img/real-irungbam-surkumar-singh.webp",
  "ishan-kishan": "/img/real-ishan-kishan.webp",
  "ishant-sharma": "/img/real-ishant-sharma.webp",
  "ishika-chaudhary": "/img/real-ishika-chaudhary.webp",
  "j-deepan-chakkravarthy": "/img/real-j-deepan-chakkravarthy.webp",
  "jagbir-singh": "/img/real-jagbir-singh.webp",
  "jagjit-singh-rowing": "/img/real-jagjit-singh-rowing.webp",
  "jagmati-sangwan": "/img/real-jagmati-sangwan.webp",
  "jagrup-brar": "/img/real-jagrup-brar.webp",
  "jai-bhagwan": "/img/real-jai-bhagwan.webp",
  "jaismine-lamboria": "/img/real-jaismine-lamboria.webp",
  "james-lukram-singh": "/img/real-james-lukram-singh.webp",
  "jarmanpreet-singh": "/img/real-jarmanpreet-singh.webp",
  "jaseel-p-ismail": "/img/real-jaseel-p-ismail.webp",
  "jaslal-pradhan": "/img/real-jaslal-pradhan.webp",
  "jaspal-parmar": "/img/real-jaspal-parmar.webp",
  "jaspal-rana": "/img/real-jaspal-rana.webp",
  "jasprit-bumrah": "/img/real-jasprit-bumrah.webp",
  "jasvir-singh": "/img/real-jasvir-singh.webp",
  "jaswant-singh-rajput": "/img/real-jaswant-singh-rajput.webp",
  "jauna-murmu": "/img/real-jauna-murmu.webp",
  "javagal-srinath": "/img/real-javagal-srinath.webp",
  "javur-jagadeeshappa-shobha": "/img/real-javur-jagadeeshappa-shobha.webp",
  "jayanta-talukdar": "/img/real-jayanta-talukdar.webp",
  "jayasankar-c-menon": "/img/real-jayasankar-c-menon.webp",
  "jaydev-unadkat": "/img/real-jaydev-unadkat.webp",
  "jeakson-singh-thaunaojam": "/img/real-jeakson-singh-thaunaojam.webp",
  "jeje-lalpekhlua": "/img/real-jeje-lalpekhlua.webp",
  "jemimah-rodrigues": "/img/real-jemimah-rodrigues.webp",
  "jenil-krishnan": "/img/real-jenil-krishnan.webp",
  "jeremy-lalrinnunga": "/img/real-jeremy-lalrinnunga.webp",
  "jhulan-goswami": "/img/real-jhulan-goswami.webp",
  "jimmy-george": "/img/real-jimmy-george.webp",
  "jinson-johnson": "/img/real-jinson-johnson.webp",
  "jisna-mathew": "/img/real-jisna-mathew.webp",
  "jitender-singh": "/img/real-jitender-singh.webp",
  "jitu-rai": "/img/real-jitu-rai.webp",
  "joginder-singh-dhanaor": "/img/real-joginder-singh-dhanaor.webp",
  "joseph-phillips": "/img/real-joseph-phillips.webp",
  "joydeep-karmakar": "/img/real-joydeep-karmakar.webp",
  "jugraj-singh-1996": "/img/real-jugraj-singh-1996.webp",
  "jumma-khan": "/img/real-jumma-khan.webp",
  "jumma-khan-jr": "/img/real-jumma-khan-jr.webp",
  "jwala-gutta": "/img/real-jwala-gutta.webp",
  "jyoti-randhawa": "/img/real-jyoti-randhawa.webp",
  "jyoti-sunita-kullu": "/img/real-jyoti-sunita-kullu.webp",
  "k-j-kapil-dev": "/img/real-k-j-kapil-dev.webp",
  "k-m-beenamol": "/img/real-k-m-beenamol.webp",
  "k-m-binu": "/img/real-k-m-binu.webp",
  "k-p-thakkar": "/img/real-k-p-thakkar.webp",
  "k-srikanth": "/img/real-k-srikanth.webp",
  "kalpana-devi": "/img/real-kalpana-devi.webp",
  "kalyani-dhokarikar": "/img/real-kalyani-dhokarikar.webp",
  "kapil-dev": "/img/real-kapil-dev.webp",
  "kapil-parmar": "/img/real-kapil-parmar.webp",
  "karman-thandi": "/img/real-karman-thandi.webp",
  "karn-sharma": "/img/real-karn-sharma.webp",
  "karni-singh-crown-prince-of-bikaner": "/img/real-karni-singh-crown-prince-of-bikaner.webp",
  "kartar-singh": "/img/real-kartar-singh.webp",
  "karthikeyan-murali": "/img/real-karthikeyan-murali.webp",
  "karun-nair": "/img/real-karun-nair.webp",
  "karuna-bhattacharya": "/img/real-karuna-bhattacharya.webp",
  "kashinath-naik": "/img/real-kashinath-naik.webp",
  "kasinatha-baskaran": "/img/real-kasinatha-baskaran.webp",
  "katya-ida-coelho": "/img/real-katya-ida-coelho.webp",
  "kavita-raut": "/img/real-kavita-raut.webp",
  "kavitha-selvaraj": "/img/real-kavitha-selvaraj.webp",
  "khaleel-ahmed": "/img/real-khaleel-ahmed.webp",
  "khalid-jamil": "/img/real-khalid-jamil.webp",
  "khashaba-dadasaheb-jadhav": "/img/real-khashaba-dadasaheb-jadhav.webp",
  "khershed-meherhomji": "/img/real-khershed-meherhomji.webp",
  "kheta-ram": "/img/real-kheta-ram.webp",
  "khondkar-nasim-ahmed": "/img/real-khondkar-nasim-ahmed.webp",
  "khushbir-kaur": "/img/real-khushbir-kaur.webp",
  "kiran-bishnoi": "/img/real-kiran-bishnoi.webp",
  "kiran-more": "/img/real-kiran-more.webp",
  "kishan-lal": "/img/real-kishan-lal.webp",
  "kl-rahul": "/img/real-kl-rahul.webp",
  "koneru-humpy": "/img/real-koneru-humpy.webp",
  "kranti-goud": "/img/real-kranti-goud.webp",
  "krishan-pathak": "/img/real-krishan-pathak.webp",
  "krishna-poonia": "/img/real-krishna-poonia.webp",
  "krishnamachari-srikkanth": "/img/real-krishnamachari-srikkanth.webp",
  "krishnan-nair-ajayan": "/img/real-krishnan-nair-ajayan.webp",
  "krishnan-sasikiran": "/img/real-krishnan-sasikiran.webp",
  "krunal-pandya": "/img/real-krunal-pandya.webp",
  "kuldeep-yadav": "/img/real-kuldeep-yadav.webp",
  "kumar-nitesh": "/img/real-kumar-nitesh.webp",
  "kunhu-muhammed": "/img/real-kunhu-muhammed.webp",
  "kushal-dalal": "/img/real-kushal-dalal.webp",
  "labh-singh": "/img/real-labh-singh.webp",
  "lajja-goswami": "/img/real-lajja-goswami.webp",
  "lakshmipathy-balaji": "/img/real-lakshmipathy-balaji.webp",
  "lakshya-sen": "/img/real-lakshya-sen.webp",
  "lala-amarnath": "/img/real-lala-amarnath.webp",
  "lalchand-rajput": "/img/real-lalchand-rajput.webp",
  "lalit-upadhyay": "/img/real-lalit-upadhyay.webp",
  "lalita-babar": "/img/real-lalita-babar.webp",
  "lalkamal-bhowmick": "/img/real-lalkamal-bhowmick.webp",
  "lallianzuala-chhangte": "/img/real-lallianzuala-chhangte.webp",
  "lalremsiami": "/img/real-lalremsiami.webp",
  "lalrindika-ralte": "/img/real-lalrindika-ralte.webp",
  "lalrozama-fanai": "/img/real-lalrozama-fanai.webp",
  "lawrie-fernandes": "/img/real-lawrie-fernandes.webp",
  "laxman-sivaramakrishnan": "/img/real-laxman-sivaramakrishnan.webp",
  "laxmikant-kattimani": "/img/real-laxmikant-kattimani.webp",
  "leon-luke-mendonca": "/img/real-leon-luke-mendonca.webp",
  "lester-fernandez": "/img/real-lester-fernandez.webp",
  "limba-ram": "/img/real-limba-ram.webp",
  "loretta-d-souza": "/img/real-loretta-d-souza.webp",
  "lovely-choubey": "/img/real-lovely-choubey.webp",
  "lovepreet-singh": "/img/real-lovepreet-singh.webp",
  "m-a-prajusha": "/img/real-m-a-prajusha.webp",
  "m-bimoljit-singh": "/img/real-m-bimoljit-singh.webp",
  "m-l-jaisimha": "/img/real-m-l-jaisimha.webp",
  "m-p-jabir": "/img/real-m-p-jabir.webp",
  "m-r-lalith-babu": "/img/real-m-r-lalith-babu.webp",
  "m-s-k-prasad": "/img/real-m-s-k-prasad.webp",
  "m-venkataramana": "/img/real-m-venkataramana.webp",
  "maana-patel": "/img/real-maana-patel.webp",
  "madan-lal-cricket": "/img/real-madan-lal-cricket.webp",
  "madhumita-bisht": "/img/real-madhumita-bisht.webp",
  "madhurika-patkar": "/img/real-madhurika-patkar.webp",
  "magesh-chandran-panchanathan": "/img/real-magesh-chandran-panchanathan.webp",
  "mahesh-bhupathi": "/img/real-mahesh-bhupathi.webp",
  "major-dhyan-chand-singh": "/img/real-major-dhyan-chand-singh.webp",
  "malathi-krishnamurthy-holla": "/img/real-malathi-krishnamurthy-holla.webp",
  "malay-kumar-lahiri": "/img/real-malay-kumar-lahiri.webp",
  "malvika-bansod": "/img/real-malvika-bansod.webp",
  "mamatha-poojary": "/img/real-mamatha-poojary.webp",
  "mamta-kharab": "/img/real-mamta-kharab.webp",
  "manandeep-singh": "/img/real-manandeep-singh.webp",
  "manasi-girishchandra-joshi": "/img/real-manasi-girishchandra-joshi.webp",
  "manavjit-singh-sandhu": "/img/real-manavjit-singh-sandhu.webp",
  "mandar-rao-desai": "/img/real-mandar-rao-desai.webp",
  "mandeep-jangra": "/img/real-mandeep-jangra.webp",
  "mandeep-kaur-athletics": "/img/real-mandeep-kaur-athletics.webp",
  "mandeep-singh-cricket": "/img/real-mandeep-singh-cricket.webp",
  "mandeep-singh-hockey": "/img/real-mandeep-singh-hockey.webp",
  "mangal-singh-champia": "/img/real-mangal-singh-champia.webp",
  "manika-batra": "/img/real-manika-batra.webp",
  "manish-kaushik": "/img/real-manish-kaushik.webp",
  "manish-narwal": "/img/real-manish-narwal.webp",
  "manish-pandey": "/img/real-manish-pandey.webp",
  "manisha-ramadass": "/img/real-manisha-ramadass.webp",
  "manisha-wrestling": "/img/real-manisha-wrestling.webp",
  "manjeet-kaur": "/img/real-manjeet-kaur.webp",
  "manjit-singh-football": "/img/real-manjit-singh-football.webp",
  "manjusha-kanwar": "/img/real-manjusha-kanwar.webp",
  "manna-singh": "/img/real-manna-singh.webp",
  "manoj-kumar": "/img/real-manoj-kumar.webp",
  "manoj-prabhakar": "/img/real-manoj-prabhakar.webp",
  "manoj-sarkar": "/img/real-manoj-sarkar.webp",
  "manoj-tiwary": "/img/real-manoj-tiwary.webp",
  "manpreet-gony": "/img/real-manpreet-gony.webp",
  "manpreet-singh-hockey": "/img/real-manpreet-singh-hockey.webp",
  "mansher-singh": "/img/real-mansher-singh.webp",
  "mansoor-ali-khan-pataudi": "/img/real-mansoor-ali-khan-pataudi.webp",
  "mantu-ghosh": "/img/real-mantu-ghosh.webp",
  "mariappa-kempaiah": "/img/real-mariappa-kempaiah.webp",
  "mariyappan-thangavelu": "/img/real-mariyappan-thangavelu.webp",
  "mary-d-souza-sequeira": "/img/real-mary-d-souza-sequeira.webp",
  "masoom": "/img/real-masoom.webp",
  "mausam-khatri": "/img/real-mausam-khatri.webp",
  "maxwell-trevor": "/img/real-maxwell-trevor.webp",
  "mayank-agarwal": "/img/real-mayank-agarwal.webp",
  "maymol-rocky": "/img/real-maymol-rocky.webp",
  "mayookha-johny": "/img/real-mayookha-johny.webp",
  "meena-kumari-weightlifting": "/img/real-meena-kumari-weightlifting.webp",
  "meghna-singh": "/img/real-meghna-singh.webp",
  "mehar-chand-dhawan": "/img/real-mehar-chand-dhawan.webp",
  "mehrajuddin-wadoo": "/img/real-mehrajuddin-wadoo.webp",
  "mehtab-hossain": "/img/real-mehtab-hossain.webp",
  "mehuli-ghosh": "/img/real-mehuli-ghosh.webp",
  "mercy-kuttan": "/img/real-mercy-kuttan.webp",
  "michael-kindo": "/img/real-michael-kindo.webp",
  "minnu-mani": "/img/real-minnu-mani.webp",
  "mir-ranjan-negi": "/img/real-mir-ranjan-negi.webp",
  "mithali-raj": "/img/real-mithali-raj.webp",
  "mohammad-azharuddin": "/img/real-mohammad-azharuddin.webp",
  "mohammad-hussamuddin": "/img/real-mohammad-hussamuddin.webp",
  "mohammad-nissar": "/img/real-mohammad-nissar.webp",
  "mohammad-sajid-dhot": "/img/real-mohammad-sajid-dhot.webp",
  "mohammed-rafi": "/img/real-mohammed-rafi.webp",
  "mohammed-rahmatullah": "/img/real-mohammed-rahmatullah.webp",
  "mohammed-riaz": "/img/real-mohammed-riaz.webp",
  "mohammed-shami": "/img/real-mohammed-shami.webp",
  "mohammed-siraj": "/img/real-mohammed-siraj.webp",
  "mohammed-sleem": "/img/real-mohammed-sleem.webp",
  "mohammed-zulfiqaruddin": "/img/real-mohammed-zulfiqaruddin.webp",
  "mohan-ukkrapandian": "/img/real-mohan-ukkrapandian.webp",
  "mohinder-amarnath": "/img/real-mohinder-amarnath.webp",
  "mohinder-singh-gill": "/img/real-mohinder-singh-gill.webp",
  "mohinder-singh-hockey": "/img/real-mohinder-singh-hockey.webp",
  "mohit-chillar": "/img/real-mohit-chillar.webp",
  "mohit-grewal": "/img/real-mohit-grewal.webp",
  "mona-agarwal": "/img/real-mona-agarwal.webp",
  "monika-malik": "/img/real-monika-malik.webp",
  "mouma-das": "/img/real-mouma-das.webp",
  "ms-dhoni": "/img/real-ms-dhoni.webp",
  "muhammed-anas": "/img/real-muhammed-anas.webp",
  "mukhtiar-singh": "/img/real-mukhtiar-singh.webp",
  "munaf-patel": "/img/real-munaf-patel.webp",
  "muniswamy-venu": "/img/real-muniswamy-venu.webp",
  "murali-kartik": "/img/real-murali-kartik.webp",
  "murali-vijay": "/img/real-murali-vijay.webp",
  "murlikant-petkar": "/img/real-murlikant-petkar.webp",
  "mushtaq-ali": "/img/real-mushtaq-ali.webp",
  "mustafa-ghouse": "/img/real-mustafa-ghouse.webp",
  "nadeem-iqbal": "/img/real-nadeem-iqbal.webp",
  "naman-ojha": "/img/real-naman-ojha.webp",
  "namita-chandel": "/img/real-namita-chandel.webp",
  "nandu-m-natekar": "/img/real-nandu-m-natekar.webp",
  "narsingh-pancham-yadav": "/img/real-narsingh-pancham-yadav.webp",
  "natasha-palha": "/img/real-natasha-palha.webp",
  "navdeep-singh": "/img/real-navdeep-singh.webp",
  "naveen-jindal": "/img/real-naveen-jindal.webp",
  "naveen-kumar-athletics": "/img/real-naveen-kumar-athletics.webp",
  "naveen-malik": "/img/real-naveen-malik.webp",
  "navjot-singh-sidhu": "/img/real-navjot-singh-sidhu.webp",
  "navneet-gautam": "/img/real-navneet-gautam.webp",
  "navneet-kaur": "/img/real-navneet-kaur.webp",
  "navneet-singh": "/img/real-navneet-singh.webp",
  "nayana-james": "/img/real-nayana-james.webp",
  "nayanmoni-saikia": "/img/real-nayanmoni-saikia.webp",
  "neena-varakil": "/img/real-neena-varakil.webp",
  "neha-ahuja": "/img/real-neha-ahuja.webp",
  "neha-goyal": "/img/real-neha-goyal.webp",
  "neha-rathi": "/img/real-neha-rathi.webp",
  "neville-d-souza": "/img/real-neville-d-souza.webp",
  "ngangom-bala-devi": "/img/real-ngangom-bala-devi.webp",
  "nidhi-buley": "/img/real-nidhi-buley.webp",
  "nihal-sarin": "/img/real-nihal-sarin.webp",
  "nihal-singh": "/img/real-nihal-singh.webp",
  "nikhat-zareen": "/img/real-nikhat-zareen.webp",
  "nikhil-kanetkar": "/img/real-nikhil-kanetkar.webp",
  "nikhil-nandy": "/img/real-nikhil-nandy.webp",
  "nilakanta-sharma": "/img/real-nilakanta-sharma.webp",
  "nilesh-kulkarni": "/img/real-nilesh-kulkarni.webp",
  "nilima-ghose": "/img/real-nilima-ghose.webp",
  "nirmal-chettri": "/img/real-nirmal-chettri.webp",
  "nirmala-sheoran": "/img/real-nirmala-sheoran.webp",
  "nirupama-sanjeev": "/img/real-nirupama-sanjeev.webp",
  "nisha-mohota": "/img/real-nisha-mohota.webp",
  "nisha-warsi": "/img/real-nisha-warsi.webp",
  "nishad-kumar": "/img/real-nishad-kumar.webp",
  "nishu-kumar": "/img/real-nishu-kumar.webp",
  "nitendra-singh-rawat": "/img/real-nitendra-singh-rawat.webp",
  "nithya-sre-sivan": "/img/real-nithya-sre-sivan.webp",
  "nitish-kumar-reddy": "/img/real-nitish-kumar-reddy.webp",
  "nitu-ghanghas": "/img/real-nitu-ghanghas.webp",
  "noel-wilson": "/img/real-noel-wilson.webp",
  "nongmaithem-ratanbala-devi": "/img/real-nongmaithem-ratanbala-devi.webp",
  "noufal-pn": "/img/real-noufal-pn.webp",
  "o-chandrashekar": "/img/real-o-chandrashekar.webp",
  "o-p-jaisha": "/img/real-o-p-jaisha.webp",
  "oinam-bembem-devi": "/img/real-oinam-bembem-devi.webp",
  "ojas-pravin-deotale": "/img/real-ojas-pravin-deotale.webp",
  "om-prakash-singh": "/img/real-om-prakash-singh.webp",
  "omkar-singh": "/img/real-omkar-singh.webp",
  "p-c-thulasi": "/img/real-p-c-thulasi.webp",
  "p-ganesan": "/img/real-p-ganesan.webp",
  "p-iniyan": "/img/real-p-iniyan.webp",
  "p-k-banerjee": "/img/real-p-k-banerjee.webp",
  "p-u-chitra": "/img/real-p-u-chitra.webp",
  "p-v-ramana": "/img/real-p-v-ramana.webp",
  "pangambam-nilakomol-singh": "/img/real-pangambam-nilakomol-singh.webp",
  "pankaj-advani": "/img/real-pankaj-advani.webp",
  "pappachen-pradeep": "/img/real-pappachen-pradeep.webp",
  "paramjeet-samota": "/img/real-paramjeet-samota.webp",
  "paras-mhambrey": "/img/real-paras-mhambrey.webp",
  "pardeep-narwal": "/img/real-pardeep-narwal.webp",
  "pargat-singh": "/img/real-pargat-singh.webp",
  "parimarjan-negi": "/img/real-parimarjan-negi.webp",
  "parneet-kaur": "/img/real-parneet-kaur.webp",
  "parthiv-patel": "/img/real-parthiv-patel.webp",
  "parul-parmar": "/img/real-parul-parmar.webp",
  "parupalli-kashyap": "/img/real-parupalli-kashyap.webp",
  "parveen-rana": "/img/real-parveen-rana.webp",
  "parvez-rasool": "/img/real-parvez-rasool.webp",
  "pawan-malik": "/img/real-pawan-malik.webp",
  "pawan-sehrawat": "/img/real-pawan-sehrawat.webp",
  "pentala-harikrishna": "/img/real-pentala-harikrishna.webp",
  "peter-thangaraj": "/img/real-peter-thangaraj.webp",
  "phiroze-palia": "/img/real-phiroze-palia.webp",
  "pinki-singh": "/img/real-pinki-singh.webp",
  "piyush-chawla": "/img/real-piyush-chawla.webp",
  "pooja-dhanda": "/img/real-pooja-dhanda.webp",
  "pooja-gehlot": "/img/real-pooja-gehlot.webp",
  "pooja-pooja": "/img/real-pooja-pooja.webp",
  "pooja-surve": "/img/real-pooja-surve.webp",
  "pooja-vastrakar": "/img/real-pooja-vastrakar.webp",
  "poojashree-venkatesha": "/img/real-poojashree-venkatesha.webp",
  "poonam-yadav": "/img/real-poonam-yadav.webp",
  "poulomi-ghatak": "/img/real-poulomi-ghatak.webp",
  "prabhjot-singh": "/img/real-prabhjot-singh.webp",
  "prabhsukhan-singh-gill": "/img/real-prabhsukhan-singh-gill.webp",
  "prachi-tehlan": "/img/real-prachi-tehlan.webp",
  "prachi-yadav": "/img/real-prachi-yadav.webp",
  "pragnya-mohan": "/img/real-pragnya-mohan.webp",
  "pragyan-ojha": "/img/real-pragyan-ojha.webp",
  "prajakta-sawant": "/img/real-prajakta-sawant.webp",
  "prakash-padukone": "/img/real-prakash-padukone.webp",
  "pramila-aiyappa": "/img/real-pramila-aiyappa.webp",
  "pramod-bhagat": "/img/real-pramod-bhagat.webp", // pre-existing file — conversion skipped (collision)
  "pranab-bardhan": "/img/real-pranab-bardhan.webp",
  "pranati-mishra": "/img/real-pranati-mishra.webp",
  "pranav-anand": "/img/real-pranav-anand.webp",
  "pranav-soorma": "/img/real-pranav-soorma.webp",
  "pranav-v": "/img/real-pranav-v.webp",
  "pranesh-m": "/img/real-pranesh-m.webp",
  "prarthana-thombare": "/img/real-prarthana-thombare.webp",
  "prasanta-karmakar": "/img/real-prasanta-karmakar.webp",
  "prashanti-singh": "/img/real-prashanti-singh.webp",
  "prasidh-krishna": "/img/real-prasidh-krishna.webp",
  "pratika-rawal": "/img/real-pratika-rawal.webp",
  "pratima-singh": "/img/real-pratima-singh.webp",
  "praveen-chithravel": "/img/real-praveen-chithravel.webp",
  "praveen-kumar-2003": "/img/real-praveen-kumar-2003.webp",
  "praveen-kumar-cricket": "/img/real-praveen-kumar-cricket.webp",
  "praveen-kumar-sobti": "/img/real-praveen-kumar-sobti.webp",
  "praveen-thipsay": "/img/real-praveen-thipsay.webp",
  "pravin-amre": "/img/real-pravin-amre.webp",
  "preeja-sreedharan": "/img/real-preeja-sreedharan.webp",
  "preethi-pal": "/img/real-preethi-pal.webp",
  "princepal-singh": "/img/real-princepal-singh.webp",
  "pritam-kotal": "/img/real-pritam-kotal.webp",
  "prithipal-singh": "/img/real-prithipal-singh.webp",
  "prithu-gupta": "/img/real-prithu-gupta.webp",
  "prithvi-shaw": "/img/real-prithvi-shaw.webp",
  "priyanka-goswami": "/img/real-priyanka-goswami.webp",
  "priyanka-roy": "/img/real-priyanka-roy.webp",
  "probir-sen": "/img/real-probir-sen.webp",
  "pullela-gopichand": "/img/real-pullela-gopichand.webp",
  "punam-yadav": "/img/real-punam-yadav.webp",
  "purnima-hembram": "/img/real-purnima-hembram.webp",
  "purnima-mahato": "/img/real-purnima-mahato.webp",
  "r-d-singh": "/img/real-r-d-singh.webp",
  "r-laldanmawia": "/img/real-r-laldanmawia.webp",
  "rabichandra-moirangthem": "/img/real-rabichandra-moirangthem.webp",
  "radha-yadav": "/img/real-radha-yadav.webp",
  "raghbir-singh-bhola": "/img/real-raghbir-singh-bhola.webp",
  "rahamatulla-molla": "/img/real-rahamatulla-molla.webp",
  "rahi-sarnobot": "/img/real-rahi-sarnobot.webp",
  "rahul-bajaj": "/img/real-rahul-bajaj.webp",
  "rahul-banerjee": "/img/real-rahul-banerjee.webp",
  "rahul-bheke": "/img/real-rahul-bheke.webp",
  "rahul-dravid": "/img/real-rahul-dravid.webp",
  "rahul-praveen": "/img/real-rahul-praveen.webp",
  "rahul-srivatshav": "/img/real-rahul-srivatshav.webp",
  "raj-kumar-badminton": "/img/real-raj-kumar-badminton.webp",
  "raj-kumar-mehra": "/img/real-raj-kumar-mehra.webp",
  "raj-kumari": "/img/real-raj-kumari.webp",
  "raja-rithvik-r": "/img/real-raja-rithvik-r.webp",
  "rajani-etimarpu": "/img/real-rajani-etimarpu.webp",
  "rajat-chauhan": "/img/real-rajat-chauhan.webp",
  "rajeshwari-dholakia": "/img/real-rajeshwari-dholakia.webp",
  "rajeshwari-gayakwad": "/img/real-rajeshwari-gayakwad.webp",
  "rajinder-singh-rahelu": "/img/real-rajinder-singh-rahelu.webp",
  "rajiv-tomar": "/img/real-rajiv-tomar.webp",
  "raju-bhavsar": "/img/real-raju-bhavsar.webp",
  "rakesh-kumar-archery": "/img/real-rakesh-kumar-archery.webp",
  "rakesh-kumar-equestrian": "/img/real-rakesh-kumar-equestrian.webp",
  "ram-singh-yadav": "/img/real-ram-singh-yadav.webp",
  "ramachandran-ramesh": "/img/real-ramachandran-ramesh.webp",
  "raman-lamba": "/img/real-raman-lamba.webp",
  "ramesh-krishnan": "/img/real-ramesh-krishnan.webp",
  "ramesh-kumar-kabaddi": "/img/real-ramesh-kumar-kabaddi.webp",
  "ramesh-kumar-wrestling": "/img/real-ramesh-kumar-wrestling.webp",
  "rameshbabu-praggnanandhaa": "/img/real-rameshbabu-praggnanandhaa.webp",
  "rameshbabu-vaishali": "/img/real-rameshbabu-vaishali.webp",
  "ramit-tandon": "/img/real-ramit-tandon.webp",
  "ramita-jindal": "/img/real-ramita-jindal.webp",
  "ramkumar-ramanathan": "/img/real-ramkumar-ramanathan.webp",
  "randhir-singh-shooting": "/img/real-randhir-singh-shooting.webp",
  "rani-rampal": "/img/real-rani-rampal.webp",
  "raunak-sadhwani": "/img/real-raunak-sadhwani.webp",
  "ravi-kumar-football": "/img/real-ravi-kumar-football.webp",
  "ravi-kumar-katulu": "/img/real-ravi-kumar-katulu.webp",
  "ravi-kumar-shooting": "/img/real-ravi-kumar-shooting.webp",
  "ravi-shastri": "/img/real-ravi-shastri.webp",
  "ravichandran-ashwin": "/img/real-ravichandran-ashwin.webp",
  "ravinder-singh": "/img/real-ravinder-singh.webp",
  "ravindra-jadeja": "/img/real-ravindra-jadeja.webp",
  "ravisrinivasan-sai-kishore": "/img/real-ravisrinivasan-sai-kishore.webp",
  "rekha-mundphan": "/img/real-rekha-mundphan.webp",
  "renedy-singh": "/img/real-renedy-singh.webp",
  "renjith-maheshwary": "/img/real-renjith-maheshwary.webp",
  "renuka-singh": "/img/real-renuka-singh.webp",
  "riaz-ahmed": "/img/real-riaz-ahmed.webp",
  "richa-ghosh": "/img/real-richa-ghosh.webp",
  "rikin-pethani": "/img/real-rikin-pethani.webp",
  "rishabh-pant": "/img/real-rishabh-pant.webp",
  "rishika-sunkara": "/img/real-rishika-sunkara.webp",
  "ritu-negi": "/img/real-ritu-negi.webp",
  "ritu-rani-hockey": "/img/real-ritu-rani-hockey.webp",
  "robert-lalthalma": "/img/real-robert-lalthalma.webp",
  "robin-singh-1963": "/img/real-robin-singh-1963.webp",
  "robin-singh-football": "/img/real-robin-singh-football.webp",
  "robin-uthappa": "/img/real-robin-uthappa.webp",
  "roger-binny": "/img/real-roger-binny.webp",
  "rohan-bopanna": "/img/real-rohan-bopanna.webp",
  "rohan-gavaskar": "/img/real-rohan-gavaskar.webp",
  "rohit-bakshi": "/img/real-rohit-bakshi.webp",
  "rohit-sharma": "/img/real-rohit-sharma.webp",
  "rohit-tokas": "/img/real-rohit-tokas.webp",
  "romeo-fernandes": "/img/real-romeo-fernandes.webp",
  "romeo-james": "/img/real-romeo-james.webp",
  "ronald-vernieux": "/img/real-ronald-vernieux.webp",
  "ronaldo-laitonjam": "/img/real-ronaldo-laitonjam.webp",
  "ronjan-sodhi": "/img/real-ronjan-sodhi.webp",
  "roopa-unnikrishnan": "/img/real-roopa-unnikrishnan.webp",
  "rubina-francis": "/img/real-rubina-francis.webp",
  "ruivah-hormipam": "/img/real-ruivah-hormipam.webp",
  "rumeli-dhar": "/img/real-rumeli-dhar.webp",
  "rupa-rani-tirkey": "/img/real-rupa-rani-tirkey.webp",
  "rushmi-chakravarthi": "/img/real-rushmi-chakravarthi.webp",
  "ruthvika-shivani": "/img/real-ruthvika-shivani.webp",
  "rutuja-bhosale": "/img/real-rutuja-bhosale.webp",
  "ruturaj-gaikwad": "/img/real-ruturaj-gaikwad.webp",
  "ryan-williams": "/img/real-ryan-williams.webp",
  "rythym-sangwan": "/img/real-rythym-sangwan.webp",
  "s-k-uthappa": "/img/real-s-k-uthappa.webp",
  "s-l-narayanan": "/img/real-s-l-narayanan.webp",
  "s-p-sethuraman": "/img/real-s-p-sethuraman.webp",
  "s-sreesanth": "/img/real-s-sreesanth.webp",
  "s-v-sunil": "/img/real-s-v-sunil.webp",
  "saba-anjum-karim": "/img/real-saba-anjum-karim.webp",
  "sabari-karthik": "/img/real-sabari-karthik.webp",
  "sabbhineni-meghana": "/img/real-sabbhineni-meghana.webp",
  "saboo": "/img/real-saboo.webp",
  "sachin-sarjerao-khilari": "/img/real-sachin-sarjerao-khilari.webp",
  "sachin-tendulkar": "/img/real-sachin-tendulkar.webp",
  "sagar-ahlawat": "/img/real-sagar-ahlawat.webp",
  "sahaj-grover": "/img/real-sahaj-grover.webp",
  "sahal-abdul-samad": "/img/real-sahal-abdul-samad.webp",
  "sahu-mewalal": "/img/real-sahu-mewalal.webp",
  "sai-praneeth-bhamidipati": "/img/real-sai-praneeth-bhamidipati.webp",
  "sailen-manna": "/img/real-sailen-manna.webp",
  "sajan-prakash": "/img/real-sajan-prakash.webp",
  "saji-thomas": "/img/real-saji-thomas.webp",
  "saketh-myneni": "/img/real-saketh-myneni.webp",
  "sakshi-chaudhary": "/img/real-sakshi-chaudhary.webp",
  "sakshi-kumari": "/img/real-sakshi-kumari.webp",
  "salam-ranjan-singh": "/img/real-salam-ranjan-singh.webp",
  "salima-tete": "/img/real-salima-tete.webp",
  "samar-banerjee": "/img/real-samar-banerjee.webp",
  "samaresh-jung": "/img/real-samaresh-jung.webp",
  "sameer-mon": "/img/real-sameer-mon.webp",
  "samir-subash-naik": "/img/real-samir-subash-naik.webp",
  "sanam-singh": "/img/real-sanam-singh.webp",
  "sandeep-chaudhary": "/img/real-sandeep-chaudhary.webp",
  "sandeep-kumar-archery": "/img/real-sandeep-kumar-archery.webp",
  "sandeep-kumar-athletics": "/img/real-sandeep-kumar-athletics.webp",
  "sandeep-nangal-ambian": "/img/real-sandeep-nangal-ambian.webp",
  "sandeep-patil": "/img/real-sandeep-patil.webp",
  "sandeep-sejwal": "/img/real-sandeep-sejwal.webp",
  "sandeep-singh-hockey": "/img/real-sandeep-singh-hockey.webp",
  "sandeep-singh-maan": "/img/real-sandeep-singh-maan.webp",
  "sandeep-tomar": "/img/real-sandeep-tomar.webp",
  "sandesh-jhingan": "/img/real-sandesh-jhingan.webp",
  "sandhiya-ranganathan": "/img/real-sandhiya-ranganathan.webp",
  "sandhyarani-devi-wangkhem": "/img/real-sandhyarani-devi-wangkhem.webp",
  "sandip-nandy": "/img/real-sandip-nandy.webp",
  "sandipan-chanda": "/img/real-sandipan-chanda.webp",
  "sania-mirza": "/img/real-sania-mirza.webp",
  "sanil-shetty": "/img/real-sanil-shetty.webp",
  "sanjay-bangar": "/img/real-sanjay-bangar.webp",
  "sanjay-kumar": "/img/real-sanjay-kumar.webp",
  "sanjay-rana": "/img/real-sanjay-rana.webp",
  "sanjeev-rajput": "/img/real-sanjeev-rajput.webp",
  "sanjeev-sharma": "/img/real-sanjeev-sharma.webp",
  "sanjivani-jadhav": "/img/real-sanjivani-jadhav.webp",
  "sanju-pradhan": "/img/real-sanju-pradhan.webp",
  "sanju-samson": "/img/real-sanju-samson.webp",
  "sanket-sargar": "/img/real-sanket-sargar.webp",
  "santosh-kashyap": "/img/real-santosh-kashyap.webp",
  "saptarshi-roy": "/img/real-saptarshi-roy.webp",
  "sarabjot-singh": "/img/real-sarabjot-singh.webp",
  "saraswati-rout": "/img/real-saraswati-rout.webp",
  "satbir-singh": "/img/real-satbir-singh.webp",
  "sathi-geetha": "/img/real-sathi-geetha.webp",
  "sathish-sivalingam": "/img/real-sathish-sivalingam.webp",
  "sathiyan-gnanasekaran": "/img/real-sathiyan-gnanasekaran.webp",
  "sathya-krishnamurthi": "/img/real-sathya-krishnamurthi.webp",
  "satiyasen-singh": "/img/real-satiyasen-singh.webp",
  "satnam-singh-bhamara": "/img/real-satnam-singh-bhamara.webp",
  "satpal-singh": "/img/real-satpal-singh.webp",
  "satwiksairaj-rankireddy": "/img/real-satwiksairaj-rankireddy.webp",
  "satyadev-prasad": "/img/real-satyadev-prasad.webp",
  "satyawart-kadian": "/img/real-satyawart-kadian.webp",
  "saumik-dey": "/img/real-saumik-dey.webp",
  "saurabh-chaudhary": "/img/real-saurabh-chaudhary.webp",
  "saurabh-tiwary": "/img/real-saurabh-tiwary.webp",
  "saurav-ghosal": "/img/real-saurav-ghosal.webp",
  "savita-punia": "/img/real-savita-punia.webp",
  "savitha-shri-baskar": "/img/real-savitha-shri-baskar.webp",
  "seema-antil": "/img/real-seema-antil.webp",
  "selwyn-fernandes": "/img/real-selwyn-fernandes.webp",
  "shabbir-ali": "/img/real-shabbir-ali.webp",
  "shaili-singh": "/img/real-shaili-singh.webp",
  "shamini-kumaresan": "/img/real-shamini-kumaresan.webp",
  "shamsher-singh": "/img/real-shamsher-singh.webp",
  "shankarrao-thorat": "/img/real-shankarrao-thorat.webp",
  "shantha-rangaswamy": "/img/real-shantha-rangaswamy.webp",
  "shanti-mullick": "/img/real-shanti-mullick.webp",
  "sharad-kumar": "/img/real-sharad-kumar.webp",
  "sharath-gayakwad": "/img/real-sharath-gayakwad.webp",
  "sharath-kamal": "/img/real-sharath-kamal.webp",
  "shardul-gagare": "/img/real-shardul-gagare.webp",
  "sheena-varkey": "/img/real-sheena-varkey.webp",
  "shiba-maggon": "/img/real-shiba-maggon.webp",
  "shikha-pandey": "/img/real-shikha-pandey.webp",
  "shikha-tandon": "/img/real-shikha-tandon.webp",
  "shikha-uberoi": "/img/real-shikha-uberoi.webp",
  "shikhar-dhawan": "/img/real-shikhar-dhawan.webp",
  "shilpa-gupta": "/img/real-shilpa-gupta.webp",
  "shiny-abraham": "/img/real-shiny-abraham.webp",
  "shiv-chowrasia": "/img/real-shiv-chowrasia.webp",
  "shiv-kapur": "/img/real-shiv-kapur.webp",
  "shiva-keshavan": "/img/real-shiva-keshavan.webp",
  "shiva-thapa": "/img/real-shiva-thapa.webp",
  "shivam-dube": "/img/real-shivam-dube.webp",
  "shivani-kataria": "/img/real-shivani-kataria.webp",
  "shree-charani": "/img/real-shree-charani.webp",
  "shreyas-iyer": "/img/real-shreyas-iyer.webp",
  "shreyasi-singh": "/img/real-shreyasi-singh.webp",
  "shruti-kotwal": "/img/real-shruti-kotwal.webp",
  "shubhankar-sharma": "/img/real-shubhankar-sharma.webp",
  "shubman-gill": "/img/real-shubman-gill.webp",
  "shushila-likmabam": "/img/real-shushila-likmabam.webp",
  "shweta-chaudhry": "/img/real-shweta-chaudhry.webp",
  "shyaam-nikhil-p": "/img/real-shyaam-nikhil-p.webp",
  "siddhanth-thingalaya": "/img/real-siddhanth-thingalaya.webp",
  "sidhartha-babu": "/img/real-sidhartha-babu.webp",
  "sift-kaur-samra": "/img/real-sift-kaur-samra.webp",
  "sikki-reddy": "/img/real-sikki-reddy.webp",
  "simran-sharma": "/img/real-simran-sharma.webp",
  "sini-jose": "/img/real-sini-jose.webp",
  "smit-singh": "/img/real-smit-singh.webp",
  "smriti-mandhana": "/img/real-smriti-mandhana.webp",
  "sneh-rana": "/img/real-sneh-rana.webp",
  "snehal-pradhan": "/img/real-snehal-pradhan.webp",
  "soma-biswas": "/img/real-soma-biswas.webp",
  "somdev-devvarman": "/img/real-somdev-devvarman.webp",
  "sonalben-patel": "/img/real-sonalben-patel.webp",
  "sonali-vishnu-shingate": "/img/real-sonali-vishnu-shingate.webp",
  "sonam-malik": "/img/real-sonam-malik.webp",
  "sonika-kaliraman": "/img/real-sonika-kaliraman.webp",
  "sonika-tandi": "/img/real-sonika-tandi.webp",
  "sorabji-colah": "/img/real-sorabji-colah.webp",
  "soumya-guguloth": "/img/real-soumya-guguloth.webp",
  "soumyajit-ghosh": "/img/real-soumyajit-ghosh.webp",
  "sourabh-varma": "/img/real-sourabh-varma.webp",
  "sourav-ganguly": "/img/real-sourav-ganguly.webp",
  "srabani-nanda": "/img/real-srabani-nanda.webp",
  "sradhanjali-samantaray": "/img/real-sradhanjali-samantaray.webp",
  "sreeja-akula": "/img/real-sreeja-akula.webp",
  "sreejesh-ravindran": "/img/real-sreejesh-ravindran.webp",
  "sreenath-aravind": "/img/real-sreenath-aravind.webp",
  "srinath-narayanan": "/img/real-srinath-narayanan.webp",
  "sriram-balaji": "/img/real-sriram-balaji.webp",
  "sriram-jha": "/img/real-sriram-jha.webp",
  "stany-g-a": "/img/real-stany-g-a.webp",
  "steven-dias": "/img/real-steven-dias.webp",
  "stuart-binny": "/img/real-stuart-binny.webp",
  "subashish-bose": "/img/real-subashish-bose.webp",
  "subhajit-saha": "/img/real-subhajit-saha.webp",
  "subhash-verma": "/img/real-subhash-verma.webp",
  "subramaniam-badrinath": "/img/real-subramaniam-badrinath.webp",
  "subrata-bhattacharya": "/img/real-subrata-bhattacharya.webp",
  "subrata-pal": "/img/real-subrata-pal.webp",
  "suchha-singh": "/img/real-suchha-singh.webp",
  "sudha-singh": "/img/real-sudha-singh.webp",
  "sudhir": "/img/real-sudhir.webp",
  "suhair-v-p": "/img/real-suhair-v-p.webp",
  "suhas-lalinakere-yathiraj": "/img/real-suhas-lalinakere-yathiraj.webp",
  "sukant-kadam": "/img/real-sukant-kadam.webp",
  "sukhjeet-singh-hockey": "/img/real-sukhjeet-singh-hockey.webp",
  "sulakshana-naik": "/img/real-sulakshana-naik.webp",
  "suma-shirur": "/img/real-suma-shirur.webp",
  "suman-rawat": "/img/real-suman-rawat.webp",
  "sumit-malik": "/img/real-sumit-malik.webp",
  "sumit-nagal": "/img/real-sumit-nagal.webp",
  "sumit-passi": "/img/real-sumit-passi.webp",
  "sumit-walmiki": "/img/real-sumit-walmiki.webp",
  "sunayna-kuruvilla": "/img/real-sunayna-kuruvilla.webp",
  "sundar-singh-gurjar": "/img/real-sundar-singh-gurjar.webp",
  "sunil-bahadur": "/img/real-sunil-bahadur.webp",
  "sunil-chhetri": "/img/real-sunil-chhetri.webp",
  "sunil-gavaskar": "/img/real-sunil-gavaskar.webp",
  "sunil-joshi": "/img/real-sunil-joshi.webp",
  "sunil-kumar": "/img/real-sunil-kumar-wrestling.webp",
  "sunil-kumar-wrestling": "/img/real-sunil-kumar-wrestling.webp",
  "sunita-godara": "/img/real-sunita-godara.webp",
  "sunitha-rao": "/img/real-sunitha-rao.webp",
  "suranjoy-singh": "/img/real-suranjoy-singh.webp",
  "surender-kumar": "/img/real-surender-kumar.webp",
  "suresh-raina": "/img/real-suresh-raina.webp",
  "suresh-sathya": "/img/real-suresh-sathya.webp",
  "surya-shekhar-ganguly": "/img/real-surya-shekhar-ganguly.webp",
  "suryakumar-yadav": "/img/real-suryakumar-yadav.webp",
  "suryansh-shedge": "/img/real-suryansh-shedge.webp",
  "sushil-kohli": "/img/real-sushil-kohli.webp",
  "sushila-chanu": "/img/real-sushila-chanu.webp",
  "sushma-verma": "/img/real-sushma-verma.webp",
  "swapna-barman": "/img/real-swapna-barman.webp",
  "sydney-jacob": "/img/real-sydney-jacob.webp",
  "syed-abdul-rahim": "/img/real-syed-abdul-rahim.webp",
  "syed-abdus-samad": "/img/real-syed-abdus-samad.webp",
  "syed-abid-ali": "/img/real-syed-abid-ali.webp",
  "syed-kirmani": "/img/real-syed-kirmani.webp",
  "syed-mohammad-hadi": "/img/real-syed-mohammad-hadi.webp",
  "syed-nabi": "/img/real-syed-nabi.webp",
  "syed-nayeemuddin": "/img/real-syed-nayeemuddin.webp",
  "syed-shahid-hakim": "/img/real-syed-shahid-hakim.webp",
  "t-p-padmanabhan-nair": "/img/real-t-p-padmanabhan-nair.webp",
  "taj-mohammad-sr": "/img/real-taj-mohammad-sr.webp",
  "tania-choudhury": "/img/real-tania-choudhury.webp",
  "tania-sachdev": "/img/real-tania-sachdev.webp",
  "tanisha-crasto": "/img/real-tanisha-crasto.webp",
  "taniya-bhatia": "/img/real-taniya-bhatia.webp",
  "tanvi-lad": "/img/real-tanvi-lad.webp",
  "tarundeep-rai": "/img/real-tarundeep-rai.webp",
  "tejaswini-sawant": "/img/real-tejaswini-sawant.webp",
  "thangarasu-natarajan": "/img/real-thangarasu-natarajan.webp",
  "thirush-kamini": "/img/real-thirush-kamini.webp",
  "thonakal-gopi": "/img/real-thonakal-gopi.webp",
  "thulasimathi-murugesan": "/img/real-thulasimathi-murugesan.webp",
  "tilak-varma": "/img/real-tilak-varma.webp",
  "tilakam-gopal": "/img/real-tilakam-gopal.webp",
  "tintu-lukka": "/img/real-tintu-lukka.webp",
  "tinu-yohannan": "/img/real-tinu-yohannan.webp",
  "tom-joseph": "/img/real-tom-joseph.webp",
  "treesa-jolly": "/img/real-treesa-jolly.webp",
  "trisha-deb": "/img/real-trisha-deb.webp",
  "tulika-maan": "/img/real-tulika-maan.webp",
  "tulsidas-balaram": "/img/real-tulsidas-balaram.webp",
  "tushar-deshpande": "/img/real-tushar-deshpande.webp",
  "udanta-singh": "/img/real-udanta-singh.webp",
  "udita-duhan": "/img/real-udita-duhan.webp",
  "uma-chetry": "/img/real-uma-chetry.webp",
  "umesh-yadav": "/img/real-umesh-yadav.webp",
  "umran-malik": "/img/real-umran-malik.webp",
  "unnati-hooda": "/img/real-unnati-hooda.webp",
  "v-tejeswini-bai": "/img/real-v-tejeswini-bai.webp",
  "vaibhav-suryavanshi": "/img/real-vaibhav-suryavanshi.webp",
  "valasamgari-bhavani": "/img/real-valasamgari-bhavani.webp",
  "valiyaveetil-diju": "/img/real-valiyaveetil-diju.webp",
  "vandana-kataria": "/img/real-vandana-kataria.webp",
  "vantika-agrawal": "/img/real-vantika-agrawal.webp",
  "varinder-singh": "/img/real-varinder-singh.webp",
  "varsha-gautham": "/img/real-varsha-gautham.webp",
  "varsha-varman": "/img/real-varsha-varman.webp",
  "varun-aaron": "/img/real-varun-aaron.webp",
  "varun-kumar": "/img/real-varun-kumar.webp",
  "varun-singh-bhati": "/img/real-varun-singh-bhati.webp",
  "vasudevan-baskaran": "/img/real-vasudevan-baskaran.webp",
  "veda-krishnamurthy": "/img/real-veda-krishnamurthy.webp",
  "venkatesh-iyer": "/img/real-venkatesh-iyer.webp",
  "venkatesh-prasad": "/img/real-venkatesh-prasad.webp",
  "vidit-gujrathi": "/img/real-vidit-gujrathi.webp",
  "vijay-amritraj": "/img/real-vijay-amritraj.webp",
  "vijay-bharadwaj": "/img/real-vijay-bharadwaj.webp",
  "vijay-dahiya": "/img/real-vijay-dahiya.webp",
  "vijay-hazare": "/img/real-vijay-hazare.webp",
  "vijay-kumar-yadav": "/img/real-vijay-kumar-yadav.webp",
  "vijay-merchant": "/img/real-vijay-merchant.webp",
  "vijay-shankar": "/img/real-vijay-shankar.webp",
  "vikas-gowda": "/img/real-vikas-gowda.webp",
  "vikas-krishan-yadav": "/img/real-vikas-krishan-yadav.webp",
  "vikas-thakur": "/img/real-vikas-thakur.webp",
  "vikram-pratap-singh": "/img/real-vikram-pratap-singh.webp",
  "vikram-rathour": "/img/real-vikram-rathour.webp",
  "vikrant-baliyan": "/img/real-vikrant-baliyan.webp",
  "vimal-kumar": "/img/real-vimal-kumar.webp",
  "vinay-kumar": "/img/real-vinay-kumar.webp",
  "vineeth-revi-mathew": "/img/real-vineeth-revi-mathew.webp",
  "vinesh-phogat": "/img/real-vinesh-phogat.webp",
  "vinod-kambli": "/img/real-vinod-kambli.webp",
  "virat-kohli": "/img/real-virat-kohli.webp",
  "virdhawal-khade": "/img/real-virdhawal-khade.webp",
  "virender-sehwag": "/img/real-virender-sehwag.webp",
  "viseyie-koso": "/img/real-viseyie-koso.webp",
  "vishesh-bhriguvanshi": "/img/real-vishesh-bhriguvanshi.webp",
  "vishnu-saravanan": "/img/real-vishnu-saravanan.webp",
  "viswanathan-anand": "/img/real-viswanathan-anand.webp",
  "vivek-mishra": "/img/real-vivek-mishra.webp",
  "vivek-prasad": "/img/real-vivek-prasad.webp",
  "vvs-laxman": "/img/real-vvs-laxman.webp",
  "washington-sundar": "/img/real-washington-sundar.webp",
  "wasim-jaffer": "/img/real-wasim-jaffer.webp",
  "wazir-ali": "/img/real-wazir-ali.webp",
  "wriddhiman-saha": "/img/real-wriddhiman-saha.webp",
  "y-sanathoi-devi": "/img/real-y-sanathoi-devi.webp",
  "yadavindra-singh": "/img/real-yadavindra-singh.webp",
  "yadwinder-singh": "/img/real-yadwinder-singh.webp",
  "yashasvi-jaiswal": "/img/real-yashasvi-jaiswal.webp",
  "yashaswini-singh-deswal": "/img/real-yashaswini-singh-deswal.webp",
  "yastika-bhatia": "/img/real-yastika-bhatia.webp",
  "yogesh-kathuniya": "/img/real-yogesh-kathuniya.webp",
  "yograj-singh": "/img/real-yograj-singh.webp",
  "yolanda-de-sousa": "/img/real-yolanda-de-sousa.webp",
  "yuki-bhambri": "/img/real-yuki-bhambri.webp",
  "yumnam-chanu": "/img/real-yumnam-chanu.webp",
  "yusuf-pathan": "/img/real-yusuf-pathan.webp",
  "yuvraj-singh": "/img/real-yuvraj-singh.webp",
  "yuzvendra-chahal": "/img/real-yuzvendra-chahal.webp",
  "zaheer-khan": "/img/real-zaheer-khan.webp",
  "zora-singh": "/img/real-zora-singh.webp",
};

/** Personal photo path for a slug, or null when no verified photo exists. */
export const personalPhoto = (slug: string): string | null => ATHLETE_PHOTOS[slug] ?? null;

// v1.4.82: badminton.webp IS the Sindhu photo — it must never stand in for
// another athlete. A non-Sindhu athlete whose sport maps to it gets the
// generic rally shot instead (already the generic badminton image elsewhere:
// events-follow-list, articleImage for Satwik/Chirag). Every other sport
// keeps the current sport-image fallback.
export const athleteFallbackImg = (slug: string, sport: string): string => {
  const img = sportImage(sport);
  return img === "/img/badminton.webp" && slug !== "pv-sindhu" ? "/img/badminton-rally.webp" : img;
};

/* ---------- Games meta ---------- */
export const GAMES: Record<string, { label: string; short: string; color: string }> = {
  asian: { label: "Asian Games", short: "Asian Games", color: "hsl(var(--saffron))" },
  cwg: { label: "Commonwealth Games", short: "CWG", color: "hsl(226 80% 60%)" },
  oly: { label: "Olympics", short: "Olympics", color: "hsl(var(--indgreen))" },
  policy: { label: "Policy", short: "Policy", color: "hsl(var(--muted-foreground))" },
  triathlon: { label: "Triathlon", short: "Triathlon", color: "hsl(var(--saffron))" },
  blog: { label: "Analysis", short: "Analysis", color: "hsl(var(--muted-foreground))" },
};

/* ---------- articles ---------- */
export interface Article { slug: string; g: string; date: string; title: string; body: string; paras: string[]; dek?: string; lead?: boolean; kind: "news" | "analysis"; img: string; tr?: any; hi?: any; gu?: any; }
export const articleImage = (a: any): string => {
  const t = (a.slug + " " + a.title).toLowerCase();
  if (t.includes("sheetal")) return "/img/real-sheetal-devi.webp";
  // "archery" contains "archer": check the sport before the athlete, or
  // every archery story would show Sheetal Devi's photo.
  if (t.includes("archery")) return IMG.archery;
  // The Indian Round qualification story carries no "archery" in its
  // slug or title, so match the event name itself.
  if (t.includes("indian-round")) return IMG.archery;
  if (t.includes("archer")) return "/img/real-sheetal-devi.webp";
  if (t.includes("neeraj") || t.includes("javelin")) return "/img/real-neeraj-chopra.webp"; // v1.4.82: verified 2022 action shot replaces the unconfirmed 2017 file
  if (t.includes("sumit")) return "/img/real-sumit-antil.webp"; // v1.4.82: verified Khel Ratna 2021 photo replaces the unconfirmed file
  if (t.includes("pramod") || t.includes("bhagat")) return "/img/real-pramod-bhagat.webp";
  if (t.includes("poovamma")) return "/img/real-poovamma-action.webp";
  // v1.4.120: the IOA-president story carries no sport keyword, so
  // match the subject's name. Bare "usha" was rejected: it is a
  // substring of "Kushagra" (the Nepal Rising Stars story), which
  // must keep cricket.webp via the "tilak" keyword below. "pt-usha"
  // appears in no other seeded slug/title (checked).
  if (t.includes("pt-usha")) return "/img/real-p-t-usha.webp";
  // The Syed Mushtaq Ali Trophy story carries no "cricket" in its slug
  // or title, so match the tournament name itself. The Under-19 Asia
  // Cup final story likewise carries no "cricket", so match the
  // age-group marker "u19" (no other seeded story carries it). The
  // Sayan Ghosh story carries neither "cricket" nor "mushtaq" — only
  // the "smat" abbreviation in its slug — so match that (checked:
  // no other seeded slug/title contains "smat"). The Blind T20 Asia
  // Cup story carries no "cricket" either, so match "blind" (checked:
  // no other seeded slug/title contains it — "t20" would collide with
  // the two women's T20 stories). The Shami IPL trade story likewise
  // carries no "cricket", so match the player's name (checked: no
  // other seeded slug/title contains "shami").
  // v1.4.42: the Dhoni IPL retirement story carries no "cricket" in
  // its slug or title, so match the player's name (checked: no other
  // seeded slug/title contains "dhoni"). It gets its own photo — MS
  // Dhoni batting vs South Africa, ICC Champions Trophy 2013 (Dee03,
  // Wikimedia Commons, CC BY-SA 3.0) — instead of the women's
  // cricket.webp, which was both the wrong subject and a portrait
  // that rendered the card much taller than the rest.
  if (t.includes("dhoni")) return "/img/dhoni-batting.webp";
  // v1.4.57: the Wellington Test story carries no "cricket" in its
  // slug or title, so match the player's name (checked: no other
  // seeded slug/title contains "nicholls").
  if (t.includes("nicholls")) return IMG.cricket;
  // v1.4.70: the India A Rising Stars story carries no "cricket" in its
  // slug or title, so match the captain's name. "rising-stars" was
  // rejected: it collides with the Atiqa Mir story
  // ("atiqa-mir-fia-girls-on-track-rising-stars-2026"), which must keep
  // the motorsport photo. "tilak" appears in no other seeded slug/title
  // (checked).
  // v1.4.71: the Wellington Test day-3 story carries no "cricket" or
  // "nicholls" in its slug or title, so match the venue. "wellington"
  // appears in no other seeded slug/title except the day-1 and day-2
  // Test stories (checked) — both already hit the "nicholls" branch
  // above and keep cricket.webp, so nothing else changes.
  // v1.4.107: the ITTF World Youth Championships bronze story takes
  // the standard fallback, the crowd shot — there is no table-tennis
  // photo in the library (tennis-montevideo-2021.webp is lawn tennis
  // and must NOT be used). This branch must sit before the cricket
  // branch: the slug carries "u19", which would otherwise give it
  // cricket.webp. "ittf" appears in no other seeded slug/title
  // (checked).
  if (t.includes("ittf")) return IMG.crowd;
  // v1.4.109: the 2nd Test preview carries no "cricket" in its slug
  // or title, so match the venue — the same pattern as "wellington"
  // for the 1st Test stories. "christchurch" appears in no other
  // seeded slug/title (checked).
  // v1.4.114: the Sooryavanshi 204 story carries no "cricket" in its
  // slug or title, so match the player's name. "sooryavanshi" appears
  // in no other seeded slug/title (checked). "uae" and "list-a" were
  // rejected: both are unique now but would collide with future UAE
  // matches and List A stories.
  if (t.includes("cricket") || t.includes("mushtaq") || t.includes("u19") || t.includes("smat") || t.includes("blind") || t.includes("shami") || t.includes("tilak") || t.includes("wellington") || t.includes("christchurch") || t.includes("sooryavanshi")) return IMG.cricket;
  // The Asian Champions Trophy final story carries no "hockey" in its
  // slug or title, so match the tournament name itself.
  if (t.includes("hockey") || t.includes("olympic hockey") || t.includes("asian-champions-trophy") || t.includes("asian champions trophy")) return IMG.hockey;
  if (t.includes("boxing")) return IMG.boxing;
  if (t.includes("mirabai") || t.includes("weightlift")) return IMG.weightlifting;
  if (t.includes("trap") || t.includes("shooting") || t.includes("bhaker") || t.includes("issf") || t.includes("rifle") || t.includes("pistol") || t.includes("shotgun")) return IMG.shooting;
  // Football AFTER shooting: "ifl" is a substring of "rifle", so a rifle
  // story must hit the shooting branch first. The SAFF semi-final story
  // carries no "football" in its slug or title, so match the tournament
  // name itself. The AFC U-17 Asian Cup story likewise carries no
  // "football", so match the confederation abbreviation (checked: no
  // other seeded slug/title contains "afc").
  if (t.includes("football") || t.includes("iwl") || t.includes("ifl") || t.includes("saff") || t.includes("afc") || t.includes("isl") || t.includes("santosh")) return IMG.football;
  if (t.includes("rugby")) return "/img/rugby.webp";
  // v1.4.18: gender-fitting badminton. The old branch sent every
  // badminton story to the women's photo (P. V. Sindhu), so both Lakshya
  // Sen men's-singles stories carried a female player. Lakshya's own
  // stories get his photo (Youth Olympics final 2018, Sandro Halank,
  // CC BY-SA — archive photography of the player himself); Satwik/Chirag
  // get the men's rally shot (no identifiable player); women's badminton
  // keeps the Sindhu photo. Squash / table tennis still share the
  // badminton photo (v1.3.74 — no photo of their own in the library).
  // v1.4.57: Ramraj has no photo in the library (established v1.4.52 —
  // no free photo exists; badminton.webp IS the Sindhu photo and must
  // never be used on her). She takes the standard fallback, the crowd
  // shot. This branch must sit before the "olympic" branch at the end
  // of this function: her Chen Yufei story's title carries "Olympic
  // champion", which would otherwise fall through to the hero photo.
  // "ramraj" appears in no other seeded slug/title except her own
  // two stories (checked).
  if (t.includes("ramraj")) return "/img/crowd.webp";
  // v1.4.61: the Hong Kong Open semi-final story takes the generic
  // badminton photo, not Lakshya's own photo — his photo is taken by
  // the Gemke story on the same page, and the Merkle story keeps the
  // rally shot, so this story must not claim lakshya-sen.webp (that
  // would push Gemke to the rally shot and Merkle to the crowd shot).
  // This slug branch sits before the generic "lakshya" branch below.
  // "lakshya-sen-beats-loh-kean-yew" appears in no other seeded
  // slug/title (checked).
  if (t.includes("lakshya-sen-beats-loh-kean-yew")) return "/img/badminton.webp";
  // v1.4.109: the World Tour Finals preview is about both Sindhu and
  // Lakshya, so it takes the neutral rally shot — not Lakshya's own
  // photo (via "lakshya" below) and not the Sindhu photo (via the
  // "sindhu" keyword in the badminton branch). This branch must sit
  // before the "lakshya" branch. The keyword is the preview's own slug
  // fragment — bare "world-tour-finals" would collide with the
  // Lakshya-qualifies story
  // ("lakshya-sen-qualifies-world-tour-finals-srikanth-watanabe-2026"),
  // which keeps his photo. Checked: no other seeded slug/title
  // contains "bwf-world-tour-finals-2026-preview".
  if (t.includes("bwf-world-tour-finals-2026-preview")) return "/img/badminton-rally.webp";
  if (t.includes("lakshya")) return "/img/lakshya-sen.webp";
  // v1.4.59: the Hong Kong Open semi-final story takes the generic
  // badminton photo (no Satwik-Chirag photo in the library — same
  // accepted caveat as the Srikanth draft). This slug branch sits
  // before the generic "satwik"/"chirag" branch below so the
  // Satwik-Chirag dynasty feature keeps the men's rally shot.
  // "satwik-chirag-hong-kong-open-semi-final" appears in no other
  // seeded slug/title (checked).
  // v1.4.71: the Hong Kong Open semi-final LOSS story takes the generic
  // badminton photo, same as the v1.4.59 semi-final story above — its
  // slug carries "lose-" between "chirag-" and "hong-kong", so the
  // v1.4.59 keyword does not match it. This branch sits before the
  // generic "satwik"/"chirag" branch below so the pair does not take
  // the rally shot here. "satwik-chirag-lose-hong-kong-open-semi-final"
  // appears in no other seeded slug/title (checked).
  if (t.includes("satwik-chirag-lose-hong-kong-open-semi-final")) return "/img/badminton.webp";
  if (t.includes("satwik-chirag-hong-kong-open-semi-final")) return "/img/badminton.webp";
  if (t.includes("satwik") || t.includes("chirag")) return "/img/badminton-rally.webp";
  // v1.4.57: Srikanth has no photo in the library, so his stories take
  // the generic badminton photo. This branch sits after the "lakshya"
  // branch: the WTF-qualification story carries "srikanth" in its
  // slug/title but hits "lakshya" first and keeps his own photo.
  // "srikanth" appears in no other seeded slug/title (checked).
  if (t.includes("srikanth")) return "/img/badminton.webp";
  // v1.4.70: Sonalben Patel's World Para Table Tennis bronze must NOT
  // take the badminton photo (the Sindhu photo) via the "table-tennis"
  // keyword below — she has no photo in the library, so she takes the
  // standard fallback, the crowd shot. This branch must sit before the
  // badminton branch. "sonalben" appears in no other seeded slug/title
  // (checked).
  if (t.includes("sonalben")) return "/img/crowd.webp";
  // v1.4.94: Abhay Singh's National squash title must NOT take the
  // badminton photo (the Sindhu photo) via the "squash" keyword below —
  // he has his own verified photo in the library (wired v1.4.82), so he
  // takes it. This branch must sit before the badminton branch.
  // "abhay" appears in no other seeded slug/title (checked).
  if (t.includes("abhay")) return "/img/real-abhay-singh.webp";
  // v1.4.103: the Syed Modi preview carries "sindhu" in its title
  // (her withdrawal is the story), so without this branch it would
  // take the Sindhu photo via the "sindhu" keyword below. She is
  // absent from the tournament, so the preview takes the neutral
  // rally shot instead. This branch must sit before the badminton
  // branch. "syed-modi" appears in no other seeded slug/title
  // (checked) — bare "syed" would collide with the Syed Mushtaq
  // Ali Trophy stories.
  if (t.includes("syed-modi")) return "/img/badminton-rally.webp";
  // "sindhu"/"saina" (v1.4.18): a women's badminton story whose slug/title
  // carries the player's name but not the word "badminton" still belongs
  // on the Sindhu photo, not the generic crowd shot.
  if (t.includes("table-tennis") || t.includes("table tennis") || t.includes("wtt") || t.includes("thakkar")) return IMG.tableTennis;
  if (t.includes("squash")) return IMG.squash;
  if (t.includes("badminton") || t.includes("sindhu") || t.includes("saina")) return "/img/badminton.webp";
  // Golf (v1.4.7): real photo — Rory McIlroy, Players Championship 2014
  // (Wikimedia Commons, Active Magazine, CC BY). Jasmine Shekar's
  // WPGT win carries no "golf" in its slug or title, so match her name
  // and the tour abbreviation instead.
  if (t.includes("golf") || t.includes("bhullar") || t.includes("igpl") || t.includes("dp-world-tour") || t.includes("dp world tour") || t.includes("jasmine") || t.includes("wpgt")) return IMG.golf;
  // Four more sports (v1.4.7): real photos from Wikimedia Commons, never
  // a generic crowd shot or a photo from another site — motorsport is a
  // karting sprint (Eastern Creek 2018, KrisMizdrak27), swimming is the
  // 2017 DoD Warrior Games (US DoD, public domain), snooker is a table
  // at the start of a frame (barfisch, CC BY-SA 3.0), marathon is the
  // 2019 Austin Marathon. Each keyword is unique to its story —
  // collision-checked against every seeded slug/title.
  if (t.includes("atiqa") || t.includes("fmsci")) return IMG.motorsport;
  if (t.includes("para-swimming")) return IMG.swimming;
  if (t.includes("snooker") || t.includes("ibsf")) return IMG.snooker;
  if (t.includes("ladakh") || t.includes("siachen")) return IMG.marathon;
  // Six more gap sports (v1.4.7): real photos from Wikimedia Commons —
  // tennis is a WTA match (Montevideo Open 2021, NaBUru38), chess is the
  // 2026 FIDE Chess Olympiad (Yunfan Zhao / lichess.org), kabaddi is the
  // 2006 Asian Games (Doha 2006, CC BY 2.0), cycling is a mountain-bike
  // race in the Alps, triathlon is Challenge Taiwan 2013 (David Sun),
  // and the medal-table explainer uses the 1896 Olympic medals
  // (Christophe95, CC BY-SA). Tennis keywords are "chennai-open"/"wta"/
  // player names, not bare "chennai", so the chess and table-tennis
  // stories below stay clear. Each keyword is unique to its story —
  // collision-checked against every seeded slug/title. The Rathi M25
  // story carries no "tennis" in its slug or title, so match the
  // player's name (checked: no other seeded slug/title contains
  // "rathi") — the tennis photo itself (WTA, Montevideo Open 2021)
  // is in the library since v1.4.7.
  if (t.includes("tennis") || t.includes("chennai-open") || t.includes("wta") || t.includes("linette") || t.includes("adkar") || t.includes("bhosale") || t.includes("tjen") || t.includes("rathi")) return IMG.tennis;
  if (t.includes("chess") || t.includes("pranesh") || t.includes("chola")) return IMG.chess;
  if (t.includes("kabaddi")) return IMG.kabaddi;
  if (t.includes("monduro") || t.includes("tawang") || t.includes("cycling")) return IMG.cycling;
  if (t.includes("ironman") || t.includes("triathlon")) return IMG.triathlon;
  if (t.includes("medal-table") || t.includes("how-to-read")) return IMG.medalTable;
  if (t.includes("wrestling") || t.includes("jadhav")) return "/img/wrestling.webp";
  if (t.includes("asian-para-games") || t.includes("para games preview")) return "/img/hub-asian-para-games-2026.webp";
  if (t.includes("athletics") || t.includes("relay") || t.includes("six-medals")) return "/img/real-relay-action.webp";
  if (t.includes("ahmedabad")) return IMG.stadium;
  if (t.includes("glasgow")) return "/img/real-glasgow-hampden.webp";
  // "hangzhou" (v1.3.74): the Hangzhou 2022 benchmark story carries no
  // "asian-games" in its slug/title, so it fell through to the crowd
  // shot; it belongs with the Asian Games hub image.
  if (t.includes("nagoya") || t.includes("asian-games") || t.includes("hangzhou")) return "/img/hub-asian-games-2026.webp";
  // v1.4.109: the Khelo India Youth Games preview takes the standard
  // fallback, the crowd shot — there is no dedicated Games image in
  // the library, and the "khelo" branch below would give it the
  // youth-training photo. This branch must sit before it. The keyword
  // is the preview's own slug fragment (checked: no other seeded
  // slug/title contains "khelo-india-youth-games-2026-preview").
  if (t.includes("khelo-india-youth-games-2026-preview")) return "/img/crowd.webp";
  // Khelo India is a grassroots-funding story (v1.3.74): youth training,
  // not javelin. The branch used to sit after the "olympic" branch below
  // (which always fired first on this title) and pointed at archery.
  if (t.includes("khelo")) return "/img/youth-training.webp";
  // A Youth Olympics wrap is not a javelin story: keep it off the hero
  // photo (the "olympic" branch below) with the celebration image.
  if (t.includes("dakar") || t.includes("youth olympics")) return "/img/celebration.webp";
  if (t.includes("los-angeles") || t.includes("olympic")) return IMG.hero;
  if (t.includes("closes") || t.includes("fourth")) return IMG.crowd;
  return IMG.crowd;
};

/* ---------- news-list image de-dup (v1.4.18) ----------
   One page of news cards should not show the same photo twice. The
   base mapping is per sport, so a busy day (four stadium stories, two
   cricket, two archery) repeats images. When a list is rendered, walk
   it in order and give each story its base image unless that image is
   already used on this page — then take the first fitting alternate
   that is still free. Alternates are gender- and sport-safe: a women's
   photo never alternates to a men's one (and vice versa), a specific
   athlete's photo never stands in for another athlete, and the
   celebration shot (a woman athlete) is never used as a neutral — so
   the only neutral alternate is the crowd shot (Indian fans, no
   identifiable player). Where no fitting alternate is free, the base
   image repeats and the page is honest about it: on the 16 Nov 2026
   Desk page the guard removes two of the stadium repeats and the
   second Lakshya repeat; one stadium repeat and two cricket repeats
   remain because the library holds a single fitting photo for each.
   The Mahimkar story (v1.4.29) keeps badminton.webp as a first use —
   a men's story on the women's photo, the accepted caveat from §18,
   because its seeded image is badminton.webp. Admin-
   chosen images (a.img) are the base and de-dup the same way. */
export const IMAGE_ALTERNATES: Record<string, string[]> = {
  "/img/stadium.webp": ["/img/stadium-nagoya.webp", "/img/crowd.webp"],
  "/img/stadium-nagoya.webp": ["/img/crowd.webp"],
  "/img/cricket.webp": ["/img/crowd.webp"],
  "/img/archery.webp": ["/img/crowd.webp"],
  "/img/badminton.webp": ["/img/crowd.webp"],
  "/img/lakshya-sen.webp": ["/img/badminton-rally.webp", "/img/crowd.webp"],
  "/img/badminton-rally.webp": ["/img/crowd.webp"],
};
export function assignListImages(articles: { slug: string; img?: string }[]): Map<string, string> {
  const used = new Set<string>();
  const out = new Map<string, string>();
  for (const a of articles) {
    const base = a.img ?? "/img/crowd.webp";
    let pick = base;
    if (used.has(base)) {
      for (const alt of IMAGE_ALTERNATES[base] ?? []) {
        if (!used.has(alt)) { pick = alt; break; }
      }
    }
    used.add(pick);
    out.set(a.slug, pick);
  }
  return out;
}
export const ARTICLES: Article[] = [
  ...D.ARTICLES.map((a: any) => ({ ...a, kind: "news" as const, img: articleImage(a) })),
  ...D.BLOGS.map((a: any) => ({ ...a, kind: "analysis" as const, img: articleImage(a) })),
].sort((a, b) => b.date.localeCompare(a.date));
export const LEAD = ARTICLES.find(a => a.lead) ?? ARTICLES[0];

/* ---------- Desk library images ----------
   The only images a Desk article may carry: real files in
   client/public/img, chosen from the admin panel. No uploads, no
   external URLs — the server rejects anything not on this list's
   directory. Keep the values in step with the img folder. */
export const DESK_LIBRARY_IMAGES: { value: string; label: string }[] = [
  { value: "/img/cricket.webp", label: "Cricket" },
  { value: "/img/hockey.webp", label: "Hockey" },
  { value: "/img/badminton.webp", label: "Badminton" },
  { value: "/img/badminton-rally.webp", label: "Badminton rally" },
  { value: "/img/lakshya-sen.webp", label: "Lakshya Sen — Youth Olympics final 2018 (photo)" },
  { value: "/img/archery.webp", label: "Archery" },
  { value: "/img/shooting.webp", label: "Shooting" },
  { value: "/img/boxing.webp", label: "Boxing" },
  { value: "/img/golf-mcilroy-players-2014.webp", label: "Golf — McIlroy, Players Championship 2014 (photo)" },
  { value: "/img/karting-eastern-creek-2018.webp", label: "Motorsport — karting sprint (photo)" },
  { value: "/img/swimming-warrior-games-2017.webp", label: "Swimming — Warrior Games 2017 (photo)" },
  { value: "/img/snooker-table-start.webp", label: "Snooker — table at start of frame (photo)" },
  { value: "/img/marathon-austin-2019.webp", label: "Marathon — Austin Marathon 2019 (photo)" },
  { value: "/img/tennis-montevideo-2021.webp", label: "Tennis — Montevideo Open 2021 (photo)" },
  { value: "/img/chess-olympiad-2026.webp", label: "Chess — FIDE Chess Olympiad 2026 (photo)" },
  { value: "/img/kabaddi-asian-games-2006.webp", label: "Kabaddi — Asian Games 2006 (photo)" },
  { value: "/img/cycling-mtb-alpine.webp", label: "Cycling — mountain-bike race (photo)" },
  { value: "/img/triathlon-challenge-taiwan-2013.webp", label: "Triathlon — Challenge Taiwan 2013 (photo)" },
  { value: "/img/medals-1896-olympics.webp", label: "Medal table — 1896 Olympic medals (photo)" },
  { value: "/img/wrestling.webp", label: "Wrestling" },
  { value: "/img/weightlifting.webp", label: "Weightlifting" },
  { value: "/img/relay.webp", label: "Athletics — relay" },
  { value: "/img/hero-javelin.webp", label: "Javelin" },
  { value: "/img/stadium.webp", label: "Stadium" },
  { value: "/img/stadium-nagoya.webp", label: "Stadium — Nagoya (photo)" },
  { value: "/img/crowd.webp", label: "Crowd" },
  { value: "/img/celebration.webp", label: "Celebration" },
  { value: "/img/academy.webp", label: "Academy" },
  { value: "/img/youth-training.webp", label: "Grassroots training" },
  { value: "/img/hub-asian-games-2026.webp", label: "Asian Games 2026" },
  { value: "/img/hub-asian-para-games-2026.webp", label: "Asian Para Games 2026" },
  { value: "/img/hub-glasgow-2026.webp", label: "Commonwealth Games Glasgow 2026" },
  { value: "/img/hub-la28.webp", label: "Los Angeles 2028" },
  { value: "/img/real-neeraj-chopra.webp", label: "Neeraj Chopra" },
  { value: "/img/real-sheetal-devi.webp", label: "Sheetal Devi" },
  { value: "/img/real-sumit-antil.webp", label: "Sumit Antil" },
  { value: "/img/real-pramod-bhagat.webp", label: "Pramod Bhagat" },
  { value: "/img/real-poovamma-action.webp", label: "Poovamma" },
  { value: "/img/dhoni-batting.webp", label: "MS Dhoni — batting, ICC Champions Trophy 2013 (photo)" },
  { value: "/img/real-relay-action.webp", label: "Relay team" },
  { value: "/img/real-glasgow-hampden.webp", label: "Glasgow — Hampden" },
];
export const readTime = (a: Article) => Math.max(1, Math.round(a.paras.join(" ").split(/\s+/).length / 200));
export const fmtDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/* ---------- medal history ---------- */
export const OLY: Edition[] = D.OLY_HISTORY.map((r: any) => ({ g: 0, s: 0, b: 0, ...r }));
export const CWG: Edition[] = D.CWG_HISTORY.map((r: any) => ({ g: 0, s: 0, b: 0, ...r }));
export const ASIAN: Edition[] = (D.ASIAN_HISTORY ?? D.HISTORY["Asian Games"]).map((r: any) => {
  if (r.host) return { g: 0, s: 0, b: 0, ...r };
  const m = String(r.y).match(/^(.*) (\d{4})$/)!;
  return { y: +m[2], host: m[1], g: r.g, s: r.sv, b: r.b, note: r.s === "Held in 2023" ? "Held in 2023 after a one-year delay. India's record haul: 106 medals." : r.y.includes("2026") ? "Final results: India finished 4th with 85 medals (21 gold, 27 silver, 37 bronze) at Aichi-Nagoya 2026." : undefined, rank: r.y.includes("2026") ? "4th" : undefined, upcoming: undefined };
}).sort((a: Edition, b: Edition) => a.y - b.y);
export const sumEditions = (list: Edition[]) => list.filter(isPlayed).reduce((t, r) => ({ g: t.g + r.g, s: t.s + r.s, b: t.b + r.b }), { g: 0, s: 0, b: 0 });

export interface OlyMedal { y: number; m: MedalCode; n: string; sp: string; ev: string; d: string }
export const OLY_MEDALS: OlyMedal[] = D.OLY_MEDALLISTS_RAW.split("\n").map((l: string) => { const [y, m, n, sp, ev, d] = l.split("|"); return { y: +y, m: m as MedalCode, n, sp, ev, d }; });
export const OLY_SQUADS: Record<string, string> = D.OLY_HOCKEY_SQUADS;
export type SportRow = [string, number, number, number];
export const OLY_SPORTS: SportRow[] = D.OLY_SPORTS;
export const CWG_SPORTS: SportRow[] = D.CWG_SPORTS;
export const ASIAN_SPORTS_2026: SportRow[] = D.SPORT26;
export const OLY_MILESTONES: [string, string, string][] = D.OLY_MILESTONES;
export const CWG_MILESTONES: [string, string, string][] = D.CWG_MILESTONES;
export const ASIAN_MILESTONES: [string, string, string][] = D.ASIAN_MILESTONES ?? [];
export const OLY_STARS: [string, string, string, number, number, number][] = D.OLY_STARS;
export const CWG_STARS: [string, string, string][] = D.CWG_STARS;
export const MEDAL_SOURCES: [string, string][] = D.MEDAL_SOURCES;
export const TALLY_ALL_ASIAN = D.TALLYALL.find((r: any[]) => r[1] === "IND");

export const MEDAL_LABEL: Record<MedalCode, string> = { G: "Gold", S: "Silver", B: "Bronze" };

/* ---------- Asian Games 2026 ---------- */
export const NOC: Record<string, [string, string, string]> = D.NOC;
export type TallyRow = [number, string, number, number, number, number];
export const TALLY26: TallyRow[] = D.TALLY26;
export const TALLYALL: TallyRow[] = D.TALLYALL;
export const DAILY: [string, string, number, number, number][] = D.DAILY;
export const VS2023: [string, number, number, number, number][] = D.VS2023;
export const SPLITS = D.SPLITS as { gender: [string, number][]; kind: [string, number][] };
export const flag = (code: string) => { const n = NOC[code]; if (!n || !n[2]) return "🏳️"; return String.fromCodePoint(...[...n[2]].map(c => 127397 + c.charCodeAt(0))); };

/* ---------- Glasgow ---------- */
export const GLASGOW_TOP: [number, string, number, number, number][] = D.GLASGOW_TOP;
export const GLASGOW_DAYS: [string, string][] = D.GLASGOW_DAYS;

/* ---------- people ---------- */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const titleCase = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_m, a, b) => a + b.toUpperCase()) : s);

export interface CareerItem { games: string; year: number; medal: MedalCode | null; event: string }
export interface Person {
  slug: string; name: string; sport: string; gender: string; tagline?: string; games: string[];
  asian26?: { event: string; G: number; S: number; B: number };
  career: CareerItem[]; honours: string[]; isTeam: boolean; featured: boolean; img: string;
}
const PROFILES: any[] = D.ATHLETES;
const MED26 = D.MEDALLISTS_RAW.split("\n").map((l: string) => { const [n, g, k, sp, ev, m] = l.split("|"); const [G, S, B] = m.split(",").map(Number); return { n, name: titleCase(n), g, k, sp, ev, G, S, B }; });

const map = new Map<string, Person>();
const ensure = (name: string, sport: string, gender = "") => {
  const key = norm(name);
  const prof = PROFILES.find(p => norm(p.n) === key || (p.aka && norm(p.aka) === key));
  const slug = prof ? prof.slug : slugify(name);
  if (!map.has(slug)) map.set(slug, {
    slug, name: prof ? prof.n : name, sport: prof ? prof.sp : sport, gender, tagline: prof?.t, games: prof ? [...prof.gm] : [],
    career: [], honours: prof?.honours ?? [], isTeam: /team$/i.test(name), featured: !!prof, img: personalPhoto(slug) ?? athleteFallbackImg(slug, prof ? prof.sp : sport),
  });
  return map.get(slug)!;
};
PROFILES.forEach(p => ensure(p.n, p.sp));
MED26.forEach((m: any) => {
  const p = ensure(m.name, m.sp, m.g);
  p.gender = p.gender || m.g;
  p.asian26 = { event: m.ev, G: m.G, S: m.S, B: m.B };
  if (!p.games.includes("Asian Games")) p.games.push("Asian Games");
  const best: MedalCode = m.G ? "G" : m.S ? "S" : "B";
  p.career.push({ games: "Asian Games", year: 2026, medal: best, event: `${m.ev}${m.G + m.S + m.B > 1 ? ` (${[m.G && `${m.G} gold`, m.S && `${m.S} silver`, m.B && `${m.B} bronze`].filter(Boolean).join(", ")})` : ""}` });
});
OLY_MEDALS.forEach(m => {
  if (/team$/i.test(m.n)) return;
  // v1.4.74: a pairs medal ("Manu Bhaker and Sarabjot Singh", mixed 10m air
  // pistol team, Paris 2024) belongs to the first-named athlete's career —
  // the profile scope is all career medals, including team events — so it
  // is credited to her, not dropped with the team rows. The second-named
  // partner has no profile in the directory.
  const name = m.n.includes(" and ") ? m.n.split(" and ")[0] : m.n;
  const p = map.get(slugify(name)) ?? [...map.values()].find(x => norm(x.name) === norm(name));
  const person = p ?? ensure(name, m.sp);
  person.career.push({ games: "Olympics", year: m.y, medal: m.m, event: m.ev });
  if (!person.games.includes("Olympics")) person.games.push("Olympics");
});
/* Commonwealth highlights for profiled athletes, from honours text */
map.forEach(p => {
  p.honours.forEach(h => {
    const m = h.match(/Commonwealth Games (gold|silver|bronze), ([A-Za-z ]+) (\d{4})/i);
    if (m) p.career.push({ games: "Commonwealth Games", year: +m[3], medal: (m[1][0].toUpperCase()) as MedalCode, event: h.replace(/^Commonwealth Games (gold|silver|bronze), /i, "") });
  });
  p.career.sort((a, b) => b.year - a.year);
});

/* ---------- career Games grouping (v1.4.56) ----------
 * Career items carry a free-text `games` label. The static layer uses the
 * canonical labels below; the DB seed used variants ("World Athletics",
 * "BWF World Championships", "World Para Athletics"). Canonicalising at
 * read time keeps one Games group per family whichever layer supplied the
 * record, and keeps the index filter working for both layers. Labels that
 * are not a championship family (e.g. "ISSF World Cup", "FIH Pro League")
 * pass through unchanged and form their own group after the canonical ones. */
export const GAMES_GROUP_ORDER = ["Olympics", "Asian Games", "Commonwealth Games", "World Championships", "Paralympics", "Asian Para Games"] as const;
export const canonicalGamesLabel = (g: string): string => {
  const s = g.toLowerCase();
  if (s === "olympics") return "Olympics";
  if (s === "asian games") return "Asian Games";
  if (s === "commonwealth games") return "Commonwealth Games";
  if (s === "paralympics") return "Paralympics";
  if (s === "asian para games") return "Asian Para Games";
  if (s.includes("world championships") || s === "world athletics" || s === "world para athletics" || s === "world para archery") return "World Championships";
  return g;
};
export interface CareerGroup { games: string; items: CareerItem[]; medals: Record<MedalCode, number> }
export const groupCareer = (career: CareerItem[]): CareerGroup[] => {
  const groups: CareerGroup[] = [];
  const byGames = new Map<string, CareerGroup>();
  for (const c of career) {
    const g = canonicalGamesLabel(c.games);
    let grp = byGames.get(g);
    if (!grp) { grp = { games: g, items: [], medals: { G: 0, S: 0, B: 0 } }; byGames.set(g, grp); groups.push(grp); }
    grp.items.push(c);
    if (c.medal) grp.medals[c.medal]++;
  }
  const order = (g: string) => { const i = GAMES_GROUP_ORDER.indexOf(g as typeof GAMES_GROUP_ORDER[number]); return i === -1 ? GAMES_GROUP_ORDER.length : i; };
  return groups.sort((a, b) => order(a.games) - order(b.games));
};
export const personGames = (p: Person): string[] => {
  // v1.4.74 (M42): only championship families are shown — a database row
  // can carry a non-championship label ("ISSF World Cup", "FIH Pro League")
  // and it used to render as a competition chip with no medals behind it.
  const seen = new Set<string>();
  const out: string[] = [];
  for (const g of p.games.map(canonicalGamesLabel)) {
    if (!(GAMES_GROUP_ORDER as readonly string[]).includes(g)) continue;
    if (!seen.has(g)) { seen.add(g); out.push(g); }
  }
  const order = (g: string) => { const i = GAMES_GROUP_ORDER.indexOf(g as typeof GAMES_GROUP_ORDER[number]); return i === -1 ? GAMES_GROUP_ORDER.length : i; };
  return out.sort((a, b) => order(a) - order(b));
};
export const groupMedalLine = (medals: Record<MedalCode, number>): string =>
  ([["G", "gold"], ["S", "silver"], ["B", "bronze"]] as const).filter(([k]) => medals[k] > 0).map(([k, label]) => `${medals[k]} ${label}`).join(" · ");

/* ---------- athlete career backfill (v1.4.56) ----------
 * Earlier-Games medals for the athletes already in the directory.
 * Source data: `CAREER_BACKFILL_RAW` in content.json, one medal per line:
 *   NAME|Games|Year|Medal|Event
 * Games is one of "Asian Games" | "Commonwealth Games" | "World Championships";
 * Year is the Games edition year (Hangzhou = 2022, held autumn 2023 — the
 * site's own convention, see "Hangzhou 2022 Asian Games (held in autumn
 * 2023)"). Only verified medals enter the data; unverified candidates are
 * listed in PATCH_NOTES §56, not here. */
export const BACKFILL_GAMES = ["Asian Games", "Commonwealth Games", "World Championships"] as const;
export interface BackfillRow { name: string; games: string; year: number; medal: MedalCode; event: string }
export const parseBackfillRow = (line: string): BackfillRow | null => {
  const parts = line.split("|").map(s => s.trim());
  if (parts.length !== 5) return null;
  const [name, gamesRaw, yearRaw, medalRaw, event] = parts;
  const games = canonicalGamesLabel(gamesRaw);
  const year = Number(yearRaw);
  if (!name || !event || !BACKFILL_GAMES.includes(games as typeof BACKFILL_GAMES[number]) || !Number.isInteger(year) || year < 1900 || year > 2026) return null;
  if (medalRaw !== "G" && medalRaw !== "S" && medalRaw !== "B") return null;
  return { name, games, year, medal: medalRaw, event };
};
export interface BackfillStats { added: number; skippedDuplicate: number; skippedUnmatched: number; skippedInvalid: number; athletes: number }
export const mergeBackfillRows = (rows: (BackfillRow | null)[], people: Person[]): BackfillStats => {
  const stats: BackfillStats = { added: 0, skippedDuplicate: 0, skippedUnmatched: 0, skippedInvalid: 0, athletes: 0 };
  const touched = new Set<string>();
  // v1.4.74: the dedupe key must keep digits — norm() strips them, so
  // "Men's 200m" and "Men's 400m" in the same Games collided and the 400m
  // gold was dropped as a duplicate of the 200m gold.
  const keyOf = (c: CareerItem) => `${canonicalGamesLabel(c.games)}|${c.year}|${c.medal ?? ""}|${c.event.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
  for (const row of rows) {
    if (!row) { stats.skippedInvalid++; continue; }
    const person = people.find(p => norm(p.name) === norm(row.name) || p.slug === slugify(row.name));
    if (!person) { stats.skippedUnmatched++; continue; }
    const item: CareerItem = { games: row.games, year: row.year, medal: row.medal, event: row.event };
    if (person.career.some(c => keyOf(c) === keyOf(item))) { stats.skippedDuplicate++; continue; }
    person.career.push(item);
    if (!person.games.includes(row.games)) person.games.push(row.games);
    person.career.sort((a, b) => b.year - a.year);
    touched.add(person.slug);
    stats.added++;
  }
  stats.athletes = touched.size;
  return stats;
};
// v1.4.72: the exported backfill-stats const is deleted, but the backfill
// itself still runs at load: mergeBackfillRows mutates the PEOPLE records
// in place (Neeraj's Asian / Commonwealth / Worlds rows), and PEOPLE is
// built from the merged records below. No app code read the stats.
mergeBackfillRows(
  String(D.CAREER_BACKFILL_RAW ?? "").split("\n").map(l => l.trim()).filter(Boolean).map(parseBackfillRow),
  [...map.values()],
);

/* ---------- Olympic near-miss timeline items (v1.4.74, B35/B36) ----------
 * Fourth-place finishes with no medal, for the two champions whose
 * profiles are built from the legacy roster rather than a medal table:
 * P. T. Usha (Los Angeles 1984, women's 400m hurdles, 4th by 0.01s) and
 * Milkha Singh (Rome 1960, men's 400m, 4th by 0.1s, 45.73s). Sources: the
 * /legacy near-miss records (legacy-hub-runtime.ts) and
 * server/dynamic-sync.ts:436 (Milkha). They render in the timeline with
 * no medal dot and never count in any total. */
const NEAR_MISS_ITEMS: [string, CareerItem][] = [
  ["p-t-usha", { games: "Olympics", year: 1984, medal: null, event: "Women's 400m hurdles — 4th, missed bronze by 0.01s" }],
  ["milkha-singh", { games: "Olympics", year: 1960, medal: null, event: "Men's 400m — 4th, 45.73s, missed bronze by 0.1s" }],
];
for (const [slug, item] of NEAR_MISS_ITEMS) {
  const person = [...map.values()].find(p => p.slug === slug);
  if (person) {
    person.career.push(item);
    if (!person.games.includes("Olympics")) person.games.push("Olympics");
    person.career.sort((a, b) => b.year - a.year);
  }
}

/* ---------- gender normalisation (v1.4.74, B32) ----------
 * The Men/Women filter compares against "M" / "F" / "X", but database rows
 * carry "Men" / "Women" and some static records carry no gender at all, so
 * the filter silently dropped featured athletes (Neeraj, Sindhu, Manu) and
 * every ungendered record. Normalise every record to M/F/X: map the
 * database words, and otherwise infer from the career text or name
 * ("Men's …" / "Women's …") — derivation from the verified record, never
 * invention. Records with no marker stay "" and appear under All. */
export const normaliseGender = (gender: string, p?: Pick<Person, "name" | "career">): string => {
  const g = (gender ?? "").trim().toLowerCase();
  if (g === "m" || g === "men" || g === "male") return "M";
  if (g === "f" || g === "women" || g === "female") return "F";
  if (g === "x" || g === "mixed") return "X";
  if (p) {
    const hay = `${p.name} ${p.career.map(c => c.event).join(" ")}`;
    if (/\bwomen'?s\b/i.test(hay)) return "F";
    if (/\bmen'?s\b/i.test(hay)) return "M";
  }
  return "";
};
[...map.values()].forEach(p => { p.gender = normaliseGender(p.gender, p); });

export const PEOPLE: Person[] = [...map.values()].sort((a, b) => Number(b.featured) - Number(a.featured) || b.career.length - a.career.length || a.name.localeCompare(b.name));
/** Merge the database athlete list with the static list. The static record
 *  wins when a slug appears in both: the v1.4.56 backfill is the verified
 *  career source and the database rows are an older snapshot (they miss
 *  e.g. Neeraj's Eugene 2022 Worlds silver and Manu's Worlds team medals),
 *  so index cards and profile pages must agree on the verified record;
 *  database-only athletes are added; a static team entry is dropped only
 *  when a database team of the same sport has a name ending with it (e.g.
 *  "Indian Men's Hockey Team" supersedes "Men's hockey team"). Gender is
 *  normalised on every record (v1.4.74, B32) so the Men/Women filter counts
 *  featured athletes. With no database list this returns PEOPLE. */
export function mergeAthletes(db: Person[]): Person[] {
  const dbBySlug = new Map(db.map(p => [p.slug, p]));
  const merged: Person[] = [];
  for (const p of PEOPLE) {
    if (dbBySlug.has(p.slug)) { merged.push({ ...p, gender: normaliseGender(p.gender, p), img: personalPhoto(p.slug) ?? p.img }); continue; }
    if (p.isTeam && db.some(d => d.isTeam && d.sport.split(",")[0] === p.sport.split(",")[0] && d.name.toLowerCase().endsWith(p.name.toLowerCase()))) continue;
    merged.push({ ...p, gender: normaliseGender(p.gender, p), img: personalPhoto(p.slug) ?? p.img });
  }
  const seen = new Set(merged.map(p => p.slug));
  for (const d of db) if (!seen.has(d.slug)) { merged.push({ ...d, gender: normaliseGender(d.gender, d), img: personalPhoto(d.slug) ?? d.img }); seen.add(d.slug); }
  return merged.sort((a, b) => Number(b.featured) - Number(a.featured) || b.career.length - a.career.length || a.name.localeCompare(b.name));
}
export const findPerson = (slug: string) => PEOPLE.find(p => p.slug === slug);
export const personMedals = (p: Person) => p.career.reduce((t, c) => { if (c.medal) t[c.medal]++; return t; }, { G: 0, S: 0, B: 0 } as Record<MedalCode, number>);
export const SPORT_LIST = [...new Set(PEOPLE.map(p => p.sport.split(",")[0]))].sort();

/* ---------- misc content ---------- */
export const HALL: { n: string; sp: string; t: string }[] = D.HALL;
export const FAQS: [string, string][] = D.FAQS;
export const VENUES: Record<string, [string, string][]> = D.VENUES;
export const CITY: any = D.CITY;
export const CAL: [string, string][] = D.CAL;
export const COMMONWEALTH_ALL: Record<string, string[]> = D.COMMONWEALTH_ALL;
export const SPORTS: { n: string; gm: string[]; t: string }[] = D.SPORTS;
// v1.4.185 §2.8 / B4: the i18n path is dead — the site ships English
// only (no switcher, document lang hardcoded "en"). Only the English
// table is exported now; the hi/gu tables still sit inert in
// content.json (shared dataset, not a code path — removing them is a
// content edit for a later patch, not a behaviour change).
export const I18N_EN: Record<string, string> = D.I18N.en;
export const I18N_HI: Record<string, string> = D.I18N.hi;

export const COUNTDOWNS = [
  { t: "Asian Para Games", where: "Aichi-Nagoya, Japan", d: "18 to 24 October 2026", at: "2026-10-18T00:00:00+09:00", img: IMG.relay },
  { t: "Los Angeles 2028", where: "Olympic Games, USA", d: "14 to 30 July 2028", at: "2028-07-14T00:00:00-07:00", img: IMG.hero },
  { t: "Ahmedabad 2030", where: "Commonwealth Games, India", d: "Dates to be announced", at: null as string | null, img: IMG.stadium },
];

export const TICKER = [
  ["Hangzhou Asian Games", "Official record haul of 106 medals (28 gold, 38 silver, 40 bronze) · 4th rank"],
  ["Paris 2024 Paralympics", "Historic record 29 medals (7 gold, 9 silver, 13 bronze)"],
  ["Asian Para Games 2026", "Aichi-Nagoya, Japan · 18 to 24 October 2026"],
  ["Los Angeles 2028", "Olympic Games · 14 to 30 July 2028"],
  ["National Sports Portal", "Real-time sports wire dispatches and daily results tracking"],
] as const;

// Display date only. Never use deployment time as a content revision.
export const UPDATED = (import.meta.env?.VITE_BUILD_DATE as string | undefined)?.trim() || "1 November 2026";

export const DAY_NOTES: Record<string, string> = {
  D1: "Opening ceremony in Nagoya.", D2: "India's first two medals: silvers in shooting.", D3: "MMA debut brings India's first bronze in the sport.",
  D4: "Women's cricket final: India beat Sri Lanka for gold.", D8: "Two golds in a day.", D11: "Trap gold for Neeru Dhanda and the women's 4x400m relay gold.",
  D12: "Four golds.", D14: "Peak day: 12 medals, six of them gold.", D15: "Men's cricket beats Pakistan for gold and hockey completes the double.",
  D16: "Closing ceremony at Nagoya City Mizuho Park Athletic Stadium.",
};
