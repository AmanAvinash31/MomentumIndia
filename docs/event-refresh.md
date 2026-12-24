# Verified event refresh

The Worker runs the six-hour schedule in UTC. Tier boundaries use Indian dates. An import trigger registers new IDs, and the next eligible sweep fills provider details. Third-party sites can return throttles or generic pages. A mapped ID alone does not establish verification.

## Operations

Use the signed-in Wrangler account for the production CLI.

- `node scripts/poll-events.mjs --status` shows registry, recent runs, stale or failing sources and missing geocodes.
- `node scripts/poll-events.mjs khelo-india-youth-games-2026` checks one event.
- `node scripts/poll-events.mjs --sweep` invokes the six-hour handler including fixture imports. Avoid repeating it to retry a throttled source. Use the next scheduled window.

The CLI writes a single-use, 90-second ticket digest to D1 for a mutation. The admin dashboard only reads health. Optional Worker secrets `CF_ZONE_ID` and `CF_CACHE_PURGE_TOKEN` enable tag purging. Otherwise public TTLs and bounded snapshot reuse apply. A POP can serve the previous revision during convergence.

## Bootstrap

For a new environment, apply migrations and load the directory before taking a snapshot. Verify that the snapshot contains the intended events before seeding. The script uses existing coordinates and city or state fallbacks.

```sh
npx wrangler d1 execute momentum-db --remote --command "SELECT payload FROM worker_snapshots WHERE dataset='events' ORDER BY part" --json > snapshot.json
npx tsx scripts/seed-pollers.ts < snapshot.json > seed.sql
npx wrangler d1 execute momentum-db --remote --file=seed.sql
```

The seed uses insert-or-ignore and preserves existing source state. The insert trigger registers new imports independently. Add providers in `worker/pollers/adapter_registry.ts`, set priority and owned fields in the registry and check that `changes.ts` permits only supported facts. RSS cannot publish scorelines. Unsupported PDFs, ambiguous identity and ungrounded extractions are left for review. Check-only timestamps remain on the source so the event revision stays stable. The legacy Worker snapshot loader still reads the original table on a missing snapshot. A normal completed poll publishes changed rows against a guarded revision.
