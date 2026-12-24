import { PEOPLE } from "../client/src/data";
import { mkdir, writeFile } from "node:fs/promises";
import { ROSTER } from "../client/src/data/athletes-all.ts";
import { primarySport, sportContext, type SportContext } from "../client/src/data/athletes-all-core.ts";
import { rosterProfileSeo, type Seo } from "../client/src/lib/seo";
import { rosterShard } from "../shared/roster-shard";

export async function writeRosterMeta() {
  const buckets = new Map<string, Record<string, Seo>>();
  const indexableSlugs: string[] = [];
  const peopleSlugs = new Set(PEOPLE.map(p => p.slug));
  const ctxCache = new Map<string, SportContext | null>();
  for (const person of ROSTER) {
    if (person.on_site && person.site_slug && peopleSlugs.has(person.site_slug)) continue;
    const file = rosterShard(person.slug);
    const bucket = buckets.get(file) ?? Object.create(null);
    const pSport = primarySport(person);
    let ctx = ctxCache.get(pSport);
    if (ctx === undefined) {
      ctx = sportContext(ROSTER, person);
      ctxCache.set(pSport, ctx);
    }
    const seo = rosterProfileSeo(person, undefined, ctx);
    bucket[person.slug] = seo;
    buckets.set(file, bucket);
    if (!seo.noindex) indexableSlugs.push(person.slug);
  }
  await mkdir("dist/public/roster-meta", { recursive: true });
  await Promise.all([
    ...[...buckets].map(([file, payload]) => writeFile("dist/public" + file, JSON.stringify(payload))),
    writeFile("dist/public/roster-meta/indexable.json", JSON.stringify(indexableSlugs.sort())),
  ]);
}
