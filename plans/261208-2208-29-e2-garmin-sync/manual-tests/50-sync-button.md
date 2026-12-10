# Manual test #50: Nút "Đồng bộ ngay" trên màn Hôm nay (FE)

AC của story: **dữ liệu mới lên màn hình trong dưới 60 giây; bấm lại hiện "Thử lại sau 04:12"**. Cộng
tiêu chí chấp nhận chung cho DS/FE của
[backlog](../../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md): không cuộn ngang ở
402×874 và 430×932, vùng chạm ≥ 44×44, màu không là tín hiệu duy nhất, nhãn trình đọc màn hình,
`prefers-reduced-motion`, định dạng Việt Nam, lời văn tiếng Việt.

Giới hạn đã biết ([plan.md](../plan.md)): màn Hôm nay vẫn dùng dữ liệu mẫu (E4 chưa có `GET /api/today`),
nên "dữ liệu mới lên màn hình" đo bằng dòng **"Cập nhật lúc …"** và trạng thái lần chạy lấy từ API. Ở
chế độ API thật, `GET /api/today` trả 404 nên màn hiện khối "Chưa tải được dữ liệu"; nút đồng bộ vẫn nằm
ngay dưới `h1` và là đối tượng của các ca dưới đây.

Thành phần trình bày là của #48 ([thiết kế](../../../docs/design/sync-button.md), kịch bản
[48](./48-sync-button-design.md)); ca này kiểm phần #50 thêm: đọc `GET /api/sync/status` khi mở màn,
`POST /api/sync`, hỏi lại `GET /api/sync/:runId` mỗi 2 giây, dừng khi rời màn hoặc tab ẩn, hết giờ sau
90 giây, `router.refresh()` khi xong, 429 → đếm lùi theo `retryAfterSec` của thân lỗi.

Evidence ở `evidence/50/`: ảnh `MT-50-NN-<402|430>-<trạng-thái>.png`, kết quả đo `MT-50-NN.json`,
request/response API thật `MT-50-NN-api.json` (method, URL, header đã che `Cookie`/`Set-Cookie`, thân
gửi, status, header `Retry-After` nếu có, thân nhận).

## Chuẩn bị chung

- Ở gốc worktree QA: `pnpm install`, `pnpm --filter @kinetiq/contracts build`.
- Cổng theo [plan.md](../plan.md): web QA UI `4653`, api `4652`, máy chủ Garmin giả lập `4659`. Trước
  khi chạy kiểm tra cổng trống (`lsof -i :4653 -sTCP:LISTEN`); có tiến trình cũ thì dừng đúng PID đó,
  không đổi cổng. Ghi PID mọi tiến trình đã chạy và **dừng khi xong**.
- Trình duyệt có đặt cỡ khung nhìn (DevTools Device Mode, Playwright Chromium hoặc agent-browser), hai
  cỡ **402×874** và **430×932**, tỉ lệ điểm ảnh 3, giả lập cảm ứng. Mỗi ca chụp ảnh ở **cả hai cỡ**.
- Đồng hồ: ghi giờ máy (`Asia/Ho_Chi_Minh`) lúc bấm và lúc thấy kết quả.

### Chế độ mock

```bash
PORT=4653
NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock pnpm --filter @kinetiq/web exec next dev -p $PORT > /tmp/kinetiq-web-$PORT.log 2>&1 &
sleep 6; WEB_PID=$(lsof -ti :$PORT -sTCP:LISTEN); echo "WEB_PID=$WEB_PID"   # khi xong: kill $WEB_PID
```

- Đăng nhập mock: `admin@kinetiq.local`, mật khẩu là hằng `MOCK_ADMIN_PASSWORD` trong
  `apps/web/src/lib/auth/mock.ts`.
- Đồng bộ mock chạy trong bộ nhớ của tab, không gọi mạng: một lần chạy `queued` 1 giây, `running` tới
  giây thứ 4 rồi kết thúc; giãn cách 5 phút tính từ lần bấm. **Tải lại trang thì về trạng thái đầu của
  kịch bản** (mất cả thời gian chờ). Ở chế độ mock không đếm được request hỏi lại (ca đếm ở API thật).

