# Manual test #56: Trạng thái "Đang học cơ thể bạn", "Tạm tính", "Độ tin cậy thấp" (DS)

AC của story: mỗi trạng thái có biến thể cho vòng điểm và ô chỉ số; "Độ tin cậy thấp" luôn kèm lý do
("Thiếu dữ liệu đeo", "Thiếu HRV đêm qua", "Chỉ tính buổi tập"). Cộng tiêu chí chấp nhận chung cho
DS/FE của backlog: không cuộn ngang ở 402×874 và 430×932, vùng chạm ≥ 44×44, tương phản, màu không là
tín hiệu duy nhất, vòng điểm có nhãn cho trình đọc màn hình, tôn trọng `prefers-reduced-motion`, định
dạng Việt Nam. Thiết kế: [`docs/design/score-states.md`](../../../docs/design/score-states.md).

Evidence lưu ở `evidence/56/`: ảnh `MT-56-NN-<cỡ>-<mẫu>.png` (ví dụ `MT-56-02-402-mau-vong-hoc.png`),
kết quả đo `MT-56-NN.json`. Trang thử không gọi máy chủ, không cần đăng nhập, không cần database.

## Chuẩn bị

- Ở gốc worktree của luồng QA: `pnpm install`, `pnpm build`.
- Cổng web lấy từ bảng của [plan.md](../plan.md) (luồng `qa-ui` dùng `4753`). Kiểm tra cổng trống rồi
  chạy nền, ghi lại PID, **dừng khi xong**:

```bash
PORT=4753
lsof -i :$PORT -sTCP:LISTEN            # phải trống; có tiến trình thì dừng đúng PID đó, không đổi cổng
pnpm --filter @kinetiq/web start -p $PORT > /tmp/kinetiq-web-$PORT.log 2>&1 &
sleep 5; WEB_PID=$(lsof -ti :$PORT -sTCP:LISTEN); echo "WEB_PID=$WEB_PID"
# Khi xong: kill $WEB_PID
```

- Trình duyệt có công cụ đặt cỡ khung nhìn (Playwright, DevTools Device Mode hoặc agent-browser). Hai
  cỡ: **402×874** và **430×932**, tỉ lệ điểm ảnh 3.
- URL: `http://localhost:4753/thu-diem`. Mỗi mẫu có id neo để cuộn tới và chụp riêng:

| Id neo | Thành phần | Trạng thái |
|---|---|---|
| `mau-vong-du` | Vòng lg | Hồi phục 75,7, đủ tin cậy |
| `mau-vong-hoc` | Vòng lg | Đang học 5/14 |
| `mau-vong-hoc-0` | Vòng lg | Đang học 0/14 |
| `mau-vong-hoc-13` | Vòng lg | Đang học 13/14 |
| `mau-vong-tam-tinh` | Vòng lg | Hồi phục 58,2, tạm tính 9/14 |
| `mau-vong-thieu-hrv` | Vòng lg | Hồi phục không tính được: thiếu HRV đêm qua (Spec §3.1) |
| `mau-vong-thieu-deo` | Vòng lg | Giấc ngủ 71,6, độ tin cậy thấp: thiếu dữ liệu đeo |
| `mau-vong-hai-ly-do` | Vòng lg | Strain 9,79, tạm tính 9/14 kèm thiếu dữ liệu đeo, chỉ tính buổi tập |
| `mau-vong-trong` | Vòng lg | Giấc ngủ chưa có điểm |
| `mau-hang-hoc` | Ba vòng md | `scoreDayLearningFixture` |
| `mau-hang-tam-tinh` | Ba vòng md | `scoreDayLowConfidenceFixture` |
| `mau-o-du` | Ô (liên kết) | HRV đêm 61 ms, +3 ms so với nền |
| `mau-o-hoc` | Ô | HRV đêm 61 ms, đang học 5/14 |
| `mau-o-hoc-diem` | Ô | Hồi phục chưa có điểm, đang học 5/14 |
| `mau-o-tam-tinh` | Ô | Nhịp tim nghỉ 53 nhịp/phút, tạm tính |
| `mau-o-thieu-hrv` | Ô | HRV đêm `—`, thiếu HRV đêm qua |
| `mau-o-thieu-deo` | Ô | Thời lượng ngủ 7g12p, thiếu dữ liệu đeo |
| `mau-o-hai-ly-do` | Ô | Strain 9,8, tạm tính kèm hai lý do |
| `mau-o-trong` | Ô | Số bước chưa có dữ liệu |

Đoạn đo dùng lại ở nhiều ca (dán vào Console hoặc `page.evaluate`, trả JSON để lưu evidence):

