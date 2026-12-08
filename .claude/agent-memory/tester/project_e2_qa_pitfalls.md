---
name: e2-qa-pitfalls
description: Known traps when running Kinetiq E2 backend QA - isolation:check fixture gap, API throttle, serial backfill queue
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
