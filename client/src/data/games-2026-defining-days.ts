/**
 * GENERATED — do not hand-edit the medal rows. Re-run:
 *   python3 /tmp/v167/gen-data.py
 *
 * v1.4.167 "Defining Days" data for both 2026 Games pages, ported from
 * Aman's design (~/workspace/user/files/Momentum_India_Defining_Days_0_5sva.html)
 * and the 2026 medallist inventory (games-medallist-inventory-2026.json,
 * md5 339509c92e01e625460b32acd4953a23).
 *
 * Aichi medal rows: the design's RAW block matched row-by-row to the
 * inventory (85/85 matched; per-day counts verified against the
 * v1.4.167 verification report). Glasgow rows: straight from the
 * inventory (39/39, all dated). Totals: Aichi 85 = 21/27/37 (207
 * distinct medallists); Glasgow 39 = 13/17/9 (38 distinct medallists).
 *
 * Consolidated corrections applied here (see PATCH_NOTES §167):
 *  - Sepak takraw men's quadrant bronze: Amarjit Singha -> Ram Kumar Sharma.
 *  - Sarvesh Kushare's "|v" verify flag dropped (silver verified: 2.25m
 *    countback over Fu Chao-hsuan).
 *  - The two Sunil Kumars are distinct people: kabaddi (slug
 *    sunil-kumar-kabaddi) vs wrestling Greco-Roman 87kg (slug sunil-kumar).
 *    Explorer copy says 207 names, counting people not name-strings.
 *  - Ishika and Sumit Kumar (hockey) stay plain text, never a link (v1.4.164).
 *  - Neeru Dhanda: joint-top qualifier with Ray Bassil (Qatar) on 118, a
 *    Games qualification record; final 28 is an ASIAN record (AsR), not an
 *    Asian Games record. Day card says "with 28", never "on 28".
 *  - Kumkum Mohod's recurve final opponent is Oh Yejin (won 6-5).
 *  - Mixed trap: the 34 is an AsR; the previous-record figure is NOT stated
 *    (sources conflict 30 vs 33; 34 beats both).
 *  - Para Games block: 167 athletes competed (not the announced 168); the
 *    previous Para best (111) is never used — the design states none.
 *  - Near-miss marks (all verified, v1.4.167-verify-marks.md): Ankita Dhyani
 *    9:19.24 PB; Asha Ilango 13.83 m (countback note); mixed 10m air rifle
 *    team 376.3; men's 10m air pistol team 1727-53x (NOT the wrong 1730
 *    printed by some PTI wire copy — that is Japan's bronze score);
 *    lightweight double sculls 6:27.42 with the second rower mononymous
 *    "Rohit" (never "Rohit Kumar"); women's 10m air pistol team 1719-44x
 *    (tied Vietnam 1719-46x, lost bronze on inner-10s 44 vs 46).
 *  - Near-miss roll call has 19 entries: the design's 18 plus the omitted
 *    team dressage 4th (201.971, 25 Sep; defending champions).
 *  - Ring day labels are dates: 19 Sep is the opening day and 4 Oct the
 *    closing day — never "Day 0" (19 Sep was Day 1 of the Games).
 *  - Shaili Singh: disputed-result note + CAS appeal pending (9 Oct 2026)
 *    + "Re-check before publishing" flag, Aichi page only.
 *  - Athlete links use the profile (site) slug, not the roster slug,
 *    where they differ: Kiran Pahal -> kiran, Narinder Berwal ->
 *    narender, Rudrankksh Patil -> rudrankksh-balasaheb-patil, Sujeet
 *    Kalkal -> sujeet, Suruchi Singh -> suruchi, T. G. Mani Ratnam ->
 *    ganesh-mani-ratnam-thirumuru. (The inventory's roster_slug is
 *    the wrong form for these six; the old v1.4.164 slug map agrees.)
 *  - Gender split is COMPUTED from the data at render time, never
 *    hardcoded (it matches the design: W 11/11/16, M 7/14/17, Mixed 3/2/4).
 */
export type MedalKind = "g" | "s" | "b";

export type MedalAthlete = {
  /** Display name (inventory form). tag disambiguates same-name athletes. */
  name: string;
  tag?: string;
  /** Profile slug, or null where the name must stay plain text. */
  slug: string | null;
};

export type MedalRow = {
  kind: MedalKind;
  /** Index into the edition's days array (0 = opening day). */
  day: number;
  date: string;
  sport: string;
  event: string;
  athletes: MedalAthlete[];
};

export type DayStory = {
  /** Kicker line above the story title. */
  kick: string;
  title: string;
  text: string;
};

export type RingDay = {
  date: string;
  /** "Opening day" / "Day N" / "Closing day" — never "Day 0". */
  label: string;
  story: DayStory;
};

export type SportTrend = {
  name: string;
  g: number;
  s: number;
  b: number;
  /** Previous-edition G/S/B split; null where the split is not published. */
  prev: [number | null, number | null, number | null];
  prevTotal: number;
  note?: string;
};

export type NearMiss = {
  sport: string;
  name: string;
  event: string;
  mark: string;
  note?: string;
};

export type WhiskerCard = {
  score: string;
  name: string;
  event: string;
  detail: string;
  /** "no" = no medal in the event; "ok" = India still took the medal. */
  kept: boolean;
  tag: string;
};

export type RecordRow = {
  tag: "AsR" | "GR";
  name: string;
  note: string;
  value: string;
};

export type CloseMissSlider = {
  name: string;
  event: string;
  intro: string;
  min: number;
  max: number;
  step: number;
  value: number;
  bronze: number;
  gold: number;
  unit: string;
  /** Outcome line when the slider sits on the athlete's mark. */
  atMark: string;
  /** Outcome line when the slider passes the bronze mark. */
  pastBronze: string;
  /** Outcome line when the slider reaches the gold mark. */
  goldTerritory: string;
  warn: string;
};

export type StarAthlete = {
  name: string;
  copy: string;
};

export type EditionDefiningDays = {
  page: "aichi" | "glasgow";
  bodyClass: string;
  eyebrow: string;
  total: number;
  /** Same total, under the v1.4.164 medals-section name. */
  medalsCount: number;
  /** The medals section intro (v1.4.164): every medal, not just golds. */
  medalsIntro: string;
  gold: number;
  silver: number;
  bronze: number;
  intro: string;
  /** v1.4.168 — hero image at the very top of the page (a real photo
   * already on the site, one per page: the Games venue, also the
   * page's og image). Caption is the plain venue name only. */
  heroImage: string;
  heroAlt: string;
  heroCaption: string;
  /** v1.4.171 — LA28-style hero (approved preview): kicker line and
   * the Games Overview card. Athlete totals are the verified counts
   * from the Games research brief (Aichi 501 per PIB; Glasgow 124
   * flagged off in Delhi on 7 Jul 2026 — 122 competed; Aman's call
   * 2 Dec ~16:08 SGT: "Switch to 124 — flagged off"). */
  heroKicker: string;
  overviewGames: string;
  overviewDates: string;
  overviewHost: string;
  overviewAthletes: number;
  overviewAthletesSub: string;
  days: RingDay[];
  medals: MedalRow[];
  /** Sports with medals, in constellation order (medal count desc). */
  trends: SportTrend[];
  /** Previous-edition label, e.g. "Hangzhou 2023". */
  prevFull: string;
  prevTotals: [number, number, number];
  /** Sports that medalled at the previous edition but won nothing here. */
  darkSports: string[];
  records: RecordRow[];
  /** Nations medal table (Aichi only — Glasgow top 10 is not verifiable
   *  from the research files, so Glasgow carries none). */
  medalTable?: [string, number, number, number][];
  medalTableNote?: string;
  starsHeading: string;
  starsIntro: string;
  stars: StarAthlete[];
  nearIntro: string;
  slider: CloseMissSlider;
  whiskers: WhiskerCard[];
  nearMisses: NearMiss[];
  nearNote: string;
  nearFooter: string;
  /** "What came next" Para block (Aichi only). */
  para?: {
    total: number;
    g: number;
    s: number;
    b: number;
    athletes: number;
    sports: number;
    firstGold: string;
    flags: string;
  };
  sources: string;
  paraSources?: string;
};

