# Manual test #35: Màn kết nối Garmin và nút "Kiểm tra kết nối" (FE)

AC của story: **key sai hiện lỗi kèm hướng dẫn**. Cộng tiêu chí chấp nhận chung cho DS/FE của
[backlog](../../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md): không cuộn ngang ở
402×874 và 430×932, không nằm dưới Dynamic Island, vùng chạm ≥ 44×44, màu không là tín hiệu duy nhất,
nhãn trình đọc màn hình, `prefers-reduced-motion`, định dạng Việt Nam, lời văn tiếng Việt.

Màn thật: `/toi/garmin` (mở từ hàng "Kết nối Garmin" trong thẻ "Hồ sơ và gia đình" của `/toi`). Thành
phần trình bày là của #31 ([thiết kế](../../../docs/design/garmin-connect-screens.md)); ca này kiểm phần
#35 thêm: gọi API, điều hướng bốn màn, focus, hỏi lại khi nạp lịch sử, ngắt kết nối, lối vào từ `/toi`.

Evidence ở `evidence/35/`: ảnh `MT-35-NN-<402|430>-<trạng-thái>.png`, kết quả đo `MT-35-NN.json`,
request/response API thật `MT-35-NN-api.json` (method, URL, header đã che cookie, thân gửi **đã che
key**, status, thân nhận). **Không dán key Garmin thật vào ô nhập**; chỉ dùng chuỗi thử ghi trong ca.

## Chuẩn bị chung

- Ở gốc worktree QA: `pnpm install`, `pnpm --filter @kinetiq/contracts build`.
- Cổng theo [plan.md](../plan.md): web QA UI `4653`, api `4652`, máy chủ Garmin giả lập `4659`. Trước
  khi chạy kiểm tra cổng trống (`lsof -i :4653 -sTCP:LISTEN`); có tiến trình cũ thì dừng đúng PID đó,
  không đổi cổng. Ghi PID mọi tiến trình đã chạy và **dừng khi xong**.
- Trình duyệt có đặt cỡ khung nhìn (DevTools Device Mode, Playwright Chromium hoặc agent-browser), hai
  cỡ **402×874** và **430×932**, tỉ lệ điểm ảnh 3, giả lập cảm ứng.
- Chụp ảnh: chụp cả màn hình nhìn thấy; màn dài thì chụp thêm ảnh cuộn xuống cuối (`…-cuoi.png`).

### Chế độ mock

```bash
PORT=4653
NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock pnpm --filter @kinetiq/web exec next dev -p $PORT > /tmp/kinetiq-web-$PORT.log 2>&1 &
sleep 6; WEB_PID=$(lsof -ti :$PORT -sTCP:LISTEN); echo "WEB_PID=$WEB_PID"   # khi xong: kill $WEB_PID
```

- Đăng nhập mock: `admin@kinetiq.local`, mật khẩu là hằng `MOCK_ADMIN_PASSWORD` trong
  `apps/web/src/lib/auth/mock.ts`.
- Kịch bản chọn bằng `?kich-ban=` (giữ nguyên khi đi giữa `/toi` và `/toi/garmin`). Trạng thái kết nối
  mock giữ trong bộ nhớ của tab theo kịch bản; **tải lại trang thì về trạng thái đầu của kịch bản**.

| `?kich-ban=` | Kết nối lúc mở |
|---|---|
| (trống), `ready`, `learning`, `sync-failed` | Đã kết nối, nạp xong 28/28, đồng bộ lần cuối 22:00, 08/12/2026 |
| `garmin-not-connected` | Chưa kết nối |
| `garmin-backfilling` | Đã kết nối, đang nạp 12/28 ngày (mock nạp thêm 4 ngày mỗi 3 giây) |
| `garmin-needs-reauth` | Key hết hạn, đồng bộ thành công lần cuối 22:00, 07/12/2026 |
| `garmin-invalid` | Key sai |
| `rate-limited`, `offline`, `unauthorized` | Mọi lời gọi lỗi 429 / mất mạng / 401 |

Key thử ở chế độ mock (đủ 20 ký tự, so tiền tố không phân biệt hoa thường; Garmin giả lập trả sau 1,2 giây):

