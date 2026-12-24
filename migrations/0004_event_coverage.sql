-- Optional editorial metadata. Existing event IDs and follows are preserved.
ALTER TABLE events_2026 ADD COLUMN coverage_json TEXT CHECK (coverage_json IS NULL OR json_valid(coverage_json));
CREATE TABLE IF NOT EXISTS event_fan_votes (
  event_id TEXT NOT NULL,
  question TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  choice TEXT NOT NULL,
  PRIMARY KEY (event_id, question, visitor_id)
);
