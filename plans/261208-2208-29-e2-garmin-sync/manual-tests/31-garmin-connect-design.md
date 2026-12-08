# Manual test #31: Luồng kết nối Garmin 4 màn (DS)

AC của story: có trạng thái key sai và đang nạp lịch sử; mỗi lỗi có cách khắc phục. Cộng tiêu chí chấp
nhận chung cho DS/FE của backlog: không cuộn ngang ở 402×874 và 430×932, vùng chạm ≥ 44×44, tương
phản, màu không là tín hiệu duy nhất, nhãn trình đọc màn hình, `prefers-reduced-motion`, định dạng
Việt Nam. Thiết kế: [`docs/design/garmin-connect-screens.md`](../../../docs/design/garmin-connect-screens.md).

Evidence lưu ở `evidence/31/`: ảnh `MT-31-NN-<cỡ>-<mẫu>.png` (ví dụ `MT-31-01-402-mau-huong-dan.png`),
kết quả đo `MT-31-NN.json` hoặc `.txt`. Trang thử không gọi máy chủ; **không dán key Garmin thật**,
chỉ dùng chuỗi thử ghi trong từng ca.

## Chuẩn bị

- Ở gốc worktree của luồng: `pnpm install`, `pnpm --filter @kinetiq/contracts build`.
- Cổng web của luồng QA lấy từ bảng của [plan.md](../plan.md) (luồng ds-connect dùng `4631`). Kiểm tra
  cổng trống rồi chạy nền, ghi lại PID, **dừng khi xong**:

```bash
PORT=4631
lsof -i :$PORT -sTCP:LISTEN            # phải trống; có tiến trình thì dừng đúng PID đó, không đổi cổng
pnpm --filter @kinetiq/web exec next dev -p $PORT > /tmp/kinetiq-web-$PORT.log 2>&1 &
sleep 6; WEB_PID=$(lsof -ti :$PORT -sTCP:LISTEN); echo "WEB_PID=$WEB_PID"
# Khi xong: kill $WEB_PID
```

- Trình duyệt có công cụ đặt cỡ khung nhìn (DevTools Device Mode, Playwright hoặc agent-browser). Hai cỡ:
  **402×874** và **430×932**, tỉ lệ điểm ảnh 3.
- URL: `http://localhost:4631/thu-garmin`. Mỗi mẫu có id neo để cuộn tới và chụp riêng:

| Id neo | Màn | Trạng thái |
|---|---|---|
| `mau-huong-dan` | 1 | Hướng dẫn tạo key |
| `mau-dan-key` | 2 | `idle` |
| `mau-dan-key-sai` | 2 | `invalid-key` |
| `mau-dan-key-het-han` | 2 | `needs-reauth` |
| `mau-dan-key-ngoai-tuyen` | 2 | `offline` |
| `mau-dan-key-may-chu` | 2 | `server-error` |
| `mau-dang-kiem-tra` | 3 | Đang kiểm tra |
| `mau-nap-lich-su` | 4 | `backfilling` 12/28 |
| `mau-chuan-bi-nap` | 4 | `backfilling` 0/28 |
| `mau-da-ket-noi` | 4 | `connected` |
| `mau-nap-loi` | 4 | `backfill-failed` 12/28 |
| `mau-key-sai` | 4 | `error` `INVALID_KEY` |
| `mau-key-het-han` | 4 | `error` `KEY_EXPIRED` |
| `mau-gioi-han` | 4 | `error` `RATE_LIMITED` |
| `mau-garmin-ban` | 4 | `error` `UPSTREAM_UNAVAILABLE` |
| `ban-that` | 1→4 | Bản thật đi hết luồng |

Đoạn đo dùng lại ở nhiều ca (dán vào Console, trả JSON để lưu evidence):

```js
(() => {
  const d = document.documentElement;
  const hits = [...document.querySelectorAll("a,button,input,[role=button]")]
    .filter((e) => e.offsetParent !== null && e.tagName !== "INPUT")
    .map((e) => ({ name: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40), w: e.offsetWidth, h: e.offsetHeight }));
  return {
    viewport: `${innerWidth}x${innerHeight}`,
    scrollWidth: d.scrollWidth,
    clientWidth: d.clientWidth,
    noHorizontalScroll: d.scrollWidth === d.clientWidth,
    h1Count: document.querySelectorAll("h1").length,
    smallTargets: hits.filter((x) => x.w < 44 || x.h < 44),
  };
})();
```

## Ca kiểm thử

### MT-31-01: Chụp ảnh từng trạng thái ở 402×874

- **Bước:** đặt khung nhìn 402×874, mở `/thu-garmin`, đợi tải xong. Với từng id neo trong bảng (trừ
  `ban-that`): chạy `document.getElementById("<id>").scrollIntoView()`, chụp phần tử `figure` đó (hoặc
  cả khung nhìn nếu công cụ không chụp được phần tử).
