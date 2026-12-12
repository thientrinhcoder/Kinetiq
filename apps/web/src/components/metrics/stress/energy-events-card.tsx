import type { BodyBatteryEvent } from "@kinetiq/contracts";
import { BatteryCharging, BatteryLow } from "lucide-react";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { formatDelta } from "@/lib/format";
import { eventDescription, eventSpoken, eventTitle } from "./stress-format";

const TITLE_ID = "su-kien-body-battery";

export interface EnergyEventsCardProps {
  events: ReadonlyArray<BodyBatteryEvent>;
  date: string;
}

/** Khối 5: sự kiện Body Battery của Garmin. Không có sự kiện nào thì ẩn cả khối (không phải số đo). */
export function EnergyEventsCard({ events, date }: EnergyEventsCardProps) {
  if (events.length === 0) return null;
  return (
    <section data-slot="energy-events" aria-labelledby={TITLE_ID} className="flex min-w-0 flex-col gap-2">
      <h3 id={TITLE_ID} className="text-headline text-text">
        Sự kiện Body Battery (Garmin)
      </h3>
      <ListGroup label="Sự kiện Body Battery (Garmin)">
        {events.map((event) => (
          <li key={`${event.startAt}-${event.type}`}>
            <ListRow
              icon={event.impact > 0 ? <BatteryCharging strokeWidth={1.75} /> : <BatteryLow strokeWidth={1.75} />}
              title={<span aria-hidden="true">{eventTitle(event.type)}</span>}
              description={<span aria-hidden="true">{eventDescription(event, date)}</span>}
              value={<span aria-hidden="true">{formatDelta(event.impact)}</span>}
            />
            <span className="sr-only">{eventSpoken(event, date)}</span>
          </li>
        ))}
      </ListGroup>
    </section>
  );
}
