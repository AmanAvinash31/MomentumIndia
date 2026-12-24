/**
 * Shared Pan-India taxonomy: all 28 States + 8 Union Territories,
 * city-tier classification (tier_1 / tier_2 / tier_3 / rural),
 * district mapping, and verified city centroids for map rendering.
 */

export type CityTier = "tier_1" | "tier_2" | "tier_3" | "rural";

export interface IndiaStateMeta {
  name: string;
  kind: "State" | "UT";
  capital: string;
}

export const INDIA_STATES_AND_UTS: readonly IndiaStateMeta[] = [
  { name: "Andaman and Nicobar Islands", kind: "UT", capital: "Sri Vijaya Puram" },
  { name: "Andhra Pradesh", kind: "State", capital: "Amaravati" },
  { name: "Arunachal Pradesh", kind: "State", capital: "Itanagar" },
  { name: "Assam", kind: "State", capital: "Dispur" },
  { name: "Bihar", kind: "State", capital: "Patna" },
  { name: "Chandigarh", kind: "UT", capital: "Chandigarh" },
  { name: "Chhattisgarh", kind: "State", capital: "Raipur" },
  { name: "Dadra and Nagar Haveli and Daman and Diu", kind: "UT", capital: "Daman" },
  { name: "Delhi", kind: "UT", capital: "New Delhi" },
  { name: "Goa", kind: "State", capital: "Panaji" },
  { name: "Gujarat", kind: "State", capital: "Gandhinagar" },
  { name: "Haryana", kind: "State", capital: "Chandigarh" },
  { name: "Himachal Pradesh", kind: "State", capital: "Shimla" },
  { name: "Jammu and Kashmir", kind: "UT", capital: "Srinagar" },
  { name: "Jharkhand", kind: "State", capital: "Ranchi" },
  { name: "Karnataka", kind: "State", capital: "Bengaluru" },
  { name: "Kerala", kind: "State", capital: "Thiruvananthapuram" },
  { name: "Ladakh", kind: "UT", capital: "Leh" },
  { name: "Lakshadweep", kind: "UT", capital: "Kavaratti" },
  { name: "Madhya Pradesh", kind: "State", capital: "Bhopal" },
  { name: "Maharashtra", kind: "State", capital: "Mumbai" },
  { name: "Manipur", kind: "State", capital: "Imphal" },
  { name: "Meghalaya", kind: "State", capital: "Shillong" },
  { name: "Mizoram", kind: "State", capital: "Aizawl" },
  { name: "Nagaland", kind: "State", capital: "Kohima" },
  { name: "Odisha", kind: "State", capital: "Bhubaneswar" },
  { name: "Puducherry", kind: "UT", capital: "Puducherry" },
  { name: "Punjab", kind: "State", capital: "Chandigarh" },
  { name: "Rajasthan", kind: "State", capital: "Jaipur" },
  { name: "Sikkim", kind: "State", capital: "Gangtok" },
  { name: "Tamil Nadu", kind: "State", capital: "Chennai" },
  { name: "Telangana", kind: "State", capital: "Hyderabad" },
  { name: "Tripura", kind: "State", capital: "Agartala" },
  { name: "Uttar Pradesh", kind: "State", capital: "Lucknow" },
  { name: "Uttarakhand", kind: "State", capital: "Dehradun" },
  { name: "West Bengal", kind: "State", capital: "Kolkata" },
] as const;

export const CITY_TIER_OPTIONS: readonly { value: CityTier; label: string; shortLabel: string }[] = [
  { value: "tier_1", label: "Tier 1 Metro", shortLabel: "Tier 1" },
  { value: "tier_2", label: "Tier 2 City", shortLabel: "Tier 2" },
  { value: "tier_3", label: "Tier 3 Town", shortLabel: "Tier 3" },
  { value: "rural", label: "Rural / Hill", shortLabel: "Rural" },
] as const;