| Key thử | Kết quả |
|---|---|
| `sai-key-thu-nghiem-0001` | `INVALID_KEY`: Garmin không nhận key |
| `ban-garmin-thu-nghiem-0001` | `UPSTREAM_UNAVAILABLE`: Garmin bận |
| `gioi-han-thu-nghiem-0001` | `RATE_LIMITED`, `retryAfterSec` 120 |
| `loi-may-chu-thu-nghiem-0001` | Máy chủ Kinetiq lỗi 500 |
| `khoa-hop-le-thu-nghiem-0001` (hoặc chuỗi khác) | Đúng: đã kết nối, nạp lịch sử 0/28 → 28/28 |

### Chế độ API thật

Cần nhánh đã gộp #32, #33, #34 (API `sources`) vào cùng nhánh với #35.

1. Database `kinetiq_e2_qaui` trên `kinetiq-postgres:5433`, chạy migration, có một người dùng thử (theo
   `manual-tests/33-garmin-connect-api.md`).
2. Máy chủ Garmin giả lập trên `4659` với một key thử hợp lệ (chuỗi thử, không phải key thật):

   ```bash
   GARMIN_FAKE_PORT=4659 GARMIN_FAKE_DATA_DIR="<repo chính>/data/spike/owner" \
   GARMIN_FAKE_VALID_KEYS="fake-key-owner-0000000000000001" \
   pnpm --filter @kinetiq/garmin-fake start > /tmp/garmin-fake-4659.log 2>&1 &
   ```

3. API trên `4652` với `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4659` và `KINETIQ_ENCRYPTION_KEY`
   của môi trường QA. Worker chạy nếu muốn thấy nạp lịch sử tiến lên.
4. Web: `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api KINETIQ_API_URL=http://localhost:4652 pnpm --filter @kinetiq/web build`
   rồi `pnpm --filter @kinetiq/web exec next start -p 4653` (rewrite `/api/*` ghi vào bản build nên đổi
   `KINETIQ_API_URL` phải build lại).
5. Đăng nhập bằng người dùng thử. Lệnh `sources:connect-from-env` (key thật của chủ dự án) **không dùng**
   ở đây; key được dán qua giao diện bằng key thử của máy chủ giả lập.
6. Lưu request/response từ tab Network (che `Cookie`, `Set-Cookie`, và thay giá trị `apiKey` trong thân
   PUT bằng `"<đã che>"`).

Đoạn đo dùng lại (dán vào Console, lưu kết quả thành `MT-35-NN.json`):

```js
(() => {
  const d = document.documentElement;
  const hits = [...document.querySelectorAll("main a, main button, main input, nav a")]
    .filter((e) => e.offsetParent !== null)
    .map((e) => ({ name: (e.getAttribute("aria-label") || e.textContent || e.name || "").trim().slice(0, 40), w: Math.round(e.getBoundingClientRect().width), h: Math.round(e.getBoundingClientRect().height) }));
  return {
    viewport: `${innerWidth}x${innerHeight}`,
    scrollWidth: d.scrollWidth,
    clientWidth: d.clientWidth,
    h1: [...document.querySelectorAll("h1")].map((h) => h.textContent),
    small: hits.filter((t) => t.h < 44 || t.w < 44),
    focused: document.activeElement?.tagName + (document.activeElement?.getAttribute("tabindex") === "-1" ? "[tabindex=-1]" : ""),
  };
})();
```

## Ca kiểm thử: chế độ mock

### MT-35-01 Lối vào từ `/toi`, chip trạng thái theo kết nối

- Dữ liệu: lần lượt `?kich-ban=garmin-not-connected`, `garmin-backfilling`, (trống), `garmin-needs-reauth`, `garmin-invalid`.
- Bước: mở `/toi?kich-ban=…` ở mỗi cỡ; chụp thẻ "Hồ sơ và gia đình".
- Mong đợi: thẻ có hàng "Kết nối Garmin" (biểu tượng đồng hồ, mũi tên phải, cao ≥ 56px). Chip và dòng phụ:

  | Kịch bản | Chip (có biểu tượng) | Dòng phụ |
  |---|---|---|
  | `garmin-not-connected` | xám "Chưa kết nối" | Dán key Personal API để Kinetiq đọc dữ liệu từ đồng hồ. |
  | `garmin-backfilling` | xanh "Đã kết nối" | Đang nạp lịch sử 12/28 ngày |
  | (trống) | xanh "Đã kết nối" | Đồng bộ lần cuối 22:00, 08/12/2026 |
  | `garmin-needs-reauth` | đỏ tam giác "Key đã hết hạn" | Đồng bộ đang tạm dừng. Hãy nhập key Garmin mới. |
  | `garmin-invalid` | đỏ tam giác "Key không hợp lệ" | Garmin không nhận key đã dán. Hãy nhập lại key. |

  Trong lúc tải hàng hiện "Đang tải trạng thái…". Bấm hàng mở `/toi/garmin?kich-ban=…` (giữ kịch bản).
  Không cuộn ngang. Ảnh: `MT-35-01-<cỡ>-<kịch-bản>.png`.

