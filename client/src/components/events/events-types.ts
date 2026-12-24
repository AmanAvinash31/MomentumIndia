export interface SportingEvent {
  coverage_json?: string | null;
  coverage?: import("@shared/coverage").Coverage;
  event_id: string;
  event_name: string;
  official_event_name: string | null;
  sport: string;
  discipline: string | null;
  sport_category: string;
  event_type: string | null;
  competition_level: "International" | "National" | "Regional" | "State" | "District" | "Zonal" | "Mass-Participation";
  gender_category: "Open" | "Men" | "Women" | "Mixed" | null;
  age_category: "Senior" | "Junior" | "Youth" | "Sub-Junior" | "Masters" | "Open" | null;
  para_sport: number;
  international_or_domestic: "International" | "Domestic";
  // v1.4.161: nullable — a TBA record with no published dates at all
  // (v-322) stores NULL, never a placeholder window dressed as dates.
  start_date: string | null;
  end_date: string | null;
  date_precision: "EXACT" | "APPROXIMATE" | "MONTH" | "TBA";
  date_status: "CONFIRMED" | "TENTATIVE" | "TBA";
  country: string;
  state_or_union_territory: string;
  city: string;
  district: string | null;
  city_tier?: string | null;
  venue: string | null;
  venue_address: string | null;
  latitude: number;
  longitude: number;
  /**
   * Where the coordinates came from (v1.4.141): "venue" = the event's
   * own published venue coordinates (verified); "city" = the city centre
   * from CITY_COORDS (city-level approximate); null = no coordinates.
   * The hub map's tier-1 "venue" pin requires "venue".
   */
  coordinate_source: "venue" | "city" | null;
  organizer: string | null;
  governing_federation: string | null;
  event_description: string | null;
  competition_format: string | null;
  registration_url: string | null;
  official_event_url: string | null;
  watch_url?: string | null;
  source_urls: string;
  verification_status: "CONFIRMED" | "CROSS-VERIFIED" | "PARTIALLY VERIFIED" | "UNCONFIRMED";
  last_verified_at: string;
  data_verified_at?:string|null;
  links_json?:string;
  event_status: "UPCOMING" | "ONGOING" | "COMPLETED" | "POSTPONED" | "CANCELLED";
  price_or_registration_fee: string | null;
  prize_pool?: string | null;
  registration_deadline: string | null;
  eligibility?: string | null;
  follow_or_participate?: "follow" | "participate" | "both" | null;
  recurring_event: number;
  expected_participants: number | null;
  national_or_international_significance: string | null;
  data_completeness: number;
  last_updated_at: string;
}

/**
 * A directory event as GET /api/events/directory returns it (v1.3.46):
 * the full SportingEvent row plus the view fields the server computes
 * (live status, lane, going rule, Register link). The page and the
 * directory render from this type.
 */
export interface DirectoryPageEvent extends SportingEvent {
  live_status: "upcoming" | "ongoing" | "completed" | "tba" | "postponed" | "cancelled";
  lane: "participate" | "follow";
  going_allowed: boolean;
  going_reason: string;
  register_url: string | null;
  /** Effective registration deadline: the researched override's corrected
   * deadline wins over the dataset's own (see shared/events-directory). */
  effective_registration_deadline: string | null;
}

export interface EventsKPIs {
  totalUnique: number;
  confirmed: number;
  crossVerified: number;
  partiallyVerified: number;
  unconfirmed: number;
  upcoming: number;
  ongoing: number;
  completed: number;
  postponed: number;
  cancelled: number;
  international: number;
  national: number;
  stateLevel: number;
  massParticipation: number;
  marathonEndurance: number;
  ultraTrail: number;
  ironmanTriathlon: number;
  hyroxFitness: number;
  chessMindSports: number;
  olympicSports: number;
  commonwealthSports: number;
  asianGamesSports: number;
  paraSports: number;
  indigenousSports: number;
  awaitingVerification: number;
  statesRepresented: number;
  citiesRepresented: number;
  lastUpdatedAt: string;
}

export interface StateSummary {
  state: string;
  count: number;
  sports: Record<string, number>;
  monthly: number[];
  majorEvents: string[];
  completeness: number;
  upcomingCount: number;
  cities: string[];
  /** Country of the region's events (v1.4.21): "India" for states & UTs,
   *  a foreign country for host regions abroad (Chungcheong, South
   *  Korea). Undefined on summaries built before the field existed. */
  country?: string | null;
}

export const CATEGORY_COLORS: Record<string, string> = {
  "Olympic Sports": "#F59E0B", // Amber
  "Commonwealth Games": "#3B82F6", // Blue
  "Asian Games": "#EC4899", // Pink
  "Marathon & Endurance": "#06B6D4", // Cyan
  "HYROX & Fitness": "#EF4444", // Red
  "Chess & Mind Sports": "#8B5CF6", // Purple
  "Indigenous Sports": "#F97316", // Orange
  "Para-sports": "#10B981", // Emerald
  "Cricket & Leagues": "#22C55E", // Green
  "Motorsports": "#6366F1", // Indigo
  "Default": "#A855F7"
};