const STATE_ALIAS_MAP: Record<string, string> = {
  "orissa": "Odisha",
  "pondicherry": "Puducherry",
  "uttaranchal": "Uttarakhand",
  "nct of delhi": "Delhi",
  "new delhi": "Delhi",
  "delhi ncr": "Delhi",
  "jammu & kashmir": "Jammu and Kashmir",
  "j&k": "Jammu and Kashmir",
  "andaman & nicobar": "Andaman and Nicobar Islands",
  "andaman & nicobar islands": "Andaman and Nicobar Islands",
  "daman & diu": "Dadra and Nagar Haveli and Daman and Diu",
  "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
  "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
  "dadra & nagar haveli and daman & diu": "Dadra and Nagar Haveli and Daman and Diu",
};

const CANONICAL_STATE_BY_LOWER = new Map<string, string>(
  INDIA_STATES_AND_UTS.map((s) => [s.name.toLowerCase(), s.name]),
);

export function normalizeIndianState(raw: string | null | undefined): string | null {
  const clean = (raw ?? "").trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  if (CANONICAL_STATE_BY_LOWER.has(lower)) return CANONICAL_STATE_BY_LOWER.get(lower)!;
  if (STATE_ALIAS_MAP[lower]) return STATE_ALIAS_MAP[lower];
  return clean;
}

/** Returns canonical Indian State/UT name strictly when in the 36 official States & UTs (excludes Multiple/foreign regions). */
export function isOfficialIndianState(raw: string | null | undefined): string | null {
  const clean = (raw ?? "").trim().toLowerCase();
  if (!clean) return null;
  return CANONICAL_STATE_BY_LOWER.get(clean) ?? STATE_ALIAS_MAP[clean] ?? null;
}

const CITY_CANON_ALIAS: Record<string, string> = {
  "sas nagar": "Mohali",
  "sahibzada ajit singh nagar": "Mohali",
  "mohali": "Mohali",
  "tumkur": "Tumakuru",
  "tumakuru": "Tumakuru",
  "kanpur nagar": "Kanpur",
  "kanpur": "Kanpur",
  "mumbai city": "Mumbai",
  "mumbai suburban": "Mumbai",
  "mumbai": "Mumbai",
  "port blair": "Sri Vijaya Puram",
  "sri vijaya puram": "Sri Vijaya Puram",
  "sri vijaya puram (port blair)": "Sri Vijaya Puram",
  "ramanagara": "Ramanagara",
  "ramanagara (bidadi)": "Ramanagara",
  "ramanagara (bidadi, south bengaluru)": "Ramanagara",
  "gudibande (near bengaluru)": "Gudibande",
  "andrott": "Androth",
  "androth": "Androth",
};

const FOREIGN_CITY_EXCLUDE = new Set([
  "chengdu", "daegu", "daejeon", "lahore", "islamabad", "porec", "poreč",
  "xiamen", "yerevan", "london", "astana", "beijing", "qingdao", "cairo",
  "montpellier", "budapest", "amman", "brasov", "brașov", "novi sad",
  "wijk aan zee", "mississauga", "medellin", "medellín", "tokyo", "nagoya",
  "aichi-nagoya", "glasgow", "los angeles", "paris", "hangzhou", "baku",
  "doha", "dubai", "singapore", "bangkok", "rome", "melbourne", "sydney",
  "manila", "jakarta", "hanoi", "kuala lumpur", "qatar", "morocco",
]);

/** Normalizes Indian city names, merges district/rename duplicates, and excludes placeholders & foreign cities. */
export function canonicalIndianCity(
  rawCity?: string | null,
  rawDistrict?: string | null,
): string | undefined {
  const tryOne = (val?: string | null): string | undefined => {
    const clean = (val ?? "").trim();
    if (!clean) return undefined;
    const lower = clean.toLowerCase();
    if (/^(multiple|tbc|tba|tbd|not published|venue tba|host to be announced|to be (announced|confirmed)|various|unknown|n\/a|-|–|—)\b/i.test(lower)) {
      return undefined;
    }
    if (FOREIGN_CITY_EXCLUDE.has(lower)) return undefined;
    if (CITY_CANON_ALIAS[lower]) return CITY_CANON_ALIAS[lower];
    if (/[&,]/.test(clean) || /\band\b/i.test(clean)) return undefined;
    return clean;
  };
  return tryOne(rawCity) ?? tryOne(rawDistrict);
}