### MT-35-02 Màn 1: hướng dẫn tạo key

- Dữ liệu: `/toi/garmin?kich-ban=garmin-not-connected`.
- Mong đợi: "Đang tải kết nối Garmin…" thoáng qua, rồi "Bước 1/4 · Tạo key", h1 "Tạo key Garmin", bốn
  bước đánh số, nút viền "Mở Garmin Connect" (mở thẻ mới tới trang Personal API), hai ghi chú, nút
  "Tôi đã có key", ghost "Để sau" (về `/toi`). Trên cùng có liên kết "‹ Tôi" cao ≥ 44px. Mục "Tôi" của
  thanh điều hướng đáy được chọn. Mở màn không tự giành focus. Ảnh: `MT-35-02-<cỡ>-huong-dan.png` (+ `-cuoi`).

### MT-35-03 Màn 2: dán key, kiểm tra hình thức

- Bước: bấm "Tôi đã có key"; bấm "Kiểm tra kết nối" khi ô trống; gõ `abc`, bấm lại.
- Mong đợi: sang "Bước 2/4 · Dán key", h1 "Dán key Garmin"; focus nằm ở đầu màn mới (phần tử
  `tabindex=-1` bọc màn), không rơi về đầu trang. Ô "Key Personal API" là `type=password`,
  `name=garmin-api-key`, `autocomplete=off`; nút "Hiện key" 44×44. Ô trống: "Dán key Garmin vào ô này.",
  focus về ô. `abc`: "Key quá ngắn, hãy chép lại toàn bộ key từ Garmin Connect." Không gọi máy chủ (không
  sang màn 3). Ảnh: `MT-35-03-<cỡ>-dan-key.png`, `MT-35-03-<cỡ>-key-ngan.png`.

### MT-35-04 Key sai hiện lỗi kèm hướng dẫn (AC)

- Bước: ở màn 2 dán `sai-key-thu-nghiem-0001`, bấm "Kiểm tra kết nối" (hoặc Return). Chụp màn 3 khi
  thấy, rồi màn 4.
- Mong đợi:
  - Màn 3 "Bước 3/4 · Kiểm tra", h1 "Đang kiểm tra kết nối", vòng xoay và "Đang kiểm tra key với Garmin…";
    ô key đã biến mất khỏi DOM (`document.querySelector('[name=garmin-api-key]') === null`).
  - Sau khoảng 1,2 giây: màn 4 h1 "Garmin không nhận key này" trong `role="alert"`, biểu tượng chấm than,
    mô tả "Key có thể bị chép thiếu, đã bị xoá trên Garmin Connect, hoặc là key của tài khoản khác.",
    khối **"Cách khắc phục"** ba bước đánh số (mở Personal API; xoá key cũ rồi tạo key mới; chép toàn bộ
    key và dán lại), nút "Nhập lại key" và "Mở Garmin Connect". Khối "Quản lý kết nối" có "Kiểm tra lần
    cuối …" và "Ngắt kết nối Garmin", **không** có nút "Kiểm tra kết nối".
  - Bấm "Nhập lại key": màn 2 có khối đỏ "Garmin không nhận key này / Hãy tạo key mới trên Garmin
    Connect rồi dán lại toàn bộ key.", ô key trống.
- Ảnh: `MT-35-04-<cỡ>-dang-kiem-tra.png`, `MT-35-04-<cỡ>-key-sai.png` (+ `-cuoi`), `MT-35-04-<cỡ>-nhap-lai.png`.

### MT-35-05 Key đúng: đã kết nối, nạp lịch sử tự cập nhật

