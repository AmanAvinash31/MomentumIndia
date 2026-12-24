ALTER TABLE events_2026 ADD COLUMN last_checked_at TEXT;
ALTER TABLE events_2026 ADD COLUMN data_verified_at TEXT;
ALTER TABLE events_2026 ADD COLUMN status_changed_at TEXT;
ALTER TABLE events_2026 ADD COLUMN match_changed_at TEXT;
CREATE INDEX event_import_match ON events_2026(lower(event_name), start_date);
CREATE TABLE event_sources (
 event_id TEXT PRIMARY KEY, slug TEXT NOT NULL, primary_source_type TEXT NOT NULL,
 secondary_source_types TEXT NOT NULL DEFAULT '[]', wiki_title TEXT, external_id TEXT,
 official_url TEXT, fallback_rss_query TEXT NOT NULL, tier TEXT NOT NULL DEFAULT 'catalog',
 poll_interval_mins INTEGER NOT NULL DEFAULT 2880, last_revid INTEGER, etag TEXT,
 last_modified TEXT, payload_hash TEXT, last_checked_at TEXT, data_verified_at TEXT,
 next_poll_at TEXT NOT NULL DEFAULT '', consecutive_failures INTEGER NOT NULL DEFAULT 0,
 last_status TEXT DEFAULT 'skipped', last_error TEXT, fields_owned_by_source TEXT NOT NULL DEFAULT '{}',
 venue_key TEXT, discover_after TEXT DEFAULT ''
);
CREATE INDEX event_due ON event_sources(next_poll_at);
CREATE INDEX tier_due ON event_sources(tier,next_poll_at);
CREATE INDEX source_slug ON event_sources(slug);
CREATE INDEX source_failures ON event_sources(consecutive_failures);
CREATE INDEX source_provider ON event_sources(primary_source_type);
CREATE TABLE event_source_links (
 id INTEGER PRIMARY KEY,event_id TEXT NOT NULL,source_type TEXT,source_url TEXT,source_title TEXT,
 retrieved_at TEXT,used_for_fields TEXT,UNIQUE(event_id,source_url)
);
CREATE TABLE venue_geocodes (
 venue_key TEXT PRIMARY KEY,lat REAL,lng REAL,precision TEXT,provider TEXT,attribution TEXT,resolved_at TEXT,last_error TEXT
);
CREATE TABLE poll_runs (
 id INTEGER PRIMARY KEY,started_at TEXT,finished_at TEXT,cron_expr TEXT,events_due INTEGER DEFAULT 0,
 events_checked INTEGER DEFAULT 0,events_updated INTEGER DEFAULT 0,events_unchanged INTEGER DEFAULT 0,
 events_failed INTEGER DEFAULT 0,wiki_batches INTEGER DEFAULT 0,rss_requests INTEGER DEFAULT 0,
 nominatim_requests INTEGER DEFAULT 0,ai_neurons_est INTEGER DEFAULT 0,cache_purged INTEGER DEFAULT 0,notes TEXT
);
CREATE INDEX poll_time ON poll_runs(started_at);
CREATE TRIGGER register_import AFTER INSERT ON events_2026 WHEN NEW.event_id GLOB 'v-*' BEGIN
 INSERT INTO event_sources(event_id,slug,primary_source_type,fallback_rss_query)
 VALUES(NEW.event_id,NEW.event_id,'news_rss','"'||replace(NEW.event_name,'"','')||'" '||NEW.sport)
 ON CONFLICT(event_id) DO UPDATE SET venue_key=NULL,next_poll_at='';
END;
CREATE TRIGGER remap_import AFTER UPDATE OF event_name,official_event_url,city,venue,state_or_union_territory,country ON events_2026 BEGIN
 UPDATE event_sources SET venue_key=NULL,next_poll_at='' WHERE event_id=NEW.event_id;
END;
CREATE TRIGGER unregister_import AFTER DELETE ON events_2026 BEGIN
 DELETE FROM event_sources WHERE event_id=OLD.event_id;
END;
