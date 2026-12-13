# Báo cáo `fe-photo` (#267): chụp phiếu khám, soát, lưu

Ngày 13/12/2026, nhánh `feat/f14-fe-photo` (cắt từ `feat/f1.4-health-profile`). Commit cục bộ, chưa push, chưa PR.

## Đã làm

- `/toi/xet-nghiem/them?cach=chup` (`them/page.tsx` đọc `cach`, tiêu đề tab "Chụp phiếu khám"): cả luồng chạy trong
  thành phần client `photo-flow.tsx`, các bước A–E theo §8.
  - A: thẻ "Đọc số từ phiếu khám", câu `LAB_EXTRACT_CONSENT_TEXT` nguyên văn, focus vào tiêu đề; **Đồng ý** ghi
    `sessionStorage` `kinetiq.lab-consent = 1` (chỉ cờ), lần sau trong phiên vào thẳng B.
  - B: **Chụp ảnh** (ô chọn tệp `capture="environment"`), **Chọn tệp** (không `capture`), cùng
    `accept="image/*,application/pdf"`; ba mẹo chụp; **Nhập tay** mở biểu mẫu trống tại chỗ.
  - C: "Đang chuẩn bị ảnh…" rồi "Đang đọc phiếu…" (`LoadingState`, `role=status`, `aria-busy`), tên tệp và cỡ sau thu
    nhỏ; sau 20 giây đổi câu; **Huỷ** gọi `AbortController`, về B với dải "Đã huỷ đọc phiếu. Lượt này vẫn được tính, hôm
    nay bạn còn {n} lượt." ({n} = lượt trước khi gửi trừ 1, chưa biết thì bỏ vế sau). Huỷ lúc còn đang thu nhỏ ảnh
    (chưa gửi gì) chỉ ghi "Đã huỷ đọc phiếu.".
  - D: h1 "Soát kết quả", khối tóm tắt `role=status` (số chỉ số, số dòng tô vàng, lượt còn lại) đặt trên
    `LabResultsForm` với `source="photo"`, `initialValues` là kết quả đọc, `startDirty`, lời hộp rời trang "Bỏ kết quả
    vừa đọc?". Tô vàng, bỏ dòng, lưu, hộp rời trang dùng lại của biểu mẫu.
  - E: `ErrorState` `role=alert`, focus vào tiêu đề, nút xếp dọc chính trên phụ, luôn có **Nhập tay**; mô tả là câu của
    API khi có. Bảy loại theo bảng §8.6.
- Ảnh (`photo-image.ts`): `createImageBitmap` có `imageOrientation: "from-image"` (dự phòng thẻ `<img>`, object URL thu
  hồi ngay sau khi giải mã), canvas cạnh dài ≤ 2.000 px, nền trắng, JPEG 0,85, đổi tên `.jpg`; canvas thu về 0×0 sau khi
  xuất. Không giải mã được (HEIC ngoài Safari) thì "Chưa mở được tệp này … Hãy chọn ảnh JPEG hoặc chụp lại."; sau thu
  nhỏ vẫn > 5 MB thì "Tệp lớn hơn giới hạn". PDF gửi nguyên, kiểm > 10 MB trước khi gửi. Tệp chỉ nằm trong `ref` để
  **Thử lại** sau 503/mất mạng; đọc xong, lỗi khác, huỷ, rời trang thì bỏ. Không ghi gì vào `localStorage`, IndexedDB,
  Cache Storage (service worker vốn không chặn `/api/*` và yêu cầu không phải GET).
- `/toi/xet-nghiem` (`lab-results-list.tsx`): hỏi `GET .../extract/status`. Bật: hàng hai nút **Chụp phiếu khám**
  (`primary`) + **Nhập tay** (`secondary`) và câu trống "Chụp phiếu khám để Kinetiq đọc số…". Tắt hoặc không hỏi được:
  giữ như cũ (chỉ **Nhập tay**). Đang hỏi: hai khối xương cao 48 (§5.4).
- Lớp dữ liệu: `endpoints.labExtractStatus`, `endpoints.extractLabResults`; `DataSource.getLabExtractStatus()`,
  `DataSource.extractLabResults({ file, fileName }, { signal })`; `buildLabExtractForm` dựng multipart `file` +
  `consent=true`; `client.call` nhận thân `FormData` (không đặt `Content-Type` để trình duyệt thêm boundary). Mock: mặc
  định bật, 8/10 lượt, đọc 2,5 giây (huỷ được), cùng thứ tự kiểm như API, hoàn lượt khi lỗi dịch vụ, không hoàn khi huỷ;
  năm kịch bản mới `lab-extract-off|quota|down|unreadable|empty`.

## Tệp

- Mới: `apps/web/src/app/toi/xet-nghiem/photo-flow.tsx`, `photo-steps.tsx`, `photo-flow-logic.ts`, `photo-image.ts`
  và hai tệp test cùng tên; `apps/web/src/lib/api/client-form-data.test.ts`, `apps/web/src/lib/data-source/lab-extract.test.ts`.
- Sửa: `them/page.tsx`, `lab-results-list.tsx`, `lab-results-links.ts` (`labResultPhotoHref`, `isPhotoMethod`),
  `lib/api/client.ts`, `lib/api/endpoints.ts`, `lib/data-source/{api,config,index,mock,types}.ts`, các tệp test có sẵn
  (thêm ca và `it.todo`).
