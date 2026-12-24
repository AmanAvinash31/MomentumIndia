import { addDaysIso, cleanSportLabel, clipSeoText, dedupePlaceParts, eventMetaDescription, eventMetaTitle, formatTitleWithCap, liveStatus, type EventMetaInput } from "./events-directory";
import { formatIstDate, todayIst, toIso8601Utc } from "./time-ist";
import { knownPlace, type EventSubEventSpec } from "./event-schema";

export const BGT_2027_SUB_EVENTS: EventSubEventSpec[] = [
  {
    name: "1st Test · India vs Australia (2027)",
    startDate: "2027-01-21T09:30:00+05:30",
    endDate: "2027-01-25T17:30:00+05:30",
    venue: "Vidarbha Cricket Association Stadium",
    city: "Nagpur",
    state: "Maharashtra",
    country: "India",
  },
  {
    name: "2nd Test · India vs Australia (2027)",
    startDate: "2027-01-29T09:30:00+05:30",
    endDate: "2027-02-02T17:30:00+05:30",
    venue: "MA Chidambaram Stadium (Chepauk)",
    city: "Chennai",
    state: "Tamil Nadu",
    country: "India",
  },
  {
    name: "3rd Test · India vs Australia (2027)",
    startDate: "2027-02-11T09:00:00+05:30",
    endDate: "2027-02-15T17:00:00+05:30",
    venue: "Barsapara Cricket Stadium",
    city: "Guwahati",
    state: "Assam",
    country: "India",
  },
  {
    name: "4th Test · India vs Australia (2027)",
    startDate: "2027-02-19T09:30:00+05:30",
    endDate: "2027-02-23T17:30:00+05:30",
    venue: "JSCA International Stadium Complex",
    city: "Ranchi",
    state: "Jharkhand",
    country: "India",
  },
  {
    name: "5th Test · India vs Australia (2027)",
    startDate: "2027-02-27T09:30:00+05:30",
    endDate: "2027-03-03T17:30:00+05:30",
    venue: "Narendra Modi Stadium",
    city: "Ahmedabad",
    state: "Gujarat",
    country: "India",
  },
];

const HIGH_CTR_EVENT_SEO: Record<string, { title: string; description: string }> = {
  "v-bgt-2027": {
    title: "IND vs AUS Test Series 2027: Dates, 5 Stadiums & IST Timings",
    description: "India vs Australia 2027 Test schedule: 5 Tests (21 Jan–3 Mar) at Nagpur, Chennai, Guwahati (9:00 AM IST), Ranchi & Ahmedabad with venues & IST timings.",
  },
  "v-322": {
    title: "Khelo India Para Games 2026: Host State (Delhi), Venue & Dates",
    description: "Khelo India Para Games 2026 host state is Delhi (New Delhi). 3rd edition expected Dec 2026–Jan 2027 per SAI EOI; venues, schedule & sports updates.",
  },
  "khelo-india-para-games-2026": {
    title: "Khelo India Para Games 2026: Host State (Delhi), Venue & Dates",
    description: "Khelo India Para Games 2026 host state is Delhi (New Delhi). 3rd edition expected Dec 2026–Jan 2027 per SAI EOI; venues, schedule & sports updates.",
  },
  "v-kibg-2027": {
    title: "Khelo India Beach Games 2027: Jan 9–14 Dates, Diu & 6 Sports",
    description: "3rd Khelo India Beach Games 2027 at Ghoghla Beach, Diu (9–14 Jan 2027): 6 medal sports including Beach Kabaddi, Soccer, Volleyball & Sepaktakraw.",
  },
  "v-347": {
    title: "39th National Games 2027: Meghalaya Dates, 36 Sports List & Venues",
    description: "39th National Games 2027 in Meghalaya (Shillong, Tura & Jowai): March 2027 target window, venues, 36 proposed sports list & Services defending title.",
  },
  "asian-para-games-2026": {
    title: "Asian Para Games 2026: India 4th, 114 Medals (30G, 35S, 49B)",
    description: "India finished 4th at the 5th Asian Para Games 2026 in Aichi-Nagoya (18–24 Oct) with 114 medals: 30 gold, 35 silver & 49 bronze. Full standings.",
  },
};