- Bước: tiếp MT-35-04, dán `khoa-hop-le-thu-nghiem-0001`, bấm "Kiểm tra kết nối"; để yên trên màn 4 ~30
  giây; chụp ở 0/28, khoảng 12/28 và khi xong. Trước khi để yên, đặt focus vào "Về Hôm nay" bằng Tab.
- Mong đợi: h1 "Đã kết nối Garmin" (`role="status"`), "Đang chuẩn bị nạp lịch sử 28 ngày", thanh rỗng;
  cứ ~3 giây số ngày tăng (4, 8, 12 … 28) mà **không tải lại trang và focus vẫn ở "Về Hôm nay"**. Tới
  28/28 màn tự đổi sang "Lịch sử đã nạp xong…" kèm "Đồng bộ lần cuối HH:MM, 08/12/2026" và "Đổi key".
  `progressbar` có `aria-valuetext` "12 trên 28 ngày". Ảnh: `MT-35-05-<cỡ>-nap-0.png`,
  `MT-35-05-<cỡ>-nap-12.png`, `MT-35-05-<cỡ>-da-ket-noi.png` (+ `-cuoi`).

### MT-35-06 Đang nạp lịch sử khi mở màn, rời màn thì dừng

- Dữ liệu: `/toi/garmin?kich-ban=garmin-backfilling`.
- Mong đợi: mở ra thẳng màn 4 "Đang nạp lịch sử 12/28 ngày" (thanh 42%), tự tăng như MT-35-05. Bấm
  "‹ Tôi" giữa chừng: hàng "Kết nối Garmin" ở `/toi` hiện số ngày mới nhất. (Kiểm việc dừng hỏi lại
  bằng tab Network ở MT-35-18.) Ảnh: `MT-35-06-<cỡ>-nap-12.png`.

### MT-35-07 Đã kết nối: nút "Kiểm tra kết nối"

- Dữ liệu: `/toi/garmin` (không kịch bản).
- Bước: cuộn tới "Quản lý kết nối", bấm "Kiểm tra kết nối".
- Mong đợi: màn 4 "Đã kết nối Garmin", "Đồng bộ lần cuối 22:00, 08/12/2026"; khối "Quản lý kết nối"
  (h2) có "Kiểm tra lần cuối 21:14, 08/12/2026", nút "Kiểm tra kết nối" (viền, biểu tượng mũi tên vòng)
  và "Ngắt kết nối Garmin". Bấm: qua màn 3 khoảng 1,2 giây rồi về màn 4 đã kết nối, "Kiểm tra lần cuối"
  đổi sang giờ hiện tại; focus ở đầu màn mới. Ảnh: `MT-35-07-<cỡ>-da-ket-noi.png`, `MT-35-07-<cỡ>-quan-ly.png`.

### MT-35-08 Ngắt kết nối có xác nhận

- Bước: bấm "Ngắt kết nối Garmin"; bấm "Giữ kết nối"; mở lại, bấm "Ngắt kết nối"; quay về `/toi` bằng "‹ Tôi".
- Mong đợi: nút có `aria-expanded="true"`, hiện nhóm `role="group"` "Xác nhận ngắt kết nối Garmin" với
  câu "Ngắt kết nối Garmin? Kinetiq xoá key đã lưu và ngừng đồng bộ. Muốn kết nối lại, bạn cần dán key
  Personal API một lần nữa.", nút đỏ "Ngắt kết nối" và "Giữ kết nối"; focus nằm ở "Giữ kết nối". "Giữ
  kết nối" đóng nhóm, focus về "Ngắt kết nối Garmin". Xác nhận: nút "Đang ngắt…", rồi về màn 1 có khối
  xanh "Đã ngắt kết nối Garmin / Kinetiq đã xoá key và ngừng đồng bộ. Dán key mới bất cứ lúc nào để kết
  nối lại." Hàng ở `/toi` thành "Chưa kết nối". Hai nút xác nhận không bị thanh điều hướng đáy che khi
  cuộn tới cuối. Ảnh: `MT-35-08-<cỡ>-xac-nhan.png`, `MT-35-08-<cỡ>-da-ngat.png`.

### MT-35-09 Key hết hạn (`needs_reauth`): cảnh báo và đường nhập key mới

