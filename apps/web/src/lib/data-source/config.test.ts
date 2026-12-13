import { describe, it } from "vitest";

describe("resolveDataSourceKind", () => {
  it.todo("đọc dữ liệu mẫu khi NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock");
  it.todo("gọi API thật khi NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api");
  it.todo("mặc định mock khi biến không được đặt hoặc rỗng");
  it.todo("bỏ khoảng trắng hai đầu, không phân biệt hoa thường");
  it.todo("báo lỗi rõ ràng khi NEXT_PUBLIC_KINETIQ_DATA_SOURCE mang giá trị lạ, nêu giá trị và hai lựa chọn hợp lệ");
});

describe("resolveMockScenario", () => {
  it.todo("không truyền kịch bản thì dùng ready");
  it.todo("nhận learning, rate-limited, sync-failed, unauthorized, offline");
  it.todo("kịch bản lạ quay về ready, không làm sập trang");
  it.todo("nhận ba kịch bản nút đồng bộ: sync-running, sync-cooldown, sync-stuck");
  it.todo("mảng giá trị query lấy phần tử đầu");
  it.todo("nhận bốn kịch bản Garmin: garmin-not-connected, garmin-backfilling, garmin-needs-reauth, garmin-invalid");
  it.todo("kịch bản Garmin không đổi dữ liệu Hôm nay: getToday vẫn trả todayReadyFixture");
  it.todo("nhận hai kịch bản tab Chỉ số: no-data, cirqa-only");
});