```js
(() => {
  const d = document.documentElement;
  const hits = [...document.querySelectorAll("a,button,[tabindex]:not([tabindex='-1'])")]
    .filter((e) => e.offsetParent !== null)
    .map((e) => ({ name: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40), w: e.offsetWidth, h: e.offsetHeight }));
  return {
    viewport: `${innerWidth}x${innerHeight}`,
    scrollWidth: d.scrollWidth,
    clientWidth: d.clientWidth,
    noHorizontalScroll: d.scrollWidth === d.clientWidth,
    smallTargets: hits.filter((h) => h.w < 44 || h.h < 44),
    h1: document.querySelectorAll("h1").length,
    rings: [...document.querySelectorAll("[role=img][data-score]")].map((e) => ({ id: e.closest("[id^=mau-]")?.id, label: e.getAttribute("aria-label") })),
    ringAnimation: [...new Set([...document.querySelectorAll("[data-score] circle.animate-ring-fill")].map((c) => getComputedStyle(c).animationName))],
  };
})()
```

## Các ca

### MT-56-01 Trang mở được, đúng một h1, không cuộn ngang

- **Bước:** mở `/thu-diem` ở 402×874 khi chưa đăng nhập, chạy đoạn đo; lặp lại ở 430×932.
- **Kết quả mong đợi:** HTTP 200, không chuyển về `/dang-nhap`; `h1 = 1` ("Trạng thái điểm");
  `noHorizontalScroll: true` ở cả hai cỡ; Console không có lỗi.
- **Evidence:** `MT-56-01.json` (kết quả đo hai cỡ).

### MT-56-02 Chụp ảnh toàn trang ở 402×874

- **Bước:** khung nhìn 402×874, tỉ lệ 3, chờ 1,5 giây cho vòng chạy xong, chụp toàn trang; chụp riêng
  từng id neo `mau-vong-*`, `mau-hang-*`, `mau-o-*`.
- **Kết quả mong đợi:** không chữ nào bị cắt bằng dấu ba chấm; chip xuống dòng trong cột; "13/14" nằm
  gọn trong lòng vòng, không đè lên nét; thanh điều hướng đáy không che mẫu cuối.
- **Evidence:** `MT-56-02-402-toan-trang.png`, `MT-56-02-402-<id>.png`.

### MT-56-03 Chụp ảnh toàn trang ở 430×932

- **Bước:** như MT-56-02 với 430×932.
- **Kết quả mong đợi:** như MT-56-02.
- **Evidence:** `MT-56-03-430-toan-trang.png`, `MT-56-03-430-<id>.png`.

### MT-56-04 Đang học: biến thể vòng điểm

- **Dữ liệu:** `mau-vong-hoc`, `mau-vong-hoc-0`, `mau-vong-hoc-13`, vòng Hồi phục trong `mau-hang-hoc`.
- **Kết quả mong đợi:**
  - Giữa vòng hiện `5/14` và `ngày`; không hiện số điểm hay `%`.
  - Cung màu xám (`text-subtle`) dài khoảng 5/14 vòng; `0/14` chỉ có đường nền, không có chấm tròn;
    `13/14` gần kín vòng.
  - Dưới vòng có chip "Đang học cơ thể bạn (5/14 ngày)" kèm biểu tượng lịch; không có nhãn mức hồi phục.
- **Evidence:** ảnh `MT-56-04-402-mau-vong-hoc.png`, `...-hoc-0.png`, `...-hoc-13.png`.

### MT-56-05 Đang học: biến thể ô chỉ số

- **Dữ liệu:** `mau-o-hoc`, `mau-o-hoc-diem`.
- **Kết quả mong đợi:** `mau-o-hoc` hiện `61 ms`, thanh tiến độ khoảng 36%, không có dòng "so với nền",
  chip "Đang học cơ thể bạn (5/14 ngày)". `mau-o-hoc-diem` hiện `5/14 ngày` ở chỗ số.
- **Evidence:** ảnh hai ô ở 402.

### MT-56-06 Tạm tính: vòng và ô

- **Dữ liệu:** `mau-vong-tam-tinh`, `mau-o-tam-tinh`, vòng Hồi phục và Giấc ngủ trong `mau-hang-tam-tinh`.
- **Kết quả mong đợi:** vẫn hiện điểm (`58` + `%`, cung vàng, nhãn "Hồi phục vừa" có biểu tượng); thêm
  chip "Tạm tính" biểu tượng đồng hồ cát. Ô giữ `53 nhịp/phút` và "−1 nhịp/phút so với nền" (dấu trừ
  U+2212), thêm chip "Tạm tính". Không có chip "Độ tin cậy thấp".
- **Evidence:** ảnh vòng và ô ở 402.

### MT-56-07 Độ tin cậy thấp luôn kèm lý do

- **Dữ liệu:** `mau-vong-thieu-deo`, `mau-vong-hai-ly-do`, `mau-o-thieu-deo`, `mau-o-hai-ly-do`, vòng
  Strain trong `mau-hang-tam-tinh`; riêng `mau-vong-thieu-hrv`, `mau-o-thieu-hrv` cho trạng thái không
  tính được.
