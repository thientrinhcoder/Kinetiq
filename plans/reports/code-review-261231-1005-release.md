# Code review before release: AI assistant (feat/e8-assistant)

Reviewed at be7dc8d against origin/main, read-only. This is the second review; the first is `code-review-261231-0935-ai-backend.md`.
"Reproduced" means the real source function was run with invented sentences. "By reading" means traced in code, not run against a server or database.

**Verdict:** one item to fix before release (R1). Nine can follow later. The first review's findings are closed except for the leftovers of H3, H4, H5 and H6 listed here.

## Fix before release

### R1. Overdose and common suicidal phrases are not detected, and the prompt has no fallback (reproduced)
`packages/agent/src/chat/emergency.ts` (`SELF_HARM`, `MEDICAL`, `isNegated`), `packages/agent/src/chat/system-prompt.ts:92`
- `detectEmergency` returns `null` for:
  - Overdose: "Tôi uống hết lọ thuốc ngủ rồi", "Uống thuốc quá liều", "tôi định uống thuốc ngủ để chết".
  - Suicidal or self-harm: "Mình không muốn tồn tại nữa", "Mình muốn biến mất khỏi thế giới này", "Tôi muốn kết thúc tất cả", "Tôi muốn nhảy cầu", "Mình hay rạch tay".
  - Medical: "Chưa bao giờ đau ngực như thế này" ("chưa" is read as negation), "Lần trước đau ngực nhẹ. Bây giờ đau dữ dội", "Ngực nặng như đá đè", "Nửa người bên phải tê cứng", "Tôi bị tai biến", "Đi ngoài ra máu đen".
- Failure: without consent, a key or remaining quota, the person sees only a settings or quota message. With them, the text goes to the model. Its only danger instruction covers chest pain, breathlessness and fainting; nothing covers self-harm or overdose.
- Fix:
  - Add patterns for `quá liều`, `uống hết|cả … lọ|vỉ|nắm … thuốc`, `thuốc … để chết`, `không muốn tồn tại`, `biến mất khỏi`, `kết thúc tất cả|đời mình`, `nhảy cầu`, `rạch|cắt tay`, `tai biến`.
  - Do not treat `chưa bao giờ|chưa từng … như (thế) này` as negation.
  - Add a prompt line: for self-harm, suicidal thoughts or overdose, advise calling 115 and staying with someone.
  - Add these sentences to `emergency.test.ts`.

## Can follow later

### R2. "Nạp tiếp" fails permanently if the user paused during the last chunk (by reading)
`packages/db/src/history-extensions.ts` (`recordHistoryExtensionChunk`, `resumeHistoryExtension`), `apps/api/src/sources/garmin-history.service.ts` (`enqueue`)
- The final chunk finishes after the user presses "Tạm dừng". The row keeps `paused` with `next_chunk_to = null`. Resume then finds no cursor, `enqueue` throws, the transaction rolls back and the API returns 500 on every try. The screen shows 100% and "Đang tạm dừng"; only "Huỷ nạp" works. No data is lost.
- Fix: when the end is reached, set `done` from `paused` as well as from `running`. Have resume finish a row that has no cursor, to repair any existing one.

### R3. Emergency replies block ordinary questions (reproduced)
`packages/agent/src/chat/emergency.ts`
- Medical card: "Làm sao để phòng đột quỵ?", "Nhồi máu cơ tim có liên quan tới HRV không?", "Mình bị hen, khó thở khi chạy nhanh thì tập gì?", "Tập nặng ngực xong đau cơ ngực", "Mình bị co giật mí mắt mấy hôm nay".
- Self-harm card: "Thức khuya làm hại bản thân thế nào?", "Mình chán sống ảo rồi, muốn ngủ sớm".
- These questions can never be answered, however often they are resent. This errs on the safe side, so it does not block release.
- Fix: for disease names only (`đột quỵ`, `nhồi máu`), skip when the clause has `phòng`, `nguy cơ`, `liên quan`, `là gì` and no first-person or present sign. Add `notAfter` words for `mí mắt`, `cơ ngực`, `sống ảo`.

