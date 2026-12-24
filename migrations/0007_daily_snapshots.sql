-- End-of-day dailyScoreSummary & medalTally snapshots for ongoing events (19 Dec 2026 IST)

-- 1. India vs Sri Lanka Men's Series 2026 (v-307): tied 1-1 ahead of 3rd ODI decider on 19 Dec
UPDATE events_2026
SET
  coverage_json = json_set(
    COALESCE(coverage_json, '{}'),
    '$.dailyScoreSummary',
    json('{"seriesStatus":"Series tied 1-1 (3-match ODI series)","latestScoreline":"2nd ODI: India won by 96 runs · 3rd ODI decider on 19 Dec, 2:00 PM IST","asOfLabel":"Ahead of 3rd ODI · 19 Dec IST"}')
  ),
  last_updated_at = '2026-12-19T05:00:00Z'
WHERE event_id = 'v-307';

-- 2. India Women vs South Africa Women 2026 (v-ind-w-sa-2026): IND-W lead 1-0 after 80-run win in 1st ODI
UPDATE events_2026
SET
  coverage_json = json_set(
    COALESCE(coverage_json, '{}'),
    '$.dailyScoreSummary',
    json('{"seriesStatus":"IND-W lead 1-0 (3-match ODI series)","latestScoreline":"1st ODI: India Women won by 80 runs · 2nd ODI on 19 Dec, 5:30 PM IST","asOfLabel":"After 1st ODI · 19 Dec IST"}')
  ),
  last_updated_at = '2026-12-19T05:00:00Z'
WHERE event_id = 'v-ind-w-sa-2026';

-- 3. Khelo India Youth Games 2026 (v-302): verified Day 8 standings from Momentum India Desk dispatch
UPDATE events_2026
SET
  coverage_json = json_set(
    COALESCE(coverage_json, '{}'),
    '$.dailyScoreSummary',
    json('{"seriesStatus":"Maharashtra lead Day 8 medal table (45G)","latestScoreline":"Jharkhand & Odisha win hockey golds; 2 athletics meet records","asOfLabel":"After Day 8 · 18 Dec IST"}'),
    '$.medalTally',
    json('{"asOfLabel":"After Day 8 · 18 Dec IST","entries":[{"rank":1,"team":"Maharashtra","gold":45,"silver":17,"bronze":30,"total":92},{"rank":2,"team":"Haryana","gold":31,"silver":12,"bronze":12,"total":55},{"rank":3,"team":"Rajasthan","gold":12,"silver":9,"bronze":6,"total":27}]}'),
    '$.medalTallyAsOf',
    'After Day 8 · 18 Dec IST'
  ),
  last_updated_at = '2026-12-19T05:00:00Z'
WHERE event_id = 'v-302';