export function normalizeCityTier(raw: string | null | undefined): CityTier | null {
  const clean = (raw ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (clean === "tier_1" || clean === "tier1") return "tier_1";
  if (clean === "tier_2" || clean === "tier2") return "tier_2";
  if (clean === "tier_3" || clean === "tier3") return "tier_3";
  if (clean === "rural") return "rural";
  return null;
}

export function formatCityTierLabel(tier: CityTier | string | null | undefined): string | null {
  const norm = normalizeCityTier(tier);
  if (!norm) return null;
  return CITY_TIER_OPTIONS.find((o) => o.value === norm)?.label ?? null;
}

const TIER_1_CITIES = new Set([
  "new delhi",
  "delhi",
  "mumbai",
  "navi mumbai",
  "thane",
  "bengaluru",
  "bangalore",
  "chennai",
  "kolkata",
  "hyderabad",
  "secunderabad",
  "pune",
  "pimpri chinchwad",
  "ahmedabad",
]);

const TIER_2_CITIES = new Set([
  "jaipur",
  "lucknow",
  "kanpur",
  "nagpur",
  "indore",
  "bhopal",
  "patna",
  "vadodara",
  "surat",
  "rajkot",
  "visakhapatnam",
  "vizag",
  "vijayawada",
  "coimbatore",
  "madurai",
  "tiruchirappalli",
  "trichy",
  "kochi",
  "thiruvananthapuram",
  "kozhikode",
  "thrissur",
  "guwahati",
  "bhubaneswar",
  "cuttack",
  "ranchi",
  "raipur",
  "chandigarh",
  "mohali",
  "gurugram",
  "gurgaon",
  "noida",
  "greater noida",
  "faridabad",
  "ghaziabad",
  "dehradun",
  "nashik",
  "chhatrapati sambhajinagar",
  "aurangabad",
  "varanasi",
  "agra",
  "prayagraj",
  "meerut",
  "ludhiana",
  "jalandhar",
  "amritsar",
  "kota",
  "gwalior",
  "jabalpur",
  "mysuru",
  "mysore",
  "mangaluru",
  "mangalore",
  "hubballi",
  "hubli",
  "warangal",
  "hanamkonda",
  "srinagar",
  "jammu",
  "puducherry",
]);

const RURAL_LOCALITIES = new Set([
  "narainpur",
  "narayanpur",
  "tawang",
  "roing",
  "kaziranga",
  "dhakuakhana",
  "solang",
  "mashobra",
  "gulmarg",
  "andrott",
  "androth",
  "little andaman",
  "mirik",
  "kisama",
  "ozar",
  "dervan",
  "kokamthan",
  "gudibande",
  "bazpur",
  "devgadh bariya",
  "mahendragiri",
  "auroville",
  "morjim",
  "bambolim",
  "munnar",
  "kargil",
  "drass",
]);

export function baseCityName(city: string | null | undefined): string {
  const raw = (city ?? "").trim();
  if (!raw) return "";
  return raw
    .replace(/\s*\([^)]*\)/g, "")
    .split(/[&,]/)[0]
    .trim();
}

export function inferCityTier(
  city: string | null | undefined,
  stateOrUt?: string | null,
  country?: string | null,
): CityTier | null {
  const ctry = (country ?? "India").trim().toLowerCase();
  if (ctry && ctry !== "india" && !ctry.includes("india")) return null;
  const raw = (city ?? "").trim();
  const base = baseCityName(raw).toLowerCase();
  if (!base || base === "tbc" || base === "multiple" || base === "not published" || base === "various") {
    return null;
  }
  if (TIER_1_CITIES.has(base)) return "tier_1";
  if (RURAL_LOCALITIES.has(base)) return "rural";
  if (TIER_2_CITIES.has(base)) return "tier_2";
  // Note regional hill/island states or specific suffixes in raw name
  const lowerRaw = raw.toLowerCase();
  if (lowerRaw.includes("hill locality") || lowerRaw.includes("village")) return "rural";
  if (stateOrUt && stateOrUt.trim().toLowerCase() === "lakshadweep") return "rural";
  return "tier_3";
}

