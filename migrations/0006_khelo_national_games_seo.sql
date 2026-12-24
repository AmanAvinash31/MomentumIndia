-- Upsert and enrich high-demand Indian multi-sport event pages (Khelo India + 39th National Games)
-- Preserves existing event_id / slugs and keeps v-322 TBA / v-347 MONTH+TENTATIVE contracts intact.

INSERT INTO events_2026 (
  event_id, event_name, official_event_name, sport, discipline, sport_category, event_type,
  competition_level, gender_category, age_category, para_sport, international_or_domestic,
  start_date, end_date, date_precision, date_status, country, state_or_union_territory,
  city, district, city_tier, venue, venue_address, organizer, governing_federation,
  event_description, competition_format, official_event_url, source_urls,
  verification_status, last_verified_at, event_status, recurring_event,
  data_completeness, last_updated_at, follow_or_participate, how_to_reach_json, coverage_json
) VALUES (
  'v-kibg-2027',
  'Khelo India Beach Games 2027',
  '3rd Khelo India Beach Games 2027',
  'Multi-sport (beach sports)',
  'Beach Kabaddi, Beach Soccer, Beach Volleyball, Open Water Swimming, Pencak Silat, Sepaktakraw',
  'Multi-sport Games',
  'Multi-sport Games',
  'National',
  'Men & Women',
  'Open',
  0,
  'Domestic',
  '2027-01-09',
  '2027-01-14',
  'EXACT',
  'CONFIRMED',
  'India',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Diu',
  'Diu',
  'tier_3',
  'Ghoghla Beach',
  'Ghoghla Beach, Diu, Dadra and Nagar Haveli and Daman and Diu',
  'Sports Authority of India (SAI) & UT Administration of Dadra and Nagar Haveli and Daman and Diu',
  'Ministry of Youth Affairs and Sports (MYAS)',
  'Third edition of the Khelo India Beach Games held at Ghoghla Beach, Diu (Dadra and Nagar Haveli and Daman and Diu) from January 9 to 14, 2027, featuring six medal sports: Beach Kabaddi, Beach Soccer, Beach Volleyball, Open Water Swimming, Pencak Silat, and Sepaktakraw.',
  '6 medal beach sports across 6 competition days',
  'https://kheloindia.gov.in/',
  '["https://kheloindia.gov.in/"]',
  'CONFIRMED',
  '2026-12-18T18:00:00Z',
  'UPCOMING',
  1,
  0.95,
  '2026-12-18T18:00:00Z',
  'follow',
  '{"nearest_airport":"Diu Airport (DIU)","nearest_railway":"Veraval / Delvada / Diu Road connectivity","local_transit":"State transport buses, auto-rickshaws & local taxis","google_maps_url":"https://www.google.com/maps/search/?api=1&query=Ghoghla+Beach%2C+Diu%2C+Dadra+and+Nagar+Haveli+and+Daman+and+Diu%2C+India"}',
  '{"tier":3,"aliases":["khelo-india-beach-games-2027","3rd-khelo-india-beach-games-2027"],"quickFacts":{"edition":"3rd Edition","hostState":"Dadra and Nagar Haveli and Daman and Diu","hostCities":"Diu (Ghoghla Beach)","datesLabel":"Jan 9–14, 2027","totalSports":"6 medal sports","defendingOrBroadcast":"2026 Host: Diu · Organised by SAI & UT Administration"},"sportsList":["Beach Kabaddi","Beach Soccer","Beach Volleyball","Open Water Swimming","Pencak Silat","Sepaktakraw"],"schedule":[{"date":"2027-01-09","end":"2027-01-14","label":"6-Sport Medal Programme (Beach Kabaddi, Beach Soccer, Beach Volleyball, Open Water Swimming, Pencak Silat, Sepaktakraw)","venue":"Ghoghla Beach, Diu"}],"watch":[{"label":"Khelo India Official Portal","detail":"Official Games bulletins & medal standings","url":"https://kheloindia.gov.in/","kind":"official"},{"label":"Prasar Bharati Sports YouTube","detail":"Official SAI / Khelo India stream hub","url":"https://www.youtube.com/@PrasarBharatiSports","kind":"youtube"}]}'
) ON CONFLICT(event_id) DO UPDATE SET
  event_name = excluded.event_name,
  official_event_name = excluded.official_event_name,
  sport = excluded.sport,
  discipline = excluded.discipline,
  sport_category = excluded.sport_category,
  event_type = excluded.event_type,
  competition_level = excluded.competition_level,
  start_date = excluded.start_date,
  end_date = excluded.end_date,
  date_precision = excluded.date_precision,
  date_status = excluded.date_status,
  state_or_union_territory = excluded.state_or_union_territory,
  city = excluded.city,
  district = excluded.district,
  city_tier = excluded.city_tier,
  venue = excluded.venue,
  venue_address = excluded.venue_address,
  organizer = excluded.organizer,
  governing_federation = excluded.governing_federation,
  event_description = excluded.event_description,
  competition_format = excluded.competition_format,
  official_event_url = excluded.official_event_url,
  verification_status = excluded.verification_status,
  last_verified_at = excluded.last_verified_at,
  last_updated_at = excluded.last_updated_at,
  how_to_reach_json = excluded.how_to_reach_json,
  coverage_json = excluded.coverage_json;