export function eventSubEventsFor(eventId?: string | null): EventSubEventSpec[] | undefined {
  if (eventId === "v-bgt-2027") return BGT_2027_SUB_EVENTS;
  return undefined;
}
import { eventFaqsFor } from "./event-faqs";

export type Fixture = { date: string; end?: string; time?: string; label: string; venue?: string; result?: string };
export type WatchOption = { label: string; detail?: string; url: string; kind?: "youtube" | "boards" | "ott" | "official" };
export type QuickFacts = {
  edition?: string;
  statusSummary?: string;
  hostState?: string;
  hostCities?: string;
  datesLabel?: string;
  totalSports?: string;
  defendingOrBroadcast?: string;
};
export type DailyScoreSummary = {
  seriesStatus?: string;
  latestScoreline?: string;
  asOfLabel?: string;
};
export type MedalTallyEntry = {
  rank?: number;
  team: string;
  gold: number;
  silver: number;
  bronze: number;
  total?: number;
};
export type MedalTally =
  | MedalTallyEntry[]
  | {
      asOfLabel?: string;
      entries?: MedalTallyEntry[];
      rows?: MedalTallyEntry[];
    };
export type NormalizedMedalTally = {
  asOfLabel?: string;
  entries: { rank: number; team: string; gold: number; silver: number; bronze: number; total: number }[];
};
export type Coverage = {
  tier?: number;
  schedule?: Fixture[];
  contenders?: string[];
  profiles?: Record<string,string>;
  team?: string;
  result?: string;
  poll?: { question: string; options: string[] };
  aliases?: string[];
  watch?: WatchOption[];
  quickFacts?: QuickFacts;
  sportsList?: string[];
  dailyScoreSummary?: DailyScoreSummary;
  medalTally?: MedalTally;
  medalTallyAsOf?: string;
};
export type CoveredEvent = EventMetaInput & {
  event_id: string; event_status: string; date_precision: string; date_status: string;
  data_verified_at?: string | null; last_verified_at?: string; last_checked_at?: string | null; match_changed_at?: string | null; last_updated_at?: string; gender_category?: string | null; age_category?: string | null;
  city_tier?: string | null; organizer?: string | null;
  watch_url?: string | null; prize_pool?: string | null; competition_format?: string | null;
  coverage_json?: string | null; coverage?: Coverage;
};
export const diffDays = (a:string,b:string) => Math.round((Date.parse(b)-Date.parse(a))/86400000);
export function coverageOf(e: Pick<CoveredEvent, "coverage_json" | "coverage">): Coverage {
  if (e.coverage) return e.coverage;
  if (!e.coverage_json) return {};
  try { return JSON.parse(e.coverage_json) ?? {}; } catch { return {}; }
}
export function medalTallyFor(
  input: Coverage | Pick<CoveredEvent, "coverage_json" | "coverage">,
): NormalizedMedalTally | null {
  const c: Coverage = "coverage_json" in input || "coverage" in input
    ? coverageOf(input as Pick<CoveredEvent, "coverage_json" | "coverage">)
    : (input as Coverage);
  const raw = c.medalTally;
  if (!raw) return null;
  const rawRows = Array.isArray(raw) ? raw : (raw.entries ?? raw.rows ?? []);
  if (!Array.isArray(rawRows) || rawRows.length === 0) return null;
  const asOfLabel = (!Array.isArray(raw) ? raw.asOfLabel : undefined) || c.medalTallyAsOf || c.dailyScoreSummary?.asOfLabel;
  const cleaned = rawRows
    .map((r) => {
      const team = String(r?.team ?? "").trim();
      if (!team) return null;
      const gold = Math.max(0, Math.trunc(Number(r?.gold) || 0));
      const silver = Math.max(0, Math.trunc(Number(r?.silver) || 0));
      const bronze = Math.max(0, Math.trunc(Number(r?.bronze) || 0));
      const total = r?.total !== undefined && r?.total !== null && Number.isFinite(Number(r.total))
        ? Math.max(0, Math.trunc(Number(r.total)))
        : gold + silver + bronze;
      const explicitRank = Number(r?.rank);
      return {
        rank: Number.isFinite(explicitRank) && explicitRank > 0 ? Math.trunc(explicitRank) : 0,
        team,
        gold,
        silver,
        bronze,
        total,
      };
    })
    .filter((r): r is { rank: number; team: string; gold: number; silver: number; bronze: number; total: number } => r !== null);
  if (!cleaned.length) return null;
  cleaned.sort((a, b) => {
    if (a.rank && b.rank && a.rank !== b.rank) return a.rank - b.rank;
    return b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze || b.total - a.total;
  });
  return {
    asOfLabel: asOfLabel?.trim() || undefined,
    entries: cleaned.map((r, idx) => ({ ...r, rank: r.rank || idx + 1 })),
  };
}
export function tier(e: CoveredEvent) {
  return coverageOf(e).tier ?? (/^(International|Continental|World|Olympic|Major)/i.test(e.competition_level || "") ? 2 :
    /^(National|Major)/i.test(e.competition_level || "") || /multi-sport games|major/i.test(e.event_type || "") ? 1 : 0);
}
export function phase(e: CoveredEvent, today: string) {
  if (["COMPLETED","CANCELLED","POSTPONED"].includes(e.event_status)) return liveStatus(e,today);
  if (!e.start_date || e.date_precision !== "EXACT" || e.date_status !== "CONFIRMED") return "tba";
  return liveStatus({...e,end_date:e.end_date || e.start_date},today);
}
export function buckets<T extends CoveredEvent>(events:T[], today:string) {
  const live:T[]=[], next:T[]=[], recent:T[]=[];
  const limit=addDaysIso(today,14), from=addDaysIso(today,-14);
  for (const e of events) {
    if (!tier(e)) continue;
    const p=phase(e,today);
    if(p==="ongoing") live.push(e);
    if(p==="upcoming" && e.start_date!<=limit) next.push(e);
    if(p==="completed" && (e.end_date||e.start_date!)>=from) recent.push(e);
  }
  const rank=(a:T,b:T)=>tier(b)-tier(a)||Math.abs(diffDays(a.start_date!,today))-Math.abs(diffDays(b.start_date!,today))||a.event_id.localeCompare(b.event_id);
  live.sort(rank);
  next.sort((a,b)=>a.start_date!.localeCompare(b.start_date!)||rank(a,b));
  recent.sort((a,b)=>(b.end_date||b.start_date!).localeCompare(a.end_date||a.start_date!)||rank(a,b));
  return { live,next,recent,spotlight:[...live,...next].sort(rank).slice(0,6) };
}
function isIndiaCountry(country?: string | null): boolean {
  const c = (country ?? "").trim().toLowerCase();
  return !c || c === "india";
}
export function summarizeLiveEvents<T extends CoveredEvent>(events: T[], today: string) {
  const { live, next, recent, spotlight } = buckets(events, today);
  const liveIndia = live.filter((e) => isIndiaCountry(e.country));
  const liveAbroad = live.filter((e) => !isIndiaCountry(e.country));
  const upcomingIndia = next.filter((e) => isIndiaCountry(e.country));
  const upcomingAbroad = next.filter((e) => !isIndiaCountry(e.country));
  return {
    live,
    next,
    recent,
    spotlight,
    liveTotalCount: live.length,
    upcoming14TotalCount: next.length,
    liveIndia,
    liveAbroad,
    upcomingIndia,
    upcomingAbroad,
    liveIndiaCount: liveIndia.length,
    liveAbroadCount: liveAbroad.length,
    upcomingIndiaCount: upcomingIndia.length,
    upcomingAbroadCount: upcomingAbroad.length,
  };
}
export function modified(e:CoveredEvent,today:string) {
  const raw=toIso8601Utc(e.last_updated_at);
  const recorded=raw ? todayIst(new Date(raw)) : e.last_updated_at?.slice(0,10);
  const p=phase(e,today);
  const change=p==="ongoing"?(e.start_date||""):p==="completed"?addDaysIso(e.end_date||e.start_date!,1):p==="upcoming"?addDaysIso(e.start_date!,-30):"";
  const resultDates=(coverageOf(e).schedule??[]).filter(s=>s.result && s.date && s.date<=today).map(s=>s.date);
  return [recorded||"",change,...resultDates].filter(d=>Boolean(d) && d<=today).sort().pop()||"";
}
const BULK_IMPORT_TS = "2026-12-15T16:07:27.021Z";