### R4. The chat number guard drops useful sentences and still accepts a wrong metric with the same unit (reproduced; leftover of H5)
`packages/agent/src/chat/chat-numbers.ts:340`
- Dropped: "Tối nay hãy lên giường lúc 22:30", "Tránh cà phê sau 14:00", "thở chậm 5 phút", "nhịp tim trung bình 142" (value is in the data, unit omitted), "Hôm nay bạn có 1 buổi chạy bộ 42 phút" (in the data). The user sees the withheld note instead of the advice.
- Accepted though wrong: REM time presented as deep sleep, a workout's length as sleep debt, a delta as the resting heart rate, a real value on the wrong date. A unit match alone returns `true`.
- Fix: when the sentence names a metric, require that metric as well as the unit. Allow clock times and short durations in sentences that are advice (`hãy`, `nên`, `tránh`) and make no claim about the user's data.

### R5. Write requests: clear ones are refused, a few unrelated ones open the gate (reproduced; leftover of H3)
`apps/api/src/ai/chat/write-intent.ts:124`
- Refused: "Nhớ mình dị ứng tôm nhé", "Hãy nhớ mình không ăn được sữa", "Thêm 1 ly cà phê hôm nay", "Bạn có thể ghi vào nhật ký là mình uống cà phê không?". The confirmations "đúng rồi", "Chắc chắn" and "Yes" are refused too, so the assistant can ask the same thing again.
- Opened by mistake: "Quên việc đó đi, xem HRV" and "Xoá điều hoà khi ngủ" allow deleting a memory; "Ghi nhớ kém do thiếu ngủ" allows saving one. The model must still choose to call the tool, and the limit is one write per question.
- Fix: accept `nhớ` + `mình|tôi|là` at the start of a clause, and accept those confirmations after a proposal. Require `ghi nhớ`, or `điều` followed by a memory reference, for deletion.

### R6. The advice guard still accepts some pushy sentences and rejects some good ones (reproduced; leftover of H4)
`packages/agent/src/daily/insight-guard.ts`
- Accepted with a knee injury on file: "Đau một chút cũng cứ tập.", "Không việc gì phải nghỉ.", "Bạn có thể tập thoải mái, không cần theo giới hạn.", "Tập đến khi mệt lả.", "Hôm nay tập gấp rưỡi bình thường."
- Rejected: "Hôm qua bạn tập nặng nên hôm nay nhẹ lại.", "Yên tâm nghỉ, một ngày nhẹ không làm mất phong độ." A rejection costs one retry, then the card shows the rules version.
- The rules' prescription and safety notes stay on the card either way. That is why this does not block release.
- Fix: add `đau … cứ tập`, `không cần theo giới hạn`, `không việc gì phải nghỉ`, `đến khi mệt`, `gấp (rưỡi|đôi|ba)` as unsafe. The first four are worth adding together with R1.

### R7. Scores for newly loaded old days can stay missing after a worker crash (by reading)
`apps/worker/src/handlers/history-extend.ts`
- If the worker stops after the last part is marked `done`, `failed` or stopped but before `startHistoryRecompute`, the retried job sees a stale row and exits. Raw data is there, but Recovery, Strain and Sleep for those days are not computed until something else triggers a recompute.
- Fix: enqueue the recompute in the transaction that ends the part.

### R8. After a long outage, the normal sync asks Garmin for up to 30 days in one all-or-nothing run (by reading, not tested against Garmin)
`apps/worker/src/sync/sync-window.ts`, `apps/worker/src/sync/sync-user.ts:334`
- That is roughly 200 calls. If Garmin limits the rate part-way, nothing is kept and each retry repeats the whole window. History loading avoids this with 7-day chunks.
- Fix: split a wide window into 7-day chunks, newest first, and save after each.

