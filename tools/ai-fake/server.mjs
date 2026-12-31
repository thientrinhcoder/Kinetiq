// MÁY CHỦ GIẢ của bốn hãng AI, chỉ để thử giao thức trên máy mình. Không có mô hình nào ở đây: chữ trả về là chữ cố định.
// Chạy: node tools/ai-fake/server.mjs [cổng]   (mặc định 4139)
// Trỏ API hay worker vào: AI_TEST_BASE_URL_ANTHROPIC=http://127.0.0.1:4139/anthropic, _OPENAI=…/openai/v1,
// _GOOGLE=…/google, _OPENROUTER=…/openrouter/api/v1.
// Tình huống chọn bằng khoá giả `fake-<tình huống>-<chuỗi bất kỳ>`: ok, badkey, nocredit, rate, refusal, slow (im lặng giữa
// luồng), cut (đứt luồng), midfail (lỗi giữa luồng), badtool (tham số công cụ là JSON hỏng), overload.
// Hậu tố `call` (nocreditcall, ratecall…) thì kiểm khoá vẫn đạt, chỉ lượt gọi mô hình hỏng.
// Mô hình có chữ `missing` là không tồn tại. Có `tools` thì lượt đầu gọi công cụ đầu tiên, lượt sau trả chữ.
// GET /__requests trả các yêu cầu đã nhận, không kèm khoá; DELETE /__requests xoá danh sách.
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? 4139);
const TEXT = ["Đây là câu trả lời ", "của máy chủ giả. ", "Không phải mô hình thật."];
let seen = [];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Giá trị mẫu khớp lược đồ. */
function sample(schema) {
  if (schema.enum) return schema.enum[0];
  if (schema.anyOf) return sample(schema.anyOf[0]);
  switch (Array.isArray(schema.type) ? schema.type[0] : schema.type) {
    case "object":
      return Object.fromEntries(Object.entries(schema.properties ?? {}).map(([k, v]) => [k, sample(v)]));
    case "array":
      return [sample(schema.items ?? {})];
    case "integer":
    case "number":
      return 1;
    case "boolean":
      return true;
    default:
      return "chữ thử của máy chủ giả";
  }
}

const err = {
  anthropic: (status, type, message) => [status, { type: "error", error: { type, message }, request_id: "req_fake" }],
  openai: (status, code, type, message) => [status, { error: { message, type, param: null, code } }],
  google: (status, state, message, reason) => [
    status,
    { error: { code: status, message, status: state, details: reason ? [{ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason }] : [] } },
  ],
  openrouter: (code, message, metadata) => [code, { error: { code, message, ...(metadata ? { metadata } : {}) } }],
};

// Thông điệp lỗi cố ý lặp lại khoá: bộ nối không được để lộ nó ra ngoài.
const failures = {
  anthropic: {
    badkey: (k) => err.anthropic(401, "authentication_error", `invalid x-api-key ${k}`),
    nocredit: (k) => err.anthropic(402, "billing_error", `no credit ${k}`),
    rate: (k) => err.anthropic(429, "rate_limit_error", `slow down ${k}`),
    overload: () => err.anthropic(529, "overloaded_error", "overloaded"),
    missing: () => err.anthropic(404, "not_found_error", "model not found"),
  },
  openai: {
    badkey: (k) => err.openai(401, "invalid_api_key", "invalid_request_error", `Incorrect API key provided: ${k}`),
    nocredit: (k) => err.openai(429, "credit_balance_exhausted", "insufficient_quota", `no credit ${k}`),
    rate: (k) => err.openai(429, "rate_limit_exceeded", "rate_limit_error", `slow down ${k}`),
    overload: () => err.openai(503, "server_is_overloaded", "service_unavailable_error", "overloaded"),
    missing: () => err.openai(404, "model_not_found", "invalid_request_error", "model not found"),
  },
  google: {
    badkey: (k) => err.google(400, "INVALID_ARGUMENT", `API key not valid ${k}`, "API_KEY_INVALID"),
    nocredit: (k) => err.google(400, "FAILED_PRECONDITION", `prepay credits depleted ${k}`),
    rate: (k) => err.google(429, "RESOURCE_EXHAUSTED", `quota ${k}`),
    overload: () => err.google(503, "UNAVAILABLE", "overloaded"),
    missing: () => err.google(404, "NOT_FOUND", "model not found"),
  },
  openrouter: {
    badkey: (k) => err.openrouter(401, `User not found ${k}`),
    nocredit: (k) => err.openrouter(402, `Insufficient credits ${k}`, { limit_source: "openrouter_credits" }),
    rate: (k) => err.openrouter(429, `slow down ${k}`),
    overload: () => err.openrouter(503, "overloaded", { error_type: "provider_overloaded" }),
    missing: () => err.openrouter(404, "Not Found"),
  },
};

