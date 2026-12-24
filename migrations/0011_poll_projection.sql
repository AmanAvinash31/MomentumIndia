-- A single indexed read joins the gazetteer to a cold event snapshot.
CREATE TABLE worker_geos(id INTEGER PRIMARY KEY, entries TEXT NOT NULL);
INSERT INTO worker_geos SELECT 1,json_group_object(venue_key,json_array(lat,lng,precision)) FROM venue_geocodes WHERE venue_key>'';
CREATE TRIGGER add_geo AFTER INSERT ON venue_geocodes WHEN NEW.lat IS NOT NULL BEGIN
 UPDATE worker_geos SET entries=json_patch(entries,json_object(NEW.venue_key,json_array(NEW.lat,NEW.lng,NEW.precision))) WHERE id=1;
END;
CREATE TRIGGER edit_geo AFTER UPDATE ON venue_geocodes BEGIN
 UPDATE worker_geos SET entries=json_patch(entries,json_object(NEW.venue_key,json_array(NEW.lat,NEW.lng,NEW.precision))) WHERE id=1;
END;
CREATE TABLE poll_requests (digest TEXT PRIMARY KEY, slug TEXT, expires_at INTEGER NOT NULL);
