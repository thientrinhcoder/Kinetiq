import type { AiSettings } from "@kinetiq/contracts";
import { forwardedHeaders } from "@/lib/forwarded-headers";
import { createApiClient } from "@/lib/api";
import { createApiDataSource, DATA_SOURCE_KIND, getDataSource, type MockScenario } from "@/lib/data-source";

/** Quá hạn này thì dựng màn Hôm nay không có khối AI: lời khuyên theo luật không chờ AI. */
const TIMEOUT_MS = 1500;

/**
 * Cài đặt AI cho thẻ khuyến nghị, đọc từ máy chủ kèm cookie phiên của yêu cầu hiện tại. Hỏng hay chậm thì trả `null`,
 * không bao giờ ném lỗi.
 */
export async function loadAiSettings({ scenario }: { scenario?: MockScenario } = {}): Promise<AiSettings | null> {
  try {
    if (DATA_SOURCE_KIND === "mock") return await getDataSource({ scenario }).getAiSettings();
    const client = createApiClient({
      headers: await forwardedHeaders(),
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }),
    });
    return await createApiDataSource(client).getAiSettings();
  } catch {
    return null;
  }
}
