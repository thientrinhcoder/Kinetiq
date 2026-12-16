// Câu tiếng Việt cố định của buổi tập được kê và của lớp lọc an toàn (Spec §10.2, §10.9). Không sinh câu từ nguồn
// khác và không chèn chữ người dùng gõ (ghi chú chấn thương) vào lời khuyên: câu không bao giờ chứa tên thuốc, liều
// hay chẩn đoán. Số trong câu chỉ là thời lượng, vùng, nhịp/phút và mức gắng sức do công thức tính.
import type { InjuryArea, SafetyRuleCode } from "@kinetiq/contracts";
import { sportName } from "./copy.js";
import { RECOMMEND } from "./params.js";

/** Tên môn viết thường cho các mã môn Garmin hay gặp; mã khác lấy từ bảng tên môn của khuyến nghị. */
const EXTRA_SPORT_NAMES: Record<string, string> = {
  trail_running: "chạy địa hình",
  treadmill_running: "chạy máy",
  indoor_running: "chạy trong nhà",
  track_running: "chạy sân điền kinh",
  indoor_cycling: "đạp xe trong nhà",
  road_biking: "đạp xe đường trường",
  mountain_biking: "đạp xe địa hình",
  lap_swimming: "bơi",
  open_water_swimming: "bơi",
  indoor_rowing: "chèo máy",
  walking: "đi bộ",
  jump_rope: "nhảy dây",
  soccer: "đá bóng",
  basketball: "bóng rổ",
  volleyball: "bóng chuyền",
  tennis: "quần vợt",
  badminton: "cầu lông",
  pickleball: "pickleball",
  boxing: "quyền anh",
  strength_training: "tập sức mạnh",
};

/** Tên môn viết thường; `null` khi mã môn không có tên tiếng Việt. */
export const sportLabel = (sport: string | null): string | null =>
  sport === null ? null : (EXTRA_SPORT_NAMES[sport] ?? sportName(sport));

/** Viết hoa chữ cái đầu. */
export const capitalize = (s: string): string => s.charAt(0).toLocaleUpperCase("vi") + s.slice(1);

/** Tên vùng chấn thương, viết hoa đầu câu. `other` không nêu chữ người dùng gõ. */
export const INJURY_AREA_NAMES: Record<InjuryArea, string> = {
  knee: "Đầu gối",
  ankle: "Cổ chân",
  lower_back: "Lưng dưới",
  shoulder: "Vai",
  wrist: "Cổ tay",
  other: "Chỗ chấn thương",
};

export const PRESCRIPTION_COPY = {
  /** Tên hoạt động đứng đầu câu kê bài. */
  activity: {
    stretch: "Giãn cơ",
    walkLight: "Đi bộ nhẹ",
    walk: "Đi bộ",
    walkBrisk: "Đi bộ nhanh",
    strengthHeavy: "Tập sức mạnh nặng",
    strengthLight: "Tập sức mạnh kỹ thuật nhẹ",
    qualityGeneric: "Buổi chất lượng theo môn quen",
    generic: "Tập môn quen",
  },
  /** Đuôi câu theo tình huống §10.2; thân câu (môn, thời lượng, cường độ) dựng từ trường của buổi kê. */
  suffix: {
    rest: " nếu muốn, còn lại nghỉ hoàn toàn",
    red: `, sau đó giãn cơ ${RECOMMEND.recovery.stretchMin} phút`,
    strainStreak: ": ngày nhẹ sau chuỗi Strain cao",
    longZone2: " thay vì cường độ cao",
    base: " để xây nền hiếu khí",
    tempo: ", nhịp đều ở mức tempo",
    intervals: `: khởi động ${RECOMMEND.zoneGuidance.intervals.warmUpMin} phút, ${RECOMMEND.zoneGuidance.intervals.count} hiệp × ${RECOMMEND.zoneGuidance.intervals.workMin} phút, nghỉ ${RECOMMEND.zoneGuidance.intervals.restMin} phút vùng 1–2 giữa hiệp`,
    buildLoad: " để kéo tải tập lên dần",
  },
  /** Khung `training` khi Strain đã đạt trần mục tiêu. */
  targetReached: "Đã đạt Strain mục tiêu, buổi tối nên giãn cơ 10 phút",
  duration: (min: number, max: number): string => (min === max ? `${min} phút` : `${min}–${max} phút`),
  hr: (zone: number, fromBpm: number, toBpm: number): string => `vùng ${zone} (${fromBpm}–${toBpm} nhịp/phút)`,
  rpe: (min: number, max: number, talkTest: boolean): string =>
    `ở mức gắng sức ${min === max ? `${min}` : `${min}–${max}`}/10${talkTest ? " (vẫn nói chuyện được thành câu)" : ""}`,
};

/** Ghi chú hiển thị của từng quy tắc đã áp (`SafetyApplied.note`). */
export const SAFETY_NOTES: Record<SafetyRuleCode, string> = {
  hr_medication: "Dùng thang gắng sức thay cho nhịp tim",
  condition_cardio: "Giữ vùng 3 trở xuống, Strain mục tiêu tối đa 12",
  condition_diabetes: "Mang theo đồ ăn có đường nhanh khi tập trên 45 phút",
  condition_asthma: "Không tập vùng 5, khởi động kỹ trước khi tăng nhịp",
  pregnancy: "Giữ vùng 3 trở xuống, Strain mục tiêu tối đa 10, không tập sức mạnh nặng",
  under_18: "Không nêu Strain mục tiêu bằng số, không tập sức mạnh nặng",
  injury_knee: "Đầu gối: tránh chạy, nhảy, chơi bóng; dừng nếu đau tăng",
  injury_ankle: "Cổ chân: tránh chạy, nhảy, chơi bóng; dừng nếu đau tăng",
  injury_lower_back: "Lưng dưới: không tập sức mạnh nặng; dừng nếu đau tăng",
  injury_shoulder: "Vai: không bơi, không tập sức mạnh phần trên; dừng nếu đau tăng",
  injury_wrist: "Cổ tay: không bơi, không tập sức mạnh phần trên; dừng nếu đau tăng",
  injury_other: "Dừng nếu đau tăng",
};

export const SAFETY_COPY = {
  /** Tên thay cho môn không có tên tiếng Việt trong dòng đổi môn. */
  unknownSport: "môn quen",
  notes: SAFETY_NOTES,
  injuryAreas: INJURY_AREA_NAMES,
  /** Dòng thêm vào phần tập luyện hoặc dinh dưỡng. */
  lines: {
    cardio: "Hôm nay giữ vùng 3 trở xuống; hỏi bác sĩ trước khi tăng cường độ",
    diabetes: "Mang theo đồ ăn có đường nhanh khi tập trên 45 phút",
    asthma: "Khởi động 10–15 phút trước khi tăng nhịp",
    /**
     * Dòng chấn thương: `areas` là tên vùng đã nối (`Đầu gối, vai`); có đổi môn thì nêu môn cũ và môn mới, ví dụ
     * `Đầu gối đang đau: đổi chạy bộ thành đạp xe; dừng nếu đau tăng`.
     */
    injury: (areas: string, from: string | null, to: string | null): string =>
      from !== null && to !== null && from !== to
        ? `${areas} đang đau: đổi ${from} thành ${to}; dừng nếu đau tăng`
        : `${areas} đang đau: dừng nếu đau tăng`,
  },
  skipped: {
    injuryArea: "Vùng chấn thương không có trong danh mục",
    condition: "Bệnh nền không có trong danh mục",
  },
};
