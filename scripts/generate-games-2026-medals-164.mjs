#!/usr/bin/env node
/**
 * Generate the v1.4.164 Games-pages medal data from the 2026 medallist
 * inventory — silver + bronze rows, the winner-name -> profile-slug
 * link map, and the 6 gold tournament-team rosters (cricket / hockey /
 * kabaddi) for BOTH pages (the golds rows stay hand-written in
 * client/src/pages/games-2026.tsx and are only READ here, to linkify
 * their titles and surname-only team details — the tournament rosters
 * are the one part of the golds rows that is GENERATED, as a member
 * line printed under the row's detail).
 *
 *   node scripts/generate-games-2026-medals-164.mjs [inventory.json]
 *
 * Inputs (read-only):
 *   - games-medallist-inventory-2026.json (default: the copy at
 *     ~/workspace/games-medallist-inventory-2026.json; md5 pinned below)
 *   - client/src/data/athletes-all.json (post-data-work roster, source
 *     of truth for slugs — the inventory's site_slug/on_site are stale)
 *   - client/src/data/content.json (ATHLETES + MEDALLISTS_RAW +
 *     OLY_MEDALLISTS_RAW, to replicate the PEOPLE slug set from
 *     client/src/data/index.ts `ensure()` — a site_slug is only
 *     "verified-correct" when a Person record carries it)
 *
 * Output (the only write): client/src/data/games-2026-medals.ts
 *
 * Link rule, per athlete (in order):
 *   1. Plain text, never a link: "Ishika" (unverified match to Ishika
 *      Sambharwal); "Sumit Kumar" (unverified vs Sumit Walmiki).
 *      (Kumar Nitesh used to be a third exception — his roster
 *      site_slug 'nitesh' was wrestler Nitesh Siwach's profile — but
 *      the v1.4.164 fix-up gave him his own slug 'kumar-nitesh', so
 *      rule 5 below now links him correctly if he ever appears.)
 *   2. No roster row (roster_slug null, i.e. missing_from_roster) ->
 *      plain text.
 *   3. roster_slug resolves exactly -> that row.
 *   4. Stale roster_slug -> resolve by name (+ sport): exact-name
 *      match, initials expansion ("Manu T. S." -> "Manu Thekkinalil
 *      Saji"; "Prannoy H. S." -> "H. S. Prannoy"), or mononym
 *      ("Jyoti" + sport -> jyoti-kabaddi / jyoti-hockey). Ties are
 *      broken by on_site first (the 2026 medallist was activated),
 *      then by a non-empty site_slug.
 *   5. Link slug: row.site_slug when on_site AND a Person record
 *      carries that slug (verified-correct); otherwise the roster
 *      slug (thin profile — mergeRoster falls through to a roster
 *      skeleton keyed by the roster slug).
 *
 * Display names are the inventory names as listed (the medallist-table
 * spelling), except mononym rows, which display the roster mononym
 * ("Jyoti", "Pushpa") — no surname is ever invented.
 *
 * The link map is built from RENDERED text only (golds rows read from
 * the tsx + generated silver/bronze rows): a display name becomes a key
 * only if it occurs in the page's rendered text, and a key that would
 * map one display name to two different slugs is dropped (plain text).
 * Surname-only keys ("Taniparthi", "Singh", ...) come from the golds
 * team details and are added only when every standalone occurrence on
 * the page belongs to that athlete (longest-first matching means a
 * surname never steals a link from a full name containing it).
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INVENTORY = process.argv[2] ?? "/home/hatch/workspace/games-medallist-inventory-2026.json";
const INVENTORY_MD5 = "339509c92e01e625460b32acd4953a23";
const INVENTORY_BYTES = 110644;

const md5 = (buf) => crypto.createHash("md5").update(buf).digest("hex");

// --- replicate client/src/data/index.ts helpers ---------------------------
const norm = (s) => s.toLowerCase().replace(/[^a-z]/g, "");
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const titleCase = (s) =>
  s === s.toUpperCase()
    ? s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_m, a, b) => a + b.toUpperCase())
    : s;

// --- inputs ----------------------------------------------------------------
const invBuf = fs.readFileSync(INVENTORY);
if (invBuf.length !== INVENTORY_BYTES || md5(invBuf) !== INVENTORY_MD5) {
  throw new Error(
    `inventory mismatch: ${invBuf.length} bytes md5 ${md5(invBuf)} (expected ${INVENTORY_BYTES} / ${INVENTORY_MD5})`,
  );
}
const inv = JSON.parse(invBuf.toString("utf8"));
const roster = JSON.parse(fs.readFileSync(path.join(ROOT, "client/src/data/athletes-all.json"), "utf8"));
const ROWS = roster.rows;
if (ROWS.length !== 3619) throw new Error(`roster rows ${ROWS.length}, expected 3619`);
const bySlug = new Map(ROWS.map((r) => [r.slug, r]));
const content = JSON.parse(fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"));

// PEOPLE slug set, replicating index.ts ensure() over PROFILES + MED26 + OLY.
const people = new Map(); // slug -> name
const PROFILES = content.ATHLETES;
const ensure = (name, sport) => {
  const key = norm(name);
  const prof = PROFILES.find((p) => norm(p.n) === key || (p.aka && norm(p.aka) === key));
  const slug = prof ? prof.slug : slugify(name);
  if (!people.has(slug)) people.set(slug, prof ? prof.n : name);
  return slug;
};
PROFILES.forEach((p) => ensure(p.n, p.sp));
for (const line of String(content.MEDALLISTS_RAW ?? "").split("\n").map((l) => l.trim()).filter(Boolean)) {
  const [n, _g, _k, sp] = line.split("|");
  ensure(titleCase(n), sp);
}
for (const line of String(content.OLY_MEDALLISTS_RAW ?? "").split("\n").map((l) => l.trim()).filter(Boolean)) {
  const [_y, _m, n, sp] = line.split("|");
  if (/team$/i.test(n)) continue;
  const name = n.includes(" and ") ? n.split(" and ")[0] : n;
  if (!people.has(slugify(name)) && ![...people.values()].some((v) => norm(v) === norm(name))) {
    ensure(name, sp);
  }
}

// --- name matching ----------------------------------------------------------
const baseName = (name) => name.replace(/\s*\([^)]*\)\s*/g, "").trim();
const tokens = (name) =>
  baseName(name).replace(/\./g, " ").split(/\s+/).filter(Boolean).map((t) => t.toLowerCase());