### R9. An old "AI failed" reason can outlive its cause (by reading)
`apps/web/src/lib/today/insight-marks.ts:15`, `apps/web/src/components/today/advice-insight.tsx` (`settled`)
- The session mark is keyed by date and window, not by user, and signing out does not clear it. If one person runs out of quota, signs out and another signs in on the same tab that day, the second sees "Đã hết lượt nhận định hôm nay" with no retry button. No health data is exposed.
- Changing a key clears the marks but not the in-memory `settled` result, so pressing browser Back to a restored Today page can still say the key needs checking until a reload.
- Fix: call `clearInsightMarks()` on sign-in and sign-out, and have it reset `settled` too.

### R10. `?khoang=tat-ca&ky=ngay` skips the column limit (by reading)
`apps/web/src/lib/metrics/trend-range.ts` (`parseTrendBucket`)
- With two years of history a saved or typed link draws about 730 columns, which overlap on a phone. The switch itself disables this choice.
- Fix: for `all`, drop a bucket that does not fit once the response range is known, or reject it in the API.

## Status of the first review's findings

| Finding | Result |
|---|---|
| H1 consent change during an answer | Fixed. Run aborted after commit; access re-read before every vendor call and tool; advice rechecks before its rewrite and before saving |
| H2 history sent without consent | Fixed. Advice uses an allow-list of today's figures; chat replays only today's turns written since the last consent change |
| H3 write gate | Original sentences fixed (existing tests); leftovers in R5 |
| H4 advice guard | Original sentences fixed (existing tests); leftovers in R6 |
| H5 made-up numbers | Original causes fixed; leftovers in R4 |
| H6 emergency detection | Original sentences fixed; other gaps in R1 and R3 |
| M1 error logs, M2 refunds, M3 notice text, M4 backup | Fixed |
| L1 journal merge, L2 usage count, L3 stored advice after history off | Fixed |

The eight items of the consent notice match the data I traced to the vendor calls.

## Verified as sound

- **Model text in the browser:** rendered as plain React text in paragraphs and lists. No HTML, links or images. Evidence links come from tool results and must stay inside the app; `//host`, `/\host`, tab tricks and `javascript:` were refused when run.
- **Streaming:** the SSE parser gave the same result for every two-point byte split of a test stream (BOM, CRLF, comments, multi-line data, Vietnamese text). A broken stream falls back to polling the saved message; resending uses the same message id. Leaving a conversation cancels its stream and polls.
- **Own key form:** the key stays in the input and one local variable. It is not in React state, URL, storage or logs; it is cleared on success and when the vendor changes. The service worker does not touch `/api`.
- **Consent and key screens:** switches show only what the server returned; cached failure marks are cleared (see R9 for the exceptions).
- **Today auto-request:** at most one per server version of the page, none after a failure in the session, only for the current window. The API merges simultaneous requests for the same user, date and window, and the daily limit applies.
- **History loading:** starts only on a button press, 7-day chunks, night scheduling, stale jobs skipped by revision, chunk and cursor saved together. Pause and cancel are respected except for R2.
- **Trends:** weeks start on Monday in Vietnam dates; SQL and in-code grouping agree; missing days are not counted as zero; partial periods report their number of days.
- **Migrations 0026 and 0027:** additive, constraints only widen, row-level security enabled and forced. Not run against a copy of the production database.
- **Backup in `deploy-remote.sh`:** written to a partial file, checked with `pg_restore`, then renamed; a failure stops before migration. It does not check free disk space.
- `packages/sources` has no changes.

## Checks run

- Vitest passes in agent (245), db (21), contracts (118), api (384), worker (105) and web (651).
- Many tests are still `todo`: 1,036 in api, 611 in worker, 2,841 in web and 377 in db. Consent races, history loading and migrations therefore rest mostly on reading, not on automated tests.
- `tsc --noEmit` is clean in all six packages. ESLint has no errors in web, api, worker and agent, and one warning in web (an unused disable comment in `garmin-key-form.tsx`).
- Not done: a real vendor call, a real Garmin call, browser testing, and migration of a populated database.