| `?kich-ban=` | Lúc mở màn | Khi bấm "Đồng bộ ngay" |
|---|---|---|
| (trống), `ready` | "Cập nhật lúc 14:02, 01/12/2026" | Chạy 4 giây rồi xong; bấm lại trong 5 phút → 429 |
| `learning` | "Cập nhật lúc 07:15, 01/12/2026" | Như `ready` |
| `sync-running` | Lần chạy theo lịch đang dở: "Đang đồng bộ…" | (nút chặn bấm tới khi xong, khoảng 4 giây) |
| `sync-cooldown` | Lần bấm trước cách 48 giây | Lần bấm đầu luôn ra 429 `retryAfterSec` 252: "Thử lại sau 04:12" |
| `sync-failed` | Như `ready` | Chạy 4 giây rồi `failed` với lời của Garmin |
| `sync-stuck` | Như `ready` | Không bao giờ xong: sau 90 giây báo hết giờ |
| `rate-limited`, `offline`, `unauthorized` | Mọi lời gọi lỗi 429 (120 giây) / mất mạng / 401; màn hiện "Chưa tải được dữ liệu" và nút | |

### Chế độ API thật

Cần nhánh đã gộp #43 (pg-boss), #44, #49 (`POST /api/sync`, `GET /api/sync/status`, `GET /api/sync/:runId`)
và #33, #34, #37 (kết nối, lưu thô) vào cùng nhánh với #50.

1. Database `kinetiq_e2_qaui` trên `kinetiq-postgres:5433`, chạy migration, có một người dùng thử (theo
   `manual-tests/33-garmin-connect-api.md`).
2. Máy chủ Garmin giả lập trên `4659` với một key thử hợp lệ (chuỗi thử, không phải key thật):

   ```bash
   GARMIN_FAKE_PORT=4659 GARMIN_FAKE_DATA_DIR="<repo chính>/data/spike/owner" \
   GARMIN_FAKE_VALID_KEYS="fake-key-owner-0000000000000001" \
   pnpm --filter @kinetiq/garmin-fake start > /tmp/garmin-fake-4659.log 2>&1 &
   ```

3. API trên `4652` và **worker** (cùng database, `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4659`,
   `KINETIQ_ENCRYPTION_KEY` của môi trường QA). Không có worker thì lần chạy nằm `queued` mãi (dùng cho
   MT-50-17).
4. Web: `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api KINETIQ_API_URL=http://localhost:4652 pnpm --filter @kinetiq/web build`
   rồi `pnpm --filter @kinetiq/web exec next start -p 4653`.
5. Đăng nhập bằng người dùng thử, vào `/toi/garmin` dán key thử `fake-key-owner-0000000000000001` (theo
   MT-35), chờ nạp lịch sử xong. Lệnh `sources:connect-from-env` (key thật) **không dùng** ở đây.
6. Lưu request/response từ tab Network, lọc `api/sync`.

Đoạn đo dùng lại (dán vào Console, lưu kết quả thành `MT-50-NN.json`):

```js
(() => {
  const d = document.documentElement;
  const btn = [...document.querySelectorAll("main button")].find((b) => /Đồng bộ|Đang đồng bộ|Thử lại/.test(b.textContent));
  const row = btn?.closest("div.flex.min-w-0.flex-col");
  const r = btn?.getBoundingClientRect();
  return {
    viewport: `${innerWidth}x${innerHeight}`,
    scrollWidth: d.scrollWidth,
    clientWidth: d.clientWidth,
    h1: [...document.querySelectorAll("h1")].map((h) => h.textContent),
    button: btn && { text: btn.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), ariaBusy: btn.getAttribute("aria-busy"), ariaDisabled: btn.getAttribute("aria-disabled"), focused: document.activeElement === btn },
    lines: row ? [...row.querySelectorAll("p:not([role=status])")].map((p) => p.textContent) : [],
    live: row?.querySelector("[role=status]")?.textContent ?? null,
    alert: row?.querySelector("[role=alert]")?.textContent ?? null,
    updatedLines: [...document.querySelectorAll("main p")].filter((p) => p.textContent.startsWith("Cập nhật lúc")).length,
  };
})();
```

Đoạn ghi dòng thời gian từ lúc bấm (dán vào Console **trước** khi bấm; đọc `window.__syncLog` sau):

