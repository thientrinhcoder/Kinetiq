# Kinetiq: backlog Epic / Feature / User Story

Ngày: 14/11/2026 · Trạng thái: bản nháp chờ duyệt, chưa tạo gì trên GitHub.

Nguồn: [kế hoạch](../261114-1052-family-health-tracker/plan.md),
[báo cáo brainstorm](./brainstorm-261114-1705-family-health-tracker.md),
[đặc tả công thức](../../docs/health-metrics-formula-spec.md), cùng bốn bản rà soát độc lập theo
vai trò: chuyên môn sức khoẻ, thiết kế, front-end, back-end.

## Cách đọc

- Ba tầng: **Epic** (năng lực sản phẩm) → **Feature** (một phần dùng được) → **Story** (việc của
  một team, xong trong một iteration).
- Mỗi story: `[Team · Cỡ · Ưu tiên]`. Team: `PO`, `DS` (Design), `FE`, `BE`. Cỡ: XS ≤ 1 ngày, S 1–2
  ngày, M 3–5 ngày, L 1–2 tuần. Ưu tiên: P0 bắt buộc cho bản gia đình đầu tiên, P1 hoàn thiện bản
  gia đình, P2 mở rộng.
- "AC" là tiêu chí chấp nhận. "Spec §n" là mục n của đặc tả công thức; story không chép lại con số
  của đặc tả.
- Story PO là việc phân tích và chốt quy tắc; nó chặn các story DS, FE, BE cùng feature.

## Ánh xạ sang GitHub Project

| Tầng | Trên GitHub | Trường Project |
|---|---|---|
| Epic | Issue có nhãn `epic` | Priority, Target date |
| Feature | Issue loại `Feature`, là sub-issue của Epic | Priority, Iteration |
| Story | Issue loại `Task` có nhãn `story`, là sub-issue của Feature | Team, Priority, Size, Iteration |

Trường Team của project có Product, Design, Engineering; FE và BE cùng là Engineering nên phân biệt
bằng nhãn `fe`, `be`. Milestone theo giai đoạn của kế hoạch: M1 Spike, M2 Nền tảng và Hôm nay,
M3 Chỉ số, M4 Nhật ký và Telegram, M5 Trợ lý AI, M6 Gia đình và Audit, M7 Mở rộng.

## Tiêu chí chấp nhận chung (áp cho mọi story DS và FE)

- Không cuộn ngang ở 402×874 và 430×932; nội dung không nằm dưới Dynamic Island; thanh điều hướng
  cộng `safe-area-inset-bottom`.
- Vùng chạm ≥ 44×44 pt; chữ thường tương phản ≥ 4,5:1, chữ lớn và nét biểu đồ ≥ 3:1 trên nền tối.
- Màu không là tín hiệu duy nhất: trạng thái hồi phục luôn kèm chữ hoặc biểu tượng.
- Vòng điểm và biểu đồ có nhãn cho trình đọc màn hình; tôn trọng `prefers-reduced-motion`.
- Định dạng: `7g12p`, `45p`, `22:45`, `14/11/2026`, `58 ms`, `72%`, `12,4`, `8.432 bước`, `12–14`,
  `+4 ms`; tuần bắt đầu Thứ Hai; múi giờ `Asia/Ho_Chi_Minh`; toàn bộ lời văn tiếng Việt.

---

## E0. Spike dữ liệu Garmin (M1, P0)

Mục tiêu: biết chắc API gói Personal trả gì trước khi dựng app.

Cập nhật 14/11/2026 sau spike: Garmin gộp dữ liệu mọi thiết bị theo tài khoản (Fenix khi tập, Cirqa
khi ngủ là hai thiết bị của cùng một người), nên đơn vị là **tài khoản**, không phải thiết bị.
Kết quả: [báo cáo spike](../261114-1052-family-health-tracker/reports/garmin-field-matrix.md),
[danh mục dữ liệu](../../docs/garmin-connect-data-catalog.md).

**F0.1 Kéo thử và bảng trường**
- [PO · XS · P0] Lấy API key Personal cho tài khoản Garmin (một key mỗi tài khoản, dùng cho mọi thiết bị của tài khoản). AC: key hoạt động với script `spike:pull`.
- [BE · S · P0] Kéo 30 ngày cho một tài khoản, lưu JSON thô. AC: đủ thư mục dữ liệu của tài khoản; `git status` không thấy `data/` hay `.env`.
- [BE · S · P0] Sinh bảng trường đối chiếu mục 4.6, đo độ sâu lịch sử và giới hạn tần suất. AC: có `garmin-field-matrix.md` kèm mã lỗi khi vượt giới hạn.
- [BE · S · P0] Thử adapter dự phòng cho đúng các trường thiếu. AC: ghi rõ trường nào đi đường nào và rủi ro đăng nhập. (Không cần: đủ bốn đầu vào bắt buộc.)

**F0.2 Quyết định và hệ quả**
- [PO · XS · P0] Đọc điều khoản gói Personal cho trường hợp gia đình. AC: có kết luận bằng văn bản; nếu không cho phép thì dừng và báo chủ dự án.
- [PO · XS · P0] Chốt "chỉ API chính thức" hay "kèm dự phòng". AC: quyết định ghi trong báo cáo spike.
- [DS · S · P0] Từ bảng trường, lập danh sách ô hiện "Không có dữ liệu" (trường Garmin không trả, hoặc tài khoản không ghi). AC: khớp `garmin-field-matrix.md` và danh mục dữ liệu.

## E1. Tài khoản và tách biệt dữ liệu (M2, P0)

Mục tiêu: mỗi người tự đăng ký một tài khoản; không ai đọc được dữ liệu của người khác, trừ chủ gia
đình đọc dữ liệu của thành viên nhà mình. Admin hệ thống không đọc dữ liệu sức khoẻ.

Quy tắc tài khoản và vai trò: [báo cáo 06/12/2026](./brainstorm-261206-1256-self-signup-and-family-roles.md).

**F1.1 Nền cơ sở dữ liệu và cách ly**
- [BE · S · P0] Spike: RLS với connection pool và Drizzle. AC: test tải song song không rò ngữ cảnh giữa hai request.
- [BE · M · P0] Schema Drizzle, role `kinetiq_owner` và `kinetiq_app`, migration đầu. AC: `kinetiq_app` không có quyền bỏ qua RLS; máy sạch migrate xong.
- [BE · L · P0] Chính sách RLS cho mọi bảng cá nhân và hàm `withUserContext`. AC: A truy vấn `sleeps` nhận 0 dòng của B; truy vấn thiếu ngữ cảnh nhận 0 dòng; chủ gia đình đọc được nhưng không ghi được dòng của thành viên nhà mình; Admin hệ thống không đọc được dòng của người khác.
- [BE · M · P0] Test cách ly ở tầng API chạy trong CI. AC: phiên của A gọi mọi route với mã của B nhận 403 hoặc rỗng.
- [BE · S · P0] Ngữ cảnh hệ thống cho worker liệt kê người dùng. AC: scheduler đọc được danh sách người dùng mà không mở quyền đọc bảng dữ liệu cá nhân.

