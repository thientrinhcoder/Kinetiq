import type { Metadata } from "next";
import { HabitImpactList } from "@/components/journal/habit-impact-list";
import { HABIT_IMPACT_TITLE } from "@/components/journal/habit-impact-logic";
import { BackLink } from "@/components/navigation/back-link";

export const metadata: Metadata = { title: HABIT_IMPACT_TITLE };

/** So Hồi phục, HRV và Giấc ngủ sáng hôm sau giữa ngày có và ngày không có từng thói quen. */
export default function HabitImpactPage() {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div data-slot="back">
        <BackLink href="/nhat-ky">Nhật ký</BackLink>
      </div>
      <h1 className="text-title-2">{HABIT_IMPACT_TITLE}</h1>
      <HabitImpactList />
    </div>
  );
}