const normName = (name) => norm(baseName(name));

/** Initials-aware name match: every inventory token matches a distinct
 *  roster token — a full token must equal it, a 1-letter token must be
 *  the initial of a roster token. Token counts must agree. */
function initialsMatch(invName, rosterName) {
  const a = tokens(invName);
  const b = tokens(rosterName);
  if (a.length !== b.length) return false;
  const used = new Set();
  for (const t of a) {
    let hit = -1;
    for (let i = 0; i < b.length; i++) {
      if (used.has(i)) continue;
      if (t.length > 1 ? b[i] === t : b[i].startsWith(t)) { hit = i; break; }
    }
    if (hit < 0) return false;
    used.add(hit);
  }
  return true;
}

const SPORT_ALIAS = { "field hockey": "hockey" };
function sportTokens(sport) {
  return String(sport || "")
    .toLowerCase()
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => SPORT_ALIAS[s] ?? s);
}
function sportMatches(medalSport, rosterSport) {
  const m = (SPORT_ALIAS[medalSport.toLowerCase()] ?? medalSport.toLowerCase()).trim();
  return sportTokens(rosterSport).some((r) => r === m || r.includes(m) || m.includes(r));
}

// --- resolution -------------------------------------------------------------
const PLAIN = new Map(); // display -> reason (plain-text names)
const RESOLVED = new Map(); // "medalId|inventoryName" -> { display, linkSlug, rosterSlug }

