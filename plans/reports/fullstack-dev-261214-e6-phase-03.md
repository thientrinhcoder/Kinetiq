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

## Follow-up (coordinator request)

### 1. Metric detail baselines
`apps/api/src/metrics/recovery-baselines.ts` now leaves journal sick days out of the baselines on the metric detail
pages, the same way the score path does. The row-to-input mapping moved into a pure function,
`deviationInputsFrom(metrics, nights, sickDates)`. `readDeviationInputs` calls `readSickDates` in the same user
transaction, over `[from − 28, to]`, and passes the result in.

Tests (3 real, 1 `it.todo`):
- an empty set gives the same output as omitting it;
- a sick day keeps its readings but has no baseline values;
- the bands with a sick outlier day equal the bands when that day has no readings, and differ from the bands when the
  day is counted.

### 2. Recommendation driver
`RecommendInput.sickJournal?` makes `recommend()` pick the `illness` driver, at the same priority as illness signs
(§10.1 item 2). It reuses the existing `TRAINING.illness()` text "Nghỉ hoàn toàn, đi bộ nhẹ nếu muốn" and the
target cap of 8.

The headline is the one new string: `JOURNAL_SICK_HEADLINE` = "Bạn ghi ốm / mệt hôm nay: nên nghỉ". The existing
illness headline, "Có dấu hiệu sắp ốm…", would be false when the user logged sickness and shows no signs. The headline
is a free string in the contract, so the response shape does not change.

`buildRecommendInput` passes `sickJournal` for the viewed date. It is the only place that builds a `RecommendInput`;
the scoring demo script leaves the field out.

Tests (`recommend/journal-sick.test.ts`, 6, plus 1 in `recommend-input.test.ts`):
- `sickJournal` false gives the same output as leaving it out;
- a green-band day logged as sick gets the `illness` driver, rest, a target of at most 8, the journal headline, and
  passes the schema;
- the weekly intensity line only reports what is missing;
- sickness wins over the HRV alert and the red band;
- illness signs without a journal entry keep the old headline;
- with no Recovery, the result is still `insufficient_data`.

### 3. `ALGO_VERSION` bumped to 1.8.0
Spec §12.1 classes this as MINOR. A sick journal entry is a new optional input that changes Recovery, target Strain,
the baselines and the recommendation for valid inputs, which is "thêm thành phần tuỳ chọn". It is not PATCH, because
PATCH requires no change in output for valid inputs. The precedent is 1.4.0 and 1.5.0.

Updated `params/v1.ts`, the spec header, the §10 scope note and a new changelog row for 1.8.0. No test or source file
hard-codes "1.7.0". Consequence: when this is deployed, the startup history recompute runs again for every user under
1.8.0. Scores stay identical where there is no journal data.

`docs/deployment-beta.md` mentions 1.7.0 only as the history of the earlier deploy, and was not in my edit list.

### Commands after the follow-up
`pnpm --filter @kinetiq/{scoring,worker,api} test`, `typecheck` and `lint` all exit 0:
- scoring: 195 tests pass;
- worker: 54 tests pass;
- api: 225 tests pass.

### Follow-up commits
- `eea0ffc` feat(api): leave journal sick days out of metric detail baselines
- `7c1550f` feat(scoring): make a sick journal day drive the illness recommendation
- `5d437d5` feat(scoring): bump algo_version to 1.8.0 for journal sick days

## Open questions

- The sick-day headline adds one new string, "Bạn ghi ốm / mệt hôm nay: nên nghỉ". The design or PO may want to
  adjust the wording.
- On deploy, 1.8.0 triggers a full history recompute for every user.
- The paragraph "§10.6 và §10.7 chưa làm" in the spec's §10 scope note is older than E5 and still says §10.6 is not
  done. It was left as is because it is outside this change.
