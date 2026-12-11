# Manual test #69: Màn giải thích điểm (FE)

AC của story: mỗi điểm có phần "Vì sao" nêu các thành phần. Cộng tiêu chí chấp nhận chung cho DS/FE của
backlog: không cuộn ngang ở 402×874 và 430×932, nội dung không nằm dưới Dynamic Island, vùng chạm
≥ 44×44, tương phản, màu không là tín hiệu duy nhất, vòng điểm có nhãn cho trình đọc màn hình, tôn trọng
`prefers-reduced-motion`, định dạng Việt Nam (`7g12p`, `58 ms`, `11,0`, `21:25`).

Màn: `/diem/[ngay]/[loai]`, `loai` là `hoi-phuc`, `giac-ngu`, `strain`. Dữ liệu đi qua
`apps/web/src/lib/scores/load-score-day.ts`; khi chưa nối API, query `?mau=` chọn mẫu:

| `?mau=` | Nội dung |
|---|---|
| (không có), `du` | Ngày bình thường: Hồi phục 75,7 → 76, Giấc ngủ 86,4 → 86, Strain 11,05 → 11,1 |
| `thap` | Hồi phục 14,7 → 15, dải đỏ |
| `dang-hoc` | Nền 5/14 ngày: chưa có Hồi phục; Giấc ngủ, Strain vẫn tính; chưa có Strain mục tiêu, tải |
| `tin-cay-thap` | Nền 9/14 (tạm tính); Strain 9,79 thiếu dữ liệu đeo, chỉ tính buổi tập |
| `thieu-hrv` | Spec §3.1: thiếu HRV đêm qua, Hồi phục không tính (`null`) |
| `tran-an-toan` | Hồi phục bị giới hạn ở 40 vì có từ 2 dấu hiệu sắp ốm; Strain mục tiêu trần 8 |

Màn này đã đọc `GET /api/scores/:date` (xem `manual-tests/69-scores-api.md`). Không có `?mau=` thì trang
lấy dữ liệu thật của DB QA; có `?mau=` thì trang vẫn trả mẫu tương ứng, kể cả ở chế độ `api`.

Evidence lưu ở `evidence/69/`: ảnh `MT-69-NN-<cỡ>-<loai>-<mau>.png` (ví dụ
`MT-69-03-402-hoi-phuc-thieu-hrv.png`), kết quả đo `MT-69-NN.json`.

## Chuẩn bị

- Ở gốc worktree của luồng QA: `pnpm install`, `pnpm build`. Web chạy chế độ mock
  (`NEXT_PUBLIC_KINETIQ_DATA_SOURCE` để trống hoặc `mock`).
- Cổng lấy từ bảng của [plan.md](../plan.md) (luồng `qa-ui` dùng `4753`). Kiểm tra cổng trống rồi chạy
  nền, ghi PID, **dừng khi xong**:

```bash
PORT=4753
lsof -i :$PORT -sTCP:LISTEN            # phải trống; có tiến trình thì dừng đúng PID đó, không đổi cổng
pnpm --filter @kinetiq/web start -p $PORT > /tmp/kinetiq-web-$PORT.log 2>&1 &
sleep 5; WEB_PID=$(lsof -ti :$PORT -sTCP:LISTEN); echo "WEB_PID=$WEB_PID"
# Khi xong: kill $WEB_PID
```

- Màn cần đăng nhập. Ở chế độ mock, đăng nhập bằng tài khoản Admin giả qua `/dang-nhap` (thông tin ở
  `apps/web/src/lib/auth/mock.ts`), hoặc trong Playwright đặt phiên giả trước khi mở trang:
  `localStorage.setItem("kinetiq.mockAuth", JSON.stringify({ sessionEmail: "admin@kinetiq.local", attempts: {} }))`.
- Hai cỡ khung nhìn **402×874** và **430×932**, tỉ lệ điểm ảnh 3. Chờ 1,5 giây cho vòng chạy xong trước
  khi chụp. Ảnh toàn trang: thanh điều hướng đáy là `fixed` nên sẽ đè giữa ảnh; chụp từng màn hình khi
  cuộn, hoặc đặt tạm `nav[aria-label='Điều hướng chính']{position:static}` chỉ để chụp toàn trang.

Đoạn đo dùng lại ở nhiều ca (dán vào Console hoặc `page.evaluate`, lưu JSON làm evidence):

