# Kết quả kiểm thử giao diện F1.3 (qa-ui), 08/12/2026

## Kết luận

Cả 13 ca MT-28 và mục #26 đều Đạt ở hai khung 402×874 và 430×932: 28/28 kết quả Đạt, 0 Không đạt. AC của #28 ("member vào /quan-tri nhận trang không có quyền") và AC của #26 ("không có lối đăng ký công khai") đều được chứng minh bằng ảnh và JSON trong `evidence/`. Không có lỗi ứng dụng nào cần chuyển sang phase 5.

## Môi trường

| Hạng mục | Giá trị |
|---|---|
| Worktree | `.worktrees/qa-ui`, HEAD tách rời `df3d0b7` (cây làm việc sạch, `.env` và `apps/api/.env` đã gitignore) |
| Database | `kinetiq_f13_qa_ui` trên `kinetiq-postgres`, cổng 5433; reset và seed Admin trước mỗi khung |
| API | `pnpm start` ở `apps/api`, cổng 4351 (build bằng `pnpm build` với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api`, `KINETIQ_API_URL=http://localhost:4351`, không lỗi, không cảnh báo) |
| Web | `next start -p 4451` từ bản build chế độ api; rewrite `/api/*` tới 4351 đã kiểm bằng `GET /api/auth/get-session` và `/api/admin/users` |
| Chế độ dữ liệu | api thật (`NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api`) |
| Trình duyệt | Google Chrome 158 (headless) qua `playwright-core` 1.65.2; `deviceScaleFactor: 2`, `isMobile`, `hasTouch`, `vi-VN`, `Asia/Ho_Chi_Minh` |
| Kịch bản | `scratchpad/qa-ui-mt28-run.cjs` (không nằm trong repo) |

## Kết quả theo ca

| Mã ca | Tên | 402×874 | 430×932 | Ghi chú |
|---|---|---|---|---|
| MT-28-01 | Admin vào Quản trị gia đình qua `/toi` | Đạt | Đạt | Dòng ở `/toi` cao ≥ 56 px, nằm sau "Hồ sơ và gia đình". Tiêu đề tab "Quản trị gia đình · Kinetiq". Lúc đầu chỉ có Admin nên hiện trạng thái rỗng, đúng thiết kế. Ngày hiển thị `08/12/2026`. |
| MT-28-02 | Tạo tài khoản thành công | Đạt | Đạt | POST chậm 1,5 giây để thấy "Đang tạo tài khoản…". Thân POST chỉ có `name`, `email`, `temporaryPassword`; phản hồi 201 với `role: member`, `mustChangePassword: true`. Ba ô được xoá; danh sách +1, dòng mới có "Chờ đổi mật khẩu", "Vừa thêm", "Tạo ngày 08/12/2026". Mật khẩu tạm đã che trong ảnh. |
| MT-28-03 | Email đã có tài khoản | Đạt | Đạt | Điều kiện: tạo Trần Thị Lan trước. Email `LAN.TRAN@kinetiq.local` báo "Email này đã có tài khoản trong gia đình.", con trỏ ở ô Email. API trả 409 `EMAIL_TAKEN`. |
| MT-28-04 | Mật khẩu tạm yếu | Đạt | Đạt | Giao diện chặn trước, không gửi request. API (gửi qua `context.request`, không phải curl) trả 400 `WEAK_PASSWORD`. |
| MT-28-05 | Lỗi từng trường | Đạt | Đạt | Ba lỗi "trống" hiện đủ; con trỏ về Họ tên. Email `khoi.nguyen@` báo lỗi định dạng. API có `role: admin` trả 400 `VALIDATION_FAILED`. |
| MT-28-06 | Mất mạng khi gửi | Đạt | Đạt | `context.setOffline(true)`: hiện "Bạn đang ngoại tuyến", không có POST nào được gửi, giá trị giữ nguyên. Bật mạng lại thì tạo được. Dùng email mới `hoang.pham@kinetiq.local` vì email phải chưa tồn tại (xem mục lệch kịch bản). |
| MT-28-07 | Danh sách lỗi và Thử lại | Đạt | Đạt | Chặn `GET /api/admin/users` bằng `page.route`: hiện "Không tải được danh sách thành viên" và nút "Thử lại"; khối Thêm thành viên vẫn dùng được. Bỏ chặn rồi bấm Thử lại thì danh sách hiện. |
| MT-28-08 | Member vào `/quan-tri` thấy trang không có quyền | Đạt | Đạt | Trình duyệt không gửi request nào tới `/api/admin/users` (đã đo bằng `page.on('request')`). Trang hiện "Bạn không có quyền xem trang này" và nút "Về Hôm nay" trỏ `/`. Gọi API bằng cookie member: GET trả 403 `FORBIDDEN`, POST trả 403. |
| MT-28-09 | Member không thấy liên kết ở `/toi` | Đạt | Đạt | Không có `a[href="/quan-tri"]`, không có "Đặt lại mật khẩu cho thành viên"; vẫn có "Đổi mật khẩu" và "Đăng xuất". |
| MT-28-10 | Chưa đăng nhập bị chuyển | Đạt | Đạt | `/quan-tri` chuyển tới `/dang-nhap?tiep=%2Fquan-tri`, không lộ nội dung. Đăng nhập Admin xong quay về `/quan-tri`. |
| MT-28-11 | Người mới đổi mật khẩu tạm | Đạt | Đạt | Đăng nhập bằng mật khẩu tạm vào `/doi-mat-khau`, không có thanh điều hướng đáy; `/quan-tri` và `/toi` đều bị đưa về `/doi-mat-khau`. Đổi xong, mật khẩu tạm bị từ chối "Email hoặc mật khẩu không đúng.". Admin (ngữ cảnh riêng) thấy dòng Khôi không còn "Chờ đổi mật khẩu". |
| MT-28-12 | `/dang-nhap` không có lối đăng ký | Đạt | Đạt | Không có liên kết `dang-ky`, không có chữ "đăng ký"/"tạo tài khoản". `/dang-ky` trả 404. |
| MT-28-13 | Tiêu chí chung trên `/toi`, `/quan-tri`, `/dang-nhap` | Đạt | Đạt | Không cuộn ngang; đúng một h1; mọi nút, liên kết, ô nhập trong vùng nội dung ≥ 44 px; nút cuối không bị thanh đáy che; axe `color-contrast` không có vi phạm. |
| #26 | Trang thử `/thu-quan-tri` (công khai) | Đạt | Đạt | Đủ bốn mục `#trang`, `#them-thanh-vien`, `#danh-sach`, `#khong-quyen`. Không có lối đăng ký. Các tiêu chí chung và axe đạt như MT-28-13. |

Tổng: 28 Đạt, 0 Không đạt (13 ca × 2 khung cộng #26 × 2 khung).

## Mục #26 (trang thử)

Ảnh chụp lại ở `evidence/26/`: `qa-toan-trang-<khung>.png` (toàn trang), `qa-trang-<khung>.png`, `qa-tao-<khung>.png`, `qa-danh-sach-<khung>.png`, `qa-khong-quyen-<khung>.png`. Các ảnh tự kiểm cũ vẫn giữ nguyên. Trang thử dùng dữ liệu nội bộ (`LiveAdminDemo`), không gọi API.

Kiểm AC "không có lối đăng ký công khai": không có liên kết `/dang-ky`, không có liên kết hay nút chữ "Đăng ký"/"Tạo tài khoản" trên `/dang-nhap` và `/thu-quan-tri`, và `/dang-ky` trả 404.

## Bằng chứng

- Ảnh: `evidence/28/MT-28-NN-<mô tả>-<402x874|430x932>.png` (46 ảnh).
- JSON: `evidence/28/MT-28-NN.json` (13 tệp), mỗi tệp có khóa theo khung, gồm request và response của mọi lượt gọi `/api/`. Cookie, `set-cookie`, `set-auth-token`, `authorization` đã thay bằng `<redacted>`; mật khẩu trong body đã che.
- Quét: không tìm thấy mật khẩu admin, mật khẩu tạm sinh ngẫu nhiên hay mật khẩu mới trong mọi JSON và ảnh của `evidence/28` và `evidence/26`. Các chuỗi dài còn lại là `challenge` của passkey (giá trị công khai của WebAuthn, không phải bí mật đăng nhập).
- Mật khẩu sinh ngẫu nhiên lưu trong `scratchpad/qa-ui-run-<khung>-secrets.env` (quyền 600), ngoài repo.

## Chỗ kịch bản lệch thực tế

- Chạy web bằng `next start` từ bản build chế độ api, không dùng `next dev`. Lý do: bản build là đúng thứ sẽ chạy; kết quả không đổi.
- MT-28-07 (api thật): thay vì dừng tiến trình api, chặn riêng `GET /api/admin/users` bằng `page.route`. Kịch bản cho phép cách này.
- MT-28-06 (api thật): dùng `hoang.pham@kinetiq.local` vì kịch bản yêu cầu email chưa tồn tại; `khoi.nguyen@` đã dùng ở MT-28-02.
- MT-28-02 và MT-28-06 dùng email và tên khác nhau để ca sau không xung đột với ca trước; mỗi khung chạy trên database reset riêng nên dữ liệu hai khung giống nhau.
- Ảnh MT-28-01 của kịch bản ghi ví dụ "Tạo ngày 14/11/2026"; giá trị thực tế là `08/12/2026` (ngày tạo Admin khi seed). Đây là ví dụ, không phải lỗi.
- Kiểm Dynamic Island: Chromium không mô phỏng được vùng tai thỏ. Chỉ kiểm được tĩnh: header dùng `pt-(--safe-top)` trong `apps/web/src/app/layout.tsx`, và `viewport-fit=cover` được đặt. Số đo h1 cách mép trên ở bảng ghi chú chỉ dùng để tham khảo: giá trị âm hoặc rất lớn là do trang đã cuộn lúc chụp.
- Playwright không tải trình duyệt riêng; dùng Chrome 158 có sẵn qua `executablePath` vì không có cache Playwright trên máy.

## Lần chạy trước và sửa kịch bản

Hai lần chạy đầu trên khung 402×874 có lỗi do chính kịch bản (không phải ứng dụng): kiểm liên kết `/toi` trước khi phiên tải xong; kiểm nút "Đã chép" trước khi React cập nhật; và `loginAs` bỏ tham số `tiep` nên sau đăng nhập không về `/quan-tri`. Lỗi thứ ba làm Admin còn đăng nhập khi MT-28-11 chạy, kéo theo các ca sau. Đã sửa cả ba và chạy lại hoàn chỉnh trên database reset. Kết quả báo cáo ở trên là của lần chạy sạch cuối cùng.

## Không đạt

Không có.

## Câu hỏi còn mở

- Ngữ cảnh chạy là Chromium desktop giả lập khung điện thoại, không phải thiết bị thật. Tương phản, vùng chạm và safe-area cần một lượt kiểm trên iPhone thật hoặc Safari trước khi phát hành, đặc biệt Dynamic Island.
- Mock mode không được chạy trong lượt này vì yêu cầu là api thật.
- Kiểm tra bằng axe chỉ phủ `color-contrast`; các mục "chưa xác định" (incomplete) có 0 ở trang quản trị và 5 ở `/thu-quan-tri` do nền chồng lớp, chưa đối chiếu thủ công.

## Trạng thái dừng

Đã dừng đúng các tiến trình do phiên này khởi động: api (cổng 4351) và web (cổng 4451). Không commit gì, không sửa mã ứng dụng.
