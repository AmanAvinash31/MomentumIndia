# Events Directory — Canonical Vocabulary (v1.4.141)

Single source of truth for every enum the India Sports Events directory
carries. The machine-readable form is `shared/events-vocabulary.ts`
(canonical lists + normalisation functions + the verification rubric);
the schema validator (`shared/events-validator.ts`) enforces this
document in the suite, and the import scripts
(`scripts/import-verified-events-2026.ts`,
`scripts/import-verified-events-2027.ts`) normalise to the same values
on ingest.

## Canonical values

| Field | Canonical values |
|---|---|
| `date_precision` | `EXACT`, `APPROXIMATE`, `MONTH`, `TBA` |
| `date_status` | `CONFIRMED`, `TENTATIVE`, `TBA` |
| `event_status` | `COMPLETED`, `ONGOING`, `UPCOMING` (the DB also allows `POSTPONED` / `CANCELLED`, which only the admin add-event form can set) |
| `verification_status` | `CROSS-VERIFIED`, `CONFIRMED` |
| `gender_category` | `Men`, `Women`, `Open`, `Mixed` |
| `para_sport` | boolean (`true` / `false` — never `0` / `1`) |
| `data_completeness` | number in `[0, 1]` (`1` = high, `0.7` = medium, `0.4` = low, `0.8` = as published) |
| `recurring_event` | boolean (`true` / `false` — never `null` / `0`) |
| `follow_or_participate` | `follow`, `participate`, `both` |
| `international_or_domestic` | `Domestic`, `International` |
| `competition_level` | `Continental`, `International`, `National`, `Regional`, `State` |
| `sport_category` | 41 values (see below) |
| `sport` | 86 distinct values (see below) |
| `coordinate_source` | `venue`, `city`, or `null` |

## Normalisation rules (applied to the JSONs in v1.4.141)

- `date_precision`: `exact`/`EXACT` → `EXACT`; `day` → `EXACT` (a
  day-level exact date — all 39 `day` rows carry real start+end dates);
  `unknown` → `TBA` (v-322, no dates published).
