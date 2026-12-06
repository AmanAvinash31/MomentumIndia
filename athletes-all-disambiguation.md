# Athletes-All Slug Disambiguation — v1.4.124 batch 1

Source: `~/workspace/athletes-all-roster/roster-extended.json` (md5 `d6733c15dadeb597ecd718b49eb9ca43`, 3,618 rows).
Output data file: `client/src/data/athletes-all.json` (3,618 rows).

## Summary

- Duplicate slugs in the source roster: **81** (187 rows involved, 106 rows beyond unique).
- Slugs changed: **184** in duplicate groups + **1** site-URL collision + **1** QID rename = **186 total**.
- Slugs deliberately UNCHANGED: **3** — the 2 on-site athletes in duplicate groups (`manpreet-kaur`, `vijay-kumar`: the on-site row keeps its slug, the namesake gets the new one) and `shibhnath-sarkar` (sole suffix-all exception, see below).
- After disambiguation: **3,618 unique slugs** (verified by assertion in the build script and by `tests/unit/v1-4-124-batch1.test.ts`).
- No two people were merged. Every row keeps its own Wikidata ID.
- Existing site URLs win: the roster's `ankush` row was re-slugged because `/athletes/ankush` already belongs to a different, unmatched site athlete (see below).

## Rules applied (in order)

1. **On-site rows never change.** If a duplicate group contains an on-site athlete (`on_site=true`), that row keeps the base slug; every other row in the group gets a suffix.
2. **Sport suffix.** Every other row gets `-<primary sport>` (first-listed sport, normalised — e.g. `Association Football` → `football`, `Shooting Sports` → `shooting`, `Amateur Wrestling` → `wrestling`). Both/all namesakes are suffixed; no row is treated as the 'primary' namesake.
3. **Birth year alone on same-sport collisions.** Where the sport suffix alone still collides (same name + same sport), the suffix is the birth year alone (Wikidata P569, cross-checked against the Wikipedia article title where the article carries '(born YYYY)') — e.g. `gurmail-singh-1959` / `gurmail-singh-1992`.
4. **Article parenthetical where the sport field is blank.** Five rows have no sport in the roster; their suffix comes from the verified Wikipedia article title's parenthetical (e.g. `Makhan Singh (discus thrower)` → `-discus-thrower`).
5. **QID suffix as last resort.** Two rows have no birth year, no sport and no English Wikipedia article; they take `-<wikidata-id>` and are flagged below as possible duplicate Wikidata items.
6. **One exception:** `shibhnath-sarkar` — the row with an English Wikipedia article keeps the base slug because no birth year, sport, or article parenthetical exists to build a suffix from; the article-less namesake takes the QID suffix.
7. **Site-URL collision pass.** After roster-internal disambiguation, every roster slug was checked against the 138 live PEOPLE slugs (`/athletes/<slug>` URLs). One collision was found and fixed (see `ankush` below). A roster row never claims an existing site URL that belongs to another athlete.

## ⚠ QID row — RESOLVED (do not publish a QID as a name)

- Old: name `Q133543335`, slug `q133543335`, sport blank, years blank, needs-check, sources `wikicat:asian_games`.
- **New: Vipraj Nigam, slug `vipraj-nigam`, sport Cricket, years Asian Games [2026].**
- How resolved (two independent sources, both checked 26 Nov 2026):
  - `raw/wikipedia_category_asian_games.json` maps the article title 'Vipraj Nigam' → Q133543335, listed under 'Asian Games gold medalists for India'.
  - Live Wikidata entity Q133543335 has enwiki sitelink title 'Vipraj Nigam'; the English Wikipedia article describes him as 'Indian cricketer (born 2002)' and its categories include 'Asian Games gold medalists in cricket', 'Cricketers at the 2026 Asian Games' and 'Medalists at the 2026 Asian Games'.
  - Birth date 28 July 2002 is from the article lead; it is NOT stored in the data file (no birth-date field exists in the roster schema).
- Medal count deliberately left at 0/0/0 with empty `medals_source` (unverified per roster convention): the gold-medallist fact is recorded in `verification_notes`, not as a verified count. `verification_status` stays `needs-check` in the shipped data so the roster counts block is preserved exactly; the row now meets the README's 'verified' criteria (Games + years known, sport known, English Wikipedia article exists) except for the medal-count gap — flipping its status is a parent decision for batch 2.

## ⚠ FLAGS — rows that need a human decision before profile pages are built (batch 2)

