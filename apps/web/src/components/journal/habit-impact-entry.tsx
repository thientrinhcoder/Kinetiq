import type { HabitImpact } from "@kinetiq/contracts";
import { ListChecks } from "lucide-react";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { HABIT_IMPACT_HREF, HABIT_IMPACT_TITLE, habitEntryDescription } from "./habit-impact-logic";

export type HabitImpactEntryState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; items: readonly HabitImpact[] };

/**
 * Dòng lối vào màn Thói quen và sức khoẻ trong `/nhat-ky`. Luôn hiện và luôn bấm được; mô tả chỉ có khi đã đọc
 * được tác động thói quen (đang tải hay lỗi thì màn đích tự báo).
 */
export function HabitImpactEntry({ state }: { state: HabitImpactEntryState }) {
  return (
    <ListGroup label={HABIT_IMPACT_TITLE}>
      <li>
        <ListRow
          icon={<ListChecks />}
          title={HABIT_IMPACT_TITLE}
          description={state.status === "ready" ? habitEntryDescription(state.items) : undefined}
          href={HABIT_IMPACT_HREF}
        />
      </li>
    </ListGroup>
  );
}