function resolveAthlete(ath, medal) {
  const key = `${medal.id}|${ath.name}`;
  const name = baseName(ath.name);
  // 1. Exceptions — plain text, never a link.
  if (ath.name === "Ishika") {
    PLAIN.set("Ishika", "unverified match to Ishika Sambharwal (inventory likely_match_unverified)");
    RESOLVED.set(key, { display: "Ishika", linkSlug: null, rosterSlug: null });
    return RESOLVED.get(key);
  }
  if (ath.name === "Sumit Kumar" && ath.roster_slug === "sumit-walmiki") {
    PLAIN.set("Sumit Kumar", "name discrepancy: medallist table says Sumit Kumar, roster/squad say Sumit Walmiki");
    RESOLVED.set(key, { display: "Sumit Kumar", linkSlug: null, rosterSlug: null });
    return RESOLVED.get(key);
  }
  // 2. No roster row.
  if (!ath.roster_slug || !bySlug.has(ath.roster_slug)) {
    // 4. Stale slug: resolve by name (+ sport).
    const cands = ROWS.filter((r) => {
      if (!sportMatches(medal.sport, r.sport)) return false;
      if (normName(name) === normName(r.name)) return true;
      if (initialsMatch(name, r.name)) return true;
      // Mononym roster row: roster name is the first token of the inventory name.
      const rt = tokens(r.name);
      if (rt.length === 1 && tokens(name).length > 1 && tokens(name)[0] === rt[0]) return true;
      return false;
    });
    cands.sort((x, y) => Number(y.on_site) - Number(x.on_site) || Number(Boolean(y.site_slug)) - Number(Boolean(x.site_slug)) || (x.slug < y.slug ? -1 : 1));
    if (cands.length === 0) {
      PLAIN.set(name, `no roster row (inventory roster_slug ${ath.roster_slug ?? "null"}; missing_from_roster)`);
      RESOLVED.set(key, { display: name, linkSlug: null, rosterSlug: null });
      return RESOLVED.get(key);
    }
    const top = cands[0];
    const tied = cands.filter((c) => c.on_site === top.on_site && Boolean(c.site_slug) === Boolean(top.site_slug));
    if (tied.length > 1) {
      PLAIN.set(name, `ambiguous stale-slug resolution: ${tied.map((c) => c.slug).join(", ")}`);
      RESOLVED.set(key, { display: name, linkSlug: null, rosterSlug: null });
      return RESOLVED.get(key);
    }
    return finishResolve(key, ath, top);
  }
  // 3. Exact roster_slug.
  return finishResolve(key, ath, bySlug.get(ath.roster_slug));
}

function finishResolve(key, ath, row) {
  const name = baseName(ath.name);
  // Display: the inventory name as listed — except mononym rows, where
  // the inventory flags the surname link UNVERIFIED and the roster
  // mononym is displayed instead ("Jyoti", "Pushpa"). No surname invented.
  const display = ath.mononym_roster_match ? row.name : name;
  let linkSlug;
  if (row.on_site && row.site_slug && people.has(row.site_slug)) {
    linkSlug = row.site_slug; // verified-correct: a Person record carries it
  } else {
    linkSlug = row.slug; // thin profile (roster skeleton keyed by roster slug)
  }
  const rec = { display, linkSlug, rosterSlug: row.slug };
  RESOLVED.set(key, rec);
  return rec;
}

// Resolve every athlete of every medal (golds too — their titles/details linkify).
for (const medal of inv.medals) {
  for (const ath of medal.athletes) resolveAthlete(ath, medal);
}

// --- counts -----------------------------------------------------------------
const byGames = (g) => inv.medals.filter((m) => m.games === g);
const AICHI = byGames("Aichi-Nagoya 2026");
const GLASGOW = byGames("Glasgow 2026");
const count = (list, medal) => list.filter((m) => m.medal === medal).length;
const expect = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, expected ${want}`);
};
expect(inv.medals.length, 124, "total medal events");
expect(AICHI.length, 85, "Aichi medals");
expect(count(AICHI, "G"), 21, "Aichi gold");
expect(count(AICHI, "S"), 27, "Aichi silver");
expect(count(AICHI, "B"), 37, "Aichi bronze");
expect(GLASGOW.length, 39, "Glasgow medals");
expect(count(GLASGOW, "G"), 13, "Glasgow gold");
expect(count(GLASGOW, "S"), 17, "Glasgow silver");
expect(count(GLASGOW, "B"), 9, "Glasgow bronze");

// --- text normalisation ------------------------------------------------------
const MONTHS = { January: "Jan", February: "Feb", March: "Mar", April: "Apr", May: "May", June: "Jun", July: "Jul", August: "Aug", September: "Sep", October: "Oct", November: "Nov", December: "Dec" };
const shortDate = (d) => {
  const m = d.match(/^(\d+)\s+([A-Za-z]+)(?:\s+\d{4})?$/);
  return m ? `${m[1]} ${MONTHS[m[2]] ?? m[2]}` : d;
};
function normalizeEvent(ev) {
  let s = ev.replace(/&nbsp;/g, " ");
  // GLA-104 carries a pasted-table artefact: `align="left" | Women's 69 kg`.
  if (s.includes(" | ")) {
    const parts = s.split(" | ");
    if (parts[0].includes("=")) s = parts.slice(1).join(" | ");
  }
  s = s.replace(/×/g, "x").replace(/(\d)\s+(m|kg)\b/g, "$1$2").replace(/(\d[\d,]*)\s*metres\b/g, "$1m");
  s = s.replace(/(\d)\s*x\s*(\d)/g, "$1x$2");
  // Source casing is inconsistent ("Men's Long jump" vs "Men's long jump").
  s = s.replace(/\bLong jump\b/g, "long jump").replace(/\bJavelin throw\b/g, "javelin throw").replace(/\bSingles\b/g, "singles");
  return s.replace(/\s+/g, " ").trim();
}
const SPORT_SHORT = { Cricket: "cricket", Kabaddi: "kabaddi", "Field hockey": "hockey", Badminton: "badminton", Squash: "squash", Golf: "golf" };

