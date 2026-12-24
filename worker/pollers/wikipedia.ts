import { coverageOf } from "../../shared/coverage";
import { todayIst } from "../../shared/time-ist";
import { Network } from "./http";
const api = "https://en.wikipedia.org/w/api.php?";
async function query(n: Network, params: Record<string, string>) {
  const j = JSON.parse(
    (
      await n.request(
        "wiki",
        api +
          new URLSearchParams({
            format: "json",
            formatversion: "2",
            maxlag: "5",
            ...params,
          }),
      )
    ).text,
  );
  if (j.error) {
    if (j.error.code === "maxlag") n.blocked.add("wiki");
    throw Error(JSON.stringify(j.error));
  }
  return j;
}
export async function revisions(n: Network, titles: string[]) {
  const ids = new Map<string, number>();
  const unique = [...new Set(titles)];
  for (let i = 0; i < unique.length; i += 50) {
    n.wiki++;
    const j = await query(n, {
      action: "query",
      prop: "revisions",
      rvprop: "ids|timestamp",
      titles: unique.slice(i, i + 50).join("|"),
    });
    for (const p of j.query.pages)
      if (p.revisions?.length)
        ids.set(p.title.replaceAll(" ", "_"), p.revisions[0].revid);
  }
  return ids;
}
export async function article(n: Network, id: number) {
  const j = await query(n, {
    action: "parse",
    prop: "revid|text",
    oldid: String(id),
  });
  if (j.parse.revid !== id) throw Error("revision mismatch");
  return String(j.parse.text);
}
export async function discover(
  n: Network,
  name: string,
  sport: string,
  year: string,
) {
  const j = await query(n, {
    action: "query",
    list: "search",
    srsearch: name + " " + sport,
    srlimit: "5",
  });
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const hits = j.query.search.filter(
    (x: any) =>
      year &&
      x.title.includes(year) &&
      norm(x.title) === norm(name) &&
      norm(x.title + x.snippet).includes(norm(sport)),
  );
  return hits.length === 1 ? hits[0].title.replaceAll(" ", "_") : null;
}

// Fill only empty, dated fixture results on the two explicitly mapped tours.
// Never treat an ODI series result as the result of the whole tour.
export function tourResults(html: string, e: import("./registry").Event) {
  if (!["v-307", "v-ind-w-sa-2026"].includes(e.event_id)) return [];
  const schedule = coverageOf(e).schedule || [];
  const results = [];
  for (const section of html.split(/<h[23]\b/i).slice(1)) {
    const label = section.match(
      /^[^>]*>(\d+(?:st|nd|rd|th) (?:ODI|T20I))<\//i,
    )?.[1];
    if (!label) continue;
    const f = schedule.find((s) => s.label === label && !s.result);
    if (!f || f.date > todayIst()) continue;
    const text = section
      .replace(/<[^>]+>/g, " ")
      .replace(/&#160;|&nbsp;/g, " ")
      .replace(/\s+/g, " ");
    const date = new Date(f.date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    if (!text.slice(0, 110).includes(date)) continue;
    const result = text.match(
      /\b(?:India|Sri Lanka|South Africa)(?: Women)? won by \d+ (?:runs?|wickets?)\b(?: \(DLS method\))?/g,
    );
    if (result?.length === 1)
      results.push({ date: f.date, label, result: result[0] });
  }
  return results;
}
