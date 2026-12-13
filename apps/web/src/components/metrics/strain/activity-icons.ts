import { Bike, Dumbbell, Footprints, Mountain, PersonStanding, Timer, Waves, type LucideIcon } from "lucide-react";

/** Biểu tượng theo loại hoạt động của Garmin, giống danh sách hoạt động ở màn Hôm nay; loại lạ dùng `Timer`. */
export const ACTIVITY_ICONS: Record<string, LucideIcon> = {
  running: Footprints,
  trail_running: Footprints,
  treadmill_running: Footprints,
  walking: Footprints,
  hiking: Mountain,
  cycling: Bike,
  indoor_cycling: Bike,
  swimming: Waves,
  lap_swimming: Waves,
  strength_training: Dumbbell,
  yoga: PersonStanding,
};

export const FALLBACK_ACTIVITY_ICON: LucideIcon = Timer;
