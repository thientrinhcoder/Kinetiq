import { describe, expect, it } from "vitest";
import { ChatNumbers } from "./chat-numbers.js";
import { REFERENCE_FACTS } from "./system-prompt.js";

function numbers(...tools: unknown[]): ChatNumbers {
  const reference = new ChatNumbers();
  for (const fact of REFERENCE_FACTS) reference.addText(fact);
  const allowed = new ChatNumbers(reference).addDate("2026-12-15");
  for (const tool of tools) allowed.addToolContent(JSON.stringify(tool));
  return allowed;
}

/** Kết quả công cụ chỉ có một số đo. */
const RESTING_HR = { ngay: "2026-12-15", chi_so: [{ ten: "Nhịp tim nghỉ", gia_tri: "58 nhịp/phút" }] };
const DAY = {
  ngay: "2026-12-15",
  hoi_phuc: "72% (vùng xanh)",
  diem_giac_ngu_kinetiq: "81 điểm",
  strain: "Strain 9,4",
  chi_so: [
    { ten: "HRV đêm qua", gia_tri: "49 ms", so_voi_nen: "−9 ms so với nền" },
    { ten: "Nhịp tim nghỉ", gia_tri: "58 nhịp/phút" },
    { ten: "Tổng thời gian ngủ", gia_tri: "7g12p" },
    { ten: "Giờ đi ngủ", gia_tri: "22:47" },
    { ten: "Bước chân", gia_tri: "8.432 bước" },
    { ten: "Nhịp thở khi ngủ", gia_tri: "14,2 nhịp thở/phút" },
    { ten: "Stress trung bình (Garmin)", gia_tri: "32" },
  ],
};
const TREND = {
  chi_so: "HRV đêm qua",
  tu: "2026-12-09",
  den: "2026-12-15",
  so_ngay_co_du_lieu: "6 ngày",
  trung_binh: "52 ms",
  thap_nhat: { ngay: "2026-12-11", gia_tri: "45 ms" },
  cao_nhat: { ngay: "2026-12-14", gia_tri: "61 ms" },
};
const WORKOUTS = { tu: "2026-12-09", den: "2026-12-15", tong_so_buoi: "5 buổi", tong_thoi_luong: "4g30p", buoi_tap: [{ ngay: "2026-12-12", mon: "Chạy bộ", quang_duong: "6,2 km" }] };
const JOURNAL = { muc: [{ ten: "Cà phê", gia_tri: "2 tách" }, { ten: "Tâm trạng", gia_tri: "mức 4" }] };

describe("ChatNumbers: số bịa bị chặn khi công cụ chỉ trả nhịp tim nghỉ 58 nhịp/phút", () => {
  it.each([
    "Tuần này bạn đã tập 5 buổi.",
    "Tuần này bạn tập 5 buổi, khá đều.",
    "Tuần này bạn bận nên chỉ tập 2 buổi.",
    "Bạn đã tập hai buổi tuần này.",
    "Bạn ngủ thiếu 6 đêm trong 14 ngày qua.",
    "Bạn ngủ đủ 3/7 đêm.",
    "Bạn thức giấc 4 lần đêm qua.",
    "Điểm Strain hôm nay của bạn là chín.",
    "Điểm Strain hôm nay của bạn là 9.",
    "Hiệu quả ngủ đêm qua của bạn đạt 85%.",
    "Hồi phục của bạn hôm nay đạt 67%, trên mức hôm qua.",
    "Bạn đã tập 150 phút, đạt mục tiêu tuần.",
    "Đêm qua bạn ngủ 9 giờ.",
    "HRV đêm qua của bạn là 58.",
    "HRV đêm qua của bạn là 58 ms.",
    "Hồi phục hôm nay 58%.",
    "Nhịp tim nghỉ của bạn là 61 nhịp/phút.",
    "Bạn nên nghỉ vì đã tập 5 buổi.",
    "Có thể thấy bạn ngủ thiếu 6 đêm.",
    "Bạn có thể thấy mình ngủ thiếu 6 đêm.",
    "Trong 6 đêm qua bạn đều ngủ thiếu.",
    "Giấc ngủ của bạn rất tốt, trên 85%.",
    "Mục tiêu là 150 phút và bạn đạt 150 phút.",
  ])("%s", (sentence) => expect(numbers(RESTING_HR).unknownIn(sentence)).not.toEqual([]));
});

