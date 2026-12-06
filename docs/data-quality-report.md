# Data Quality Report — Events Directory (v1.4.141, 28 Nov 2026; updated v1.4.146, 30 Nov 2026)

Measured from `server/data/verified-events-2026.json` (479 rows) +
`verified-events-2027.json` (87 rows) = **566 rows**, after the v1.4.141
normalisation and the v1.4.146 federation fold (+177 events, v-390..v-566).
Re-measure with the suite (`tests/unit/v1-4-141.test.ts`)
and the admin dashboard (`/api/admin/data-quality`) — this file is the
research backlog, not the live picture.

## Headline

- Enum violations: **0** (all values are in the canonical vocabulary —
  see `docs/events-vocabulary.md`).
- Verification: **278 CROSS-VERIFIED / 288 CONFIRMED**. The rubric is
  "two independent sources AND an official URL"; 163 rows were
  downgraded honestly in v1.4.141 (148 no official URL, 3 only 1 source,
  12 both). The v1.4.146 fold adds 85 CROSS-VERIFIED / 92 CONFIRMED
  under the same rubric. No source or URL was invented.
- Coordinates: **267 / 566 have lat/lng** (21 venue + 246 city-enriched);
  **299 / 566 have none** (see the gap list below).
- `last_verified_at` range: 2026-11-07 to 2026-11-30 (none null).

## Field coverage (published vs not published)

| Field | Published | Not published |
|---|---|---|
| organiser | 563 | 3 |
| venue | 363 | 203 |
| official_event_url | 381 | 185 |
| price_or_registration_fee | 84 | 482 |
| registration_url | 50 | 516 |
| registration_deadline | 62 | 504 |
| venue_address | 41 | 525 |
| expected_participants | 33 | 533 |

Source URLs: 445 rows have 2+ sources; 121 rows have exactly 1 source
(none has zero).

## Coordinate gaps — 299 rows without coordinates

### By kind

- **273 rows** have a published city that is not in `CITY_COORDS`
  (25 cities). These need their city centre geocoded (Wikipedia /
  OpenStreetMap) and added to `CITY_COORDS` — never invented.
- **26 rows** have no published city at all (multi-city leagues,
  multi-country tournaments, or a venue/city not yet published).
  These need research before they can be plotted; they are counted in
  the map's "not shown on the map" note.

### Cities without coordinates (162 distinct, by event count)

The research backlog, in order — the per-city list below is the
v1.4.141 backlog (125 cities); the v1.4.146 fold adds 37 more cities
to it, not yet re-ranked into this list.

New Delhi: 18 · Chennai: 16 · Jaipur: 6 · Mohali: 5 · Gurugram: 4 ·
Indore: 4 · Kurukshetra: 4 · Mangaluru: 4 · Meerut: 4 · Puducherry: 4 ·
Rohtak: 4 · Astana: 3 · Chhatrapati Sambhajinagar: 3 · Coimbatore: 3 ·
Dehradun: 3 · Jalandhar: 3 · Raipur: 3 · Visakhapatnam: 3 ·
Amravati: 2 · Beijing: 2 · Daegu: 2 · Gulmarg: 2 · Imphal: 2 ·
Jhansi: 2 · Kanpur: 2 · Malappuram: 2 · Margao: 2 · Modinagar: 2 ·
Nagpur: 2 · Rajgir: 2 · Vijayawada: 2 · Agartala: 1 · Aizawl: 1 ·
Aligarh: 1 · Amalapuram: 1 · Amman: 1 · Anantapur: 1 · Andrott: 1 ·
Auroville: 1 · Bahadurgarh: 1 · Balasore: 1 · Bareilly: 1 ·
Bazpur: 1 · Bhiwani: 1 · Bilaspur: 1 · Bokaro Steel City: 1 ·
Brașov: 1 · Budapest: 1 · Cairo: 1 · Chengdu: 1 · Chidambaram: 1 ·
Chintamani: 1 · Delhi: 1 · Dhakuakhana: 1 · Dharamshala: 1 ·
Dibrugarh: 1 · Dindigul: 1 · Diu: 1 · Gonda: 1 · Greater Noida: 1 ·
Guntur: 1 · Hisar: 1 · Hosur: 1 · Itanagar: 1 · Jaisalmer: 1 ·
Jammu: 1 · Kalaburagi: 1 · Kazipet: 1 · Kisama: 1 · Kochi: 1 ·
Kodagu: 1 · Kodakara: 1 · Kota: 1 · Kottayam: 1 · Las Vegas: 1 ·
Leh: 1 · Little Andaman: 1 · London: 1 · Mandi Gobindgarh: 1 ·
Mandya: 1 · Manipal: 1 · Medellín: 1 · Mirik: 1 · Mississauga: 1 ·
Mokokchung: 1 · Montpellier: 1 · Moodbidri: 1 · Morjim: 1 ·
Munnar: 1 · Muzaffarnagar: 1 · Mysuru: 1 · Nainital: 1 · Nashik: 1 ·
Navi Mumbai: 1 · Noida: 1 · Novi Sad: 1 · Ozar: 1 · Palwal: 1 ·
Patiala: 1 · Patna: 1 · Phagwara: 1 · Pimpri Chinchwad: 1 ·
Poreč: 1 · Qingdao: 1 · Rajkot: 1 · Rajpura: 1 · Ramanagara: 1 ·
Rishikesh: 1 · Rourkela: 1 · Rudrapur: 1 · Sambalpur: 1 · Sangli: 1 ·
Shimla: 1 · Silchar: 1 · Solang: 1 · Sri Vijaya Puram (Port Blair): 1 ·
Srinagar: 1 · Srirangapatna: 1 · Tashkent: 1 · Tawang: 1 ·
Tiruchirappalli: 1 · Udupi: 1 · Vasco da Gama: 1 · Xiamen: 1 ·
Yerevan: 1