- Dữ liệu: `/toi?kich-ban=garmin-needs-reauth` rồi bấm hàng "Kết nối Garmin".
- Mong đợi: màn 4 h1 "Key Garmin đã hết hạn" (`role="alert"`, chấm than), "Kinetiq đã tạm dừng đồng bộ
  cho tới khi bạn nhập key mới. Dữ liệu đã đồng bộ vẫn giữ nguyên.", "Cách khắc phục" ba bước, dòng
  "Đồng bộ thành công lần cuối 22:00, 07/12/2026. Dữ liệu tới lúc đó vẫn giữ nguyên.", nút "Nhập key
  mới" và "Mở Garmin Connect"; khối quản lý chỉ có "Ngắt kết nối Garmin". Bấm "Nhập key mới": màn 2 h1
  "Nhập key Garmin mới", khối đỏ tam giác "Key Garmin đã hết hạn". Dán `khoa-hop-le-thu-nghiem-0001`:
  về "Đã kết nối Garmin", nạp 0/28. Ảnh: `MT-35-09-<cỡ>-het-han.png` (+ `-cuoi`), `MT-35-09-<cỡ>-nhap-key-moi.png`.

### MT-35-10 Garmin giới hạn lượt kiểm tra

- Bước: từ màn 2 (bất kỳ kịch bản), dán `gioi-han-thu-nghiem-0001`; sau đó bấm "Kiểm tra lại".
- Mong đợi: h1 "Garmin đang tạm giới hạn lượt kiểm tra", hai bước khắc phục, nút "Kiểm tra lại" và
  "Nhập key khác"; dòng "Garmin cho kiểm tra lại từ HH:MM, 08/12/2026." (giờ hiện tại + 2 phút). Hàng ở
  `/toi` hiện chip vàng "Chưa kiểm tra xong". "Kiểm tra lại": qua màn 3 rồi "Đã kết nối Garmin" (mock coi
  như Garmin hết giới hạn). Ảnh: `MT-35-10-<cỡ>-gioi-han.png`.

### MT-35-11 Garmin bận

- Bước: dán `ban-garmin-thu-nghiem-0001`.
- Mong đợi: h1 "Chưa kết nối được tới Garmin", "Máy chủ Garmin đang bận hoặc bảo trì. Key của bạn vẫn
  được giữ.", nút "Kiểm tra lại" / "Nhập key khác"; không có dòng "Garmin cho kiểm tra lại từ …". Ảnh:
  `MT-35-11-<cỡ>-garmin-ban.png`.

### MT-35-12 Máy chủ Kinetiq lỗi và ngoại tuyến

- Bước A: dán `loi-may-chu-thu-nghiem-0001`. Bước B: dán `khoa-hop-le-thu-nghiem-0001`, bật Offline
  trong DevTools (Network → Offline) rồi bấm "Kiểm tra kết nối"; tắt Offline, bấm lại.
- Mong đợi A: qua màn 3 rồi về màn 2 có khối đỏ "Máy chủ Kinetiq chưa phản hồi / Key chưa được lưu. Hãy
  thử lại sau ít phút.", ô key trống, focus ở ô key. B: **không** sang màn 3, khối xám "Bạn đang ngoại
  tuyến / Key chưa được gửi đi…", key vẫn còn trong ô (độ dài > 0), focus và chữ trong ô được chọn sẵn.
  Bấm lại khi có mạng: đi tiếp màn 3 → 4. Ảnh: `MT-35-12-<cỡ>-may-chu-loi.png`, `MT-35-12-<cỡ>-ngoai-tuyen.png`.

### MT-35-13 Key không bị lưu

- Bước: sau MT-35-04 và MT-35-05, chạy trong Console:
  `({ls: JSON.stringify(localStorage), ss: JSON.stringify(sessionStorage), url: location.href, dom: document.body.innerHTML.includes("thu-nghiem-0001")})`.
- Mong đợi: không chuỗi nào chứa `thu-nghiem-0001`; URL chỉ có `?kich-ban=…`; `dom` false. Khi đang ở
  màn 3 và 4 không còn ô `garmin-api-key`. Lưu kết quả `MT-35-13.json`.

### MT-35-14 Lỗi khi tải trạng thái

