---
title: "F1.4: Hồ sơ sức khoẻ và kết quả xét nghiệm"
description: "Thẻ Hồ sơ sức khoẻ trên /toi (6 trường), chiều cao và hút thuốc trong profiles, bảng lab_results có RLS, nhập xét nghiệm bằng tay hoặc bằng ảnh phiếu khám do Claude đọc, người dùng soát rồi mới lưu, không giữ ảnh."
status: in-progress
priority: P1
effort: "5 đợt agent"
issue: 259
branch: feat/f1.4-health-profile
tags: [backend, frontend, design, database, ai]
blockedBy: []
blocks: []
created: 2026-12-12
---

# F1.4: Hồ sơ sức khoẻ và kết quả xét nghiệm

Feature [#259](https://github.com/thientrinhcoder/Kinetiq/issues/259) thuộc Epic
[#11](https://github.com/thientrinhcoder/Kinetiq/issues/11) E1. Feature có 8 story, đều P1:

| Story | Team | Nội dung |
|---|---|---|
| #260 | PO | Danh mục xét nghiệm bản đầu, định dạng tệp, giới hạn, model Claude, câu đồng ý |
| #261 | DS | Thẻ Hồ sơ sức khoẻ, biểu mẫu xét nghiệm, màn soát phiếu khám |
| #262 | BE | Chiều cao, hút thuốc trong `profiles` |
| #263 | FE | Thẻ Hồ sơ sức khoẻ trên `/toi` |
| #264 | BE | Bảng `lab_results` có RLS, API thêm, sửa, xoá |
| #265 | FE | Trang `/toi/xet-nghiem`: danh sách và biểu mẫu nhập tay |
| #266 | BE | `POST /api/me/lab-results/extract`: Claude đọc phiếu, không lưu ảnh |
| #267 | FE | Chụp hoặc chọn phiếu, soát, lưu |

Quyết định gốc: [báo cáo brainstorm 12/12/2026](../reports/brainstorm-261212-1600-me-health-profile-and-lab-photo.md),
[đặc tả công thức](../../docs/health-metrics-formula-spec.md) §3 (hồ sơ), §5.1 (nhu cầu ngủ), §6.1–6.2
(HRmax, TRIMP theo giới), §10.5 (nước), §15.2 (hút thuốc, BMI, xét nghiệm chưa có tham số),
[database-schema](../../docs/database-schema.md), [design guidelines](../../docs/design-guidelines.md),
[app-frame](../../docs/design/app-frame.md). Quy ước worktree, kiểm thử, evidence kế thừa
[plan E4](../261211-2118-70-e4-today/plan.md).

## Hợp đồng

- **Outcome:** nhánh `feat/f1.4-health-profile` (cắt từ `origin/main`) có đủ 8 story.
  - Mọi vai trò thấy thẻ **Hồ sơ sức khoẻ** trên `/toi`, sửa được năm sinh, giới tính, cân nặng, chiều
    cao, nhu cầu ngủ, hút thuốc của **chính mình**. Mỗi ô có dòng giải thích ảnh hưởng tới chỉ số nào.
  - Lưu năm sinh, giới tính, cân nặng, nhu cầu ngủ thì điểm 28 ngày được tính lại (đã có sẵn).
  - `/toi/xet-nghiem` liệt kê kết quả xét nghiệm, thêm nhiều dòng một lần khám, sửa, xoá.
  - Nút **Chụp phiếu khám**: người dùng đồng ý, Claude đọc ảnh hoặc PDF, biểu mẫu được điền sẵn,
    người dùng soát rồi bấm **Lưu**. Ảnh không được lưu ở đâu cả.
- **Ràng buộc:**
  - Chỉ chủ dữ liệu ghi; Admin chỉ đọc ở tầng RLS; route `/api/me/*` luôn lọc theo phiên.
  - Không chẩn đoán: chỉ cờ "ngoài khoảng tham chiếu" và thẻ "Nên liên hệ cơ sở y tế".
  - Xét nghiệm, chiều cao, hút thuốc **không** vào công thức điểm nào ở feature này.
  - Ảnh và giá trị xét nghiệm không ghi log, không ghi đĩa. Khoá Claude API chỉ ở `.env`.
  - Mỗi luồng một worktree ở `.worktrees/<luồng>` của worktree điều phối; database riêng
    `kinetiq_f14_<luồng>` trên `kinetiq-postgres:5433`; cổng dải 49xx; chỉ commit cục bộ, không push, không PR khi chủ
    dự án chưa cho phép; conventional commit không nhắc tới AI, không mã story trong tên test, comment,
    tên migration.
- **Ngoài phạm vi:** thuốc, bệnh nền, chấn thương, thai kỳ (F8.1 #139); BMI và Tuổi Kinetiq (#238);
  rượu bia trong Nhật ký (#239 phần còn lại); Admin sửa hoặc xem hồ sơ người khác trên giao diện (E9);
  xét nghiệm trong tin Telegram; biểu đồ xu hướng xét nghiệm.
- **Tiêu chí hoàn thành:**
  - Trên `feat/f1.4-health-profile` năm lệnh `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`,
    `pnpm --filter @kinetiq/api isolation:check` xanh.
  - Mỗi story có `it.todo` tiếng Việt (ca thường, biên, lỗi) cạnh code; test sẵn có vẫn xanh.
  - AC 8 story chứng minh bằng kịch bản manual test do agent QA chạy, evidence ở [evidence/](./evidence/).
  - Đọc phiếu bằng Claude là tính năng phụ (chủ dự án chốt 13/12/2026): code, test tự động và ca không cần
    khoá (thiếu đồng ý, tệp sai, quá lượt, tính năng tắt, nút chụp ẩn) phải xong; thử trên phiếu thật và
    đo tỉ lệ dòng đọc đúng **không chặn** Feature hoàn thành, làm sau khi chủ dự án cấp khoá và phiếu mẫu.
    Thiếu khoá hay phiếu thì bỏ qua các ca đó, không hỏi lại.

## Quyết định thiết kế (12/12/2026)

| Quyết định | Lý do |
|---|---|
| Phạm vi hồ sơ: 4 trường có sẵn + chiều cao + hút thuốc; thuốc, bệnh nền để F8.1 | Chủ dự án chọn (12/12); F8.1 cần PO chốt quy tắc an toàn (#140, #152) |
| Xét nghiệm đọc bằng Claude, người dùng soát rồi mới lưu | Chủ dự án chọn (12/12); OCR trên máy đọc sai phiếu tiếng Việt nhiều mẫu |
| Không giữ ảnh gốc, chỉ lưu số và `source = 'photo'` | Chủ dự án chọn (12/12); ít dữ liệu nhạy cảm nhất |
| `smokingQuitYear` lưu năm bỏ thuốc, không lưu "số năm đã bỏ" | Số năm tự tăng theo thời gian, không phải sửa lại |
| Chỉ đổi chiều cao hoặc hút thuốc thì không xếp job tính lại điểm | Hai trường chưa vào công thức nào; tránh tải worker vô ích |
| Đồng ý gửi phiếu là trường `consent: true` trong mỗi request đọc, không lưu cột | Không trạng thái; FE hiện câu đồng ý trước lần chọn tệp đầu tiên của phiên |
| API đọc phiếu không ghi DB; lưu đi qua `POST /api/me/lab-results` | Một đường ghi duy nhất, bước soát bắt buộc |
| FE thu nhỏ ảnh (cạnh dài ≤ 2.000 px, JPEG) trước khi gửi; HEIC đổi sang JPEG | Claude nhận JPEG, PNG, WebP, GIF và PDF; giảm dung lượng gửi |
| Giá trị lưu nguyên đơn vị người dùng nhập; quy đổi mmol/L ↔ mg/dL ở `packages/contracts` | Không mất số gốc trên phiếu |
| Danh mục bản đầu 13 mã: 8 mã bắt buộc của #260, thêm `uric_acid`, `creatinine`, `alt`, `ast`, và `other` | Chủ dự án chốt ở #260 (12/12); acid uric, creatinin, ALT, AST có trên hầu hết phiếu khám tổng quát. Chi tiết ở [lab-results-catalog](../../docs/lab-results-catalog.md) |
| Ảnh ≤ 5 MB; PDF ≤ 10 trang và ≤ 10 MB; 10 lượt/người/ngày giờ Việt Nam | Chủ dự án chốt ở #260 (12/12) |
| Model `claude-sonnet-5-5`, đặt trong biến môi trường | Chủ dự án chốt ở #260 (12/12); đọc tốt bảng in tiếng Việt với chi phí vừa phải |
| Đọc phiếu bằng Claude là phụ; nhập tay, hồ sơ, danh sách xét nghiệm là chính. Chưa có khoá hay phiếu thật thì bỏ qua ca thử thật, không chặn tiến độ | Chủ dự án chốt 13/12/2026 |
| Khoá Claude API của beta do Admin (chủ dự án) cấp và tự ghi tay vào `/opt/kinetiq/.env` trên VPS; compose chỉ chuyển `ANTHROPIC_API_KEY` cho `kinetiq-api`; `deploy-remote.sh` không sinh và không ghi đè khoá này | Chủ dự án chốt 13/12/2026; khoá không đi qua git hay GitHub, giống các bí mật beta khác |
| Câu đồng ý: *"Phiếu khám (ảnh hoặc PDF) được gửi tới Claude API (Anthropic) để đọc số và không được lưu lại. Kết quả chỉ để tham khảo, không phải chẩn đoán."* | Chủ dự án chốt ở #260 (12/12), đổi "Ảnh phiếu" thành "Phiếu khám (ảnh hoặc PDF)" ngày 13/12 vì PDF cũng được nhận |
| Huỷ khi đang đọc phiếu vẫn trừ lượt; API tính lượt ngay khi nhận tệp hợp lệ | Chủ dự án chốt 13/12; tệp đã tới Claude là đã tốn phí, chặn huỷ liên tục để vượt 10 lượt |
| Thẻ "Nên liên hệ cơ sở y tế" chỉ xét kết quả mới nhất của từng chỉ số | Chủ dự án chốt 13/12; người có lịch sử dài không bị nhắc mãi vì một lần khám cũ |
| Câu lỗi 400 hồ sơ là câu người dùng đọc được, nằm ở API; FE hiện nguyên câu cạnh ô | Chủ dự án chốt 13/12; một nguồn câu chữ cho web và app mobile sau này |
| Sửa hồ sơ ở trang `/toi/ho-so`; nhu cầu ngủ là ô chọn 13 mức; token `attention` cho cờ ngoài khoảng | Đặc tả thiết kế `docs/design/health-profile.md` (13/12) |

## Quy ước kiểm thử và evidence

Như E4: `it.todo("…")` tiếng Việt cạnh code; `manual-tests/<story>-<slug>.md` (mã ca `MT-<story>-NN`);
agent QA chạy và lưu `evidence/<story>/`: `.json` cho API (header đã che), `.txt` cho SQL, lệnh, log,
`.png` 402×874 và 430×932 cho UI. Phiếu xét nghiệm dùng làm evidence phải che họ tên, ngày sinh, mã bệnh
nhân, số điện thoại; không commit ảnh phiếu gốc.

## Thứ tự theo phụ thuộc

| Đợt | Luồng (worktree, nhánh) | Story | Phụ thuộc | Database, cổng |
|---|---|---|---|---|
| 0 | điều phối, `feat/f1.4-health-profile` | #260, hợp đồng `lab-results.ts` | — | — |
| 1 | `ds-profile`, `feat/f14-ds-profile` | #261 | #260 | web 4931 |
| 1 | `be-schema`, `feat/f14-be-schema` | #262 (áp patch hợp đồng hồ sơ) rồi #264 (hai migration nối tiếp trong một luồng) | hợp đồng | `kinetiq_f14_schema`, api 4921 |
| 2 | `fe-profile`, `feat/f14-fe-profile` | #263 | #261, #262 | `kinetiq_f14_feprofile`, api 4922, web 4932 |
| 2 | `fe-labs`, `feat/f14-fe-labs` | #265 | #261, #264 | `kinetiq_f14_felabs`, api 4923, web 4933 |
| 2 | `be-extract`, `feat/f14-be-extract` | #266 | #260, #264 | `kinetiq_f14_extract`, api 4924 |
| 3 | `fe-photo`, `feat/f14-fe-photo` | #267 | #265, #266 | `kinetiq_f14_photo`, api 4925, web 4934 |
| 4 | `qa-api`, `qa-ui`, HEAD tách rời | manual test 8 story | đợt 3 | `kinetiq_f14_qa`, api 4951, web 4952 |

Sau mỗi đợt, phiên điều phối merge các nhánh vào `feat/f1.4-health-profile`, chạy lại năm lệnh kiểm tra,
rồi mới mở đợt sau.

## Phases

| # | Phase | Status |
|---|---|---|
| 0 | [Chốt PO và hợp đồng](./phase-00-po-and-contracts.md) | Completed |
| 1 | [Thiết kế, migration hồ sơ và xét nghiệm](./phase-01-design-and-schema.md) | Completed |
| 2 | [Thẻ hồ sơ, trang xét nghiệm, API đọc phiếu](./phase-02-profile-labs-extract.md) | Completed |
| 3 | [Chụp phiếu, soát, lưu](./phase-03-photo-review.md) | Completed |
| 4 | [Manual test và evidence](./phase-04-manual-test-and-evidence.md) | In progress: còn đánh dấu AC trên GitHub |

## Sở hữu tệp dùng chung

| Tệp | Ai được sửa |
|---|---|
| `packages/contracts/src/lab-results.ts`, `index.ts` | đợt 0; sau đó chỉ thêm, ghi trong báo cáo luồng |
| `packages/contracts/src/scores.ts` (`Profile`) | `be-schema`, áp [profile-contract.patch](./profile-contract.patch) cùng migration 0014 |
| `packages/db/drizzle/*`, `schema/health.ts`, `docs/database-schema.md` | `be-schema` |
| `apps/api/src/me/*` | `be-schema` (hồ sơ, `lab-results.*`); `be-extract` chỉ thêm `lab-extract.*` |
| `apps/api/src/scripts/isolation-rules.ts` | `be-schema`, `be-extract` mỗi luồng thêm đúng dòng route của mình |
| `apps/api/package.json`, `.env.example`, `docs/deployment-beta.md`, `infra/beta/compose.yaml` | `be-extract` (`@anthropic-ai/sdk`, `ANTHROPIC_API_KEY`) |
| `apps/web/src/app/toi/page.tsx` | `fe-profile` thêm thẻ hồ sơ và một dòng liên kết tới `/toi/xet-nghiem` |
| `apps/web/src/app/toi/xet-nghiem/*` | `fe-labs`; `fe-photo` chỉ thêm `photo-*.tsx` và nút |
| `apps/web/src/lib/api/endpoints.ts` | mỗi luồng FE thêm endpoint của mình |
| `docs/design/health-profile.md` | `ds-profile` |

## Rủi ro

| Rủi ro | Xử lý |
|---|---|
| Claude đọc sai số mà trông hợp lệ | Bước soát bắt buộc; dòng có `confidence` thấp để `null` và tô vàng; prompt cấm đoán số; thử trên 3 phiếu thật |
| Ảnh, kết quả lọt vào log hoặc đĩa | `multer` lưu bộ nhớ (`memoryStorage`), không log thân request; test kiểm log không chứa giá trị |
| Body parser JSON tắt mặc định và bật lại trong `mountAuth` | Route multipart dùng `FileInterceptor`, kiểm thử với Better Auth chạy cùng |
| Tốn chi phí Claude API | Giới hạn lượt/người/ngày, ảnh thu nhỏ ở FE, PDF giới hạn trang |
| Claude API lỗi hoặc thiếu khoá ở môi trường | 503 với câu tiếng Việt; nhập tay vẫn dùng được; nút chụp ẩn khi API báo tính năng tắt |
| Hai migration song song đụng `drizzle/meta/_journal.json` | Một luồng `be-schema` làm cả 0014 và 0015 nối tiếp |
| Người dùng hiểu cờ "ngoài khoảng tham chiếu" là chẩn đoán | Câu chữ PO chốt ở #260, DS kiểm ở #261 |

## Câu hỏi còn mở

Không còn.

<!-- slug: f1-4-health-profile -->
