-- Số đo cơ thể người dùng tự nhập từ lần khám: `body_measurements` nhận thêm nguồn `manual` (không có bản
-- thô, nên `raw_payload_id` luôn null). Cân nặng trong hồ sơ chuyển thành một lần khám `manual` ghi ngày tạo
-- hồ sơ (giờ Asia/Ho_Chi_Minh): trước đây cân nặng hồ sơ áp cho mọi ngày, nên lấy mốc sớm nhất để điểm tính lại
-- những ngày đã có vẫn thấy cân nặng (ngày lưu gần nhất có thể là ngày chỉ sửa trường khác). Rồi bỏ cột `profiles.weight_kg`: từ đây cân nặng lấy lần đo mới nhất
-- của Garmin hoặc của lần khám. RLS của `body_measurements` (0014) đã cho người dùng ghi dòng của chính mình.
-- Lùi lại: thêm lại cột `profiles.weight_kg` cùng CHECK 30–250, chép cân nặng của dòng `manual` mới nhất của
-- mỗi người về hồ sơ, xoá dòng `manual`, rồi đặt lại CHECK nguồn chỉ nhận 'garmin'.
ALTER TABLE "body_measurements" DROP CONSTRAINT "body_measurements_source_check";--> statement-breakpoint
ALTER TABLE "body_measurements" ADD CONSTRAINT "body_measurements_source_check" CHECK ("body_measurements"."source" in ('garmin', 'manual'));--> statement-breakpoint
ALTER TABLE "body_measurements" ADD CONSTRAINT "body_measurements_manual_raw_check" CHECK ("body_measurements"."source" <> 'manual' or "body_measurements"."raw_payload_id" is null);--> statement-breakpoint
-- FORCE RLS áp cả cho role chủ bảng: đọc hồ sơ bằng ngữ cảnh admin, ghi từng dòng bằng ngữ cảnh của
-- chính người đó, rồi xoá ngữ cảnh. Ngày đo đã có dòng `manual` thì giữ dòng đó.
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('app.role', 'admin', true);
  FOR r IN SELECT "user_id", "weight_kg", "created_at" FROM "profiles" WHERE "weight_kg" IS NOT NULL LOOP
    PERFORM set_config('app.user_id', r."user_id", true);
    INSERT INTO "body_measurements" ("user_id", "source", "measure_date", "weight_kg")
    VALUES (r."user_id", 'manual', (r."created_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, r."weight_kg")
    ON CONFLICT ON CONSTRAINT "body_measurements_natural_key" DO NOTHING;
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
  PERFORM set_config('app.role', '', true);
END
$$;--> statement-breakpoint
ALTER TABLE "profiles" DROP CONSTRAINT "profiles_weight_kg_check";--> statement-breakpoint
ALTER TABLE "profiles" DROP COLUMN "weight_kg";