export function updatedLabel(e: CoveredEvent, today: string, nowMs: number = Date.now()) {
  const iso = toIso8601Utc(e.data_verified_at || e.last_verified_at || e.last_updated_at);
  if (!iso) return e.last_updated_at ? "Last verified " + formatIstDate(e.last_updated_at) : "";
  const d = new Date(iso);
  const data = coverageOf(e);
  const hasLiveContent = Boolean(
    data.dailyScoreSummary?.latestScoreline ||
    data.dailyScoreSummary?.seriesStatus ||
    medalTallyFor(data)?.entries.length ||
    data.result,
  );
  // Daily midnight UTC cron rollover flips (00:00:xx UTC) and Dec 15 bulk import
  // never represent score/medal changes — label honestly as schedule verification.
  const utcH = d.getUTCHours();
  const utcM = d.getUTCMinutes();
  const isMidnightStatusFlip = utcH === 0 && utcM === 0;
  const isBulkImport = iso === BULK_IMPORT_TS;
  const datePart = formatIstDate(iso);
  if (!hasLiveContent || isMidnightStatusFlip || isBulkImport) {
    return `Last verified ${datePart} · Schedule`;
  }
  const ageMs = nowMs - d.getTime();
  const timePart = d.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
  const checkedIso = toIso8601Utc(e.last_checked_at);
  const checkedMs = checkedIso ? Date.parse(checkedIso) : 0;
  if (checkedMs > d.getTime() && checkedMs <= nowMs + 60_000) {
    const cd = new Date(checkedMs);
    const checkedTime = cd.toLocaleTimeString("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
    });
    const checkedDate = formatIstDate(checkedIso!);
    if (todayIst(cd) === today) {
      return `Checked ${checkedTime} IST`;
    }
    return `Checked ${checkedDate} · ${checkedTime} IST`;
  }
  if ((("last_verified_at" in e || "match_changed_at" in e) && (!e.match_changed_at || e.match_changed_at !== e.data_verified_at)) || ageMs < 0 || ageMs > 12 * 3600_000) {
    return `Last verified ${datePart} · ${timePart} IST`;
  }
  return `Updated ${timePart} IST` + (todayIst(d) === today ? "" : ` · ${datePart}`);
}
export function clockLabel(time?:string) {
  if(!time) return "Time TBA";
  const [h,m]=time.split(":");
  return (+h%12||12)+":"+m+" "+(+h<12?"AM":"PM")+" IST";
}
export function dates(start:string,end?:string|null) {
  return formatIstDate(start)+(end && end!==start ? " – "+formatIstDate(end):"");
}
export function startStamp(e: CoveredEvent) {
  const row=coverageOf(e).schedule?.find(s=>s.date===e.start_date && s.time);
  return row ? row.date+"T"+row.time+":00+05:30" : null;
}
const UNHELPFUL_FAQ_ANSWER_RE = /no confirmed india broadcast or stream|\bTBA\b|\bTBC\b|details pending|dates awaiting confirmation|venue to be announced|no confirmed indian entries/i;