1. **`rajinder-singh` → `rajinder-singh-patiala` (Q487443). LIKELY WRONG ROSTER ROW.** The article is 'Rajinder Singh of Patiala' — the Maharaja of Patiala (1872–1900), NOT a hockey player. The roster lists him as a senior Hockey player with no Games. He appears to have been wrongly merged into the senior-teams pass. The slug follows the verified article title; the row's `sport`/`senior_sports` fields are preserved as-is (not silently edited). **Do not build a profile page from this row until it is verified or removed.**
2. **`pranab-bardhan-q56434942` (Q56434942) and `shibhnath-sarkar-q56434946` (Q56434946). POSSIBLE DUPLICATE WIKIDATA ITEMS.** Each shares a name and sport (Bridge) with another row (Q109252785 / Q109282525), has no birth year and no English Wikipedia article. They may be duplicate Wikidata items for the same people. They were kept as separate rows (never merge on name alone) with QID suffixes. A human check should confirm whether each pair is one person or two before batch 2.
3. **`ankush` → `ankush-kabaddi` (Q124759072). SITE-URL COLLISION, NOT A MERGE.** The roster's Ankush is a male Kabaddi senior-team player (no Games). The site already has a different `/athletes/ankush` profile (an Aichi-Nagoya 2026 debutant listed in `site_unmatched.json` — full name unknown). The roster build could not prove they are the same person, so they were NOT merged: the site's Ankush keeps `/athletes/ankush` and the roster row takes `ankush-kabaddi`. If the site's Ankush is later identified as the kabaddi player, the two records can be merged then — not before.
4. **Two on-site rows have no PEOPLE profile (yet).** `sheetal-devi` (Sheetal Devi, Q123210681) and `sumit-antil` (Sumit Antil, Q108327973) are `on_site=true` in the roster (matched against the site's photo-map rows, `match_method: slug-exact`, verified photos), but no `PEOPLE` record exists for either slug — they have no profile page on the site today (their names appear only in articles). The merge keeps them as roster-only skeletons; batch 2 must build their profiles from the roster, not from a site record that does not exist. The 119-identity diff therefore covers 117 athletes with a site record; these 2 have nothing to diff against.
5. **Name-casing fix (not a slug change):** 'Gurinder singh' → 'Gurinder Singh' (Q18217354, Volleyball). The roster's lowercase surname was a casing slip; both namesakes are now 'Gurinder Singh'.

## Fields kept / dropped in `client/src/data/athletes-all.json`

Kept (22 fields): `name, slug, wikidata_id, sport, games, years, medals_g, medals_s, medals_b, medals_source, chess_gm, gm_year, fide_id, on_site, site_slug, photo_verified, verification_status, verification_notes, senior_gender, senior_sports, senior_teams, sources`.
Dropped (1 field): `match_method` — roster-merge provenance ('exact' / 'sport' / 'conservative' / 'slug-exact'); internal to the roster build, not needed by batches 2/3.
Changed in transit: `sport` labels normalised (raw Wikidata labels → canonical: Association Football → Football, Amateur Wrestling → Wrestling, Shooting Sports → Shooting, Cycle Sport → Cycling, Competitive Swimming → Swimming, Diving (sport) → Diving, Equestrian Sport → Equestrian, Contract Bridge → Bridge, Para archery/athletics/badminton → Para Archery/Athletics/Badminton; duplicate parts removed, e.g. 'Association Football; Football' → 'Football'). Multi-sport lists are preserved as-is otherwise — **no primary-sport rule has been applied**; that decision is still open for batch 2. `primarySport()` in `athletes-all.ts` returns the first-listed sport provisionally and is documented as such.
Cap years are NOT a separate field: they live inside `senior_teams` as '(cap YYYY–YYYY)' / '(cap YYYY–)' strings (405/1,827 senior rows have them). `capYears()` in `athletes-all.ts` parses them; a blank means 'no cap years', never an invented range.

## Full change table (186 rows)

The QID rename is listed first, then the 184 duplicate-group changes, then the 1 site-URL collision, sorted by old slug.

| Old slug | New slug | Name | Wikidata ID | Reason |
|---|---|---|---|---|
| `q133543335` | `vipraj-nigam` | Vipraj Nigam | Q133543335 | QID-AS-NAME FIX — see QID section |
| `abhishek-verma` | `abhishek-verma-shooting` | Abhishek Verma | Q56213583 | Same name as namesake(s); disambiguated by sport (Shooting) |
| `abhishek-verma` | `abhishek-verma-archery` | Abhishek Verma | Q18161465 | Same name as namesake(s); disambiguated by sport (Archery) |
| `ajit-singh` | `ajit-singh-hockey` | Ajit Singh | Q97607803 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `ajit-singh` | `ajit-singh-athletics` | Ajit Singh | Q44751749 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `akashdeep-singh` | `akashdeep-singh-hockey` | Akashdeep Singh | Q23761807 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `akashdeep-singh` | `akashdeep-singh-athletics` | Akashdeep Singh | Q121615498 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `anil-kumar` | `anil-kumar-1971` | Anil Kumar | Q21531064 | Same name + same sport as namesake(s); disambiguated by birth year 1971 (Wikidata P569) |
| `anil-kumar` | `anil-kumar-athletics` | Anil Kumar | Q2849964 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `anil-kumar` | `anil-kumar-1979` | Anil Kumar | Q4764655 | Same name + same sport as namesake(s); disambiguated by birth year 1979 (Wikidata P569) |
| `anil-kumar` | `anil-kumar-judo` | Anil Kumar | Q4764647 | Same name as namesake(s); disambiguated by sport (Judo) |
| `anwar-ali` | `anwar-ali-1984` | Anwar Ali | Q613182 | Same name + same sport as namesake(s); disambiguated by birth year 1984 (Wikidata P569) |
| `anwar-ali` | `anwar-ali-2000` | Anwar Ali | Q44749769 | Same name + same sport as namesake(s); disambiguated by birth year 2000 (Wikidata P569) |
| `arshdeep-singh` | `arshdeep-singh-cricket` | Arshdeep Singh | Q60734086 | Same name as namesake(s); disambiguated by sport (Cricket) |
| `arshdeep-singh` | `arshdeep-singh-hockey` | Arshdeep Singh | Q133092675 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `ashish-kumar` | `ashish-kumar-boxing` | Ashish Kumar | Q96372448 | Same name as namesake(s); disambiguated by sport (Boxing) |
| `ashish-kumar` | `ashish-kumar-gymnastics` | Ashish Kumar | Q4805149 | Same name as namesake(s); disambiguated by sport (Gymnastics) |
| `ashok-kumar` | `ashok-kumar-hockey` | Ashok Kumar | Q4805756 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `ashok-kumar` | `ashok-kumar-wrestling` | Ashok Kumar | Q20029502 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `bakshish-singh` | `bakshish-singh-hockey` | Bakshish Singh | Q4849560 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `bakshish-singh` | `bakshish-singh-wrestling` | Bakshish Singh | Q62063334 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `baldev-singh` | `baldev-singh-athletics` | Baldev Singh | Q48611633 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `baldev-singh` | `baldev-singh-basketball` | Baldev Singh | Q9164574 | Same name as namesake(s); disambiguated by sport (Basketball) |
| `baldev-singh` | `baldev-singh-hockey` | Baldev Singh | Q77205756 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `balwinder-singh` | `balwinder-singh-hockey` | Balwinder Singh | Q80629361 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `balwinder-singh` | `balwinder-singh-kabaddi` | Balwinder Singh | Q18124339 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `bandu-patil` | `bandu-patil-hockey` | Bandu Patil | Q4854725 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `bandu-patil` | `bandu-patil-wrestling` | Bandu Patil | Q21531068 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `bhim-singh` | `bhim-singh-athletics` | Bhim Singh | Q4901741 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `bhim-singh` | `bhim-singh-wrestling` | Bhim Singh | Q39070056 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `devi-singh` | `devi-singh-shooting` | Devi Singh | Q9206631 | Same name as namesake(s); disambiguated by sport (Shooting) |
| `devi-singh` | `devi-singh-wrestling` | Devi Singh | Q62062868 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `dharam-singh` | `dharam-singh-1937` | Dharam Singh | Q9206726 | Same name + same sport as namesake(s); disambiguated by birth year 1937 (Wikidata P569) |
| `dharam-singh` | `dharam-singh-1919` | Dharam Singh | Q1813116 | Same name + same sport as namesake(s); disambiguated by birth year 1919 (Wikidata P569) |
| `dinesh-kumar` | `dinesh-kumar-boxing` | Dinesh Kumar | Q1226319 | Same name as namesake(s); disambiguated by sport (Boxing) |
| `dinesh-kumar` | `dinesh-kumar-bowls` | Dinesh Kumar | Q65030726 | Same name as namesake(s); disambiguated by sport (Bowls) |
| `dinesh-kumar` | `dinesh-kumar-basketball` | Dinesh Kumar | Q97170413 | Same name as namesake(s); disambiguated by sport (Basketball) |
| `gurinder-singh` | `gurinder-singh-volleyball` | Gurinder Singh | Q18217354 | Same name as namesake(s); disambiguated by sport (Volleyball) |
| `gurinder-singh` | `gurinder-singh-hockey` | Gurinder Singh | Q48733954 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `gurmail-singh` | `gurmail-singh-1959` | Gurmail Singh | Q5620154 | Same name + same sport as namesake(s); disambiguated by birth year 1959 (Wikidata P569) |
| `gurmail-singh` | `gurmail-singh-1992` | Gurmail Singh | Q43380298 | Same name + same sport as namesake(s); disambiguated by birth year 1992 (Wikidata P569) |
| `gurmeet-singh` | `gurmeet-singh-athletics` | Gurmeet Singh | Q3120961 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `gurmeet-singh` | `gurmeet-singh-football` | Gurmeet Singh | Q104803217 | Same name as namesake(s); disambiguated by sport (Football) |
| `gurpreet-singh` | `gurpreet-singh-shooting` | Gurpreet Singh | Q5620259 | Same name as namesake(s); disambiguated by sport (Shooting) |
| `gurpreet-singh` | `gurpreet-singh-athletics` | Gurpreet Singh | Q107638236 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `gurpreet-singh` | `gurpreet-singh-kabaddi` | Gurpreet Singh | Q47542193 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `harbhajan-singh` | `harbhajan-singh-basketball` | Harbhajan Singh | Q11708624 | Same name as namesake(s); disambiguated by sport (Basketball) |
| `harbhajan-singh` | `harbhajan-singh-cricket` | Harbhajan Singh | Q9475 | Same name as namesake(s); disambiguated by sport (Cricket) |
| `hardeep-singh` | `hardeep-singh-wrestling` | Hardeep Singh | Q23664777 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `hardeep-singh` | `hardeep-singh-hockey` | Hardeep Singh | Q5655828 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `harpreet-singh` | `harpreet-singh-shooting` | Harpreet Singh | Q13122291 | Same name as namesake(s); disambiguated by sport (Shooting) |
| `harpreet-singh` | `harpreet-singh-boxing` | Harpreet Singh | Q5663649 | Same name as namesake(s); disambiguated by sport (Boxing) |
| `harpreet-singh` | `harpreet-singh-hockey` | Harpreet Singh | Q75255958 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `harvinder-singh` | `harvinder-singh-para-archery` | Harvinder Singh | Q108315808 | Same name as namesake(s); disambiguated by sport (Para Archery) |
| `harvinder-singh` | `harvinder-singh-cricket` | Harvinder Singh | Q3527867 | Same name as namesake(s); disambiguated by sport (Cricket) |
| `inder-singh` | `inder-singh-hockey` | Inder Singh | Q16015293 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `inder-singh` | `inder-singh-football` | Inder Singh | Q3150040 | Same name as namesake(s); disambiguated by sport (Football) |
| `jagdeep-singh` | `jagdeep-singh-basketball` | Jagdeep Singh | Q6122275 | Same name as namesake(s); disambiguated by sport (Basketball) |
| `jagdeep-singh` | `jagdeep-singh-kabaddi` | Jagdeep Singh | Q47541661 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `jagjit-singh` | `jagjit-singh-hockey` | Jagjit Singh | Q596230 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `jagjit-singh` | `jagjit-singh-rowing` | Jagjit Singh | Q6122653 | Same name as namesake(s); disambiguated by sport (Rowing) |
| `jitender-kumar` | `jitender-kumar-1977` | Jitender Kumar | Q2027588 | Same name + same sport as namesake(s); disambiguated by birth year 1977 (Wikidata P569) |
| `jitender-kumar` | `jitender-kumar-1988` | Jitender Kumar | Q3924879 | Same name + same sport as namesake(s); disambiguated by birth year 1988 (Wikidata P569) |
| `joginder-singh` | `joginder-singh-hockey` | Joginder Singh | Q6214805 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `joginder-singh` | `joginder-singh-athlete` | Joginder Singh | Q96384493 | Wikipedia article title 'Joginder Singh (athlete)'; roster sport field is blank |
| `jugraj-singh` | `jugraj-singh-1983` | Jugraj Singh | Q6304948 | Same name + same sport as namesake(s); disambiguated by birth year 1983 (Wikidata P569) |
| `jugraj-singh` | `jugraj-singh-athletics` | Jugraj Singh | Q47546129 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `jugraj-singh` | `jugraj-singh-1996` | Jugraj Singh | Q113018966 | Same name + same sport as namesake(s); disambiguated by birth year 1996 (Wikidata P569) |
| `jyoti` | `jyoti-wrestling` | Jyoti | Q17479602 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `jyoti` | `jyoti-hockey` | Jyoti | Q111914230 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `jyoti` | `jyoti-kabaddi` | Jyoti | Q122979149 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `kavita` | `kavita-1987` | Kavita | Q48618467 | Same name + same sport as namesake(s); disambiguated by birth year 1987 (Wikidata P569) |
| `kavita` | `kavita-1993` | Kavita | Q48618472 | Same name + same sport as namesake(s); disambiguated by birth year 1993 (Wikidata P569) |
| `keegan-pereira` | `keegan-pereira-hockey` | Keegan Pereira | Q24548880 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `keegan-pereira` | `keegan-pereira-football` | Keegan Pereira | Q6382710 | Same name as namesake(s); disambiguated by sport (Football) |
| `khushi-ram` | `khushi-ram-gymnastics` | Khushi Ram | Q11738876 | Same name as namesake(s); disambiguated by sport (Gymnastics) |
| `khushi-ram` | `khushi-ram-basketball` | Khushi Ram | Q6403195 | Same name as namesake(s); disambiguated by sport (Basketball) |
| `madan-lal` | `madan-lal-athletics` | Madan Lal | Q107862296 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `madan-lal` | `madan-lal-cricket` | Madan Lal | Q2767834 | Same name as namesake(s); disambiguated by sport (Cricket) |
| `mahabir-prasad` | `mahabir-prasad-football` | Mahabir Prasad | Q60685949 | Same name as namesake(s); disambiguated by sport (Football) |
| `mahabir-prasad` | `mahabir-prasad-athletics` | Mahabir Prasad | Q128765175 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `makhan-singh` | `makhan-singh-sprinter` | Makhan Singh | Q6739356 | Wikipedia article title 'Makhan Singh (sprinter)' (b. 1938); namesake is a discus thrower |
| `makhan-singh` | `makhan-singh-discus-thrower` | Makhan Singh | Q107802935 | Wikipedia article title 'Makhan Singh (discus thrower)'; no birth year on Wikidata |
| `mandeep-kaur` | `mandeep-kaur-athletics` | Mandeep Kaur | Q6747935 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `mandeep-kaur` | `mandeep-kaur-badminton` | Mandeep Kaur | Q124288666 | Same name as namesake(s); disambiguated by sport (Badminton) |
| `mandeep-singh` | `mandeep-singh-hockey` | Mandeep Singh | Q6747936 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `mandeep-singh` | `mandeep-singh-cricket` | Mandeep Singh | Q6747933 | Same name as namesake(s); disambiguated by sport (Cricket) |
| `maninder-singh` | `maninder-singh-cricket` | Maninder Singh | Q2767892 | Same name as namesake(s); disambiguated by sport (Cricket) |
| `maninder-singh` | `maninder-singh-hockey` | Maninder Singh | Q131860811 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `maninder-singh` | `maninder-singh-kabaddi` | Maninder Singh | Q43388494 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `manisha` | `manisha-kabaddi` | Manisha | Q48618477 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `manisha` | `manisha-wrestling` | Manisha | Q48869053 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `manjit-singh` | `manjit-singh-athletics` | Manjit Singh | Q56281610 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `manjit-singh` | `manjit-singh-football` | Manjit Singh | Q1890492 | Same name as namesake(s); disambiguated by sport (Football) |
| `manpreet-kaur` | `manpreet-kaur-football` | Manpreet Kaur | Q96742242 | Same name as namesake(s); disambiguated by sport (Football) |
| `manpreet-singh` | `manpreet-singh-hockey` | Manpreet Singh | Q15620976 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `manpreet-singh` | `manpreet-singh-boxing` | Manpreet Singh | Q6751499 | Same name as namesake(s); disambiguated by sport (Boxing) |
| `manvir-singh` | `manvir-singh-1995` | Manvir Singh | Q37322432 | Same name + same sport as namesake(s); disambiguated by birth year 1995 (Wikidata P569) |
| `manvir-singh` | `manvir-singh-2001` | Manvir Singh | Q80396734 | Same name + same sport as namesake(s); disambiguated by birth year 2001 (Wikidata P569) |
| `meena-kumari` | `meena-kumari-shooting` | Meena Kumari | Q6807587 | Same name as namesake(s); disambiguated by sport (Shooting) |
| `meena-kumari` | `meena-kumari-weightlifting` | Meena Kumari | Q17484215 | Same name as namesake(s); disambiguated by sport (Weightlifting) |
| `mehtab-singh` | `mehtab-singh-boxing` | Mehtab Singh | Q60048681 | Same name as namesake(s); disambiguated by sport (Boxing) |
| `mehtab-singh` | `mehtab-singh-football` | Mehtab Singh | Q65029433 | Same name as namesake(s); disambiguated by sport (Football) |
| `mohinder-lal` | `mohinder-lal-hockey` | Mohinder Lal | Q4352330 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `mohinder-lal` | `mohinder-lal-shooting` | Mohinder Lal | Q85786047 | Same name as namesake(s); disambiguated by sport (Shooting) |
| `mohinder-singh` | `mohinder-singh-athletics` | Mohinder Singh | Q16015631 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `mohinder-singh` | `mohinder-singh-hockey` | Mohinder Singh | Q85786049 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `mukesh-kumar` | `mukesh-kumar-hockey` | Mukesh Kumar | Q6933438 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `mukesh-kumar` | `mukesh-kumar-cricket` | Mukesh Kumar | Q21621750 | Same name as namesake(s); disambiguated by sport (Cricket) |
| `naveen-kumar` | `naveen-kumar-athletics` | Naveen Kumar | Q18379719 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `naveen-kumar` | `naveen-kumar-kabaddi` | Naveen Kumar | Q112061860 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `navjot-kaur` | `navjot-kaur-hockey` | Navjot Kaur | Q31441138 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `navjot-kaur` | `navjot-kaur-wrestling` | Navjot Kaur | Q17466295 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `paramjit-singh` | `paramjit-singh-athletics` | Paramjit Singh | Q7135267 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `paramjit-singh` | `paramjit-singh-basketball` | Paramjit Singh | Q7135268 | Same name as namesake(s); disambiguated by sport (Basketball) |
| `parminder-singh` | `parminder-singh-football` | Parminder Singh | Q107598777 | Same name as namesake(s); disambiguated by sport (Football) |
| `parminder-singh` | `parminder-singh-rowing` | Parminder Singh | Q107619055 | Same name as namesake(s); disambiguated by sport (Rowing) |
| `pranab-bardhan` | `pranab-bardhan-q56434942` | Pranab Bardhan | Q56434942 | No birth year, no English Wikipedia article; same name + same sport (Bridge) as Q109252785 — possible duplicate Wikidata item, kept separate, needs a human check |
| `pranab-bardhan` | `pranab-bardhan-bridge` | Pranab Bardhan | Q109252785 | Wikipedia article title 'Pranab Bardhan (bridge)'; roster sport field is blank |
| `praveen-kumar` | `praveen-kumar-2003` | Praveen Kumar | Q108392625 | Same name + same sport as namesake(s); disambiguated by birth year 2003 (Wikidata P569) |
| `praveen-kumar` | `praveen-kumar-badminton` | Praveen Kumar | Q27044133 | Same name as namesake(s); disambiguated by sport (Badminton) |
| `praveen-kumar` | `praveen-kumar-1992` | Praveen Kumar | Q130279715 | Same name + same sport as namesake(s); disambiguated by birth year 1992 (Wikidata P569) |
| `praveen-kumar` | `praveen-kumar-cricket` | Praveen Kumar | Q3519988 | Same name as namesake(s); disambiguated by sport (Cricket) |
| `r-p-singh` | `r-p-singh-1985` | R. P. Singh | Q3595504 | Same name + same sport as namesake(s); disambiguated by birth year 1985 (Wikidata P569) |
| `r-p-singh` | `r-p-singh-1965` | R. P. Singh | Q7273905 | Same name + same sport as namesake(s); disambiguated by birth year 1965 (Wikidata P569) |
| `raj-kumar` | `raj-kumar-badminton` | Raj Kumar | Q89416496 | Same name as namesake(s); disambiguated by sport (Badminton) |
| `raj-kumar` | `raj-kumar-athletics` | Raj Kumar | Q7285316 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `rajinder-singh` | `rajinder-singh-wrestling` | Rajinder Singh | Q7286161 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `rajinder-singh` | `rajinder-singh-1958` | Rajinder Singh | Q7286164 | Same name + same sport as namesake(s); disambiguated by birth year 1958 (Wikidata P569) |
| `rajinder-singh` | `rajinder-singh-2002` | Rajinder Singh | Q131850549 | Same name + same sport as namesake(s); disambiguated by birth year 2002 (Wikidata P569) |
| `rajinder-singh` | `rajinder-singh-patiala` | Rajinder Singh | Q487443 | Wikipedia article title 'Rajinder Singh of Patiala' — Maharaja of Patiala (1872-1900), NOT a hockey player; roster row appears wrongly merged as a senior hockey player — FLAG, do not build a profile from this row until verified |
| `rajwinder-kaur` | `rajwinder-kaur-athletics` | Rajwinder Kaur | Q7286497 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `rajwinder-kaur` | `rajwinder-kaur-1984` | Rajwinder Kaur | Q7286498 | Same name + same sport as namesake(s); disambiguated by birth year 1984 (Wikidata P569) |
| `rajwinder-kaur` | `rajwinder-kaur-judo` | Rajwinder Kaur | Q17466297 | Same name as namesake(s); disambiguated by sport (Judo) |
| `rajwinder-kaur` | `rajwinder-kaur-1998` | Rajwinder Kaur | Q112685042 | Same name + same sport as namesake(s); disambiguated by birth year 1998 (Wikidata P569) |
| `rakesh-kumar` | `rakesh-kumar-archery` | Rakesh Kumar | Q108782232 | Same name as namesake(s); disambiguated by sport (Archery) |
| `rakesh-kumar` | `rakesh-kumar-kabaddi` | Rakesh Kumar | Q16935077 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `rakesh-kumar` | `rakesh-kumar-equestrian` | Rakesh Kumar | Q141597135 | Same name as namesake(s); disambiguated by sport (Equestrian) |
| `rakesh-kumar` | `rakesh-kumar-para-athlete` | Rakesh Kumar | Q142102032 | Wikipedia article title 'Rakesh Kumar (para-athlete)'; roster sport field is blank |
| `ramandeep-singh` | `ramandeep-singh-1971` | Ramandeep Singh | Q7288950 | Same name + same sport as namesake(s); disambiguated by birth year 1971 (Wikidata P569) |
| `ramandeep-singh` | `ramandeep-singh-1993` | Ramandeep Singh | Q26059314 | Same name + same sport as namesake(s); disambiguated by birth year 1993 (Wikidata P569) |
| `ramandeep-singh` | `ramandeep-singh-cricket` | Ramandeep Singh | Q28549277 | Same name as namesake(s); disambiguated by sport (Cricket) |
| `ramesh-kumar` | `ramesh-kumar-wrestling` | Ramesh Kumar | Q3418461 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `ramesh-kumar` | `ramesh-kumar-kabaddi` | Ramesh Kumar | Q28543110 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `randhir-singh` | `randhir-singh-shooting` | Randhir Singh | Q7291681 | Same name as namesake(s); disambiguated by sport (Shooting) |
| `randhir-singh` | `randhir-singh-cricket` | Randhir Singh | Q7291682 | Same name as namesake(s); disambiguated by sport (Cricket) |
| `ranjit-singh` | `ranjit-singh-race-walker` | Ranjit Singh | Q44751992 | Wikipedia article title 'Ranjit Singh (race walker)' (b. 1957) |
| `ranjit-singh` | `ranjit-singh-runner` | Ranjit Singh | Q128765125 | Wikipedia article title 'Ranjit Singh (runner)'; no birth year on Wikidata |
| `ranjit-singh` | `ranjit-singh-volleyball` | Ranjit Singh | Q28151875 | Same name as namesake(s); disambiguated by sport (Volleyball) |
| `ravi-kumar` | `ravi-kumar-shooting` | Ravi Kumar | Q18217536 | Same name as namesake(s); disambiguated by sport (Shooting) |
| `ravi-kumar` | `ravi-kumar-football` | Ravi Kumar | Q7296642 | Same name as namesake(s); disambiguated by sport (Football) |
| `ritu-rani` | `ritu-rani-hockey` | Ritu Rani | Q18637900 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `ritu-rani` | `ritu-rani-football` | Ritu Rani | Q98086515 | Same name as namesake(s); disambiguated by sport (Football) |
| `robin-singh` | `robin-singh-football` | Robin Singh | Q7352786 | Same name as namesake(s); disambiguated by sport (Football) |
| `robin-singh` | `robin-singh-1963` | Robin Singh | Q3520910 | Same name + same sport as namesake(s); disambiguated by birth year 1963 (Wikidata P569) |
| `robin-singh` | `robin-singh-1970` | Robin Singh | Q3527347 | Same name + same sport as namesake(s); disambiguated by birth year 1970 (Wikidata P569) |
| `rohit-kumar` | `rohit-kumar-rowing` | Rohit Kumar | Q56251914 | Same name as namesake(s); disambiguated by sport (Rowing) |
| `rohit-kumar` | `rohit-kumar-athletics` | Rohit Kumar | Q130199709 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `rohit-kumar` | `rohit-kumar-swimmer` | Rohit Kumar | Q142102414 | Wikipedia article title 'Rohit Kumar (swimmer)'; roster sport field is blank |
| `rohit-kumar` | `rohit-kumar-football` | Rohit Kumar | Q28325137 | Same name as namesake(s); disambiguated by sport (Football) |
| `sandeep-kumar` | `sandeep-kumar-rowing` | Sandeep Kumar | Q7416074 | Same name as namesake(s); disambiguated by sport (Rowing) |
| `sandeep-kumar` | `sandeep-kumar-wrestling` | Sandeep Kumar | Q7416073 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `sandeep-kumar` | `sandeep-kumar-athletics` | Sandeep Kumar | Q21066426 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `sandeep-kumar` | `sandeep-kumar-archery` | Sandeep Kumar | Q18325788 | Same name as namesake(s); disambiguated by sport (Archery) |
| `sandeep-kumar` | `sandeep-kumar-weightlifting` | Sandeep Kumar | Q85799509 | Same name as namesake(s); disambiguated by sport (Weightlifting) |
| `sandeep-singh` | `sandeep-singh-hockey` | Sandeep Singh | Q7416087 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `sandeep-singh` | `sandeep-singh-shooting` | Sandeep Singh | Q127040206 | Same name as namesake(s); disambiguated by sport (Shooting) |
| `shibhnath-sarkar` | `shibhnath-sarkar-q56434946` | Shibhnath Sarkar | Q56434946 | No birth year, no English Wikipedia article; same name + same sport (Bridge) as Q109282525 — possible duplicate Wikidata item, kept separate, needs a human check |
| `sohan-singh` | `sohan-singh-athletics` | Sohan Singh | Q17266729 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `sohan-singh` | `sohan-singh-diving` | Sohan Singh | Q96405922 | Same name as namesake(s); disambiguated by sport (Diving) |
| `sukhjeet-singh` | `sukhjeet-singh-hockey` | Sukhjeet Singh | Q113016425 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `sukhjeet-singh` | `sukhjeet-singh-rowing` | Sukhjeet Singh | Q9347962 | Same name as namesake(s); disambiguated by sport (Rowing) |
| `sukhwinder-singh` | `sukhwinder-singh-1949` | Sukhwinder Singh | Q7635840 | Same name + same sport as namesake(s); disambiguated by birth year 1949 (Wikidata P569) |
| `sukhwinder-singh` | `sukhwinder-singh-1983` | Sukhwinder Singh | Q16222469 | Same name + same sport as namesake(s); disambiguated by birth year 1983 (Wikidata P569) |
| `sumit-sangwan` | `sumit-sangwan-boxing` | Sumit Sangwan | Q2029586 | Same name as namesake(s); disambiguated by sport (Boxing) |
| `sumit-sangwan` | `sumit-sangwan-kabaddi` | Sumit Sangwan | Q141551431 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `sunil-kumar` | `sunil-kumar-kabaddi` | Sunil Kumar | Q123144109 | Same name as namesake(s); disambiguated by sport (Kabaddi) |
| `sunil-kumar` | `sunil-kumar-wrestling` | Sunil Kumar | Q65167872 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `syed-ali` | `syed-ali-1942` | Syed Ali | Q2091561 | Same name + same sport as namesake(s); disambiguated by birth year 1942 (Wikidata P569) |
| `syed-ali` | `syed-ali-1956` | Syed Ali | Q85804594 | Same name + same sport as namesake(s); disambiguated by birth year 1956 (Wikidata P569) |
| `vijay-kumar` | `vijay-kumar-para-athletics` | Vijay Kumar | Q121436768 | Same name as namesake(s); disambiguated by sport (Para Athletics) |
| `vinod-kumar` | `vinod-kumar-wrestling` | Vinod Kumar | Q21531067 | Same name as namesake(s); disambiguated by sport (Wrestling) |
| `vinod-kumar` | `vinod-kumar-athletics` | Vinod Kumar | Q108317733 | Same name as namesake(s); disambiguated by sport (Athletics) |
| `vivek-singh` | `vivek-singh-shooting` | Vivek Singh | Q7937600 | Same name as namesake(s); disambiguated by sport (Shooting) |
| `vivek-singh` | `vivek-singh-hockey` | Vivek Singh | Q71039857 | Same name as namesake(s); disambiguated by sport (Hockey) |
| `ankush` | `ankush-kabaddi` | Ankush | Q124759072 | SITE-URL COLLISION — roster slug collided with an existing site /athletes/ankush profile page belonging to a different, unmatched site athlete; roster row disambiguated by sport (Kabaddi). The two Ankushes were NOT merged: the roster build could not prove they are the same person. |

## Unchanged slugs in duplicate groups (3)

| Slug | Name | Wikidata ID | Reason |
|---|---|---|---|
| `manpreet-kaur` | Manpreet Kaur | Q6751496 | UNCHANGED — on-site athlete; existing site slug preserved |
| `shibhnath-sarkar` | Shibhnath Sarkar | Q109282525 | KEEPS BASE SLUG (sole exception) — no birth year, roster sport blank, Wikipedia article title 'Shibhnath Sarkar' has no parenthetical to build a suffix from; this is the row with an English Wikipedia article, the article-less namesake takes the QID suffix |
| `vijay-kumar` | Vijay Kumar | Q654460 | UNCHANGED — on-site athlete; existing site slug preserved |


## v1.4.124 corrections (26 Nov 2026) — slug effects

The batch-1 table above describes the file as built (3,618 rows). The v1.4.124
data corrections (main-agent calls, evidence in the roster README §v1.4.124)
changed the slug picture as follows. The patch file is now 3,617 rows with
3,617 unique slugs.

- **Maharaja REMOVED.** `rajinder-singh-patiala` (Q487443) is gone — out of
  scope, died 1900, never represented India. `rajinder-singh-1958` (Q7286164,
  1980 Olympic hockey gold) stays.
- **Ankush Panghal MERGED onto the site slug.** The batch-1 "SITE-URL
  COLLISION" note above is superseded: the roster's Ankush Panghal
  (Q140916868) was PROVEN to be the site's boxer at `/athletes/ankush` (AG
  2026 80kg gold, beat Kim Min-seong 4-0; the site's own MEDALLISTS_RAW has
  `ANKUSH|M|I|Boxing|Men's 80kg|1,0,0`). Canonical slug is now `ankush`
  (was `ankush-panghal`); `ankush-panghal` no longer exists as a slug and
  redirects to `ankush` at the route level. The kabaddi senior stays
  `ankush-kabaddi` (Q124759072) — still a separate person.
- **Bridge pair: clean slugs APPLIED after dedup.** The rename was briefly on
  hold because stub rows Q109252785/Q109282525 (duplicate Wikidata items for
  the same two men) held the clean slugs. Aman decided (26 Nov 04:15 SGT) to
  drop the stubs; the verified pair now hold `pranab-bardhan` (Q56434942) and
  `shibhnath-sarkar` (Q56434946). The old QID-suffixed slugs no longer exist.
  Their medals/status ARE corrected (verified 1/0/0, Jakarta 2018 pairs gold).
- **Vipraj Nigam now verified 1/0/0.** The "QID row — RESOLVED" section above
  says the medal count was unverified; the v1.4.124 corrections verified it
  (AG 2026 men's cricket gold, India beat Pakistan by 19 runs, final 3 Oct
  2026; in the squad as replacement for injured Varun Chakravarthy).
  `medals_source` = "Aichi-Nagoya 2026 men's cricket gold".
- **Updated totals:** 3,615 unique slugs (3,618 at build; −1 Maharaja, −2
  bridge stubs); MERGED_ATHLETES 3,635 (3,615 roster + 20 site-only).