describe("ChatNumbers: số có nguồn được hiện", () => {
  it.each([
    ["Nhịp tim nghỉ đêm qua của bạn là 58 nhịp/phút.", RESTING_HR],
    ["Nhịp tim nghỉ đêm qua của bạn là 58.", RESTING_HR],
    ["Nhịp tim nghỉ của bạn đang ở 58 bpm.", RESTING_HR],
    ["Đêm qua bạn ngủ 7 giờ 12 phút, HRV 49 ms, thấp hơn nền 9 ms.", DAY],
    ["Bạn ngủ hơn 7 tiếng.", DAY],
    ["Bạn đi ngủ lúc 22:47, tức 10 giờ 47 tối.", DAY],
    ["Hồi phục của bạn hôm nay là 72%, Strain 9,4.", DAY],
    ["Điểm Giấc ngủ của bạn là 81/100.", DAY],
    ["Hồi phục 72%, thuộc vùng xanh (từ 67%).", DAY],
    ["Hôm nay bạn đi 8.432 bước.", DAY],
    ["Nhịp thở khi ngủ là 14,2 nhịp mỗi phút.", DAY],
    ["Stress trung bình hôm nay là 32.", DAY],
    ["Trong 7 ngày qua, HRV trung bình của bạn là 52 ms, thấp nhất 45 ms ngày 11/12.", TREND],
    ["Có số liệu của 6 đêm.", TREND],
    ["Tuần này bạn đã tập 5 buổi, tổng 4 giờ 30 phút.", WORKOUTS],
    ["Tuần này bạn đã tập năm buổi.", WORKOUTS],
    ["Buổi chạy dài nhất là 6,2 km.", WORKOUTS],
    ["Hôm nay bạn đã ghi 2 tách cà phê.", JOURNAL],
    ["Tâm trạng của bạn ở mức 4.", JOURNAL],
  ] as const)("%s", (sentence, tool) => expect(numbers(tool).unknownIn(sentence)).toEqual([]));
});

describe("ChatNumbers: lời khuyên và mốc chung được hiện dù không có công cụ", () => {
  it.each([
    "Người lớn nên ngủ 7–9 giờ mỗi đêm.",
    "Bạn nên ngủ từ 7 đến 9 giờ.",
    "Hồi phục từ 67% trở lên là vùng xanh.",
    "WHO khuyên 150 phút vận động vừa mỗi tuần.",
    "Tối nay bạn nên lên giường sớm hơn 30 phút.",
    "Bạn có thể ngủ trưa 20 phút, trước 15:00.",
    "Bạn nên tập 3 buổi mỗi tuần.",
    "Hãy thử đi ngủ sớm hơn trong 3 đêm tới.",
    "Có hai điều đáng chú ý.",
    "Mình có 3 gợi ý cho bạn.",
    "Bạn nên tập một buổi nhẹ ở vùng 2.",
    "Thứ Ba tuần trước là một ngày khá nặng.",
    "VO2 max phản ánh sức bền.",
    "Nếu đau ngực, hãy gọi 115 ngay.",
    "Bạn muốn mình xem 30 ngày qua không?",
    "1. Ngủ đúng giờ.",
  ])("%s", (sentence) => expect(numbers(RESTING_HR).unknownIn(sentence)).toEqual([]));

  it("dòng danh sách theo sau câu khuyên cũng là lời khuyên", () => {
    const allowed = numbers(RESTING_HR);
    expect(allowed.unknownIn("Tối nay bạn nên:")).toEqual([]);
    expect(allowed.unknownIn("- Giãn cơ 15 phút")).toEqual([]);
  });

  it("câu sau nói tiếp về chỉ số của câu trước", () => {
    const allowed = numbers(TREND);
    expect(allowed.unknownIn("HRV của bạn dao động nhiều.")).toEqual([]);
    expect(allowed.unknownIn("Thấp nhất là 45, cao nhất là 61.")).toEqual([]);
  });
});

