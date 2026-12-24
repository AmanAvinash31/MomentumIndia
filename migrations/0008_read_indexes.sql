CREATE INDEX IF NOT EXISTS idx_results_order ON results (date_ist DESC, published_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_events_verif_start ON events_2026 (verification_status, start_date, event_id);
CREATE INDEX IF NOT EXISTS idx_articles_title_lower ON articles (LOWER(title));

-- The feed sync also checks each candidate against the existing calendar.
CREATE INDEX IF NOT EXISTS idx_events_name_date ON events_2026 (LOWER(event_name), start_date);
CREATE INDEX IF NOT EXISTS idx_agent_logs_event_id ON agent_logs (event, id DESC);

-- Feed filters use LOWER(sport), so plain sport indexes cannot serve them.
CREATE INDEX IF NOT EXISTS idx_agent_news_sport_id ON agent_news (LOWER(sport), id DESC);
CREATE INDEX IF NOT EXISTS idx_results_sport_order ON results (LOWER(sport), date_ist DESC, published_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_athletes_featured_name ON athletes (featured DESC, name ASC);