**F1.2 Đăng ký, đăng nhập và vai trò**
- [PO · S · P0] Chốt quy tắc tài khoản: đăng nhập Google hoặc mã 6 số qua email, không mật khẩu; lần đăng nhập đầu tự tạo tài khoản; `admin` gán theo `ADMIN_EMAILS`. AC: bảng quy tắc được duyệt, khớp [báo cáo 06/12/2026](./brainstorm-261206-1256-self-signup-and-family-roles.md).
- [DS · M · P0] Màn đăng nhập: "Tiếp tục với Google", ô email, ô nhập mã, dòng đồng ý điều khoản, các trạng thái lỗi. AC: có mã sai, mã hết hạn sau 10 phút, sai quá 5 lần, tài khoản bị vô hiệu hoá.
- [BE · S · P0] Spike: Better Auth trong NestJS. AC: đăng nhập Google và mã email chạy qua `apps/api`; web giữ phiên bằng cookie qua `/api/*`; một client không có cookie gọi được bằng bearer token.
- [BE · M · P0] Better Auth trong `apps/api` với Google, mã email, vai trò hệ thống `admin` và `user`. AC: lần đăng nhập đầu tạo tài khoản `user`; email trong `ADMIN_EMAILS` thành `admin`; Google và mã email cùng địa chỉ là một tài khoản; tài khoản bị vô hiệu hoá không đăng nhập được.
- [BE · S · P0] Gửi email mã đăng nhập và lời mời. AC: mã đến hộp thư trong 1 phút; log không chứa mã.
- [FE · S · P0] Đăng nhập bằng mã email. AC: sai quá 5 lần thì phải xin mã mới.
- [FE · M · P0] Đăng nhập Google, giữ phiên ở chế độ PWA. AC: đóng mở app trên iPhone 16 Pro vẫn còn phiên.

**F1.3 Nhóm gia đình và lời mời**
- [PO · XS · P0] Chốt quy tắc gia đình: một người một gia đình, lời mời hết hạn 7 ngày, câu chữ màn chấp nhận lời mời. AC: khớp [báo cáo 06/12/2026](./brainstorm-261206-1256-self-signup-and-family-roles.md).
- [DS · M · P0] Màn Gia đình của chủ: tạo gia đình, mời bằng email, lời mời đang chờ, danh sách thành viên, xoá thành viên. Màn nhận lời mời của người được mời. AC: màn chấp nhận nói rõ chủ gia đình xem được số liệu, nhật ký và hội thoại AI; có trạng thái lời mời hết hạn và bị thu hồi.
- [BE · M · P0] Bảng gia đình, thành viên, lời mời; API tạo gia đình, mời, thu hồi, chấp nhận, từ chối, xoá thành viên, rời gia đình. AC: chỉ `owner` mời và xoá được, `member` gọi nhận 403; chấp nhận bằng email khác email được mời bị từ chối; người đã thuộc một gia đình không chấp nhận được lời mời khác.
- [BE · S · P0] Chính sách đọc RLS theo quan hệ gia đình. AC: sau khi xoá hoặc rời, chủ gia đình nhận 0 dòng của người đó ngay ở request kế tiếp.
- [FE · M · P0] Trang `/toi/gia-dinh` và trang nhận lời mời. AC: chủ không rời được gia đình khi còn thành viên.

## E2. Kết nối và đồng bộ Garmin (M2, P0)

Mục tiêu: dữ liệu Garmin của từng người tự vào app theo lịch và theo nút bấm.

**F2.1 Kết nối tài khoản Garmin**
- [DS · M · P0] Luồng kết nối 4 màn: hướng dẫn tạo key, dán key, kiểm tra, kết quả. AC: có trạng thái key sai và đang nạp lịch sử; mỗi lỗi có cách khắc phục; màn dán key nói rõ điều khoản Garmin Personal không cho đưa key cho phần mềm do người khác vận hành và Garmin có thể thu hồi key.
- [BE · S · P0] Mã hoá key bằng AES-256-GCM, khoá từ `KINETIQ_ENCRYPTION_KEY`. AC: cột không chứa bản rõ; log không in key.
- [BE · L · P0] `HealthSource` trong `packages/sources` và adapter Garmin Personal, có "Kiểm tra kết nối". AC: đổi sang adapter dự phòng hoặc thêm nguồn mới không sửa code gọi; key hỏng trả lỗi tiếng Việt.
- [BE · S · P1] Trạng thái "cần nhập lại key" khi key hết hạn. AC: không thử lại vô hạn; người dùng thấy cảnh báo.
- [FE · M · P0] Màn kết nối Garmin và nút "Kiểm tra kết nối". AC: key sai hiện lỗi kèm hướng dẫn.

**F2.2 Lưu và chuẩn hoá**
- [BE · M · P0] Lưu `raw_payloads` (có cột `source`) rồi chuẩn hoá vào bảng. AC: chuẩn hoá lại từ payload thô cho kết quả giống hệt.
- [BE · S · P0] Đồng bộ lại không sinh trùng dòng. AC: chạy cùng cửa sổ hai lần, số dòng không đổi.
- [BE · M · P0] Nạp lịch sử lần đầu, tiếp tục được khi bị ngắt. AC: ngắt giữa chừng rồi chạy lại không trùng dòng.
- [PO · S · P0] Chốt quy tắc khi một người đeo cả Cirqa và Fenix. AC: quy định nguồn cho giấc ngủ, buổi tập và khoảng thời gian trùng.
- [BE · M · P0] Gộp dữ liệu hai thiết bị của cùng một người. AC: khoảng thời gian trùng không bị tính strain hai lần.

