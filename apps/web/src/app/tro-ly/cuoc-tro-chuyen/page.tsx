import type { Metadata } from "next";
import { ConversationList } from "@/components/assistant/conversation-list";
import { BackLink } from "@/components/navigation/back-link";
import { conversationHref } from "@/lib/assistant/links";

export const metadata: Metadata = { title: "Các cuộc trò chuyện" };

export default async function ConversationsPage({ searchParams }: PageProps<"/tro-ly/cuoc-tro-chuyen">) {
  const raw = (await searchParams)["kich-ban"];
  const scenario = typeof raw === "string" ? raw : undefined;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BackLink href={conversationHref(null, scenario)}>Trợ lý</BackLink>
      <ConversationList scenario={scenario} />
    </div>
  );
}
