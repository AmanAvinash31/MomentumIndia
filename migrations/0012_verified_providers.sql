-- Match the identified Rapid Open broadcast only to the parent championship.
UPDATE event_sources SET primary_source_type='lichess',external_id='wUgQa6Qd',
 secondary_source_types='["official_portal","news_rss"]'
 WHERE event_id='v-fide-wrb-2026' AND primary_source_type='official_portal';
UPDATE event_sources SET fields_owned_by_source=json_set(fields_owned_by_source,'$.wikipedia',json('["organiser","results"]'))
 WHERE event_id IN ('v-307','v-ind-w-sa-2026');