### Events with no published city (21)

| ID | Event | State / country |
|---|---|---|
| v-001 | Ranji Trophy 2025-26 | — / India |
| v-067 | Indian Super League 2025-26 | — / India |
| v-083 | Indian Football League 2025-26 (I-League) | — / India |
| v-298 | 48th HFI Junior Boys' National Handball Championship 2026 | Meghalaya / India |
| v-336 | IHAI U20 Boys League & Selection Trials - Final 20 | — / India |
| v-338 | Hero Hockey India League 2027 | — / India |
| v-339 | IHAI Men's League & Selection Trials - Final 20 | — / India |
| v-344 | ICC U19 Women's T20 World Cup 2027 | — / Bangladesh, Nepal |
| v-346 | FIH Hockey Pro League 2026-27 - India leg | — / India |
| v-347 | 39th National Games 2027 | Meghalaya / India |
| v-351 | South Asian Games 2027 (XIV) | — / Pakistan |
| v-358 | IHAI Women's League & Selection Trials - Final 20 | — / India |
| v-362 | FIFA Women's World Cup 2027 | — / Brazil |
| v-365 | Archery World Cup Final 2027 | — / TBC |
| v-366 | FISU Summer World University Games 2027 | Chungcheong / South Korea |
| v-372 | FIFA U-20 World Cup 2027 | — / Azerbaijan, Uzbekistan |
| v-377 | ICC Men's Cricket World Cup 2027 | — / South Africa, Zimbabwe, Namibia |
| v-382 | Commonwealth Youth Games 2027 | — / Malta |
| v-385 | FIFA U-17 World Cup 2027 | — / Qatar |
| v-386 | FIFA U-17 Women's World Cup 2027 | — / Morocco |
| v-388 | Khelo India Winter Games 2027 | — / India |

Most of these are multi-city leagues or multi-country tournaments —
they have no single city to plot, and that is honest, not a data gap.
The map counts them in its "not shown on the map" note.

## What changed in v1.4.141 (for the record)

- Enums normalised to the canonical vocabulary (date_precision 191
  rows, date_status 312, event_status 389, para_sport 123,
  data_completeness 266, gender 34, event_type 64, sport_category 29,
  recurring_event 311).
- Verification re-tag: 163 rows CROSS-VERIFIED → CONFIRMED.
- Coordinates: 133 rows enriched from CITY_COORDS (city-level,
  `coordinate_source` "city"); 21 rows keep verified venue
  coordinates (`coordinate_source` "venue"); 235 rows remain without.
- The shipped data.db now holds the imported 389 verified rows plus
  the 68 legacy seed rows (457 rows) — see PATCH_NOTES §141.4.

## What changed in v1.4.146 (for the record)

- Federation fold: +177 verified events (v-390..v-566; 146 into the
  2026 file, 31 into the 2027 file), taking the directory to 566 rows
  (278 CROSS-VERIFIED / 288 CONFIRMED). 4 new sports join the
  vocabulary (Soft Tennis, Roll Ball, Korfball, Wheelchair Rugby);
  categories stay at 41. State championships go from 0 to 67.
- Coordinates: 113 fold rows carry city-centre coordinates
  (`coordinate_source` "city"); 64 fold rows have none. Totals now
  21 venue + 246 city = 267 with coordinates, 299 without.
- The shipped data.db now holds the imported 566 verified rows plus
  the 68 legacy seed rows (634 rows) — see PATCH_NOTES §146.
