import type { StrainScreenResponse } from "@kinetiq/contracts";
import { Watch } from "lucide-react";
import { formatActivityMeta, formatActivityStrain, spokenActivity } from "@/components/today/today-format";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { SectionHeader } from "@/components/ui/section-header";
import { EMPTY_VALUE } from "@/lib/format";
import { activityTypeLabel } from "@/lib/scores/explain";
import { ACTIVITY_ICONS, FALLBACK_ACTIVITY_ICON } from "./activity-icons";

const TITLE_ID = "hoat-dong-trong-ngay";

/** Đường dẫn chi tiết của một buổi tập; `activityId` do Garmin cấp nên luôn qua `encodeURIComponent`. */
export function activityHref(activityId: string): string {
  return `/chi-so/hoat-dong/${encodeURIComponent(activityId)}`;
}

function ActivityRow({ activity }: { activity: StrainScreenResponse["activities"][number] }) {
  const Icon = ACTIVITY_ICONS[activity.type] ?? FALLBACK_ACTIVITY_ICON;
  const typeLabel = activityTypeLabel(activity.type);
  // Tên buổi tập giữ nguyên văn như Garmin; chỉ khi không có tên mới dùng tên loại.
  const title = activity.name ?? typeLabel;
  const hasStrain = activity.strain !== null;
  return (
    <li>
      <ListRow
        href={activityHref(activity.activityId)}
        icon={<Icon />}
        title={
          <>
            <span aria-hidden="true">{title}</span>
            <span className="sr-only">{`${spokenActivity(activity, title)} Xem chi tiết.`}</span>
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

/** Mục `Hoạt động trong ngày` (docs/design/metrics-strain.md mục 1.2): mỗi buổi một dòng bấm vào chi tiết. */
export function StrainActivities({ screen, isToday }: { screen: StrainScreenResponse; isToday: boolean }) {
  const ordered = [...screen.activities].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  return (
    <section data-slot="activities" aria-labelledby={TITLE_ID} className="flex min-w-0 flex-col gap-3">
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
