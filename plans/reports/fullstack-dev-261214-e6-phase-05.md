# Báo cáo: Giao diện nhật ký hằng ngày

Ngày 14/12/2026, nhánh `feat/e6-journal-web` (tách từ `b856fca`, đã gộp `e619303` của `feat/e6-daily-journal` để
dùng hợp đồng cuối và mã lỗi `CONFLICT`). Trạng thái: xong phần FE; chưa chạy với API thật (phase 6).

## File

| File | Nội dung |
|---|---|
| `apps/web/src/lib/data-source/types.ts` | 13 hàm nhật ký trong `DataSource` |
| `apps/web/src/lib/data-source/api.ts` | `journalEndpoints` khai báo bằng `defineEndpoint` ngay trong tệp (không sửa `lib/api/endpoints.ts`, ngoài phạm vi); suggestion 404 trả `null`; prompt nhận JSON `null`; skip, xoá, sắp xếp nhận cả thân rỗng lẫn bản ghi |
| `apps/web/src/lib/data-source/mock.ts` | 21 mục có sẵn, tám mục bật như ảnh thiết kế, lịch sử 14 ngày mẫu, lời nhắc theo giờ trình duyệt, 409 `CONFLICT`; kịch bản `no-data` là danh mục mới (bốn mục bật sẵn), chưa có ngày nào |
| `apps/web/src/components/journal/journal-logic.ts` (+ test) | Ngày nhật ký (mốc 04:00), `?ngay=`, tiêu đề form, nhóm và thứ tự, giá trị form, request PUT, lỗi 400 theo mục, tóm tắt ngày, khoá `localStorage`, điều kiện mở tấm |
| `apps/web/src/components/journal/journal-catalog-logic.ts` (+ test) | Dòng danh mục, sắp xếp trong nhóm, tấm sửa và thêm mục, giờ nhắc 18:00–23:30 bước 15 phút |
| `components/journal/journal-switch.tsx`, `journal-check-row.tsx`, `journal-scale-input.tsx`, `journal-amount-input.tsx`, `journal-note-input.tsx`, `journal-field-error.tsx`, `journal-saved-notice.tsx`, `journal-dose-fields.tsx`, `journal-dose-sheet.tsx` | Thành phần mục 2.2 của thiết kế |
| `components/journal/journal-form.tsx` | Thân form dùng chung tấm và trang |
| `components/journal/journal-backfill.tsx`, `journal-history.tsx`, `journal-prompt-host.tsx`, `journal-catalog-row.tsx`, `journal-item-sheet.tsx`, `use-online.ts` | Điền bù, lịch sử, host lời nhắc, dòng và tấm danh mục |
| `apps/web/src/app/nhat-ky/page.tsx`, `journal-page-panel.tsx` | `/nhat-ky` |
| `apps/web/src/app/toi/nhat-ky/page.tsx`, `journal-catalog-panel.tsx` | `/toi/nhat-ky` |
| `apps/web/src/app/toi/page.tsx` | Khối "Nhật ký" với dòng "Danh mục nhật ký" |
| `apps/web/src/app/layout.tsx` | Gắn `JournalPromptHost` sau `AuthGate`; host tự kiểm `session.status === "authenticated"` |

## Hành vi đã kiểm (Playwright, mock, 402×874)

- 22:10, hôm nay trống: tấm "Nhật ký tối nay · 14/12/2026", tám mục, cao 718 px, không cuộn trong tấm.
- Chip Kẽm → tấm "Liều Kẽm" → 25 → "Dùng liều này": chip "25 mg", mục tự tích, `Esc` chỉ đóng tấm trên cùng.
- Lưu (Kẽm, Giãn cơ, Năng lượng 4, Nước 1800): tấm đóng, "Đã lưu nhật ký 14/12/2026"; sang `/nhat-ky` thấy "Đã ghi 4 mục…",
  ô nước hiện `1.800`. Cả luồng khoảng 1,7 giây tự động.
- 07:40, hôm qua trống: tấm điền bù ba nút, tóm tắt ngày 12/12; `/nhat-ky` có thẻ điền bù dưới `h1`.
- `/nhat-ky?ngay=2026-12-13&dung-lai=1`: tiêu đề "Nhật ký ngày 13/12/2026", khối "Đã điền sẵn từ ngày 12/12…", mục đã tích.
- Danh mục: "Đưa Magie lên" đọc "Đã đưa Magie lên vị trí 1 trong Thực phẩm chức năng."; bật Canxi; thêm "Vitamin C" 500 mg
  rồi focus về "Sửa Vitamin C"; "Lưu trữ mục" mở hộp xác nhận chồng lên.
- Không cuộn ngang ở cả năm màn; không phần tử bấm được nào dưới 44×44 (ô tích 24 px nằm trong nhãn cao 52 px).

## Lệch so với thiết kế

- **Giờ nhắc là `<select>` 23 lựa chọn** trong hộp `h-11 w-24`, không phải `<input type="time" step="60">`: quyết định PO 11
  chỉ cho 18:00–23:30 bước 15 phút, mà `input time` của iOS bỏ qua `min`, `max`, `step`. Giờ đã lưu ngoài danh sách vẫn
  hiện để không đổi ngầm.
- **Tóm tắt ngày**: bốn mục trở xuống kể hết, nhiều hơn thì ba mục rồi "và N mục khác" (khớp ảnh lịch sử; ảnh điền bù
  kể bốn mục với sáu mục, mâu thuẫn với mục 5.1 nên theo quy tắc chung).
- **`aria-current="page"` trên dòng lịch sử** chưa có: `ListRow` không nhận thuộc tính này và `list-row.tsx` ngoài phạm vi.
- Form hiện thêm mục **đã tắt nhưng ngày đó có ghi**, để lưu lại ngày cũ không xoá entry của mục vừa tắt (PUT thay cả ngày).
- Nút **Bỏ qua ngày này** trên trang chỉ hiện khi ngày `empty` (ngày đã điền bỏ qua sẽ nhận 409).
- Thứ tự mục trong ảnh (Cà phê thứ ba, Năng lượng trước Nước) là dữ liệu mẫu; code theo `sortOrder` của bộ mục có sẵn.
- Đi sang `/nhat-ky` khi tấm đang mở: tấm ẩn và ghi khoá `localStorage` như "Để sau".

## Lệnh và kết quả

| Lệnh | Kết quả |
|---|---|
| `pnpm install`, build `contracts`, `db`, `scoring`, `sources` | đạt |
| `pnpm --filter @kinetiq/web test` | đạt: 35 file, 482 qua, 2.707 todo (nhật ký: 2 file mới) |
| `pnpm --filter @kinetiq/web typecheck` | đạt |
| `pnpm --filter @kinetiq/web lint` | 0 lỗi (1 cảnh báo có sẵn ở `garmin-key-form.tsx`) |
| `pnpm --filter @kinetiq/web build` | đạt, có `/nhat-ky` và `/toi/nhat-ky` |
| `next dev -p 4317` với mock + Playwright (`playwright-core` của codex runtime, chrome-headless-shell) | ảnh và luồng như trên; đã dừng máy chủ dev |

## Commit

- `596c08c` feat(web): add journal calls to the api and mock data sources
- `4e8b87b` feat(web): add the daily journal form, catalog and evening prompt
- Commit báo cáo và trạng thái phase: SHA cuối trong phản hồi bàn giao.

## Câu hỏi còn mở

- Mock không giữ dữ liệu qua lần tải lại trang (giống các nhóm mock khác); kiểm thử thật cần API (phase 6).
