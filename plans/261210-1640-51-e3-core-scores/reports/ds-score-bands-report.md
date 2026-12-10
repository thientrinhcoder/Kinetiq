# Báo cáo luồng `ds-score-bands`

Nhánh `feat/e3-ds-score-bands`, ngày 10/12/2026. Story: quy tắc hiển thị điểm (dải màu, nhãn chữ).

## Đã giao

| Tệp | Nội dung |
|---|---|
| `docs/design/score-bands.md` | Bảng dải, nhãn, token, biểu tượng của Hồi phục, Giấc ngủ, Strain; quy tắc làm tròn; API; kết quả tương phản |
| `apps/web/src/components/score/score-bands.ts` | `scoreBand`, `roundScore`, `formatScore`, `scoreBandAriaLabel`, `scoreBandIcon`, `SCORE_BANDS`, `SCORE_COLOR_CLASSES`, `SCORE_BADGE_TONES`, `STRAIN_LEVEL_MIN` |
| `apps/web/src/components/score/score-bands.test.ts` | 26 test chạy thật (biên 0, 33, 34, 66, 67, 100 cho Hồi phục và Giấc ngủ; biên mức Strain), 17 `it.todo` |
| `apps/web/src/app/thu-diem/bands-section.tsx` | Mục "Dải điểm": export `BandsSection({ index? })` (kèm `default`) |
| `apps/web/src/app/thu-diem-dai/page.tsx`, `page.test.ts` | Trang xem độc lập, `noindex` |
| `docs/design/contrast-check.mjs`, `contrast-report.md` | Thêm bảng "Dải Giấc ngủ và mức Strain không chỉ dựa vào màu", sinh lại báo cáo (68/68 đạt) |
| `docs/design-guidelines.md` | Thêm một dòng trỏ tới `score-bands.md` |
| `manual-tests/59-score-bands.md` | 13 ca `MT-59-01`…`MT-59-13`, gồm chụp 402×874 và 430×932 |

## Quyết định

- **Không thêm token màu.** Mọi cặp cần dùng đã có và đạt trong `contrast-report.md`. Giấc ngủ giữ
  `sleep`, Strain giữ `strain` ở mọi dải; dải phân biệt bằng chữ và biểu tượng (nguyên tắc "xanh,
  vàng, đỏ chỉ cho hồi phục").
- **Làm tròn trước khi xếp dải**, để số và màu không lệch (66,5 → `67` xanh).
- **Ngưỡng không chép lại:** Hồi phục qua `recoveryZoneOf` (contracts), Giấc ngủ qua `SLEEP.bands`
  (`@kinetiq/scoring`). Vì vậy `apps/web` thêm phụ thuộc `@kinetiq/scoring` (`package.json`,
  `pnpm-lock.yaml`, `transpilePackages`). Nhãn và biểu tượng Hồi phục dùng chung `RECOVERY_LEVELS`.
- **Mức Strain:** 6 / 10 / 14 / 18 (`STRAIN_LEVEL_MIN` trong `score-bands.ts`); lý do ở §2 của
  `score-bands.md`.
- `apps/web/vitest.config.ts` thêm bí danh `@` → `src` để test nạp được mô-đun dùng `@/…`.

## Kiểm tra

`pnpm install`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` đều xanh (web: 26 đạt,
1716 todo). `node docs/design/contrast-check.mjs`: 68 cặp đạt. Tự chụp bằng Playwright (Chromium
1255) trên `next start -p 4732`: 402×874 và 430×932 đều `scrollWidth === clientWidth`, một `h1`,
`noindex`; ảnh tự kiểm nằm ngoài repo (evidence chính thức do QA chụp). Máy chủ đã dừng.

## Cần phiên điều phối hoặc PO xử lý

1. **Ranh giới mức Strain chưa có trong đặc tả** (bảng §6.3 chỉ có giá trị mẫu). PO cần xác nhận
   6 / 10 / 14 / 18 và nhãn "Ít vận động" (bỏ "Ngày"), rồi `po-spec` ghi vào §6.3 và, nếu muốn,
   chuyển hằng sang `params/v1.ts`.
2. **Trường `band` của API có thể lệch số hiển thị** nếu máy chủ xếp dải trên số thực chưa làm tròn
   (`RecoveryScoreDetail.value` là số thực). Đề nghị `be-recovery`/`be-sleep` xếp dải trên giá trị
   đã làm tròn số nguyên; giao diện hiện tự xếp bằng `scoreBand`.
3. `getRecoveryLevel` trong `components/ui/badge.tsx` vẫn lặp ngưỡng 67/34 (có từ trước, không thuộc
   luồng này); có thể đổi sang `recoveryZoneOf` sau.
4. Gộp với `ds-calibration`: placeholder `thu-diem/bands-section.tsx` của luồng đó sẽ xung đột với
   tệp thật ở đây; lấy bản của luồng này. `thu-diem/page.tsx` nên gọi `<BandsSection index="0N" />`.