- Không sửa `apps/api`, `packages/*`, `apps/web/src/components/**`.
- Tài liệu: `plans/261212-1600-259-f1-4-health-profile/manual-tests/267-lab-photo-review.md` (MT-267-01 đến 29).

## Kiểm

| Lệnh (gốc worktree) | Kết quả |
|---|---|
| `pnpm lint` | 0 lỗi; 1 cảnh báo cũ ở `garmin-key-form.tsx` |
| `pnpm typecheck` | xanh |
| `pnpm test` | xanh; `apps/web` 286 test chạy (thêm 60 test thật: thu nhỏ ảnh, kiểm tệp, ánh xạ lỗi, chọn bước, huỷ, `FormData`, mock, endpoint, liên kết, không tự lưu), kèm `it.todo` tiếng Việt cho ca cần trình duyệt |
| `pnpm run build` | xanh |
| `pnpm --filter @kinetiq/api isolation:check` | 78 route, 170 lượt, 170 đạt |

Trình duyệt (Chrome headless qua CDP, 402×874 và 430×932, ảnh ở
`/private/tmp/claude-501/s/257245154436/scratchpad/fephoto/shots/`, không commit):

- API thật (DB `kinetiq_f14_photo`, không khoá): nút chụp ẩn, chỉ **Nhập tay** cả hàng; mở thẳng `?cach=chup` ra "Chưa bật
  đọc phiếu khám" (focus đúng), **Nhập tay** mở biểu mẫu trống; POST qua rewrite của Next trả 503 `FEATURE_DISABLED`, thiếu
  đồng ý 400; PDF 10,0 MB qua rewrite tới được API.
- Mock: đồng ý → Chụp ảnh (ô có `capture`) → JPEG 3024×4032 1,8 MB thành canvas 1500×2000 JPEG 0,85 (197 KB) → đang đọc →
  soát (1 dòng **Cần soát**, "Trên phiếu: Triglycerid 2,?1 mmol/L < 1,7") → bỏ HbA1c, nhập 2,1 → **Lưu 2 kết quả** → danh
  sách có dải "Đã lưu 2 kết quả của lần khám 05/12/2026.". Huỷ khi đang đọc ra đúng dải. Đóng màn soát: hộp hỏi đúng lời,
  **Tiếp tục soát** ở lại, **Bỏ kết quả** về danh sách không đổi. HEIC trên Chrome: "Chưa mở được tệp này", **Chọn tệp
  khác** mở lại ô chọn. 429, 503 (**Thử lại** gửi lại tệp đang giữ), 400, 0 dòng, tắt: đúng tiêu đề, câu, nút, focus.
  Không tràn ngang ở mọi bước. Sau luồng: IndexedDB và Cache Storage trống, `sessionStorage` chỉ có cờ đồng ý.

Hoãn (chưa có khoá Claude và phiếu thật): đọc phiếu thật, màn "lâu hơn thường lệ" với máy chủ thật, 503
`FEATURE_DISABLED` khi `status` báo bật (MT-267-16, 24, 28). Cần iPhone thật: HEIC từ Thư viện (MT-267-18). Chưa chạy
trên trình duyệt: mất mạng (MT-267-25, có test đơn vị).

Tiến trình đã dừng: API (PID 44093, cổng 4925), web chế độ api (44094) và mock (44897, cổng 4934), Chrome headless
(44329, cổng 9353). Cả ba cổng đã trống.

## Lệch đặc tả và quyết định nhỏ

- Tiêu đề màn lỗi 400 chọn theo câu của API (cùng mã `VALIDATION_FAILED`): câu bắt đầu "Chưa đọc được phiếu" là không đọc
  được; có "lớn hơn" hoặc "hơn N trang" là quá lớn; còn lại "Chưa mở được tệp này". Nếu API đổi câu, chỉ tiêu đề lệch,
  mô tả vẫn là câu của API. Mã lỗi riêng cho từng loại 400 sẽ bền hơn (việc của API).
- Mọi ảnh đều xuất lại JPEG kể cả ảnh nhỏ hơn 2.000 px, để đổi HEIC/PNG/WebP thành JPEG và bỏ EXIF (vị trí chụp).
- Object URL chỉ dùng ở đường dự phòng giải mã và bị thu hồi ngay sau khi giải mã (sớm hơn "sau khi gửi").
- Không hỏi được `status` (mạng, 500): trang danh sách ẩn nút chụp; trang `?cach=chup` vẫn cho đi tiếp và để lần gửi trả
  lỗi đúng.
- Đang hỏi `status` trên trang `?cach=chup`: `LoadingState` "Đang mở đọc phiếu khám…" (đặc tả không nêu).
- **Chọn tệp khác** mở thẳng ô chọn tệp (không về bước B); **Chụp lại** về bước B như đặc tả.
- Nút Huỷ ở bước C là `secondary` cỡ `sm` (44) như đặc tả; thẻ bước C dựng từ `LoadingState` + nút bên dưới vì
  `LoadingState` không có khe hành động.

## Câu hỏi mở

- API có nên tách mã lỗi 400 của đọc phiếu (không đọc được, quá lớn, sai loại) để FE không phải dựa vào câu chữ?
- Giữ hay bỏ màn "Đang mở đọc phiếu khám…" khi chờ `status` (thường dưới 200 ms)?
