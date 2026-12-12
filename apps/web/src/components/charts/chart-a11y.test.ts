import { describe, it } from "vitest";

describe("đọc số và đơn vị", () => {
  it.todo("spokenDuration: 65 phút là '1 giờ 5 phút', 120 là '2 giờ', 45 là '45 phút'");
  it.todo("spokenMetricValue đọc đơn vị đầy đủ: 58 ms là '58 mili giây', 72 nhịp/phút là '72 nhịp mỗi phút', 72% là '72 phần trăm'");
  it.todo("spokenMetricValue mã thời lượng đơn vị giây (stress.self_duration.rest 24.720) đọc '6 giờ 52 phút'");
  it.todo("spokenDelta: +4 ms là 'tăng 4', −3 là 'giảm 3', làm tròn về 0 là 'không chênh'; thời lượng −42 phút là 'giảm 42 phút'");
  it.todo("spokenScoreBand cho dải của điểm 0–100 (Hồi phục, Căng thẳng tự tính, Năng lượng), mã khác null");
});

describe("describeTrend", () => {
  it.todo("trendHrv30Fixture: tên, khoảng 30 ngày tới hôm nay, giá trị hôm nay, chênh so với nền, nền từ 48,6 tới 60,1 mili giây, 3 ngày không có dữ liệu");
  it.todo("trendRestingHr7Fixture đọc 7 ngày, nhịp mỗi phút");
  it.todo("đang học (trendRecoveryLearning90Fixture, hiệu chỉnh 5/14): nói đang học cơ thể bạn 5 trên 14 ngày, không nói nền");
  it.todo("no_data: 'Xu hướng Cân nặng 7 ngày: chưa có dữ liệu.'");
  it.todo("ngày cuối khoảng không phải hôm nay thì đọc ngày dd/mm thay cho 'hôm nay'");
  it.todo("isTrendLearning đúng khi calibration learning hoặc trend không có nền mà mã có nền");
  it.todo("isTrendLearning sai với mã không có dải nền (điểm Hồi phục, SpO2, bước chân) dù baseline null và status ok");
  it.todo("trendPointValueText: 'Thứ Năm, 05/11: không có dữ liệu'; ngày có số đọc giá trị và chênh nền");
});

describe("trong ngày", () => {
  it.todo("describeStressDay stressDayFullFixture: trung bình, cao nhất, mức theo dải, thời gian từng dải theo giờ phút (giây chia 60)");
  it.todo("describeStressDay ngày thiếu dữ liệu đeo nói phủ 48% và thiếu dữ liệu đeo; ngày trống nói chưa có dữ liệu");
  it.todo("describeEnergyDay energyDayTestVectorFixture khớp câu §5.4: lúc dậy, thấp nhất, hiện tại kèm mức, nạp, tiêu");
  it.todo("describeEnergyDay đang hiệu chỉnh nói 'ngày n trên 3' với n = daysCollected + 1");
  it.todo("energyCalibrationProgress: daysCollected 0 cho 1/3, 1 cho 2/3, chặn ở 3/3");
  it.todo("describeDaySeries: thấp nhất và cao nhất trong ngày kèm đơn vị; chuỗi rỗng nói chưa có dữ liệu");
});

describe("giai đoạn ngủ và vùng", () => {
  it.todo("describeSleepStages sleepScreenFullFixture khớp câu §6: đêm 30/11 tới 01/12, 23:30 tới 06:10, Ngủ 6 giờ 12 phút, Thức 28 phút");
  it.todo("describeSleepStages mọi giai đoạn null: 'Giai đoạn ngủ: chưa có dữ liệu đêm qua.'");
  it.todo("stageButtonLabel: 'Sâu, 1 giờ 5 phút, 18 phần trăm thời gian ngủ'; thiếu: 'REM, không có dữ liệu'");
  it.todo("zoneRowLabel nhịp tim: 'Vùng 2, 24 phút, nền hiếu khí'; công suất không có tên vùng");
  it.todo("describeZones strainScreenFullFixture: 'tổng 1 giờ 17 phút' và năm vùng theo thứ tự");
});