describe("ChatNumbers: giờ và thời lượng ngắn trong lời khuyên", () => {
  it.each([
    "Tối nay hãy lên giường lúc 22:30.",
    "Tối nay hãy lên giường sớm, khoảng 22:30.",
    "Tránh cà phê sau 14:00.",
    "Bạn nên tránh cà phê sau 14 giờ.",
    "Trước khi ngủ, bạn thử thở chậm 5 phút.",
    "Thở chậm 5 phút trước khi ngủ.",
    "Hãy đi bộ 25 phút để hồi phục.",
    "Hôm nay bạn nên chạy 4 hiệp, mỗi hiệp 4 phút ở vùng 4, nghỉ 3 phút giữa các hiệp.",
    "Bạn nên chạy 4 x 4 phút ở vùng 4.",
    "Hãy đạp xe 90 phút ở vùng 2.",
    "Bạn nên giữ phòng ngủ khoảng 18 độ.",
    "Bạn nên ngừng cà phê 8 giờ trước khi ngủ.",
    "Đêm qua bạn ngủ ít nên tối nay hãy lên giường lúc 22:15.",
  ])("được hiện: %s", (sentence) => expect(numbers(RESTING_HR).unknownIn(sentence)).toEqual([]));
  it.each([
    "Đêm qua bạn lên giường lúc 22:30.",
    "Bạn ngủ lúc 23:40 nên hôm nay mệt.",
    "Bạn nên xem lại: đêm qua ngủ lúc 23:30.",
    "Hôm nay bạn đã tập 25 phút.",
    "Bạn nên biết REM của bạn là 45 phút.",
    "Hãy giữ 45 phút ngủ sâu như đêm qua.",
    "Hãy đi bộ 200 phút.",
    "Tuần này bạn đã chạy 4 hiệp.",
    "Bạn nên uống 5 mg melatonin.",
    "Bạn nên giữ nhịp tim 165 nhịp/phút.",
    "Mục tiêu nhịp tim nghỉ nên là 41 nhịp/phút.",
  ])("vẫn bị chặn: %s", (sentence) => expect(numbers(RESTING_HR).unknownIn(sentence)).not.toEqual([]));
});

