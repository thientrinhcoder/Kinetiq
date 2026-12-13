---
phase: 3
title: "Chụp phiếu, soát, lưu"
status: completed
priority: P1
effort: "1 luồng"
dependencies: [2]
---

# Phase 3: Chụp phiếu, soát, lưu

## `fe-photo` (#267)

`apps/web/src/app/toi/xet-nghiem/photo-*.tsx` và nút **Chụp phiếu khám** trên trang xét nghiệm (ẩn khi
`extractEnabled = false`):

1. Câu đồng ý của #260 hiện trước lần chọn tệp đầu tiên trong phiên; **Đồng ý** mới mở chọn tệp.
2. `<input type="file" accept="image/*,application/pdf" capture="environment">` cho **Chụp ảnh**, bản
   không `capture` cho **Chọn tệp**.
3. Ảnh: vẽ lên canvas, thu cạnh dài ≤ 2.000 px, xuất JPEG chất lượng 0,85. HEIC: nếu trình duyệt không
   giải mã được thì báo "Hãy chọn ảnh JPEG hoặc chụp lại" (Safari iOS thường tự đổi sang JPEG khi chọn
   từ thư viện). PDF gửi nguyên tệp.
4. Gửi multipart kèm `consent=true`; hiện trạng thái đang đọc, nút **Huỷ** dùng `AbortController`.
5. Kết quả mở `lab-results-form.tsx` với `initialValues` (`source: "photo"`); dòng `confidence: low`
   hoặc `value: null` tô vàng kèm `rawText` để người dùng đối chiếu; bỏ được từng dòng; **Lưu** gọi
   `POST /api/me/lab-results`. Rời trang trước khi lưu thì hỏi xác nhận; không lưu gì tự động.
6. Lỗi 400, 429, 503 hiện câu của API và nút **Nhập tay** mở biểu mẫu trống.

Ảnh không được giữ trong `localStorage`, IndexedDB hay cache của service worker; giải phóng object URL
sau khi gửi.

- [x] Luồng đủ bước; `it.todo` cho thu nhỏ ảnh, đồng ý, lỗi, không lưu tự động
- [x] `manual-tests/267-lab-photo-review.md`
