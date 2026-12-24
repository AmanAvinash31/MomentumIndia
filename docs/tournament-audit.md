# The Momentum India · tournament and search audit

22 December 2026 · Production `7e238752` → `6c36d563`

The sitemap retained exactly 1,030 distinct paths. Each returned HTTP 200 with a matching canonical, indexable HTML and HTTP robots directives, title, meta description and H1. No filter permutations entered the sitemap. The same 401 athlete profiles remained, including all six named flagship profiles. Khelo India Youth Games, Winter Games and Beach Games 2027 remained indexable.

## Coverage

The indexable columns include additional routes found in server-rendered links, route definitions, roster metadata and the event directory. They measure eligibility from the HTTP response. Actual Google indexing requires Search Console. Affected sources had at least one internal path returning a redirect or 404.

| Section | Sitemap before | Sitemap after | Indexable before | Indexable after | Affected sources before | After |
|---|---:|---:|---:|---:|---:|---:|
| core | 18 | 18 | 38 | 38 | 2 | 0 |
| games | 4 | 4 | 4 | 4 | 0 | 0 |
| news | 380 | 380 | 380 | 380 | 0 | 0 |
| sports | 17 | 17 | 17 | 17 | 9 | 0 |
| local-events | 21 | 21 | 21 | 21 | 2 | 0 |
| events | 189 | 189 | 427 | 403 | 71 | 0 |
| athletes | 401 | 401 | 424 | 424 | 120 | 0 |
| Total | 1030 | 1030 | 1311 | 1287 | 204 | 0 |

## Checks and interpretation

- Inspected SSR text excluding navigation, links, scripts, styles and footers. Short pages were reviewed in context. A schedule, results table, profile record or useful directory can carry information in its links and data.
- Compared exact titles, descriptions and canonicals. Two pairs of duplicate calendars had identical titles, descriptions and event sets. The city copies now use noindex while those sets coincide. No exact duplicates remained among indexable responses.
- Parsed JSON-LD, checked types, required fields for common event, article and person records, and breadcrumb positions. No parse or checked field failures. Searched for error and empty-state strings, including “Page not found”. No matches. These are automated checks of rendered responses, with no external rich-result certification.
- Checked same-origin server-rendered anchor paths, collapsing query variants and fragments for HTTP destination checks. The sitemap linked to 19 missing and five redirected paths across 132 source pages. The wider audit found 51 more missing athlete hubs. Old unsupported paths can still return 404 when requested directly. Source pages now use working destinations.
- Verified filtered KIYG deep links separately. Back navigation, chip removal, event selection and the Athletics return link passed in Chromium at 390 px. Filtered requests canonicalize to the clean tournament URL. Demonstrations have no medals.
- No changes to the athlete eligibility rule, source pollers or venue records. Exact full name and sport must identify one roster profile. Ambiguous names keep their result context. At verification 940 results had no unique profile match.

## Implementation notes

The edition descriptor in `shared/tournament.ts` supplies the route, event hubs, aliases and demonstration sports. Migration 0015 publishes the KIYG event rows into `worker_snapshots` at completion of the existing D1 sync. Additional tournaments need an edition descriptor, an edition-specific projection and an API route returning the shared result shape. The explorer reuses the same filtering and URL logic. The client rechecks results every five minutes while open. Source refresh follows the existing Worker schedule.


## Duplicate city calendars set to noindex (2)

- `/events/city/chandigarh`
- `/events/city/puducherry`

## Single-event directories set to noindex (22)

- `/events/sport/aquatics`
- `/events/sport/arm-wrestling`
- `/events/sport/canoeing-and-kayak`
- `/events/sport/canoeing-and-kayaking`
- `/events/sport/gatka`
- `/events/sport/gilli-danda`
- `/events/sport/indigenous-games`
- `/events/sport/ju-jitsu`
- `/events/sport/korfball`
- `/events/sport/mallakhamb`
- `/events/sport/muaythai`
- `/events/sport/para-sports`
- `/events/sport/pickleball`
- `/events/sport/sepak-takraw`
- `/events/sport/sport-climbing`
- `/events/sport/surfing`
- `/events/sport/tug-of-war`
- `/events/sport/water-polo`
- `/events/sport/wheelchair-rugby`
- `/events/sport/windsurfing`
- `/events/sport/woodball`
- `/events/sport/yogasana`

