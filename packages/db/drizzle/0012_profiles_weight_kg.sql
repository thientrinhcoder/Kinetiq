-- Cân nặng người dùng nhập (kg), đầu vào tải sức mạnh của Strain. Null khi chưa nhập; CHECK 30–250 khớp
-- `WEIGHT_KG_RANGE` của contracts. RLS của `profiles` (0009) áp theo dòng nên đã phủ cột mới, không cần policy thêm.
ALTER TABLE "profiles" ADD COLUMN "weight_kg" real;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_weight_kg_check" CHECK ("profiles"."weight_kg" between 30 and 250);
