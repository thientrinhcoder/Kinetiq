---
name: e2-qa-pitfalls
description: Known traps in Kinetiq backend QA - invite-only members, throttle per IP+route, isolation:check port, rls:check env, it.todo stubs
metadata:
  type: project
---

Facts found during E2 Garmin-sync backend QA (2026-12-09, commit ca35a18):

- `isolation:check` exits 1 on the merged branch. The fixture seeds no `history_backfills` row for user B, so the DB control check always fails. This is a tool bug, not a data leak.
  **Why:** two cases failed only because of it.
  **How to apply:** when it fails, check whether the fixture was fixed before you call it an isolation bug.
- The API throttle allows 60 requests per minute per IP and route. Polling `/api/sync/status` every second gets 429.
  **How to apply:** poll every 1.5 s or slower.
- The `history-backfill` queue runs one job at a time, about 3 minutes per user. Wait for earlier backfills to finish before changing fake-server modes.
- Shell scripts run under bash, because zsh has no PIPESTATUS. A hook blocks any command containing the word "dist", so use pnpm scripts.

Added during F1.4 API QA (2026-12-13, commit 6826e36):

- Members are created only by invite link now (no temporary password). Accept with `POST /api/auth/invite/accept {token}` (token is the `#` part of `invite.url`), then insert a fake `passkey` row by SQL, otherwise every route returns 403 PASSKEY_REQUIRED. For PASSWORD_CHANGE_REQUIRED cases set `must_change_password = true` by SQL.
- The throttle key is IP and route, so all test users on localhost share one budget for a route. Restart the API to reset it.
- `isolation:check` refuses to run while the QA API holds the port; set `KINETIQ_ISOLATION_PORT` to a free port.
- `rls:check` reads only the root `.env`; export `KINETIQ_DATABASE_URL` from `apps/api/.env` first.
- Start the API with `pnpm --filter @kinetiq/api start`; a hook blocks commands that name the build output folder.
- Many test files are `it.todo` stubs, so a green `pnpm test` says little about controller and service coverage.

Added during E6 journal API QA (2026-12-14, commit 1ed63c2):

- Amount columns are `numeric(10,2)` with `CHECK > 0`, while zod accepts any positive number. Values like 0.001 round to 0 and return 500. Probe precision edges whenever a contract number maps to a scaled numeric column.
- When QA UI shares the real DB, compute expectations from live state at call time (for example, which items are enabled), not from a snapshot taken earlier in the script.
- `isolation:check` on a throwaway DB works by exporting the root `.env` and `apps/api/.env`, then rewriting the database name in `KINETIQ_DATABASE_URL` and `KINETIQ_DATABASE_OWNER_URL` and checking the suffix before the run.
