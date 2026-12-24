import { profileKey } from "../shared/tournament";
import { writeFile } from "node:fs/promises";
import { MERGED_ATHLETES } from "../client/src/data/athletes-all.ts";
import { mergedAthleteSports } from "../client/src/data/athletes-all-core";
import { slugify } from "../shared/events-hubs";
import { personalPhoto } from "../client/src/data/index";
import { athleteSportKey, type AthleteSportIndex } from "../client/src/lib/athlete-events";

// An event detail page needs a few profile links, not a 2.2 MB directory.
export function buildAthleteSportIndex(): AthleteSportIndex {
  const groups: AthleteSportIndex = Object.create(null);
  for (const p of MERGED_ATHLETES) {
    for (const sport of mergedAthleteSports(p)) {
      const key = athleteSportKey(sport);
      if (!key) continue;
      const group = groups[key] ??= { label: sport, profiles: [] };
      // Link to a filter that actually exists in the full directory.
      if (slugify(sport) === key) group.label = sport;
    }
  }
  const people = MERGED_ATHLETES
    .filter(p => !p.isTeam && (p.featured || p.career.length || p.roster?.verification_status === "verified"))
    .sort((a, b) => Number(b.featured) - Number(a.featured)
      || Number(!!personalPhoto(b.slug)) - Number(!!personalPhoto(a.slug))
      || b.career.length - a.career.length
      || b.games.length - a.games.length
      || a.slug.localeCompare(b.slug));
  for (const person of people) {
    const group = groups[athleteSportKey(person.sport)];
    if (group && group.profiles.length < 4) {
      group.profiles.push({ slug: person.slug, name: person.name });
    }
  }
  return groups;
}

export async function writeAthleteSportIndex() {
  await writeFile("dist/public/athletes-by-sport.json", JSON.stringify(buildAthleteSportIndex()));
}

// Keep the long-form profiles and full roster out of the Worker bundle.
import { EVENT_PROFILES } from "../shared/event-profiles";
import type { Fixture } from "../shared/coverage";
export async function writeCoverageIndex() {
  const names:Record<string,string> = Object.create(null);
  for (const p of MERGED_ATHLETES) {
    const key=p.name.toLowerCase().replace(/[^a-z0-9]/g,"");
    names[key]=key in names && names[key]!==p.slug ? "" : p.slug;
  }
  const profiles:Record<string,string>=Object.create(null);
  for(const p of MERGED_ATHLETES){
    if(p.isTeam)continue;
    for(const name of [p.name,p.roster?.name]){
      if(!name)continue;
      const key=profileKey(name,p.sport);
      if(key)profiles[key]=key in profiles && profiles[key]!==p.slug?"":p.slug;
    }
  }
  await writeFile("dist/public/tournament-profiles.json",JSON.stringify(profiles));
  const schedules:Record<string,Fixture[]>={};
  for(const profile of Object.values(EVENT_PROFILES)){
    const rows:Fixture[]=[];
    for(const item of profile.schedule_items){
      if(!item.date || item.provisional) continue;
      const m=item.time?.match(/^(\d{1,2}):(\d\d)\s*(am|pm)?(?:\s+IST)?$/i);
      const hours=m && m[3] ? +m[1]%12+(m[3].toLowerCase()==="pm"?12:0) : Number(m?.[1]);
      const time=m && hours<24 && +m[2]<60 ? String(hours).padStart(2,"0")+":"+m[2] : undefined;
      rows.push({date:item.date,end:item.endDate,label:item.label,time});
    }
    if(rows.length) schedules[profile.event_id]=rows.sort((a,b)=>a.date.localeCompare(b.date));
  }
  await writeFile("dist/public/coverage-index.json", JSON.stringify({names,schedules}));
}