export const AICHI_MEDAL_ROWS: MedalRow[] = [
    { kind: "s", day: 1, date: "20 Sep", sport: "Shooting", event: "Women’s 10m air rifle team", athletes: [{ name: "Elavenil Valarivan", slug: "elavenil-valarivan" }, { name: "Sonam Maskar", slug: "sonam-uttam-maskar" }, { name: "Vidarsa Vinod", slug: "vidarsa-kochalumkal-vinod" }] },
    { kind: "s", day: 1, date: "20 Sep", sport: "Shooting", event: "Women’s 10m air rifle", athletes: [{ name: "Elavenil Valarivan", slug: "elavenil-valarivan" }] },
    { kind: "s", day: 2, date: "21 Sep", sport: "Shooting", event: "Men’s 10m air rifle team", athletes: [{ name: "Himanshu Dhillon", slug: "himanshu-dhillon" }, { name: "Parth Mane", slug: "parth-rakesh-mane" }, { name: "Rudrankksh Patil", slug: "rudrankksh-balasaheb-patil" }] },
    { kind: "s", day: 2, date: "21 Sep", sport: "Shooting", event: "Men’s 10m air rifle", athletes: [{ name: "Himanshu Dhillon", slug: "himanshu-dhillon" }] },
    { kind: "b", day: 2, date: "21 Sep", sport: "Mixed martial arts", event: "Women’s 60kg", athletes: [{ name: "Suchika Tariyal", slug: "suchika-tariyal" }] },
    { kind: "b", day: 2, date: "21 Sep", sport: "Shooting", event: "Men’s 10m air rifle", athletes: [{ name: "Rudrankksh Patil", slug: "rudrankksh-balasaheb-patil" }] },
    { kind: "g", day: 3, date: "22 Sep", sport: "Cricket", event: "Women’s tournament", athletes: [{ name: "Harmanpreet Kaur", slug: "harmanpreet-kaur" }, { name: "Smriti Mandhana", slug: "smriti-mandhana" }, { name: "Shafali Verma", slug: "shafali-verma" }, { name: "Arundhati Reddy", slug: "arundhati-reddy" }, { name: "Deepti Sharma", slug: "deepti-sharma" }, { name: "Richa Ghosh", slug: "richa-ghosh" }, { name: "Gunalan Kamalini", slug: "gunalan-kamalini" }, { name: "Bharti Fulmali", slug: "bharati-fulmali" }, { name: "Kranti Gaud", slug: "kranti-goud" }, { name: "Nandani Sharma", slug: "nandani-sharma" }, { name: "Pratika Rawal", slug: "pratika-rawal" }, { name: "Radha Yadav", slug: "radha-yadav" }, { name: "Renuka Singh Thakur", slug: "renuka-singh" }, { name: "Shree Charani", slug: "shree-charani" }, { name: "Shreyanka Patil", slug: "shreyanka-patil" }] },
    { kind: "s", day: 4, date: "23 Sep", sport: "Weightlifting", event: "Women’s 49kg", athletes: [{ name: "Mirabai Chanu", slug: "mirabai-chanu" }] },
    { kind: "b", day: 4, date: "23 Sep", sport: "Shooting", event: "Women’s skeet team", athletes: [{ name: "Maheshwari Chauhan", slug: "maheshwari-chauhan" }, { name: "Parinaaz Dhaliwal", slug: "parinaaz-dhaliwal" }, { name: "Raiza Dhillon", slug: "raiza-dhillon" }] },
    { kind: "b", day: 4, date: "23 Sep", sport: "Shooting", event: "Men’s skeet team", athletes: [{ name: "Anantjeet Singh Naruka", slug: "anant-jeet-singh-naruka" }, { name: "Bhavtegh Singh Gill", slug: "bhavtegh-singh-gill" }, { name: "Mairaj Ahmed Khan", slug: "mairaj-ahmad-khan" }] },
    { kind: "b", day: 4, date: "23 Sep", sport: "Soft tennis", event: "Men’s singles", athletes: [{ name: "Jay Meena", slug: "jay-meena" }] },
    { kind: "b", day: 4, date: "23 Sep", sport: "Badminton", event: "Men’s team", athletes: [{ name: "Arjun M. R.", slug: "arjun-matathil-ramachandran" }, { name: "Ayush Shetty", slug: "ayush-shetty" }, { name: "Chirag Shetty", slug: "chirag-shetty" }, { name: "Dhruv Kapila", slug: "dhruv-kapila" }, { name: "Hariharan Amsakarunan", slug: "hariharan-amsakarunan" }, { name: "Lakshya Sen", slug: "lakshya-sen" }, { name: "Prannoy H. S.", slug: "h-s-prannoy" }, { name: "Satwiksairaj Rankireddy", slug: "satwiksairaj-rankireddy" }, { name: "Srikanth Kidambi", slug: "k-srikanth" }, { name: "Tharun Mannepalli", slug: "tharun-mannepalli" }] },
    { kind: "s", day: 5, date: "24 Sep", sport: "Wushu", event: "Women’s sanda 60kg", athletes: [{ name: "Naorem Roshibina Devi", slug: "naorem-roshibina-devi" }] },
    { kind: "s", day: 5, date: "24 Sep", sport: "Athletics", event: "Mixed 4×400m relay", athletes: [{ name: "Manu T. S.", slug: "manu-thekkinalil-saji" }, { name: "Poovamma Machettira", slug: "poovamma-raju-machettira" }, { name: "Vishal T. K.", slug: "vishal-thennarasu-kayalvizhi" }, { name: "Vithya Ramraj", slug: "vithya-ramraj" }, { name: "Jay Kumar", slug: "jay-kumar" }, { name: "Kiran Pahal", slug: "kiran" }] },
    { kind: "b", day: 5, date: "24 Sep", sport: "Rowing", event: "Men’s double sculls", athletes: [{ name: "Satnam Singh", slug: "satnam-singh" }, { name: "Salman Khan", slug: "salman-khan" }] },
    { kind: "b", day: 5, date: "24 Sep", sport: "Shooting", event: "Mixed skeet team", athletes: [{ name: "Anantjeet Singh Naruka", slug: "anant-jeet-singh-naruka" }, { name: "Parinaaz Dhaliwal", slug: "parinaaz-dhaliwal" }] },
    { kind: "b", day: 5, date: "24 Sep", sport: "Athletics", event: "Women’s 10,000m", athletes: [{ name: "Seema Kumari", slug: "seema" }] },
    { kind: "g", day: 6, date: "25 Sep", sport: "Shooting", event: "Mixed 10m air pistol team", athletes: [{ name: "Kamaljeet Sahlot", slug: "kamaljeet" }, { name: "Suruchi Singh", slug: "suruchi" }] },
    { kind: "s", day: 6, date: "25 Sep", sport: "Shooting", event: "Men’s 50m rifle 3 positions team", athletes: [{ name: "Aishwary Singh Tomar", slug: "aishwary-pratap-singh-tomar" }, { name: "Niraj Kumar", slug: "niraj-kumar" }, { name: "Rudrankksh Patil", slug: "rudrankksh-balasaheb-patil" }] },
    { kind: "s", day: 6, date: "25 Sep", sport: "Athletics", event: "Men’s 10,000m", athletes: [{ name: "Gulveer Singh", slug: "gulveer-singh" }] },
    { kind: "b", day: 6, date: "25 Sep", sport: "Table tennis", event: "Mixed doubles", athletes: [{ name: "Diya Chitale", slug: "diya-parag-chitale" }, { name: "Manush Shah", slug: "manush-utpalbhai-shah" }] },
    { kind: "b", day: 6, date: "25 Sep", sport: "Athletics", event: "Women’s shot put", athletes: [{ name: "Manpreet Kaur", slug: "manpreet-kaur" }] },
    { kind: "b", day: 6, date: "25 Sep", sport: "Athletics", event: "Women’s pole vault", athletes: [{ name: "Baranica Elangovan", slug: "baranica-elangovan" }] },
    { kind: "g", day: 7, date: "26 Sep", sport: "Kabaddi", event: "Women’s tournament", athletes: [{ name: "Pushpa Rana", slug: "pushpa" }, { name: "Bhavna Thakur", slug: "bhavna-thakur" }, { name: "Jyoti Thakur", slug: "jyoti-kabaddi" }, { name: "Manisha Kumari", slug: "manisha-kumari" }, { name: "Nikita Kumari", slug: "nikita-kumari" }, { name: "Pinki Roy", slug: "pinki-roy" }, { name: "Pooja Hathwala", slug: "pooja-hathwala" }, { name: "Raj Rani", slug: "raj-rani" }, { name: "Ritu Negi", slug: "ritu-negi" }, { name: "Ritu Sheoran", slug: "ritu-sheoran" }, { name: "Sanju Devi", slug: "sanju-devi" }, { name: "Sonali Shingate", slug: "sonali-vishnu-shingate" }] },
    { kind: "g", day: 7, date: "26 Sep", sport: "Kabaddi", event: "Men’s tournament", athletes: [{ name: "Sunil Kumar", tag: "kabaddi", slug: "sunil-kumar-kabaddi" }, { name: "Ankit Jaglan", slug: "ankit-jaglan" }, { name: "Arjun Deshwal", slug: "arjun-deshwal" }, { name: "Ashu Malik", slug: "ashu-malik" }, { name: "Aslam Inamdar", slug: "aslam-inamdar" }, { name: "Ayan Lohchab", slug: "ayan-lohchab" }, { name: "Devank Dalal", slug: "devank-dalal" }, { name: "Gaurav Khatri", slug: "gaurav-khatri" }, { name: "Jaideep Dahiya", slug: "jaideep-dahiya" }, { name: "Pawan Sehrawat", slug: "pawan-sehrawat" }, { name: "Rahul Sethpal", slug: "rahul-sethpal" }, { name: "Sumit Sangwan", slug: "sumit-sangwan-kabaddi" }] },
    { kind: "s", day: 7, date: "26 Sep", sport: "Athletics", event: "Men’s marathon", athletes: [{ name: "Sawan Barwal", slug: "sawan-barwal" }] },
    { kind: "s", day: 7, date: "26 Sep", sport: "Shooting", event: "Women’s 50m rifle 3 positions", athletes: [{ name: "Ashi Chouksey", slug: "ashi-chouksey" }, { name: "Tilottama Sen", slug: null }, { name: "Vidarsa Vinod", slug: "vidarsa-kochalumkal-vinod" }] },
    { kind: "s", day: 7, date: "26 Sep", sport: "Athletics", event: "Men’s shot put", athletes: [{ name: "Tajinderpal Singh Toor", slug: "tajinderpal-singh-toor" }] },
    { kind: "b", day: 7, date: "26 Sep", sport: "Squash", event: "Mixed doubles", athletes: [{ name: "Velavan Senthilkumar", slug: "velavan-senthilkumar" }, { name: "Joshna Chinappa", slug: "joshana-chinappa" }] },
    { kind: "b", day: 7, date: "26 Sep", sport: "Athletics", event: "Women’s 400m", athletes: [{ name: "Prachi Choudhary", slug: "prachi" }] },
    { kind: "s", day: 8, date: "27 Sep", sport: "Squash", event: "Men’s singles", athletes: [{ name: "Abhay Singh", slug: "abhay-singh" }] },
    { kind: "s", day: 8, date: "27 Sep", sport: "Squash", event: "Women’s singles", athletes: [{ name: "Anahat Singh", slug: "anahat-singh" }] },
    { kind: "s", day: 8, date: "27 Sep", sport: "Athletics", event: "Women’s long jump", athletes: [{ name: "Ancy Sojan", slug: "ancy-sojan-edappilly" }] },
    { kind: "s", day: 8, date: "27 Sep", sport: "Athletics", event: "Men’s high jump", athletes: [{ name: "Sarvesh Kushare", slug: "sarvesh-anil-kushare" }] },
    { kind: "b", day: 8, date: "27 Sep", sport: "Athletics", event: "Women’s 200m", athletes: [{ name: "Harita Bhadra", slug: "harita-bhadra" }] },
    { kind: "b", day: 8, date: "27 Sep", sport: "Athletics", event: "Men’s decathlon", athletes: [{ name: "Tejaswin Shankar", slug: "tejaswin-shankar" }] },
    { kind: "b", day: 8, date: "27 Sep", sport: "Athletics", event: "Women’s 3000m steeplechase", athletes: [{ name: "Parul Chaudhary", slug: "parul-chaudhary" }] },
    { kind: "s", day: 9, date: "28 Sep", sport: "Shooting", event: "Women’s 25m pistol", athletes: [{ name: "Esha Singh", slug: "esha-singh" }] },
    { kind: "s", day: 9, date: "28 Sep", sport: "Athletics", event: "Men’s 1500m", athletes: [{ name: "Gulveer Singh", slug: "gulveer-singh" }] },
    { kind: "s", day: 9, date: "28 Sep", sport: "Athletics", event: "Men’s long jump", athletes: [{ name: "Murali Sreeshankar", slug: "sreeshankar" }] },
    { kind: "s", day: 9, date: "28 Sep", sport: "Athletics", event: "Men’s javelin throw", athletes: [{ name: "Yashvir Singh", slug: null }] },
    { kind: "b", day: 9, date: "28 Sep", sport: "Kurash", event: "Women’s 78kg", athletes: [{ name: "Pincky Balhara", slug: "pincky-balhara" }] },
    { kind: "b", day: 9, date: "28 Sep", sport: "Athletics", event: "Women’s 400m hurdles", athletes: [{ name: "Vithya Ramraj", slug: "vithya-ramraj" }] },
    { kind: "b", day: 9, date: "28 Sep", sport: "Athletics", event: "Women’s 5000m", athletes: [{ name: "Parul Chaudhary", slug: "parul-chaudhary" }] },
    { kind: "b", day: 9, date: "28 Sep", sport: "Athletics", event: "Men’s javelin throw", athletes: [{ name: "Rohit Yadav", slug: "rohit-yadav" }] },
    { kind: "g", day: 10, date: "29 Sep", sport: "Shooting", event: "Women’s trap", athletes: [{ name: "Neeru Dhanda", slug: "neeru-dhanda" }] },
    { kind: "g", day: 10, date: "29 Sep", sport: "Athletics", event: "Women’s 4×400m relay", athletes: [{ name: "Kiran Pahal", slug: "kiran" }, { name: "Poovamma Machettira", slug: "poovamma-raju-machettira" }, { name: "Prachi Choudhary", slug: "prachi" }, { name: "Vithya Ramraj", slug: "vithya-ramraj" }] },
    { kind: "s", day: 10, date: "29 Sep", sport: "Shooting", event: "Women’s trap team", athletes: [{ name: "Aashima Ahlawat", slug: "aashima-ahlawat" }, { name: "Manisha Keer", slug: "manisha-keer" }, { name: "Neeru Dhanda", slug: "neeru-dhanda" }] },
    { kind: "b", day: 10, date: "29 Sep", sport: "Boxing", event: "Men’s +90kg", athletes: [{ name: "Narender Berwal", slug: "narender" }] },
    { kind: "b", day: 10, date: "29 Sep", sport: "Athletics", event: "Men’s 5000m", athletes: [{ name: "Gulveer Singh", slug: "gulveer-singh" }] },
    { kind: "b", day: 10, date: "29 Sep", sport: "Athletics", event: "Mixed 4×100m relay", athletes: [{ name: "Gurindervir Singh", slug: "gurindervir-singh" }, { name: "Abinaya Rajarajan", slug: null }, { name: "Sneha Gowda", slug: "sneha-gowda" }, { name: "Animesh Kujur", slug: "animesh-kujur" }, { name: "Harita Bhadra", slug: "harita-bhadra" }] },
    { kind: "b", day: 10, date: "29 Sep", sport: "Athletics", event: "Women’s high jump", athletes: [{ name: "Pooja Singh", slug: "pooja" }] },
    { kind: "b", day: 10, date: "29 Sep", sport: "Athletics", event: "Men’s 4×400m relay", athletes: [{ name: "Vishal T. K.", slug: "vishal-thennarasu-kayalvizhi" }, { name: "Dharmveer Choudhary", slug: "dharmveer-choudhary" }, { name: "Rajesh Ramesh", slug: "rajesh-ramesh" }, { name: "Manu T. S.", slug: "manu-thekkinalil-saji" }, { name: "Jay Kumar", slug: "jay-kumar" }] },
    { kind: "g", day: 11, date: "30 Sep", sport: "Archery", event: "Women’s team compound", athletes: [{ name: "Chikitha Taniparthi", slug: "chikitha-taniparthi" }, { name: "Jyothi Surekha Vennam", slug: "jyothi-surekha-vennam" }, { name: "Prithika Pradeep", slug: "prithika-pradeep" }] },
    { kind: "g", day: 11, date: "30 Sep", sport: "Archery", event: "Mixed team compound", athletes: [{ name: "Chikitha Taniparthi", slug: "chikitha-taniparthi" }, { name: "Sahil Jadhav", slug: "sahil-rajesh-jadhav" }] },
    { kind: "g", day: 11, date: "30 Sep", sport: "Shooting", event: "Mixed trap team", athletes: [{ name: "Kynan Chenai", slug: "kynan-darius-chenai" }, { name: "Neeru Dhanda", slug: "neeru-dhanda" }] },
    { kind: "g", day: 11, date: "30 Sep", sport: "Archery", event: "Men’s team compound", athletes: [{ name: "Kushal Dalal", slug: "kushal-dalal" }, { name: "Sahil Jadhav", slug: "sahil-rajesh-jadhav" }, { name: "T. G. Mani Ratnam", slug: "ganesh-mani-ratnam-thirumuru" }] },
    { kind: "b", day: 11, date: "30 Sep", sport: "Boxing", event: "Women’s 60kg", athletes: [{ name: "Priya Ghanghas", slug: "priya" }] },
    { kind: "b", day: 11, date: "30 Sep", sport: "Boxing", event: "Men’s 90kg", athletes: [{ name: "Kapil Pokhariya", slug: "kapil-pokhariya" }] },
    { kind: "b", day: 11, date: "30 Sep", sport: "Wrestling", event: "Men’s Greco-Roman 87kg", athletes: [{ name: "Sunil Kumar", tag: "wrestling", slug: "sunil-kumar" }] },
    { kind: "s", day: 12, date: "1 Oct", sport: "Sailing", event: "Men’s 49er", athletes: [{ name: "Manu Francis", slug: "manu-francis" }, { name: "Prince Noble", slug: "prince-kurisinkal-noble" }] },
    { kind: "s", day: 12, date: "1 Oct", sport: "Wrestling", event: "Men’s Greco-Roman 97kg", athletes: [{ name: "Nitesh Siwach", slug: "nitesh-siwach" }] },
    { kind: "b", day: 12, date: "1 Oct", sport: "Squash", event: "Women’s team", athletes: [{ name: "Anahat Singh", slug: "anahat-singh" }, { name: "Tanvi Khanna", slug: "tanvi-khanna" }, { name: "Joshna Chinappa", slug: "joshana-chinappa" }, { name: "Shameena Riaz", slug: "shameena-riaz" }] },
    { kind: "b", day: 12, date: "1 Oct", sport: "Archery", event: "Men’s individual compound", athletes: [{ name: "T. G. Mani Ratnam", slug: "ganesh-mani-ratnam-thirumuru" }] },
    { kind: "b", day: 12, date: "1 Oct", sport: "Squash", event: "Men’s team", athletes: [{ name: "Abhay Singh", slug: "abhay-singh" }, { name: "Veer Chotrani", slug: "veer-manish-chotrani" }, { name: "Velavan Senthilkumar", slug: "velavan-senthilkumar" }, { name: "Suraj Chand", slug: "suraj-kumar-chand" }] },
    { kind: "b", day: 12, date: "1 Oct", sport: "Sailing", event: "Women’s 49erFX", athletes: [{ name: "Harshita Tomar", slug: "harshita-tomar" }, { name: "Shital Verma", slug: "shital-verma" }] },
    { kind: "g", day: 13, date: "2 Oct", sport: "Archery", event: "Women’s team recurve", athletes: [{ name: "Ankita Bhakat", slug: "ankita-bhakat" }, { name: "Kirti Sharma", slug: "kirti-sharma" }, { name: "Kumkum Mohod", slug: "kumkum-anil-mohod" }] },
    { kind: "g", day: 13, date: "2 Oct", sport: "Boxing", event: "Women’s 75kg", athletes: [{ name: "Lovlina Borgohain", slug: "lovlina-borgohain" }] },
    { kind: "g", day: 13, date: "2 Oct", sport: "Boxing", event: "Women’s 65kg", athletes: [{ name: "Parveen Hooda", slug: "parveen-hooda" }] },
    { kind: "g", day: 13, date: "2 Oct", sport: "Wrestling", event: "Men’s freestyle 65kg", athletes: [{ name: "Sujeet Kalkal", slug: "sujeet" }] },
    { kind: "g", day: 13, date: "2 Oct", sport: "Boxing", event: "Men’s 80kg", athletes: [{ name: "Ankush Panghal", slug: "ankush" }] },
    { kind: "g", day: 13, date: "2 Oct", sport: "Hockey", event: "Women’s tournament", athletes: [{ name: "Salima Tete", slug: "salima-tete" }, { name: "Lalremsiami Hmarzote", slug: "lalremsiami" }, { name: "Navneet Kaur", slug: "navneet-kaur" }, { name: "Deepika Sehrawat", slug: "deepika-sehrawat" }, { name: "Ishika Chaudhary", slug: "ishika-chaudhary" }, { name: "Baljeet Kaur", slug: "baljeet-kaur" }, { name: "Beauty Dungdung", slug: "beauty-dungdung" }, { name: "Nikki Pradhan", slug: "nikki-pradhan" }, { name: "Sakshi Rana", slug: "sakshi-rana" }, { name: "Sunelita Toppo", slug: "sunelita-toppo" }, { name: "Neha Goyal", slug: "neha-goyal" }, { name: "Ishika", slug: null }, { name: "Sushila Chanu Pukhrambam", slug: "sushila-chanu" }, { name: "Lalthantluangi", slug: "lalthantluangi" }, { name: "Jyoti Rumavat", slug: "jyoti-hockey" }, { name: "Shilpi Dabas", slug: "shilpi-dabas" }, { name: "Savita Punia", slug: "savita-punia" }, { name: "Bichu Devi Kharibam", slug: "bichu-devi-kharibam" }] },
    { kind: "s", day: 13, date: "2 Oct", sport: "Archery", event: "Mixed team recurve", athletes: [{ name: "Kumkum Mohod", slug: "kumkum-anil-mohod" }, { name: "Dhiraj Bommadevara", slug: "dhiraj-bommadevara" }] },
    { kind: "s", day: 13, date: "2 Oct", sport: "Archery", event: "Men’s team recurve", athletes: [{ name: "Dhiraj Bommadevara", slug: "dhiraj-bommadevara" }, { name: "Neeraj Chauhan", slug: "neeraj-chauhan" }, { name: "Yashdeep Bhoge", slug: "yashdeep-sanjay-bhoge" }] },
    { kind: "b", day: 13, date: "2 Oct", sport: "Sailing", event: "Women’s ILCA 6", athletes: [{ name: "Nethra Kumanan", slug: "nethra-kumanan" }] },
    { kind: "b", day: 13, date: "2 Oct", sport: "Sepak takraw", event: "Men’s quadrant", athletes: [{ name: "Arun Raju", slug: "arun-raju" }, { name: "Bobby Kumar", slug: "bobby-kumar" }, { name: "Ram Kumar Sharma", slug: "ram-kumar-sharma" }, { name: "Malemnganba Singh Sorokhaibam", slug: "malemnganba-singh-sorokhaibam" }, { name: "Lokhon Singh Elangbam", slug: "lokhon-singh-elangbam" }, { name: "Akash Yumnam", slug: "akash-yumnam" }] },
    { kind: "g", day: 14, date: "3 Oct", sport: "Archery", event: "Women’s individual recurve", athletes: [{ name: "Kumkum Mohod", slug: "kumkum-anil-mohod" }] },
    { kind: "g", day: 14, date: "3 Oct", sport: "Golf", event: "Women’s individual", athletes: [{ name: "Pranavi Urs", slug: "pranavi-sharath-urs" }] },
    { kind: "g", day: 14, date: "3 Oct", sport: "Cricket", event: "Men’s tournament", athletes: [{ name: "Shreyas Iyer", slug: "shreyas-iyer" }, { name: "Tilak Varma", slug: "tilak-varma" }, { name: "Ravi Bishnoi", slug: "ravi-bishnoi" }, { name: "Jasprit Bumrah", slug: "jasprit-bumrah" }, { name: "Shivam Dube", slug: "shivam-dube" }, { name: "Ishan Kishan", slug: "ishan-kishan" }, { name: "Vipraj Nigam", slug: "vipraj-nigam" }, { name: "Axar Patel", slug: "axar-patel" }, { name: "Sanju Samson", slug: "sanju-samson" }, { name: "Abhishek Sharma", slug: "abhishek-sharma" }, { name: "Arshdeep Singh", slug: "arshdeep-singh-cricket" }, { name: "Washington Sundar", slug: "washington-sundar" }, { name: "Vaibhav Sooryavanshi", slug: "vaibhav-suryavanshi" }, { name: "Yash Thakur", slug: "yash-thakur" }] },
    { kind: "g", day: 14, date: "3 Oct", sport: "Wrestling", event: "Men’s freestyle 57kg", athletes: [{ name: "Aman Sehrawat", slug: "aman-sehrawat" }] },
    { kind: "g", day: 14, date: "3 Oct", sport: "Hockey", event: "Men’s tournament", athletes: [{ name: "Harmanpreet Singh", slug: "harmanpreet-singh" }, { name: "Dilpreet Singh", slug: "dilpreet-singh" }, { name: "Shilanand Lakra", slug: "shilanand-lakra" }, { name: "Sukhjeet Singh", slug: "sukhjeet-singh-hockey" }, { name: "Mandeep Singh", slug: "mandeep-singh-hockey" }, { name: "Abhishek Nain", slug: "abhishek-nain" }, { name: "Rajinder Singh", slug: "rajinder-singh-2002" }, { name: "Raj Kumar Pal", slug: "raj-kumar-pal" }, { name: "Hardik Singh", slug: "hardik-singh" }, { name: "Manpreet Singh", slug: "manpreet-singh-hockey" }, { name: "Nilakanta Sharma", slug: "nilakanta-sharma" }, { name: "Vivek Prasad", slug: "vivek-prasad" }, { name: "Jarmanpreet Singh", slug: "jarmanpreet-singh" }, { name: "Amit Rohidas", slug: "amit-rohidas" }, { name: "Jugraj Singh", slug: "jugraj-singh-1996" }, { name: "Sanjay Rana", slug: "sanjay-rana" }, { name: "Sumit Kumar", slug: null }, { name: "Yashdeep Siwach", slug: "yashdeep-siwach" }, { name: "Mohith H. S.", slug: "mohith-h-s" }, { name: "Suraj Karkera", slug: "suraj-karkera" }] },
    { kind: "s", day: 14, date: "3 Oct", sport: "Golf", event: "Women’s team", athletes: [{ name: "Pranavi Urs", slug: "pranavi-sharath-urs" }, { name: "Aditi Ashok", slug: "aditi-ashok" }, { name: "Diksha Dagar", slug: "diksha-dagar" }] },
    { kind: "s", day: 14, date: "3 Oct", sport: "Wrestling", event: "Women’s freestyle 53kg", athletes: [{ name: "Antim Panghal", slug: "antim" }] },
    { kind: "b", day: 14, date: "3 Oct", sport: "Archery", event: "Men’s individual recurve", athletes: [{ name: "Neeraj Chauhan", slug: "neeraj-chauhan" }] },
    { kind: "b", day: 14, date: "3 Oct", sport: "Wrestling", event: "Men’s freestyle 97kg", athletes: [{ name: "Deepak Punia", slug: "deepak-punia" }] },
];

