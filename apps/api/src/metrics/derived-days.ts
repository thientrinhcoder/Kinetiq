import type { EnergyDay, StressDay } from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";

/** Căng thẳng và Năng lượng tự tính đã lưu của một ngày. */
export interface DerivedDay {
  stress: StressDay | null;
  energy: EnergyDay | null;
}

/**
 * Căng thẳng (Spec §16) và Năng lượng (Spec §17) tự tính đã lưu theo ngày trong `[from, to]`, khoá theo
 * ngày. Màn Stress và xu hướng `stress.self_*`, `energy.self_*` đọc qua hàm này.
 *
 * Hiện trả `Map` rỗng: bảng `derived_days` do luồng tính Căng thẳng và Năng lượng tạo song song (migration
 * 0015) và chưa có trên nhánh này, nên màn Stress trả `stressDay`/`energyDay` `null` và các mã tự tính
 * `no_data` (không bao giờ bịa số).
 * TODO(merge derived_days): sau khi gộp migration 0015, phiên điều phối thay thân hàm bằng truy vấn
 * `derived_days` qua `tx` (lọc `user_id = userId`, `metric_date` trong khoảng, `kind` `stress`/`energy`,
 * phiên bản `algo_version` hiện hành), parse `summary`/`series` bằng `StressDaySchema`/`EnergyDaySchema`
 * và bỏ dòng parse hỏng (hạ thành `no_data`, không 500).
 */
export function readDerivedDays(tx: UserTransaction, userId: string, from: string, to: string): Promise<Map<string, DerivedDay>> {
  void tx;
  void userId;
  void from;
  void to;
  return Promise.resolve(new Map());
}
