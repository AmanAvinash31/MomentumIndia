import { BOT_CONTACT } from "../../shared/brand";
export const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
export class Network {
  calls = 0;
  rss = 0;
  geo = 0;
  wiki = 0;
  blocked = new Set<string>();
  retry = new Map<string, number>();
  private next = new Map<string, number>();
  private failures = new Map<string, number>();
  private queues = new Map<string, Promise<unknown>>();
  request(key: string, url: string, headers: Record<string, string> = {}) {
    const job = (this.queues.get(key) || Promise.resolve()).then(() =>
      this.send(key, url, headers),
    );
    this.queues.set(
      key,
      job.catch(() => {}),
    );
    return job;
  }
  private async send(
    key: string,
    url: string,
    headers: Record<string, string>,
  ) {
    if (this.blocked.has(key)) throw Error(key + " circuit open");
    if (++this.calls > 350) throw Error("request budget");
    const u = new URL(url);
    if (
      u.protocol !== "https:" ||
      !u.hostname.includes(".") ||
      /^[\d.]+$|\.local$/.test(u.hostname) ||
      u.port ||
      u.username ||
      u.password
    )
      throw Error("invalid source URL");
    const gap =
      (
        {
          rss: 3050,
          geo: 1050,
          tsdb: 2500,
          lichess: 1000,
          wiki: 250,
        } as Record<string, number>
      )[key] || 100;
    const wait = (this.next.get(key) || 0) - Date.now();
    if (wait > 0) await sleep(wait);
    if (key === "rss") {
      if (this.rss >= 20) throw Error("RSS budget");
      this.rss++;
    }
    if (key === "geo") {
      if (this.geo >= 10) throw Error("geocode budget");
      this.geo++;
    }
    this.next.set(key, Date.now() + gap);
    let currentUrl = url;
    let r!: Response;
    for (let hop = 0; hop <= 3; hop++) {
      const target = new URL(currentUrl);
      if (
        target.protocol !== "https:" ||
        !target.hostname.includes(".") ||
        /^[\d.]+$|\.local$/.test(target.hostname) ||
        target.port ||
        target.username ||
        target.password
      ) {
        throw Error("invalid source URL");
      }
      r = await fetch(currentUrl, {
        headers: {
          "User-Agent":
            "TheMomentumIndiaBot/1.0 (https://themomentumindia.com; " +
            BOT_CONTACT +
            ")",
          "Accept-Encoding": "gzip, deflate",
          ...headers,
        },
        signal: AbortSignal.timeout(7500),
        redirect: "manual",
      });
      if ([301, 302, 303, 307, 308].includes(r.status)) {
        const loc = r.headers.get("location");
        await r.body?.cancel();
        if (!loc || hop === 3) throw Error(key + " HTTP " + r.status);
        const resolved = new URL(loc, currentUrl).toString();
        currentUrl = resolved;
        continue;
      }
      break;
    }
    if (r.status === 304) {
      this.failures.delete(key);
      return { text: "", r };
    }
    if (!r.ok) {
      await r.body?.cancel();
      if (r.status === 429) {
        this.blocked.add(key);
        const after = r.headers.get("Retry-After") || "60";
        this.retry.set(
          key,
          Number(after)
            ? Date.now() + Number(after) * 1000
            : Date.parse(after) || Date.now() + 60000,
        );
      } else if (r.status === 503) {
        const fails = (this.failures.get(key) || 0) + 1;
        this.failures.set(key, fails);
        const threshold = key === "rss" ? 3 : 2;
        if (fails >= threshold) {
          this.blocked.add(key);
          const after = r.headers.get("Retry-After") || "60";
          this.retry.set(
            key,
            Number(after)
              ? Date.now() + Number(after) * 1000
              : Date.parse(after) || Date.now() + 60000,
          );
        }
      }
      throw Error(key + " HTTP " + r.status);
    }
    this.failures.delete(key);
    const reader = r.body?.getReader(),
      decoder = new TextDecoder();
    let size = 0,
      text = "";
    if (!reader) throw Error("empty response");
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if ((size += value.length) > 1800000) {
        await reader.cancel();
        throw Error(key + " byte cap");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    if (!text.trim()) throw Error("empty response");
    if (key === "rss" && /captcha|<html|unusual traffic/i.test(text)) {
      this.blocked.add(key);
      throw Error("RSS CAPTCHA/HTML");
    }
    return { text, r };
  }
}
export async function hash(text: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
}