export const GLASGOW_MEDAL_ROWS: MedalRow[] = [
    { kind: "g", day: 9, date: "1 Aug", sport: "Boxing", event: "Women's 54 kg", athletes: [{ name: "Preeti Pawar", slug: "preeti-pawar" }] },
    { kind: "g", day: 9, date: "1 Aug", sport: "Boxing", event: "Women's 57 kg", athletes: [{ name: "Jaismine Lamboria", slug: "jaismine-lamboria" }] },
    { kind: "g", day: 9, date: "1 Aug", sport: "Athletics", event: "Men's shot put F57", athletes: [{ name: "Soman Rana", slug: "soman-rana" }] },
    { kind: "g", day: 9, date: "1 Aug", sport: "Boxing", event: "Women's 51 kg", athletes: [{ name: "Sakshi Chaudhary", slug: "sakshi-chaudhary" }] },
    { kind: "g", day: 9, date: "1 Aug", sport: "Boxing", event: "Women's 60 kg", athletes: [{ name: "Priya Ghanghas", slug: "priya" }] },
    { kind: "g", day: 9, date: "1 Aug", sport: "Boxing", event: "Women's 70 kg", athletes: [{ name: "Arundhati Choudhary", slug: "arundhati-choudhary" }] },
    { kind: "g", day: 9, date: "1 Aug", sport: "Boxing", event: "Men's 60 kg", athletes: [{ name: "Sachin Siwach", slug: "sachin-siwach" }] },
    { kind: "g", day: 9, date: "1 Aug", sport: "Boxing", event: "Men's 80 kg", athletes: [{ name: "Ankush Panghal", slug: "ankush" }] },
    { kind: "s", day: 9, date: "1 Aug", sport: "Athletics", event: "Men's triple jump", athletes: [{ name: "Praveen Chithravel", slug: "praveen-chithravel" }] },
    { kind: "s", day: 9, date: "1 Aug", sport: "Boxing", event: "Men's 55 kg", athletes: [{ name: "Jadumani Singh Mandengbam", slug: "jadumani-singh" }] },
    { kind: "s", day: 9, date: "1 Aug", sport: "Athletics", event: "Men's shot put F57", athletes: [{ name: "Shubham Juyal", slug: "shubham-juyal" }] },
    { kind: "s", day: 9, date: "1 Aug", sport: "Boxing", event: "Women's 75 kg", athletes: [{ name: "Lovlina Borgohain", slug: "lovlina-borgohain" }] },
    { kind: "s", day: 9, date: "1 Aug", sport: "Boxing", event: "Men's +90 kg", athletes: [{ name: "Narender Berwal", slug: "narender" }] },
    { kind: "b", day: 9, date: "1 Aug", sport: "Athletics", event: "Men's triple jump", athletes: [{ name: "Selva Prabhu Thirumaran", slug: null }] },
    { kind: "b", day: 9, date: "1 Aug", sport: "Judo", event: "Women's 63 kg", athletes: [{ name: "Unnati Sharma", slug: "unnati-sharma" }] },
    { kind: "b", day: 9, date: "1 Aug", sport: "Athletics", event: "Men's 5,000 metres", athletes: [{ name: "Gulveer Singh", slug: "gulveer-singh" }] },
    { kind: "b", day: 1, date: "24 Jul", sport: "Para powerlifting", event: "Men's heavyweight", athletes: [{ name: "Jhandu Kumar", slug: "jhandu-kumar" }] },
    { kind: "g", day: 3, date: "26 Jul", sport: "Weightlifting", event: "Women's 48 kg", athletes: [{ name: "Mirabai Chanu", slug: "mirabai-chanu" }] },
    { kind: "s", day: 3, date: "26 Jul", sport: "Weightlifting", event: "Men's 60 kg", athletes: [{ name: "Rishikanta Singh Chanambam", slug: "rishikanta-singh" }] },
    { kind: "s", day: 3, date: "26 Jul", sport: "Weightlifting", event: "Men's 65 kg", athletes: [{ name: "Muthupandi Raja", slug: "muthupandi-raja" }] },
    { kind: "g", day: 4, date: "27 Jul", sport: "Athletics", event: "Women's shot put F57", athletes: [{ name: "Sharmila Dhankar", slug: "sharmila-dhankar" }] },
    { kind: "s", day: 4, date: "27 Jul", sport: "Weightlifting", event: "Women's 53 kg", athletes: [{ name: "Gyaneshwari Yadav", slug: "gyaneshwari-yadav" }] },
    { kind: "s", day: 4, date: "27 Jul", sport: "Athletics", event: "Men's high jump", athletes: [{ name: "Sarvesh Kushare", slug: "sarvesh-anil-kushare" }] },
    { kind: "s", day: 4, date: "27 Jul", sport: "Weightlifting", event: "Men's 79 kg", athletes: [{ name: "Ajaya Babu Valluri", slug: "ajaya-babu" }] },
    { kind: "b", day: 4, date: "27 Jul", sport: "Weightlifting", event: "Women's 58 kg", athletes: [{ name: "Bindyarani Devi Sorokhaibam", slug: "bindyarani-devi-sorokhaibam" }] },
    { kind: "b", day: 4, date: "27 Jul", sport: "Athletics", event: "Women's shot put F57", athletes: [{ name: "Shilpa Shyla", slug: "shilpa-shyla" }] },
    { kind: "s", day: 5, date: "28 Jul", sport: "Weightlifting", event: "Women's 69 kg", athletes: [{ name: "Harjinder Kaur", slug: "harjinder-kaur" }] },
    { kind: "s", day: 5, date: "28 Jul", sport: "Athletics", event: "Men's 10,000 metres", athletes: [{ name: "Gulveer Singh", slug: "gulveer-singh" }] },
    { kind: "g", day: 6, date: "29 Jul", sport: "Athletics", event: "Men's 100 m T47", athletes: [{ name: "Dilip Gavit", slug: "dilip-gavit" }] },
    { kind: "s", day: 6, date: "29 Jul", sport: "Athletics", event: "Men's long jump", athletes: [{ name: "Murali Sreeshankar", slug: "sreeshankar" }] },
    { kind: "s", day: 6, date: "29 Jul", sport: "Athletics", event: "Men's 100 m T47", athletes: [{ name: "Mohammed Basil", slug: "mohammed-basil" }] },
    { kind: "s", day: 7, date: "30 Jul", sport: "Weightlifting", event: "Men's +110 kg", athletes: [{ name: "Lovepreet Singh", slug: "lovepreet-singh" }] },
    { kind: "b", day: 7, date: "30 Jul", sport: "Athletics", event: "Women's discus throw", athletes: [{ name: "Seema Kaliramna", slug: "seema-kaliramna" }] },
    { kind: "g", day: 8, date: "31 Jul", sport: "Judo", event: "Women's 48 kg", athletes: [{ name: "Asmita Dey", slug: "asmita-dey" }] },
    { kind: "g", day: 8, date: "31 Jul", sport: "Judo", event: "Men's 60 kg", athletes: [{ name: "Harsh Singh", slug: "harsh-singh" }] },
    { kind: "s", day: 8, date: "31 Jul", sport: "Judo", event: "Women's 57 kg", athletes: [{ name: "Yamini Mourya", slug: "yamini-mourya" }] },
    { kind: "s", day: 8, date: "31 Jul", sport: "Athletics", event: "Men's javelin throw", athletes: [{ name: "Neeraj Chopra", slug: "neeraj-chopra" }] },
    { kind: "b", day: 8, date: "31 Jul", sport: "Athletics", event: "Men's decathlon", athletes: [{ name: "Tejaswin Shankar", slug: "tejaswin-shankar" }] },
    { kind: "b", day: 8, date: "31 Jul", sport: "Athletics", event: "Men's javelin throw", athletes: [{ name: "Yashvir Singh", slug: null }] },
];