- **Dữ liệu:** 15 id neo ở bảng trên.
- **Mong đợi:** 15 ảnh `MT-31-01-402-<id>.png`. Mỗi ảnh đủ đầu bước "Bước N/4 · …", tiêu đề, nội dung và
  nút; không chữ nào bị cắt hay tràn khỏi thẻ; ảnh `mau-nap-lich-su` có chữ "Đang nạp lịch sử 12/28 ngày"
  và thanh dài khoảng 42%.

### MT-31-02: Chụp ảnh từng trạng thái ở 430×932

- **Bước:** như MT-31-01 ở 430×932.
- **Mong đợi:** 15 ảnh `MT-31-02-430-<id>.png`, cùng tiêu chí.

### MT-31-03: Không cuộn ngang, một h1, vùng chạm ≥ 44×44

- **Bước:** ở mỗi cỡ 402×874 và 430×932, tải lại trang, chạy đoạn đo; lưu JSON.
- **Mong đợi:** `noHorizontalScroll: true`, `h1Count: 1`, `smallTargets: []` ở cả hai cỡ. Lưu
  `MT-31-03.json` gồm hai kết quả.

### MT-31-04: Màn 1 hướng dẫn tạo key

- **Bước:** cuộn tới `mau-huong-dan`; đọc chữ; kiểm thuộc tính liên kết:
  `document.querySelector('#mau-huong-dan a[href*="garmin"]').outerHTML`.
- **Mong đợi:** bốn bước đánh số 1–4 đúng lời ở mục 2 tài liệu thiết kế; bước 4 có "Garmin chỉ hiện key
  một lần"; ghi chú "Một key dùng cho mọi đồng hồ và thiết bị trong cùng tài khoản Garmin…"; liên kết
  `href="https://connect.garmin.com/app/settings/personalApiToken"`, `target="_blank"`,
  `rel="noopener noreferrer"`, có chữ ẩn "(mở trang mới)"; nút "Tôi đã có key" và "Để sau". Lưu
  `MT-31-04.txt`.

### MT-31-05: Màn 2 ô key kiểu mật khẩu, hiện/ẩn, không tự điền

- **Bước:** ở `mau-dan-key`, chạy
  `(() => { const i = document.querySelector('#mau-dan-key input'); return { type: i.type, name: i.name, ac: i.autocomplete, formAc: i.form.autocomplete, d1p: i.hasAttribute('data-1p-ignore'), lp: i.dataset.lpignore, bw: i.hasAttribute('data-bwignore'), ft: i.dataset.formType, cap: i.autocapitalize, spell: i.spellcheck, ekh: i.enterKeyHint }; })()`.
  Gõ `thu-nghiem-key-khong-that-0001` vào ô, bấm nút con mắt, đọc lại `type` và tên nút; bấm lần nữa.
- **Mong đợi:** `type: "password"`, `name: "garmin-api-key"`, `ac: "off"`, `formAc: "off"`, `d1p: true`,
  `lp: "true"`, `bw: true`, `ft: "other"`, `cap: "none"`, `spell: false`, `ekh: "go"`. Bấm con mắt: ô
  thành `text`, nút tên "Ẩn key" `aria-pressed="true"`; bấm lần nữa về `password`, "Hiện key". Trình
  duyệt không đề nghị điền hay lưu mật khẩu. Lưu `MT-31-05.json`, ảnh `MT-31-05-hien-key.png`.

### MT-31-06: Màn 2 lỗi phía giao diện

- **Bước:** ở khối `ban-that`, bấm "Tôi đã có key". Lần lượt: (a) để trống, bấm "Kiểm tra kết nối";
  (b) gõ `abc123` rồi bấm; (c) dán chuỗi 513 ký tự `"k".repeat(513)` rồi bấm.
- **Mong đợi:** (a) "Dán key Garmin vào ô này." (b) "Key quá ngắn, hãy chép lại toàn bộ key từ Garmin
  Connect." (c) "Key quá dài, hãy chép lại đúng key từ Garmin Connect." Mỗi lỗi có biểu tượng chấm than
  và chữ đỏ dưới ô, ô có `aria-invalid="true"`, `aria-describedby` trỏ tới lỗi; màn không đổi sang
  đang kiểm tra; con trỏ ở ô key. Gõ thêm một ký tự thì lỗi biến mất. Ảnh `MT-31-06-402.png` cho (b).

### MT-31-07: Bản thật, key sai (AC)

- **Bước:** ở `ban-that` màn 2, gõ `sai-key-thu-nghiem-0123456789`, bấm "Kiểm tra kết nối". Chụp màn
  3 ngay, đợi khoảng 2 giây rồi chụp màn 4. Bấm "Nhập lại key", chụp màn 2.