```js
(() => {
  const btn = [...document.querySelectorAll("main button")].find((b) => /Đồng bộ ngay|Thử lại/.test(b.textContent));
  const row = btn.closest("div.flex.min-w-0.flex-col");
  const t0 = performance.now();
  const log = (window.__syncLog = []);
  const snap = () => ({ ms: Math.round(performance.now() - t0), button: btn.textContent.trim(), line: row.querySelector("p").textContent, live: row.querySelector("[role=status]").textContent });
  new MutationObserver(() => { const s = snap(); const l = log.at(-1); if (!l || l.button !== s.button || l.line !== s.line || l.live !== s.live) log.push(s); })
    .observe(row, { subtree: true, childList: true, characterData: true, attributes: true });
  btn.addEventListener("click", () => log.push({ ...snap(), click: true }), { once: true });
})();
```

## Ca kiểm thử: chế độ mock

### MT-50-01 Vị trí và trạng thái lúc mở màn

- Dữ liệu: `/` (trống).
- Bước: mở `/` ở mỗi cỡ, chạy đoạn đo, chụp.
- Mong đợi: hàng nút ngay dưới `h1` "Hôm nay", trên ba thẻ Hồi phục / Giấc ngủ / Gắng sức. Trái:
  "Cập nhật lúc 14:02, 01/12/2026"; phải: nút "Đồng bộ ngay" có biểu tượng mũi tên tròn. `updatedLines`
  = 1 (không còn chữ "Cập nhật lúc" cạnh `h1`). Đúng một `h1`. Nút cao 44px. `scrollWidth === clientWidth`.
  Ảnh: `MT-50-01-<cỡ>-idle.png`.

### MT-50-02 Bấm → "Đang đồng bộ…" → "Cập nhật lúc" mới (< 60 giây)

- Dữ liệu: `/` (trống), vừa tải lại trang.
- Bước: dán đoạn ghi dòng thời gian; bấm "Đồng bộ ngay"; chụp ngay khi thấy "Đang đồng bộ…"; chờ xong, chụp.
- Mong đợi: trong vòng 100 ms nút đổi sang "Đang đồng bộ…" có vòng xoay, `aria-busy="true"`,
  `aria-disabled="true"`, dòng trái giữ "Cập nhật lúc 14:02, 01/12/2026". Sau khoảng 4 giây (≤ 6 giây):
  nút về "Đồng bộ ngay", dòng trái "Cập nhật lúc HH:MM" là giờ hiện tại (không kèm ngày). Tab Network có
  một yêu cầu `GET /?_rsc=…` (màn tải lại dữ liệu). `ms` của dòng có giờ mới < 60.000. Ảnh:
  `MT-50-02-<cỡ>-running.png`, `MT-50-02-<cỡ>-done.png`; `window.__syncLog` lưu vào `MT-50-02.json`.

### MT-50-03 Bấm lại trong 5 phút → "Thử lại sau mm:ss" đếm lùi

- Dữ liệu: tiếp MT-50-02, không tải lại trang.
- Bước: bấm "Đồng bộ ngay" lần nữa; ghi số giây kể từ lần bấm trước (`t`); quan sát 5 giây; bấm tiếp vào
  nút đang đếm; chụp.
- Mong đợi: nút "Thử lại sau mm:ss" với mm:ss = 300 − `t` (sai ±1 giây), biểu tượng đồng hồ, trông như vô
  hiệu, `aria-disabled="true"`, focus vẫn trên nút. Dòng phụ "Đồng bộ thủ công cách nhau 5 phút.".
  Số giảm 1 mỗi giây, nút không đổi bề rộng. Bấm vào nút đang đếm không làm gì. Ảnh:
  `MT-50-03-<cỡ>-cooldown.png`.

### MT-50-04 Đúng "Thử lại sau 04:12" (AC)

- Dữ liệu: `/?kich-ban=sync-cooldown`.
- Bước: mở màn, bấm "Đồng bộ ngay" (lúc nào cũng được); chụp ngay.
- Mong đợi: nút "Thử lại sau 04:12" (lần bấm đầu sau khi tải trang); vùng sống đọc "Bạn vừa đồng bộ. Có
  thể đồng bộ lại sau 4 phút 12 giây.". Ảnh: `MT-50-04-<cỡ>-0412.png`.

### MT-50-05 Hết thời gian chờ

