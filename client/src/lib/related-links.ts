/**
 * Related on-site links for a news article (v1.4.144, item 12).
 *
 * Pure matching: given an article's text, find the athlete profiles and
 * event pages the story is actually about — full-name phrase matches
 * only, ordered by first appearance, capped so the box stays useful.
 * A name with no matching page renders no link, never a dead one.
 *
 * Athletes: the person's full name as it appears in PEOPLE, matched
 * case-insensitively on word boundaries ("Neeraj Chopra" matches
 * "Neeraj Chopra's javelin", never a bare first name). Initials are
 * flexible: PEOPLE stores "PV Sindhu" but articles write "P. V.
 * Sindhu", so an initials run matches with or without dots and
 * spaces. A name never matches as the first word of a longer name:
 * the mononymous athlete "Kiran" does not match "Kiran George" —
 * an occurrence followed by a capitalised word is skipped, and a
 * later standalone occurrence still counts.
 *
 * Events: the directory event's name with a trailing year and any
 * trailing parenthetical stripped ("India Open 2027 (BWF World Tour
 * Super 750)" matches on "India Open"). Articles usually use the
 * short name, so an event also matches on two derived candidates:
 * the words before the first discipline word ("Syed Modi
 * International Badminton Championships 2026" matches on "Syed Modi
 * International"), and the base name minus a trailing city ("Tata
 * Steel World 25K Kolkata" matches on "Tata Steel World 25K").
 * Every candidate must be at least 10 characters and at least two
 * words, and must not be a bare generic label ("National
 * Championships", "State Games") — a generic phrase in an article is
 * not evidence the story is about one specific event. "Para" is
 * deliberately NOT a discipline splitter (it would turn "Khelo India
 * Para Games" into the generic "Khelo India"). Where the seed row
 * and the verified row name the same event (Khelo India Para Games),
 * the verified v- row wins. Where two editions share a base name
 * (Syed Modi 2026 vs 2027), the edition whose full name — year
 * included — appears in the text wins.
 */
export interface RelatedPerson {
  name: string;
  slug: string;
}

export interface RelatedEvent {
  event_id: string;
  event_name: string;
}

export interface RelatedLinks {
  athletes: RelatedPerson[];
  events: RelatedEvent[];
}

export const MAX_RELATED_ATHLETES = 4;
export const MAX_RELATED_EVENTS = 3;

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Case-insensitive phrase match on non-word boundaries (so a trailing
 * possessive "'s" still counts as a mention). */
export function phraseInText(text: string, phrase: string): boolean {
  if (!phrase.trim()) return false;
  const re = new RegExp(`(?:^|[^A-Za-z0-9])${escapeRegExp(phrase.trim())}(?:$|[^A-Za-z0-9])`, "i");
  return re.test(text);
}

/** First index of the phrase in the text (-1 when absent). */
export function phraseIndex(text: string, phrase: string): number {
  const re = new RegExp(`(?:^|[^A-Za-z0-9])${escapeRegExp(phrase.trim())}(?:$|[^A-Za-z0-9])`, "i");
  const m = re.exec(text);
  return m ? m.index : -1;
}

/** A person-name regex: each word matched case-insensitively, and an
 * initials run ("PV", "HS", "S") matches with or without dots and
 * spaces between the letters, so "PV Sindhu" finds "P. V. Sindhu". */
function personNameRegex(name: string): RegExp {
  const parts = name.trim().split(/\s+/).map((w) => {
    if (/^[A-Za-z]{1,3}$/.test(w) && w === w.toUpperCase()) {
      return w.split("").map((ch) => `${escapeRegExp(ch)}\\.?`).join("\\s*");
    }
    return escapeRegExp(w);
  });
  return new RegExp(`(?:^|[^A-Za-z0-9])(${parts.join("\\s+")})(?=$|[^A-Za-z0-9])`, "gi");
}

/** First index of a person's name in the text (-1 when absent).
 * A single-word name ("Kiran") never matches as the first word of a
 * longer name ("Kiran George") — an occurrence followed by a space
 * and a capitalised word does not count, and the search continues
 * past it for a standalone occurrence. Multi-word names need no
 * such check: the full stored name was matched. */
export function personPhraseIndex(text: string, name: string): number {
  if (!text || !name.trim()) return -1;
  const singleWord = name.trim().split(/\s+/).length === 1;
  const re = personNameRegex(name);
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const end = m.index + m[0].length;
    if (singleWord && /^\s+[A-ZÀ-Þ]/.test(text.slice(end))) continue;
    return m.index;
  }
  return -1;
}

/** The matchable base of an event name, or null when the name is too
 * short or too generic to identify one event. */
export function eventBaseName(eventName: string | null | undefined): string | null {
  if (!eventName) return null;
  const base = eventName
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s+\d{4}\s*$/, "")
    .trim();
  return isMatchable(base) ? base : null;
}

/** The event's full name: trailing parenthetical stripped, year
 * kept ("Syed Modi India International 2027"). Used to prefer the
 * edition the article actually names when two share a base name. */
