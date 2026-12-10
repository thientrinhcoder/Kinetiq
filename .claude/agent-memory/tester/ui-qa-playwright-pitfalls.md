---
name: ui-qa-playwright-pitfalls
description: Non-obvious traps when running Kinetiq UI manual tests with Playwright against mock and real API (shared scratchpad, alert selectors, aria-disabled, pg-boss jobs)
metadata:
  type: project
---

Traps found while running UI manual tests 31/35/48/50 for E2 (Garmin sync), Dec 2026.

- The session scratchpad is shared with sibling subagents (late-data, qa-api, etc.). Prefix your own log, pid and
  output files (e.g. `qaui-*.log`), and never `>`-redirect onto generic names like `worker.log` or `fake.log`.
- Ports from the parallel QA plan can collide with another agent's (a dev agent once hit my fake server on 4654).
  If a fake server log shows calls you didn't make, tell the coordinator, and reset the fake mode before mode-dependent cases.
- In API mode the Today screen (`/`) always shows a `role="alert"` "Chưa tải được dữ liệu" block (`GET /api/today` returns 404
  until E4). Scope sync-error waits to the alert containing "Chưa đồng bộ được".
- The cooldown button uses `aria-disabled`, not `disabled`, and Playwright `click()` refuses it as "not enabled"; use
  `click({ force: true })`.
- SIGTERM to the worker during a `history-backfill` job leaves the job `active` until `expire_seconds` (3600). Don't
  stop the worker mid-backfill if later cases need the backfill to finish.
- A global `rate-limit=N` on the fake server also consumes the running backfill's calls, so set it only after the backfill is done.
- Real-API sync with the fake server takes ~22–24 s from tap to the new "Cập nhật lúc" line; the manual cooldown is 5 min, so
  plan real-API sync cases around ~5-minute gaps.

**Why:** each of these cost a rerun in the first E2 UI QA pass.
**How to apply:** read this before scripting UI QA for the sync button, the Garmin connect flow, or other real-API UI runs.
