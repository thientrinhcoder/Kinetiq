import { describe, expect, it } from "vitest";
import { syncChunks, syncWindow } from "./sync-window.js";

describe("syncWindow", () => {
  it.todo("đồng bộ gần nhất hôm nay 31/12: cửa sổ đúng 3 ngày 29/12–31/12");
  it.todo("đồng bộ gần nhất hôm qua 30/12: vẫn đúng 3 ngày 29/12–31/12, số lời gọi không tăng");
  it.todo("đồng bộ gần nhất 29/12 (lỡ một ngày): cửa sổ 27/12–31/12");
  it.todo("worker ngừng từ 18/12 tới 31/12: cửa sổ 16/12–31/12, lấp các ngày 19/12–28/12");
  it.todo("biên: ngừng 60 ngày thì cửa sổ là đúng 30 ngày gần nhất 02/12–31/12, không quá giới hạn adapter");
  it.todo("biên: chưa có lần đồng bộ nào (null) thì cửa sổ 3 ngày");
  it.todo("biên: 00:30 giờ Việt Nam ngày 31/12 (17:30Z ngày 30/12) thì ngày cuối là 31/12");
});

describe("readLastSyncedDay", () => {
  it.todo("lấy ngày bắt đầu (giờ Việt Nam) của lần schedule, morning hoặc manual thành công gần nhất");
  it.todo("bỏ qua lần failed, queued, running và các khúc nạp lịch sử (backfill, history)");
  it.todo("chưa có lần thường nào nhưng đã có tiến độ nạp lần đầu thì lấy ngày cuối cửa sổ nạp");
  it.todo("chưa có gì thì null; không đọc dòng của người khác");
});

describe("syncChunks", () => {
  const noon = new Date("2026-12-31T05:00:00Z");

  it("đồng bộ gần nhất hôm nay hoặc hôm qua: đúng một khúc 3 ngày", () => {
    for (const last of ["2026-12-31", "2026-12-30"]) {
      expect(syncChunks(syncWindow(noon, last))).toEqual([{ from: "2026-12-29", to: "2026-12-31" }]);
    }
  });
  it("cửa sổ đúng 7 ngày vẫn là một khúc", () => {
    expect(syncChunks({ from: "2026-12-25", to: "2026-12-31" })).toEqual([{ from: "2026-12-25", to: "2026-12-31" }]);
  });
  it("ngừng từ 18/12: 16 ngày thành ba khúc, mới trước, liền nhau", () => {
    expect(syncChunks(syncWindow(noon, "2026-12-18"))).toEqual([
      { from: "2026-12-25", to: "2026-12-31" },
      { from: "2026-12-18", to: "2026-12-24" },
      { from: "2026-12-16", to: "2026-12-17" },
    ]);
  });
  it("ngừng 60 ngày: 30 ngày gần nhất, khúc cuối 2 ngày", () => {
    const chunks = syncChunks(syncWindow(noon, "2026-11-01"));
    expect(chunks).toHaveLength(5);
    expect(chunks.at(-1)).toEqual({ from: "2026-12-02", to: "2026-12-03" });
  });
  it("khúc mới nhất đã xong hôm nay: chỉ kéo lại 3 ngày cuối và phần còn thiếu", () => {
    const fetched = [{ from: "2026-12-25", to: "2026-12-31", fetchedOn: "2026-12-31" }];
    expect(syncChunks(syncWindow(noon, "2026-12-18"), fetched)).toEqual([
      { from: "2026-12-29", to: "2026-12-31" },
      { from: "2026-12-18", to: "2026-12-24" },
      { from: "2026-12-16", to: "2026-12-17" },
    ]);
  });
  it("khúc xong từ hôm qua: ngày kéo khi chưa đủ hai ngày sau thì kéo lại", () => {
    const fetched = [{ from: "2026-12-24", to: "2026-12-30", fetchedOn: "2026-12-30" }];
    expect(syncChunks({ from: "2026-12-16", to: "2026-12-31" }, fetched)[0]).toEqual({ from: "2026-12-29", to: "2026-12-31" });
    const early = [{ from: "2026-12-20", to: "2026-12-26", fetchedOn: "2026-12-26" }];
    expect(syncChunks({ from: "2026-12-16", to: "2026-12-31" }, early)).toEqual([
      { from: "2026-12-25", to: "2026-12-31" },
      { from: "2026-12-16", to: "2026-12-19" },
    ]);
  });
});