export function eventFullName(eventName: string | null | undefined): string | null {
  if (!eventName) return null;
  const full = eventName.replace(/\s*\([^)]*\)\s*$/, "").trim();
  return full.length >= 10 ? full : null;
}

/** Discipline words that mark where an event's distinctive prefix ends.
 * "Para" is excluded on purpose (see the header comment). */
const DISCIPLINE_WORDS = [
  "athletics", "badminton", "cricket", "football", "hockey", "chess",
  "shooting", "archery", "wrestling", "boxing", "weightlifting",
  "table tennis", "tennis", "kabaddi", "volleyball", "basketball",
  "swimming", "squash", "golf", "cycling", "gymnastics", "judo",
  "rowing", "sailing", "marathon", "triathlon", "taekwondo", "karate",
  "fencing", "powerlifting", "equestrian", "skiing", "skating", "rugby",
  "handball", "netball", "sepaktakraw", "wushu", "pencak silat",
  "kurash", "sambo",
];

/** A candidate phrase is matchable when it is long enough, has at
 * least two words, and is not a bare generic label. */
function isMatchable(phrase: string): boolean {
  const p = phrase.trim();
  if (p.length < 10) return false;
  if (p.split(/\s+/).length < 2) return false;
  if (/^(junior|senior|sub-junior|youth|inter-state|all india|all-india)\s+(national|state)\s+(championship|championships|games|meet|tournament)s?$/i.test(p)) return false;
  if (/^(national|state)\s+(championship|championships|games|meet|tournament)s?$/i.test(p)) return false;
  return true;
}

/** All phrases an event may match on: the full base name, the words
 * before the first discipline word, and the base name minus a
 * trailing city. */
export function eventCandidatePhrases(
  eventName: string | null | undefined,
  city?: string | null,
): string[] {
  const base = eventBaseName(eventName);
  if (!base) return [];
  const out: string[] = [base];
  const lower = base.toLowerCase();
  let earliest = -1;
  for (const w of DISCIPLINE_WORDS) {
    const idx = lower.search(new RegExp(`(?:^|[^a-z])${escapeRegExp(w)}(?:$|[^a-z])`));
    if (idx >= 0 && (earliest < 0 || idx < earliest)) earliest = idx;
  }
  if (earliest > 0) {
    const prefix = base.slice(0, earliest).trim().replace(/[,\-–—:]+$/, "").trim();
    if (isMatchable(prefix)) out.push(prefix);
  }
  if (city) {
    const c = city.trim();
    if (c && lower.endsWith(c.toLowerCase())) {
      const minusCity = base.slice(0, base.length - c.length).trim().replace(/[,\-–—:]+$/, "").trim();
      if (isMatchable(minusCity)) out.push(minusCity);
    }
  }
  return [...new Set(out)];
}

export function matchRelatedAthletes(
  text: string,
  people: { name: string; slug: string }[],
): RelatedPerson[] {
  if (!text) return [];
  const found: { person: RelatedPerson; at: number }[] = [];
  const seen = new Set<string>();
  for (const p of people) {
    if (!p.name || !p.slug || seen.has(p.slug)) continue;
    const at = personPhraseIndex(text, p.name);
    if (at >= 0) {
      seen.add(p.slug);
      found.push({ person: { name: p.name, slug: p.slug }, at });
    }
  }
  return found
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_RELATED_ATHLETES)
    .map((f) => f.person);
}

export function matchRelatedEvents(
  text: string,
  events: { event_id: string; event_name: string; city?: string | null }[],
): RelatedEvent[] {
  if (!text) return [];
  // Verified v- rows first, so a seed/v- pair with the same base name
  // keeps the verified page.
  const ordered = [...events].sort((a, b) => {
    const av = a.event_id.startsWith("v-") ? 0 : 1;
    const bv = b.event_id.startsWith("v-") ? 0 : 1;
    return av - bv;
  });
  const found = new Map<string, { event: RelatedEvent; at: number; full: boolean }>();
  for (const e of ordered) {
    const base = eventBaseName(e.event_name);
    if (!base) continue;
    // Earliest first appearance across all candidate phrases.
    let at = -1;
    for (const phrase of eventCandidatePhrases(e.event_name, e.city)) {
      const idx = phraseIndex(text, phrase);
      if (idx >= 0 && (at < 0 || idx < at)) at = idx;
    }
    if (at < 0) continue;
    // Two editions sharing a base name: the one whose full name
    // (year included) the article names wins over a base-only match.
    const full = eventFullName(e.event_name);
    const fullMatch = !!full && full !== base && phraseIndex(text, full) >= 0;
    const key = base.toLowerCase();
    const prev = found.get(key);
    if (!prev || (fullMatch && !prev.full)) {
      found.set(key, { event: { event_id: e.event_id, event_name: e.event_name }, at, full: fullMatch });
    }
  }
  return [...found.values()]
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_RELATED_EVENTS)
    .map((f) => f.event);
}

export function relatedSiteLinks(
  text: string,
  people: { name: string; slug: string }[],
  events: { event_id: string; event_name: string; city?: string | null }[],
): RelatedLinks {
  return {
    athletes: matchRelatedAthletes(text, people),
    events: matchRelatedEvents(text, events),
  };
}
