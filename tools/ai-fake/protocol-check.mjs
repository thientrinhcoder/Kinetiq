// Thử giao thức bốn bộ nối với MÁY CHỦ GIẢ (tools/ai-fake/server.mjs), không gọi hãng thật.
// Chạy sau khi build @kinetiq/agent và bật máy chủ giả: node tools/ai-fake/protocol-check.mjs [cổng]
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

// Lấy gói theo tên từ nơi đang dùng nó, đúng bản mà API và worker chạy.
const agentPath = createRequire(new URL("../../apps/worker/package.json", import.meta.url)).resolve("@kinetiq/agent");
const { createAiClient, AiProviderError } = await import(pathToFileURL(agentPath).href);

const port = process.argv[2] ?? "4139";
const base = `http://127.0.0.1:${port}`;
const env = {
  AI_TEST_BASE_URL_ANTHROPIC: `${base}/anthropic`,
  AI_TEST_BASE_URL_OPENAI: `${base}/openai/v1`,
  AI_TEST_BASE_URL_GOOGLE: `${base}/google`,
  AI_TEST_BASE_URL_OPENROUTER: `${base}/openrouter/api/v1`,
};
const MODELS = {
  anthropic: "claude-sonnet-5-6",
  openai: "gpt-6.2-sol",
  google: "gemini-3.8-flash",
  openrouter: "anthropic/claude-sonnet-5.6",
};
const tools = [
  {
    name: "doc_giac_ngu",
    description: "Đọc giấc ngủ",
    inputSchema: { type: "object", properties: { ngay: { type: "string" } }, required: ["ngay"] },
  },
];
const schema = {
  type: "object",
  properties: { headline: { type: "string", maxLength: 36 }, actions: { type: "array", items: { type: "string" }, maxItems: 3 } },
  required: ["headline"],
};
const system = "Bạn là trợ lý thử.";
const question = { role: "user", text: "Đêm qua tôi ngủ thế nào?" };
const maxOutputTokens = 500;

let failed = 0;
const report = (vendor, name, ok, detail) => {
  if (!ok) failed += 1;
  console.log(`${ok ? "ĐẠT  " : "TRƯỢT"} ${vendor.padEnd(10)} ${name.padEnd(26)} ${detail}`);
};
const caught = async (run) => {
  try {
    await run();
    return null;
  } catch (e) {
    return e;
  }
};
const requests = async () => (await fetch(`${base}/__requests`)).json();

