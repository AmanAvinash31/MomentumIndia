import { KIYG_ROUTE, KIYG_EDITION_KEY } from "./khelo-india";
export type Edition = {
  key: string;
  label: string;
  route: string;
  eventPath: string;
  sportEvents: Record<string, string>;
  demonstrations?: string[];
  sportAliases?: Record<string, string>;
  hasResults?: boolean;
  upcomingSummary?: string;
};
const youthPath = "/events/khelo-india-youth-games-2026";
export const youthGames: Edition = {
  key: KIYG_EDITION_KEY,
  label: "KIYG 2026",
  route: KIYG_ROUTE,
  eventPath: youthPath,
  hasResults: true,
  demonstrations: ["Sailing", "Karra Samu"],
  sportAliases: {
    "Softball (Debut)": "Softball",
    Kalarippayattu: "Kalaripayattu",
    "Kho Kho": "Kho-Kho",
    "Sailing (Demo)": "Sailing",
    "Karra Samu (Demo)": "Karra Samu",
  },
  sportEvents: {
    Athletics: youthPath + "-athletics-hanumakonda-warangal",
    Archery: youthPath + "-archery-khammam",
    Judo: youthPath + "-judo-karimnagar",
    Kabaddi: youthPath + "-kabaddi-mahabubnagar",
    "Table Tennis": youthPath + "-table-tennis-nizamabad",
  },
};
export const paraGames2026: Edition = {
  key: "kipg-2026",
  label: "Khelo India Para Games 2026",
  route: "/events/khelo-india-para-games-2026",
  eventPath: "/events/khelo-india-para-games-2026",
  hasResults: false,
  upcomingSummary: "Medals haven't started yet — New Delhi host, expected Dec 2026 / Jan 2027 window per SAI EOI. Deep-linked state, sport & medal filters unlock once official results publish.",
  sportEvents: {},
};
export const beachGames2027: Edition = {
  key: "kibg-2027",
  label: "Khelo India Beach Games 2027",
  route: "/events/khelo-india-beach-games-2027",
  eventPath: "/events/khelo-india-beach-games-2027",
  hasResults: false,
  upcomingSummary: "Medals open 9–14 Jan 2027 at Ghoghla Beach, Diu across 6 medal sports (Beach Kabaddi, Beach Soccer, Beach Volleyball, Open Water Swimming, Pencak Silat, Sepaktakraw).",
  sportEvents: {},
};
export const nationalGames2027: Edition = {
  key: "ng-2027",
  label: "39th National Games 2027",
  route: "/events/39th-national-games-2027",
  eventPath: "/events/39th-national-games-2027",
  hasResults: false,
  upcomingSummary: "Target window: March 2027 across Meghalaya (Shillong, Tura & Jowai) with 36 proposed sports. Medal drilldowns go live when official standings publish.",
  sportEvents: {},
};
export const TOURNAMENT_EDITIONS: Record<string, Edition> = {
  "v-302": youthGames,
  "v-322": paraGames2026,
  "khelo-india-para-games-2026": paraGames2026,
  "v-kibg-2027": beachGames2027,
  "v-347": nationalGames2027,
};
export const medals = ["gold", "silver", "bronze"] as const;
export type ResultRow = {
  state: string;
  sport: string;
  event: number;
  name: string;
  gender: string;
  medal: (typeof medals)[number];
  athlete: string;
  date: string | null;
  team: number;
  profile?: string;
};
export const levels = ["state", "sport", "event", "medal", "athlete"] as const;
export type Level = (typeof levels)[number];
export type Slice = Partial<Record<Level, string>>;
export const normal = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");
export function filters(params: URLSearchParams): Slice {
  return Object.fromEntries(
    levels.flatMap((k) => (params.get(k) ? [[k, params.get(k)]] : [])),
  );
}
export function tournamentUrl(edition: Edition, s: Slice = {}) {
  const q = new URLSearchParams({ edition: edition.key });
  for (const k of levels) {
    const raw = s[k]?.trim();
    const v =
      raw &&
      k === "sport" &&
      Object.prototype.hasOwnProperty.call(edition.sportAliases ?? {}, raw)
        ? edition.sportAliases![raw]
        : raw;
    if (v)
      q.set(
        k,
        k === "medal" ? v[0].toUpperCase() + v.slice(1).toLowerCase() : v,
      );
  }
  return edition.route + "?" + q;
}
export function selectResults(rows: ResultRow[], s: Slice) {
  return rows.filter((r) =>
    levels.every(
      (k) =>
        !s[k] ||
        normal(String(r[k])) === normal(s[k]!) ||
        (k === "event" && normal(r.name) === normal(s[k]!)),
    ),
  );
}
export const eventLabel = (r: ResultRow) =>
  [r.name, r.gender === "F" ? "Girls" : r.gender === "M" ? "Boys" : r.gender]
    .filter(Boolean)
    .join(" · ");
export function resultSlice(r: ResultRow): Slice {
  return {
    state: r.state,
    sport: r.sport,
    event: String(r.event),
    medal: r.medal,
    athlete: r.athlete,
  };
}
export function profileKey(name: string, sport: string) {
  const n = normal(name).replace(/[.']/g, "");
  return n.includes(" ") ? normal(sport) + "|" + n : "";
}
export function sportPath(sport: string) {
  return "/sports/" + sport.toLowerCase().replace(/\s+/g, "-");
}