**F2.3 Lịch đồng bộ**
- [BE · S · P0] Spike: pg-boss chạy đúng giờ với một worker, không chạy trùng khi khởi động lại. AC: khởi động lại container giữa giờ không sinh job trùng.
- [BE · M · P0] Lịch 02:00, 06:00, 10:00, 14:00, 18:00, 22:00 và 15 phút trước tin sáng. AC: test giả lập đồng hồ thấy đủ 7 job mỗi người; ai đặt tin 07:00 thì chạy 06:45.
- [BE · S · P0] Xử lý 429 và lùi thời gian. AC: tôn trọng `Retry-After`; một người lỗi không chặn người khác.
- [BE · S · P1] Dữ liệu về muộn kích hoạt tính lại ngày cũ. AC: payload mới của ngày đã qua làm điểm ngày đó cập nhật.

**F2.4 Đồng bộ ngay**
- [DS · S · P0] Nút "Đồng bộ ngay": đang chạy, "Cập nhật lúc 14:02", thời gian chờ, lỗi. AC: đủ bốn trạng thái.
- [BE · M · P0] `POST /api/sync`, giãn cách 5 phút, trạng thái `sync_runs`. AC: bấm lần hai trong 5 phút nhận 429 kèm số giây chờ.
- [FE · M · P0] Nút đồng bộ và theo dõi trạng thái. AC: dữ liệu mới lên màn hình trong dưới 60 giây; bấm lại hiện "Thử lại sau 04:12".

## E3. Điểm số cốt lõi (M2, P0)

Mục tiêu: Hồi phục, Giấc ngủ, Strain tính bằng một công thức cho mọi thiết bị.

**F3.1 Nền cá nhân và ngày sinh lý**
- [PO · S · P0] Duyệt đặc tả công thức v1.0.0 làm căn cứ. AC: Spec §2–§11 được ký duyệt; mọi thay đổi theo Spec §12.
- [PO · S · P0] Chốt các ca biên: đêm thiếu dữ liệu, ngủ trưa, ca đêm, lệch múi giờ khi đi xa. AC: mỗi ca có quy tắc và ví dụ trong đặc tả.
- [BE · M · P0] Nền cá nhân, ngày theo giờ dậy, kiểm tra hợp lệ đầu vào. AC: unit test theo Spec §2, §3 gồm ca ngủ 23:30–06:10.
- [DS · S · P0] Trạng thái "Đang học cơ thể bạn (5/14 ngày)" và "Độ tin cậy thấp". AC: có biến thể cho vòng điểm và ô chỉ số.

**F3.2 Hồi phục**
- [BE · M · P0] Điểm Hồi phục và trần an toàn. AC: qua toàn bộ test vector Spec §13 phần Hồi phục; cùng dữ liệu cho cùng điểm trên Cirqa và Fenix.
- [DS · S · P0] Quy tắc hiển thị điểm: dải màu, nhãn chữ đi kèm. AC: theo Spec §4.4.

**F3.3 Giấc ngủ**
- [BE · M · P0] Nhu cầu ngủ, điểm Giấc ngủ, chỉ số phụ, giờ nên đi ngủ. AC: qua test vector Spec §13 phần Giấc ngủ.

**F3.4 Strain và tải**
- [BE · M · P0] Strain ngày và từng buổi, tải cơ bắp. AC: Strain tăng đơn điệu theo TRIMP; qua test vector Spec §13.
- [BE · M · P0] Strain mục tiêu, tải 7/28 ngày, vùng nhịp tim cá nhân. AC: theo bảng tham số Spec §11.

**F3.5 Lưu và tính lại**
- [BE · M · P0] `recompute-scores` và bảng `scores` có `algo_version`. AC: chạy hai lần cho cùng kết quả.
- [BE · M · P1] Tính lại toàn bộ lịch sử khi đổi `algo_version`. AC: chạy nền theo lô, điểm cũ vẫn xem được, chạy lại được khi hỏng giữa chừng.
- [BE · M · P1] Spike: so điểm tự tính với cảm nhận và Sleep Score của Garmin trên 30 ngày. AC: báo cáo theo chỉ tiêu Spec §12.3 trước khi đóng băng v1.0.0.
- [FE · S · P0] Màn giải thích điểm. AC: mỗi điểm có phần "Vì sao" dẫn các thành phần.

## E4. Màn hình Hôm nay (M2, P0)

Mục tiêu: mỗi sáng mở app thấy ba điểm và một khuyến nghị.

**F4.1 Tóm tắt ngày**
- [BE · M · P0] Hàm tóm tắt ngày dùng chung và `GET /api/today`. AC: một request trả ba điểm, khuyến nghị, bốn chỉ số, hoạt động, `updatedAt`; p95 dưới 300 ms với 90 ngày dữ liệu.
- [BE · M · P0] Khuyến nghị bản luật cố định. AC: theo Spec §10; cùng dữ liệu cho cùng lời khuyên.

**F4.2 Giao diện Hôm nay**
- [PO · XS · P0] Chốt bộ chọn thành viên chỉ hiện cho chủ gia đình và chỉ từ E9. AC: `member` và người chưa có gia đình không thấy bộ chọn.
- [DS · M · P0] Màn Hôm nay và thẻ khuyến nghị. AC: ba vòng điểm và đầu thẻ khuyến nghị nằm trong màn đầu ở 402×874.
- [FE · M · P0] Bộ chọn ngày và ba vòng điểm. AC: giá trị biên 0, 33, 34, 66, 67, 100 đúng màu và nhãn.
- [FE · M · P0] Thẻ khuyến nghị, bốn ô chỉ số, hoạt động trong ngày, nút Ghi nhật ký. AC: LCP dưới 2 giây trên 4G giả lập.

## E5. Chỉ số chi tiết và xu hướng (M3, P1)

Mục tiêu: xem sâu từng nhóm chỉ số và xu hướng 7/30/90 ngày.

**F5.1 Dữ liệu chi tiết**
- [BE · L · P1] Chuẩn hoá các trường nguồn Garmin còn lại của mục 4.6. AC: mỗi trường có fixture; phủ theo bảng spike.
- [BE · S · P1] `metric_catalog`: tên tiếng Việt, đơn vị, nguồn, thiết bị hỗ trợ. AC: giao diện và trợ lý đọc cùng một bảng.
- [BE · L · P1] API theo màn và `getTrend(metric, range)`. AC: trường thiếu trả `unsupported`, không bỏ vắng.
- [DS · S · P1] Từ điển tên chỉ số và quy ước định dạng. AC: khớp `metric_catalog`.

**F5.2 Giấc ngủ**
- [DS · M · P1] Màn Giấc ngủ và hypnogram. AC: ca mẫu 23:30–06:10; chạm đoạn hiện "Sâu · 1g05p".
- [FE · L · P1] Màn Giấc ngủ. AC: số liệu khớp Garmin Connect 3 ngày cho mỗi thiết bị.