for (const [provider, model] of Object.entries(MODELS)) {
  const make = (scenario, m = model) => {
    const apiKey = `fake-${scenario}-SECRET1234567890`;
    return { apiKey, client: createAiClient({ provider, model: m, apiKey, source: "own" }, { env }) };
  };
  await fetch(`${base}/__requests`, { method: "DELETE" });

  const { client } = make("ok");
  const pieces = [];
  const plain = await client.runTurn({ system, messages: [question], maxOutputTokens, effort: "low", onText: (t) => pieces.push(t) });
  const streamed = plain.stop === "end" && pieces.length === 3 && pieces.join("") === plain.text && plain.usage.outputTokens === 7;
  report(provider, "luồng chữ", streamed, `${pieces.length} mảnh, stop=${plain.stop}, usage=${JSON.stringify(plain.usage)}`);

  const first = await client.runTurn({ system, messages: [question], tools, maxOutputTokens });
  const call = first.toolCalls[0];
  report(provider, "gọi công cụ", first.stop === "tool_use" && call?.input?.ngay === "2026-12-15", JSON.stringify(call));
  const second = await client.runTurn({
    system,
    tools,
    maxOutputTokens,
    messages: [
      question,
      { role: "assistant", text: first.text, toolCalls: first.toolCalls, raw: first.raw },
      { role: "tool", results: [{ callId: call.id, name: call.name, content: '{"diem":82}' }] },
    ],
  });
  const received = await requests();
  const replay = JSON.stringify(received.at(-1).body);
  const replayed = /sig-fake|enc-fake|c2lnLWZha2U=/.test(replay) && replay.includes("diem");
  report(provider, "gửi lại suy luận", second.stop === "end" && replayed, `yêu cầu sau có chữ ký và kết quả công cụ: ${replayed}`);
  const inHeader = received.every((r) => r.keyHeader && !r.keyInUrl);
  report(provider, "khoá ở header", inHeader, `header ${received[0].keyHeader}, khoá trong URL: ${received.some((r) => r.keyInUrl)}`);
  console.log(`      ${provider} thân yêu cầu: ${JSON.stringify({ beta: received[1].beta, ...received[1].body })}`);

  const json = await client.completeJson({ system, prompt: "viết", schemaName: "nhan_dinh", schema, maxOutputTokens, effort: "low" });
  const shaped = typeof json.value?.headline === "string" && Array.isArray(json.value?.actions);
  report(provider, "JSON theo lược đồ", shaped, JSON.stringify(json.value));

  report(provider, "kiểm khoá đúng", (await caught(() => client.verify())) === null, "không lỗi");
  const missing = await caught(() => make("ok", "vendor/missing-model").client.verify());
  report(provider, "mô hình không có", missing?.code === "AI_MODEL_NOT_FOUND", String(missing?.message));
  if (provider === "openrouter") {
    const limited = await caught(() => make("ok", "vendor/notools-model").client.verify());
    report(provider, "mô hình không có công cụ", limited?.code === "AI_MODEL_NOT_FOUND", String(limited?.message));
  }

  const expected = { badkey: "AI_KEY_INVALID", nocredit: "AI_KEY_NO_CREDIT", rate: "AI_RATE_LIMITED", overload: "AI_UNAVAILABLE" };
  for (const [scenario, code] of Object.entries(expected)) {
    for (const [name, run] of [
      ["kiểm khoá", (c) => c.verify()],
      ["lượt gọi", (c) => c.runTurn({ system, messages: [question], maxOutputTokens })],
    ]) {
      const { apiKey, client: c } = make(scenario);
      const e = await caught(() => run(c));
      const leaked = JSON.stringify({ ...e, message: e?.message, stack: e?.stack, cause: String(e?.cause) }).includes(apiKey);
      report(provider, `${scenario} (${name})`, e instanceof AiProviderError && e.code === code && !leaked, `${e?.message}, lộ khoá: ${leaked}`);
    }
  }
  for (const [scenario, code] of [
    ["cut", "AI_UNAVAILABLE"],
    ["midfail", provider === "openrouter" ? "AI_RATE_LIMITED" : "AI_UNAVAILABLE"],
  ]) {
    const e = await caught(() => make(scenario).client.runTurn({ system, messages: [question], maxOutputTokens }));
    report(provider, scenario, e?.code === code, String(e?.message));
  }
  const refused = await make("refusal").client.runTurn({ system, messages: [question], tools, maxOutputTokens });
  report(provider, "từ chối (lượt)", refused.stop === "refusal" && refused.toolCalls.length === 0, `stop=${refused.stop}`);
  const refusedJson = await caught(() =>
    make("refusal").client.completeJson({ system, prompt: "viết", schemaName: "x", schema, maxOutputTokens }),
  );
  report(provider, "từ chối (JSON)", refusedJson?.code === "AI_REFUSED", String(refusedJson?.message));
  // Gemini trả tham số đã là đối tượng, không có JSON để hỏng.
  if (provider !== "google") {
    let turn;
    const bad = await caught(async () => {
      turn = await make("badtool").client.runTurn({ system, messages: [question], tools, maxOutputTokens });
    });
    const ok = bad === null && turn.stop === "tool_use" && turn.toolCalls[0].input === undefined;
    report(provider, "tham số công cụ hỏng", ok, bad ? String(bad.message) : `input=${JSON.stringify(turn.toolCalls[0]?.input)}`);
  }

  const controller = new AbortController();
  const started = Date.now();
  const abort = await caught(() =>
    make("slow").client.runTurn({
      system,
      messages: [question],
      maxOutputTokens,
      signal: controller.signal,
      onText: () => setTimeout(() => controller.abort(), 20),
    }),
  );
  const elapsed = Date.now() - started;
  await new Promise((r) => setTimeout(r, 100));
  const closed = (await requests()).at(-1).closedByClient;
  report(provider, "người dùng huỷ", abort?.name === "AbortError" && closed, `${abort?.name} sau ${elapsed} ms, kết nối tới hãng đã đóng: ${closed}`);
  const timeout = await caught(() =>
    make("slow").client.completeJson({ system, prompt: "viết", schemaName: "x", schema, maxOutputTokens, timeoutMs: 400 }),
  );
  report(provider, "quá hạn", timeout?.code === "AI_UNAVAILABLE", String(timeout?.message));
}

const credentials = { provider: "openai", model: "gpt-6.2-sol", apiKey: "fake-ok-0000", source: "own" };
const prod = await caught(async () => createAiClient(credentials, { env: { ...env, NODE_ENV: "production" } }));
report("chung", "ghi đè URL ở production", prod !== null, String(prod?.message));
const outside = await caught(async () => createAiClient(credentials, { env: { AI_TEST_BASE_URL_OPENAI: "https://example.com/v1" } }));
report("chung", "ghi đè URL ra ngoài", outside !== null, String(outside?.message));
console.log(failed === 0 ? "TẤT CẢ ĐẠT (máy chủ giả)" : `${failed} lượt TRƯỢT`);
process.exit(failed === 0 ? 0 : 1);