## Added server-rendered facts

The counts below exclude links. Changes include state standings, current competitions, editorial scope, Games results, athlete career results and sport totals.

| Path | Before | After |
|---|---:|---:|
| `/about` | 30 | 78 |
| `/athletes/aashima-ahlawat` | 37 | 47 |
| `/athletes/abhay-singh` | 63 | 103 |
| `/athletes/abhinav-bindra` | 145 | 203 |
| `/athletes/abinaya-rajarajan` | 37 | 47 |
| `/athletes/aditi-ashok` | 43 | 61 |
| `/athletes/aishwary-pratap-singh-tomar` | 114 | 177 |
| `/athletes/akash-yumnam` | 44 | 63 |
| `/athletes/aman` | 35 | 45 |
| `/athletes/aman-sehrawat` | 56 | 86 |
| `/athletes/anahat-singh` | 61 | 101 |
| `/athletes/anant-jeet-singh-naruka` | 65 | 105 |
| `/athletes/ancy-sojan-edappilly` | 47 | 67 |
| `/athletes/animesh-kujur` | 37 | 47 |
| `/athletes/ankita-bhakat` | 47 | 67 |
| `/athletes/ankush` | 44 | 63 |
| `/athletes/antim` | 58 | 97 |
| `/athletes/arun` | 34 | 43 |
| `/athletes/ashi-chouksey` | 70 | 119 |
| `/athletes/bajrang-punia` | 125 | 174 |
| `/athletes/baranica-elangovan` | 37 | 47 |
| `/athletes/bhavtegh-singh-gill` | 38 | 47 |
| `/athletes/bobby-kumar` | 36 | 45 |
| `/athletes/chikitha-taniparthi` | 46 | 68 |
| `/athletes/deepak-punia` | 66 | 106 |
| `/athletes/dharmveer-choudhary` | 37 | 47 |
| `/athletes/dhiraj-bommadevara` | 54 | 86 |
| `/athletes/diksha-dagar` | 36 | 45 |
| `/athletes/diya-parag-chitale` | 39 | 48 |
| `/athletes/elavenil-valarivan` | 105 | 167 |
| `/athletes/esha-singh` | 118 | 174 |
| `/athletes/gagan-narang` | 148 | 204 |
| `/athletes/ganesh-mani-ratnam-thirumuru` | 54 | 78 |
| `/athletes/gulveer-singh` | 80 | 133 |
| `/athletes/gurindervir-singh` | 37 | 47 |
| `/athletes/harita-bhadra` | 45 | 66 |
| `/athletes/harshita-tomar` | 43 | 61 |
| `/athletes/himanshu-dhillon` | 51 | 78 |
| `/athletes/jay-kumar` | 53 | 80 |
| `/athletes/jay-meena` | 37 | 46 |
| `/athletes/joshana-chinappa` | 92 | 139 |
| `/athletes/jyothi-surekha-vennam` | 120 | 169 |
| `/athletes/kamaljeet` | 47 | 70 |
| `/athletes/kapil-pokhariya` | 36 | 45 |
| `/athletes/karnam-malleswari` | 60 | 104 |
| `/athletes/kd-jadhav` | 35 | 44 |
| `/athletes/kiran` | 50 | 76 |
| `/athletes/kirti-sharma` | 37 | 47 |
| `/athletes/kumkum-anil-mohod` | 59 | 93 |
| `/athletes/kushal-dalal` | 37 | 47 |
| `/athletes/kynan-darius-chenai` | 55 | 84 |
| `/athletes/leander-paes` | 73 | 118 |
| `/athletes/lokhon-singh-elangbam` | 38 | 47 |
| `/athletes/lovlina-borgohain` | 112 | 158 |
| `/athletes/maheshwari-chauhan` | 36 | 45 |
| `/athletes/mairaj-ahmad-khan` | 38 | 47 |
| `/athletes/malemnganba-singh-sorokhaibam` | 46 | 65 |
| `/athletes/manisha-keer` | 45 | 65 |
| `/athletes/manpreet-kaur` | 37 | 47 |
| `/athletes/manu-bhaker` | 125 | 181 |
| `/athletes/manu-francis` | 36 | 45 |
| `/athletes/manu-thekkinalil-saji` | 55 | 82 |
| `/athletes/manush-utpalbhai-shah` | 39 | 48 |
| `/athletes/mary-kom` | 116 | 163 |
| `/athletes/milkha-singh` | 116 | 144 |
| `/athletes/mirabai-chanu` | 132 | 180 |
| `/athletes/naorem-roshibina-devi` | 63 | 102 |
| `/athletes/narender` | 46 | 65 |
| `/athletes/neeraj-chauhan` | 50 | 74 |
| `/athletes/neeraj-chopra` | 113 | 162 |
| `/athletes/neeru-dhanda` | 94 | 127 |
| `/athletes/nethra-kumanan` | 36 | 45 |
| `/athletes/niraj-kumar` | 83 | 147 |
| `/athletes/nitesh` | 35 | 45 |
| `/athletes/norman-pritchard` | 40 | 57 |
| `/athletes/p-t-usha` | 123 | 170 |
| `/athletes/parinaaz-dhaliwal` | 45 | 66 |
| `/athletes/parth-rakesh-mane` | 41 | 53 |
| `/athletes/parul-chaudhary` | 81 | 123 |
| `/athletes/parveen` | 44 | 64 |
| `/athletes/pincky-balhara` | 45 | 63 |
| `/athletes/pooja` | 35 | 45 |
| `/athletes/poovamma-raju-machettira` | 77 | 133 |
| `/athletes/prachi` | 57 | 90 |
| `/athletes/pranavi-sharath-urs` | 52 | 76 |
| `/athletes/prince-kurisinkal-noble` | 38 | 47 |
| `/athletes/prithika-pradeep` | 37 | 47 |
| `/athletes/priya` | 46 | 65 |
| `/athletes/pv-sindhu` | 131 | 175 |
| `/athletes/raiza-dhillon` | 36 | 45 |
| `/athletes/rajesh-ramesh` | 56 | 86 |
| `/athletes/rajyavardhan-singh-rathore` | 84 | 135 |
| `/athletes/ram-kumar-sharma` | 38 | 47 |
| `/athletes/ravi-kumar-dahiya` | 58 | 87 |
| `/athletes/rohit-yadav` | 37 | 47 |
| `/athletes/rudrankksh-balasaheb-patil` | 86 | 150 |
| `/athletes/sahil-rajesh-jadhav` | 48 | 70 |
| `/athletes/saina-nehwal` | 101 | 146 |
| `/athletes/sakshi-malik` | 65 | 104 |
| `/athletes/salman-khan` | 37 | 47 |
| `/athletes/sarvesh-anil-kushare` | 49 | 69 |
| `/athletes/satnam-singh` | 45 | 65 |
| `/athletes/sawan-barwal` | 36 | 45 |
| `/athletes/seema` | 34 | 43 |
| `/athletes/shafali-verma` | 71 | 98 |
| `/athletes/shameena-riaz` | 36 | 45 |
| `/athletes/shital-verma` | 36 | 45 |
| `/athletes/sneha-sathyanarayana-shanuvalli` | 39 | 49 |
| `/athletes/sonam-uttam-maskar` | 47 | 68 |
| `/athletes/sreeshankar` | 61 | 101 |
| `/athletes/suchika-tariyal` | 57 | 67 |
| `/athletes/sujeet` | 35 | 45 |
| `/athletes/sunil-kumar` | 45 | 65 |
| `/athletes/suraj-kumar-chand` | 38 | 47 |
| `/athletes/suruchi` | 57 | 93 |
| `/athletes/sushil-kumar` | 89 | 138 |
| `/athletes/swapnil-kusale` | 62 | 99 |
| `/athletes/tajinderpal-singh-toor` | 57 | 87 |
| `/athletes/tanvi-khanna` | 52 | 79 |
| `/athletes/tejaswin-shankar` | 62 | 99 |
| `/athletes/tilottama-sen` | 50 | 74 |
| `/athletes/veer-manish-chotrani` | 38 | 47 |
| `/athletes/velavan-senthilkumar` | 44 | 64 |
| `/athletes/vidarsa-kochalumkal-vinod` | 50 | 74 |
| `/athletes/vijay-kumar` | 155 | 215 |
| `/athletes/vijender-singh` | 84 | 129 |
| `/athletes/vishal-thennarasu-kayalvizhi` | 55 | 82 |
| `/athletes/vithya-ramraj` | 86 | 145 |
| `/athletes/yashdeep-sanjay-bhoge` | 39 | 49 |
| `/athletes/yashvir-singh` | 49 | 69 |
| `/athletes/yogeshwar-dutt` | 73 | 122 |
| `/games/ahmedabad-2030` | 21 | 167 |
| `/games/asian-games/aichi-nagoya-2026` | 24 | 154 |
| `/games/commonwealth-games/glasgow-2026` | 24 | 142 |
| `/match-centre` | 24 | 44 |
| `/sports/athletics` | 40 | 68 |
| `/sports/badminton` | 37 | 65 |
| `/sports/cycling` | 22 | 50 |
| `/sports/football` | 22 | 50 |
| `/sports/hockey` | 40 | 68 |
| `/sports/judo` | 40 | 68 |
| `/sports/kabaddi` | 37 | 65 |
| `/sports/shooting` | 39 | 67 |
| `/sports/table-tennis` | 39 | 68 |
| `/sports/wrestling` | 39 | 67 |
| `/states` | 27 | 52 |

