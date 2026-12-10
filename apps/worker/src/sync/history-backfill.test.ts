import { describe, it } from "vitest";

describe("runHistoryBackfill", () => {
  it.todo("lần đầu: tạo tiến độ 28 ngày kết thúc ở endDate, kéo 4 khúc 7 ngày từ khúc cũ nhất, mỗi khúc một sync_runs trigger backfill");
  it.todo("sau mỗi khúc thành công ghi điểm dừng: days_loaded 7, 14, 21, 28; khúc cuối chuyển done");
  it.todo("endDate bỏ trống thì cửa sổ kết thúc ở hôm nay giờ Việt Nam");
  it.todo("đã done từ trước: không gọi nguồn, không tạo sync_runs, trả done với chunks rỗng");
  it.todo("tiếp tục: tiến độ đang ở khúc 2 (days_loaded 7) thì bắt đầu từ khúc 2, không kéo lại khúc 1");
  it.todo("tiếp tục giữ cửa sổ cũ dù endDate lần sau khác (ranh giới khúc không đổi, khoá raw_payloads không đổi)");
  it.todo("tiến độ running còn sót do tiến trình bị giết: lần chạy sau vẫn tiếp tục từ next_chunk_from, attempts tăng");
  it.todo("sync_runs backfill còn running của khúc bị giết được đóng failed với lời 'bị ngắt giữa chừng' trước khi kéo lại khúc");
  it.todo("biên: khúc đã ghi dữ liệu nhưng chưa ghi điểm dừng thì được kéo lại, số dòng các bảng không đổi");
  it.todo("biên: điểm dừng đã bị lần chạy khác dời đi thì đọc lại tiến độ và đi tiếp, không cộng days_loaded hai lần");
  it.todo("biên: hai người nạp cùng lúc không thấy và không ghi tiến độ của nhau (RLS)");
  it.todo("lỗi: nguồn ngắt kết nối ở khúc 2 thì tiến độ failed, last_error tiếng Việt, next_chunk_from vẫn là ngày đầu khúc 2, trả failedChunk");
  it.todo("lỗi: 429 trả errorCode RATE_LIMITED và retryAfterSec để handler thử lại sau");
  it.todo("lỗi: chưa kết nối hoặc key needs_reauth thì failed ngay ở khúc đang tới, không gọi nguồn");
  it.todo("lỗi: endDate sai hình thức ném RangeError tiếng Việt trước khi ghi gì");
});
