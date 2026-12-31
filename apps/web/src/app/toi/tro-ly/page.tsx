import type { Metadata } from "next";
import { BackLink } from "@/components/navigation/back-link";
import { resolveMockScenario } from "@/lib/data-source";
import { scenarioQuery } from "../garmin/scenario-query";
import { AssistantSettings } from "./assistant-settings";

export const metadata: Metadata = { title: "Trợ lý AI" };

export default async function AssistantSettingsPage({ searchParams }: PageProps<"/toi/tro-ly">) {
  // `?kich-ban=ai-…` chọn cài đặt mẫu; chế độ api bỏ qua tham số này.
  const params = await searchParams;
  const query = scenarioQuery(params["kich-ban"]);
  return (
    <section aria-labelledby="tieu-de-tro-ly-ai" className="flex min-w-0 flex-col gap-3">
      <BackLink href={`/toi${query}`}>Tôi</BackLink>
      <h1 id="tieu-de-tro-ly-ai" className="text-title-2">
        Trợ lý AI
      </h1>
      <AssistantSettings
        scenario={resolveMockScenario(params["kich-ban"])}
        keyHref={`/toi/tro-ly/khoa${query}`}
        keyJustSaved={params["da-luu"] === "khoa"}
        assistantHref={`/tro-ly${query}`}
        fromAssistant={params.tu === "tro-ly"}
      />
    </section>
  );
}
