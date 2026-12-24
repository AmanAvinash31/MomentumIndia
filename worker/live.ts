import { coverageOf, fanQuestion, phase, tier, type CoveredEvent, type Fixture } from "../shared/coverage";
import { addDaysIso } from "../shared/events-directory";
import { todayIst } from "../shared/time-ist";
import { SITE_ORIGIN } from "../shared/brand";
import { getEventsSnapshot, getResultsSnapshot } from "./cache";
import { getKiygSummary } from "./khelo-india";
import { applyKiygOverlayToEvent } from "../shared/khelo-india";
import { jsonOk, jsonError, readJsonBody, UUID_RE, type Env } from "./types";

import {indexablePeopleSlugs} from "../client/src/lib/seo";
import {lookupIndianCityCentroid} from "../shared/india-cities";
let qualified:Set<string>|undefined;
type Index={names:Record<string,string>;schedules:Record<string,Fixture[]>};
let index:Index|undefined;
async function getIndex(env:Env) {
  if(index) return index;
  const res=await env.ASSETS.fetch(new URL("/coverage-index.json",SITE_ORIGIN));
  if (!res.ok) return {names:{},schedules:{}} as Index;
  return index=await res.json() as Index;
}
type Result={date_ist:string;headline:string;score_text:string|null;sport:string;created_at:string};
const clean=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]/g,"");
const signature=(s:string)=>s.toLowerCase().replace(/\b20\d\d(-\d\d)?\b/g,"").replace(/[^a-z0-9]+/g," ").trim();
export async function enrich<T extends CoveredEvent>(env:Env,events:T[],today:string){
  const past=events.filter(e=>phase(e,today)==="completed");
  const minDate = past.length ? past.map(e=>e.start_date!).sort()[0] : "";
  const [lookup,snap]=await Promise.all([
    getIndex(env),
    past.length ? getResultsSnapshot(env.DB) : Promise.resolve(null),
  ]);
  const feed = snap
    ? {
        results: snap.rows
          .filter((r) => r.date_ist >= minDate && r.date_ist <= today)
          .slice(0, 500) as unknown as Result[],
      }
    : { results: [] as Result[] };
  for(const e of events) {
    const c=e.coverage={...coverageOf(e)};
    delete e.coverage_json;
    if(!c.schedule?.length && !e.event_id.startsWith("v-")) {
      const profileRows=lookup.schedules[e.event_id]?.filter(r=>e.start_date && r.date>=e.start_date && r.date<=(e.end_date||e.start_date));
      if(profileRows?.length) c.schedule=profileRows.map(r=>e.country==="India"?r:{...r,time:undefined});
    }
    if(c.schedule)c.schedule=c.schedule.map(f=>f.time?{...f,label:f.label.replace(/\s*\((?:Kickoff )?\d+:\d+ [AP]M IST\)$/i,"")}:f);
    if(c.contenders?.length) {
      qualified??=new Set(indexablePeopleSlugs());
      c.profiles={};
      for(const name of c.contenders){
        const slug=lookup.names[clean(name)];
        if(slug && qualified.has(slug) && /^[\w-]+$/.test(slug)) c.profiles[name]=slug;
      }
    }
    if(!c.result && phase(e,today)==="completed") {
      const title=signature(e.event_name);
      const match=title.length>8 && feed.results?.find(r=>r.sport.toLowerCase()===e.sport.toLowerCase()
        && r.date_ist>= (e.end_date||e.start_date!) && r.date_ist<=addDaysIso(e.end_date||e.start_date!,1)
        && signature(r.headline).includes(title) && /\b(wins?|won|champions?|beat|gold|title|defeat\w*)\b/i.test(r.headline));
      if(match) {
        c.result=[match.headline,match.score_text].filter(Boolean).join(" · ");
        if(match.created_at>(e.last_updated_at||"")) e.last_updated_at=match.created_at;
      }
    }
  }
  return events;
}
export async function liveCalendar(env:Env) {
  const today=todayIst();
  const maxStart = addDaysIso(today,14);
  const minEnd = addDaysIso(today,-14);
  const [snap, kiygSummary, liveChecksRes] = await Promise.all([
    getEventsSnapshot(env.DB),
    getKiygSummary(env.DB),
    env.DB
      .prepare("SELECT event_id, last_checked_at FROM event_sources WHERE tier = 'live' AND last_checked_at IS NOT NULL")
      .all<{ event_id: string; last_checked_at: string }>()
      .catch(() => ({ results: [] })),
  ]);
  const liveCheckedMap = new Map((liveChecksRes.results ?? []).map((r) => [r.event_id, r.last_checked_at]));
  const filtered = snap.verifiedRows
    .filter((e) => {
      const sd = String(e.start_date ?? "");
      const ed = String(e.end_date ?? e.start_date ?? "");
      const st = String(e.event_status ?? "");
      return (
        sd &&
        sd <= maxStart &&
        ed >= minEnd &&
        e.date_status === "CONFIRMED" &&
        e.date_precision === "EXACT" &&
        st !== "CANCELLED" &&
        st !== "POSTPONED" &&
        tier(e as unknown as CoveredEvent) > 0
      );
    })
    .sort(
      (a, b) =>
        String(a.start_date ?? "").localeCompare(String(b.start_date ?? "")) ||
        String(a.event_name ?? "").localeCompare(String(b.event_name ?? "")),
    )
    .map((e) => {
      const checkedAt = liveCheckedMap.get(e.event_id);
      const withCheck = checkedAt && (!e.last_checked_at || checkedAt > String(e.last_checked_at))
        ? { ...e, last_checked_at: checkedAt }
        : { ...e };
      return applyKiygOverlayToEvent(withCheck, kiygSummary) as unknown as CoveredEvent;
    });
  const events=await enrich(env,filtered,today);
  applyTourStops(events,today);
  return {today,events};
}