export const AICHI: EditionDefiningDays = {
  page: "aichi",
  bodyClass: "games-asian-2026-page",
  eyebrow: "20TH ASIAN GAMES",
  total: 85,
  medalsCount: 85,
  medalsIntro: "India’s medal winners and teams.",
  gold: 21,
  silver: 27,
  bronze: 37,
  intro:
    "India finished fourth at Aichi-Nagoya, earning 21 gold, 27 silver and 37 bronze medals. A campaign told through every medal, every sport and the moments that came close.",
  heroImage: "/img/real-nagoya-stadium-1200.webp",
  heroAlt: "Paloma Mizuho Stadium in Nagoya",
  heroCaption: "Paloma Mizuho Stadium, Nagoya",
  heroKicker: "Asian Games · Nagoya · 2026",
  overviewGames: "Asian Games",
  overviewDates: "19 Sep – 4 Oct 2026",
  overviewHost: "Nagoya, Aichi, Japan",
  overviewAthletes: 501,
  overviewAthletesSub: "20 medal sports · 4th on the table",
  days: [
    { date: "19 Sep", label: "Opening day", story: { kick: "Opening ceremony", title: "Two flag-bearers, one last-minute swap", text: "Manu Bhaker and Tajinderpal Singh Toor were named India’s flag-bearers. Toor withdrew after his kit arrived late, and kabaddi star Pawan Sehrawat stepped in beside Bhaker." } },
    { date: "20 Sep", label: "Day 1", story: { kick: "First medals", title: "Silver, silver", text: "India’s first medals came on day one: Elavenil Valarivan took silver in the women’s 10m air rifle, then added team silver with Sonam Maskar and Vidarsa Vinod." } },
    { date: "21 Sep", label: "Day 2", story: { kick: "A new sport, a new podium", title: "First medal in MMA", text: "Suchika Tariyal won bronze in the women’s 60kg, India’s first medal in mixed martial arts. Himanshu Dhillon and the men’s air rifle team took silver, and Rudrankksh Patil added a bronze." } },
    { date: "22 Sep", label: "Day 3", story: { kick: "First gold", title: "216 for 3, bowled out for 69", text: "India’s women’s cricket team beat Sri Lanka by 147 runs for the first gold of the Games. Two days earlier, Shafali Verma had scored her maiden T20I century in the semi-final." } },
    { date: "23 Sep", label: "Day 4", story: { kick: "Four bronzes", title: "The bronze day", text: "Mirabai Chanu took weightlifting silver in the women’s 49kg. The men’s and women’s skeet teams, Jay Meena in soft tennis and the men’s badminton team all took bronze." } },
    { date: "24 Sep", label: "Day 5", story: { kick: "A mixed-team silver", title: "Relay silver, wushu silver", text: "The mixed 4×400m relay team took silver in 3:14.46, Naorem Roshibina Devi won silver in wushu sanda, and Seema Kumari took bronze in the women’s 10,000m." } },
    { date: "25 Sep", label: "Day 6", story: { kick: "First shooting gold", title: "Asian record in the air pistol", text: "Kamaljeet and Suruchi Singh won mixed 10m air pistol team gold with 484.6, listed as an Asian record, after topping qualification on 587. Gulveer Singh took 10,000m silver." } },
    { date: "26 Sep", label: "Day 7", story: { kick: "Kabaddi double", title: "Both teams, both golds", text: "The women beat Iran 37–34 and the men beat Iran 40–34, two golds in one evening. Sawan Barwal took marathon silver in a personal best 2:11:37." } },
    { date: "27 Sep", label: "Day 8", story: { kick: "Four silvers", title: "Four silvers in a day", text: "Abhay Singh and Anahat Singh took the squash singles silvers, Ancy Sojan won long jump silver with 6.53m, and Sarvesh Kushare took high jump silver with 2.25m." } },
    { date: "28 Sep", label: "Day 9", story: { kick: "Eight medals", title: "Javelin one-two for India", text: "Yashvir Singh took javelin silver (85.72m personal best) and Rohit Yadav bronze (84.35m). Gulveer Singh won 1500m silver and Murali Sreeshankar long jump silver. Esha Singh won pistol silver after a shoot-off." } },
    { date: "29 Sep", label: "Day 10", story: { kick: "Two golds", title: "Trap queen, relay gold", text: "Neeru Dhanda was joint-top qualifier with Ray Bassil (Qatar) on 118 — a Games qualification record — and won women’s trap gold with 28, an Asian record. The women’s 4×400m relay won gold in 3:29.69, and five bronzes followed." } },
    { date: "30 Sep", label: "Day 11", story: { kick: "Compound sweep", title: "Three team golds, one shoot-off", text: "India won all three compound team golds. The men beat China 238–237, the women beat China 238–234, and the mixed final against South Korea went to a shoot-off. Neeru Dhanda and Kynan Chenai added mixed trap gold." } },
    { date: "1 Oct", label: "Day 12", story: { kick: "No gold, four bronzes", title: "Squash double bronze", text: "Manu Francis and Prince Noble took sailing silver, and Nitesh Siwach took Greco-Roman silver. Both squash teams won bronze. In cricket, Sri Lanka were bowled out for 45, their lowest T20I total." } },
    { date: "2 Oct", label: "Day 13", story: { kick: "Six golds", title: "The biggest day", text: "Six golds and ten medals, India’s best day. Lovlina Borgohain, Parveen Hooda and Ankush Panghal won boxing golds, Sujeet Kalkal took wrestling gold, and the women’s recurve team and women’s hockey team (1–0 over China) also won." } },
    { date: "3 Oct", label: "Day 14", story: { kick: "Five more golds", title: "Cricket, hockey, a treble", text: "Kumkum Mohod won individual recurve gold for her third archery medal. Pranavi Urs won golf gold, Aman Sehrawat wrestling gold, men’s cricket beat Pakistan by 19 runs, and men’s hockey beat Malaysia 5–1." } },
    { date: "4 Oct", label: "Closing day", story: { kick: "Closing ceremony", title: "Neeru Dhanda carries the flag", text: "No medals on the final day. India finished fourth with 21 gold, 27 silver and 37 bronze, ahead of Uzbekistan on silver medals. Fifteen of the 21 golds came in the last four days." } },
  ],
  medals: AICHI_MEDAL_ROWS,
  trends: [
    { name: "Athletics", g: 1, s: 9, b: 14, prev: [6, 14, 9], prevTotal: 29 },
    { name: "Shooting", g: 3, s: 8, b: 4, prev: [7, 9, 6], prevTotal: 22 },
    { name: "Archery", g: 5, s: 2, b: 2, prev: [5, 2, 2], prevTotal: 9 },
    { name: "Boxing", g: 3, s: 0, b: 3, prev: [0, 1, 3], prevTotal: 4 },
    { name: "Wrestling", g: 2, s: 2, b: 2, prev: [0, null, null], prevTotal: 6 },
    { name: "Squash", g: 0, s: 2, b: 3, prev: [null, null, null], prevTotal: 5 },
    { name: "Sailing", g: 0, s: 1, b: 2, prev: [null, null, null], prevTotal: 3 },
    { name: "Cricket", g: 2, s: 0, b: 0, prev: [2, 0, 0], prevTotal: 2 },
    { name: "Hockey", g: 2, s: 0, b: 0, prev: [1, 0, 1], prevTotal: 2 },
    { name: "Kabaddi", g: 2, s: 0, b: 0, prev: [2, 0, 0], prevTotal: 2 },
    { name: "Golf", g: 1, s: 1, b: 0, prev: [0, 1, 0], prevTotal: 1 },
    { name: "Badminton", g: 0, s: 0, b: 1, prev: [null, null, null], prevTotal: 3 },
    { name: "Kurash", g: 0, s: 0, b: 1, prev: [0, 0, 0], prevTotal: 0 },
    { name: "Mixed martial arts", g: 0, s: 0, b: 1, prev: [0, 0, 0], prevTotal: 0 },
    { name: "Rowing", g: 0, s: 0, b: 1, prev: [null, null, null], prevTotal: 5 },
    { name: "Sepak takraw", g: 0, s: 0, b: 1, prev: [null, null, null], prevTotal: 1 },
    { name: "Soft tennis", g: 0, s: 0, b: 1, prev: [0, 0, 0], prevTotal: 0 },
    { name: "Table tennis", g: 0, s: 0, b: 1, prev: [null, null, null], prevTotal: 1 },
    { name: "Weightlifting", g: 0, s: 1, b: 0, prev: [0, 0, 0], prevTotal: 0 },
    { name: "Wushu", g: 0, s: 1, b: 0, prev: [null, null, null], prevTotal: 1 },
  ],
  prevFull: "Hangzhou 2023",
  prevTotals: [28, 38, 40],
  darkSports: ["Tennis", "Equestrian", "Canoeing"],
  records: [
    { tag: "AsR", name: "Neeru Dhanda", note: "Women’s trap final · gold · 29 Sep. She was joint-top qualifier with Ray Bassil (Qatar) on 118 — a Games qualification record.", value: "28" },
    { tag: "AsR", name: "Kamaljeet and Suruchi Singh", note: "Mixed 10m air pistol team final · gold · 25 Sep. Their qualification score of 587 equalled the Asian record.", value: "484.6" },
    { tag: "AsR", name: "Kynan Chenai and Neeru Dhanda", note: "Mixed trap team final · gold · 30 Sep", value: "34" },
    { tag: "GR", name: "Chikitha Taniparthi and Sahil Jadhav", note: "Mixed team compound ranking round, which they topped before winning gold", value: "1414" },
    { tag: "GR", name: "Dhiraj Bommadevara", note: "Men’s individual recurve ranking round, where he was top seed", value: "698" },
  ],
  medalTable: [
    ["China", 169, 89, 83],
    ["Japan", 83, 95, 91],
    ["South Korea", 39, 43, 68],
    ["India", 21, 27, 37],
    ["Uzbekistan", 21, 25, 24],
    ["Iran", 19, 18, 15],
    ["Thailand", 18, 13, 21],
    ["Kazakhstan", 12, 24, 48],
    ["Hong Kong, China", 11, 19, 24],
    ["Bahrain", 11, 5, 6],
  ],
  medalTableNote:
    "India finished fourth of 40 medalling nations across 469 events in 43 sports. It ranked ahead of Uzbekistan on silver medals (21 gold each).",
  starsHeading: "Athletes of the Games",
  starsIntro: "The athletes who stood on the podium three times. Tap one for every medal and team-mate.",
  stars: [
    { name: "Kumkum Mohod", copy: "Won the individual recurve final 6–5 over South Korea’s Oh Yejin, plus team gold and mixed-team silver." },
    { name: "Neeru Dhanda", copy: "Joint-top qualifier with Ray Bassil (Qatar) on 118, shot 28 in the final, and carried the flag at the closing ceremony." },
    { name: "Vithya Ramraj", copy: "A full set: 4×400m relay gold, mixed relay silver and 400m hurdles bronze in a personal best 54.75." },
    { name: "Gulveer Singh", copy: "Silver in the 10,000m (28:29.38) and 1500m (3:36.72, a personal best), bronze in the 5000m (13:32.75)." },
    { name: "Rudrankksh Patil", copy: "Bronze in the 10m air rifle, plus silvers in the men’s 10m air rifle team and the 50m rifle 3-positions team." },
  ],
  nearIntro:
    "The recap counts 19 fourth-place finishes, six lost bronze-medal matches and seven lost gold finals. These are the moments that came closest.",
  slider: {
    name: "Shaili Singh",
    event: "women’s long jump",
    intro: "Slide Shaili Singh’s last jump and see what the gap meant in the women’s long jump.",
    min: 6.3, max: 6.6, step: 0.01, value: 6.42, bronze: 6.46, gold: 6.55, unit: " m",
    atMark: "Level with <em>6.46 m</em>. The result is disputed, and this is the question the appeal asks.",
    pastBronze: "<em>{gap} cm</em> past the bronze mark. The Indian camp says this is the jump she took.",
    goldTerritory: "<em>Gold territory.</em> Huang Yingying won with 6.55 m, and the Indian camp says her fourth jump was ahead of the gold-winning mark.",
    warn: "Disputed: the Indian camp says officials measured the wrong mark. The Athletics Federation of India appealed to the Court of Arbitration for Sport; the appeal was pending on 9 Oct 2026. Tan Mengyi took bronze at 6.46 m and Huang Yingying gold at 6.55 m. Status last checked 9 Oct 2026.",
  },
  whiskers: [
    { score: "143–144", name: "Chikitha Taniparthi", event: "Compound individual · quarter-final", detail: "Lost to Indonesia’s Nurisa Dian Ashrifah by a single point, a day after winning two golds in the team events.", kept: false, tag: "No medal" },
    { score: "4–6", name: "Dhiraj Bommadevara", event: "Recurve individual · bronze match", detail: "Lost the bronze medal match to his own team-mate Neeraj Chauhan, so India still took the medal. He also won two team silvers.", kept: true, tag: "India kept the medal" },
    { score: "Shoot-off", name: "Esha Singh", event: "25m pistol · final", detail: "Level at the top on 38 hits, she lost the gold in a shoot-off (2–3) and took silver.", kept: true, tag: "Silver" },
  ],
  nearMisses: [
    { sport: "Athletics", name: "Avinash Sable", event: "Men’s 3000m steeplechase", mark: "8:21.67 SB" },
    { sport: "Athletics", name: "Parul Chaudhary", event: "Women’s 1500m", mark: "4:09.46 PB" },
    { sport: "Athletics", name: "Ankita Dhyani", event: "Women’s 3000m steeplechase", mark: "9:19.24 PB" },
    { sport: "Athletics", name: "Asha Ilango", event: "Women’s triple jump", mark: "13.83 m", note: "Tied bronze medallist Li Yi (CHN) on 13.83 m; lost on countback (2nd-best 13.65 vs 13.79)." },
    { sport: "Athletics", name: "Seema Kaliramna", event: "Women’s discus throw", mark: "59.88 m PB" },
    { sport: "Athletics", name: "Tanya Chaudhary", event: "Women’s hammer throw", mark: "65.35 m PB" },
    { sport: "Athletics", name: "Women’s 4×100m relay", event: "Final", mark: "43.57 SB" },
    { sport: "Athletics", name: "Shaili Singh", event: "Women’s long jump (disputed)", mark: "6.42 m" },
    { sport: "Equestrian", name: "Shruti Vora, Hriday Vipul Chheda and Jai Sud", event: "Team dressage", mark: "201.971", note: "Bronze: Japan 204.117 — margin 2.146 points. India were defending champions (Hangzhou gold). Drop score: Gaurav Pundir." },
    { sport: "Shooting", name: "Tilottama Sen", event: "Women’s 50m rifle 3 positions", mark: "337.3" },
    { sport: "Shooting", name: "Anantjeet Singh Naruka", event: "Men’s skeet", mark: "25 in final" },
    { sport: "Shooting", name: "Raiza Dhillon", event: "Women’s skeet", mark: "23 in final" },
    { sport: "Shooting", name: "Parth Mane and Elavenil Valarivan", event: "Mixed 10m air rifle team", mark: "376.3" },
    { sport: "Shooting", name: "Men’s 10m air pistol team", event: "Kamaljeet, Aakash Bharadwaj, Kedarling Uchaganve", mark: "1727-53x", note: "3 points behind Japan’s bronze, 1730." },
    { sport: "Shooting", name: "Women’s 10m air pistol team", event: "Esha Singh, Manu Bhaker, Suruchi Singh", mark: "1719-44x", note: "Tied Vietnam on 1719; lost bronze on inner-10s, 44 vs 46." },
    { sport: "Archery", name: "Dhiraj Bommadevara", event: "Men’s individual recurve", mark: "Bronze match 4–6" },
    { sport: "Sailing", name: "Vishnu Saravanan", event: "Men’s ILCA 7", mark: "Medal race" },
    { sport: "Rowing", name: "Balraj Panwar", event: "Men’s single sculls", mark: "6:54.80" },
    { sport: "Rowing", name: "Ujjwal Kumar Singh and Rohit", event: "Men’s lightweight double sculls", mark: "6:27.42" },
  ],
  nearNote: "SB and PB mean season best and personal best.",
  nearFooter:
    "Nineteen fourth-place finishes are listed in the published results tables; the recap counts 19. SB and PB mean season best and personal best.",
  para: {
    total: 114, g: 30, s: 35, b: 49, athletes: 167, sports: 11,
    firstGold: "Mona Agarwal, women’s 10m air rifle SH1, 19 Oct.",
    flags: "Flag-bearers: Pramod Bhagat and Simran Sharma (opening), Nishad Kumar and Mona Agarwal (closing). India crossed 100 medals for the second time running.",
  },
  sources:
    "Medal results, events, dates and athlete names come from published results tables (Wikipedia’s India at the 2026 Asian Games, cross-checked with Outlook India, Olympics.com and Khel Now). Event scores and margins are quoted from those tables and reports. Day totals add up to 21 gold, 27 silver and 37 bronze. The nations table, gender split and records are from the same published tables. The Shaili Singh result is disputed: the Indian camp challenged the measurement and the Athletics Federation of India appealed to the Court of Arbitration for Sport. The appeal was pending on 9 Oct 2026 and no outcome had been found by then. Status last checked 9 Oct 2026.",
  paraSources:
    "Para Games figures come from the separate Wikipedia page “India at the 2026 Asian Para Games”, cross-checked with Times of India and Indian Express.",
};

