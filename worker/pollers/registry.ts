import { eventCanonicalSlug, addDaysIso } from "../../shared/events-directory";
import { diffDays, phase, type CoveredEvent } from "../../shared/coverage";
export type Event = CoveredEvent & {
  coordinate_source?: string;
  latitude?: number | null;
  longitude?: number | null;
  official_event_url?: string | null;
  source_urls?: string;
  last_verified_at?: string;
};
export const medals = "https://youth.kheloindia.gov.in/get-medal-tally-data";
const titles: Record<string, string> = {
  "v-004": "2025–26_Vijay_Hazare_Trophy",
  "v-028": "2026_India_Open",
  "v-061": "2026_Chennai_Open_Challenger",
  "v-067": "2026_Indian_Super_League",
  "v-083": "2025–26_Indian_Football_League",
  "v-168": "2026_National_Federation_Cup_Senior_Athletics_Championships",
  "v-188": "2026_Durand_Cup",
  "v-196": "2026_BWF_World_Championships",
  "v-229": "Zimbabwe_women's_cricket_team_in_India_in_2026–27",
  "v-307": "Sri_Lankan_cricket_team_in_India_in_2026–27",
  "v-ind-w-sa-2026": "India_women's_cricket_team_in_South_Africa_in_2026–27",
  "v-312": "2026–27_Senior_Women's_One_Day_Trophy",
};
export function schedule(e: Event, today: string) {
  const p = phase(e, today),
    d = diffDays(today, e.start_date || "");
  const tier =
    p === "completed"
      ? "archive"
      : p === "ongoing"
        ? "live"
        : p !== "upcoming"
          ? "catalog"
          : d <= 7
            ? "upcoming_7d"
            : d <= 30
              ? "upcoming_30d"
              : "catalog";
  return {
    tier,
    poll_interval_mins: {
      archive:
        (e.end_date || e.start_date || "") < addDaysIso(today, -2)
          ? 43200
          : 360,
      live: 360,
      upcoming_7d: 720,
      upcoming_30d: 1440,
      catalog: 2880,
    }[tier],
  };
}
export const venueKey = (e: Event) =>
  [e.venue, e.city, e.state_or_union_territory, e.country]
    .map((x) => x?.trim().toLowerCase().replace(/\s+/g, " ") || "")
    .join("|");
const officialHosts = new Set(
  "the-aiff.com indiankabaddi.org issf-sports.org badmintonindia.org icc-cricket.com paralympic.org worldathletics.org worldarchery.sport hockeyindia.org fih.hockey myksba.com yas.nic.in bwfbadminton.com worldboxing.org ijf.org inside.fifa.com worldaquatics.com fisu.net athleticsindia.com gymnastics.sport".split(
    " ",
  ),
);
function federation(e: Event) {
  try {
    const urls = JSON.parse(e.source_urls || "[]");
    return (
      urls.find((raw: string) => {
        try {
          const u = new URL(raw);
          return (
            u.protocol === "https:" &&
            officialHosts.has(u.hostname.replace(/^www\./, ""))
          );
        } catch {
          return false;
        }
      }) || null
    );
  } catch {
    return null;
  }
}
export function mapping(e: Event, today: string) {
  const id = e.event_id,
    ts = id.match(/^v-tsdb-(\d+)$/)?.[1];
  const wiki =
    titles[id] ||
    (/^Indian Super League:/i.test(e.event_name) &&
    e.start_date! >= "2026-07" &&
    e.start_date! < "2027-07"
      ? "2026–27_Indian_Super_League"
      : null);
  const url =
    id === "v-302"
      ? medals
      : /^https:\/\//i.test(e.official_event_url || "")
        ? e.official_event_url!
        : (federation(e) as string | null);
  const chess = id === "v-fide-wrb-2026" ? "wUgQa6Qd" : null;
  const providers = [
    chess && "lichess",
    ts && "thesportsdb",
    wiki && "wikipedia",
    url && !ts && "official_portal",
    "news_rss",
  ].filter(Boolean) as string[];
  return {
    event_id: id,
    slug: eventCanonicalSlug(e.event_name) || id,
    primary_source_type: providers[0],
    secondary_source_types: JSON.stringify(providers.slice(1)),
    wiki_title: wiki,
    external_id: ts || chess,
    official_url: url,
    fallback_rss_query:
      '"' + e.event_name.replace(/"/g, "").slice(0, 105) + '" ' + e.sport,
    ...schedule(e, today),
    venue_key: venueKey(e),
    data_verified_at: e.data_verified_at || e.last_verified_at || null,
    fields_owned_by_source: JSON.stringify({
      official_portal:
        id === "v-302" ? ["medals"] : ["dates", "venue", "organiser", "status"],
      thesportsdb: ["score", "status", "dates"],
      wikipedia: ["organiser", "results"],
      lichess: ["fixture"],
      news_rss: [],
    }),
  };
}