```js
(() => {
  const d = document.documentElement;
  const hits = [...document.querySelectorAll("a,button,[tabindex]:not([tabindex='-1'])")]
    .filter((e) => e.offsetParent !== null || getComputedStyle(e).position === "fixed")
    .map((e) => ({ name: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40), w: e.offsetWidth, h: e.offsetHeight }));
  const h1 = document.querySelector("h1");
  return {
    viewport: `${innerWidth}x${innerHeight}`,
    noHorizontalScroll: d.scrollWidth <= d.clientWidth,
    overflowRight: [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > d.clientWidth + 0.5).length,
    smallTargets: hits.filter((h) => h.w < 44 || h.h < 44),
    h1: document.querySelectorAll("h1").length,
    h1Text: h1?.textContent,
    h1Top: h1?.getBoundingClientRect().top,
    headerBottom: document.querySelector("body header")?.getBoundingClientRect().bottom,
    ring: document.querySelector("[role=img][data-score]")?.getAttribute("aria-label"),
    ringAnimation: [...new Set([...document.querySelectorAll("[data-score] circle.animate-ring-fill")].map((c) => getComputedStyle(c).animationName))],
    sections: [...document.querySelectorAll("section[aria-labelledby]")].map((s) => document.getElementById(s.getAttribute("aria-labelledby"))?.textContent),
    why: [...document.querySelectorAll("#vi-sao li > p:first-child")].map((p) => p.textContent),
    algo: document.querySelector("code")?.textContent,
    activeTab: document.querySelector("nav [aria-current=page]")?.textContent,
  };
})()
```

## Các ca

### MT-69-01 Hồi phục ngày bình thường: "Vì sao" đủ thành phần

- **URL:** `/diem/2026-12-01/hoi-phuc`.
- **Kết quả mong đợi:** một `h1` "Hồi phục", dòng "Thứ Ba, 01/12/2026"; vòng lớn số `76` kèm `%` nhỏ, cung
  xanh, nhãn "Hồi phục tốt" có biểu tượng dấu tích. Mục "Vì sao" có lời dẫn và bốn dòng:
  - "HRV đêm qua 61 ms, cao hơn nền 3 ms" · "Kéo điểm lên" · "Trọng số 50% · đóng góp +0,25"
  - "Nhịp tim nghỉ 53 nhịp/phút, thấp hơn nền 1 nhịp/phút" · "Kéo điểm lên" · "Trọng số 25% · đóng góp +0,13"
  - "Giấc ngủ đêm qua 92%" · "Kéo điểm lên" · "Trọng số 15% · đóng góp +0,07"
  - "Nhịp thở khi ngủ 14,5 nhịp thở/phút, thấp hơn nền 0,1 nhịp thở/phút" · "Gần như không đổi điểm" ·
    "Trọng số 10% · đóng góp 0,00"
  Mục "Chất lượng dữ liệu" có "Trần an toàn: chưa áp"; cuối màn "Phiên bản công thức algo_version 1.1.0".
- **Evidence:** `MT-69-01-402-hoi-phuc-du.png`, `MT-69-01-430-hoi-phuc-du.png`, `MT-69-01.json`.

### MT-69-02 Hồi phục thấp: kéo điểm xuống, dấu trừ đúng ký tự

- **URL:** `/diem/2026-12-01/hoi-phuc?mau=thap`.
- **Kết quả mong đợi:** `15`, cung đỏ, nhãn "Cần nghỉ ngơi" có biểu tượng tam giác. HRV "49 ms, thấp hơn nền
  9 ms", "Kéo điểm xuống nhiều" (biểu tượng hai mũi tên xuống), "đóng góp −0,84" với dấu trừ U+2212
  (không phải gạch nối). Nhịp tim nghỉ "cao hơn nền 3 nhịp/phút", "Kéo điểm xuống".
- **Evidence:** ảnh ở 402 và 430.

### MT-69-03 Thiếu HRV đêm qua: Hồi phục không tính (Spec §3.1)

- **URL:** `/diem/2026-12-01/hoi-phuc?mau=thieu-hrv`.
- **Kết quả mong đợi:** giữa vòng `—` màu xám, chỉ có đường nền (không cung), **không** có số Hồi phục;
  chip "Thiếu HRV đêm qua" (biểu tượng vòng gạch chéo); **không** có chip "Độ tin cậy thấp". "Vì sao": "Hôm
  nay không tính điểm vì thiếu HRV đêm qua. Đeo đồng hồ khi ngủ để có điểm ngày mai." Chất lượng dữ liệu:
  "Thiếu HRV đêm qua, không tính Hồi phục". Nhãn đọc: "Hồi phục: chưa có điểm. Thiếu HRV đêm qua."
  Mở thêm `/diem/2026-12-01/giac-ngu?mau=thieu-hrv` và `/strain?mau=thieu-hrv`: hai điểm này vẫn có số.
- **Evidence:** ảnh ở 402 và 430, `MT-69-03.json` (trường `ring`).

### MT-69-04 Đang học nền 5/14 ngày