- **Mong đợi:** màn 3 "Bước 3/4 · Kiểm tra", "Đang kiểm tra key với Garmin…", không có nút. Màn 4 tiêu
  đề "Garmin không nhận key này", khối "Cách khắc phục" ba bước đánh số, nút "Nhập lại key" và liên
  kết "Mở Garmin Connect". Màn 2 quay lại có khối đỏ "Garmin không nhận key này" và ô trống (key cũ
  không được giữ lại). Ảnh `MT-31-07-1-kiem-tra.png`, `MT-31-07-2-key-sai.png`, `MT-31-07-3-quay-lai.png`.

### MT-31-08: Bản thật, đang nạp lịch sử rồi đã kết nối (AC)

- **Bước:** ở `ban-that` màn 2, gõ `thu-nghiem-key-hop-le-0123456789`, bấm "Kiểm tra kết nối". Khi màn 4
  hiện, chụp lúc chữ tiến độ ở khoảng 12/28; đọc `progressbar`:
  `(() => { const p = document.querySelector('#ban-that [role=progressbar]'); return p && { now: p.getAttribute('aria-valuenow'), max: p.getAttribute('aria-valuemax'), text: p.getAttribute('aria-valuetext') }; })()`.
  Đợi tới khi màn đổi.
- **Mong đợi:** "Đã kết nối Garmin", chữ "Đang nạp lịch sử N/28 ngày" tăng dần 2 ngày mỗi nhịp;
  `progressbar` có `max: "28"`, `text: "N trên 28 ngày"`. Tới 28 thì đổi sang "Lịch sử đã nạp xong…",
  "Đồng bộ lần cuối HH:MM, DD/MM/YYYY" theo giờ Việt Nam, nút "Về Hôm nay" và "Đổi key". Ảnh
  `MT-31-08-1-dang-nap.png`, `MT-31-08-2-da-ket-noi.png`; JSON `MT-31-08.json`.

### MT-31-09: Bản thật, Garmin bận và kiểm tra lại

- **Bước:** về màn 2 (bấm "Về Hôm nay", rồi "Tôi đã có key"), gõ `ban-key-thu-nghiem-0123456789`, bấm
  "Kiểm tra kết nối". Ở màn 4 bấm "Kiểm tra lại".
- **Mong đợi:** màn 4 "Chưa kết nối được tới Garmin", hai bước khắc phục, nút "Kiểm tra lại" và ghost
  "Nhập key khác". Bấm "Kiểm tra lại" đi qua màn 3 rồi ra nạp lịch sử (trang thử coi key đang lưu là
  đúng). Ảnh `MT-31-09-garmin-ban.png`.

### MT-31-10: Mỗi lỗi có cách khắc phục (AC)

- **Bước:** đọc chữ của bốn mẫu `mau-key-sai`, `mau-key-het-han`, `mau-gioi-han`, `mau-garmin-ban`
  (`document.getElementById(id).innerText`), so với bảng mục 3 tài liệu thiết kế. Thêm hai mẫu màn 2
  `mau-dan-key-ngoai-tuyen`, `mau-dan-key-may-chu`.
- **Mong đợi:** mỗi mẫu lỗi màn 4 có tiêu đề, mô tả, mục "Cách khắc phục" có ít nhất hai bước đánh số và
  một nút chính đúng bảng (`INVALID_KEY` "Nhập lại key", `KEY_EXPIRED` "Nhập key mới", hai mã còn lại
  "Kiểm tra lại"). Mẫu `offline` nói "Key chưa được gửi đi…", `server-error` nói "Key chưa được
  lưu…". Không có mã thô (`INVALID_KEY`, `401`) trong chữ hiển thị ngoài dòng chú thích mẫu. Lưu
  `MT-31-10.txt`.

### MT-31-11: Key hết hạn (`needs_reauth`)

- **Bước:** chụp `mau-key-het-han` và `mau-dan-key-het-han` ở 402×874.
- **Mong đợi:** màn 4 "Key Garmin đã hết hạn", "Kinetiq đã tạm dừng đồng bộ…", dòng "Đồng bộ thành công
  lần cuối 22:00, 07/12/2026. Dữ liệu tới lúc đó vẫn giữ nguyên.", nút "Nhập key mới". Màn 2 tiêu đề
  "Nhập key Garmin mới" và khối đỏ có biểu tượng tam giác. Ảnh `MT-31-11-1.png`, `MT-31-11-2.png`.

### MT-31-12: Safari iOS không hỏi lưu key (thiết bị thật hoặc Simulator)

