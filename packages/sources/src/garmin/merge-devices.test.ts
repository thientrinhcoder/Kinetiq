import { describe, expect, it } from "vitest";
import { physiologicalDayWindow, strainDayWindow } from "./merge-devices.js";
import { vietnamDateOf } from "./normalize.js";

// Mười ca bắt buộc của docs/garmin-multi-device-rules.md (mục 8), viết dạng cho/khi/thì.
describe("gộp hai thiết bị: ca bắt buộc", () => {
  it.todo(
    "cho hai payload heart-rate-daily cùng có ts 05:32 ngày 08/12/2026 với 148 và 151, khi chuẩn hoá theo thứ tự fetched_at, thì hr_samples có đúng một dòng cho ts đó với bpm 151 của payload kéo sau",
  );
  it.todo("cho chuỗi nhịp tim có mẫu [ts, null], khi chuẩn hoá, thì mẫu null không thành dòng hr_samples");
  it.todo(
    "cho sleep-daily ngày 08/12/2026 đồng bộ hai lần (22:40–05:05 rồi 22:42–05:04), khi chuẩn hoá lần hai, thì chỉ một dòng sleeps với mọi cột theo bản sau",
  );
  it.todo("cho sleep-daily có sleepTimeSeconds = null, khi chuẩn hoá, thì không có dòng sleeps");
  it.todo(
    "cho hai giấc trưa 12:40–13:15 và 12:42–13:10 từ hai deviceId và napTimeSeconds trống, khi tính tổng ngủ trưa bằng napUnionSeconds, thì được 2.100 giây",
  );
  it.todo(
    "cho buổi running 05:30–06:20 có 8.200 m và stop_watch 05:28–06:25 không quãng đường, khi chọn bản ghi chính, thì running là bản ghi chính, stop_watch là buổi phụ của nó và kết quả vẫn có cả hai buổi",
  );
  it.todo(
    "cho hai buổi giao 20 phút, buổi ngắn dài 60 phút (33%), khi chọn bản ghi chính, thì cả hai là bản ghi chính",
  );
  it.todo(
    "cho ngày có hr_samples và có buổi tập có giây theo vùng, khi tính đầu vào Strain, thì nguồn là hr_samples và đầu vào không đổi khi thêm hay bỏ buổi tập",
  );
  it.todo(
    "cho ngày không có mẫu nhịp tim và hai buổi trùng ≥ 50%, khi tính đầu vào Strain dự phòng, thì chỉ giây theo vùng của bản ghi chính được tính, nhãn \"Chỉ tính buổi tập\", một buổi bị loại vì trùng",
  );
  it.todo("cho cùng dữ liệu đồng bộ hai lần, khi tính đầu vào Strain ngày, thì hai kết quả bằng nhau");
});

describe("mergeHrSamples", () => {
  it.todo("mảng rỗng cho mảng rỗng");
  it.todo("đầu ra sắp theo ts tăng dần dù đầu vào lộn xộn");
  it.todo("cùng ts: mẫu đến sau thắng, giữ cả các trường kèm theo (rawPayloadId) của mẫu đó");
  it.todo("mẫu null đến sau một mẫu hợp lệ cùng ts không xoá mẫu hợp lệ");
  it.todo("bpm 0, âm, NaN hoặc Infinity bị bỏ");
  it.todo("bpm 25 và 240 (ngoài 30–230) vẫn được giữ, tầng tính điểm lọc");
  it.todo("ts là Date không hợp lệ thì bỏ mẫu, không ném lỗi");
});

describe("napUnionSeconds", () => {
  it.todo("hai giấc không chồng 12:40–13:00 và 15:00–15:20 cho 2.400 giây");
  it.todo("giấc nằm trọn trong giấc khác chỉ tính giấc ngoài");
  it.todo("hai giấc chạm mép 12:40–13:00 và 13:00–13:20 cho 2.400 giây, không đếm thiếu hay thừa");
  it.todo("phần giấc trưa nằm trong giấc ngủ chính bị trừ; giấc nằm trọn trong giấc ngủ chính cho 0");
  it.todo("giấc có end ≤ start bị bỏ");
  it.todo("không có giấc nào cho 0");
});

describe("isDuplicateActivity và activityOverlapSeconds", () => {
  it.todo("giao đúng 50% buổi ngắn hơn (30 trong 60 phút) là trùng");
  it.todo("giao 29 phút 59 giây trong buổi ngắn 60 phút không trùng");
  it.todo("hai buổi chạm mép (buổi sau bắt đầu đúng lúc buổi trước kết thúc) có giao 0, không trùng");
  it.todo("buổi thời lượng 0 không trùng với buổi nào, kể cả buổi bắt đầu cùng giây");
  it.todo("buổi nằm trọn trong buổi dài hơn là trùng (giao bằng 100% buổi ngắn)");
  it.todo("thời lượng âm được coi như 0");
});

describe("selectPrimaryActivities", () => {
  it.todo("không có quãng đường ở cả hai buổi trùng: buổi có giây theo vùng (tổng > 0) thắng");
  it.todo("cùng có hoặc cùng không có quãng đường và vùng: buổi dài hơn thắng");
  it.todo("mọi tiêu chí bằng nhau: activityId nhỏ hơn thắng, so như số (9 trước 10)");
  it.todo("distance null và distance 0 đều coi là không có quãng đường");
  it.todo("vùng toàn 0 coi như không có giây theo vùng");
  it.todo("ba buổi cùng trùng nhau cho một bản ghi chính và hai buổi phụ trỏ về nó");
  it.todo("chuỗi A trùng B, B trùng C, A không trùng C, A ưu tiên nhất: A và C là bản ghi chính, B là buổi phụ của A");
  it.todo("kết quả không đổi khi đảo thứ tự đầu vào");
  it.todo("cùng activityId xuất hiện hai lần chỉ còn một mục, bản xuất hiện sau thắng");
  it.todo("không có buổi nào cho mảng rỗng; một buổi là bản ghi chính");
  it.todo("buổi của spike (18 buổi, không cặp nào giao) đều là bản ghi chính");
});

