import { profileKey, type Edition, type ResultRow } from "../shared/tournament";
import type { Env } from "./types";
const profiles = new WeakMap<Env["ASSETS"], Promise<Record<string, string>>>();
export async function tournamentRows(env: Env, edition: Edition) {
  const part = await env.DB.prepare(
    "SELECT payload FROM worker_snapshots WHERE dataset=? AND part=0",
  )
    .bind("tournament:" + edition.key)
    .first<{ payload: string }>();
  if (!part?.payload) return [];
  let index = profiles.get(env.ASSETS);
  if (!index) {
    index = env.ASSETS.fetch(
      "https://themomentumindia.com/tournament-profiles.json",
    )
      .then(async (r) =>
        r.ok ? ((await r.json()) as Record<string, string>) : {},
      )
      .catch(() => ({}));
    profiles.set(env.ASSETS, index);
  }
  const names = await index;
  const rows: ResultRow[] = JSON.parse(part.payload);
  for (const r of rows) {
    const slug = names[profileKey(r.athlete, r.sport)];
    if (slug && /^[\w-]+$/.test(slug)) r.profile = slug;
  }
  return rows;
}
