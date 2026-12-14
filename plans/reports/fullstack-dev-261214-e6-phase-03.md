# Phase 3: journal sick days in scoring and the Today recommendation

Branch `feat/e6-sick-scoring`, based on `0854b46`. Status: completed.

## What changed

- `packages/scoring/src/score-day.ts`: `ScoreDataset` now has an optional `sickDates?: ReadonlySet<LocalDate>`.
  For every day in the window, `validateDay` gets `sick`, so sick days are left out of the 28-day baselines.
  For day D, `computeRecovery` gets `journalSick` (cap 50, flag `cap_journal_sick`) and `targetStrain` gets
  `sickJournal` (cap 8). This replaces the hard-coded `false`.
- `packages/scoring/src/full-baseline.ts`: the resting-HR baseline used by the long TRIMP series now also leaves out
  sick days. This file was not on the ownership list, but it is the same 28-day baseline. Without the change, a day's
  TRIMP would differ between the 32-day window and the 112-day series, which breaks the invariant stated in that file.
- `apps/worker/src/scores/score-store.ts`: `loadScoreDataset` calls `readSickDates(tx, userId, baselineFrom, to)`
  inside the user's `withUserContext` and passes the result as `sickDates`.
- `apps/api/src/today/recommend-input.ts`: `RecommendSources.sickDates?` is optional. Sick days are left out of the
  baselines that drive illness signs and alerts, which matches the scoring. When the viewed date is sick, the target
  Strain is recomputed with `sickJournal: true` (cap 8). This happens even when a stored target exists, because the
  stored `scores` row can predate the journal entry until the queued recompute runs.
- `apps/api/src/today/build-today-summary.ts`: reads `readSickDates(tx, userId, date − 28, date)` in the same
  transaction and passes the result to `buildRecommendInput`.
- `docs/health-metrics-formula-spec.md`: §2 (line 58), §4.3 (line 340), §6.5 (line 481) now name the journal item
  "Ốm / mệt". The §20.5 implementation note no longer says the journal is only a placeholder. It now says that only
  "Ốm / mệt" feeds the scores and that Readiness does not read "Năng lượng" yet.
- Phase file: status completed, with a Todo checklist.

## Tests

- scoring: 5 new `scoreDay` tests:
  - an empty set gives JSON-identical output to omitting the field;
  - D+1 sick leaves D unchanged;
  - D sick gives Recovery 50 with `cap_journal_sick` and a target cap of 8;
  - Sleep and Strain are unchanged when D is sick;
  - D−3 sick with outlier readings gives the same Recovery as a missing day, and a different Recovery from the
    counted day.

  Two `it.todo`s became real tests: `recovery.test.ts` for journalSick and `target-strain.test.ts` for the sick cap 8.
- api: 4 new `buildRecommendInput` tests:
  - an empty set gives deep-equal output to omitting the field;
  - a day that is not sick has no cap;
  - a sick viewed date gets cap 8;
  - a sick D−1 is excluded from the baselines but still shows in `recentReadings`.
- worker: one `it.todo` for `loadScoreDataset.sickDates`. This part needs a DB, and the existing tests for this
  function are todo too.

## Commands and results

| Command | Result |
|---|---|
| `pnpm --filter @kinetiq/scoring test` / `typecheck` / `lint` | 16 files passed, 189 tests passed; clean; clean |
| `pnpm --filter @kinetiq/worker test` / `typecheck` / `lint` | 10 passed (37 DB-backed skipped), 54 tests passed; clean; clean |
| `pnpm --filter @kinetiq/api test` / `typecheck` / `lint` | 23 passed (57 skipped), 221 tests passed; clean; clean |

The api suite needs `@kinetiq/worker` dist to be built (`pnpm --filter @kinetiq/worker build`). Without it,
`src/me/*` test files fail to resolve the package. That is an environment precondition and is unrelated to this change.

Real-data recompute: `kinetiq_e6_journal` is migrated but empty (0 rows in `scores`, `daily_metrics`, `sleeps`,
`hr_samples`). No recompute was run there, and the real `kinetiq` DB was not touched. The proof that nothing regresses
without journal data rests on the identity tests above.

## Commits

- `20cc9a3` feat(scoring): treat journal sick days as sick in daily scores
- `dc9c6b4` feat(worker): load journal sick days into the score dataset
- `e67b120` feat(api): cap today's target Strain and baselines by the sick journal
- `a35e33d` docs: name the sick journal item as the source of sick days
- the report commit follows these

## Open questions

- `apps/api/src/metrics/recovery-baselines.ts` also builds baselines with `validateDay` but does not exclude sick days.
  It was outside this phase's ownership. The baseline numbers on the metric detail pages can differ slightly from the
  scoring on users who have sick days.
- `recommend()` has no driver for journal sickness. A sick day gets the target cap of 8 but not the `illness` headline
  or items. Adding that needs a `RecommendInput` field in `packages/scoring/src/recommend/`, which is not in this
  phase's scope.
- `ALGO_VERSION` was not bumped. Output is identical without journal data, and the spec already described this rule.
