-- Cache API entries are local to a colo. A cold colo can read a few JSON
-- chunks from D1 instead of scanning every event/result. Source writes bump
-- the revision transactionally, including imports outside this Worker.
CREATE TABLE IF NOT EXISTS worker_revisions (
  dataset TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 0,
  event_count INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO worker_revisions(dataset, event_count)
  SELECT 'events', COUNT(*) FROM events_2026 WHERE event_id LIKE 'v-%';
INSERT OR IGNORE INTO worker_revisions(dataset) VALUES ('results'), ('result_dates'), ('stories');

CREATE TABLE IF NOT EXISTS worker_snapshots (
  dataset TEXT NOT NULL, part INTEGER NOT NULL, revision INTEGER NOT NULL,
  payload TEXT NOT NULL, PRIMARY KEY(dataset, part)
);

-- Discard obsolete parts even when the new payload is smaller or empty.
CREATE TRIGGER IF NOT EXISTS worker_snapshot_expire AFTER UPDATE OF revision ON worker_revisions BEGIN
  DELETE FROM worker_snapshots WHERE dataset = NEW.dataset;
END;

-- Resolve unknown event URLs without loading the full calendar. Keep only
-- fields used by the slug, sport and place matchers. Hex keys are safe JSON
-- paths even for legacy IDs. Partition by the last nibble to bound row size.
CREATE VIEW IF NOT EXISTS worker_route_source AS
SELECT event_id, hex(event_id) AS k, substr(hex(event_id), -1) AS bucket,
  json_object('event_id', event_id, 'event_name', event_name,
    'verification_status', verification_status, 'sport', sport, 'city', city,
    'sport_category', sport_category, 'last_verified_at', last_verified_at,
    'state_or_union_territory', state_or_union_territory, 'country', country,
    'start_date', start_date, 'end_date', end_date, 'date_precision', date_precision,
    'date_status', date_status, 'event_status', event_status,
    'coverage', json_object('aliases', CASE WHEN json_valid(coverage_json)
      THEN json_extract(coverage_json, '$.aliases') END)) AS data
FROM events_2026;
CREATE TABLE IF NOT EXISTS worker_event_routes (bucket TEXT PRIMARY KEY, entries TEXT NOT NULL);
INSERT OR REPLACE INTO worker_event_routes(bucket, entries)
  SELECT bucket, json_group_object(k, json(data)) FROM worker_route_source GROUP BY bucket;

CREATE TRIGGER IF NOT EXISTS worker_events_insert AFTER INSERT ON events_2026 BEGIN
  -- REPLACE can skip the delete trigger when recursive triggers are off.
  UPDATE worker_revisions SET revision = revision + 1,
    event_count = event_count + (NEW.event_id LIKE 'v-%' AND NOT EXISTS (
      SELECT 1 FROM worker_event_routes WHERE bucket = substr(hex(NEW.event_id), -1)
        AND json_type(entries, '$.' || hex(NEW.event_id)) IS NOT NULL
    )) WHERE dataset = 'events';
  INSERT INTO worker_event_routes(bucket, entries)
    SELECT bucket, json_object(k, json(data)) FROM worker_route_source WHERE event_id = NEW.event_id
    ON CONFLICT(bucket) DO UPDATE SET entries = json_set(entries, '$.' || hex(NEW.event_id), json_extract(excluded.entries, '$.' || hex(NEW.event_id)));
END;
CREATE TRIGGER IF NOT EXISTS worker_events_update AFTER UPDATE ON events_2026 BEGIN
  UPDATE worker_revisions SET revision = revision + 1, event_count = event_count + (NEW.event_id LIKE 'v-%') - (OLD.event_id LIKE 'v-%') WHERE dataset = 'events';
  UPDATE worker_event_routes SET entries = json_remove(entries, '$.' || hex(OLD.event_id))
    WHERE OLD.event_id <> NEW.event_id AND bucket = substr(hex(OLD.event_id), -1);
  INSERT INTO worker_event_routes(bucket, entries)
    SELECT bucket, json_object(k, json(data)) FROM worker_route_source WHERE event_id = NEW.event_id
    ON CONFLICT(bucket) DO UPDATE SET entries = json_set(entries, '$.' || hex(NEW.event_id), json_extract(excluded.entries, '$.' || hex(NEW.event_id)));
END;
CREATE TRIGGER IF NOT EXISTS worker_events_delete AFTER DELETE ON events_2026 BEGIN
  UPDATE worker_revisions SET revision = revision + 1, event_count = event_count - (OLD.event_id LIKE 'v-%') WHERE dataset = 'events';
  UPDATE worker_event_routes SET entries = json_remove(entries, '$.' || hex(OLD.event_id))
    WHERE bucket = substr(hex(OLD.event_id), -1);
END;

CREATE TRIGGER IF NOT EXISTS worker_results_insert AFTER INSERT ON results BEGIN
  UPDATE worker_revisions SET revision = revision + 1 WHERE dataset IN ('results', 'result_dates');
END;
CREATE TRIGGER IF NOT EXISTS worker_results_update AFTER UPDATE ON results BEGIN
  UPDATE worker_revisions SET revision = revision + 1 WHERE dataset IN ('results', 'result_dates');
END;
CREATE TRIGGER IF NOT EXISTS worker_results_delete AFTER DELETE ON results BEGIN
  UPDATE worker_revisions SET revision = revision + 1 WHERE dataset IN ('results', 'result_dates');
END;

CREATE TRIGGER IF NOT EXISTS worker_stories_insert AFTER INSERT ON articles BEGIN
  UPDATE worker_revisions SET revision = revision + 1 WHERE dataset = 'stories';
END;
CREATE TRIGGER IF NOT EXISTS worker_stories_update AFTER UPDATE ON articles BEGIN
  UPDATE worker_revisions SET revision = revision + 1 WHERE dataset = 'stories';
END;
CREATE TRIGGER IF NOT EXISTS worker_stories_delete AFTER DELETE ON articles BEGIN
  UPDATE worker_revisions SET revision = revision + 1 WHERE dataset = 'stories';
END;