export const GLASGOW: EditionDefiningDays = {
  page: "glasgow",
  bodyClass: "games-glasgow-2026-page",
  eyebrow: "23RD COMMONWEALTH GAMES",
  total: 39,
  medalsCount: 39,
  medalsIntro: "India’s medal winners and teams.",
  gold: 13,
  silver: 17,
  bronze: 9,
  intro:
    "India finished fourth at Glasgow, earning 13 gold, 17 silver and 9 bronze medals. A campaign told through every medal, every sport and the moments that came close.",
  heroImage: "/img/ovo-hydro-glasgow-1200.webp",
  heroAlt: "The OVO Hydro in Glasgow at night",
  heroCaption: "The OVO Hydro, Glasgow",
  heroKicker: "Commonwealth Games · Glasgow · 2026",
  overviewGames: "Commonwealth Games",
  overviewDates: "23 Jul – 2 Aug 2026",
  overviewHost: "Glasgow, Scotland",
  overviewAthletes: 124,
  overviewAthletesSub: "Flagged off in Delhi · 5 medal sports · 4th on the table",
  days: [
    { date: "23 Jul", label: "Opening day", story: { kick: "Opening ceremony", title: "King Charles opens the Games", text: "King Charles III opened the Games at the OVO Hydro. Mirabai Chanu carried the flag, Lovlina Borgohain the baton. The 124-member contingent had been flagged off in New Delhi on 7 Jul by the IOA, official kit unveiled, Chef de Mission Rohit Rajpal." } },
    { date: "24 Jul", label: "Day 2", story: { kick: "First medal", title: "Jhandu opens the count", text: "Jhandu Kumar won para powerlifting bronze in the men’s heavyweight, India’s first medal of the Games." } },
    { date: "25 Jul", label: "Day 3", story: { kick: "No medals", title: "A quiet day", text: "No medals on day three. The first medal had come the day before, and the next would come on 26 Jul with Mirabai Chanu’s gold." } },
    { date: "26 Jul", label: "Day 4", story: { kick: "First gold", title: "Mirabai’s gold", text: "Mirabai Chanu won weightlifting gold in the women’s 48kg with a 190kg total — Games records in snatch, clean & jerk and total — beating Nigeria’s Ruth Asuquo Nyong by 22kg. Rishikanta Singh Chanambam and Muthupandi Raja took weightlifting silvers." } },
    { date: "27 Jul", label: "Day 5", story: { kick: "Para breakthrough begins", title: "Sharmila’s gold", text: "Sharmila Dhankar won para athletics gold in the women’s shot put F57 with 9.81m. Sarvesh Kushare took high jump silver on countback, and Gyaneshwari Yadav and Ajaya Babu Valluri took weightlifting silvers." } },
    { date: "28 Jul", label: "Day 6", story: { kick: "Silver by under a second", title: "Gulveer’s 10,000m silver", text: "Gulveer Singh took 10,000m silver in 27:49.78, 0.85 seconds behind Australia’s Ky Robinson. Harjinder Kaur took weightlifting silver in the women’s 69kg." } },
    { date: "29 Jul", label: "Day 7", story: { kick: "Games record", title: "Dilip’s gold", text: "Dilip Mahadu Gavit won the men’s 100m T47 in 10.71s, a Games record, ahead of team-mate Mohammed Basil in an Indian one-two. Murali Sreeshankar took long jump silver with 8.09m." } },
    { date: "30 Jul", label: "Day 8", story: { kick: "Silver by one kilo", title: "Lovepreet’s near miss", text: "Lovepreet Singh took weightlifting silver in the men’s +110kg with 388kg, one kilo behind New Zealand’s David Liti. Seema Kaliramna took discus bronze with 58.65m." } },
    { date: "31 Jul", label: "Day 9", story: { kick: "Judo’s first golds", title: "Asmita and Harsh make history", text: "Asmita Dey and Harsh Singh won India’s first Commonwealth Games judo golds on the same day. Yamini Mourya took judo silver, Neeraj Chopra javelin silver with 85.83m, and Tejaswin Shankar and Yashvir Singh took bronzes." } },
    { date: "1 Aug", label: "Day 10", story: { kick: "Boxing’s perfect day", title: "Sixteen medals in a day", text: "All 10 Indian finalists medalled: 7 gold, 3 silver — the biggest day of the campaign, 16 medals in all. Soman Rana won para athletics gold, and Gulveer Singh added 5000m bronze." } },
    { date: "2 Aug", label: "Closing day", story: { kick: "Closing ceremony", title: "The baton passes on", text: "No medals on the final day. Jaismine Lamboria carried the flag. India finished fourth with 13 gold, 17 silver and 9 bronze, ahead of hosts Scotland on silvers. The Games pass to Ahmedabad 2030." } },
  ],
  medals: GLASGOW_MEDAL_ROWS,
  trends: [
    { name: "Athletics", g: 3, s: 7, b: 6, prev: [1, 4, 3], prevTotal: 8, note: "2026 includes para athletics (3G · 2S · 1B); the able-bodied split was 0G · 5S · 5B." },
    { name: "Boxing", g: 7, s: 3, b: 0, prev: [3, 1, 3], prevTotal: 7 },
    { name: "Weightlifting", g: 1, s: 6, b: 1, prev: [3, 3, 4], prevTotal: 10 },
    { name: "Judo", g: 2, s: 1, b: 1, prev: [0, 2, 1], prevTotal: 3 },
    { name: "Para powerlifting", g: 0, s: 0, b: 1, prev: [0, 0, 0], prevTotal: 0, note: "Birmingham basis is 0 — Sudhir’s gold was voided (CGF tribunal 21 Jul 2023)." },
  ],
  prevFull: "Birmingham 2022",
  prevTotals: [21, 16, 23],
  darkSports: ["Wrestling", "Table tennis", "Badminton", "Hockey", "Squash", "Cricket", "Bowls"],
  records: [
    { tag: "GR", name: "Mirabai Chanu", note: "Weightlifting women’s 48kg · gold · 26 Jul. Games records in snatch, clean & jerk and total.", value: "190 kg" },
    { tag: "GR", name: "Dilip Mahadu Gavit", note: "Para athletics men’s 100m T47 · gold · 29 Jul", value: "10.71 s" },
  ],
  starsHeading: "Athlete of the Games",
  starsIntro: "The one athlete who stood on the podium twice. Tap him for every medal.",
  stars: [
    { name: "Gulveer Singh", copy: "Silver in the 10,000m (27:49.78) and bronze in the 5,000m (13:24.95) — India’s only double medallist at Glasgow." },
  ],
  nearIntro:
    "The recap records 7 fourth-place finishes, two lost judo bronze bouts (officially joint-fifth) and four lost gold finals. These are the moments that came closest.",
  slider: {
    name: "Manpreet Kaur",
    event: "women’s shot put",
    intro: "Slide Manpreet Kaur’s last throw and see what the gap meant in the women’s shot put.",
    min: 17, max: 20, step: 0.01, value: 17.49, bronze: 17.87, gold: 19.88, unit: " m",
    atMark: "Level with <em>17.87 m</em>. That is the bronze-winning mark — Lloydricia Cameron’s final-round throw.",
    pastBronze: "<em>{gap} cm</em> past the bronze mark. Her last throw was a foul, and the bronze stayed with Cameron.",
    goldTerritory: "<em>Gold territory.</em> Sarah Mitton won with 19.88 m.",
    warn: "She held bronze after five rounds — her 17.49m put her in the medal places. Jamaica’s Lloydricia Cameron displaced her with a final-round 17.87m, and Manpreet’s own last throw, her one chance to answer, was a foul.",
  },
  whiskers: [
    { score: "0.30 s", name: "Suyash Jadhav", event: "Men’s 50m freestyle S7 · para swimming", detail: "Fourth in 31.63s, 0.30 seconds behind England’s Bruce Dee and the bronze.", kept: false, tag: "No medal" },
    { score: "0.40 m", name: "Dev Meena", event: "Men’s pole vault", detail: "Fourth with 5.30m, 0.40m behind England’s Owen Heard and the bronze.", kept: false, tag: "No medal" },
    { score: "0.71 s", name: "Ravi Budigina", event: "Men’s 100m freestyle S13 · para swimming", detail: "Fourth in 57.57s, 0.71 seconds behind England’s Matthew Redfern and the bronze.", kept: false, tag: "No medal" },
  ],
  nearMisses: [
    { sport: "Athletics", name: "Priyanka Goswami", event: "Women’s 10,000m race walk · 1 Aug", mark: "45:53.93 SB" },
    { sport: "Athletics", name: "Manpreet Kaur", event: "Women’s shot put · 29 Jul", mark: "17.49 m" },
    { sport: "Athletics", name: "Dev Meena", event: "Men’s pole vault · 1 Aug", mark: "5.30 m" },
    { sport: "Athletics", name: "Nidhi Rani", event: "Women’s discus throw · 30 Jul", mark: "57.10 m" },
    { sport: "Para powerlifting", name: "Ashok Kumar Malik", event: "Men’s lightweight · 24 Jul", mark: "143.8 pts" },
    { sport: "Swimming", name: "Suyash Jadhav", event: "Men’s 50m freestyle S7 · 29 Jul", mark: "31.63 s" },
    { sport: "Swimming", name: "Ravi Budigina", event: "Men’s 100m freestyle S13 · 24 Jul", mark: "57.57 s" },
  ],
  nearNote:
    "Two judo bronze bouts were lost — Harsh Tokas (men’s −81kg) and Ishroop Narang (women’s −78kg), officially joint-fifth. Four gold finals were lost — Jadumani Singh Mandengbam, Lovlina Borgohain and Narender Berwal (boxing) and Yamini Mourya (judo), all silver medallists. Lovlina’s silver is her first Commonwealth Games medal.",
  nearFooter: "Seven fourth-place finishes are listed in the published results tables; the recap counts 7. SB means season best.",
  sources:
    "Sources: Glasgow 2026 Organising Company via Scottish Cycling; Sportstar / The Hindu; Indian Express; The Hindu; Economic Times; Wikipedia “India at the 2026 Commonwealth Games” medallist table (cross-checked against india.com / Bharat21 / Sportstar). Corrected figures used throughout: Birmingham 60 (21/16/23), not 61; Glasgow 39 (13/17/9).",
};