- Dữ liệu: `/toi/garmin?kich-ban=rate-limited`, rồi `?kich-ban=offline` khi bật Offline của DevTools sau
  lúc trang đã tải (hoặc chỉ dùng kịch bản).
- Mong đợi: `rate-limited`: khối lỗi `role="alert"` "Chưa tải được kết nối Garmin" với "Bạn thao tác quá
  nhanh. Vui lòng thử lại sau 2 phút." và nút "Thử lại" (bấm thì tải lại, lại lỗi). Hàng ở `/toi` hiện
  "Chưa tải được trạng thái. Mở để thử lại." mà trang `/toi` vẫn dùng được. Ảnh: `MT-35-14-<cỡ>-loi-tai.png`.

### MT-35-15 Bố cục: không cuộn ngang, vùng chạm, Dynamic Island

- Bước: ở **mỗi** màn và trạng thái của MT-35-01 … MT-35-14, ở cả hai cỡ, chạy đoạn đo.
- Mong đợi: `scrollWidth === clientWidth`; `small` rỗng (mọi liên kết, nút, ô ≥ 44×44, hàng `/toi` ≥ 56px
  cao); đúng một `h1`; đầu trang dính không đè chữ, nội dung không nằm dưới vùng Dynamic Island; nút cuối
  cùng không bị thanh điều hướng đáy che khi cuộn hết. Gộp kết quả vào `MT-35-15.json`.

### MT-35-16 Focus và bàn phím

- Bước: chỉ dùng Tab/Shift+Tab/Return/Space đi hết luồng 1 → 2 → 3 → 4 → "Nhập lại key" → 2.
- Mong đợi: mỗi lần đổi màn do người dùng bấm, `document.activeElement` là phần tử bọc màn
  (`tabindex=-1`), Tab kế tiếp tới phần tử đầu tiên của màn mới; màn 2 thứ tự Tab: ô key → Hiện key →
  Kiểm tra kết nối → Xem lại cách tạo key. Hỏi lại định kỳ khi nạp lịch sử không lấy focus. Vòng focus
  2px nhìn thấy trên mọi nút và liên kết. Ghi `MT-35-16.json` (danh sách phần tử theo thứ tự Tab).

### MT-35-17 Nhãn trợ năng (VoiceOver hoặc cây accessibility)

- Mong đợi: màn 4 lỗi đọc ngay tiêu đề (`role="alert"`), thành công đọc qua `role="status"`; màn 3
  `aria-busy="true"`; `progressbar` có `aria-valuemin=0`, `aria-valuemax=28`, `aria-valuetext`; tên liên
  kết hàng `/toi` đọc đủ "Kết nối Garmin", dòng phụ và chip; "Mở Garmin Connect (mở trang mới)"; nút
  "Hiện key" có `aria-pressed`; nút ngắt có `aria-expanded`. Chip trạng thái luôn có chữ và biểu tượng.
  Lưu ảnh cây accessibility hoặc bản ghi VoiceOver: `MT-35-17-<cỡ>-a11y.png`.

### MT-35-18 Giảm chuyển động

- Bước: DevTools → Rendering → `prefers-reduced-motion: reduce`, lặp MT-35-04 và MT-35-05.
- Mong đợi: vòng xoay màn 3 đứng yên, đầu màn 4 không trượt, thanh tiến độ đổi độ dài không chuyển
  tiếp; chữ vẫn nói đủ trạng thái. Ảnh: `MT-35-18-402-giam-chuyen-dong.png`.

## Ca kiểm thử: chế độ API thật

Mỗi ca lưu `MT-35-NN-api.json` cho các request trong tab Network, ảnh ở cả hai cỡ như ca mock tương ứng.

### MT-35-19 Chưa kết nối → key sai → key đúng

- Chuẩn bị: người dùng thử chưa có dòng `source_connections` cho Garmin.
- Bước: `/toi` → hàng "Kết nối Garmin" (chip "Chưa kết nối") → "Tôi đã có key" → dán
  `sai-key-thu-nghiem-0000000001` (không có trong `GARMIN_FAKE_VALID_KEYS`) → "Nhập lại key" → dán
  `fake-key-owner-0000000000000001`.