function teamTitle(medal) {
  const ev = normalizeEvent(medal.event);
  if (/tournament$/i.test(ev)) {
    const gender = ev.split(" ")[0];
    return `${gender} ${SPORT_SHORT[medal.sport] ?? medal.sport.toLowerCase()}`;
  }
  const arch = ev.match(/^(Women's|Men's|Mixed) team (compound|recurve)$/);
  if (arch) return `${arch[1]} ${arch[2]} archery team`;
  const plain = ev.match(/^(Women's|Men's) team$/);
  if (plain) return `${plain[1]} ${SPORT_SHORT[medal.sport] ?? medal.sport.toLowerCase()} team`;
  return ev;
}

function buildRows(medals, medalKind) {
  const rows = [];
  for (const m of medals.filter((x) => x.medal === medalKind)) {
    const res = m.athletes.map((a) => RESOLVED.get(`${m.id}|${a.name}`));
    if (m.team_event) {
      let title = teamTitle(m);
      rows.push([title, res.map((r) => r.display).join(", "), m]);
    } else {
      const r = res[0];
      rows.push([r.display, `${m.sport} · ${normalizeEvent(m.event)}, ${shortDate(m.date)}`, m]);
    }
  }
  // A title shared by two DIFFERENT team medals needs the sport
  // ("Mixed doubles" is table tennis and squash). The same athlete's
  // name as a title twice (Gulveer Singh's two silvers, Parul
  // Chaudhary's two bronzes) is fine as-is — the rows differ.
  const titleCount = new Map();
  for (const [t, , m] of rows) {
    if (m.team_event) titleCount.set(t, (titleCount.get(t) ?? 0) + 1);
  }
  for (const row of rows) {
    if (row[2].team_event && titleCount.get(row[0]) > 1) row[0] = `${row[0]} · ${row[2].sport}`;
  }
  // Row keys (title‖detail) must be unique inside each list.
  const keys = rows.map(([t, d]) => `${t}‖${d}`);
  if (new Set(keys).size !== keys.length) {
    throw new Error(`duplicate medal-row key in ${medalKind}: ${keys.filter((k, i) => keys.indexOf(k) !== i)}`);
  }
  return rows;
}

// --- golds rows, read from the tsx (kept byte-identical there) ---------------
const tsx = fs.readFileSync(path.join(ROOT, "client/src/pages/games-2026.tsx"), "utf8");
const goldsBlocks = [...tsx.matchAll(/golds: \[\n((?:    \["(?:[^"\\]|\\.)*", "(?:[^"\\]|\\.)*"\],?\n)+)  \],/g)];
if (goldsBlocks.length !== 2) throw new Error(`expected 2 golds blocks in tsx, got ${goldsBlocks.length}`);
const goldsOf = (block) =>
  block[1].trim().split("\n").map((line) => JSON.parse(line.trim().replace(/,$/, "")));
const AICHI_GOLDS = goldsOf(goldsBlocks[0]);
const GLASGOW_GOLDS = goldsOf(goldsBlocks[1]);
expect(AICHI_GOLDS.length, 21, "Aichi golds in tsx");
expect(GLASGOW_GOLDS.length, 13, "Glasgow golds in tsx");

