import type { Metadata } from "next";
import { BackLink } from "@/components/navigation/back-link";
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
      <BackLink href={`/toi${scenarioQuery(raw)}`}>Tôi</BackLink>
      <GarminConnectFlow scenario={scenario} />
    </div>
  );
}