- Dữ liệu: tiếp MT-50-03 hoặc MT-50-04.
- Bước: để màn mở tới khi đồng hồ về 0 (tối đa 5 phút); bấm "Đồng bộ ngay".
- Mong đợi: không bao giờ hiện "Thử lại sau 00:00"; về 0 thì nút "Đồng bộ ngay", dòng phụ biến mất, vùng
  sống đọc "Đã có thể đồng bộ lại."; bấm chạy lại như MT-50-02. Ảnh: `MT-50-05-<cỡ>-ready.png`.

### MT-50-06 Lần chạy theo lịch đang dở lúc mở màn

- Dữ liệu: `/?kich-ban=sync-running`.
- Bước: mở màn; chụp trong 2 giây đầu; chờ.
- Mong đợi: nút "Đang đồng bộ…" ngay khi trạng thái về (dưới 1 giây), không cần bấm; khoảng 4 giây sau
  tự về "Đồng bộ ngay", dòng "Cập nhật lúc HH:MM" giờ hiện tại. Ảnh: `MT-50-06-<cỡ>-scheduled.png`.

### MT-50-07 Lần chạy thất bại

- Dữ liệu: `/?kich-ban=sync-failed`.
- Bước: bấm "Đồng bộ ngay"; chờ 5 giây; chụp.
- Mong đợi: khối đỏ có biểu tượng chấm than "Chưa đồng bộ được" + "Garmin tạm thời từ chối yêu cầu, hệ
  thống sẽ thử lại sau." ngay dưới hàng nút, đẩy thẻ điểm xuống. Dòng trái giữ "Cập nhật lúc 14:02,
  01/12/2026". Nút "Thử lại sau 04:5x" đếm lùi (còn thời gian chờ của lần bấm); hết giờ thì "Thử lại" bấm
  được, khối lỗi vẫn còn tới khi bấm. Vùng sống `role="status"` rỗng (khối `role="alert"` tự đọc). Ảnh:
  `MT-50-07-<cỡ>-failed.png`.

### MT-50-08 Hết giờ chờ 90 giây

- Dữ liệu: `/?kich-ban=sync-stuck`.
- Bước: bấm; để màn mở, tab hiện; bấm giờ.
- Mong đợi: "Đang đồng bộ…" suốt tới khoảng giây 90–92, rồi khối lỗi "Chưa đồng bộ được" + "Lần đồng bộ
  lâu hơn thường lệ. Kinetiq vẫn chạy tiếp ở nền, hãy mở lại màn này sau ít phút để xem dữ liệu mới.",
  nút "Thử lại sau 03:2x" đếm lùi. Ảnh: `MT-50-08-<cỡ>-timeout.png`.

### MT-50-09 Tab ẩn thì ngừng hỏi, hiện lại thì hỏi tiếp

- Dữ liệu: `/?kich-ban=sync-stuck`.
- Bước: bấm; sau 1 giây chuyển sang tab khác (hoặc giả lập: Console
  `Object.defineProperty(document,"visibilityState",{configurable:true,get:()=>"hidden"}); document.dispatchEvent(new Event("visibilitychange"))`);
  chờ 100 giây; quay lại tab (hoặc `delete document.visibilityState; document.dispatchEvent(new Event("visibilitychange"))`).
- Mong đợi: trong lúc ẩn không có lỗi hết giờ (quay lại thấy vẫn "Đang đồng bộ…" ở giây 98); khoảng 2 giây
  sau khi hiện lại thì báo hết giờ như MT-50-08 (chứng tỏ hỏi đã dừng khi ẩn và chạy lại khi hiện).
  Kết quả đo trước và sau lưu `MT-50-09.json`.

### MT-50-10 Không tải được dữ liệu Hôm nay, nút vẫn dùng được

- Dữ liệu: `/?kich-ban=offline`, rồi `/?kich-ban=rate-limited`.
- Bước: mở màn, chụp; bấm nút; chụp.
- Mong đợi: `offline`: dưới `h1` có hàng nút ("Chưa đồng bộ lần nào", vì không đọc được trạng thái), khối
  "Chưa tải được dữ liệu"; bấm → khối đỏ "Chưa đồng bộ được" + "Bạn đang ngoại tuyến. Kết nối mạng rồi
  thử lại.", nút "Thử lại". `rate-limited`: bấm → "Thử lại sau 02:00" đếm lùi. Ảnh:
  `MT-50-10-<cỡ>-offline.png`, `MT-50-10-<cỡ>-rate-limited.png`.