// Anonymous opinion polls. One editable response per browser, no rewards.
export async function fanVote(request:Request,env:Env,id:string) {
  const body=await readJsonBody<{visitor:string;choice?:string}>(request);
  if(!body || !UUID_RE.test(body.visitor)) return jsonError("Missing visitor ID",400);
  const e=await env.DB.prepare("SELECT * FROM events_2026 WHERE event_id=? AND event_id LIKE 'v-%' AND verification_status IN ('CROSS-VERIFIED', 'CONFIRMED')").bind(id).first<CoveredEvent>();
  const today=todayIst();
  if(!e || !tier(e) || !["ongoing","upcoming"].includes(phase(e,today)) || e.start_date!>addDaysIso(today,14)) return jsonError("Poll closed",404);
  const {question,options}=fanQuestion(e);
  if(body.choice!==undefined) {
    if(!options.includes(body.choice)) return jsonError("Unknown choice",400);
    await env.DB.prepare(`INSERT INTO event_fan_votes(event_id,question,visitor_id,choice) VALUES (?,?,?,?)
      ON CONFLICT(event_id,question,visitor_id) DO UPDATE SET choice=excluded.choice`).bind(id,question,body.visitor,body.choice).run();
  }
  const rows=await env.DB.prepare("SELECT choice, COUNT(*) AS n, MAX(visitor_id=?) AS mine FROM event_fan_votes WHERE event_id=? AND question=? GROUP BY choice")
    .bind(body.visitor,id,question).all<{choice:string;n:number;mine:number}>();
  return jsonOk({counts:options.map(s=>rows.results?.find(r=>r.choice===s)?.n||0),choice:rows.results?.find(r=>r.mine)?.choice||null});
}

export function applyTourStops(events:CoveredEvent[],today:string){
  for(const e of events){
    if(!["v-307","v-ind-w-sa-2026"].includes(e.event_id)||phase(e,today)==="completed")continue;
    const fixture=coverageOf(e).schedule?.find(f=>(f.end||f.date)>=today&&!f.result);
    const city=fixture?.venue?.split(",").at(-1)?.trim();
    if(!city||!fixture?.venue?.includes(","))continue;
    const point=e.country==="India"?lookupIndianCityCentroid(city):null;
    Object.assign(e,{city,venue:fixture.venue,state_or_union_territory:null,coordinate_source:"city",latitude:point?.[0]??null,longitude:point?.[1]??null});
  }
}
