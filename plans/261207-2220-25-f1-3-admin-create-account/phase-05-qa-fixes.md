---
phase: 5
title: "Sửa lỗi QA và chạy lại"
status: completed
priority: P0
effort: "tuỳ số lỗi"
dependencies: [4]
---

# Phase 5: Sửa lỗi QA và chạy lại

Chỉ chạy khi phase 4 có ca Không đạt. Kết quả 08/12/2026: phase 4 không có ca Không đạt nên phase này không chạy.

- [ ] Phân lỗi theo luồng sở hữu: API và hợp đồng cho agent BE, `apps/web/src/components/admin/**`
      cho agent Design, phần còn lại của `apps/web` cho agent FE.
- [ ] Mỗi agent sửa trên nhánh `fix/f1.3-admin-qa-<luồng>` cắt từ đầu `feat/f1.3-admin-accounts`,
      chứng minh nguyên nhân trước khi sửa, thêm `it.todo` cho ca vừa lộ ra.
- [ ] Phiên điều phối merge, chạy lại năm lệnh của phase 3.
- [ ] Agent kiểm thử chạy lại đúng các ca Không đạt, ghi kết quả lần hai vào báo cáo.

## Verification

Không còn ca Không đạt, hoặc ca còn lại được ghi rõ lý do và báo người dùng.