UPDATE events_2026 SET
  official_event_name = '39th National Games 2027 (Meghalaya)',
  discipline = 'Aquatics, Archery, Arm Wrestling, Athletics, Badminton, Basketball, Boxing, Canoeing & Kayaking, Cycling, Fencing, Football, Golf, Gymnastics, Handball, Hockey, Judo, Kabaddi, Karate, Kho-Kho, Lawn Bowl, Lawn Tennis, Modern Pentathlon, Muay Thai, Netball, Rowing, Rugby, Sailing, Shooting, Skateboarding, Squash, Table Tennis, Taekwondo, Triathlon, Volleyball, Weightlifting, Wrestling',
  competition_format = '36 proposed sports across Shillong, Jowai & Tura (Target window March 2027, subject to IOA approval)',
  official_event_url = COALESCE(official_event_url, 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2266991&reg=3&lang=2'),
  event_description = '39th National Games 2027 hosted by Meghalaya across Shillong, Jowai, and Tura in the March 2027 target window. Proposed 36-sport programme spans Aquatics, Archery, Arm Wrestling, Athletics, Badminton, Basketball, Boxing, Canoeing & Kayaking, Cycling, Fencing, Football, Golf, Gymnastics, Handball, Hockey, Judo, Kabaddi, Karate, Kho-Kho, Lawn Bowl, Lawn Tennis, Modern Pentathlon, Muay Thai, Netball, Rowing, Rugby, Sailing, Shooting, Skateboarding, Squash, Table Tennis, Taekwondo, Triathlon, Volleyball, Weightlifting, and Wrestling.',
  last_updated_at = '2026-12-18T18:00:00Z',
  coverage_json = '{"tier":3,"aliases":["39th-national-games-2027","national-games-2027","39th-national-games-meghalaya-2027"],"quickFacts":{"edition":"39th Edition","hostState":"Meghalaya","hostCities":"Shillong, Jowai, Tura","datesLabel":"March 2027 (Target window · exact dates awaiting IOA confirmation)","totalSports":"36 proposed sports","defendingOrBroadcast":"38th Edition Champion (2025): Services (SSCB, 68 Gold) · Broadcast awaiting confirmation"},"sportsList":["Aquatics","Archery","Arm Wrestling","Athletics","Badminton","Basketball","Boxing","Canoeing & Kayaking","Cycling","Fencing","Football","Golf","Gymnastics","Handball","Hockey","Judo","Kabaddi","Karate","Kho-Kho","Lawn Bowl","Lawn Tennis","Modern Pentathlon","Muay Thai","Netball","Rowing","Rugby","Sailing","Shooting","Skateboarding","Squash","Table Tennis","Taekwondo","Triathlon","Volleyball","Weightlifting","Wrestling"],"watch":[{"label":"PIB Meghalaya National Games Release","detail":"Official Ministry & IOA review updates","url":"https://www.pib.gov.in/PressReleasePage.aspx?PRID=2266991&reg=3&lang=2","kind":"official"}]}'
WHERE event_id = 'v-347';

UPDATE events_2026 SET
  discipline = 'Aquatics, Archery, Arm Wrestling, Athletics, Badminton, Basketball, Boxing, Canoeing & Kayaking, Cycling, Fencing, Football, Golf, Gymnastics, Handball, Hockey, Judo, Kabaddi, Karate, Kho-Kho, Lawn Bowl, Lawn Tennis, Modern Pentathlon, Muay Thai, Netball, Rowing, Rugby, Sailing, Shooting, Skateboarding, Squash, Table Tennis, Taekwondo, Triathlon, Volleyball, Weightlifting, Wrestling',
  competition_format = '36 proposed sports across Shillong, Jowai & Tura (Target window March 2027)',
  last_updated_at = '2026-12-18T18:00:00Z',
  coverage_json = '{"tier":3,"quickFacts":{"edition":"39th Edition","hostState":"Meghalaya","hostCities":"Shillong, Jowai, Tura","datesLabel":"March 2027 (Target window · exact dates awaiting IOA confirmation)","totalSports":"36 proposed sports","defendingOrBroadcast":"38th Edition Champion (2025): Services (SSCB, 68 Gold) · Broadcast awaiting confirmation"},"sportsList":["Aquatics","Archery","Arm Wrestling","Athletics","Badminton","Basketball","Boxing","Canoeing & Kayaking","Cycling","Fencing","Football","Golf","Gymnastics","Handball","Hockey","Judo","Kabaddi","Karate","Kho-Kho","Lawn Bowl","Lawn Tennis","Modern Pentathlon","Muay Thai","Netball","Rowing","Rugby","Sailing","Shooting","Skateboarding","Squash","Table Tennis","Taekwondo","Triathlon","Volleyball","Weightlifting","Wrestling"]}'
WHERE event_id = 'v-in-shillong-national-games-2027';

UPDATE events_2026 SET
  official_event_name = '8th Khelo India Youth Games 2026',
  discipline = '27 Medal Sports (Softball debut) + 2 Demo Sports (Sailing debut, Karra Samu)',
  venue = 'Lal Bahadur Shastri Stadium, Hyderabad (Opening) & 6 Telangana Cities',
  official_event_url = 'https://kheloindia.gov.in/',
  watch_url = 'https://www.youtube.com/@PrasarBharatiSports',
  competition_format = '27 medal sports (Softball debut) + 2 demonstration sports (Sailing debut, Karra Samu) across 6 Telangana cities',
  event_description = '8th Khelo India Youth Games 2026 running Dec 11–22, 2026 across Telangana (Hyderabad + 5 host cities: Khammam, Karimnagar, Hanumakonda, Mahabubnagar, Nizamabad). Features 27 medal sports with Softball making its competitive debut plus Sailing and Karra Samu as demonstration sports. Defending champion: Maharashtra. Live on DD Sports, Prasar Bharati Sports YouTube, and Waves OTT.',
  last_updated_at = '2026-12-18T18:00:00Z',
  coverage_json = '{"tier":3,"aliases":["khelo-india-youth-games-2026","8th-khelo-india-youth-games-2026"],"poll":{"question":"Which state will finish first in the medal table?","options":["Maharashtra","Haryana","Karnataka","Another state or UT"]},"quickFacts":{"edition":"8th Edition","hostState":"Telangana","hostCities":"Hyderabad + 5 cities (Khammam, Karimnagar, Hanumakonda, Mahabubnagar, Nizamabad)","datesLabel":"Dec 11–22, 2026","totalSports":"27 medal sports (Softball debut) + 2 demo sports (Sailing debut, Karra Samu)","defendingOrBroadcast":"Defending Champion: Maharashtra · Live on DD Sports, Prasar Bharati Sports & Waves OTT"},"sportsList":["Archery","Athletics","Badminton","Basketball","Boxing","Cycling","Fencing","Football","Gymnastics","Hockey","Judo","Kabaddi","Rowing","Shooting","Softball (Debut)","Swimming","Table Tennis","Tennis","Volleyball","Weightlifting","Wrestling","Gatka","Kalarippayattu","Kho Kho","Mallakhamb","Thang-Ta","Yogasana","Sailing (Demo)","Karra Samu (Demo)"],"watch":[{"label":"DD Sports & Waves OTT","detail":"Daily live TV broadcast & Waves OTT stream","url":"https://wavespb.com/","kind":"official"},{"label":"Prasar Bharati Sports YouTube","detail":"Official live streams & highlights","url":"https://www.youtube.com/@PrasarBharatiSports","kind":"youtube"},{"label":"Khelo India Official Portal","detail":"Official medal tally & schedules","url":"https://kheloindia.gov.in/","kind":"official"}],"schedule":[{"date":"2026-12-11","time":"18:00","label":"Opening Ceremony & Day 1 Actions","venue":"Lal Bahadur Shastri Stadium, Hyderabad","result":"Inaugurated by Union Sports Minister & Telangana CM"},{"date":"2026-12-12","label":"Day 2 Finals — Swimming, Weightlifting & Gymnastics","venue":"Hyderabad & Hanumakonda","result":"Defending champion Maharashtra moves top of medal tally"},{"date":"2026-12-16","end":"2026-12-21","label":"Shooting, Archery & Combat Medal Rounds","venue":"Hyderabad, Khammam & Karimnagar"},{"date":"2026-12-11","end":"2026-12-22","label":"27 Medal Sports + Sailing & Karra Samu Demos across 6 Cities","venue":"Hyderabad, Khammam, Karimnagar, Hanumakonda, Mahabubnagar & Nizamabad"},{"date":"2026-12-22","label":"Closing Day Finals & Overall State Championship Trophy","venue":"Hyderabad"}]}'
WHERE event_id = 'v-302';

UPDATE events_2026 SET
  official_event_name = '3rd Khelo India Para Games 2026',
  official_event_url = COALESCE(official_event_url, 'https://kheloindia.gov.in/'),
  event_description = '3rd edition of the Khelo India Para Games 2026. Per the Sports Authority of India (SAI) expression of interest (25 Aug 2026), the 3rd edition is planned for New Delhi (Delhi) in the December/January window; exact competition dates, stadium venues, and the final sports list are awaiting official Ministry / SAI announcement. Note: December 10–17 dates circulating online belong to the inaugural 2023 edition.',
  last_updated_at = '2026-12-18T18:00:00Z',
  coverage_json = '{"tier":3,"aliases":["khelo-india-para-games-2026","3rd-khelo-india-para-games-2026"],"quickFacts":{"edition":"3rd Edition","statusSummary":"Host City Confirmed as New Delhi (Delhi) per SAI Expression of Interest (25 Aug 2026) for the December/January window. Exact match dates, stadium venues, and the final para sports list are awaiting official MYAS / SAI notification. (10–17 Dec dates circulating online belong to the 2023 1st edition.)","hostState":"Delhi (NCT of Delhi)","hostCities":"New Delhi (Venues awaiting SAI confirmation)","datesLabel":"Dec 2026 / Jan 2027 expected window (exact dates awaiting SAI announcement)","totalSports":"Awaiting final list (Past editions: Para Athletics, Para Shooting, Para Archery, Para Badminton, Para Table Tennis, Para Powerlifting, Para Football)","defendingOrBroadcast":"1st Edition (2023): New Delhi (Haryana topped tally) · Portal: kheloindia.gov.in"}}'
WHERE event_id = 'v-322';