const hasToolResult = {
  anthropic: (b) => b.messages.some((m) => Array.isArray(m.content) && m.content.some((c) => c.type === "tool_result")),
  openai: (b) => b.input.some((i) => i.type === "function_call_output"),
  google: (b) => b.contents.some((c) => c.parts.some((p) => p.functionResponse)),
  openrouter: (b) => b.messages.some((m) => m.role === "tool"),
};
const firstTool = {
  anthropic: (b) => b.tools?.[0]?.name,
  openai: (b) => b.tools?.[0]?.name,
  google: (b) => b.tools?.[0]?.functionDeclarations?.[0]?.name,
  openrouter: (b) => b.tools?.[0]?.function?.name,
};
const schemaOf = {
  anthropic: (b) => b.output_config?.format?.schema,
  openai: (b) => b.text?.format?.schema,
  google: (b) => b.generationConfig?.responseJsonSchema,
  openrouter: (b) => b.response_format?.json_schema?.schema,
};

/** Chuỗi sự kiện SSE của từng hãng: [tên sự kiện hoặc null, dữ liệu]. */
const streams = {
  anthropic(plan, model) {
    const message = { id: "msg_fake", type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 11, output_tokens: 1 } };
    const out = [
      ["message_start", { message }],
      ["content_block_start", { index: 0, content_block: { type: "thinking", thinking: "", signature: "" } }],
      ["content_block_delta", { index: 0, delta: { type: "signature_delta", signature: "sig-fake" } }],
      ["content_block_stop", { index: 0 }],
    ];
    if (plan.tool) {
      out.push(["content_block_start", { index: 1, content_block: { type: "tool_use", id: "toolu_fake", name: plan.tool, input: {} } }]);
      for (const part of plan.args) out.push(["content_block_delta", { index: 1, delta: { type: "input_json_delta", partial_json: part } }]);
    } else {
      out.push(["content_block_start", { index: 1, content_block: { type: "text", text: "" } }]);
      for (const t of plan.text) out.push(["content_block_delta", { index: 1, delta: { type: "text_delta", text: t } }]);
    }
    const reason = plan.refusal ? "refusal" : plan.tool ? "tool_use" : "end_turn";
    out.push(["content_block_stop", { index: 1 }]);
    out.push(["message_delta", { delta: { stop_reason: reason, stop_sequence: null }, usage: { output_tokens: 7 } }]);
    out.push(["message_stop", {}]);
    return out.map(([e, d]) => [e, { type: e, ...d }]);
  },
  openai(plan, model) {
    const reasoning = { type: "reasoning", id: "rs_fake", summary: [], encrypted_content: "enc-fake" };
    const part = plan.refusal ? { type: "refusal", refusal: "no" } : { type: "output_text", text: plan.text.join(""), annotations: [] };
    const item = plan.tool
      ? { type: "function_call", id: "fc_fake", call_id: "call_fake", name: plan.tool, arguments: plan.args.join(""), status: "completed" }
      : { type: "message", id: "msg_fake", role: "assistant", status: "completed", content: [part] };
    const usage = { input_tokens: 11, output_tokens: 7, total_tokens: 18 };
    const response = { id: "resp_fake", object: "response", model, status: "completed", output: [reasoning, item], usage };
    const texts = plan.tool || plan.refusal ? [] : plan.text;
    const events = [
      { type: "response.created", response: { ...response, status: "in_progress", output: [] } },
      ...texts.map((t) => ({ type: "response.output_text.delta", item_id: "msg_fake", output_index: 1, content_index: 0, delta: t })),
      { type: "response.completed", response },
    ];
    return events.map((d, i) => [d.type, { sequence_number: i, ...d }]);
  },
  google(plan, model) {
    const chunk = (parts, finishReason) => [
      null,
      {
        candidates: [{ content: { role: "model", parts }, ...(finishReason ? { finishReason } : {}) }],
        usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 5, thoughtsTokenCount: 2 },
        modelVersion: model,
      },
    ];
    const thoughtSignature = "c2lnLWZha2U=";
    if (plan.refusal) return [[null, { promptFeedback: { blockReason: "SAFETY" }, usageMetadata: { promptTokenCount: 11 } }]];
    if (plan.tool) return [chunk([{ functionCall: { id: "fc_fake", name: plan.tool, args: plan.input }, thoughtSignature }], "STOP")];
    return [...plan.text.map((t) => chunk([{ text: t }])), chunk([{ text: "", thoughtSignature }], "STOP")];
  },
  openrouter(plan, model) {
    const base = { id: "gen-fake", object: "chat.completion.chunk", created: 1, model };
    const chunk = (delta, finish_reason = null) => [null, { ...base, choices: [{ index: 0, delta, finish_reason }] }];
    const out = [
      chunk({ role: "assistant", content: "", reasoning_details: [{ type: "reasoning.text", text: "nghĩ ", index: 0 }] }),
      chunk({ reasoning_details: [{ type: "reasoning.text", text: "tiếp", signature: "sig-fake", index: 0 }] }),
    ];
    if (plan.tool) {
      plan.args.forEach((a, i) => {
        const head = i === 0 ? { id: "call_fake", type: "function", function: { name: plan.tool, arguments: a } } : { function: { arguments: a } };
        out.push(chunk({ tool_calls: [{ index: 0, ...head }] }));
      });
    } else if (!plan.refusal) {
      for (const t of plan.text) out.push(chunk({ content: t }));
    }
    out.push(chunk({}, plan.refusal ? "content_filter" : plan.tool ? "tool_calls" : "stop"));
    out.push([null, { ...base, choices: [], usage: { prompt_tokens: 11, completion_tokens: 7, total_tokens: 18 } }]);
    return out;
  },
};
const midfail = {
  anthropic: ["error", { type: "error", error: { type: "overloaded_error", message: "Overloaded" } }],
  openai: ["error", { type: "error", code: "server_error", message: "boom", param: null, sequence_number: 99 }],
  google: [null, { error: { code: 503, message: "overloaded", status: "UNAVAILABLE" } }],
  openrouter: [null, { id: "gen-fake", error: { code: 429, message: "slow down" }, choices: [{ index: 0, delta: { content: "" }, finish_reason: "error" }] }],
};

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json", ...(status === 429 ? { "retry-after": "0" } : {}) });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname === "/__requests") {
    if (req.method === "DELETE") seen = [];
    return json(res, 200, seen);
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : null;
  const vendor = url.pathname.split("/")[1];
  if (!failures[vendor]) return json(res, 404, { error: "unknown vendor" });
  const keyHeader = ["x-api-key", "x-goog-api-key", "authorization"].find((h) => req.headers[h]) ?? null;
  const key = String(req.headers[keyHeader] ?? "").replace(/^Bearer /, "");
  const entry = {
    method: req.method,
    path: url.pathname,
    keyHeader,
    keyInUrl: key !== "" && req.url.includes(key),
    beta: req.headers["anthropic-beta"] ?? null,
    body,
    closedByClient: false,
  };
  seen.push(entry);
  res.on("close", () => {
    entry.closedByClient = !res.writableEnded;
  });

  let scenario = /^fake-([a-z]+)-/.exec(key)?.[1] ?? "badkey";
  if (req.method === "GET") {
    if (!["badkey", "nocredit", "rate", "overload"].includes(scenario)) scenario = "ok";
  } else scenario = scenario.replace(/call$/, "");
  const fromPath = decodeURIComponent(url.pathname.split("/models/")[1] ?? "").replace(/:.*$|\/endpoints$/, "");
  const model = body?.model ?? fromPath;
  const publicRoute = vendor === "openrouter" && url.pathname.includes("/models/");
  const fail = failures[vendor][scenario];
  if (fail && !publicRoute) return json(res, ...fail(key));
  if (model.includes("missing")) return json(res, ...failures[vendor].missing(key));

  if (req.method === "GET") {
    if (url.pathname.endsWith("/key")) return json(res, 200, { data: { label: "fake", limit: null, limit_remaining: null, usage: 0 } });
    if (vendor === "openrouter") {
      const supported_parameters = model.includes("notools") ? ["max_tokens"] : ["max_tokens", "tools", "structured_outputs"];
      return json(res, 200, { data: { id: model, endpoints: [{ supported_parameters }] } });
    }
    if (vendor === "google") return json(res, 200, { name: `models/${model}`, supportedGenerationMethods: ["generateContent"] });
    return json(res, 200, { id: model, type: "model", object: "model" });
  }

  const schema = schemaOf[vendor](body);
  const tool = !schema && scenario !== "refusal" && !hasToolResult[vendor](body) ? firstTool[vendor](body) : undefined;
  const plan = {
    text: schema ? [JSON.stringify(sample(schema))] : TEXT,
    tool,
    input: { ngay: "2026-12-15" },
    args: scenario === "badtool" ? ['{"ngay": "2026'] : ['{"ngay": ', '"2026-12-15"}'],
    refusal: scenario === "refusal",
  };
  let events = streams[vendor](plan, model);
  if (["slow", "cut", "midfail"].includes(scenario)) events = events.slice(0, Math.max(1, Math.ceil((events.length * 2) / 3)));
  if (scenario === "midfail") events.push(midfail[vendor]);
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const [name, data] of events) {
    res.write(`${name ? `event: ${name}\n` : ""}data: ${JSON.stringify(data)}\n\n`);
    await sleep(15);
  }
  if (scenario === "slow") return;
  if (vendor === "openrouter" && scenario === "ok") res.write("data: [DONE]\n\n");
  res.end();
});
server.listen(port, "127.0.0.1", () => console.log(`MÁY CHỦ GIẢ của bốn hãng AI: http://127.0.0.1:${port}`));