- **Chuẩn bị:** iPhone hoặc iOS Simulator cùng mạng với máy chạy web (`http://<IP máy>:4631/thu-garmin`).
- **Bước:** ở `ban-that`, chạm "Tôi đã có key", chạm ô key, quan sát thanh QuickType; dán
  `thu-nghiem-key-hop-le-0123456789`, chạm con mắt (bàn phím phải còn mở), chạm Return.
- **Mong đợi:** thanh QuickType không gợi ý mật khẩu hay "Mật khẩu mạnh"; chạm con mắt không đóng bàn
  phím; sau khi gửi Safari không hỏi "Lưu mật khẩu?". Có hỏi thì ghi lại (ảnh) và đánh dấu ca **không
  đạt** kèm ghi chú, không sửa trong ca. Không có thiết bị thì ghi "chưa chạy" và lý do.

### MT-31-13: Nhãn trình đọc màn hình

- **Bước:** dùng cây trợ năng (Chrome DevTools Accessibility, hoặc `read_page`/snapshot của công cụ tự
  động) cho `mau-dan-key`, `mau-dang-kiem-tra`, `mau-nap-lich-su`, `mau-key-sai`. Tuỳ chọn: VoiceOver
  macOS (Cmd+F5) đọc lần lượt.
- **Mong đợi:**
  - Màn 2: form có tên "Dán key Garmin"; ô tên "Key Personal API", mô tả là gợi ý mã hoá; nút "Hiện
    key" là nút bật (`aria-pressed`).
  - Màn 3: section `aria-busy="true"`, có vùng `status` "Đang kiểm tra key với Garmin…"; biểu tượng
    xoay không có trong cây.
  - Màn 4 nạp lịch sử: vùng `status` chứa "Đã kết nối Garmin"; `progressbar` tên "Đang nạp lịch sử
    12/28 ngày", giá trị "12 trên 28 ngày".
  - Màn 4 lỗi: vùng `alert` chứa tiêu đề lỗi; "Cách khắc phục" là tiêu đề h3 (trên trang thử), danh
    sách có thứ tự.
  - Mọi màn đọc được "Bước N/4 · …" trước tiêu đề; vạch bốn đoạn không có trong cây.
  Lưu `MT-31-13.txt` (trích cây trợ năng).

### MT-31-14: Màu không là tín hiệu duy nhất, tương phản

- **Bước:** chụp `mau-da-ket-noi`, `mau-nap-loi`, `mau-key-sai` bằng chế độ giả lập mù màu
  "Achromatopsia" của DevTools (Rendering → Emulate vision deficiencies).
- **Mong đợi:** ba trạng thái vẫn phân biệt được nhờ biểu tượng (dấu tích, tam giác, chấm than) và
  tiêu đề chữ. Chữ chỉ dùng token đã có trong `docs/design/contrast-report.md` (`text`, `text-muted`
  trên `bg`/`surface`/`surface-raised`; `text` trên `recovery-low-soft`). Chạy
  `node docs/design/contrast-check.mjs` báo đạt. Ảnh `MT-31-14-<mẫu>.png`, log `MT-31-14.txt`.

### MT-31-15: Giảm chuyển động

- **Bước:** bật DevTools Rendering → `prefers-reduced-motion: reduce`, tải lại trang, xem
  `mau-dang-kiem-tra` và chạy lại MT-31-08 ở `ban-that`.
- **Mong đợi:** vòng xoay đứng yên; đầu màn 4 hiện không mờ dần; thanh tiến độ nhảy thẳng tới giá trị mới
  không trượt; chữ vẫn nói đủ trạng thái. Ghi `MT-31-15.txt`.

### MT-31-16: Bàn phím

- **Bước:** ở `ban-that` màn 2, chỉ dùng Tab, Shift+Tab, Space, Enter.
- **Mong đợi:** thứ tự Tab: ô key → "Hiện key" → "Kiểm tra kết nối" → "Xem lại cách tạo key"; vòng focus
  xanh `focus` nhìn thấy trên từng phần tử; Enter trong ô key gửi biểu mẫu. Ghi `MT-31-16.txt`.

### MT-31-17: Định dạng Việt Nam

- **Bước:** đọc chữ thời điểm ở `mau-da-ket-noi` và `mau-key-het-han`.
- **Mong đợi:** `Đồng bộ lần cuối 22:00, 08/12/2026` (fixture `2026-12-08T22:00:41+07:00`) và
  `… lần cuối 22:00, 07/12/2026` (fixture `2026-12-07T22:00:38+07:00`): giờ 24h, ngày dd/mm/yyyy, giờ
  Việt Nam; không có "SA/CH" hay "AM/PM". Tiến độ dạng `12/28 ngày`. Ghi `MT-31-17.txt`.

## Dọn dẹp

`kill $WEB_PID`, rồi `lsof -i :4631 -sTCP:LISTEN` phải trống.
