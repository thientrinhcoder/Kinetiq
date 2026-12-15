# Phase 1 E8: Spec, hợp đồng, migration

Ngày 15/12/2026, nhánh `feat/e8-recommendations`. Phase: [phase-01](../261215-1908-151-157-e8-recommendations-habit-impact/phase-01-spec-contracts-db.md).
Trạng thái: xong, mọi cổng xanh.

## Đã làm

- **Hợp đồng Zod**, export từ `@kinetiq/contracts`:
  - [`advice.ts`](../../packages/contracts/src/advice.ts): `DayAdviceSchema` (refine theo khung: `morning` đủ sáu phần đúng
    thứ tự `ADVICE_SECTION_KINDS`; `training` đúng một phần `training`; `evening` không phần nào, không kê bài, có `summary`;
    `strainSoFar` chỉ ở `training`; `availableWindows` chứa khung đang xem), `AdviceWindow`, `ADVICE_WINDOW_STARTS`,
    `AdviceSection`, `AdviceFigure`, `TrainingPrescription`, `TrainingIntensity` (`hr` có `bpm`, `rpe` không có `bpm`,
    strict), `SafetyApplied` (mã `SAFETY_RULE_CODES`, gồm `injury_<vùng>`), `EveningSummary`, `ProactiveAlert` và danh sách.
    Mã cảnh báo: `RECOMMENDATION_ALERT_CODES` thêm `rhr_very_high`, `spo2_low`; `SEE_DOCTOR_ALERT_CODES`,
    `PROACTIVE_ALERT_CODES`; đơn vị cảnh báo thêm `pct`.
  - [`agent-profile.ts`](../../packages/contracts/src/agent-profile.ts): `AgentProfile`, `PutAgentProfileRequest` (strict,
    `note` 1–80 ký tự sau trim, tối đa 10 chấn thương, bệnh nền không trùng), `DEFAULT_AGENT_PROFILE`,
    `agentProfilePregnancyIssue(pregnant, sex)`.
  - [`habit-impact.ts`](../../packages/contracts/src/habit-impact.ts): `HABIT_IMPACT` (90 ngày, 5 mẫu, 2.000 lần, ngưỡng 5/3/5,
    tối đa 2), `HabitMetricImpact` (union theo `status`; chỉ `clear` có `delta`, `ci95` không chứa 0), `HabitImpact`,
    `HabitImpactListResponse`.
  - [`weekly-summary.ts`](../../packages/contracts/src/weekly-summary.ts): `WeeklySummary` (tuần bắt đầu Thứ Hai, kết thúc
    weekStart + 6, ≤ 2 thói quen có chỉ số `clear`, cảnh báo nhóm theo mã), `WeeklySummaryListResponse`,
    `DEFAULT_WEEKLY_SUMMARY_TIME`.
  - [`today.ts`](../../packages/contracts/src/today.ts): `advice: DayAdviceSchema.nullable().optional()`; `recommendation` giữ nguyên.
- **DB** ([`health.ts`](../../packages/db/src/schema/health.ts),
  [`0023_e8_advice.sql`](../../packages/db/drizzle/0023_e8_advice.sql) sinh bằng `db:generate`, thêm comment lùi lại và khối
  RLS theo 0022): `agent_profiles`, `recommendations`, `weekly_summaries`, `proactive_alerts`,
  `notification_prefs.weekly_summary_time` (mặc định `21:00`). `healthSchema` có 27 bảng.
- **Gói `@kinetiq/agent`** ([`packages/agent`](../../packages/agent)): `readAdviceWriterConfig(env)` và `DEFAULT_ADVICE_MODEL`;
  thư mục `src/daily/`, `src/weekly/`, `src/messages/` (giữ bằng `.gitkeep`); test chỉ có `it.todo`.
- **Cách ly**: fixture B cho bốn bảng (payload qua được schema contracts, chữ mang dấu lượt chạy) và `weekly_summary_time`.
- **Tài liệu**: Spec §9 (hợp đồng mã mới, cảnh báo chủ động), phạm vi E8, §10.1 mục 3, §10.7 bổ sung, §10.8, §10.9 (ghi
  "cần người có chuyên môn y tế duyệt"), §10.10, changelog PATCH tài liệu `1.8.0 (làm rõ)`. `ALGO_VERSION` giữ `1.8.0`, lý
  do theo §12.1 ghi trong changelog. [`docs/database-schema.md`](../../docs/database-schema.md) có bốn bảng, cột mới, RLS,
  dòng migration 0023. `apps/api/.env.example` có `ADVICE_MODEL`.

## Kết quả lệnh

