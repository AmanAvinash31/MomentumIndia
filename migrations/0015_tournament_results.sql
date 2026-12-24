-- Both KIYG writers finish their edition by updating the parent event.
-- Publish only complete editions, after the last batch of individual results.
CREATE VIEW tournament_kiyg_results AS
SELECT 'tournament:' || edition_key AS dataset, 0 AS part,
       unixepoch(last_synced_at) AS revision,
       (SELECT json_group_array(json_object(
         'state',state_name,'sport',sport_name,'event',event_id,
         'name',event_name,'gender',gender,'medal',medal,
         'athlete',athlete_name,'date',medal_date,'team',game_type='team'))
        FROM khelo_india_events WHERE id>0) AS payload
FROM khelo_india_sync_meta WHERE edition_key='kiyg-2026';

INSERT OR REPLACE INTO worker_snapshots(dataset,part,revision,payload)
SELECT * FROM tournament_kiyg_results WHERE json_array_length(payload)>0;

CREATE TRIGGER publish_kiyg_results AFTER UPDATE OF coverage_json ON events_2026
WHEN NEW.event_id='v-302' AND EXISTS (
 SELECT 1 FROM khelo_india_sync_meta WHERE edition_key='kiyg-2026' AND last_synced_at=NEW.data_verified_at
)
BEGIN
 INSERT OR REPLACE INTO worker_snapshots(dataset,part,revision,payload)
 SELECT * FROM tournament_kiyg_results WHERE json_array_length(payload)>0;
END;