### MT-50-11 Phiên hết hạn

- Dữ liệu: `/?kich-ban=unauthorized`.
- Bước: mở màn; bấm nút nếu còn trên màn.
- Mong đợi: màn hiện "Chưa tải được dữ liệu" và hàng nút; bấm → khối đỏ "Chưa đồng bộ được" + "Phiên
  đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", nút "Thử lại"; không kẹt ở "Đang đồng bộ…". Mỗi lần
  nhận 401 web gọi kiểm lại phiên; ở mock phiên đăng nhập vẫn còn nên màn ở lại. Ca chuyển về
  `/dang-nhap` khi phiên thật hết hạn chạy ở API thật: xoá cookie phiên rồi bấm, mong đợi về `/dang-nhap`.

### MT-50-12 Trình đọc màn hình và bàn phím

- Dữ liệu: `/` (trống), vừa tải lại.
- Bước: Tab tới nút, Enter; chờ xong; Enter lần nữa. Bật VoiceOver (macOS/iOS) nếu có, hoặc đọc
  `[role=status]` bằng đoạn đo sau mỗi bước.
- Mong đợi: mở màn không đọc gì (vùng sống rỗng). Lần lượt đọc "Đang đồng bộ dữ liệu Garmin…", "Đồng bộ
  xong. Cập nhật lúc HH:MM.", "Bạn vừa đồng bộ. Có thể đồng bộ lại sau 4 phút xx giây."; không đọc từng
  nhịp đếm. Tên nút luôn là chữ nhìn thấy; biểu tượng `aria-hidden`. Focus ở nút suốt ba bước (không bị
  mất khi nút chuyển `aria-disabled`).

### MT-50-13 Giảm chuyển động

- Dữ liệu: `/?kich-ban=sync-running`, DevTools Rendering → `prefers-reduced-motion: reduce`.
- Mong đợi: vòng xoay đứng yên, chữ "Đang đồng bộ…" vẫn hiện; khối lỗi (MT-50-07) vẫn mờ dần 160 ms.

### MT-50-14 Bố cục hai cỡ, mọi trạng thái

- Dữ liệu: ảnh và đoạn đo của MT-50-01 … 08, 10 ở 402×874 và 430×932.
- Mong đợi: mọi lần đo `scrollWidth === clientWidth`; nút cao ≥ 44px; dòng "Cập nhật lúc 14:02,
  01/12/2026" và dòng phụ xuống dòng trong cột trái, không đẩy nút ra ngoài; không phần tử nào nằm dưới
  thanh trạng thái (Dynamic Island) hay thanh điều hướng đáy. Tổng hợp vào `MT-50-14.json`.

## Ca kiểm thử: chế độ API thật

### MT-50-15 Mở màn đọc `GET /api/sync/status`

- Bước: đăng nhập, mở `/`; lưu request/response.
- Mong đợi: một `GET /api/sync/status` 200 với thân đúng `SyncStatus`; dòng trái "Cập nhật lúc HH:MM"
  khớp `lastSucceededAt` theo giờ `Asia/Ho_Chi_Minh` (ngày khác thì kèm `, DD/MM/YYYY`; `null` thì
  "Chưa đồng bộ lần nào"). `latestRun` đang `queued`/`running` thì nút "Đang đồng bộ…" và bắt đầu hỏi
  `GET /api/sync/<runId>`. `MT-50-15-api.json`, ảnh `MT-50-15-<cỡ>.png`.

### MT-50-16 Đo thời gian từ bấm tới "Cập nhật lúc" mới (AC < 60 giây)

- Bước: chờ hết thời gian chờ nếu còn; dán đoạn ghi dòng thời gian; bấm "Đồng bộ ngay"; chờ xong; lặp 3
  lần cách nhau > 5 phút.
