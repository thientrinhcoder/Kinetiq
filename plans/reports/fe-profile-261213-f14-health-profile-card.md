# Báo cáo `fe-profile` (#263): thẻ Hồ sơ sức khoẻ và trang sửa hồ sơ

Ngày 13/12/2026, nhánh `feat/f14-fe-profile`. Hai commit: component dùng chung (`b6ac0dd`), rồi thẻ, trang sửa, bản kiểm tay và báo cáo này.

## Đã làm

1. **Component dùng chung** (commit đầu): token `attention`/`attention-soft` (kèm 8 cặp màu trong `docs/design/contrast-check.mjs`, đã `--write` lại `contrast-report.md`: 77/77 đạt; bảng §2.1 của `design-guidelines.md` có dòng mới), `Badge tone="attention"`, `SelectField`, `ChoiceGroup`, `BottomSheet` + `ConfirmSheet`, `BackLink`, `formatLabValue`, `parseDecimalInput`. Sheet "Thêm vào MH chính" giờ dùng `BottomSheet`, hành vi giữ nguyên. Trang `/toi/garmin` dùng `BackLink`.
2. **Thẻ `/toi` và `/toi/ho-so`**: thẻ sáu dòng, `Chưa nhập`, lời nhắc thiếu năm sinh/giới tính, dải "vừa lưu" (`?da-luu=ho-so&tinh-lai=1`, gỡ bằng `router.replace`), dòng **Kết quả xét nghiệm**; trang sửa đủ điều khiển, ô năm bỏ thuốc chỉ hiện khi `Đã bỏ`, chỉ gửi trường đã đổi, đổi khỏi `Đã bỏ` gửi kèm `smokingQuitYear: null`, `details[].message` của API hiện cạnh ô theo `path`, đang lưu, 503, mất mạng, tải lỗi có Thử lại, 401 gọi `refresh` phiên.
3. **Tự kiểm bằng web thật** (cổng 4932 + API 4922, tài khoản seed, Chrome headless): hồ sơ trống, lỗi client, lưu đủ trường, dải vừa lưu và gỡ tham số, đổi `Đã bỏ` sang `Chưa từng hút` (API còn `smokingQuitYear = null`), lưu khi không đổi (không gọi API, về `/toi`). Ảnh 402×874 và 430×932 ở `/private/tmp/claude-501/s/257245154436/scratchpad/shots/` (không commit). Chưa thử 503 thật và ngoại tuyến (xem Câu hỏi mở).

Tệp chính: `apps/web/src/app/toi/{health-profile-card.tsx,health-profile-copy.ts,health-profile-form.ts,health-profile-links.ts}`, `app/toi/ho-so/{page,health-profile-form}.tsx`, `lib/data-source` (thêm `getProfile`, `updateProfile`, có mock dùng `profileFixture`), `lib/api/endpoints.ts` (`profile`, `updateProfile`), `lib/api/errors.ts` (`ApiClientError.serverMessage`), `manual-tests/263-health-profile-card.md` (MT-263-01..22).

## API component dùng chung cho `fe-labs`

- `Badge`: thêm `tone="attention"` (`bg-attention-soft text-attention`); dùng với `icon={<Flag />}` hoặc `<ScanEye />`.
- `SelectField` (`@/components/ui/select-field`): `<select>` gốc; props của `select` cộng `label: string`, `hint?`, `error?`, `required?`, `children` (các `<option>`). 48 cao, `aria-describedby` lỗi trước gợi ý.
- `ChoiceGroup<V extends string>` (`choice-group`): `legend`, `name`, `value`, `options: {value, label, details?}[]`, `onChange(value)`, `hint?`, `error?`, `readOnly?`, `disabled?`, `className?`. `details` chỉ hiện khi lựa chọn đang chọn. Không có prop `id`: muốn liên kết nhảy tới nhóm thì bọc `<div id>`.
- `BottomSheet` (`bottom-sheet`): `title`, `description?`, `titleLead?`, `closeLabel`, `onClose`, `children`; lo portal, `inert`, focus tiêu đề, `Esc`, vuốt xuống, trả focus.
- `ConfirmSheet` (`confirm-sheet`): `title`, `description`, `confirmLabel`, `confirmVariant?: "primary" | "danger"`, `cancelLabel`, `onConfirm`, `onCancel`, `busy?` (khi `busy` mọi đường đóng bị chặn, nút xác nhận có vòng xoay). Nơi gọi tự quyết đóng sau khi xác nhận.
- `BackLink` (`@/components/navigation/back-link`): `href`, `children` (chữ, không gồm `‹`).
- `@/lib/format`: `formatLabValue(value)` (tối đa 2 chữ số thập phân, `1.234`, không hợp lệ `—`), `parseDecimalInput(text)` trả `number | null` (rỗng) hoặc `NaN` (sai). `1.234` được đọc là 1,234 (một dấu thập phân), `1.234,5` là `NaN`.
- Hạ tầng dữ liệu: `DataSource.getProfile/updateProfile`, `endpoints.profile/updateProfile`, `ApiClientError.serverMessage` (câu tiếng Việt nguyên văn của máy chủ, trước đây không đọc được cho 5xx).

## Lệnh kiểm và kết quả

Ở gốc worktree: `pnpm lint` (0 lỗi, 1 cảnh báo cũ ở `garmin-key-form.tsx`), `pnpm typecheck`, `pnpm test` (web 128 test chạy, 0 lỗi), `pnpm run build`: tất cả xanh. Test thật cho `parseDecimalInput`, `formatLabValue`, logic biểu mẫu (`health-profile-form.test.ts`), lời văn, đường dẫn; `it.todo` tiếng Việt cho các component.

## Lệch đặc tả

- Thời lượng qua `formatDuration` hiện `8g00p`, `7g00p` (đặc tả ghi `8g`, `7g`); giữ `formatDuration` cho thống nhất với màn Hôm nay.
- Lỗi 400 hiện nguyên câu API (quyết định 11.2 chốt sau đặc tả §4.2); lỗi client dùng đúng câu bảng §4.2.
- Thẻ và biểu mẫu là component client đọc qua `DataSource` (như hàng Garmin), không phải server component như phase-02 ghi; lý do: có chế độ mock, nút Thử lại, dải vừa lưu cần `router.replace`.
- Ô chọn nhu cầu ngủ không có `readOnly` (HTML không có); khi đang lưu giá trị bị chặn đổi.
- Chưa dùng `ConfirmSheet` ở đâu trong luồng này (đặc tả dành cho fe-labs).

## Câu hỏi mở

- API: chưa phát hiện thiếu gì. `GET /api/me/profile` trả 200 mặc định cho người chưa lưu, đúng như hợp đồng.
- Chưa thử 503 và ngoại tuyến trên trình duyệt thật (chỉ có trong bản kiểm tay MT-263-18, 19).
- Có tiến trình `node dist/main.js` PID 17381 đang chạy mà tôi không khởi động (không phải API cổng 4922/4932 của tôi); không đụng tới.
