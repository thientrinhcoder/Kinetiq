import { describe, it } from "vitest";

describe("addDays, vietnamToday, chunkAt", () => {
  it.todo("addDays cộng và trừ ngày lịch qua cuối tháng, cuối năm (2026-11-30 + 1 = 2026-12-01)");
  it.todo("vietnamToday: 17:30Z ngày 07/12/2026 là 2026-12-08 giờ Việt Nam; 16:59Z vẫn là 2026-12-07");
  it.todo("chunkAt cắt khúc 7 ngày: 2026-10-18 → [2026-10-18, 2026-10-24]");
  it.todo("biên: khúc cuối bị cắt ở windowTo khi số ngày không chia hết cho 7");
});

describe("ensureHistoryBackfill", () => {
  it.todo("chưa có dòng: tạo pending, cửa sổ 28 ngày kết thúc ở endDate (2026-11-14 → từ 2026-10-18), days_loaded 0, next_chunk_from = window_from");
  it.todo("gọi lần hai với endDate khác: giữ nguyên dòng cũ (cửa sổ, điểm dừng, trạng thái), không tạo dòng thứ hai");
  it.todo("dòng đã done: trả nguyên trạng thái done, không đặt lại tiến độ");
  it.todo("biên: hai người cùng nguồn có hai dòng riêng (khoá user_id, source)");
  it.todo("lỗi: days < 1 hoặc chunkDays ngoài 1–30 ném RangeError tiếng Việt, không ghi gì");
  it.todo("lỗi: tạo dòng cho người khác (userId khác ngữ cảnh) bị policy INSERT của RLS chặn");
});

describe("readHistoryBackfill", () => {
  it.todo("trả status, cửa sổ, days_total, days_loaded, next_chunk_from, attempts, last_error của chính người gọi");
  it.todo("biên: chưa có dòng thì trả null");
  it.todo("biên: Admin gọi với userId của chính mình không nhận dòng của thành viên dù RLS cho Admin đọc mọi dòng");
  it.todo("biên: trong ngữ cảnh của A, ref.userId của B trả null (RLS)");
  it.todo("lỗi: status ngoài danh sách (ghi tay) thì ném lời tiếng Việt nêu giá trị");
});

describe("markHistoryBackfillRunning", () => {
  it.todo("pending hoặc failed chuyển running, attempts tăng 1, last_error xoá, started_at giữ lần đầu");
  it.todo("biên: dòng done không đổi, trả false");
  it.todo("biên: chưa có dòng thì trả false");
});

describe("recordHistoryBackfillChunk", () => {
  it.todo("khúc 1 xong: days_loaded 7, next_chunk_from dời 7 ngày, status giữ running, last_run_id là sync_runs của khúc");
  it.todo("khúc cuối xong: days_loaded = days_total, next_chunk_from null, status done, finished_at có giá trị");
  it.todo("biên: chunkFrom khác next_chunk_from hiện tại (khúc đã được ghi) thì không đổi gì, trả null");
  it.todo("biên: ghi lặp cùng khúc hai lần chỉ cộng days_loaded một lần");
  it.todo("lỗi: CHECK chặn days_loaded vượt days_total và next_chunk_from ngoài cửa sổ");
});

describe("markHistoryBackfillFailed", () => {
  it.todo("đặt failed, last_error tiếng Việt, finished_at; giữ next_chunk_from để lần sau tiếp tục từ khúc chưa xong");
  it.todo("biên: dòng done không bị đổi sang failed");
});

describe("closeInterruptedBackfillRuns", () => {
  it.todo("sync_runs trigger backfill còn running của người này chuyển failed, finished_at, lời 'Khúc nạp lịch sử bị ngắt giữa chừng…'; trả số dòng");
  it.todo("biên: không đụng sync_runs trigger schedule/manual/morning đang running, hay dòng đã succeeded");
  it.todo("biên: không đụng sync_runs của người khác (RLS)");
});
