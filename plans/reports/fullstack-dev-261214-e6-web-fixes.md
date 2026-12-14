# Sửa web E6 nhật ký sau rà soát và QA

Nhánh `fix/e6-journal-web` (từ `1ed63c2`), SHA cuối **`a3085a6`**. Có 4 commit: `8a3dc88`, `20bee8a`, `8c227b1`, `a3085a6`.
Chỉ sửa trong `apps/web/**` và `docs/design/journal-screen.md`.

## Từng vấn đề: vấn đề → thay đổi → bằng chứng

| # | Vấn đề | Thay đổi | Bằng chứng |
|---|---|---|---|
| 1 | M3: tấm nhắc giữ state của phiên trước | `JournalPromptHost` chỉ đọc phiên rồi dựng `JournalPromptForUser key={userId}`. Mọi state (`open`, `notice`, `problem`, `locked`, ref) và `dataSource` nằm trong component con. Đổi người dùng, hết phiên, đăng xuất hay mất mạng (`journalPromptOwner` = `null`) đều bỏ hẳn component con. | Test `danh tính của tấm nhắc theo phiên` (authenticated ra id; anonymous, offline, loading ra `null`). Việc reset là do React remount theo `key`, nên không còn đường nào giữ state cũ. |
| 2 | L4: khoá `localStorage` không gắn người dùng và không được dọn | Khoá mới là `kinetiq:journal-prompt:<userId>:<kind>:<date>`. Khi mount, `staleJournalPromptKeys` xoá khoá cũ hơn 7 ngày, khoá có ngày hỏng và khoá kiểu cũ chưa có user id. Khoá ngoài tiền tố không bị đụng. | 5 test trong `khoá localStorage của lời nhắc`. Trên trình duyệt: khoá `old-user …2026-11-01` và khoá kiểu cũ `…:evening:2026-12-14` bị xoá; khoá `other-user` trong 7 ngày còn giữ; đóng tấm ghi `kinetiq:journal-prompt:usr_7Hq2mK9pXa4LzR1c:evening:2026-12-14`. |
| 3 | L5: thang 1–5 không có `aria-invalid` | Khi có lỗi, cả 5 radio mang `aria-invalid`, nên `querySelector("[aria-invalid=true]")` của form focus được radio đầu. Không đặt trên `fieldset` vì `fieldset` không nhận thuộc tính này. | `journal-scale-input.test.tsx` (render tĩnh): đỏ trước khi sửa, xanh sau khi sửa. |
| 4 | QA trượt MT-E6-UI-04b: thanh nút của tấm hở 16 px | Thanh nút trong `journal-form.tsx` đổi `bottom-0` thành `bottom-[calc(-1*(var(--safe-bottom)+16px))]`, giữ `-mb`. Không sửa `bottom-sheet.tsx`. | Playwright, form 21 mục (nội dung 1575, khung 742/791). Khoảng hở ở 402×874 là 0/0/0 px ở đầu, giữa và cuối cuộn. Ở 430×932 là 0/0/0,2 px (0,2 px là làm tròn subpixel). Ảnh: `402-sheet-mid.png`, `430-sheet-end.png`. |
| 5 | QA trượt MT-E6-UI-11: ô chọn giờ nhắc cao 42 px | Bỏ `span` có viền. Chính `select` mang `h-11 w-24 border rounded-sm bg-surface` và vòng focus `focus-visible:outline-*`. | Hộp bao của `select` đo được 96×44 ở cả 402 và 430. |
| 6 | Nút giữa của điền bù chưa hiện số mục | `reuseLabel(suggestion)` cho ra "Dùng lại như ngày 12/12 (6 mục)", với số mục = `suggestion.entries.length`. Áp cho cả tấm và thẻ. Mô tả của thẻ bỏ "· N mục" để khỏi lệch với số ở lịch sử. | 2 test `nhãn nút Dùng lại`. Trên trình duyệt, cả tấm và thẻ đều ghi "Dùng lại như ngày 12/12 (6 mục)", và thẻ ghi "Ngày gần nhất đã ghi: Thứ Bảy, 12/12." |
| 7 | Dòng lịch sử đang mở thiếu `aria-current` | `ListRow` thêm prop `aria-current` (truyền thẳng cho Link, button và div; không đổi gì cho chỗ dùng khác). `JournalHistory` nhận `openDate`, và `JournalPagePanel` truyền `date`. | `journal-history.test.tsx`. Trên trình duyệt, chỉ dòng `?ngay=2026-12-14` mang `aria-current="page"`, và khi mở `?ngay=2026-12-10` thì chỉ dòng 10/12 mang nó. Link `/nhat-ky` cũng có `aria-current`, nhưng đó là tab đáy. |
| 8 | Câu lý do trần ốm có chữ "hôm nay" | `CAP_REASONS.cap_journal_sick` thành "nhật ký ghi ốm hoặc mệt", nhãn cờ thành "Nhật ký ghi ốm hoặc mệt". | `it.todo` cũ được thay bằng test thật: "Đã giới hạn Hồi phục ở 50% vì nhật ký ghi ốm hoặc mệt" và "Không quá 8,0 vì nhật ký ghi ốm hoặc mệt". |

Thiết kế `docs/design/journal-screen.md` đã cập nhật các phần sau:

- sơ đồ luồng, mục 5.1, mục 5.2 và bảng chữ, theo nhãn có số mục;
- mục 4.3, theo `bottom` âm và lý do;
- ô giờ nhắc là `select` tự mang viền 44 px;
- khoá có user id, dọn sau 7 ngày, và reset khi đổi phiên.

## Kiểm tra

- `pnpm --filter @kinetiq/web test`: 495 đạt, 2706 todo, 0 trượt.
- `typecheck`: sạch.
- `lint`: 0 lỗi. Có 1 cảnh báo có sẵn ở `garmin-key-form.tsx:114`, không thuộc thay đổi này.
- `build`: đạt.
- Kiểm hình dùng `next dev -p 4311` với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock`, `playwright-core` của codex runtime và `chrome-headless-shell` 1255. Ngoài ra dùng `page.clock`: 22:30 cho form tối, 10:00 cho điền bù. Server đã dừng; cổng 4111 và 4211 không bị đụng, DB thật cũng không.

## Ghi chú

- Lần kiểm hình không giả lập safe-area (`--safe-bottom` = 0). Công thức trừ đúng biến đó, nên trên iPhone thanh vẫn sát
  mép, nhưng chưa đo trên máy thật.
- Chưa có test DOM cho việc host remount khi đổi người dùng, vì repo chưa có jsdom hay testing-library. Phần logic chọn
  chủ đã có test, còn việc reset là do `key` của React.
- Báo cáo này chưa commit, để SHA ở trên đúng là commit mã cuối.
