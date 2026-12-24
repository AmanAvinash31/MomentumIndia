# Event profile format (v4.0.3)

Amplified individual event pages are driven by **repo-seeded researched
profiles** in `shared/event-profiles.ts`, keyed by directory `event_id`
(`EVENT_PROFILES`). Profiles are seed data in code, not panel storage, so
they survive a free-tier deploy wipe. Events without a profile render the
same layout from directory data with honest section collapse.

Research order on record: **next-30-days events first** (Batch 0). Sources
and the "Not published" ledger are **public-facing**, as in the approved
preview (13 Dec 2026). Hero imagery is **generic site imagery treated as
generic** (captioned as such) unless it is event-specific and licensed,
with a credit.

## Publication rules

1. **Every amplified fact is sourced.** Dek, about paragraphs, history,
   significance, format bullets, eligibility, entry instructions/rows,
   ticket/prize/venue/organiser notes, highlight tiles, every schedule
   item, category, fee tier, prize, past edition, conflict note and
   directory correction carries `sourceIds: string[]` with at least one
   id resolving to the profile's `sources`. `validateEventProfiles()`
   enforces this and is covered by tests — a profile that fails
   validation must not ship.
2. **"Not published" is an explicit researched state**, not a blank.
   Anything decision-critical that research could not verify from
   primary sources goes in `unpublished_items` (`field` + `reason`) and
   renders in the public honesty ledger; fee/deadline/ticket/eligibility
   gaps also stay visible as "Not published" in *How to enter* and
   *Prize money & tickets*. Fees and figures are published-only, never
   invented, and a figure from a different event/edition must never be
   transferred.
3. **Conflicts are displayed, not silently resolved.** Where official
   sources disagree (e.g. expo dates), or a figure is published two ways,
   record it in `conflict_notes` with sources and publish both as stated.
   Provisional timings are marked `provisional: true` on schedule items
   and labelled on the page.
4. **Directory corrections live at the display layer.** Shipped data
   files (`data.db`, `live_news_archive.json`, `content.json`) are never
   mutated by a profile. Record each correction in
   `directory_corrections` (`field`, `directoryValue`,
   `correctedDisplay`, `note`, `sourceIds`) and list any directory field
   that must not render in `suppress_directory_fields` (e.g. an
   unverified `expected_participants`, an unconfirmed
   `price_or_registration_fee`). Corrections are documented in
   PATCH_NOTES; they are not rendered verbatim on the page. A
   suppressed/unconfirmed figure may be named inside its own
   correction/conflict note only when explicitly flagged
   unconfirmed/not published (as in the approved preview's v-310
   note: the directory's flat ₹500 is named there as unconfirmed,
   with "this page does not publish a fee"); it must never appear
   as a verified fact/fee anywhere else on the page. A figure
   suppressed outright (e.g. v-310's unverified 18,000 expected
   participants) does not appear on the page at all.
5. **Entry state is computed, never stored.** `computeEntryState(profile,
   today)` derives `open` / `virtual-open` / `closed` / `unavailable`
   from category deadlines and routes. A category only opens entry when
   `publicEntry: true` (a genuine public/eligible-athlete route) and its
   deadline is today or later. Closed team/nomination categories are
   `publicEntry: false`. If the only open route is virtual, the state is
   `virtual-open` and the label names the on-ground closure.
   `entry_state_label` may supply more precise researched wording for the
   closed/unavailable states.
6. **Going only where entry is genuinely open.** The Going counter is
   offered only in the `open` / `virtual-open` states; the server rule
   (`server/registration-overrides.ts`) consults the profile for
   profiled events, so the button and the API agree. `going_reason`
   explains the state in the rail.
7. **Images.** `hero_image.generic: true` for generic sport/site imagery
   (alt text and caption say it is not a photo of the event; include
   `credit` where the licence needs one). `generic: false` is only for
   event-specific licensed imagery and **requires** a credit.
8. **Status honesty.** The hero chip is Upcoming / Ongoing / Completed
   (date-driven). Never "LIVE" unless a match is actually on.

## Schema

