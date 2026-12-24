import type { Env } from "../types";
import { Network, hash } from "./http";
import { article, tourResults } from "./wikipedia";
import { rssUrl } from "./news_rss";
import { plain, structured } from "./official_portal";
import { extract } from "./extractor";
import { football } from "./thesportsdb";
import { type Event, mapping } from "./registry";
export type Source = ReturnType<typeof mapping> & {
  etag: string | null;
  last_modified: string | null;
  last_revid: number | null;
  payload_hash: string | null;
  discover_after: string;
  next_poll_at: string;
};
type Input = {
  env: Env;
  n: Network;
  run: number;
  e: Event;
  s: Source;
  ids: Map<string, number>;
};
type Payload = {
  url: string;
  text?: string;
  revid?: number;
  r?: Response;
  facts?: Record<string, unknown>;
};
export const adapters: Record<string, (ctx: Input) => Promise<Payload>> = {
  async wikipedia({ s, n, ids }) {
    const url = "https://en.wikipedia.org/wiki/" + s.wiki_title;
    const revid = ids.get(s.wiki_title!);
    if (!revid) throw Error("missing Wikipedia revision");
    return {
      url,
      revid,
      text: revid === s.last_revid ? undefined : await article(n, revid),
    };
  },
  async official_portal({ s, n }) {
    const url = s.official_url!,
      headers: Record<string, string> = {};
    if (s.etag) headers["If-None-Match"] = s.etag;
    if (s.last_modified) headers["If-Modified-Since"] = s.last_modified;
    return { url, ...(await n.request(new URL(url).hostname, url, headers)) };
  },
  async thesportsdb({ s, n }) {
    const url =
      "https://www.thesportsdb.com/api/v1/json/3/lookupevent.php?id=" +
      s.external_id;
    const { text } = await n.request("tsdb", url);
    return { url, text, facts: football(text, s.external_id!) };
  },
  async lichess({ s, n }) {
    const url = "https://lichess.org/api/broadcast/" + s.external_id;
    const { text } = await n.request("lichess", url);
    const tour = JSON.parse(text).tour;
    if (
      tour?.id !== s.external_id ||
      !String(tour.url).startsWith("https://lichess.org/broadcast/")
    )
      throw Error("broadcast mismatch");
    return {
      url,
      text,
      facts: { fixture: { url: tour.url, label: tour.name } },
    };
  },
  async news_rss({ s, n }) {
    const url = rssUrl(s.fallback_rss_query, s.tier);
    const { text } = await n.request("rss", url);
    if (!/<item>/.test(text)) throw Error("empty RSS");
    return { url, text };
  },
};
export async function read(ctx: Input, key: string) {
  const { s, e } = ctx;
  if (!adapters[key]) throw Error("unregistered provider " + key);
  const { url, text, revid, r, facts } = await adapters[key](ctx);
  if (!text || r?.status === 304) return null;
  const digest = await hash(url + "\n" + text);
  if (digest === s.payload_hash) return null;
  let patch =
    facts || (key === "official_portal" ? structured(text, e, url) : null);
  if (!patch) {
    if (key === "official_portal" && text.startsWith("%PDF")) {
      // Track official PDF circulars/results by content hash instead of failing every sweep.
      s.payload_hash = digest;
      if (r) {
        s.etag = r.headers.get("etag");
        s.last_modified = r.headers.get("last-modified");
      }
      return { url, patch: {} };
    }
    const body = plain(text);
    const results = key === "wikipedia" ? tourResults(text, e) : [];
    const lowBody = body.toLowerCase();
    const tokens = e.event_name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 4 && !/^(2025|2026|2027|india|indian|open|championship|championships|tournament|games)$/.test(t));
    const tokenHits = tokens.filter((t) => lowBody.includes(t)).length;
    const identityPresent =
      lowBody.includes(e.event_name.toLowerCase()) ||
      (tokens.length >= 2 && tokenHits / tokens.length >= 0.7);
    if (!identityPresent && key !== "wikipedia") {
      throw Error("event identity absent");
    }
    patch = { results };
    if (
      key !== "news_rss" &&
      !results.length &&
      body.includes(e.event_name) &&
      /organi[sz]er\s*:/i.test(body)
    ) {
      const ai = await extract(ctx.env, ctx.run, body, url);
      if (
        ai.organiser &&
        !e.organizer &&
        ["Organizer: ", "Organiser: "].some((label) =>
          body.includes(label + ai.organiser),
        )
      )
        patch = { organiser: ai.organiser };
    }
  }
  s.payload_hash = digest;
  if (revid) s.last_revid = revid;
  if (key === "official_portal" && r) {
    s.etag = r.headers.get("etag");
    s.last_modified = r.headers.get("last-modified");
  }
  return { url, patch };
}
