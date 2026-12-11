import type { TodayResponse } from "@kinetiq/contracts";
import { Bike, Dumbbell, Footprints, Mountain, PersonStanding, Timer, Watch, Waves, type LucideIcon } from "lucide-react";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { SectionHeader } from "@/components/ui/section-header";
import { EMPTY_VALUE } from "@/lib/format";
import { activityTypeLabel } from "@/lib/scores/explain";
import { cn } from "@/lib/utils";
import { formatActivityMeta, formatActivityStrain, spokenActivity } from "./today-format";

const TITLE_ID = "hoat-dong-tieu-de";

const ACTIVITY_ICONS: Record<string, LucideIcon> = {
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

type Activity = TodayResponse["activities"][number];

export interface ActivityListProps {
  activities: TodayResponse["activities"];
  /** Chỉ đổi câu mô tả khi không có buổi tập: hôm nay chờ đồng bộ, ngày cũ thì không có. */
  isToday?: boolean;
  className?: string;
}

function ActivityRow({ activity }: { activity: Activity }) {
  const Icon = ACTIVITY_ICONS[activity.type] ?? Timer;
  const typeLabel = activityTypeLabel(activity.type);
  const title = activity.name ?? typeLabel;
  const hasStrain = activity.strain !== null;
  return (
    <li>
      <ListRow
        icon={<Icon />}
        title={
          <>
            <span aria-hidden="true">{title}</span>
            <span className="sr-only">{spokenActivity(activity, title)}</span>
          </>
        }
        description={<span aria-hidden="true">{formatActivityMeta(activity, activity.name ? typeLabel : undefined)}</span>}
        value={
          <span aria-hidden="true" className={hasStrain ? "text-strain" : "text-text-subtle"}>
            {hasStrain ? formatActivityStrain(activity.strain) : EMPTY_VALUE}
          </span>
        }
        trailing={
          <span aria-hidden="true" className="text-caption text-text-muted">
            Strain
          </span>
        }
      />
    </li>
  );
}

export function ActivityList({ activities, isToday = true, className }: ActivityListProps) {
  const ordered = [...activities].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  return (
    <section data-slot="activities" aria-labelledby={TITLE_ID} className={cn("flex min-w-0 flex-col gap-3", className)}>
      <SectionHeader title="Hoạt động trong ngày" titleId={TITLE_ID} />
      <ListGroup label="Hoạt động trong ngày">
        {ordered.length === 0 ? (
          <li>
            <ListRow
              icon={<Watch />}
              title="Chưa có hoạt động"
              description={isToday ? "Buổi tập từ Garmin sẽ hiện ở đây sau lần đồng bộ tới." : "Ngày này không có buổi tập nào."}
            />
          </li>
        ) : (
          ordered.map((activity) => <ActivityRow key={activity.activityId} activity={activity} />)
        )}
      </ListGroup>
    </section>
  );
}
