# Manual test #61: Nhu cầu ngủ, điểm Giấc ngủ, chỉ số phụ, giờ nên đi ngủ (BE)

AC của story: qua test vector Spec §13 phần Giấc ngủ. Luồng `be-sleep` trong
[phase-03](../phase-03-formulas.md); báo cáo [reports/be-sleep-report.md](../reports/be-sleep-report.md).
Đặc tả: [`docs/health-metrics-formula-spec.md`](../../../docs/health-metrics-formula-spec.md) §2.5, §3.2,
§5, §13.

Mọi ca chạy hàm thuần `packages/scoring/src/sleep.ts`, **không cần database, không mở cổng**. Mọi giờ là
giờ Việt Nam (UTC+7). Evidence lưu ở `evidence/61/MT-61-NN.txt` (dán nguyên đầu ra lệnh).

## Chuẩn bị

Ở gốc worktree:

```sh
pnpm install
pnpm build
```

Lệnh in kết quả cho dữ liệu mẫu (đọc `packages/scoring/src/scripts/fixtures/sleep-sample.json`):

```sh
pnpm --filter @kinetiq/scoring sleep:demo
```

Lệnh nhận thêm đường dẫn JSON khác cùng dạng: `pnpm --filter @kinetiq/scoring sleep:demo -- /đường/dẫn.json`.
Số in theo kiểu Việt Nam (dấu phẩy thập phân). Mỗi ca in khối bắt đầu bằng `[MT-61-NN]`. Người dùng mẫu
sinh năm 1988 (38 tuổi), nền 450 phút, trừ khi ca ghi khác.

## Bảng ca

| Mã | Ca | Lệnh |
|---|---|---|
| MT-61-01 | Test vector §13: nhu cầu 500,3 phút, 86% Tối ưu, đi ngủ 21:25 | vitest và `sleep:demo` |
| MT-61-02 | Không có giấc ngủ chính | `sleep:demo` |
| MT-61-03 | Thiếu năm sinh: 450 phút, cờ `default_profile_used` | `sleep:demo` |
| MT-61-04 | Ngủ trưa 180 phút chỉ trừ 90 | `sleep:demo` |
| MT-61-05 | Trần bù strain 44, trần bù nợ 60 | `sleep:demo` |
| MT-61-06 | Dải xếp trên số đã làm tròn (84,6 → 85% Tối ưu) | `sleep:demo` |
| MT-61-07 | Độ đều qua nửa đêm (trung bình vòng tròn) | vitest và `sleep:demo` |
| MT-61-08 | Nền theo tuổi 420, 510 và nền tự chỉnh 480 | `sleep:demo` |
| MT-61-09 | Giờ nên đi ngủ theo trung vị giờ dậy 7 ngày | `sleep:demo` |
| MT-61-10 | Không có giờ dậy mục tiêu | `sleep:demo` |
| MT-61-11 | Toàn bộ unit test của story | vitest |

## MT-61-01: Test vector §13

Strain hôm qua 14,2; ba đêm trước thiếu 55, 20, 0 phút; không ngủ trưa; ngủ 22:30–06:00 ngày 11/12/2026,
ngủ thực 7g12p (432 phút); dậy mục tiêu 06:00.

```sh
pnpm --filter @kinetiq/scoring exec vitest run src/sleep.test.ts -t "test vector"
pnpm --filter @kinetiq/scoring sleep:demo
```

Mong đợi:

- vitest: 5 test pass trong khối "test vector Spec §13, Giấc ngủ".
- Khối `[MT-61-01]` phần Giấc ngủ:
  `nhu cầu = 450 + 16,8 (bù strain) + 33,5 (bù nợ) − 0 (ngủ trưa) = 500,3 phút → 8g20p`;
  `ngủ thực 432 phút · Giấc ngủ 86,35 → 86% · dải Tối ưu · cờ: (không)`;
  `phụ: hiệu quả 96% · độ đều 100 · ngủ phục hồi 41,7% · nợ ngủ 0g34p (33,5 phút)`.
- Khối `[MT-61-01]` phần giờ nên đi ngủ: `giờ nên đi ngủ 21:25`.

Đặc tả ghi Giấc ngủ 86,4; số thực 432 / 500,3 × 100 = 86,348, hiển thị 86%, cùng dải. Giờ đi ngủ
06:00 − 500,3 − 15 = 21:24,7, làm tròn phút gần nhất là 21:25 (sai số cho phép ±1 phút).

## MT-61-02: Không có giấc ngủ chính

Đêm 17→18/12/2026 không đeo (không có dòng `sleeps` ngày 18/12).

