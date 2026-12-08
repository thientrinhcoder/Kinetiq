// Chế độ dữ liệu về muộn: Garmin trả lại dữ liệu của một ngày đã qua khác với lần trước (đồng hồ đồng
// bộ trễ bổ sung mẫu nhịp tim, người dùng xoá buổi tập trên Garmin Connect). Không sửa đối tượng đã
// cache của kho spike: luôn trả bản sao.
//   late-hr=YYYY-MM-DD        dailyHeartRate của ngày đó: mọi mẫu có nhịp ở nửa sau mảng (khoảng
//                             12:00–24:00 giờ địa phương) tăng 1 nhịp/phút
//   drop-activity=YYYY-MM-DD  tìm hoạt động bỏ mọi buổi có startTimeLocal thuộc ngày đó

/** Thêm 1 nhịp/phút cho mẫu ở nửa sau `heartRateValues`; payload không đúng dạng trả nguyên. */
export function withLateHeartRate(body: unknown): unknown {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return body;
  const o = body as Record<string, unknown>;
  const values = o.heartRateValues;
  if (!Array.isArray(values)) return body;
  const half = Math.floor(values.length / 2);
  const changed = values.map((sample: unknown, i) => {
    if (i < half || !Array.isArray(sample) || typeof sample[1] !== "number") return sample;
    return [sample[0], sample[1] + 1, ...sample.slice(2)];
  });
  return { ...o, heartRateValues: changed };
}

/** Bỏ các buổi có `startTimeLocal` thuộc ngày `date` (`YYYY-MM-DD`). */
export function withoutActivitiesOn(items: readonly unknown[], date: string): unknown[] {
  return items.filter((item) => {
    const local = (item as { startTimeLocal?: unknown } | null)?.startTimeLocal;
    return !(typeof local === "string" && local.slice(0, 10) === date);
  });
}
