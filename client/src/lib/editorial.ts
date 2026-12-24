import { inferNewsSport } from "./news-media";

// Measured local landscape originals (at least 1200px wide and 300k pixels).
// Never promote an arbitrary thumbnail, avatar or publisher logo.
const large = new Set([
  "academy", "archery", "badminton-rally", "chess-olympiad-2026", "cycling-mtb-alpine",
  "golf-mcilroy-players-2014", "hero-javelin", "hockey", "ice-hockey", "karting-eastern-creek-2018",
  "lakshya-sen", "marathon-austin-2019", "medals-1896-olympics", "relay", "shooting",
  "snooker-table-start", "stadium-nagoya", "youth-training", "real-neeraj-chopra-1200",
  "real-relay-action-1200", "real-women-s-cricket-t20-team-1200", "real-women-s-hockey-team",
].map(name => "/img/" + name + ".webp"));
const bySport: Record<string, string> = {
  badminton: "badminton-rally-1200", athletics: "real-relay-action-1200", running: "marathon-austin-2019",
  hockey: "hockey-1200", archery: "archery", shooting: "shooting-1200", chess: "chess-olympiad-2026",
  football: "stadium-1200", golf: "golf-mcilroy-players-2014-1200", cycling: "cycling-mtb-alpine", "ice hockey": "ice-hockey",
};

export function editorialImage(title: string, image?: string | null, sport?: string | null) {
  const path = image?.replace(/^\.\//, "/");
  if (path === "/img/real-neeraj-chopra.webp") return "/img/real-neeraj-chopra-1200.webp";
  if (path && large.has(path)) return path;
  const key = inferNewsSport(title, sport)?.toLowerCase() || "";
  if (key === "cricket" && /\bwomen|\bwpl\b/i.test(title)) return "/img/real-women-s-cricket-t20-team-1200.webp";
  return "/img/" + (bySport[key] ?? "crowd-1200") + ".webp";
}

export function sourceLinks(raw: unknown): [string, string][] {
  if (!raw) return [];
  if (typeof raw === "string") {
    const text = raw;
    try { raw = JSON.parse(text); } catch { raw = text.match(/https?:\/\/[^\s,;]+/g) ?? []; }
  }
  const links = new Map<string, string>();
  for (const item of Array.isArray(raw) ? raw : [raw]) {
    const href = typeof item === "string" ? item : item?.url ?? item?.href;
    if (typeof href !== "string") continue;
    try {
      const url = new URL(href);
      if (!/^https?:$/.test(url.protocol) || url.username || url.password) continue;
      const label = typeof item?.name === "string" && item.name.trim();
      links.set(url.href, label || url.hostname);
    } catch { /* Plain source names are handled by articleSourceNames. */ }
  }
  return [...links].map(([href, label]) => [label, href]);
}
