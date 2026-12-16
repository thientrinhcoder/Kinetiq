// Người thử và tiện ích dòng lệnh dùng chung cho `schedule:preview` và `schedule:simulate`.
import {
  encryptSecret,
  loadEncryptionKey,
  notificationPrefs,
  sourceConnections,
  sourceKeyAad,
  user,
  withUserContext,
  type Database,
} from "@kinetiq/db";
import { localDateOf } from "../schedule/slots.js";

/**
 * Ba người thử của lịch: giờ buổi sáng 06:25 (mặc định), 07:00, và 06:00 (mốc buổi sáng trùng mốc cố định 06:00 nên
 * được gộp, còn 6 job).
 */
export const SCHEDULE_TEST_USERS = [
  { id: "schedule-test-0625", name: "Người thử lịch 06:25", morningTime: "06:25" },
  { id: "schedule-test-0700", name: "Người thử lịch 07:00", morningTime: "07:00" },
  { id: "schedule-test-0600", name: "Người thử lịch 06:00", morningTime: "06:00" },
] as const;

/** Key giả của người thử: không phải key Garmin thật, chỉ để có kết nối `active` đã mã hoá. */
const FAKE_API_KEY = "khoa-gia-thu-lich-dong-bo";

/**
 * Tạo (hoặc cập nhật) người thử: dòng `user` (bảng auth, không RLS), rồi trong `withUserContext` của
 * chính người đó: `notification_prefs.morning_time` và kết nối Garmin `active` với key giả đã mã hoá
 * (`KINETIQ_ENCRYPTION_KEY`). Chạy lại bao nhiêu lần cũng được.
 */
export async function seedScheduleTestUsers(db: Database, encryptionKey: Buffer = loadEncryptionKey()): Promise<void> {
  for (const u of SCHEDULE_TEST_USERS) {
    await db
      .insert(user)
      .values({ id: u.id, name: u.name, email: `${u.id}@kinetiq.test` })
      .onConflictDoNothing({ target: user.id });
    await withUserContext(db, { userId: u.id, role: "member" }, async (tx) => {
      const now = new Date();
      await tx
        .insert(notificationPrefs)
        .values({ userId: u.id, morningTime: u.morningTime })
        .onConflictDoUpdate({ target: notificationPrefs.userId, set: { morningTime: u.morningTime, updatedAt: now } });
      const { ciphertext, iv } = encryptSecret(FAKE_API_KEY, sourceKeyAad(u.id, "garmin"), encryptionKey);
      const connection = { status: "active", encryptedKey: ciphertext, keyIv: iv, lastCheckedAt: now };
      await tx
        .insert(sourceConnections)
        .values({ userId: u.id, source: "garmin", ...connection })
        .onConflictDoUpdate({
          target: [sourceConnections.userId, sourceConnections.source],
          set: { ...connection, updatedAt: now },
        });
    });
  }
}

export interface ScheduleCliOptions {
  date: string;
  seed: boolean;
}

/**
 * Đọc `--date YYYY-MM-DD` (mặc định ngày mai giờ Việt Nam) và `--no-seed` (không tạo người thử).
 * Bỏ qua `--` mà pnpm chuyển tiếp.
 */
export function parseScheduleArgs(argv: readonly string[], now: Date = new Date()): ScheduleCliOptions {
  const args = argv.filter((a) => a !== "--");
  let date = localDateOf(new Date(now.getTime() + 24 * 3600_000));
  let seed = true;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]!;
    if (arg === "--date") {
      const value = args[i + 1];
      if (!value) throw new Error("--date cần giá trị YYYY-MM-DD");
      date = value;
      i += 1;
    } else if (arg.startsWith("--date=")) {
      date = arg.slice("--date=".length);
    } else if (arg === "--no-seed") {
      seed = false;
    } else {
      throw new Error(`Tham số không hỗ trợ "${arg}" (dùng --date YYYY-MM-DD, --no-seed)`);
    }
  }
  return { date, seed };
}

/** Chuỗi kết nối `kinetiq_app` của worker. */
export function workerDatabaseUrl(): string {
  const url = process.env.KINETIQ_DATABASE_URL;
  if (!url?.trim()) throw new Error("Thiếu KINETIQ_DATABASE_URL (xem apps/worker/.env.example)");
  return url;
}