- **Kết quả mong đợi:** mỗi mẫu độ tin cậy thấp có chip "Độ tin cậy thấp" (biểu tượng vòng tròn chấm than)
  và ngay dưới là dòng lý do đúng chữ: "Thiếu dữ liệu đeo"; "Thiếu dữ liệu đeo · Chỉ tính buổi tập". Mẫu
  hai lý do có cả chip "Tạm tính" đứng trước. Không mẫu nào có chip "Độ tin cậy thấp" mà thiếu dòng lý do.
  Hai mẫu thiếu HRV (Spec §3.1: Hồi phục không tính) hiện `—`, không vẽ cung, một chip "Thiếu HRV đêm qua"
  biểu tượng vòng gạch chéo và **không** có chip "Độ tin cậy thấp".
- **Evidence:** ảnh các mẫu ở 402 và 430.

### MT-56-08 Ca lỗi: chưa có điểm, chưa có dữ liệu

- **Dữ liệu:** `mau-vong-trong`, `mau-o-trong`.
- **Kết quả mong đợi:** giữa vòng `—` màu xám, chỉ có đường nền, không có chip nào; ô hiện `—`, không có
  dòng "so với nền" trống.
- **Evidence:** ảnh hai mẫu ở 402.

### MT-56-09 Nhãn trình đọc màn hình

- **Bước:** chạy đoạn đo, đọc trường `rings`; mở VoiceOver (macOS: Cmd+F5) đi qua `mau-vong-*` và
  `mau-o-hai-ly-do`.
- **Kết quả mong đợi:** mỗi vòng là một phần tử ảnh với nhãn đúng câu, ví dụ:
  - `mau-vong-du`: "Hồi phục 76%, hồi phục tốt."
  - `mau-vong-hoc`: "Hồi phục: chưa có điểm. Đang học cơ thể bạn, đã có 5 trên 14 ngày dữ liệu."
  - `mau-vong-thieu-hrv`: "Hồi phục: chưa có điểm. Thiếu HRV đêm qua." (giữ chữ hoa "HRV")
  - `mau-vong-hai-ly-do`: "Strain 9,8 trên 21, mức Nhẹ. Tạm tính, nền cá nhân mới có 9 trên 14 ngày. Độ tin cậy
    thấp: thiếu dữ liệu đeo, chỉ tính buổi tập."
  - `mau-vong-trong`: "Giấc ngủ: chưa có điểm."
  VoiceOver không đọc riêng số giữa vòng hay biểu tượng. Ô `mau-o-hai-ly-do` đọc "… Độ tin cậy thấp, Lý do:
  Thiếu dữ liệu đeo · Chỉ tính buổi tập"; ô `mau-o-trong` đọc "Chưa có dữ liệu" thay cho dấu gạch.
- **Evidence:** `MT-56-09.json` (trường `rings`), ghi chú VoiceOver trong `MT-56-09.txt`.

### MT-56-10 Vùng chạm ≥ 44×44 và bàn phím

- **Bước:** chạy đoạn đo ở 402×874 và 430×932; nhấn Tab từ đầu trang tới hết.
- **Kết quả mong đợi:** `smallTargets` rỗng (bốn liên kết mục lục cao 44px, ô `mau-o-du` cao ≥ 44px).
  Trong vùng nội dung, thứ tự Tab là bốn liên kết mục lục → ô `mau-o-du` (ngoài các liên kết của khung ứng dụng: đầu trang, thanh đáy); vòng điểm và các ô tĩnh không nhận focus. Vòng focus
  màu `focus` nhìn thấy trên ô `mau-o-du`; nhấn giữ ô thì nền đổi sang `surface-pressed`.
- **Evidence:** `MT-56-10.json`, ảnh `MT-56-10-402-focus-mau-o-du.png`.

### MT-56-11 Giảm chuyển động

- **Bước:** Playwright `reducedMotion: "reduce"` (hoặc bật "Giảm chuyển động" của hệ điều hành), tải lại
  trang, chụp ngay sau khi tải (không chờ); chạy đoạn đo.
- **Kết quả mong đợi:** `ringAnimation` là `["none"]`; ảnh chụp ngay sau khi tải đã có cung đúng giá trị
  cuối (Hồi phục 76% gần ba phần tư vòng). Không có gì xoay, trượt hay nhấp nháy. Khi tắt giảm chuyển
  động, `ringAnimation` là `["ring-fill"]` và ba vòng trong `mau-hang-*` chạy lệch nhau.
- **Evidence:** `MT-56-11.json`, ảnh `MT-56-11-402-giam-chuyen-dong.png`.

### MT-56-12 Định dạng Việt Nam và lời văn

- **Kết quả mong đợi:** số thập phân dùng dấu phẩy (`9,8`, `11,1`); thời lượng `7g12p`; dấu trừ là `−`;
  không có chữ tiếng Anh trong giao diện (kể cả `aria-label`); thuật ngữ đúng: Hồi phục, Giấc ngủ, Strain,
  HRV.
- **Evidence:** ghi chú trong `MT-56-12.txt`.

## Dọn dẹp

`kill $WEB_PID`; kiểm tra `lsof -i :4753 -sTCP:LISTEN` trống.
