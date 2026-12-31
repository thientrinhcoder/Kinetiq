import type { Metadata } from "next";
import { BackLink } from "@/components/navigation/back-link";
import { resolveMockScenario } from "@/lib/data-source";
import { scenarioQuery } from "../../garmin/scenario-query";
import { AiKeyForm } from "./ai-key-form";

export const metadata: Metadata = { title: "Khoá AI" };

export default async function AiKeyPage({ searchParams }: PageProps<"/toi/tro-ly/khoa">) {
  const raw = (await searchParams)["kich-ban"];
  const settingsHref = `/toi/tro-ly${scenarioQuery(raw)}`;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <BackLink href={settingsHref}>Trợ lý AI</BackLink>
      <AiKeyForm scenario={resolveMockScenario(raw)} settingsHref={settingsHref} />
    </div>
  );
}