- **URL:** `/diem/2026-12-01/hoi-phuc?mau=dang-hoc`, rồi `/giac-ngu?mau=dang-hoc`, `/strain?mau=dang-hoc`.
- **Kết quả mong đợi:** Hồi phục: giữa vòng `5/14` và "ngày", cung xám dài 5/14, chip "Đang học cơ thể bạn
  (5/14 ngày)"; "Vì sao": "Kinetiq đang học nền cá nhân của bạn: đã có 5/14 ngày. Từ ngày thứ 7 có điểm
  tạm tính, đủ 14 ngày có điểm đầy đủ." Giấc ngủ `86` và Strain `11,1` vẫn có điểm và thành phần; Strain
  mục tiêu: "Có Strain mục tiêu khi Kinetiq có điểm Hồi phục và đủ dữ liệu tải."; Tải 7/28: "Cần thêm ngày
  có dữ liệu tập luyện để tính tải 7/28 ngày."
- **Evidence:** ảnh ba loại điểm ở 402 và 430.

### MT-69-05 Tạm tính và độ tin cậy thấp

- **URL:** `/diem/2026-12-01/hoi-phuc?mau=tin-cay-thap`, `/diem/2026-12-01/strain?mau=tin-cay-thap`.
- **Kết quả mong đợi:** Hồi phục `76` kèm chip "Tạm tính"; chất lượng dữ liệu "Tạm tính: nền cá nhân chưa
  đủ 14 ngày". Strain `9,8`, mức "Nhẹ", chip "Tạm tính" và "Độ tin cậy thấp", dòng lý do "Thiếu dữ liệu đeo
  · Chỉ tính buổi tập"; chất lượng dữ liệu nêu "Thiếu dữ liệu đeo: nhịp tim phủ dưới 60% giờ thức", "Chỉ
  tính buổi tập, không có nhịp tim cả ngày", "Tạm tính: …". Chip giữ màu dải, không làm nhạt.
- **Evidence:** ảnh hai màn ở 402 và 430.

### MT-69-06 Trần an toàn đã áp

- **URL:** `/diem/2026-12-01/hoi-phuc?mau=tran-an-toan`, `/diem/2026-12-01/strain?mau=tran-an-toan`.
- **Kết quả mong đợi:** Hồi phục `40`, cung vàng, nhãn "Hồi phục vừa"; chất lượng dữ liệu "Trần an toàn:
  Đã giới hạn Hồi phục ở 40% vì có từ 2 dấu hiệu sắp ốm"; cờ `cap_illness_signs` không lặp lại thành dòng
  riêng. Strain mục tiêu "11,6–14,6" và dòng "Trần an toàn: Không quá 8,0 vì có từ 2 dấu hiệu sắp ốm".
- **Evidence:** ảnh hai màn ở 402 và 430.

### MT-69-07 Giấc ngủ: nhu cầu bốn phần, chỉ số phụ, giờ nên đi ngủ

- **URL:** `/diem/2026-12-01/giac-ngu`.
- **Kết quả mong đợi:** `86`, cung tím, nhãn "Tối ưu" có biểu tượng. "Vì sao": "Ngủ thực 7g12p", "Nhu cầu
  ngủ 8g20p". Nhu cầu ngủ: "Nền theo tuổi 7g30p", "Bù Strain hôm qua +17p", "Bù nợ ngủ +34p", "Trừ ngủ
  trưa 0p", dòng tổng đậm "Nhu cầu đêm qua 8g20p". Chỉ số phụ (lưới hai cột): "Hiệu quả ngủ 92%", "Độ đều
  84", "Ngủ phục hồi 41%", "Nợ ngủ 34p". Giờ nên đi ngủ "21:25" cỡ lớn. Chất lượng: "Đủ dữ liệu, không có
  cờ nào."
- **Ghi chú:** các phần làm tròn riêng nên cộng tay có thể lệch tổng 1 phút (sai số cho phép ±1 phút).
- **Evidence:** ảnh ở 402 và 430.

### MT-69-08 Strain: buổi tập, Strain mục tiêu, tải 7/28

- **URL:** `/diem/2026-12-01/strain`.
- **Kết quả mong đợi:** `11,1` (một chữ số thập phân, dấu phẩy), cung xanh dương, nhãn "Vừa" có biểu tượng
  vạch sóng. "Vì sao": "Tải tim mạch cả ngày (TRIMP) 112". Buổi tập: "Chạy bộ buổi sáng", dòng phụ "Chạy
  bộ · 06:30 · 45p · TRIMP 88", bên phải "9,8" và "Strain". Strain mục tiêu "11,6–14,6" (gạch en). Tải
  7/28: chip "Tối ưu", câu "Tải 7 ngày thấp hơn 28 ngày 18%", hàng "Tải 7 ngày 98", "Tải 28 ngày 120",
  "Tỉ lệ 7/28 0,82".
