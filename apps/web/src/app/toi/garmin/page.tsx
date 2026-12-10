import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { focusRing } from "@/components/ui/interaction";
import { resolveMockScenario } from "@/lib/data-source";
import { GarminConnectFlow } from "./garmin-connect-flow";
import { scenarioQuery } from "./scenario-query";

export const metadata: Metadata = { title: "Kết nối Garmin" };

export default async function GarminConnectPage({ searchParams }: PageProps<"/toi/garmin">) {
  // `?kich-ban=garmin-not-connected` chọn trạng thái mẫu; chế độ api bỏ qua tham số này.
  const raw = (await searchParams)["kich-ban"];
  const scenario = resolveMockScenario(raw);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Link
        href={`/toi${scenarioQuery(raw)}`}
        className={`-ml-2 inline-flex min-h-touch min-w-touch items-center gap-1 self-start rounded-sm px-2 text-body font-semibold text-text ${focusRing}`}
      >
        <ChevronLeft aria-hidden="true" className="size-5" />
        Tôi
      </Link>
      <GarminConnectFlow scenario={scenario} />
    </div>
  );
}