- `date_status`: `confirmed`/`Confirmed`/`CONFIRMED` → `CONFIRMED`;
  the v-298 sentence ("Start date only - end date and venue city not
  published") → `TBA`.
- `para_sport`: int `0` → `false` (123 rows, all in the 2026 file).
- `data_completeness`: `high` → `1`, `medium` → `0.7`, `low` → `0.4`
  (numeric `0.8` kept as-is). Written as `1` in JSON — the same number
  as `1.0`; JSON has no float/int distinction.
- `gender_category`: `Girls` → `Women`; `Boys and Girls` /
  `Men and Women` → `Mixed` (the import's rule, applied to the JSON so
  JSON == DB).
- `event_status`: lowercase → uppercase; `tba` → `UPCOMING` (all 10
  `tba` rows already carry `date_status` TBA).
- `event_type`: case-variants merged to the majority form —
  `National championship` → `National Championship`,
  `Multi-sport games` → `Multi-sport Games`,
  `International tournament` → `International Tournament`,
  `Road Race` → `Road race`.
- `sport_category`: spelling variants merged to one canonical form —
  `Olympic` / `Olympic sports` / `Olympic Sports` → `Olympic sports`;
  `Combat Sports` / `Combat sports` → `Combat Sports`;
  `Team sports` / `Team Sports` → `Team sports`;
  `Chess and mind sports` / `Chess & Mind Sports` → `Chess and mind sports`;
  `HYROX and fitness` / `HYROX & Fitness` → `HYROX and fitness`;
  `Multi-sport Games` / `Multi-sport events` → `Multi-sport Games`.
  48 distinct values → 41.
- `sport`: **NOT merged.** `Kho Kho` vs `Kho-Kho`, `Canoeing` vs
  `Canoeing and Kayaking`, and the four `Multi-sport…` variants are
  distinct sport values and stay distinct. Running stays separate from
  Athletics. Only case/whitespace would be normalised (none was needed).
- `recurring_event`: `null` → `true` (the import's table default);
  int `0` → `false`.

## Left distinct — deliberate

`Marathon & Endurance` vs `Marathons and road running`: they cover
different sport sets (Athletics + Triathlon vs Running only), and
merging them would collapse the Running/Athletics separation that was
explicitly kept.

## Sport categories (41)

Asian Games · Asian Games sports · Athletics · Athletics and running ·
Badminton · Bridge · Chess · Chess and mind sports · Combat Sports ·
Commonwealth Games sports · Cricket · Cue sports · Cycling ·
Equestrian and polo · Esports · Fitness and strength sports ·
Football · Golf · HYROX and fitness · Indigenous Sports ·
Marathon & Endurance · Marathons and road running · Mind sports ·
Motorsports · Multi-sport Games · Obstacle racing · Olympic sports ·
Para-sports · Precision · Racquet sports · Roller Sports ·
Sailing and water sports · School and university competitions ·
Shooting · Strength sports · Swimming and aquatic sports ·
Team sports · Traditional Indian sports · Triathlon and IRONMAN ·
Ultra-marathons and trail races · Winter sports

## Sports (86)

Aquatics · Archery · Arm Wrestling · Athletics · Badminton ·
Ball Badminton · Baseball · Basketball · Billiards and Snooker ·
Bodybuilding · Boxing · Bridge · Canoeing · Canoeing and Kayaking ·
Chess · Cricket · Cycling · Esports · Fencing · Football ·
Functional fitness · Gatka · Gilli-Danda · Golf · Gymnastics ·
Handball · Hockey · Ice Hockey · Indigenous Games · Ju-Jitsu ·
Judo · Kabaddi · Kalaripayattu · Karate · Kho Kho · Kho-Kho ·
Kickboxing · Korfball · Mallakhamb · Motorsport · Muaythai · Multi-sport ·
Multi-sport (beach sports) · Multi-sport (para) ·
Multi-sport (school) · Netball · Obstacle course racing ·
Open-water swimming · Para Athletics · Para Swimming · Para-sports ·
Pencak Silat · Pickleball · Polo · Powerlifting · Roll Ball ·
Roller Sports · Rowing · Rugby · Running · Sailing · Sepak Takraw · Shooting ·
Skateboarding · Soft Tennis · Softball · Sport Climbing · Squash · Surfing ·
Swimming · Table Tennis · Taekwondo · Tennis · Thang-Ta ·
Triathlon · Tug of War · Volleyball · Water Polo · Weightlifting ·
Wheelchair Rugby · Windsurfing · Winter sports · Woodball · Wrestling · Wushu · Yoga

(v1.4.146 federation fold adds Soft Tennis, Roll Ball, Korfball and
Wheelchair Rugby to the 82 in v1.4.141. All four map to existing
categories — Racquet sports, Team sports, Team sports, Para-sports —
so the category list stays at 41.)

## Verification rubric (v1.4.141)

`CROSS-VERIFIED` requires **BOTH**:

1. at least **two independent source URLs** (`source_urls.length >= 2`), AND
2. an **official URL** (`official_event_url` present and non-empty).

Anything failing either condition is `CONFIRMED`. No source, URL or
label is ever invented to keep a row's status.

Measured 28 Nov 2026, before the re-tag: 356 `CROSS-VERIFIED` rows,
of which 163 failed the rubric — 148 had no official URL only, 3 had
only 1 source URL, 12 failed on both. After the re-tag:
**193 CROSS-VERIFIED / 196 CONFIRMED** (2026 file: 192 / 141;
2027 file: 1 / 55). The v1.4.146 federation fold adds 85 / 92 under
the same rubric, taking the directory to **278 CROSS-VERIFIED /
288 CONFIRMED** (2026 file: 248 / 231; 2027 file: 30 / 57). The live
"verification 356/33" figure in "The years, counted" is live-computed,
so it updates itself on the next import.

## Coordinate source

- `venue` — the event's own published venue coordinates (verified).
  21 rows.
- `city` — the city centre from `CITY_COORDS` (city-level approximate).
  133 rows enriched in v1.4.141, plus 113 in the v1.4.146 fold = 246.
  The Events Hub map plots these at
  the "city" tier, never as a verified venue pin.
- `null` — no coordinates. 299 rows. See `docs/data-quality-report.md`
  for the gap list. Coordinates are never invented, and `(0, 0)` is
  never a pin — the map treats it as "no location".