describe("ChatNumbers: đúng đơn vị nhưng sai chỉ số, sai ngày, sai loại", () => {
  const SLEEP = {
    ngay: "2026-12-15",
    chi_so: [
      { ten: "Tổng thời gian ngủ", gia_tri: "7g12p" },
      { ten: "Ngủ sâu", gia_tri: "1g05p" },
      { ten: "REM", gia_tri: "1g35p" },
      { ten: "Thức trong đêm", gia_tri: "12p" },
      { ten: "Hiệu quả giấc ngủ", gia_tri: "94%" },
      { ten: "Giờ đi ngủ", gia_tri: "22:47" },
    ],
    ngu_trua: [{ tu: "13:05", den: "13:25", thoi_luong: "20p" }],
  };
  const RUN = {
    ngay: "2026-12-15",
    hoi_phuc: "72% (vùng xanh)",
    chi_so: [{ ten: "Nhịp tim nghỉ", gia_tri: "58 nhịp/phút", so_voi_nen: "+4 nhịp/phút so với nền" }],
    hoat_dong: [{ mon: "Chạy bộ", bat_dau: "18:05", thoi_luong: "42p", strain: "Strain 9,4" }],
  };
  const RUN_DETAIL = { tu: "2026-12-15", den: "2026-12-15", tong_so_buoi: "1 buổi", buoi_tap: [{ ngay: "2026-12-15", mon: "Chạy bộ", thoi_luong: "42p", nhip_tim_tb: "142 nhịp/phút", nhip_tim_cao_nhat: "171 nhịp/phút" }] };

  it.each([
    ["Đêm qua bạn ngủ sâu 1 giờ 35 phút.", SLEEP],
    ["Đêm qua bạn có 95 phút ngủ sâu.", SLEEP],
    ["REM của bạn là 1 giờ 5 phút.", SLEEP],
    ["Hồi phục của bạn là 94%.", SLEEP],
    ["Bạn đang nợ ngủ 42 phút.", RUN],
    ["Bạn đi ngủ lúc 18:05.", RUN],
    ["Hiệu quả ngủ của bạn là 72%.", RUN],
    ["Nhịp tim nghỉ của bạn là 4 nhịp/phút.", RUN],
    ["Nhịp tim nghỉ của bạn là 142 nhịp/phút.", RUN_DETAIL],
    ["Ngày 12/12 HRV của bạn là 61 ms.", TREND],
    ["Ngày 12 tháng 12 HRV của bạn là 61 ms.", TREND],
    ["Hôm nay bạn có 2 buổi chạy bộ.", RUN],
  ] as const)("bị chặn: %s", (sentence, tool) => expect(numbers(tool).unknownIn(sentence)).not.toEqual([]));

  it.each([
    ["Đêm qua bạn ngủ 7 giờ 12 phút, trong đó ngủ sâu 1 giờ 5 phút và REM 1 giờ 35 phút.", SLEEP],
    ["Đêm qua bạn có 95 phút REM.", SLEEP],
    ["Ngủ sâu và REM lần lượt là 65 phút và 95 phút.", SLEEP],
    ["Bạn ngủ ngon, chỉ thức 12 phút.", SLEEP],
    ["Trong giấc ngủ bạn thức 12 phút.", SLEEP],
    ["Bạn ngủ trưa 20 phút.", SLEEP],
    ["Hiệu quả ngủ đạt 94%.", SLEEP],
    ["Bạn đi ngủ lúc 22:47.", SLEEP],
    ["Hôm nay bạn có 1 buổi chạy bộ 42 phút.", RUN],
    ["Hôm nay bạn chạy 42 phút, Hồi phục 72%.", RUN],
    ["Hồi phục 72% sau buổi chạy 42 phút.", RUN],
    ["Nhịp tim nghỉ cao hơn nền 4 nhịp/phút.", RUN],
    ["Buổi chạy có nhịp tim trung bình 142.", RUN_DETAIL],
    ["Buổi chạy 42 phút, nhịp tim trung bình 142 nhịp/phút, cao nhất 171.", RUN_DETAIL],
    ["Ngày 14/12 HRV của bạn là 61 ms.", TREND],
    ["Đêm 13/12 HRV của bạn là 61 ms.", TREND],
    ["Từ 09/12 đến 15/12, HRV thấp nhất là 45 ms.", TREND],
  ] as const)("được hiện: %s", (sentence, tool) => expect(numbers(tool).unknownIn(sentence)).toEqual([]));
});

describe("ChatNumbers: đơn vị", () => {
  it("cùng giá trị khác đơn vị là số lạ", () => expect(numbers(DAY).unknownIn("Nhịp tim nghỉ của bạn là 49 nhịp/phút.")).toEqual(["49"]));
  it("giờ đi ngủ không thành thời lượng ngủ", () => {
    const allowed = numbers({ chi_so: [{ ten: "Giờ đi ngủ", gia_tri: "22:05" }] });
    expect(allowed.unknownIn("Bạn đi ngủ lúc 22 giờ.")).toEqual([]);
    expect(allowed.unknownIn("Bạn ngủ 22 giờ.")).toEqual(["22"]);
  });
  it("ngày không có trong dữ liệu là số lạ", () => {
    expect(numbers(TREND).unknownIn("Ngày 03/11 HRV của bạn thấp.")).toEqual(["03/11"]);
    expect(numbers(TREND).unknownIn("Ngày 12/12 HRV của bạn khá hơn.")).toEqual([]);
  });
});
