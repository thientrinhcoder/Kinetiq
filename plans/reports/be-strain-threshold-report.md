# Báo cáo: ngưỡng TRIMP 0,20 (phần mã và tài liệu)

Trạng thái: DONE_WITH_CONCERNS. Mã, test và tài liệu xong. Chưa tính lại và đo lại trên `kinetiq_e3_real`
vì DB thiếu migration 0012 và 0013 (xem `evidence/strain-recompute.txt`).

## Đã đổi
- `packages/scoring/src/params/v1.ts`: `trimpMinReserve` 0,2; `ALGO_VERSION` "1.2.0".
- `packages/scoring/src/strain.ts`: hai comment ngưỡng.
- `packages/scoring/src/strain.test.ts`: thêm ca x = 0,19 cho 0 và x = 0,20 được tính; ca cũ dùng mẫu 78 bpm (x = 0,185).
- `docs/health-metrics-formula-spec.md`: §6.2, §11, §14 (1.2.0), §16.1, §17.1, đầu trang. §12.4 không có dòng về ngưỡng TRIMP để bỏ.
- `docs/spikes/score-calibration-30d.md`: mục kết quả sau đổi (cột "Sau" ghi "chưa đo").

## Chỗ khác ghi "1.1.0", không đổi (có chủ ý)
`packages/contracts/src/fixtures/scores.ts`, `scores-from-rows.test.ts`, `apps/api/src/scripts/isolation-fixtures.ts`
là dữ liệu dòng đã lưu hoặc tham số truyền tay, không đọc `ALGO_VERSION`; các `it.todo` chỉ là mô tả. OpenAPI
không chứa "1.1.0".

## Kiểm tra
`pnpm --filter @kinetiq/scoring test`: 10 file pass, 67 pass (gồm test vector §13). `pnpm lint` 0 lỗi (1 cảnh
báo có sẵn ở garmin-key-form.tsx), `pnpm typecheck`, `pnpm test`, `pnpm build` đều xanh.
