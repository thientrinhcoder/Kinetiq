---
phase: 0
title: "Hợp đồng và nhánh tích hợp"
status: completed
priority: P0
effort: "phiên điều phối"
dependencies: []
---

# Phase 0: Hợp đồng và nhánh tích hợp

- [x] Tạo nhánh `feat/e2-garmin-sync` từ `main` (`0b39eb0`).
- [x] `packages/contracts/src/sources.ts`: `SourceConnectionStatus` (`not_connected`, `unverified`,
  `active`, `invalid`, `needs_reauth`), `SourceErrorCode` (`INVALID_KEY`, `KEY_EXPIRED`, `RATE_LIMITED`,
  `UPSTREAM_UNAVAILABLE`), `GarminConnectRequest`, `HistoryBackfill`, `SourceConnection`,
  `ConnectionCheckResult`.
- [x] `packages/contracts/src/sync.ts`: thêm `SyncStatus` (`GET /api/sync/status`) và
  `SyncCooldownError` (thân 429 có `retryAfterSec`, `nextAllowedAt`).
- [x] Fixture `fixtures/sources.ts` và thêm vào `fixtures/sync.ts`; test case `it.todo`.
- [x] `pnpm --filter @kinetiq/contracts typecheck test lint` xanh.
