import { describe, expect, it } from "vitest";
import { extensionProgressAfterChunk } from "./history-extensions.js";

describe("startHistoryExtension", () => {
  it.todo("lần đầu, cửa sổ nạp đầu từ 15/11: cửa sổ nạp thêm kết thúc 14/11, điểm dừng 14/11, 0 ngày đã nạp, pending");
  it.todo("đã xong 3 tháng rồi bấm 1 năm: giữ số ngày đã nạp, đi tiếp từ ngày trước ngày cũ nhất, revision tăng 1");
  it.todo("đã huỷ giữa chừng rồi bấm lại: không kéo lại phần đã nạp");
  it.todo("đã dừng vì nguồn hết dữ liệu rồi bấm tìm tiếp: số ngày trống về 0, đi tiếp từ điểm dừng");
  it.todo("lỗi: khoảng yêu cầu nằm trong phần đã nạp thì ném RangeError, không đổi dòng");
});

describe("tạm dừng, tiếp tục, huỷ", () => {
  it.todo("pending hoặc running thì tạm dừng được, revision tăng, giờ chạy kế tiếp bị xoá");
  it.todo("paused hoặc failed thì tiếp tục được, số lần lỗi về 0, điểm dừng giữ nguyên");
  it.todo("huỷ giữ số ngày đã nạp và điểm dừng; huỷ khi đã done trả null");
  it.todo("claimHistoryExtension với revision cũ trả null nên job hẹn từ trước không chạy");
});

describe("recordHistoryExtensionChunk", () => {
  it.todo("khúc 08/11–14/11 xong: điểm dừng thành 07/11, days_loaded tăng 7, failures về 0");
  it.todo("tới window_from: next_chunk_to null, status done, source_exhausted false");
  it.todo("bốn khúc 7 ngày liền không có dữ liệu: status done, source_exhausted true, điểm dừng còn nguyên");
  it.todo("một khúc có dữ liệu giữa các khúc trống thì đếm ngày trống lại từ 0");
  it.todo("biên: người dùng tạm dừng lúc khúc đang chạy: điểm dừng vẫn tiến, status giữ paused");
  it.todo("biên: ghi cùng khúc hai lần thì lần sau trả null, không cộng hai lần");
});

describe("hasWearDataBetween", () => {
  it.todo("có bước chân, nhịp nghỉ, giấc ngủ hoặc buổi tập thì true");
  it.todo("chỉ có cân nặng, chu kỳ hay kcal nền thì false");
});

describe("extensionProgressAfterChunk", () => {
  const current = { status: "running" as const, windowFrom: "2026-10-01", daysLoaded: 30, emptyDays: 0 };
  const last = { chunkFrom: "2026-10-01", chunkTo: "2026-10-05", hasData: true };

  it("khúc giữa chừng: điểm dừng lùi về ngày trước khúc, lượt chưa kết thúc", () => {
    expect(extensionProgressAfterChunk(current, { chunkFrom: "2026-11-08", chunkTo: "2026-11-14", hasData: true })).toEqual({
      daysLoaded: 37, nextChunkTo: "2026-11-07", emptyDays: 0, sourceExhausted: false, finished: false,
    });
  });
  it("khúc cuối xong sau khi người dùng tạm dừng: lượt vẫn kết thúc", () => {
    expect(extensionProgressAfterChunk({ ...current, status: "paused" }, last)).toMatchObject({ nextChunkTo: null, finished: true });
  });
  it("tạm dừng khi còn khúc: chưa kết thúc, còn điểm dừng để nạp tiếp", () => {
    const next = extensionProgressAfterChunk({ ...current, status: "paused" }, { ...last, chunkFrom: "2026-10-02" });
    expect(next).toMatchObject({ nextChunkTo: "2026-10-01", finished: false });
  });
  it("đã huỷ thì khúc cuối không đổi lượt thành done", () => {
    expect(extensionProgressAfterChunk({ ...current, status: "cancelled" }, last).finished).toBe(false);
  });
  it("đủ 28 ngày trống khi đang tạm dừng: kết thúc vì nguồn hết dữ liệu", () => {
    const next = extensionProgressAfterChunk(
      { ...current, status: "paused", emptyDays: 21 },
      { chunkFrom: "2026-11-08", chunkTo: "2026-11-14", hasData: false },
    );
    expect(next).toMatchObject({ emptyDays: 28, sourceExhausted: true, finished: true });
  });
});