export function isTier3OrRegionalEvent(e: CoveredEvent): boolean {
  const lvl = String(e.competition_level || "").toLowerCase();
  const etype = String(e.event_type || "").toLowerCase();
  const name = String(e.event_name || "").toLowerCase();
  if (/\b(district|regional|state|zonal|local|inter-university|college|school|sub-junior)\b/i.test(lvl)) return true;
  if (/\b(local|district|regional|state)\b/i.test(etype) && !/multi-sport games|national games/i.test(etype)) return true;
  const isFlagshipNationalOrIntl =
    /^(international|continental|world|olympic|commonwealth|asian)/i.test(lvl) ||
    /khelo india|national games/i.test(name) ||
    /multi-sport games|national games/i.test(etype) ||
    (coverageOf(e).tier ?? 0) >= 2;
  if (tier(e) === 0 && !isFlagshipNationalOrIntl) return true;
  if (!isFlagshipNationalOrIntl && (e.city_tier === "tier_3" || e.city_tier === "rural")) return true;
  return false;
}

export function isMajorIndianMultiSport(e: CoveredEvent): boolean {
  const c = coverageOf(e);
  if (c.quickFacts || (c.sportsList && c.sportsList.length > 0)) return true;
  const isIndia = !e.country || e.country.toLowerCase().includes("india");
  if (!isIndia) return false;
  const combined = `${e.event_name ?? ""} ${e.sport ?? ""} ${e.event_type ?? ""}`;
  return /khelo india|national games|multi-sport/i.test(combined) && !/\bschool\b/i.test(combined);
}