- Mong đợi: `POST /api/sync` thân `{"source":"garmin"}` trả 202 với `SyncRun` `queued`; sau đó
  `GET /api/sync/<runId>` cách nhau ~2 giây (không chồng nhau) tới khi `succeeded`; ngay sau đó một
  `GET /?_rsc=…`; dòng trái thành "Cập nhật lúc HH:MM" = `finishedAt`. Thời gian từ `click` tới dòng có
  giờ mới trong `__syncLog` **< 60.000 ms** ở cả ba lần (ghi cả ba con số). `MT-50-16-api.json` (POST và
  lần GET cuối), `MT-50-16.json` (ba `__syncLog`), ảnh running và done ở hai cỡ.

### MT-50-17 Bấm lại → 429, "Thử lại sau mm:ss" khớp `retryAfterSec`

- Bước: ngay sau MT-50-16, bấm lại; lưu response.
- Mong đợi: `POST /api/sync` trả 429, header `Retry-After: N`, thân `SyncCooldownError` có
  `error.retryAfterSec = N`; nút hiện "Thử lại sau mm:ss" với mm:ss đúng bằng N (ví dụ 252 → `04:12`,
  sai tối đa 1 giây do thời gian trả về), đếm lùi mỗi giây. `MT-50-17-api.json`, ảnh `MT-50-17-<cỡ>.png`.

### MT-50-18 Rời màn thì ngừng hỏi (đếm request)

- Chuẩn bị: dừng worker để lần chạy nằm `queued` (hoặc dùng máy chủ Garmin giả lập chế độ chậm).
- Bước: bấm "Đồng bộ ngay" (sau thời gian chờ); để 10 giây; đếm `GET /api/sync/<runId>` (kỳ vọng ~5);
  bấm tab "Chỉ số" ở thanh điều hướng đáy; chờ 20 giây; đếm lại; quay về "Hôm nay".
- Mong đợi: sau khi rời `/` **không thêm** yêu cầu `GET /api/sync/<runId>` nào (số đếm giữ nguyên trong
  20 giây). Quay về `/` thì một `GET /api/sync/status` mới, lần chạy vẫn `queued` nên nút "Đang đồng
  bộ…" và hỏi lại tiếp. Ghi hai số đếm vào `MT-50-18.json`.

### MT-50-19 Tab ẩn thì ngừng hỏi (đếm request)

- Bước: như MT-50-18 nhưng thay rời màn bằng chuyển sang tab trình duyệt khác 20 giây (hoặc đưa PWA về nền).
- Mong đợi: không có `GET /api/sync/<runId>` trong lúc ẩn; hiện lại thì yêu cầu kế tiếp xuất hiện sau ~2
  giây. Số đếm vào `MT-50-19.json`.

### MT-50-20 Hết giờ 90 giây ở API thật

- Bước: worker vẫn dừng; bấm; để màn mở 95 giây.
- Mong đợi: khoảng 45 yêu cầu hỏi lại rồi dừng; khối lỗi "Lần đồng bộ lâu hơn thường lệ…"; không còn yêu
  cầu sau đó. Bật lại worker, tải lại màn sau khi lần chạy xong: dòng "Cập nhật lúc" mới. `MT-50-20.json`.

### MT-50-21 Lần chạy thất bại thật

- Chuẩn bị: máy chủ Garmin giả lập ở chế độ 401 hoặc ngắt giữa chừng (theo `manual-tests/33-health-source.md`).
- Bước: bấm, chờ.
- Mong đợi: `SyncRun.status = failed` có `errorMessage` tiếng Việt; khối lỗi hiện đúng lời đó, nút "Thử
  lại sau mm:ss" theo `cooldownRemainingSec`. `MT-50-21-api.json`, ảnh hai cỡ.

### MT-50-22 API tắt giữa chừng

- Bước: bấm; khi đang "Đang đồng bộ…" thì dừng API; chờ 10 giây.
- Mong đợi: sau 3 lần hỏi lỗi liên tiếp (~6 giây) thì thôi hỏi, khối lỗi "Máy chủ Kinetiq chưa phản hồi…"
  hoặc "Không kết nối được máy chủ…"; nút "Thử lại". Không có vòng hỏi vô hạn. Bật lại API trước ca sau.

## Ghi chú cho QA

- Không dán key Garmin thật vào ô nhập; chạy key thật thuộc phase 5 (một lần "Đồng bộ ngay").
- Mock không gọi mạng cho đồng bộ: các ca đếm request chỉ chạy ở API thật (MT-50-18 … 20).