const CITY_TO_DISTRICT: Record<string, string> = {
  "new delhi": "New Delhi",
  "delhi": "Central Delhi",
  "mumbai": "Mumbai",
  "navi mumbai": "Thane",
  "pune": "Pune",
  "pimpri chinchwad": "Pune",
  "nashik": "Nashik",
  "kolhapur": "Kolhapur",
  "nagpur": "Nagpur",
  "sangli": "Sangli",
  "amravati": "Amravati",
  "chhatrapati sambhajinagar": "Chhatrapati Sambhajinagar",
  "ozar": "Nashik",
  "dervan": "Ratnagiri",
  "kokamthan": "Ahilyanagar",
  "bengaluru": "Bengaluru Urban",
  "mysuru": "Mysuru",
  "mangaluru": "Dakshina Kannada",
  "hubballi": "Dharwad",
  "udupi": "Udupi",
  "manipal": "Udupi",
  "moodbidri": "Dakshina Kannada",
  "kalaburagi": "Kalaburagi",
  "tumkur": "Tumakuru",
  "mandya": "Mandya",
  "srirangapatna": "Mandya",
  "chikkamagaluru": "Chikkamagaluru",
  "kodagu": "Kodagu",
  "chintamani": "Chikkaballapur",
  "gudibande": "Chikkaballapur",
  "ramanagara": "Ramanagara",
  "chennai": "Chennai",
  "coimbatore": "Coimbatore",
  "madurai": "Madurai",
  "tiruchirappalli": "Tiruchirappalli",
  "trichy": "Tiruchirappalli",
  "dindigul": "Dindigul",
  "erode": "Erode",
  "tirunelveli": "Tirunelveli",
  "hosur": "Krishnagiri",
  "chidambaram": "Cuddalore",
  "auroville": "Viluppuram",
  "hyderabad": "Hyderabad",
  "secunderabad": "Hyderabad",
  "warangal": "Warangal",
  "hanamkonda": "Hanumakonda",
  "kazipet": "Hanumakonda",
  "khammam": "Khammam",
  "karimnagar": "Karimnagar",
  "nizamabad": "Nizamabad",
  "mahabubnagar": "Mahabubnagar",
  "visakhapatnam": "Visakhapatnam",
  "vijayawada": "NTR District",
  "guntur": "Guntur",
  "amalapuram": "Konaseema",
  "anantapur": "Anantapur",
  "thiruvananthapuram": "Thiruvananthapuram",
  "kochi": "Ernakulam",
  "kozhikode": "Kozhikode",
  "thrissur": "Thrissur",
  "kottayam": "Kottayam",
  "kollam": "Kollam",
  "malappuram": "Malappuram",
  "kodakara": "Thrissur",
  "munnar": "Idukki",
  "kolkata": "Kolkata",
  "siliguri": "Darjeeling",
  "mirik": "Darjeeling",
  "kalyani": "Nadia",
  "patna": "Patna",
  "darbhanga": "Darbhanga",
  "begusarai": "Begusarai",
  "madhubani": "Madhubani",
  "rajgir": "Nalanda",
  "ranchi": "Ranchi",
  "bokaro steel city": "Bokaro",
  "bhubaneswar": "Khordha",
  "cuttack": "Cuttack",
  "sambalpur": "Sambalpur",
  "rourkela": "Sundargarh",
  "balasore": "Balasore",
  "mahendragiri": "Gajapati",
  "raipur": "Raipur",
  "bilaspur": "Bilaspur",
  "durg": "Durg",
  "narainpur": "Narayanpur",
  "bhopal": "Bhopal",
  "indore": "Indore",
  "gwalior": "Gwalior",
  "jabalpur": "Jabalpur",
  "satna": "Satna",
  "dewas": "Dewas",
  "ujjain": "Ujjain",
  "jaipur": "Jaipur",
  "kota": "Kota",
  "bikaner": "Bikaner",
  "jaisalmer": "Jaisalmer",
  "sikar": "Sikar",
  "ajmer": "Ajmer",
  "alwar": "Alwar",
  "bharatpur": "Bharatpur",
  "tonk": "Tonk",
  "sri ganganagar": "Sri Ganganagar",
  "ahmedabad": "Ahmedabad",
  "gandhinagar": "Gandhinagar",
  "surat": "Surat",
  "vadodara": "Vadodara",
  "rajkot": "Rajkot",
  "mehsana": "Mehsana",
  "devgadh bariya": "Dahod",
  "lucknow": "Lucknow",
  "varanasi": "Varanasi",
  "gorakhpur": "Gorakhpur",
  "meerut": "Meerut",
  "kanpur": "Kanpur Nagar",
  "agra": "Agra",
  "prayagraj": "Prayagraj",
  "noida": "Gautam Buddha Nagar",
  "greater noida": "Gautam Buddha Nagar",
  "modinagar": "Ghaziabad",
  "aligarh": "Aligarh",
  "bareilly": "Bareilly",
  "jhansi": "Jhansi",
  "ayodhya": "Ayodhya",
  "gonda": "Gonda",
  "pilibhit": "Pilibhit",
  "muzaffarnagar": "Muzaffarnagar",
  "dehradun": "Dehradun",
  "haridwar": "Haridwar",
  "roorkee": "Haridwar",
  "rishikesh": "Dehradun",
  "nainital": "Nainital",
  "rudrapur": "Udham Singh Nagar",
  "bazpur": "Udham Singh Nagar",
  "chandigarh": "Chandigarh",
  "mohali": "SAS Nagar",
  "patiala": "Patiala",
  "ludhiana": "Ludhiana",
  "jalandhar": "Jalandhar",
  "amritsar": "Amritsar",
  "phagwara": "Kapurthala",
  "rajpura": "Patiala",
  "mandi gobindgarh": "Fatehgarh Sahib",
  "sangrur": "Sangrur",
  "faridkot": "Faridkot",
  "rohtak": "Rohtak",
  "hisar": "Hisar",
  "gurugram": "Gurugram",
  "kurukshetra": "Kurukshetra",
  "panchkula": "Panchkula",
  "bhiwani": "Bhiwani",
  "palwal": "Palwal",
  "bahadurgarh": "Jhajjar",
  "narwana": "Jind",
  "shimla": "Shimla",
  "dharamshala": "Kangra",
  "solang": "Kullu",
  "mashobra": "Shimla",
  "srinagar": "Srinagar",
  "jammu": "Jammu",
  "gulmarg": "Baramulla",
  "leh": "Leh",
  "kargil": "Kargil",
  "guwahati": "Kamrup Metropolitan",
  "silchar": "Cachar",
  "dibrugarh": "Dibrugarh",
  "nalbari": "Nalbari",
  "kaziranga": "Golaghat",
  "dhakuakhana": "Lakhimpur",
  "imphal": "Imphal West",
  "shillong": "East Khasi Hills",
  "aizawl": "Aizawl",
  "agartala": "West Tripura",
  "kohima": "Kohima",
  "kisama": "Kohima",
  "mokokchung": "Mokokchung",
  "itanagar": "Papum Pare",
  "tawang": "Tawang",
  "roing": "Lower Dibang Valley",
  "gangtok": "Gangtok",
  "panaji": "North Goa",
  "bambolim": "North Goa",
  "morjim": "North Goa",
  "margao": "South Goa",
  "vasco da gama": "South Goa",
  "puducherry": "Puducherry",
  "sri vijaya puram": "South Andaman",
  "little andaman": "South Andaman",
  "diu": "Diu",
  "silvassa": "Dadra and Nagar Haveli",
  "daman": "Daman",
  "andrott": "Lakshadweep",
  "androth": "Lakshadweep",
};

