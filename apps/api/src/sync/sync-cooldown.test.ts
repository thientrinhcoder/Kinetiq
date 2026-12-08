import { describe, it } from "vitest";

describe("computeCooldown", () => {
  it.todo("chưa có lần thủ công: remainingSec 0, nextAllowedAt null");
  it.todo("vừa bấm (elapsed 0): remainingSec 300, nextAllowedAt = requestedAt + 300 giây");
  it.todo("elapsed 48 giây: remainingSec 252");
  it.todo("biên: elapsed 299,2 giây làm tròn lên thành 1");
  it.todo("biên: elapsed 300 giây hoặc hơn: remainingSec 0, nextAllowedAt vẫn là requestedAt + 300 giây");
  it.todo("biên: elapsed âm (đồng hồ transaction sớm hơn dòng vừa ghi) coi như 0, không vượt 300");
});

describe("formatWait", () => {
  it.todo("252 giây thành '04:12', 300 thành '05:00', 1 thành '00:01'");
  it.todo("biên: số âm hoặc lẻ thập phân được cắt về số nguyên không âm");
});

describe("SyncCooldownException", () => {
  it.todo("status 429, thân khớp SyncCooldownErrorSchema với code RATE_LIMITED, retryAfterSec, nextAllowedAt");
  it.todo("biên: remainingSec 0 vẫn trả retryAfterSec 1 (hợp đồng đòi tối thiểu 1)");
});

describe("toSyncRun", () => {
  it.todo("dòng queued: finishedAt null, errorMessage null, cooldown của người gọi");
  it.todo("dòng failed có error_message: errorMessage giữ nguyên");
  it.todo("biên: dòng failed thiếu error_message thì dùng lời mặc định 'Đồng bộ thất bại, vui lòng thử lại sau.'");
  it.todo("biên: dòng succeeded có error_message cũ thì errorMessage null (hợp đồng: chỉ failed mới có lời lỗi)");
  it.todo("biên: chưa từng bấm thủ công thì nextAllowedAt là thời điểm hiện tại");
  it.todo("lỗi: status lạ ngoài queued/running/succeeded/failed thì ném lỗi parse");
});