| Lệnh | Kết quả |
|---|---|
| `pg_dump` DB thật | `data/db-backups/kinetiq-261215-pre-0023.dump` (checkout chính); DB `kinetiq` không bị migrate |
| `db:setup` + `migrate` trên `kinetiq_e8_base` | sạch, 0000–0023 |
| `rls:check` (MT-E8-DB-01) | đạt 27 bảng |
| psql (MT-E8-DB-02) | `conditions = '{flu}'` bị `agent_profiles_conditions_check` từ chối; area `hip`, note 81 ký tự, tuần bắt đầu Thứ Ba, `llm` thiếu model, `window = 'training'`, mã `hrv_low_streak` ở `proactive_alerts` đều bị CHECK từ chối; note 80 ký tự được nhận |
| psql (MT-E8-DB-03) | A (`kinetiq_app`, `app.user_id = A`) đếm `recommendations` được 0, B được 1 |
| `isolation:check` (cổng 5210) | 100 route, 239 lượt: 239 đạt; bốn bảng mới "A thấy 0 dòng của B; B tự thấy 1 dòng" |
| `pnpm -r build`, `typecheck`, `lint`, `test` | đều mã 0 |

## Quyết định nhỏ đã tự chốt

1. **Chuyển `RecommendationAlertSchema` và `IntensityWeekSchema` sang `advice.ts`.** `today.ts` import `DayAdviceSchema`,
   nên để hai schema này ở `today.ts` sẽ thành import vòng (lỗi TDZ khi nạp module). `today.ts` xuất lại
   `RecommendationAlertSchema` cho `metrics.ts`; tên export ở gốc gói không đổi.
2. **Không ràng buộc `advice.date === date`** trong `TodayResponse`: lúc 00:00–06:59, Today của hôm nay mang tổng kết
   `evening` của hôm qua.
3. **`@anthropic-ai/sdk` `^1.20.0`**, không phải 1.21.0. Bản 1.21.0 phát hành 14/12/2026 nên còn trong
   `minimumReleaseAge` của pnpm; `pnpm install` tự thêm ngoại lệ vào `pnpm-workspace.yaml`. Tôi bỏ ngoại lệ đó để không
   nới cổng chuỗi cung ứng. 1.20.0 là bản mới nhất qua cổng và trùng bản `apps/api` đang dùng (một bản trong lockfile).
   Lên 1.21.0 khi qua cổng tuổi.
4. **Model mặc định `claude-sonnet-5-5`** khi `ADVICE_MODEL` trống, giống `LAB_EXTRACT_MODEL`.
5. **CHECK sâu hơn plan:** `injuries` kiểm vùng và độ dài ghi chú bằng `jsonb_path_exists`; `recommendations` bắt `model`
   đi cùng `llm`; `weekly_summaries` bắt Thứ Hai; `proactive_alerts.code` chỉ nhận `illness`, `rhr_very_high`, `spo2_low`.
6. **Số mẫu theo từng chỉ số** trong `HabitMetricImpact` (`withCount`, `withoutCount`), cạnh số ngày của nhóm ở mức thói
   quen: sáng hôm sau có thể thiếu HRV nhưng có Hồi phục, nên `insufficient` phải xét theo chỉ số.
7. **Ghi chú chấn thương:** `note` nullable, bắt buộc với vùng `other`.
8. **`ProactiveAlert` đặt ở `advice.ts`** (phase 6 cần hợp đồng cho route `GET /api/me/proactive-alerts` nhưng không sở hữu contracts).

## Sửa ngoài danh sách tệp (cần điều phối biết)

Thêm hai mã vào enum làm vỡ typecheck ở ba chỗ dùng `Record<code, …>` hoặc `switch` vét cạn. Phase 1 chạy một mình nên
không đụng phase khác. Tôi vá tối thiểu với câu theo Spec §9 ("nên kiểm tra với bác sĩ", không nêu bệnh):

- `apps/api/src/metrics/recovery-baselines.ts`: tiêu đề và câu của `rhr_very_high`, `spo2_low`.
- `apps/web/src/components/metrics/recovery/recovery-model.ts`: thẻ cảnh báo hai mã mới (mức `warning`), đơn vị `pct`.
- `apps/web/src/components/today/recommendation-alert.ts`: thứ tự ưu tiên đặt hai mã khuyên đi khám lên trước `illness`,
  mức `warning`, đơn vị `pct`; khối vẫn giữ câu ốm khi `illness` không đứng đầu.

Hiện `recommend()` chưa sinh hai mã này nên hành vi thật chưa đổi. Phase 5 hoặc phase 7 nên duyệt lại câu chữ theo thiết kế.

## Câu hỏi còn mở

- Ô trạng thái phase 1 trong `plan.md` chưa đổi: plan E8 không có trong plan store của `ak`, và quy tắc không cho sửa tay ô
  trạng thái. Điều phối cập nhật khi gộp.
- `Dockerfile` chưa chép `packages/agent/package.json` ở bước `manifests`. Chưa ảnh hưởng vì chưa app nào phụ thuộc gói
  này; phase 5 (worker dùng `@kinetiq/agent`) phải thêm dòng đó.
- `apps/worker/.env.example` chưa có `ADVICE_MODEL`, `ANTHROPIC_API_KEY`: thuộc phase 5 khi worker gọi Claude.