```ts
interface EventProfile {
  event_id: string;                    // must equal the record key
  research_status: "researched" | "partial" | "stale";
  last_researched_at: string;          // YYYY-MM-DD
  next_recheck_at: string;             // YYYY-MM-DD, >= last_researched_at
  dek: SourcedText;                    // researched standfirst
  about_long: SourcedText[];           // 01 About paragraphs
  history?: SourcedText[];
  edition_label?: string;              // e.g. "11th edition"
  significance_long?: SourcedText;
  format_summary?: SourcedText;
  format_bullets: SourcedText[];       // 02 Format bullets
  eligibility_summary?: SourcedText;
  entry_instructions?: SourcedText;
  entry_rows: SourcedRow[];            // 03 How-to-enter rows (preview wording)
  entry_state_label?: string;          // precise closed/unavailable label
  ticket_spectator_info?: SourcedText;
  prize_summary?: SourcedText;
  venue_notes?: SourcedText;
  organiser_notes?: SourcedText;
  organiser: { name; detail; url?; ctaLabel?; sourceIds };
  hero_image: { src; alt; generic: boolean; credit? };
  display: {                           // display-layer overrides
    title?; sportLabel; levelLabel; dateLabel; venueLabel; cityLabel;
    chips: string[];                   // hero chips after status chip
    keyFacts: { label; value }[];      // key-facts strip + rail (6 in preview)
  };
  highlight_tiles: HighlightTile[];    // { value, label, sourceIds }
  schedule_items: ScheduleItem[];      // { dateLabel, date?, endDate?, time?,
                                       //   label, detail, provisional?, sourceIds }
  categories: EventCategory[];         // { name, detail, eligibility?, fee?,
                                       //   deadline?, deadlineLabel?,
                                       //   entryRoute, publicEntry, sourceIds }
  fee_tiers: FeeTier[];                // { label, amount, sourceIds } — published only
  prizes: PrizeItem[];                 // { label, detail, sourceIds } — 04 rows
  past_editions: PastEdition[];        // { year, winner, detail, sourceIds } — 05
  sources: { id; label; url; publisher }[];
  unpublished_items: { field; reason }[];
  conflict_notes: SourcedText[];
  directory_corrections: DirectoryCorrection[];
  suppress_directory_fields: string[];
  going_reason: string;
}

type SourcedText = { text: string; sourceIds: string[] };
type SourcedRow  = { label: string; value: string; sourceIds: string[] };
type EntryRoute  = "on-ground" | "virtual" | "district" | "team" | "public";
```

Helpers exported for client, server and tests: `getEventProfile(id)`,
`computeEntryState(profile, todayIso)`, `profileGoingAllowed(profile,
todayIso)`, `unpublishedLedger(profile)`, `validateEventProfiles()`, and
the non-profile fallback model `fallbackEventPageModel(...)` /
`populatedKeyFacts(rows)`.

## Minimal example skeleton

Copy this shape for a research batch; replace every placeholder with
researched, sourced facts (or an explicit `unpublished_items` entry).

```ts
"v-000": {
  event_id: "v-000",
  research_status: "researched",
  last_researched_at: "2026-12-13",
  next_recheck_at: "2026-12-20",
  dek: { text: "…", sourceIds: ["official-release"] },
  about_long: [{ text: "…", sourceIds: ["official-release"] }],
  edition_label: "1st edition",
  format_bullets: [{ text: "…", sourceIds: ["official-fixtures"] }],
  entry_rows: [
    { label: "Entry fee", value: "Not published", sourceIds: ["official-fixtures"] },
    { label: "How to enter", value: "…", sourceIds: ["official-release"] },
  ],
  organiser: {
    name: "…", detail: "…", url: "https://…", ctaLabel: "Official source",
    sourceIds: ["official-release"],
  },
  hero_image: {
    src: "/img/…webp",
    alt: "Generic image of … — not a photo of this event",
    generic: true,
    credit: "CC BY 4.0 · …", // where the licence needs one
  },
  display: {
    sportLabel: "…", levelLabel: "…", dateLabel: "…",
    venueLabel: "…", cityLabel: "…",
    chips: ["…", "…"],
    keyFacts: [
      { label: "Date", value: "…" }, { label: "Venue", value: "…" },
      { label: "City", value: "…" }, { label: "Sport", value: "…" },
      { label: "Level", value: "…" }, { label: "Organiser", value: "…" },
    ],
  },
  highlight_tiles: [{ value: "…", label: "…", sourceIds: ["official-release"] }],
  schedule_items: [{
    dateLabel: "20 Dec · 9:00 am", date: "2026-12-20", time: "9:00 am",
    label: "…", detail: "…", sourceIds: ["official-fixtures"],
  }],
  categories: [{
    name: "…", detail: "…", eligibility: "…",
    deadline: "2026-12-01", deadlineLabel: "1 Dec 2026",
    entryRoute: "public", publicEntry: true,
    sourceIds: ["official-release"],
  }],
  fee_tiers: [],
  prizes: [{ label: "Prize money", detail: "Not published", sourceIds: ["official-release"] }],
  past_editions: [{
    year: "…", winner: "Previous winners",
    detail: "Not published by the organiser in accessible primary sources.",
    sourceIds: ["official-release"],
  }],
  sources: [{
    id: "official-release", label: "Official release",
    url: "https://…", publisher: "…",
  }, {
    id: "official-fixtures", label: "Official fixtures",
    url: "https://…", publisher: "…",
  }],
  unpublished_items: [{ field: "Entry fee", reason: "Not stated in primary sources checked." }],
  conflict_notes: [],
  directory_corrections: [],
  suppress_directory_fields: [],
  going_reason: "…",
},
```

Before shipping a batch: run the v4.0.3 tests
(`tests/unit/v4-0-3-event-pages.test.ts`) — validation must return no
problems — and check the rendered page against the researched facts at
desktop and phone widths, light mode included.
