# Momentum India — Live Cloudflare Stack Workflow

> **Important for all contributors:** Production (`https://themomentumindia.com`) runs **exclusively on Cloudflare Workers + Cloudflare D1 (`momentum-db`) + Vite static assets**, NOT on Express (`server/`) or local SQLite (`data.db`).

---

## Architecture Overview

| Layer | Live Production Code | Legacy (Local Dev Only — NOT Deployed) |
| :--- | :--- | :--- |
| **HTTP / API Router** | `worker/index.ts`, `worker/events.ts`, `worker/fan-routes.ts`, `worker/public-routes.ts`, `worker/admin-routes.ts` | `server/*.ts` |
| **Database** | Cloudflare D1 `momentum-db` (`migrations/*.sql`) | Local SQLite `data.db` |
| **Scheduled Automations** | Cloudflare Cron Triggers in `wrangler.jsonc` -> `worker/crons.ts` | `server/agent.ts`, `server/feed.ts` |
| **Frontend SPA** | `client/` -> built via `npm run build` into `dist/public/` | Same |

---

## Adding or Changing Features (Checklist)

1. **New API endpoint:**
   - Implement the handler inside the appropriate `worker/*.ts` module (`events.ts`, `fan-routes.ts`, `public-routes.ts`, or `admin-routes.ts`).
   - Do **not** add routes only in `server/`; they will never run in production.
2. **Database schema changes:**
   - Create an **additive** SQL file in `migrations/` (e.g. `migrations/0002_feature.sql`).
   - **NEVER** drop, truncate, or overwrite `events_2026`. Use `CREATE TABLE IF NOT EXISTS` or `ALTER TABLE ... ADD COLUMN`.
   - Apply locally (`npx wrangler d1 migrations apply momentum-db --local`) and test before applying remotely (`npx wrangler d1 migrations apply momentum-db --remote`).
3. **Frontend changes & build:**
   - Always build with `npm run build` (which runs `script/build.ts` and updates `VITE_BUILD_DATE`). Never run raw `vite build`.
4. **Deploying:**
   - Typecheck Worker & client (`npm run check`), build (`npm run build`), verify with `wrangler dev`, then deploy via `npx wrangler deploy`.
   - Never commit secrets (`ADMIN_TOKEN` lives in Cloudflare Worker secrets: `npx wrangler secret put ADMIN_TOKEN`).