## Athlete sport directories with added profile links (16)

- `/athletes/sport/badminton`
- `/athletes/sport/boxing`
- `/athletes/sport/cricket`
- `/athletes/sport/golf`
- `/athletes/sport/hockey`
- `/athletes/sport/judo`
- `/athletes/sport/kabaddi`
- `/athletes/sport/kurash`
- `/athletes/sport/rowing`
- `/athletes/sport/sailing`
- `/athletes/sport/squash`
- `/athletes/sport/swimming`
- `/athletes/sport/table-tennis`
- `/athletes/sport/tennis`
- `/athletes/sport/weightlifting`
- `/athletes/sport/wushu`

## Corrected links by source

Each row identifies the former destination and its observed status. No source below still links to an affected path.

| Source | Former destinations |
|---|---|
| `/athletes/aarav-dengla` | 404 `/athletes/sport/chess` |
| `/athletes/aaryan-varshney` | 404 `/athletes/sport/chess` |
| `/athletes/abhijeet-gupta` | 404 `/athletes/sport/chess` |
| `/athletes/abhijit-kunte` | 404 `/athletes/sport/chess` |
| `/athletes/abhimanyu-puranik` | 404 `/athletes/sport/chess` |
| `/athletes/aditya-mittal` | 404 `/athletes/sport/chess` |
| `/athletes/aditya-samant` | 404 `/athletes/sport/chess` |
| `/athletes/akash-yumnam` | 404 `/events/sport/sepaktakraw` |
| `/athletes/akshayraj-kore` | 404 `/athletes/sport/chess` |
| `/athletes/ankit-rajpara` | 404 `/athletes/sport/chess` |
| `/athletes/anuj-shrivatri` | 404 `/athletes/sport/chess` |
| `/athletes/anurag-mhamal` | 404 `/athletes/sport/chess` |
| `/athletes/arjun-erigaisi` | 404 `/athletes/sport/chess` |
| `/athletes/arjun-kalyan` | 404 `/athletes/sport/chess` |
| `/athletes/aronyak-ghosh` | 404 `/athletes/sport/chess` |
| `/athletes/arun` | 404 `/events/sport/sepaktakraw` |
| `/athletes/arun-raju` | 404 `/athletes/sport/sepak-takraw` |
| `/athletes/aryan-chopra` | 404 `/athletes/sport/chess` |
| `/athletes/ashwin-jayaram` | 404 `/athletes/sport/chess` |
| `/athletes/aswath-s` | 404 `/athletes/sport/chess` |
| `/athletes/baskaran-adhiban` | 404 `/athletes/sport/chess` |
| `/athletes/bharath-subramaniyam` | 404 `/athletes/sport/chess` |
| `/athletes/bobby-kumar` | 404 `/events/sport/sepaktakraw` |
| `/athletes/chithambaram-aravindh` | 404 `/athletes/sport/chess` |
| `/athletes/debashis-das` | 404 `/athletes/sport/chess` |
| `/athletes/deep-sengupta` | 404 `/athletes/sport/chess` |
| `/athletes/dibyendu-barua` | 404 `/athletes/sport/chess` |
| `/athletes/diptayan-ghosh` | 404 `/athletes/sport/chess` |
| `/athletes/divya-deshmukh` | 404 `/athletes/sport/chess` |
| `/athletes/ethan-vaz` | 404 `/athletes/sport/chess` |
| `/athletes/g-akash` | 404 `/athletes/sport/chess` |
| `/athletes/geetha-narayanan-gopal` | 404 `/athletes/sport/chess` |
| `/athletes/girish-a-koushik` | 404 `/athletes/sport/chess` |
| `/athletes/gukesh-d` | 404 `/athletes/sport/chess` |
| `/athletes/harika-dronavalli` | 404 `/athletes/sport/chess` |
| `/athletes/harikrishnan-a-ra` | 404 `/athletes/sport/chess` |
| `/athletes/harsha-bharathakoti` | 404 `/athletes/sport/chess` |
| `/athletes/harshavardhan-g-b` | 404 `/athletes/sport/chess` |
| `/athletes/harshit-raja` | 404 `/athletes/sport/chess` |
| `/athletes/himanshu-sharma` | 404 `/athletes/sport/chess` |
| `/athletes/ilamparthi-a-r` | 404 `/athletes/sport/chess` |
| `/athletes/j-deepan-chakkravarthy` | 404 `/athletes/sport/chess` |
| `/athletes/jhandu-kumar` | 404 `/athletes/sport/powerlifting` |
| `/athletes/karthik-venkataraman` | 404 `/athletes/sport/chess` |
| `/athletes/karthikeyan-murali` | 404 `/athletes/sport/chess` |
| `/athletes/koneru-humpy` | 404 `/athletes/sport/chess` |
| `/athletes/koustav-chatterjee` | 404 `/athletes/sport/chess` |
| `/athletes/krishnan-sasikiran` | 404 `/athletes/sport/chess` |
| `/athletes/leon-luke-mendonca` | 404 `/athletes/sport/chess` |
| `/athletes/lokhon-singh-elangbam` | 404 `/events/sport/sepaktakraw` |
| `/athletes/m-r-lalith-babu` | 404 `/athletes/sport/chess` |
| `/athletes/m-r-venkatesh` | 404 `/athletes/sport/chess` |
| `/athletes/m-s-thejkumar` | 404 `/athletes/sport/chess` |
| `/athletes/m-shyam-sundar` | 404 `/athletes/sport/chess` |
| `/athletes/magesh-chandran-panchanathan` | 404 `/athletes/sport/chess` |
| `/athletes/malemnganba-singh-sorokhaibam` | 404 `/events/sport/sepaktakraw` |
| `/athletes/mayank-chakraborty` | 404 `/athletes/sport/chess` |
| `/athletes/mitrabha-guha` | 404 `/athletes/sport/chess` |
| `/athletes/n-r-visakh` | 404 `/athletes/sport/chess` |
| `/athletes/neelotpal-das` | 404 `/athletes/sport/chess` |
| `/athletes/nihal-sarin` | 404 `/athletes/sport/chess` |
| `/athletes/nitesh-siwach` | 404 `/athletes/sport/greco-roman-wrestling` · 404 `/events/sport/greco-roman-wrestling` |
| `/athletes/p-iniyan` | 404 `/athletes/sport/chess` |
| `/athletes/p-karthikeyan` | 404 `/athletes/sport/chess` |
| `/athletes/parimarjan-negi` | 404 `/athletes/sport/chess` |
| `/athletes/pentala-harikrishna` | 404 `/athletes/sport/chess` |
| `/athletes/pincky-balhara` | 404 `/events/sport/kurash` |
| `/athletes/pranab-bardhan` | 404 `/athletes/sport/bridge` |
| `/athletes/pranav-anand` | 404 `/athletes/sport/chess` |
| `/athletes/pranav-v` | 404 `/athletes/sport/chess` |
| `/athletes/pranesh-m` | 404 `/athletes/sport/chess` |
| `/athletes/praveen-thipsay` | 404 `/athletes/sport/chess` |
| `/athletes/prithu-gupta` | 404 `/athletes/sport/chess` |
| `/athletes/priyadharshan-kannappan` | 404 `/athletes/sport/chess` |
| `/athletes/prraneeth-vuppala` | 404 `/athletes/sport/chess` |
| `/athletes/r-r-laxman` | 404 `/athletes/sport/chess` |
| `/athletes/raahul-v-s` | 404 `/athletes/sport/chess` |
| `/athletes/rahul-srivatshav` | 404 `/athletes/sport/chess` |
| `/athletes/raja-rithvik-r` | 404 `/athletes/sport/chess` |
| `/athletes/ram-kumar-sharma` | 404 `/events/sport/sepaktakraw` |
| `/athletes/ramachandran-ramesh` | 404 `/athletes/sport/chess` |
| `/athletes/rameshbabu-praggnanandhaa` | 404 `/athletes/sport/chess` |
| `/athletes/rameshbabu-vaishali` | 404 `/athletes/sport/chess` |
| `/athletes/rathanvel-v-s` | 404 `/athletes/sport/chess` |
| `/athletes/raunak-sadhwani` | 404 `/athletes/sport/chess` |
| `/athletes/rohith-krishna-s` | 404 `/athletes/sport/chess` |
| `/athletes/s-l-narayanan` | 404 `/athletes/sport/chess` |
| `/athletes/s-p-sethuraman` | 404 `/athletes/sport/chess` |
| `/athletes/sahaj-grover` | 404 `/athletes/sport/chess` |
| `/athletes/sandipan-chanda` | 404 `/athletes/sport/chess` |
| `/athletes/sankalp-gupta` | 404 `/athletes/sport/chess` |
| `/athletes/saptarshi-roy` | 404 `/athletes/sport/chess` |
| `/athletes/saptarshi-roy-chowdhury` | 404 `/athletes/sport/chess` |
| `/athletes/sayantan-das` | 404 `/athletes/sport/chess` |
| `/athletes/shardul-gagare` | 404 `/athletes/sport/chess` |
| `/athletes/shibhnath-sarkar` | 404 `/athletes/sport/bridge` |
| `/athletes/shilpa-shyla` | 404 `/athletes/sport/para-athletics` |
| `/athletes/shubham-juyal` | 404 `/athletes/sport/para-athletics` |
| `/athletes/shyaam-nikhil-p` | 404 `/athletes/sport/chess` |
| `/athletes/sport/kurash` | 404 `/events/sport/kurash` |
| `/athletes/sport/mixed-martial-arts` | 404 `/events/sport/mixed-martial-arts` |
| `/athletes/sport/sepaktakraw` | 404 `/events/sport/sepaktakraw` |
| `/athletes/srihari-l-r` | 404 `/athletes/sport/chess` |
| `/athletes/srinath-narayanan` | 404 `/athletes/sport/chess` |
| `/athletes/sriram-jha` | 404 `/athletes/sport/chess` |
| `/athletes/stany-g-a` | 404 `/athletes/sport/chess` |
| `/athletes/subramanian-arun-prasad` | 404 `/athletes/sport/chess` |
| `/athletes/suchika-tariyal` | 404 `/events/sport/mixed-martial-arts` |
| `/athletes/sundararajan-kidambi` | 404 `/athletes/sport/chess` |
| `/athletes/surya-shekhar-ganguly` | 404 `/athletes/sport/chess` |
| `/athletes/swapnil-dhopade` | 404 `/athletes/sport/chess` |
| `/athletes/swayams-mishra` | 404 `/athletes/sport/chess` |
| `/athletes/tejas-bakre` | 404 `/athletes/sport/chess` |
| `/athletes/v-vishnu-prasanna` | 404 `/athletes/sport/chess` |
| `/athletes/vaibhav-suri` | 404 `/athletes/sport/chess` |
| `/athletes/vidit-gujrathi` | 404 `/athletes/sport/chess` |
| `/athletes/vignesh-n-r` | 404 `/athletes/sport/chess` |
| `/athletes/vijay-kumar-para-athletics` | 404 `/athletes/sport/para-athletics` |
| `/athletes/vinesh-phogat` | 404 `/athletes/sport/freestyle-wrestling` · 404 `/events/sport/freestyle-wrestling` |
| `/athletes/viswanathan-anand` | 404 `/athletes/sport/chess` |
| `/events` | 301 `/events/39th-national-games-of-india-2027-meghalaya` |
| `/events/19th-sub-junior-u-14-roll-ball-national-championship` | 301 `/events/39th-national-games-of-india-2027-meghalaya` |
| `/events/39th-national-games-2027` | 301 `/events/39th-national-games-of-india-2027-meghalaya` |
| `/events/city/kurukshetra` | 301 `/events/54th-hfi-senior-mens-national-handball-championship-2026-kurukshetra` |
| `/events/city/ranchi` | 301 `/events/61st-national-cross-country-championships-2027-ranchi` |
| `/events/sport/aquatics` | 404 `/athletes/sport/aquatics` |
| `/events/sport/arm-wrestling` | 404 `/athletes/sport/arm-wrestling` |
| `/events/sport/athletics` | 301 `/events/61st-national-cross-country-championships-2027-ranchi` |
| `/events/sport/baseball` | 404 `/athletes/sport/baseball` |
| `/events/sport/basketball` | 404 `/athletes/sport/basketball` |
| `/events/sport/billiards-and-snooker` | 404 `/athletes/sport/billiards-and-snooker` |
| `/events/sport/bodybuilding` | 404 `/athletes/sport/bodybuilding` |
| `/events/sport/bridge` | 404 `/athletes/sport/bridge` |
| `/events/sport/canoeing-and-kayak` | 404 `/athletes/sport/canoeing-and-kayak` |
| `/events/sport/canoeing-and-kayaking` | 404 `/athletes/sport/canoeing-and-kayaking` |
| `/events/sport/chess` | 404 `/athletes/sport/chess` |
| `/events/sport/cycling` | 404 `/athletes/sport/cycling` |
| `/events/sport/esports` | 404 `/athletes/sport/esports` |
| `/events/sport/fencing` | 404 `/athletes/sport/fencing` |
| `/events/sport/football` | 404 `/athletes/sport/football` |
| `/events/sport/functional-fitness` | 404 `/athletes/sport/functional-fitness` |
| `/events/sport/gatka` | 404 `/athletes/sport/gatka` |
| `/events/sport/gilli-danda` | 404 `/athletes/sport/gilli-danda` |
| `/events/sport/gymnastics` | 404 `/athletes/sport/gymnastics` |
| `/events/sport/handball` | 404 `/athletes/sport/handball` · 301 `/events/54th-hfi-senior-mens-national-handball-championship-2026-kurukshetra` |
| `/events/sport/ice-hockey` | 404 `/athletes/sport/ice-hockey` |
| `/events/sport/indigenous-games` | 404 `/athletes/sport/indigenous-games` |
| `/events/sport/ju-jitsu` | 404 `/athletes/sport/ju-jitsu` |
| `/events/sport/kalaripayattu` | 404 `/athletes/sport/kalaripayattu` |
| `/events/sport/karate` | 404 `/athletes/sport/karate` |
| `/events/sport/kho-kho` | 404 `/athletes/sport/kho-kho` |
| `/events/sport/kickboxing` | 404 `/athletes/sport/kickboxing` |
| `/events/sport/korfball` | 404 `/athletes/sport/korfball` |
| `/events/sport/mallakhamb` | 404 `/athletes/sport/mallakhamb` |
| `/events/sport/motorsport` | 404 `/athletes/sport/motorsport` |
| `/events/sport/muaythai` | 404 `/athletes/sport/muaythai` |
| `/events/sport/multi-sport` | 404 `/athletes/sport/multi-sport` · 301 `/events/39th-national-games-of-india-2027-meghalaya` |
| `/events/sport/netball` | 404 `/athletes/sport/netball` |
| `/events/sport/obstacle-course-racing` | 404 `/athletes/sport/obstacle-course-racing` |
| `/events/sport/open-water-swimming` | 404 `/athletes/sport/open-water-swimming` |
| `/events/sport/para-athletics` | 404 `/athletes/sport/para-athletics` |
| `/events/sport/para-sports` | 404 `/athletes/sport/para-sports` |
| `/events/sport/para-swimming` | 404 `/athletes/sport/para-swimming` |
| `/events/sport/pencak-silat` | 404 `/athletes/sport/pencak-silat` |
| `/events/sport/pickleball` | 404 `/athletes/sport/pickleball` |
| `/events/sport/polo` | 404 `/athletes/sport/polo` |
| `/events/sport/powerlifting` | 404 `/athletes/sport/powerlifting` |
| `/events/sport/roll-ball` | 404 `/athletes/sport/roll-ball` |
| `/events/sport/roller-sports` | 404 `/athletes/sport/roller-sports` |
| `/events/sport/rugby` | 404 `/athletes/sport/rugby` |
| `/events/sport/running` | 404 `/athletes/sport/running` |
| `/events/sport/sepak-takraw` | 404 `/athletes/sport/sepak-takraw` |
| `/events/sport/skateboarding` | 404 `/athletes/sport/skateboarding` |
| `/events/sport/softball` | 404 `/athletes/sport/softball` |
| `/events/sport/sport-climbing` | 404 `/athletes/sport/sport-climbing` |
| `/events/sport/surfing` | 404 `/athletes/sport/surfing` |
| `/events/sport/taekwondo` | 404 `/athletes/sport/taekwondo` |
| `/events/sport/thang-ta` | 404 `/athletes/sport/thang-ta` |
| `/events/sport/trail-and-ultra-running` | 404 `/athletes/sport/trail-and-ultra-running` |
| `/events/sport/triathlon` | 404 `/athletes/sport/triathlon` |
| `/events/sport/tug-of-war` | 404 `/athletes/sport/tug-of-war` |
| `/events/sport/volleyball` | 404 `/athletes/sport/volleyball` |
| `/events/sport/water-polo` | 404 `/athletes/sport/water-polo` |
| `/events/sport/wheelchair-rugby` | 404 `/athletes/sport/wheelchair-rugby` |
| `/events/sport/windsurfing` | 404 `/athletes/sport/windsurfing` |
| `/events/sport/winter-sports` | 404 `/athletes/sport/winter-sports` |
| `/events/sport/woodball` | 404 `/athletes/sport/woodball` |
| `/events/sport/yoga` | 404 `/athletes/sport/yoga` |
| `/events/sport/yogasana` | 404 `/athletes/sport/yogasana` |
| `/events/state/haryana` | 301 `/events/54th-hfi-senior-mens-national-handball-championship-2026-kurukshetra` |
| `/events/state/jharkhand` | 301 `/events/61st-national-cross-country-championships-2027-ranchi` |
| `/events/state/meghalaya` | 301 `/events/39th-national-games-of-india-2027-meghalaya` |
| `/local-events/state/delhi` | 301 `/local-events/city/delhi` · 301 `/local-events/city/new-delhi` |
| `/local-events/state/haryana` | 301 `/events/54th-hfi-senior-mens-national-handball-championship-2026-kurukshetra` |
| `/major-events` | 301 `/events/39th-national-games-of-india-2027-meghalaya` |
| `/sports/athletics` | 301 `/events/61st-national-cross-country-championships-2027-ranchi` |
| `/sports/chess` | 404 `/athletes/sport/chess` |
| `/sports/cycling` | 404 `/athletes/sport/cycling` |
| `/sports/football` | 404 `/athletes/sport/football` |
| `/sports/handball` | 404 `/athletes/sport/handball` · 301 `/events/54th-hfi-senior-mens-national-handball-championship-2026-kurukshetra` |
| `/sports/multi-sport` | 404 `/athletes/sport/multi-sport` · 301 `/events/39th-national-games-of-india-2027-meghalaya` |
| `/sports/obstacle-course-racing` | 404 `/athletes/sport/obstacle-course-racing` |
| `/sports/running` | 404 `/athletes/sport/running` |
| `/sports/triathlon` | 404 `/athletes/sport/triathlon` |