// Golds rows -> inventory gold medals, for surname keys + title keys.
// Individual titles match by name (first+last token); team titles by event map.
const GOLD_TEAM_EVENT = {
  "Women’s compound archery team": "AIC-007",
  "Mixed compound archery team": "AIC-008",
  "Men’s compound archery team": "AIC-010",
  "Women’s recurve archery team": "AIC-011",
  "Mixed 10m air pistol": "AIC-002",
  "Mixed trap team": "AIC-009",
  "Women’s 4x400m relay": "AIC-006",
};
const medalById = new Map(inv.medals.map((m) => [m.id, m]));

// The 6 gold TOURNAMENT rows (cricket / hockey / kabaddi) list only the
// event title + result in the hand-written golds — their member names
// are printed as a linked member line under the detail, generated here
// from the inventory's athletes arrays (same resolution as the link
// map). Keys are the exact golds titles as written in the tsx (curly
// apostrophe); the inventory event uses a straight one, so the
// teamTitle cross-check below normalises it. Glasgow has no team
// events, so all 6 rows are Aichi golds.
const GOLD_TOURNAMENT_TEAMS = {
  "Women’s cricket": "AIC-001",
  "Men’s cricket": "AIC-019",
  "Women’s hockey": "AIC-016",
  "Men’s hockey": "AIC-021",
  "Women’s kabaddi": "AIC-003",
  "Men’s kabaddi": "AIC-004",
};
const GOLD_TOURNAMENT_COUNTS = {
  "Women’s cricket": 15,
  "Men’s cricket": 14,
  "Women’s hockey": 18,
  "Men’s hockey": 20,
  "Women’s kabaddi": 12,
  "Men’s kabaddi": 12,
};
const goldTeamMembers = {};
for (const [title, id] of Object.entries(GOLD_TOURNAMENT_TEAMS)) {
  const m = medalById.get(id);
  if (!m) throw new Error(`gold tournament team ${id} not in inventory`);
  if (m.games !== "Aichi-Nagoya 2026" || m.medal !== "G" || !m.team_event) {
    throw new Error(`gold tournament team ${id} is not an Aichi gold team event`);
  }
  if (!AICHI_GOLDS.some(([t]) => t === title)) {
    throw new Error(`gold tournament title ${JSON.stringify(title)} not in tsx golds`);
  }
  if (teamTitle(m).replace(/'/g, "’") !== title) {
    throw new Error(`gold tournament team ${id}: teamTitle ${JSON.stringify(teamTitle(m))} != ${JSON.stringify(title)}`);
  }
  const members = m.athletes.map((a) => {
    const r = RESOLVED.get(`${id}|${a.name}`);
    return [r.display, r.linkSlug];
  });
  expect(members.length, GOLD_TOURNAMENT_COUNTS[title], `gold team members ${title}`);
  if (new Set(members.map(([d]) => d)).size !== members.length) {
    throw new Error(`duplicate member display in gold team ${title}`);
  }
  goldTeamMembers[title] = members;
}
function goldsTitleAthlete(page, title) {
  const medals = page === "aichi" ? AICHI : GLASGOW;
  const tt = tokens(title);
  for (const m of medals.filter((x) => x.medal === "G" && !x.team_event)) {
    const invName = baseName(m.athletes[0].name);
    const it = tokens(invName);
    if (title === invName) return m.athletes[0];
    if (tt.length >= 2 && it.length >= 2 && tt[0] === it[0] && tt[tt.length - 1] === it[it.length - 1]) return m.athletes[0];
  }
  return null;
}

// --- link map, from rendered text only ---------------------------------------
// Keys are added PER RENDERED ROW, for that row's own medal only: a display
// name that occurs in one row must never claim the link of a namesake whose
// own row does not render it (the two Sunil Kumars: only the wrestling
// bronze title renders "Sunil Kumar", so only /athletes/sunil-kumar is keyed).
function buildLinks(page, goldsRows, silverRows, bronzeRows) {
  const medals = page === "aichi" ? AICHI : GLASGOW;
  const rendered = [
    ...goldsRows.map(([t, d]) => ({ title: t, detail: d, medal: goldsMedal(page, t) })),
    ...silverRows.map(([t, d, m]) => ({ title: t, detail: d, medal: m })),
    ...bronzeRows.map(([t, d, m]) => ({ title: t, detail: d, medal: m })),
  ];
  const keySlug = new Map(); // display -> slug
  const collisions = [];
  const addKey = (display, slug, why) => {
    if (!slug) return;
    if (keySlug.has(display) && keySlug.get(display) !== slug) {
      collisions.push(`${display}: ${keySlug.get(display)} vs ${slug} (${why})`);
      keySlug.delete(display);
      return;
    }
    keySlug.set(display, slug);
  };
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const appearsIn = (display, rowText) =>
    new RegExp(`(?<![A-Za-z])${esc(display)}(?![A-Za-z])`).test(rowText);
  // Full-name keys, per row and that row's medal.
  for (const row of rendered) {
    if (!row.medal) continue;
    const rowText = `${row.title} ${row.detail}`;
    for (const a of row.medal.athletes) {
      const r = RESOLVED.get(`${row.medal.id}|${a.name}`);
      if (r && r.linkSlug && appearsIn(r.display, rowText)) addKey(r.display, r.linkSlug, row.medal.id);
    }
    // Golds-title alias: the title as written (e.g. "Dilip Mahadu Gavit").
    if (row.medal.medal === "G") {
      const ath = goldsTitleAthlete(page, row.title);
      if (ath) {
        const r = RESOLVED.get(`${row.medal.id}|${ath.name}`);
        if (r && r.linkSlug && row.title !== r.display) addKey(row.title, r.linkSlug, `${row.medal.id} (title alias)`);
      }
    }
  }
  // Surname-only keys from the golds team details. A surname key is
  // added only when EVERY standalone occurrence of the token on the
  // page belongs to the same athlete (a surname may stand alone in
  // two rows — e.g. Taniparthi in both compound teams — as long as
  // both rows are that athlete's medals).
  const surnameKeys = [];
  const surnameCands = new Map(); // token -> { slugs: Set, rows: number }
  for (const row of rendered) {
    if (!row.medal) continue;
    const mid = GOLD_TEAM_EVENT[row.title];
    if (!mid || row.medal.id !== mid) continue;
    const m = row.medal;
    const parts = row.detail.split(/, | and /);
    for (const token of parts) {
      const ath = m.athletes.find((a) => {
        const t = tokens(baseName(a.name));
        return t[t.length - 1] === token.toLowerCase() || t.slice(-2).join(" ") === token.toLowerCase();
      });
      if (!ath) continue;
      const r = RESOLVED.get(`${mid}|${ath.name}`);
      if (!r || !r.linkSlug) continue;
      if (!surnameCands.has(token)) surnameCands.set(token, { slugs: new Set(), rows: 0 });
      surnameCands.get(token).slugs.add(r.linkSlug);
      surnameCands.get(token).rows++;
    }
  }
  for (const [token, cand] of surnameCands) {
    // Every standalone occurrence must resolve to the single candidate slug.
    const standaloneRows = rendered.filter((other) => {
      const s = `${other.title} ${other.detail}`;
      if (!new RegExp(`(?<![A-Za-z])${esc(token)}(?![A-Za-z])`).test(s)) return false;
      const longer = [...keySlug.keys()].some((k) => k.toLowerCase().includes(token.toLowerCase()) && k !== token && new RegExp(`(?<![A-Za-z])${esc(k)}(?![A-Za-z])`).test(s));
      return !longer;
    });
    const standaloneSlugs = new Set();
    for (const other of standaloneRows) {
      if (!other.medal) { standaloneSlugs.add(null); continue; }
      const ath = other.medal.athletes.find((a) => {
        const t = tokens(baseName(a.name));
        return t[t.length - 1] === token.toLowerCase() || t.slice(-2).join(" ") === token.toLowerCase();
      });
      const r = ath ? RESOLVED.get(`${other.medal.id}|${ath.name}`) : null;
      standaloneSlugs.add(r ? r.linkSlug : null);
    }
    if (cand.slugs.size === 1 && standaloneSlugs.size === 1 && standaloneSlugs.has([...cand.slugs][0])) {
      addKey(token, [...cand.slugs][0], "surname");
      surnameKeys.push(`${token} -> ${[...cand.slugs][0]}`);
    } else {
      PLAIN.set(`${token} (surname)`, `standalone occurrences resolve to ${[...standaloneSlugs].join(", ")} — left plain`);
    }
  }
  return { links: Object.fromEntries([...keySlug.entries()].sort()), collisions, surnameKeys };
}

/** The inventory medal behind a golds row (null when the row names nobody). */
function goldsMedal(page, title) {
  const medals = page === "aichi" ? AICHI : GLASGOW;
  if (GOLD_TEAM_EVENT[title]) return medalById.get(GOLD_TEAM_EVENT[title]);
  const ath = goldsTitleAthlete(page, title);
  if (!ath) return null;
  return medals.find((x) => x.medal === "G" && x.athletes.includes(ath)) ?? null;
}

const aichiSilver = buildRows(AICHI, "S");
const aichiBronze = buildRows(AICHI, "B");
const glasgowSilver = buildRows(GLASGOW, "S");
const glasgowBronze = buildRows(GLASGOW, "B");
const aichiLinks = buildLinks("aichi", AICHI_GOLDS, aichiSilver, aichiBronze);
const glasgowLinks = buildLinks("glasgow", GLASGOW_GOLDS, glasgowSilver, glasgowBronze);
if (aichiLinks.collisions.length || glasgowLinks.collisions.length) {
  throw new Error(`link collisions: ${[...aichiLinks.collisions, ...glasgowLinks.collisions].join("; ")}`);
}

// --- write the generated module ----------------------------------------------
const fmtRows = (rows) =>
  rows.map(([t, d]) => `    [${JSON.stringify(t)}, ${JSON.stringify(d)}],`).join("\n");
const fmtLinks = (links) =>
  Object.entries(links).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join("\n");
const fmtMembers = (members) =>
  Object.entries(members)
    .map(([title, list]) =>
      `  ${JSON.stringify(title)}: [\n${list.map(([d, s]) => `    [${JSON.stringify(d)}, ${s === null ? "null" : JSON.stringify(s)}],`).join("\n")}\n  ],`)
    .join("\n");
const out = `/**
 * GENERATED — do not hand-edit. Re-run:
 *   node scripts/generate-games-2026-medals-164.mjs
 *
 * v1.4.164 Games pages: silver + bronze rows and the winner-name ->
 * profile-slug link map for the Aichi-Nagoya 2026 and Glasgow 2026
 * pages, generated from the 2026 medallist inventory
 * (games-medallist-inventory-2026.json, ${INVENTORY_BYTES} bytes,
 * md5 ${INVENTORY_MD5}) resolved against the post-data-work roster
 * (client/src/data/athletes-all.json, 3,619 rows).
 *
 * The golds rows stay hand-written in client/src/pages/games-2026.tsx
 * and are NOT duplicated here — except the 6 gold tournament-team
 * rosters (Aichi cricket / hockey / kabaddi), which are generated
 * below as GOLD_TEAM_MEMBERS and printed as a member line under each
 * row's detail. Counts: Aichi 85 = 21G/27S/37B,
 * Glasgow 39 = 13G/17S/9B. Link rule: on_site + a Person record
 * carrying the site_slug -> /athletes/<site_slug>; otherwise
 * /athletes/<roster_slug> (thin profile). Plain text, never a link:
 * "Ishika" (unverified vs Ishika Sambharwal), "Sumit Kumar"
 * (unverified vs Sumit Walmiki). Kumar Nitesh is not a 2026
 * Asian / Commonwealth medallist (no inventory row), so he has no
 * link key; his roster site_slug is 'kumar-nitesh' since the
 * v1.4.164 fix-up (it used to claim the wrestler's 'nitesh').
 * Mononyms display as the
 * roster mononym ("Jyoti", "Pushpa") — no surname invented.
 * Team rosters are exactly the inventory's athletes arrays, heat
 * runners included. The two Sunil Kumars are kept apart by sport
 * (kabaddi gold team -> /athletes/sunil-kumar-kabaddi, vs wrestling
 * bronze, /athletes/sunil-kumar).
 */
export type MedalRow = [string, string];

export const AICHI_MEDALS: {
  silvers: MedalRow[];
  bronzes: MedalRow[];
  medalLinks: Record<string, string>;
} = {
  silvers: [
${fmtRows(aichiSilver)}
  ],
  bronzes: [
${fmtRows(aichiBronze)}
  ],
  medalLinks: {
${fmtLinks(aichiLinks.links)}
  },
};

export const GLASGOW_MEDALS: {
  silvers: MedalRow[];
  bronzes: MedalRow[];
  medalLinks: Record<string, string>;
} = {
  silvers: [
${fmtRows(glasgowSilver)}
  ],
  bronzes: [
${fmtRows(glasgowBronze)}
  ],
  medalLinks: {
${fmtLinks(glasgowLinks.links)}
  },
};

/**
 * Gold tournament-team rosters (Aichi only — Glasgow has no team
 * events), keyed by the hand-written golds title. Each member is
 * [display name, profile slug | null]: the slug is null only for the
 * two names that must stay plain text (Ishika, Sumit Kumar). The two
 * Jyotis and the two Sunil Kumars are kept apart because each row
 * carries its own explicit pair — no shared name key is involved.
 */
export const GOLD_TEAM_MEMBERS: Record<string, [string, string | null][]> = {
${fmtMembers(goldTeamMembers)}
};
`;
fs.writeFileSync(path.join(ROOT, "client/src/data/games-2026-medals.ts"), out);

// --- report -------------------------------------------------------------------
const linked = new Set();
for (const m of inv.medals) for (const a of m.athletes) {
  const r = RESOLVED.get(`${m.id}|${a.name}`);
  if (r && r.linkSlug) linked.add(`${r.display} -> ${r.linkSlug}`);
}
// Resolved athletes whose display name never appears in rendered text
// (gold-team members shown by surname only — archery / shooting /
// relay — plus Glasgow's Dilip Gavit, whose golds title spells his
// full name "Dilip Mahadu Gavit"). The 6 tournament-team rosters ARE
// rendered now, as member lines under their golds rows.
const memberLines = Object.values(goldTeamMembers).map((list) =>
  list.map(([d]) => d).join(", "),
).join("\n");
const renderedText = {
  aichi: [...AICHI_GOLDS, ...aichiSilver, ...aichiBronze].map(([t, d]) => `${t} ${d}`).join("\n") + "\n" + memberLines,
  glasgow: [...GLASGOW_GOLDS, ...glasgowSilver, ...glasgowBronze].map(([t, d]) => `${t} ${d}`).join("\n"),
};
const unrendered = { aichi: [], glasgow: [] };
for (const [page, medals] of [["aichi", AICHI], ["glasgow", GLASGOW]]) {
  const seen = new Set();
  for (const m of medals) for (const a of m.athletes) {
    const r = RESOLVED.get(`${m.id}|${a.name}`);
    if (!r || !r.linkSlug || seen.has(r.display)) continue;
    seen.add(r.display);
    if (!new RegExp(`(?<![A-Za-z])${r.display.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`).test(renderedText[page])) {
      unrendered[page].push(`${r.display} (${r.rosterSlug} -> ${r.linkSlug})`);
    }
  }
}
const siteSlugLinks = [];
for (const rec of RESOLVED.values()) {
  if (rec.linkSlug && rec.rosterSlug && rec.linkSlug !== rec.rosterSlug) {
    siteSlugLinks.push(`${rec.display} (${rec.rosterSlug}) -> ${rec.linkSlug}`);
  }
}
console.log(JSON.stringify({
  inventory: { medals: inv.medals.length, aichi: AICHI.length, glasgow: GLASGOW.length },
  rows: {
    aichiSilver: aichiSilver.length, aichiBronze: aichiBronze.length,
    glasgowSilver: glasgowSilver.length, glasgowBronze: glasgowBronze.length,
  },
  linkKeys: { aichi: Object.keys(aichiLinks.links).length, glasgow: Object.keys(glasgowLinks.links).length },
  goldTeamMembers: Object.fromEntries(
    Object.entries(goldTeamMembers).map(([t, list]) => [
      t, { members: list.length, linked: list.filter(([, s]) => s !== null).length },
    ]),
  ),
  goldTeamMembersTotal: Object.values(goldTeamMembers).reduce((n, list) => n + list.length, 0),
  distinctLinkedAthletes: linked.size,
  resolvedButNeverRendered: unrendered,
  siteSlugLinks: siteSlugLinks.sort(),
  surnameKeys: { aichi: aichiLinks.surnameKeys, glasgow: glasgowLinks.surnameKeys },
  plainText: [...PLAIN.entries()].sort(),
  collisions: [...aichiLinks.collisions, ...glasgowLinks.collisions],
}, null, 1));