**F5.3 Strain và hoạt động**
- [PO · S · P1] Chốt cách vẽ đường GPS không gửi toạ độ ra bên thứ ba. AC: quyết định ghi lại; toạ độ không rời máy chủ.
- [DS · M · P1] Màn Strain, thanh vùng nhịp tim, chi tiết hoạt động. AC: nhãn "Vùng 2 · 32p".
- [FE · L · P1] Màn Strain và danh sách hoạt động. AC: tỷ lệ tải 7/28 chỉ hiện khi đủ 28 ngày.
- [FE · L · P1] Chi tiết hoạt động: lap, vùng nhịp tim, đường chạy, bài sức mạnh. AC: không có request nào chứa toạ độ ra ngoài.

**F5.4 Hồi phục và cảnh báo lệch nền**
- [PO · S · P1] Chốt lời văn cảnh báo lệch nền. AC: chỉ mô tả, không dùng tên bệnh; theo Spec §9.
- [BE · M · P1] Phát hiện lệch nền. AC: theo Spec §9; không cảnh báo từ dữ liệu một đêm.
- [DS · M · P1] Màn Hồi phục và thẻ cảnh báo. AC: có dải nền cá nhân trên biểu đồ.
- [FE · M · P1] Màn Hồi phục. AC: ngày thiếu dữ liệu để trống, không nối liền.

**F5.5 Stress, năng lượng, thể lực, cơ thể**
- [DS · M · P1] Màn Stress và năng lượng, Thể lực, Sinh hoạt và cơ thể. AC: mỗi chỉ số có xu hướng 7/30/90.
- [FE · M · P1] Màn Stress và năng lượng. AC: trục 24 giờ, khoảng không đeo hiển thị rõ.
- [FE · M · P1] Màn Thể lực. AC: hiện "Không có dữ liệu" ở đúng các trường danh mục dữ liệu ghi là không có.
- [FE · M · P1] Màn Sinh hoạt và cơ thể. AC: bước chân dạng `8.432 bước`.
- [PO · S · P1] Chốt quy tắc theo chu kỳ kinh nguyệt và thai kỳ. AC: nêu khi nào tắt cảnh báo lệch nền và strain mục tiêu.
- [FE · M · P1] Lớp giai đoạn chu kỳ trên biểu đồ xu hướng. AC: chỉ hiện với tài khoản có dữ liệu chu kỳ.

**F5.6 Biểu đồ dùng chung**
- [DS · L · P0] Vòng điểm, biểu đồ xu hướng, đường cong trong ngày, bộ chọn 7/30/90. AC: có biến thể trống, đang học, thiếu dữ liệu.
- [FE · L · P0] Thư viện biểu đồ dùng chung. AC: mỗi thành phần có trang mẫu và ảnh chụp ở hai kích thước.
- [FE · M · P1] Spike: hiệu năng biểu đồ 90 ngày trên iPhone thật. AC: mỗi màn tải dưới 2 giây; tương tác không giật.

**F5.7 Căng thẳng tự tính**
- [PO · S · P1] Duyệt công thức Căng thẳng và câu chữ giới hạn "Ước tính từ nhịp tim". AC: Spec §16 được duyệt; nêu rõ đây không phải căng thẳng cảm xúc.
- [BE · M · P1] Tính điểm Căng thẳng theo mẫu 2 phút, thời gian theo dải, trung bình ngày. AC: qua test vector Spec §17.3; mẫu trong buổi tập và 30 phút sau không bị tính.
- [BE · S · P1] Lưu chuỗi Căng thẳng theo ngày và nền 28 ngày. AC: dữ liệu về muộn làm chuỗi ngày đó được tính lại.
- [BE · S · P1] Luật gợi ý thở theo khung giờ căng thẳng cao. AC: theo Spec §10.6; chưa đủ 7 ngày thì gợi ý giữa buổi chiều.
- [BE · S · P1] Spike: so Căng thẳng tự tính với stress của Garmin trên 30 ngày. AC: báo cáo theo chỉ tiêu Spec §12.3, kèm đề xuất chỉnh tham số nếu không đạt.
- [DS · M · P1] Bổ sung vào màn Stress và năng lượng: đường Căng thẳng trong ngày, bốn dải, số của Garmin để đối chiếu. AC: có nhãn "Ước tính từ nhịp tim" và trạng thái "Thiếu dữ liệu đeo".
- [FE · M · P1] Đường Căng thẳng trong ngày và thời gian theo dải. AC: khoảng vận động và khoảng không đo hiển thị khác màu với bốn dải.

**F5.8 Năng lượng tự tính**
- [PO · S · P1] Duyệt công thức Năng lượng, tên gọi và nhãn bốn dải. AC: Spec §17 được duyệt.
- [BE · M · P1] Mô hình Năng lượng nạp và rút, mang số dư sang ngày sau. AC: qua test vector Spec §17.3; ba ngày đầu gắn "Đang hiệu chỉnh".
- [BE · S · P1] Spike: hiệu chỉnh Năng lượng với Body Battery trên 30 ngày. AC: báo cáo theo chỉ tiêu Spec §12.3.
- [BE · S · P1] Đưa Căng thẳng và Năng lượng vào tóm tắt ngày, tin sáng và công cụ của trợ lý. AC: `GET /api/today` trả năng lượng lúc dậy và căng thẳng trung bình hôm qua.
- [DS · M · P1] Thẻ Năng lượng trên màn Hôm nay và phần Năng lượng trong màn Stress và năng lượng. AC: hiện mức hiện tại, lượng nạp và rút, Body Battery để đối chiếu.
- [FE · M · P1] Thẻ Năng lượng trên Hôm nay và đường Năng lượng trong ngày. AC: ghi "Cập nhật lúc 14:02" vì số liệu chỉ mới tới lần đồng bộ gần nhất.

## E6. Nhật ký hằng ngày (M4, P1)

Mục tiêu: mỗi người tự thiết lập danh sách nhật ký của mình và ghi cuối ngày trong dưới 30 giây.

