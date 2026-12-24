import { type Event, medals } from "./registry";
export function plain(html: string) {
  if (html.startsWith("%PDF")) throw Error("PDF requires manual verification");
  const text = html
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (
    text.length < 50 ||
    /enable javascript|just a moment|captcha|unable to load page/i.test(text)
  )
    throw Error("empty SPA or challenge");
  return text;
}
export function standings(raw: string) {
  const rows = JSON.parse(raw).states;
  if (!Array.isArray(rows) || rows.length < 2) throw Error("empty standings");
  const seen = new Set<string>();
  return rows.map(({ name, gold, silver, bronze, total }, i) => {
    if (
      typeof name !== "string" ||
      !name.trim() ||
      seen.has(name) ||
      ![gold, silver, bronze, total].every(
        (x) => Number.isSafeInteger(x) && x >= 0,
      ) ||
      gold + silver + bronze !== total
    )
      throw Error("invalid medal row");
    seen.add(name);
    return { rank: i + 1, team: name, gold, silver, bronze, total };
  });
}
export function structured(raw: string, e: Event, url: string) {
  if (url === medals && e.event_id === "v-302")
    return { medals: standings(raw) };
  // Only accept a single unambiguous table row containing the full event
  // name and two explicitly delimited, unambiguous ISO dates.
  const rows = Array.from(raw.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), (m) =>
    Array.from(m[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi), (x) =>
      x[1].replace(/<[^>]*>/g, "").trim(),
    ),
  );
  const exact = rows.filter((cells) => cells.includes(e.event_name));
  if (exact.length === 1 && rows[0]) {
    const header = rows[0].map((x) => x.toLowerCase());
    const start = exact[0][header.indexOf("start date")],
      end = exact[0][header.indexOf("end date")];
    if (
      start &&
      end &&
      start <= end &&
      [start, end].every(
        (s) =>
          /^20\d\d-\d\d-\d\d$/.test(s) &&
          Number.isFinite(Date.parse(s)) &&
          new Date(s).toISOString().startsWith(s),
      )
    )
      return { dates: [start, end] };
  }
  const blocks = raw.trim().startsWith("{")
    ? [raw]
    : Array.from(
        raw.matchAll(
          /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi,
        ),
        (x) => x[1],
      );
  for (const block of blocks) {
    const data = JSON.parse(block);
    for (const x of data?.["@graph"] || [data].flat()) {
      if (
        !x ||
        !["Event", "SportsEvent"].includes(x["@type"]) ||
        x.name !== e.event_name
      )
        continue;
      const start = x.startDate?.slice(0, 10),
        end = x.endDate?.slice(0, 10);
      const dates =
        start &&
        end &&
        start <= end &&
        [start, end].every(
          (s) =>
            /^20\d\d-\d\d-\d\d$/.test(s) &&
            Number.isFinite(Date.parse(s)) &&
            new Date(s).toISOString().startsWith(s),
        )
          ? [start, end]
          : undefined;
      return {
        dates,
        organiser: x.organizer?.name,
        venue:
          x.location?.address?.addressLocality === e.city
            ? x.location?.name
            : undefined,
      };
    }
  }
  return null;
}