describe("primaryZoneWeights", () => {
  it.todo("hai bản ghi chính giao 20 phút, buổi sau dài 60 phút: hệ số buổi sau 2/3, buổi trước 1");
  it.todo("không giao: mọi hệ số bằng 1, giây theo vùng giữ nguyên");
  it.todo("buổi sau giao với hai buổi trước chồng nhau: phần giao tính trên hợp, không trừ hai lần");
  it.todo("buổi không có vùng (mọi hrZone null) cho giây theo vùng toàn 0");
  it.todo("buổi thời lượng 0 có hệ số 1");
});

// Giờ Việt Nam `YYYY-MM-DDTHH:mm` đổi sang thời điểm UTC.
const vn = (local: string) => new Date(`${local}:00+07:00`);

describe("ca ngủ 23:30–06:10 gắn vào ngày thức dậy (Spec §2.1)", () => {
  // Đêm 10→11/12/2026 ngủ 23:30–06:10; Garmin ghi bản `sleeps` có sleep_date = 2026-12-11.
  const bedtime = vn("2026-12-10T23:30");
  const wake = vn("2026-12-11T06:10");

  it("giấc ngủ thuộc ngày thức dậy 11/12, không thuộc ngày bắt đầu ngủ 10/12", () => {
    expect(vietnamDateOf(wake)).toBe("2026-12-11");
    expect(vietnamDateOf(bedtime)).toBe("2026-12-10");
  });

  it("ngày sinh lý 11/12 bắt đầu lúc dậy 06:10 ngày 11/12", () => {
    expect(physiologicalDayWindow("2026-12-11", wake, null).start).toEqual(vn("2026-12-11T06:10"));
  });

  it("ngày sinh lý 10/12 kéo tới giờ dậy 06:10 ngày 11/12, nhưng cửa sổ Strain 10/12 cắt ở giờ ngủ 23:30", () => {
    const wake10 = vn("2026-12-10T06:05");
    expect(physiologicalDayWindow("2026-12-10", wake10, wake)).toEqual({ start: wake10, end: wake });
    expect(strainDayWindow("2026-12-10", wake10, bedtime)).toEqual({ start: wake10, end: vn("2026-12-10T23:30") });
  });
});

describe("strainDayWindow", () => {
  it.todo("có giờ dậy D và giờ ngủ đêm D (sleep_start của bản sleeps D + 1): khoảng [dậy D, ngủ đêm D)");
  it.todo("không có bản sleeps ngày D + 1: kết thúc 04:00 giờ Việt Nam ngày D + 1");
  it.todo("không có bản sleeps ngày D: bắt đầu 04:00 giờ Việt Nam ngày D");
  it.todo("ngủ đêm D sau nửa đêm (01:15 ngày D + 1): cửa sổ kéo tới 01:15 ngày D + 1");
  it.todo("giờ ngủ trước giờ dậy (dữ liệu lệch): cửa sổ rỗng, end = start");
  it.todo("không lọc giấc ngủ theo khung 03:00–14:00: giấc 08:00–15:30 vẫn là ranh giới");
  it.todo("ngày sai dạng ném RangeError tiếng Việt như physiologicalDayWindow");
});

describe("physiologicalDayWindow", () => {
  it.todo("có giờ dậy ngày D và D + 1: khoảng từ giờ dậy D tới giờ dậy D + 1");
  it.todo("không có giấc ngủ chính ngày D: bắt đầu 04:00 giờ Việt Nam (21:00 UTC hôm trước)");
  it.todo("không có giấc ngủ chính ngày D + 1: kết thúc 04:00 giờ Việt Nam ngày D + 1");
  it.todo("ngày sai dạng (12/11/2026, 2026-13-01) ném RangeError tiếng Việt");
});

describe("strainInputForDay", () => {
  it.todo("ngày chỉ có mẫu ngoài 30–230 coi như không có mẫu hợp lệ và chuyển sang dự phòng");
  it.todo("sampleSeconds cộng khoảng tới mẫu kế, khoảng hở dài hơn 5 phút chỉ tính 5 phút, mẫu cuối không cộng");
  it.todo("mẫu trùng ts chỉ tính một lần trong samples và sampleSeconds");
  it.todo("đường hr_samples vẫn báo số buổi bị loại vì trùng nhưng không trả giây theo vùng");
  it.todo("dự phòng: hai bản ghi chính giao < 50% thì giây theo vùng của buổi sau nhân hệ số, phần giao tính một lần");
  it.todo("dự phòng: thêm buổi phụ trùng ≥ 50% không làm tăng tổng giây theo vùng");
  it.todo("dự phòng: bản ghi chính không có vùng bị bỏ khỏi đầu vào nhưng vẫn là bản ghi chính");
  it.todo("không có mẫu hợp lệ và không buổi nào có vùng: nguồn none, không nhãn");
  it.todo("không bao giờ trả cả mẫu nhịp tim lẫn giây theo vùng trong một ngày");
});