- Mong đợi: `GET /api/sources/garmin` 200 `status: "not_connected"`. Key sai: `PUT /api/sources/garmin`
  thân `{"apiKey":"<đã che>"}` trả **200** `ok: false`, `errorCode: "INVALID_KEY"`, `connection.status:
  "invalid"`; màn 4 như MT-35-04 (lời lấy theo mã, không hiện `message` thô). Key đúng: PUT 200 `ok:
  true`, màn 4 "Đã kết nối Garmin"; phản hồi không bao giờ chứa key. Ảnh: `MT-35-19-<cỡ>-key-sai.png`,
  `MT-35-19-<cỡ>-da-ket-noi.png`.

### MT-35-20 Hỏi lại khi nạp lịch sử và dừng khi rời màn

- Bước: sau MT-35-19 (worker chạy), để màn 4 mở 30 giây, rồi bấm "‹ Tôi" và chờ thêm 15 giây.
- Mong đợi: trong tab Network `GET /api/sources/garmin` lặp mỗi ~3 giây chỉ khi màn 4 đang ở trạng thái
  nạp (hoặc màn 3 khi kết nối `unverified`); số ngày trên màn khớp `historyBackfill.daysLoaded`. Sau khi
  rời `/toi/garmin` không còn GET định kỳ nào (chỉ một GET của hàng ở `/toi`). Khi nạp xong (`status:
  "done"`) hỏi lại dừng. Ghi số lần gọi và thời điểm vào `MT-35-20-api.json`.

### MT-35-21 "Kiểm tra kết nối" khi đã kết nối, Garmin giới hạn

- Bước A: ở màn đã kết nối bấm "Kiểm tra kết nối". Bước B: đặt máy chủ giả lập
  `curl -s -XPOST localhost:4659/__fake/mode -d '{"mode":"rate-limit=2,retry-after=120"}'`, bấm lại; xong
  thì `-d '{"mode":"reset"}'`.
- Mong đợi A: `POST /api/sources/garmin/check` không thân, 200 `ok: true`; "Kiểm tra lần cuối" đổi. B:
  200 `ok: false`, `errorCode: "RATE_LIMITED"`, `retryAfterSec` có giá trị; màn "Garmin đang tạm giới hạn
  lượt kiểm tra" và dòng "Garmin cho kiểm tra lại từ …" khớp `retryAfterSec`. Ảnh: `MT-35-21-<cỡ>-gioi-han.png`.

### MT-35-22 Key hết hạn (`needs_reauth`)

- Chuẩn bị: `curl -s -XPOST localhost:4659/__fake/mode -d '{"mode":"expire-after-token","key":"fake-key-owner-0000000000000001"}'`,
  rồi cho worker đồng bộ người thử một lần (theo `manual-tests/34-needs-reauth.md`) để kết nối thành
  `needs_reauth`, `errorCode: "KEY_EXPIRED"`.
- Mong đợi: hàng `/toi` chip đỏ "Key đã hết hạn"; `/toi/garmin` như MT-35-09 với lần đồng bộ cuối lấy từ
  `lastSyncedAt` của API. Đặt lại chế độ `reset`, "Nhập key mới" và dán lại key thử: PUT 200 `ok: true`.
  Ảnh: `MT-35-22-<cỡ>-het-han.png`.

### MT-35-23 Ngắt kết nối

- Bước: "Ngắt kết nối Garmin" → "Ngắt kết nối".
- Mong đợi: `DELETE /api/sources/garmin` thành công (204 hoặc 200); màn 1 kèm "Đã ngắt kết nối Garmin";
  `GET /api/sources/garmin` kế tiếp trả `not_connected`. DELETE lỗi (tắt API giữa chừng) thì giữ màn, khối
  đỏ "Chưa ngắt được kết nối". Ảnh: `MT-35-23-<cỡ>-da-ngat.png`.

### MT-35-24 Hết phiên

- Bước: xoá cookie phiên trong DevTools khi đang ở màn 4, bấm "Kiểm tra kết nối".
- Mong đợi: API trả 401; ứng dụng đọc lại phiên và chuyển về `/dang-nhap?tiep=…`, không hiện lời "thử
  lại sau ít phút" như lỗi máy chủ thường.

## Dọn dẹp

Dừng web, API, worker, máy chủ giả lập theo PID đã ghi; `lsof -i :4652 -i :4653 -i :4659 -sTCP:LISTEN`
phải trống. Không commit `data/` hay tệp `.env`.
