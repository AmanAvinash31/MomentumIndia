import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
const query = (sql) =>
  JSON.parse(
    execFileSync(
      "npx",
      [
        "wrangler",
        "d1",
        "execute",
        "momentum-db",
        "--remote",
        "--json",
        "--command",
        sql,
      ],
      { encoding: "utf8", maxBuffer: 12000000 },
    ),
  );
const arg = process.argv[2] || "--status";
if (arg === "--status") {
  for (const r of query(`
 SELECT event_count AS total,(SELECT count(*) FROM event_sources WHERE event_id GLOB 'v-*') mapped FROM worker_revisions WHERE dataset='events';
 SELECT primary_source_type,tier,count(*) n,count(wiki_title) wiki,count(official_url) urls FROM event_sources WHERE event_id GLOB 'v-*' GROUP BY 1,2;
 SELECT * FROM poll_runs ORDER BY id DESC LIMIT 5;
 SELECT slug,last_error,consecutive_failures FROM event_sources WHERE consecutive_failures>=2;
 SELECT slug,last_checked_at,data_verified_at FROM event_sources WHERE tier='live' AND (coalesce(last_checked_at,'')<strftime('%FT%TZ','now','-18 hours') OR coalesce(data_verified_at,'')<strftime('%FT%TZ','now','-24 hours'));
 SELECT count(*) geocodes FROM venue_geocodes WHERE venue_key>'';
 SELECT s.event_id FROM event_sources s LEFT JOIN venue_geocodes g ON s.venue_key=g.venue_key WHERE s.event_id GLOB 'v-*' AND g.lat IS NULL;
 `))
    console.table(r.results);
} else {
  if (arg !== "--sweep" && !/^[a-z0-9-]+$/.test(arg))
    throw Error("Expected --status, --sweep or an event slug");
  const token = randomBytes(32).toString("hex");
  const digest = createHash("sha256").update(token).digest("hex");
  query(
    "INSERT INTO poll_requests VALUES('" +
      digest +
      "','" +
      (arg === "--sweep" ? "" : arg) +
      "',unixepoch()+90)",
  );
  const r = await fetch("https://themomentumindia.com/api/internal/poll", {
    method: "POST",
    headers: { "X-Poll-Ticket": token },
    signal: AbortSignal.timeout(850000),
  });
  const output = await r.text();
  console.log(r.status, output);
  if (!r.ok || output.includes("Failed:")) process.exitCode = 1;
}