export function quickFactsFor(e: CoveredEvent, today = todayIst(), watchItems: WatchOption[] = []) {
  const c = coverageOf(e);
  const qf = c.quickFacts;
  const status = phase(e, today);
  const hostState = qf?.hostState || knownPlace(e.state_or_union_territory) || knownPlace(e.country) || "India";
  const hostCities = qf?.hostCities || dedupePlaceParts(knownPlace(e.venue), knownPlace(e.city)).join(" · ") || "Confirmed host venues";
  const datesLabel = qf?.datesLabel || (e.start_date && status !== "tba" ? dates(e.start_date, e.end_date) : "Dates awaiting official confirmation");
  const sportsList = (c.sportsList ?? []).filter(Boolean);
  const totalSports = qf?.totalSports || (sportsList.length ? `${sportsList.length} sports` : knownPlace(e.competition_format) || e.sport);
  const defendingOrBroadcast =
    qf?.defendingOrBroadcast ||
    (watchItems.length
      ? `Broadcast: ${watchItems.map((w) => w.label).join(" · ")}`
      : e.organizer || "Official federation coverage");
  return {
    edition: qf?.edition,
    statusSummary: qf?.statusSummary,
    hostState,
    hostCities,
    datesLabel,
    totalSports,
    defendingOrBroadcast,
    sportsList,
  };
}

