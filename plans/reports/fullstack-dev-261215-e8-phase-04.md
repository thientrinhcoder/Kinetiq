# Báo cáo: tác động thói quen (Spec §10.7), 15/12/2026

Nhánh `feat/e8-habit-impact`, chỉ commit cục bộ. Trạng thái: xong.

## Đã làm

- `packages/scoring/src/habit-impact.ts`: hàm thuần `habitImpacts`, bootstrap 2.000 lần với PRNG mulberry32 có hạt
  giống FNV-1a từ `(userId, itemId, today, metric)`, ngưỡng lấy từ `HABIT_IMPACT` của contracts.
- `packages/scoring/src/habit-impact-copy.ts`: câu "liên quan tới", danh sách từ cấm và `hasForbiddenWord`. Hàm này
  khớp theo ranh giới chữ Unicode, nên `độ`, `dò` không bị tính là `do`.
- `apps/api/src/me/habit-impacts.controller.ts`, `habit-impacts.service.ts`: `GET /api/me/journal/habit-impacts`.
  Route đọc qua `UserContextService` (RLS) và lọc theo `session.user.id`. Kết quả được kiểm bằng
  `HabitImpactListResponseSchema` trước khi trả.
- `me.module.ts` đăng ký route; `isolation-rules.ts` có quy tắc `session` cho route mới.
- Test: `it.todo` tiếng Việt cho ca thường, ca biên và ca lỗi. Các ca đã hiện thực gồm Bia 7/21 cho `clear`, cùng đầu
  vào cho cùng kết quả, mục riêng tư, hiệu năng, quét từ cấm và định dạng số.

## Chữ ký để phase khuyến nghị và tổng kết tuần dùng lại

```ts
import { habitImpacts, habitImpactWindow, isHabitImpactItem, strongestClearMetric } from "@kinetiq/scoring";

habitImpacts(input: HabitImpactsInput): HabitImpactListResponse

interface HabitImpactsInput {
  userId: string;
  today: string;                       // YYYY-MM-DD giờ Việt Nam; cửa sổ [today − 89, today]
  items: HabitImpactItemInput[];       // { id, key, name, category, kind, enabled, isPrivate, archived }
  days: HabitImpactDayInput[];         // { date, status: "filled" | "skipped" }
  entries: HabitImpactEntryInput[];    // { date, itemId }
  mornings: HabitImpactMorningInput[]; // { date (= D + 1), recovery, hrv, sleep }, null khi thiếu
}
```

- Hàm tự bỏ mục riêng tư, mục đã tắt, mục đã lưu trữ, `sick`, `scale` và `note`. Nơi gọi có thể truyền nguyên danh mục.
- Lấy thói quen cho khuyến nghị: lọc `items` có `sentence !== null`. Xếp theo
  `|delta| / HABIT_IMPACT.thresholds[metric]` của `strongestClearMetric(item.metrics)` và lấy tối đa
  `HABIT_IMPACT.maxInAdvice` (2). `sentence` là câu dùng ngay được, ví dụ:
  `Bia liên quan tới HRV sáng hôm sau thấp hơn trung bình 9 ms (7 lần có, 21 lần không).`
- Trong API (khuyến nghị theo khung giờ): `readHabitImpactInput(tx, userId, today)` trong
  `apps/api/src/me/habit-impacts.service.ts` đọc đủ đầu vào trên `tx` của giao dịch đang mở, rồi truyền kết quả cho
  `habitImpacts(...)`. Cách khác là inject `HabitImpactsService` và gọi `list(session)`; cách này dùng ngày hôm nay.
- Trong worker (tổng kết tuần): worker không import được code API. Worker phải tự đọc theo cùng luật trong
  `readHabitImpactInput`: mục đang bật, không riêng tư, chưa lưu trữ; `journal_days` và `journal_entries` trong cửa
  sổ; `scores` (`recovery`, `sleep`, mỗi ngày một phiên bản theo `pickAlgoVersion`); `daily_metrics.hrv_night_avg_ms`
  (garmin) trong `[from + 1, today + 1]`. Sau đó worker gọi `habitImpacts` với `today` là ngày tổng kết.

## Kiểm chứng

- `@kinetiq/scoring` qua `typecheck`, `test` (202 qua, 320 todo), `lint` và `build`.
- `@kinetiq/api` qua `typecheck`, `test` (274 qua, 909 todo), `lint` và `build`. `pnpm -r typecheck` cũng qua.
- Đo hiệu năng: 60 mục × 90 ngày mất khoảng 55 ms một lần, sau khi viết PRNG thẳng trong vòng lặp bootstrap.
- `isolation:check` chạy trên DB thử `kinetiq_e8_habit` (migrate tới 0023, đã cấp quyền bằng
  `sql/grant-app-privileges.sql`), cổng 5214: 101 route, 241 lượt, tất cả đạt. Với route mới, A nhận 200 và thân không
  có dữ liệu của B; khách nhận 401. DB `kinetiq` thật không bị chạm.

## Còn thiếu, ngoài phần file được giao

- `apps/api/src/openapi/openapi-document.ts` chưa khai báo route mới, và test OpenAPI vẫn đếm 13 route nhật ký. Phase
  hợp nhất cần thêm `GET /api/me/journal/habit-impacts` với `HabitImpactListResponseSchema`.
- Manual test MT-E8-API-20…23 với nhật ký thật để lại cho phase kiểm chứng.

## Câu hỏi còn mở

- Ngày `filled` trước khi mục được tạo vẫn được tính vào nhóm Không, đúng như Spec. Với mục mới thêm, nhóm Không có thể
  chứa cả những ngày người dùng chưa thể ghi mục đó. Có nên chỉ tính từ `journal_items.created_at` không? Việc này cần
  chủ dự án quyết.