export function inferDistrict(
  city: string | null | undefined,
  stateOrUt?: string | null,
): string | null {
  const base = baseCityName(city);
  if (!base) return null;
  const lower = base.toLowerCase();
  if (lower === "tbc" || lower === "multiple" || lower === "not published" || lower === "various") {
    return null;
  }
  if (lower === "bilaspur") {
    const st = (stateOrUt ?? "").trim().toLowerCase();
    return st === "himachal pradesh" ? "Bilaspur" : "Bilaspur";
  }
  return CITY_TO_DISTRICT[lower] ?? base;
}

/**
 * Verified Pan-India city centroids for map fallback when CITY_COORDS (kept exact for unit tests)
 * does not include a regional Tier-2/Tier-3 city.
 */
export const INDIAN_CITY_CENTROIDS: Record<string, [number, number]> = {
  "Kota": [25.2138, 75.8648],
  "Darbhanga": [26.1542, 85.8918],
  "Siliguri": [26.7271, 88.3953],
  "Imphal": [24.8170, 93.9368],
  "Rohtak": [28.8955, 76.6066],
  "Hisar": [29.1492, 75.7217],
  "Jalandhar": [31.3260, 75.5762],
  "Ludhiana": [30.9010, 75.8573],
  "Meerut": [28.9845, 77.7064],
  "Varanasi": [25.3176, 82.9739],
  "Gorakhpur": [26.7606, 83.3732],
  "Jabalpur": [23.1815, 79.9864],
  "Gwalior": [26.2183, 78.1828],
  "Bilaspur": [22.0797, 82.1409],
  "Cuttack": [20.4625, 85.8830],
  "Sambalpur": [21.4669, 83.9812],
  "Nashik": [19.9975, 73.7898],
  "Kolhapur": [16.7050, 74.2433],
  "Rajkot": [22.3039, 70.8022],
  "Surat": [21.1702, 72.8311],
  "Mangaluru": [12.9141, 74.8560],
  "Mysuru": [12.2958, 76.6394],
  "Hubballi": [15.3647, 75.1240],
  "Madurai": [9.9252, 78.1198],
  "Coimbatore": [11.0168, 76.9558],
  "Tiruchirappalli": [10.7905, 78.7047],
  "Trichy": [10.7905, 78.7047],
  "Thrissur": [10.5276, 76.2144],
  "Kozhikode": [11.2588, 75.7804],
  "Vijayawada": [16.5062, 80.6480],
  "Visakhapatnam": [17.6868, 83.2185],
  "Warangal": [17.9689, 79.5941],
  "Hanamkonda": [18.0072, 79.5584],
  "Khammam": [17.2473, 80.1514],
  "Karimnagar": [18.4386, 79.1288],
  "Nizamabad": [18.6725, 78.0941],
  "Mahabubnagar": [16.7488, 78.0035],
  "Anantapur": [14.6819, 77.6006],
  "Sikar": [27.6094, 75.1398],
  "Bikaner": [28.0229, 73.3119],
  "Amravati": [20.9320, 77.7523],
  "Narainpur": [19.7130, 81.2462],
  "Silvassa": [20.2739, 72.9967],
  "Panaji": [15.4909, 73.8278],
  "Margao": [15.2832, 73.9862],
  "Aizawl": [23.7271, 92.7176],
  "Agartala": [23.8315, 91.2868],
  "Shillong": [25.5788, 91.8933],
  "Gangtok": [27.3314, 88.6138],
  "Kohima": [25.6751, 94.1086],
  "Itanagar": [27.0844, 93.6053],
  "Puducherry": [11.9416, 79.8083],
  "Dehradun": [30.3165, 78.0322],
  "Kargil": [34.5539, 76.1349],
  "Leh": [34.1526, 77.5771],
  "Srinagar": [34.0837, 74.7973],
  "Jammu": [32.7266, 74.8570],
  "Kurukshetra": [29.9695, 76.8783],
  "Patiala": [30.3398, 76.3869],
  "Prayagraj": [25.4358, 81.8463],
  "Agra": [27.1767, 78.0081],
  "Kanpur": [26.4499, 80.3319],
  "Begusarai": [25.4182, 86.1272],
  "Madhubani": [26.3537, 86.0717],
  "Rajgir": [25.0268, 85.4201],
};

export function lookupIndianCityCentroid(
  city: string | null | undefined,
  stateOrUt?: string | null,
): [number, number] | null {
  const base = baseCityName(city);
  if (!base) return null;
  // Disambiguate Bilaspur (HP vs Chhattisgarh)
  if (base.toLowerCase() === "bilaspur" && (stateOrUt ?? "").toLowerCase().includes("himachal")) {
    return [31.3413, 76.7623];
  }
  const direct = INDIAN_CITY_CENTROIDS[base];
  if (direct) return direct;
  const lower = base.toLowerCase();
  for (const [k, v] of Object.entries(INDIAN_CITY_CENTROIDS)) {
    if (k.toLowerCase() === lower) return v;
  }
  return null;
}