Mong đợi khối `[MT-61-02]`: `Giấc ngủ — → — · dải — · cờ: no_main_sleep`; nhu cầu vẫn in
`= 450 phút → 7g30p`; chỉ số phụ hiệu quả, độ đều, ngủ phục hồi là `—`. Giao diện hiện "Chưa có giấc
ngủ chính đêm qua".

## MT-61-03: Thiếu năm sinh

Hồ sơ không có năm sinh, không tự chỉnh nền; ngủ thực 405 phút.

Mong đợi khối `[MT-61-03]`: `nhu cầu = 450 + 0 … = 450 phút → 7g30p`;
`Giấc ngủ 90 → 90% · dải Tối ưu · cờ: default_profile_used`.

## MT-61-04: Ngủ trưa trừ tối đa 90 phút

Ca hai đoạn ban đêm §3.2.3: giấc ngủ chính 02:00–06:00 ngày 17/12/2026 (240 phút), đoạn 21:30–00:30
(180 phút) là ngủ trưa.

Mong đợi khối `[MT-61-04]`: `− 90 (ngủ trưa) = 360 phút → 6g00p`;
`Giấc ngủ 66,67 → 67% · dải Thiếu`.

## MT-61-05: Trần bù strain và bù nợ

Strain hôm qua 21; ba đêm trước thiếu 120, 100, 80 phút; ngủ thực 540 phút.

Mong đợi khối `[MT-61-05]`: `nhu cầu = 450 + 44 (bù strain) + 60 (bù nợ) − 0 (ngủ trưa) = 554 phút → 9g14p`;
`Giấc ngủ 97,47 → 97% · dải Tối ưu`; `nợ ngủ 1g46p (106 phút)` (chỉ số phụ hiện nợ chưa áp trần,
nhu cầu chỉ cộng tối đa 60).

## MT-61-06: Dải xếp trên số đã làm tròn

Nhu cầu 450, ngủ thực 380,7 phút.

Mong đợi khối `[MT-61-06]`: `Giấc ngủ 84,6 → 85% · dải Tối ưu` (theo số thực sẽ là Đủ; §2.5 xếp trên số
hiển thị).

## MT-61-07: Độ đều qua nửa đêm

Bảy đêm trước bắt đầu ngủ xen kẽ 23:50 (4 đêm) và 00:10 (3 đêm), đều dậy 06:00. Đêm nay 00:30–06:30.

```sh
pnpm --filter @kinetiq/scoring exec vitest run src/sleep.test.ts -t "23:50"
pnpm --filter @kinetiq/scoring sleep:demo
```

Mong đợi:

- vitest: test "23:50 và 00:10 cho 00:00, không phải 12:00" pass.
- Khối `[MT-61-07]`: `độ đều 65,9`. Trung bình vòng tròn giờ ngủ là 23:58,6 (4 đêm 23:50, 3 đêm 00:10),
  lệch 31,4 phút; giờ dậy lệch 30 phút; 100 − (31,4 + 30) / 2 × 100 / 90 = 65,9. Nếu tính trung bình
  số học (sai) thì giờ ngủ trung bình là 13:41 và độ đều là 0.

## MT-61-08: Nền theo tuổi và nền tự chỉnh

Cùng đêm ngủ thực 420 phút, ba hồ sơ (năm tính tuổi 2026).

Mong đợi khối `[MT-61-08]` ba dòng nhu cầu theo thứ tự:

| Hồ sơ | Nhu cầu | Giấc ngủ |
|---|---|---|
| sinh 1961 (65 tuổi) | `420 phút → 7g00p` | `100 → 100% · dải Tối ưu` |
| sinh 2009 (17 tuổi) | `510 phút → 8g30p` | `82,35 → 82% · dải Đủ` |
| sinh 1988, tự chỉnh 480 | `480 phút → 8g00p` | `87,5 → 88% · dải Tối ưu` |

## MT-61-09: Giờ nên đi ngủ theo trung vị giờ dậy

Không đặt báo thức. Giờ dậy 7 ngày gần nhất 06:10, 06:00, 05:50, 06:30, 06:05, 06:20, 06:15 (ngày thứ 8,
dậy 09:00, bị bỏ). Strain dự kiến 7,3, không nợ, không ngủ trưa.

Mong đợi khối `[MT-61-09]`: `giờ nên đi ngủ 22:25` (trung vị 06:10 − 450 − 15).

## MT-61-10: Không có giờ dậy mục tiêu

Không báo thức, chưa có giờ dậy nào.

Mong đợi khối `[MT-61-10]`: `giờ nên đi ngủ — (chưa có giờ dậy mục tiêu)`.

## MT-61-11: Toàn bộ unit test của story

```sh
pnpm --filter @kinetiq/scoring exec vitest run src/sleep.test.ts
```

Mong đợi: `Tests  6 passed | 16 todo (22)`, không có test fail.