- **Evidence:** ảnh ở 402 và 430.

### MT-69-09 Đường dẫn sai về trang không tìm thấy

- **URL:** `/diem/2026-13-01/hoi-phuc`, `/diem/2026-02-30/strain`, `/diem/01-12-2026/giac-ngu`,
  `/diem/2026-12-01/recovery`; thêm `/diem/2028-02-29/strain` (năm nhuận, hợp lệ) và
  `/diem/2026-12-01/hoi-phuc?mau=khong-co` (mẫu lạ).
- **Kết quả mong đợi:** bốn URL đầu hiện nội dung "không tìm thấy" (HTML có `NEXT_HTTP_ERROR_FALLBACK;404`),
  không hiện màn điểm. Mã HTTP hiện là 200 do Next.js đã gửi phần đầu trang trước khi trang con gọi
  `notFound()`; ghi lại mã thực tế trong evidence. Ngày 29/02/2028 mở bình thường; mẫu lạ dùng mẫu mặc định.
- **Evidence:** `MT-69-09.txt` (URL, mã HTTP, có hay không chuỗi 404).

### MT-69-10 Không cuộn ngang, không nằm dưới Dynamic Island, vùng chạm

- **Bước:** chạy đoạn đo ở cả hai cỡ cho đủ 12 tổ hợp: `hoi-phuc` × sáu mẫu, `giac-ngu` × `du`, `dang-hoc`,
  `strain` × `du`, `dang-hoc`, `tin-cay-thap`, `tran-an-toan`.
- **Kết quả mong đợi:** `noHorizontalScroll: true`, `overflowRight: 0`; `smallTargets: []` (nút "Hôm nay"
  và năm mục thanh đáy ≥ 44×44); `h1Top ≥ headerBottom` (tiêu đề dưới đầu trang dính, đầu trang đã cộng
  `safe-area-inset-top`); thanh đáy cộng `safe-area-inset-bottom`, mục cuối không bị che khi cuộn hết.
  Console không có lỗi.
- **Evidence:** `MT-69-10.json`.

### MT-69-11 Trình đọc màn hình

- **Bước:** đọc trường `ring` và `sections` của đoạn đo; mở VoiceOver (macOS: Cmd+F5), đi qua màn Hồi phục
  `du`, `thieu-hrv` và màn Strain `tin-cay-thap`.
- **Kết quả mong đợi:**
  - Vòng điểm là một phần tử ảnh với câu: "Hồi phục 76%, hồi phục tốt."; "Hồi phục: chưa có điểm. Thiếu
    HRV đêm qua."; "Giấc ngủ 86 trên 100, mức Tối ưu."; "Strain 9,8 trên 21, mức Nhẹ. Tạm tính, nền cá
    nhân mới có 9 trên 14 ngày. Độ tin cậy thấp: thiếu dữ liệu đeo, chỉ tính buổi tập."
  - Mỗi mục là `section` có tên từ `h2`: "Vì sao", "Chất lượng dữ liệu" (Giấc ngủ thêm "Nhu cầu ngủ",
    "Chỉ số phụ", "Giờ nên đi ngủ"; Strain thêm "Buổi tập", "Strain mục tiêu", "Tải 7/28 ngày").
  - Nút quay lại đọc "Quay lại Hôm nay, liên kết". Biểu tượng mũi tên tác động không được đọc riêng; chiều
    tác động đọc bằng chữ "Kéo điểm lên".
- **Evidence:** `MT-69-11.json`, ghi chú VoiceOver trong `MT-69-11.txt`.

### MT-69-12 Giảm chuyển động

- **Bước:** bật Giảm chuyển động (macOS: Cài đặt > Trợ năng > Màn hình; Playwright
  `reducedMotion: "reduce"`), mở `/diem/2026-12-01/hoi-phuc`.
- **Kết quả mong đợi:** `ringAnimation` là `["none"]`; cung hiện ngay 76% chu vi, không chạy từ 0. Khi tắt
  Giảm chuyển động, `ringAnimation` là `["ring-fill"]`.
- **Evidence:** `MT-69-12.json` (hai lần đo).

### MT-69-13 Quay lại và tab đang chọn

- **Bước:** từ `/` mở `/diem/2026-12-01/strain` (gõ địa chỉ), bấm "Hôm nay" ở đầu màn; dùng phím Tab từ
  đầu trang.
- **Kết quả mong đợi:** thanh đáy sáng mục "Hôm nay" (`aria-current="page"`) khi ở màn giải thích; bấm nút
  về `/`; vòng focus 2px hiện quanh nút khi đi bằng Tab.
- **Evidence:** `MT-69-13-402-quay-lai.png` (trạng thái focus).