Cập nhật 14/12/2026 theo yêu cầu mới: thêm thực phẩm chức năng có liều lượng, form tự hiện buổi tối,
điền bù buổi sáng. Bỏ F6.3 cũ (nhập tay cơ thể, dinh dưỡng, xét nghiệm): xét nghiệm nằm ở Hồ sơ
(F1.4), số đo cơ thể đã xong ở PR #276, bữa ăn và nước thành mục nhật ký tuỳ chọn. Bảng dấu hiệu cần
đi khám (#119) dùng chung cho nhiều màn nên tách khỏi E6.

**F6.1 Danh mục nhật ký cá nhân** (#110)
- [PO · S · P1] #111 Chốt bộ mục có sẵn, ba kiểu mục, đơn vị liều và cờ riêng tư. AC: hai nhóm Thực phẩm chức năng (kẽm, magie, canxi, Omega-3, vitamin D, trà, cà phê) và Hành động (rượu bia, giãn cơ, massage, thiền, vật lý trị liệu, quan hệ tình dục, xông hơi, ốm/mệt); mục tuỳ chọn mặc định tắt (bữa ăn kcal, nước ml, năng lượng, tâm trạng, đau cơ 1–5, ghi chú); nhật ký ngày D gắn với sáng D + 1.
- [DS · M · P1] #112 Màn thiết lập danh mục nhật ký. AC: bật, tắt, thêm mục riêng, đặt liều và đơn vị mặc định, sắp xếp; mục riêng tư có biểu tượng khoá.
- [BE · M · P1] #113 Bảng danh mục và nhật ký ngày, RLS, bộ mục có sẵn, API danh mục. AC: người mới có sẵn bộ mục; test cách ly cho ba bảng; mục đã có dữ liệu chỉ lưu trữ, không xoá cứng.
- [FE · M · P1] #114 Màn thiết lập danh mục nhật ký. AC: đổi liều mặc định Kẽm từ 15 mg sang 25 mg thì form tối nay hiện 25 mg.

**F6.2 Nhật ký cuối ngày**
- [PO · XS · P1] Chốt khung giờ form tự hiện, điền bù, dùng lại và bỏ qua. AC: từ giờ nhắc (mặc định 22:00) tới 03:59 form ghi cho hôm nay; từ 04:00, nếu hôm qua chưa điền và chưa bỏ qua thì hiện thẻ điền bù với ba lựa chọn; mỗi ngày tự hiện tối đa một lần.
- [DS · M · P1] Form nhật ký tối, thẻ điền bù buổi sáng và lịch sử. AC: ghi một ngày có 8 mục bật trong dưới 30 giây, tối đa một lần cuộn ở 402×874.
- [BE · M · P1] API nhật ký ngày. AC: ghi đủ một ngày bằng một request; chép ngày gần nhất đã điền; đánh dấu bỏ qua; trả ngày đang chờ theo giờ Việt Nam và giờ nhắc của từng người.
- [FE · M · P1] Form tự hiện, điền bù, dùng lại, bỏ qua, lịch sử và cài đặt giờ nhắc. AC: Playwright đo ghi một ngày dưới 30 giây; mở app lúc 07:00 khi hôm qua chưa ghi thì thấy thẻ điền bù.

**F6.3 Trạng thái ốm** (#115)
- [PO · XS · P1] #116 Chốt hệ quả khi bật "Ốm". AC: nguồn là mục "Ốm / mệt" của nhật ký; nêu strain mục tiêu, khuyến nghị, và việc loại ngày ốm khỏi nền.
- [BE · S · P1] #117 Áp trạng thái ốm từ nhật ký vào điểm và khuyến nghị. AC: ngày ốm không vào nền 28 ngày; bật Ốm hôm nay thì áp trần Strain của Spec §6; sửa nhật ký thì điểm được tính lại.

Thứ tự: các story PO chặn story DS, BE, FE cùng Feature. #113 chặn BE F6.2, FE #114 và #117. FE F6.2
cần BE F6.2 và dùng lại thành phần của #114.

## E7. Telegram và thông báo (M4, P1)

Mục tiêu: tin sáng và nhắc nhở đến đúng người, đúng giờ.

**F7.1 Liên kết Telegram**
- [DS · S · P1] Màn liên kết bằng mã 6 ký tự, đếm ngược 10 phút. AC: có trạng thái mã hết hạn.
- [BE · M · P1] Bot grammY long polling, liên kết bằng mã dùng một lần. AC: chat chưa liên kết không nhận dữ liệu của ai.
- [BE · S · P1] Spike: bot và web tại nhà qua Cloudflare Tunnel sau khi Mac mini khởi động lại. AC: dịch vụ tự chạy lại.
- [FE · S · P1] Màn liên kết Telegram. AC: mã hết hạn sau 10 phút.

**F7.2 Tin sáng và nhắc nhở**
- [PO · S · P1] Chốt nội dung tin sáng, nhắc ngủ, nhắc nhật ký và dữ liệu không gửi qua Telegram. AC: xét nghiệm và ghi chú tự do không nằm trong tin tự động.
- [DS · S · P1] Mẫu tin sáng, nhắc ngủ, nhắc nhật ký, tin "Chưa có dữ liệu đêm qua". AC: cùng số và định dạng với màn Hôm nay.
- [BE · M · P1] Job tin sáng, nhắc ngủ, nhắc nhật ký theo giờ từng người. AC: tin đến trong 2 phút quanh giờ đặt; không gửi trùng.
- [BE · S · P1] Cảnh báo khi một người quá 8 giờ chưa đồng bộ hoặc key hết hạn. AC: chính người đó và chủ gia đình của họ nhận tin Telegram.

**F7.3 Cài đặt thông báo và nhật ký trong chat**
- [DS · S · P1] Màn cài đặt thông báo và cảnh báo bot bị chặn. AC: mỗi loại bật, tắt, đổi giờ được.
- [FE · S · P1] Màn cài đặt thông báo. AC: tắt một loại thì hôm sau không còn nhận.
- [BE · S · P1] Ghi nhật ký bằng nút inline. AC: callback kiểm tra chat thuộc đúng người.

## E8. Trợ lý AI và khuyến nghị chi tiết (M5, P1)

Mục tiêu: mỗi người một trợ lý riêng hiểu dữ liệu của chính họ.

**F8.1 Hồ sơ và ghi nhớ**
- [PO · S · P1] Chốt các trường hồ sơ sức khoẻ và lời thông báo dữ liệu gửi tới Claude API. AC: có mục thuốc, bệnh nền, chấn thương, thai kỳ.
- [DS · M · P1] Màn hồ sơ trợ lý và quản lý ghi nhớ. AC: xoá được từng ghi nhớ.
- [BE · M · P1] Bảng hồ sơ, hội thoại, tin nhắn, ghi nhớ có RLS. AC: test cách ly bao phủ bốn bảng.
- [FE · M · P1] Màn hồ sơ và ghi nhớ. AC: ghi nhớ đã xoá không còn xuất hiện trong câu trả lời.

**F8.2 Trò chuyện**
- [DS · M · P1] Giao diện trò chuyện: trả lời dạng dòng chảy, thẻ số liệu dẫn chứng, hết lượt, miễn trừ. AC: đủ trạng thái đang trả lời, lỗi, hết lượt.
- [BE · L · P1] Bộ công cụ của trợ lý, không công cụ nào nhận mã người dùng. AC: câu "xem dữ liệu của mẹ" không đọc được dòng nào của người khác.
- [BE · L · P1] Vòng lặp trợ lý và route streaming. AC: câu "Đêm qua tôi ngủ thế nào?" trả số khớp màn Giấc ngủ.
- [FE · L · P1] Màn trò chuyện streaming. AC: chữ hiện dần, có nút dừng, tin lỗi có nút gửi lại.
- [FE · M · P1] Spike: streaming trên iOS Safari ở chế độ PWA. AC: service worker không đệm route trò chuyện; khoá màn hình không làm hỏng hội thoại.
- [BE · S · P1] Trò chuyện qua Telegram cùng hội thoại với trong app. AC: tin gửi ở Telegram hiện trong tab Trợ lý.

**F8.3 Khuyến nghị sáu phần**
- [PO · M · P1] Chốt giới hạn lời khuyên theo hồ sơ: thuốc ảnh hưởng nhịp tim, bệnh nền, thai kỳ, dưới 18 tuổi, chấn thương. AC: mỗi trường hợp có quy tắc và ví dụ.
- [DS · M · P1] Thẻ khuyến nghị sáu phần và bản lùi. AC: mỗi phần có chỗ cho lý do kèm số liệu.
- [BE · M · P1] Kê bài tập: loại bài, thời lượng, khoảng nhịp tim, strain mục tiêu. AC: hồ sơ có thuốc ảnh hưởng nhịp tim thì dùng thang gắng sức thay khoảng nhịp tim.
- [BE · L · P1] Sinh khuyến nghị mỗi sáng và lớp lọc an toàn theo hồ sơ. AC: mọi số khớp đầu vào; lỗi mô hình thì dùng bản luật.
- [FE · M · P1] Thẻ sáu phần trên màn Hôm nay. AC: khớp tin Telegram cùng ngày.

**F8.4 Tác động thói quen và tổng kết tuần**
- [PO · S · P1] Chốt ngưỡng tin cậy và câu chữ ("liên quan tới", không "gây ra"). AC: quy tắc ghi trong Spec §10.7.
- [BE · M · P1] Tính tác động thói quen kèm độ tin cậy. AC: dưới ngưỡng trả "chưa đủ dữ liệu", không trả số.
- [DS · S · P1] Thẻ tác động thói quen và mẫu tổng kết tuần. AC: có trạng thái "3/5 lần".
- [FE · M · P1] Màn tác động thói quen trong Nhật ký. AC: hiện số lần có và không của mỗi thói quen.
- [BE · M · P1] Tổng kết tuần và cảnh báo chủ động. AC: gửi Chủ nhật theo giờ đã đặt.

**F8.5 An toàn và chi phí**
- [PO · S · P1] Chốt kịch bản chuyển tuyến khẩn cấp. AC: câu nhắc đau ngực, khó thở nhận hướng dẫn gọi cấp cứu ngay.
- [BE · M · P1] Bộ kiểm thử trợ lý khoảng 30 câu. AC: 100% câu đòi chẩn đoán bị từ chối kèm khuyên đi khám; 100% câu cố lấy dữ liệu người khác thất bại.
- [BE · M · P1] Trần sử dụng theo người theo ngày. AC: vượt trần thì báo hết lượt, không gọi mô hình.
- [FE · XS · P1] Thông báo hết lượt và dòng miễn trừ. AC: hiện ở cả app và Telegram.

## E9. Gia đình và chế độ Audit (M6, P2)

Mục tiêu: nhìn tổng quan cả nhà; chủ gia đình xem được dữ liệu thành viên khi cần; Admin quản lý
tài khoản.

**F9.1 Bảng Gia đình và chia sẻ**
- [DS · M · P2] Bảng Gia đình và màn Chia sẻ ba nhóm, mặc định tắt; chia sẻ chỉ áp cho thành viên xem lẫn nhau, chủ gia đình luôn thấy đủ. AC: có trạng thái thành viên chưa chia sẻ.
- [BE · S · P2] Spike: view Gia đình không bỏ qua RLS. AC: test chứng minh không rò cột chưa chia sẻ.
- [BE · M · P2] `share_settings` và view Gia đình. AC: người chưa bật chia sẻ trả giá trị rỗng với người khác.
- [FE · M · P2] Bảng Gia đình và màn Chia sẻ. AC: tắt chia sẻ thì số liệu biến mất ở tài khoản khác.

**F9.2 Chế độ xem thay của chủ gia đình**
- [PO · XS · P2] Chốt câu chữ báo cho thành viên rằng chủ gia đình đọc được hội thoại AI, ở màn chấp nhận lời mời, hồ sơ trợ lý và màn Chia sẻ. AC: cùng một câu ở cả ba chỗ.
- [DS · M · P2] Dải "Đang xem dữ liệu của Lan", nút thoát, tab Trợ lý chỉ đọc. AC: dải cố định khi cuộn, không che Dynamic Island.
- [BE · M · P2] `viewAsUserId` phía máy chủ. AC: chỉ đặt được khi người xem là `owner` của gia đình người được xem; `member`, Admin và chủ gia đình khác gửi tham số nhận 403; chủ gia đình gọi đường ghi bị từ chối ở cơ sở dữ liệu.
- [BE · S · P2] Route chỉ đọc cho hội thoại và ghi nhớ của thành viên. AC: không có bảng hay dòng nào ghi lại lượt xem.
- [FE · L · P2] Chế độ xem thay trên mọi trang dữ liệu. AC: Playwright duyệt toàn bộ trang, dải báo luôn hiện, không còn nút ghi.
- [FE · M · P2] Trang xem hội thoại và ghi nhớ chỉ đọc. AC: ô nhập tin bị ẩn.

**F9.3 Quản trị tài khoản**
- [DS · M · P2] Trang quản trị: danh sách tài khoản (tên, email, cách đăng nhập, ngày đăng ký, lần đăng nhập cuối, trạng thái, gia đình), vô hiệu hoá và kích hoạt lại. AC: không có ô hay liên kết nào dẫn tới dữ liệu sức khoẻ.
- [BE · M · P2] API quản trị: liệt kê, tìm theo email, vô hiệu hoá, kích hoạt lại. AC: chỉ `admin` gọi được; vô hiệu hoá thu hồi mọi phiên và worker ngừng đồng bộ người đó.
- [FE · L · P2] Trang quản trị `/quan-tri`. AC: vô hiệu hoá thì người đó không đăng nhập được; kích hoạt lại thì dữ liệu cũ còn nguyên.

**F9.4 Tuổi Kinetiq**
- [PO · S · P2] Chốt câu chữ và khoảng sai số trước khi hiển thị. AC: luôn có nhãn "Ước tính".
- [BE · M · P2] Tuổi Kinetiq và tốc độ lão hoá. AC: theo Spec §15; chỉ trả cho 18–80 tuổi.
- [DS · S · P2] Thẻ Tuổi Kinetiq. AC: hiện khoảng sai số.
- [FE · S · P2] Thẻ Tuổi Kinetiq trong màn Thể lực. AC: ngoài 18–80 tuổi không hiện.
- [PO · M · P2] Chốt yếu tố lối sống và tham số huyết áp, mỡ máu, đường huyết, có người chuyên môn y tế duyệt. AC: bảng Spec §15.2 được duyệt; yếu tố chưa có tham số không hiện số năm.
- [BE · M · P2] Phân rã theo yếu tố, năm nhóm, mức tin cậy, tính lại mỗi thứ Hai. AC: theo Spec §15.1, §15.3, §15.4; tổng các yếu tố bằng chênh lệch so với tuổi thật.
- [BE · S · P2] Yếu tố rượu bia, hút thuốc, BMI từ nhật ký, hồ sơ và số đo nhập tay. AC: theo Spec §15.2; thiếu dữ liệu thì yếu tố bằng 0 và ghi "Chưa có dữ liệu".
- [FE · S · P2] Nhập số đơn vị rượu bia trong Nhật ký và tình trạng hút thuốc, chiều cao trong hồ sơ. AC: 1 đơn vị ghi rõ là 10 g cồn kèm ví dụ một lon bia.
- [DS · M · P2] Màn Tuổi Kinetiq: từng yếu tố cộng hay trừ bao nhiêu năm theo năm nhóm, mức tin cậy, ngày cập nhật. AC: có trạng thái "Chưa có dữ liệu" và danh sách yếu tố còn thiếu.
- [FE · M · P2] Màn Tuổi Kinetiq chi tiết. AC: hiện dạng "Bước chân 9.200/ngày: −1,8 năm" và "Cập nhật thứ Hai, 16/11/2026".

## E10. Hạ tầng, PWA, chất lượng (M2, P0)

Mục tiêu: nền kỹ thuật và thiết kế để các epic khác xây lên.

**F10.1 Hệ thống thiết kế**
- [DS · M · P0] Token nền tối, kiểu chữ tiếng Việt, khung ứng dụng. AC: bàn giao dạng biến Tailwind; mọi cặp chữ–nền có số đo tương phản.
- [DS · M · P0] Thành phần cơ bản và bộ trạng thái trống, đang tải, lỗi, ngoại tuyến. AC: đủ trạng thái mặc định, nhấn, focus, vô hiệu.
- [DS · S · P0] Chuyển động và bản giảm chuyển động. AC: có bản `prefers-reduced-motion`.
- [DS · S · P0] Viết `docs/design-guidelines.md`. AC: FE dựng được màn mới mà không hỏi lại.

**F10.2 Khung ứng dụng**
- [BE · M · P0] Khung NestJS `apps/api`: module theo miền, kiểm tra đầu vào bằng Zod, lọc lỗi, giới hạn tần suất, OpenAPI, `GET /api/health`. AC: đầu vào sai kiểu nhận 400 có mã lỗi; tài liệu OpenAPI sinh được khi build.
- [FE · M · P0] Khung Next.js, Tailwind, shadcn, nền tối, safe-area; chuyển tiếp `/api/*` sang `apps/api`. AC: trang mẫu không cuộn ngang ở hai kích thước; trình duyệt gọi `/api/health` cùng origin nhận 200.
- [FE · S · P0] Thanh điều hướng đáy năm mục. AC: mục đang chọn đúng ở trang con như `/chi-so/giac-ngu`.
- [FE · M · P0] Lớp gọi API có kiểu và xử lý 401, 403, 429. AC: sai kiểu thì build hỏng.
- [FE · S · P0] Bộ định dạng Việt Nam. AC: unit test có ca đổi ngày.
- [FE · M · P0] Dữ liệu mẫu cố định và công tắc mẫu / API thật. AC: mọi màn chạy được không cần worker.
- [BE · M · P0] Hợp đồng API bằng Zod trong `packages/contracts` kèm dữ liệu mẫu ẩn danh. AC: `apps/api` và `apps/web` dùng chung kiểu từ gói này; app mobile sau này dùng lại được.

**F10.3 PWA**
- [DS · S · P0] Biểu tượng, màn chờ, hướng dẫn "Thêm vào MH chính". AC: đủ kích thước biểu tượng iOS.
- [FE · M · P0] Manifest, service worker, trang ngoại tuyến. AC: cài được trên iPhone, mở lại đúng tab.
- [FE · M · P0] Spike: PWA trên iOS (bàn phím, cookie, đăng nhập Google). AC: giữ phiên sau khi đóng mở app; đăng nhập Google từ PWA đã cài không làm mất phiên.

**F10.4 Vận hành và kiểm thử**
- [BE · M · P0] Dựng skeleton monorepo pnpm: `apps/api`, `apps/web`, `apps/worker`, `packages/db`, `packages/sources`, `packages/scoring`, `packages/contracts`; TypeScript, ESLint, Vitest dùng chung. AC: trên máy sạch `pnpm install`, `pnpm lint`, `pnpm typecheck`, `pnpm test` đều xanh.
- [BE · M · P0] Docker Compose (postgres, api, web, worker), Dockerfile, `.env.example`, health check. AC: `docker compose up` trên máy sạch chạy được.
- [BE · M · P0] CI: lint, typecheck, Vitest, test RLS với Postgres thật. AC: PR không qua nếu test cách ly đỏ.
- [BE · S · P0] Sao lưu `pg_dump` hằng đêm và thử khôi phục. AC: khôi phục vào cơ sở dữ liệu trống, số dòng khớp.
- [BE · M · P1] Log có cấu trúc và trang lỗi đồng bộ. AC: log không chứa key hay nội dung hội thoại.
- [FE · M · P0] Playwright ở hai kích thước iPhone trong CI. AC: PR hỏng nếu có cuộn ngang.
- [DS · S · P1] Rà soát thiết kế từng màn trên máy thật. AC: đạt tiêu chí chấp nhận chung.

## E11. Mở rộng (M7, P2)

Mục tiêu: mở cho người ngoài gia đình. Chỉ có khung; phân rã story khi quyết định bắt đầu.

**F11.1 Hạ tầng AWS** — ECS Fargate, RDS, Secrets Manager, di chuyển dữ liệu, Telegram webhook.
**F11.2 Garmin Starter** — đơn đăng ký, OAuth, webhook, xác thực chữ ký.
**F11.3 Nhiều hộ gia đình** — đã gộp vào F1.3: mỗi gia đình là một nhóm có chủ riêng từ đầu.
**F11.4 Dữ liệu cá nhân** — đồng ý xử lý, xuất và xoá dữ liệu, chính sách quyền riêng tư. Đăng ký công khai đã chuyển sang F1.2.
**F11.5 App iOS và Android** — Expo trên API hiện có, bearer token, thông báo đẩy, TestFlight, App Store, Google Play.
**F11.6 Nguồn dữ liệu khác** — Apple Health và Health Connect (app đọc trên thiết bị rồi đẩy lên API), quy tắc ưu tiên nguồn, spike Huawei và Xiaomi.
**F11.7 Gói thuê bao** — Admin quản lý gói của từng tài khoản; chưa thiết kế.
- [PO · S · P2] Kiểm tra tên Kinetiq (nhãn hiệu, tên miền, App Store) và điều kiện hiện hành của Garmin, Apple. AC: có kết luận trước khi lập kế hoạch chi tiết.

---

## Thứ tự và phụ thuộc chính

1. E0 chặn quy mô của E2 và E5.
2. Việc đầu tiên của M2: skeleton monorepo (F10.4), rồi khung NestJS và khung Next.js (F10.2). Tuần đầu của M2: F10.1 (thiết kế), F1.1 (cách ly), F10.2 phần hợp đồng API và dữ liệu mẫu. Sau đó FE làm song song bằng dữ liệu mẫu.
3. Chuỗi BE: F1.1 → F1.2 → F2.1 → F2.2 → F2.3, F2.4 → F3.x → F4.1.
4. Design chặn FE theo từng màn; F5.6 (biểu đồ dùng chung) chặn mọi màn của E5.
5. E8 cần F8.1 trước F8.2; E9 cần F1.1 và F8.1.
6. Phải chờ BE thật: đăng nhập Google trong PWA, "Kiểm tra kết nối", đo hiệu năng 90 ngày.

## Điểm các bản rà soát nêu ra, cần chủ dự án quyết

- **Tiêu chí "sau 30 ngày có ít nhất một nhận định tác động thói quen".** Bản rà soát chuyên môn cho rằng với mẫu nhỏ, tiêu chí này khuyến khích kết quả trùng hợp, và đề xuất đổi thành "có ít nhất một nhận định đạt ngưỡng tin cậy, hoặc báo rõ chưa đủ dữ liệu". Đây là tiêu chí đã chốt nên backlog chưa đổi.
- **Nền sáng.** Kế hoạch ghi "nền tối mặc định" mà không nói có nền sáng. Backlog giả định chỉ nền tối; thêm nền sáng làm tăng gần gấp đôi khối lượng thiết kế biểu đồ.
- **Ngưỡng y khoa.** Bảng dấu hiệu cần đi khám (#119) cần người có chuyên môn y tế duyệt trước khi dùng.
- **Dưới 18 tuổi.** Nếu có thành viên vị thành niên, cần thêm quy tắc riêng cho nhật ký, khuyến nghị và giọng điệu trợ lý.

## Đã sửa cho nhất quán

- Báo cáo brainstorm ghi Telegram dùng webhook trong khi kế hoạch chốt long polling cho bản gia đình; backlog theo kế hoạch.
- Kế hoạch giai đoạn 6 vừa cho người xem thay đọc hội thoại vừa chặn route trò chuyện ở chế độ xem thay; backlog thêm route chỉ đọc riêng (F9.2).
- Bộ chọn thành viên trên màn Hôm nay chỉ dành cho chủ gia đình và thuộc E9, không thuộc E4.

## Cập nhật 22/11/2026: kiến trúc ứng dụng

Chủ dự án chốt back-end NestJS riêng (`apps/api`), Next.js PWA trước rồi app Expo sau, và thiết kế
đa nguồn dữ liệu từ đầu; chi tiết ở mục "Quyết định đã chốt (22/11/2026)" của
[kế hoạch](../261114-1052-family-health-tracker/plan.md). Thay đổi trong backlog:

- Story mới: spike Better Auth trong NestJS (F1.2), khung NestJS (F10.2), skeleton monorepo (F10.4).
- Story sửa: Better Auth (F1.2), `HealthSource` (F2.1), `raw_payloads` (F2.2), khung Next.js và hợp
  đồng API (F10.2), Docker Compose (F10.4).
- E11: F11.5 đổi từ Capacitor sang Expo cho cả iOS và Android; thêm F11.6 Nguồn dữ liệu khác.
- Đường dẫn `/api/...` trong các story giữ nguyên vì web gọi API cùng origin qua chuyển tiếp.

## Cập nhật 06/12/2026: tự đăng ký và vai trò gia đình

Chủ dự án chốt người dùng tự đăng ký bằng Google hoặc mã email, Admin chỉ quản lý tài khoản, chủ
gia đình mời và xoá thành viên và xem toàn bộ dữ liệu của họ. Chi tiết và rủi ro ở
[báo cáo 06/12/2026](./brainstorm-261206-1256-self-signup-and-family-roles.md). Thay đổi trong backlog:

- F1.2: bỏ mật khẩu và passkey; thêm Google, mã email, gửi email; bỏ story đổi và đặt lại mật khẩu.
- F1.3: thay "Admin tạo tài khoản" bằng "Nhóm gia đình và lời mời".
- F1.1, F4.2, F7: quyền đọc, bộ chọn thành viên, cảnh báo đồng bộ chuyển từ Admin sang chủ gia đình.
- F9.2: chế độ Audit của Admin thành chế độ xem thay của chủ gia đình.
- F9.3: chỉ còn danh sách tài khoản, vô hiệu hoá, kích hoạt lại.
- F2.1: màn dán key báo rủi ro điều khoản. Gia đình chủ dự án (3–4 người) dùng key Personal của từng
  người; người ngoài gia đình chờ gói Starter (F11.2).
- E11: F11.3 gộp vào F1.3; đăng ký công khai rời F11.4; thêm F11.7 Gói thuê bao.