export function eventBrief(e:CoveredEvent,today=todayIst()) {
  const data=coverageOf(e), status=phase(e,today), name=e.event_name;
  const day=e.start_date?diffDays(e.start_date,today)+1:0;
  const date=e.start_date && status!=="tba"?dates(e.start_date,e.end_date):"Dates awaiting confirmation";
  const place=dedupePlaceParts(knownPlace(e.venue),knownPlace(e.city),knownPlace(e.state_or_union_territory),knownPlace(e.country)).join(", ") || "Venue to be announced";
  const rows:Fixture[]=data.schedule?.length ? data.schedule : e.start_date && status!=="tba" ?
    [{date:e.start_date,end:e.end_date||undefined,label:"Event window",venue:place,result:data.result}] : [];
  const rawStartTime=rows.find(s=>s.date===e.start_date && s.time)?.time;
  const time=clockLabel(rawStartTime);
  const start=date+" · "+time;
  const watchUrl=e.watch_url && /^https?:\/\/[^/]+/i.test(e.watch_url) ? e.watch_url : null;
  const watchOptions:WatchOption[]=(data.watch ?? []).filter(w=>w?.url && /^https?:\/\/[^/]+/i.test(w.url));
  const watchItems:WatchOption[]=watchOptions.length
    ? watchOptions
    : watchUrl
      ? [{label:"Official coverage on "+new URL(watchUrl).hostname, url:watchUrl, kind:"official"}]
      : [];
  const watch=watchItems.length ? watchItems.map(w=>w.label).join(" · ") : "No confirmed India broadcast or stream.";
  const watchFaqAnswer=watchItems.length
    ? watchItems.map(w=>`${w.label} (${w.url})`).join("; ")
    : watch;
  const names=data.contenders || [];
  const players=[data.team,...names].filter(Boolean).join(", ") || "No confirmed Indian entries listed yet.";
  const format=[knownPlace(e.competition_format),knownPlace(e.prize_pool)].filter(Boolean).join(" · ") || "Details pending";
  const result=data.result || rows.slice().reverse().find(r=>r.result)?.result;
  const quickFacts=quickFactsFor(e,today,watchItems);
  let title = eventMetaTitle(e), description = eventMetaDescription(e as never), banner = "Dates to be confirmed";
  const org = knownPlace((e as CoveredEvent & { organizer?: string | null }).organizer);
  const tally = medalTallyFor(data);
  const tallyLead = tally?.entries[0] ? `${tally.entries[0].team} lead (${tally.entries[0].gold}G, ${tally.entries[0].total} total)` : "";
  const statusTag = status === "ongoing"
    ? `Day ${day} LIVE`
    : status === "completed"
      ? "Completed"
      : e.follow_or_participate === "participate" || e.follow_or_participate === "both"
        ? "Upcoming · Registration open"
        : "Upcoming";

  const sportClean = cleanSportLabel(e.sport);
  const sportParen = sportClean ? ` (${sportClean})` : "";
  if (status === "ongoing") {
    banner = "Day " + day + " Live · Today’s schedule and results";
    title = formatTitleWithCap(
      `${name} LIVE (Day ${day})`,
      [": Dates, Venue, Schedule & Results", ": Dates, Schedule & Results", ": Schedule & Results", ""],
      "| The Momentum India",
      112,
    );
    description = `${name}${sportParen}: ${statusTag} in ${place} (${date}).${result ? ` ${result}.` : ""}${org ? ` Organised by ${org}.` : ""} IST schedule, venues & results.`;
  } else if (status === "completed") {
    banner = e.event_id === "v-302" && tally?.entries[0]
      ? `Completed · Final Results (11–22 Dec 2026 · ${tally.entries[0].team} #1: ${tally.entries[0].gold}G, ${tally.entries[0].silver}S, ${tally.entries[0].bronze}B — ${tally.entries[0].total} total)`
      : "Completed · Results and highlights";
    title = eventMetaTitle(e);
    description = `${name}${sportParen}: ${date} in ${place}. ${result ? `${result}.` : "Final results, winners & standings."}${org ? ` Organised by ${org}.` : ""}`;
  } else if (status === "upcoming") {
    banner = "Upcoming · " + start;
    title = eventMetaTitle(e);
    description = `${name}${sportParen}: ${start} in ${place}. ${statusTag}.${org ? ` Organised by ${org}.` : ""} Venues, schedule & details.`;
  } else if (status !== "tba") {
    banner = status === "postponed" ? "Postponed" : "Cancelled";
    title = formatTitleWithCap(`${name} — ${banner}`, ["", ""], "| The Momentum India", 112);
    description = `${name}${sportParen} in ${place}: ${banner}.${org ? ` Organised by ${org}.` : ""} Check official updates.`;
  } else {
    title = eventMetaTitle(e);
    description = `${name}${sportParen}: ${date} in ${place}. ${statusTag}.${org ? ` Organised by ${org}.` : ""} Schedule & updates.`;
  }

  // Enrich major Indian multi-sport hubs (e.g. Khelo India Para/Youth Games, National Games)
  // directly in <title> & <meta name="description"> using verified Quick Facts + Medal Tally.
  if (data.quickFacts || isMajorIndianMultiSport(e)) {
    const locSnippet = knownPlace(e.city) || quickFacts.hostState || "India";
    if (status === "ongoing") {
      title = formatTitleWithCap(
        `${name} (${quickFacts.hostState || locSnippet})`,
        [
          tally ? `: Medal Tally, Dates (${quickFacts.datesLabel}) & Schedule` : `: Schedule & Dates (${quickFacts.datesLabel})`,
          ": Medal Tally, Schedule & Dates",
          ": Dates, Venue & Schedule",
          "",
        ],
        "| The Momentum India",
        112,
      );
      description = [
        `${name} in ${quickFacts.hostState} (${quickFacts.hostCities})`,
        quickFacts.datesLabel,
        quickFacts.totalSports,
        tallyLead ? `Medal Tally: ${tallyLead}` : "",
        quickFacts.defendingOrBroadcast,
      ].filter(Boolean).join(" · ");
    } else {
      title = formatTitleWithCap(
        `${name} (${locSnippet})`,
        [": Dates, Host State, Sports & Schedule", ": Host State, Dates & Schedule", ": Dates & Schedule", ""],
        "| The Momentum India",
        112,
      );
      description = [
        `${name}${quickFacts.edition ? ` (${quickFacts.edition})` : ""}`,
        `Host: ${quickFacts.hostState} (${quickFacts.hostCities})`,
        quickFacts.datesLabel,
        quickFacts.totalSports,
        tallyLead ? `Medal Tally: ${tallyLead}` : "",
        quickFacts.defendingOrBroadcast,
      ].filter(Boolean).join(" · ");
    }
  }
  const highCtr = HIGH_CTR_EVENT_SEO[e.event_id];
  if (highCtr) {
    title = highCtr.title;
    description = highCtr.description;
  }
  const curated = eventFaqsFor(e.event_id);
  const candidates:[string,string][]=[];
  if(curated?.faqs.length){
    for(const f of curated.faqs) candidates.push([f.q,f.a]);
  } else {
    if(e.start_date && status!=="tba"){
      const faqStart = data.quickFacts?.datesLabel
        ? data.quickFacts.datesLabel
        : rawStartTime
          ? `${date} · ${clockLabel(rawStartTime)}`
          : `${date} (exact session timings awaiting official schedule)`;
      candidates.push(["When does "+name+" start in IST?", faqStart]);
    }
    if(data.quickFacts?.hostState && data.quickFacts?.hostCities){
      candidates.push(["Which state and venues host "+name+"?", `${data.quickFacts.hostState} — ${data.quickFacts.hostCities}.`]);
    } else if(place!=="Venue to be announced"){
      candidates.push(["Where is "+name+" being held?", place]);
    }
    if(quickFacts.sportsList.length){
      candidates.push(["Which sports are included in "+name+"?", `${quickFacts.totalSports}: ${quickFacts.sportsList.join(", ")}.`]);
    }
    if(data.team || names.length){
      candidates.push(["Who are the Indian players/teams in "+name+"?", players]);
    }
    if(watchItems.length){
      candidates.push(["Where to watch "+name+" live in India?", watchFaqAnswer]);
    }
    if(format!=="Details pending"){
      candidates.push(["What is the format and prize pool for "+name+"?", format]);
    }
    if(data.quickFacts?.defendingOrBroadcast){
      candidates.push(["Who is the defending champion and broadcaster for "+name+"?", data.quickFacts.defendingOrBroadcast]);
    }
  }
  const seenQ=new Set<string>();
  const concreteFaq=candidates.filter(([q,a])=>{
    const key=q.trim().toLowerCase();
    if(seenQ.has(key)) return false;
    if(!a || a.trim().length<10 || UNHELPFUL_FAQ_ANSWER_RE.test(a)) return false;
    seenQ.add(key);
    return true;
  });
  const faq = isTier3OrRegionalEvent(e) || concreteFaq.length<3 ? [] : concreteFaq;
  return {title,description:clipSeoText(description,170),banner,day,status,rows,place,time,start,watchUrl,watch,watchItems,players,names,format,faq,quickFacts,result};
}

export function fanQuestion(e:CoveredEvent) {
  const c=coverageOf(e);
  if (c.poll?.options.length) return c.poll;
  if (c.contenders && c.contenders.length>=2)
    return {question:"Who will finish highest among these Indian contenders?",options:c.contenders.slice(0,6)};
  const teams=e.event_name.split(/\s+vs?\.?\s+/i).map(s=>s.split(": ").pop()!.trim());
  if(teams.length===2) return {question:"Who will win?", options:[...teams,"Draw"]};
  return {question:"Who will take the title?",options:["A returning champion","A first-time winner"]};
}
