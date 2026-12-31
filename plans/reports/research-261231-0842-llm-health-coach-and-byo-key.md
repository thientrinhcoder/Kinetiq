# Chọn LLM cho trợ lý sức khoẻ tiếng Việt và cho người dùng nhập API key riêng

Ngày kiểm mọi nguồn: **2026-12-31** (trừ khi ghi khác). Nhãn **[chưa kiểm]** nghĩa là chưa xác minh được ở nguồn gốc.

## 1. Kết luận

| Hạng mục | Chọn | Điều làm lựa chọn này sai |
|---|---|---|
| Model mặc định (chủ key) | `claude-sonnet-5-6`, effort `low` | Chi phí vượt ngân sách, hoặc bộ kiểm tiếng Việt cho thấy Haiku ngang chất lượng |
| Phương án rẻ | `claude-haiku-5-5` | Trượt bộ kiểm số, gọi sai tool hoặc tiếng Việt cứng; prompt trên 100k token thì giá gấp 5 |
| Nhà cung cấp dự phòng | OpenAI `gpt-6.2-sol`, bản rẻ `gpt-6-luna` | Chính sách "tailored advice" bị siết |
| Tích hợp | Vercel AI SDK, bọc sau interface nhỏ trong `packages/agent` | SDK đổi major liên tục, hoặc không truyền được tham số riêng của hãng |
| BYO key | Danh sách nhà cung cấp cố định, gồm OpenRouter cho "model khác"; URL tuỳ ý xếp thứ hai | Người dùng cần endpoint riêng không có trên OpenRouter |

Lý do chọn mặc định:
- Repo đã gọi Claude ở `packages/agent` (viết lại lời khuyên, có lược đồ JSON và bộ kiểm số) và `apps/api` (đọc phiếu khám).
- Việc của model là diễn đạt và chọn tool, không tính toán. Phần an toàn nằm ở bộ kiểm của mình, không ở điểm benchmark.
- Sonnet 5.6 không thuộc nhóm "Covered Models" buộc lưu dữ liệu, không dùng dữ liệu API để huấn luyện nếu không cho phép.

Nên chạy bộ kiểm 30 đến 50 câu tiếng Việt trên Sonnet 5.6, Haiku 5.5 và Luna trước khi chốt. Nếu Haiku đạt thì dùng Haiku cho bản viết lại hằng ngày.

Repo đang đặt `DEFAULT_ADVICE_MODEL = "claude-sonnet-5-5"`. Đổi sang `claude-sonnet-5-6` không tăng giá.

## 2. Model, giá, khả năng (USD / 1 triệu token vào / ra)

Cả ba hãng đều có tool calling, JSON Schema và streaming.

| Hãng | Model ID | Giá | Context | Ghi chú |
|---|---|---|---|---|
| Anthropic | `claude-opus-5-6` | 4 / 20 | 1M | Covered Model, buộc lưu 30 ngày |
| Anthropic | `claude-sonnet-5-6` | 2 / 10 | 1M | max output 128k |
| Anthropic | `claude-haiku-5-5` | 0,10 / 0,50 (prompt tới 100k); 0,50 / 2,50 (trên 100k) | 1M | |
| OpenAI | `gpt-6.3-astra` | 8 / 40 | 1,05M | |
| OpenAI | `gpt-6.2-sol` | 2 / 10 (cache 0,10) | 1,05M | |
| OpenAI | `gpt-6.1-terra` | 1 / 5 | 1,05M | |
| OpenAI | `gpt-6-luna` | 0,10 / 0,50 | 1,05M | trên 272k token vào thì giá cao hơn |
| Google | `gemini-4-carbon` / `gemini-4-neon` | 4 / 20; 3 / 15 | 1M | không có free tier |
| Google | `gemini-helium` / `gemini-4-hydrogen` | 1,50 / 7,50 | 1M (Helium) | có free tier |
| Google | `gemini-3.8-flash` | 0,75 / 3,75 **đến hết 2026-12-31**, từ 2027-01-01 là **1,50 / 7,50** | [chưa kiểm] | có free tier |
| Google | `gemini-3.5-flash-lite` | 0,30 / 2,50 | 1M | có free tier |

Nguồn:
- Anthropic: [models](https://platform.claude.com/docs/en/models/overview), [pricing](https://platform.claude.com/docs/en/about-claude/pricing). Số đã cache ngày 2026-12-10 khớp, chỉ thiếu bậc giá trên 100k của Haiku.
- OpenAI: [models](https://developers.openai.com/api/docs/models), [pricing](https://developers.openai.com/api/docs/pricing).
- Google: [pricing](https://aistudio.google.com/docs/pricing), [latest models](https://aistudio.google.com/docs/latest-model). Trang không ghi GA hay preview cho Gemini 4 và Helium. Model Gemini 3/4 không tắt được reasoning.

**Ước tính chi phí mỗi người dùng mỗi tháng.** Đây là giả định, không phải số đo: 30 lần viết lại (2k vào, 1k ra) và 150 lượt chat (8k vào, 0,8k ra), tổng khoảng 1,26M vào và 0,15M ra, chưa tính cache.

| Model | Chi phí |
|---|---|
| `claude-sonnet-5-6` hoặc `gpt-6.2-sol` | khoảng 4,0 USD |
| `gemini-3.8-flash` (giá 2027) | khoảng 3,0 USD |
| `gemini-3.5-flash-lite` | khoảng 0,75 USD |
| `claude-haiku-5-5` hoặc `gpt-6-luna` | khoảng 0,20 USD |

Dùng key của chủ thì phải có hạn mức lượt chat mỗi người mỗi ngày, giống `LAB_EXTRACT_DAILY_LIMIT`.

## 3. Bằng chứng về hiệu năng sức khoẻ

| Bằng chứng | Kết quả | Độ tin cậy |
|---|---|---|
| [Artificial Analysis, HealthBench Professional](https://artificialanalysis.ai/evaluations/healthbench-professional) | Opus 5.6 74,3; Sonnet 5.6 73,7 (đã chỉnh theo độ dài) | Bên thứ ba, giám khảo là GPT-5.4 |
| [BenchLM](https://benchlm.ai/benchmarks/healthbenchprofessional) | Sonnet 5.5 69,2; GPT-6.2 Astra 66,3; Sol 65,9 | Hãng tự báo cáo, không so trực tiếp được |
| GPT-6 Luna | 60,8 | Trang tổng hợp dẫn system card OpenAI **[chưa kiểm]** |
| Haiku 5.5, Gemini Helium | Không tìm thấy điểm | |
| [PHIA](https://arxiv.org/abs/2406.06464) (agent trên dữ liệu đồng hồ) | 84% đúng ở câu hỏi số; nhờ agent sinh và chạy code | Bài Google, model cũ |
| [Personal Health Agent](https://arxiv.org/abs/2508.20148) | Tách ba vai: phân tích dữ liệu, chuyên môn sức khoẻ, coach | Abstract không có số hiệu năng |
| [AskWearables](https://arxiv.org/abs/2611.36646) | Đưa ngữ cảnh đã tính, tối thiểu thì điểm cao hơn đưa bản ghi thô khoảng 14 điểm (khoảng 7 sau khi loại nhiễu) và lộ dữ liệu ít hơn nhiều | Preprint, chỉ 100 câu |
| [VM14K](https://arxiv.org/abs/2506.01305) (trắc nghiệm y tiếng Việt) | GPT-4o khoảng 80, Claude 3.5 Sonnet khoảng 76 (số lấy từ snippet) | Model đã lỗi thời, **[chưa kiểm]** |
| [HealMed](https://arxiv.org/abs/2608.19981) | Model đóng mạnh ổn định hơn giữa các ngôn ngữ | Không rõ có tiếng Việt |

Nói thẳng: **không có bằng chứng nào đo model hiện tại làm coach sức khoẻ bằng tiếng Việt.** HealthBench đo hội thoại kiểu lâm sàng. [HealthBench gốc](https://openai.com/index/healthbench/) dùng bác sĩ biết 49 ngôn ngữ, nhưng điểm không tách riêng tiếng Việt. Kết quả PHIA và AskWearables ủng hộ thiết kế hiện tại: công thức tính số, tool trả số đã tính, model chỉ diễn đạt.

## 4. Chính sách dữ liệu

| | Anthropic | OpenAI | Gemini trả phí | Gemini miễn phí |
|---|---|---|---|---|
| Dùng để huấn luyện | Không, trừ khi cho phép | Không, trừ khi opt-in | Không | **Có, người có thể đọc** |
| Lưu mặc định | tới 30 ngày; bị gắn cờ tới 2 năm | log lạm dụng tới 30 ngày; `store` quyết định phần state | "thời gian giới hạn", không nêu số | không nêu |
| Zero retention | theo thoả thuận | phải được duyệt | qua Vertex AI | không |
| Điều khoản y tế | Chẩn đoán, đọc triệu chứng hay kết quả xét nghiệm là High-risk, cần người có chuyên môn duyệt. Nội dung wellness (ngủ, stress, dinh dưỡng, tập) được loại trừ | Cấm lời khuyên cá nhân cần giấy phép hành nghề nếu không có chuyên gia | **"may not use... to provide medical advice"** | như bên trái |
| Tuổi | Sản phẩm cho người dưới 18 cần thêm biện pháp | có điều khoản bảo vệ trẻ em | Người dùng API từ 18; app **không được** hướng tới hoặc dễ được người dưới 18 dùng | như bên trái |
| Việt Nam | được hỗ trợ | được hỗ trợ | được hỗ trợ | được hỗ trợ |

Nguồn:
- Anthropic: [retention API](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention), [thời hạn lưu](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data), [AUP](https://www.anthropic.com/legal/aup), [quốc gia](https://www.anthropic.com/supported-countries). Hai trang đầu diễn đạt khác nhau về mặc định, nên coi là 30 ngày.
- OpenAI: [your data](https://developers.openai.com/api/docs/guides/your-data), [usage policies](https://openai.com/policies/usage-policies/), [quốc gia](https://developers.openai.com/api/docs/supported-countries).
- Google: [terms, hiệu lực 2026-03-23](https://aistudio.google.com/docs/terms), [ZDR](https://aistudio.google.com/docs/zdr), [vùng](https://aistudio.google.com/docs/available-regions).

Điều khoản Gemini miễn phí ghi rõ: "Do not submit sensitive, confidential, or personal information". Ngoại lệ: tại EEA, Thuỵ Sĩ, Anh, quy định dữ liệu của bản trả phí áp dụng cho cả bản miễn phí.

Hệ quả cho sản phẩm:
1. Key Gemini miễn phí của người dùng sẽ đưa dữ liệu sức khoẻ cho Google huấn luyện. Không tìm thấy cách nhận biết tier từ key **[chưa kiểm]**. Phải cảnh báo rõ và bắt người dùng xác nhận key thuộc project đã bật billing.
2. Chat không được diễn giải kết quả xét nghiệm. Không đưa tool đọc phiếu khám vào chat, hoặc chỉ trả lại đúng khoảng tham chiếu đã ghi kèm câu "nên hỏi bác sĩ".
3. Cần cổng 18+, nhãn "bạn đang trò chuyện với AI" và câu không thay thế bác sĩ.
4. **Luật Việt Nam.** Luật 91/2025 hiệu lực 2026-01-01 và Nghị định 356/2025 coi tình trạng sức khoẻ là dữ liệu nhạy cảm. Gửi ra LLM nước ngoài là chuyển dữ liệu xuyên biên giới, có hồ sơ đánh giá tác động trong 60 ngày ([vietnam-briefing](https://www.vietnam-briefing.com/news/vietnam-personal-data-protection-regulation-decree-356.html/), [VILAF](https://www.vilaf.com.vn/blog/vietnams-new-personal-data-protection-decree-key-compliance-requirements-effective-immediately/)). Đây là nguồn thứ cấp, cần người hiểu luật xác nhận. Consent phải ghi rõ nhà cung cấp nào nhận dữ liệu, rút lại được.

**DeepSeek:** dữ liệu lưu tại Trung Quốc và chính sách riêng tư cho phép dùng đầu vào để huấn luyện ([policy](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html); điều khoản riêng của Open Platform **[chưa kiểm]**). Không khuyến nghị làm lựa chọn có sẵn.

**OpenRouter:** mặc định `data_collection: "allow"`. Phải gửi `data_collection: "deny"`, `require_parameters: true`, và cân nhắc `zdr: true` ([provider routing](https://openrouter.ai/docs/guides/routing/provider-selection)).

## 5. Tích hợp TypeScript

Phiên bản npm (`npm view`): `ai` 7.1.23, `@ai-sdk/anthropic` 4.0.129, `@ai-sdk/openai` 4.0.145, `@ai-sdk/google` 4.0.150, `@ai-sdk/openai-compatible` 3.0.112, `@openrouter/ai-sdk-provider` 3.1.0, `openai` 7.83.0, `@google/genai` 3.12.0, `@anthropic-ai/sdk` 1.25.0 (repo đang khoá 1.20.0). `ai` 7 yêu cầu Node từ 22 và zod 4, repo đáp ứng (Node từ 22.18, zod 4.6.7).

| Tiêu chí | (a) AI SDK | (b) SDK từng hãng + interface riêng | (c) SDK `openai` trỏ tới endpoint tương thích |
|---|---|---|---|
| Công viết | thấp | cao: 3 vòng tool, 3 kiểu stream, 3 kiểu lỗi | thấp nhất |
| Đủ tính năng native | tốt, qua `providerOptions` | đầy đủ | kém |
| Rủi ro lỗi ngầm | trung bình | thấp | **cao** |
| Bảo trì | theo major của SDK (5.0 2025-07, 6.0 2025-12, 7.0 2026-06) | tự bảo trì 3 adapter | theo lỗi của từng lớp compat |
| Xếp hạng | **1** | 2 | 3 (chỉ cho "model khác") |

Vì sao (c) đứng cuối:
- Anthropic nói lớp compat [không dành cho production](https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk): `strict` bị bỏ qua, `reasoning_effort` bị bỏ qua, không có prompt cache.
- Lớp compat của Gemini [còn beta](https://aistudio.google.com/docs/openai). Báo cáo cộng đồng cho thấy stream tool call thiếu `index` và mất `thought_signature`, gây lỗi 400 ở lượt sau ([open-webui #28492](https://github.com/open-webui/open-webui/issues/28492), [openai-agents-js #2786](https://github.com/openai/openai-agents-js/issues/2786)). Google chưa xác nhận.
- DeepSeek chỉ ghi [`json_object`](https://api-docs.deepseek.com/guides/json_mode), không thấy `json_schema`, và có thể trả nội dung rỗng.
- OpenRouter hỗ trợ `json_schema` [tuỳ endpoint](https://openrouter.ai/docs/guides/features/structured-outputs).

Cách làm với (a):
- Dùng `generateText` / `streamText` với [`Output.object`](https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data) và `stopWhen`; bước xuất JSON cũng tính là một step.
- Ghim đúng phiên bản. Chỉ một file trong `packages/agent` import `ai`.
- Phần "khác" dùng [`@ai-sdk/openai-compatible`](https://ai-sdk.dev/providers/openai-compatible-providers) với `supportsStructuredOutputs` và `fetch` riêng.
- Giữ nguyên trình đọc phiếu khám đang dùng SDK Anthropic. Chuyển bộ viết lời khuyên sang interface chung vì BYO key áp dụng cho nó.
- Thử trước một spike: `Output.object` + tool + stream trên cả ba hãng. Một số model Claude trả 400 khi ép `tool_choice`.

Ba quy tắc cho chat, áp dụng với mọi SDK:
- Tool lấy `userId` từ phiên đăng nhập, không bao giờ từ tham số của model. Tool chỉ trả số đã tính và đã qua consent.
- Kiểm số khi stream: chữ đã gửi không thu lại được. Đệm theo câu, kiểm số với tập kết quả tool, đạt mới đẩy ra client.
- Lược đồ JSON không giới hạn được độ dài chuỗi ở Claude, nên vẫn kiểm bằng Zod và bộ kiểm hiện có. Không đạt thì dùng bản luật.

## 6. BYO key

### Kiểm key không tốn token

| Nhà cung cấp | Base URL | Lệnh kiểm |
|---|---|---|
| OpenAI | `https://api.openai.com/v1` | `GET /models`, `Authorization: Bearer` |
| Anthropic | `https://api.anthropic.com` | `GET /v1/models`, `x-api-key` và `anthropic-version` |
| Gemini native | `https://generativelanguage.googleapis.com/v1beta` | `GET /models`, `x-goog-api-key` |
| Gemini compat | `https://generativelanguage.googleapis.com/v1beta/openai/` | cùng key |
| OpenRouter | `https://openrouter.ai/api/v1` | `GET /key` ([docs](https://openrouter.ai/docs/api/reference/limits)). `/models` công khai, trả 200 khi không có key, không dùng để kiểm |
| DeepSeek | `https://api.deepseek.com` | `GET /models` |

List models không chứng minh còn credit. Google [ghi rõ](https://aistudio.google.com/docs/troubleshooting) 200 từ `models.list` không bảo đảm gọi được suy luận. Nếu cần chắc, thêm một lượt "thử kết nối" tốn vài token.

### Lưu key
- Mã hoá AES-256-GCM. Mỗi key một DEK, DEK bọc bằng KEK để ngoài DB, có `kek_version` để xoay ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)). Gắn AAD = `userId + provider` để không chép bản mã sang người khác được.
- OWASP khuyên không để khoá trong biến môi trường. Với quy mô này, file secret quyền hạn chế hoặc KMS. Biến môi trường là phương án yếu hơn, phải ghi nhận nếu chọn.
- API chỉ trả `provider`, `model`, 4 ký tự cuối, `validatedAt`. Không có đường đọc lại key. Ô nhập chỉ ghi, có nút xoá thật. Không đưa key vào payload job của pg-boss; worker tự đọc và giải mã.
- RLS theo người dùng như các bảng khác. Rate limit endpoint lưu và kiểm key.
- Hướng dẫn người dùng tạo key riêng, có trần chi tiêu và ngày hết hạn. OpenAI [khuyên không chia sẻ key](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety). Việc người dùng dán key của họ vào app bên thứ ba có hợp điều khoản từng hãng hay không **[chưa kiểm]**.
- Lưu ý riêng: key Anthropic phạm vi organization cần thêm header `anthropic-workspace-id`, thiếu thì [400](https://platform.claude.com/docs/en/manage-claude/api-keys); hướng dẫn tạo key gắn một workspace. Gemini [từ chối key không giới hạn](https://aistudio.google.com/docs/api-key); key mới là "auth key" có thể cần khoảng 1 phút mới dùng được.

### Che log
`APICallError` của AI SDK chứa [`requestBodyValues`, `responseBody`, `responseHeaders`](https://ai-sdk.dev/docs/reference/ai-sdk-errors/ai-api-call-error). Log nguyên lỗi là lộ dữ liệu sức khoẻ. Chỉ log `statusCode`, mã lỗi của hãng, provider, model, request id. Redact `authorization`, `x-api-key`, `x-goog-api-key`, `apiKey`. Gửi Gemini key bằng header, không bằng query `?key=`.

### SSRF nếu cho URL tuỳ ý
Theo [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html): chỉ `https`; phân giải DNS, chặn mọi IP loopback, private, link-local, metadata, multicast, IPv4-mapped; kết nối đúng IP đã kiểm (chống DNS rebinding); tắt redirect; áp cả khi kiểm key và khi retry; thêm chặn ở tường lửa. Đặt timeout, trần kích thước phản hồi, không trả body lỗi của upstream về client. Danh sách cố định loại bỏ toàn bộ lớp rủi ro này, nên xếp trước.

### Ánh xạ lỗi

| Tình huống | Tín hiệu | Thông báo cho người dùng |
|---|---|---|
| Key sai, hết hạn, bị thu hồi | 401; **Gemini trả 400** | "Key không hợp lệ" |
| Hết tiền | 402 (Anthropic `billing_error`, DeepSeek, OpenRouter); OpenAI 429 với `credit_balance_exhausted` hoặc `*_limit_exceeded`; Gemini prepay hết trả 400; Anthropic trần tự đặt trả 400 | "Tài khoản AI hết hạn mức", không retry |
| Quá nhịp | 429 | đợi theo `Retry-After`, retry có giới hạn |
| Không có quyền, vùng, key bị lộ, billing Gemini | 403; 404 với model không được cấp | "Key không dùng được model này" |
| Quá tải | 529 (Anthropic), 503 | retry ngắn rồi dùng bản luật |
| Lỗi giữa stream | [sau HTTP 200](https://platform.claude.com/docs/en/api/errors) | báo trả lời bị gián đoạn |

Nguồn mã lỗi: [Anthropic](https://platform.claude.com/docs/en/api/errors), [OpenAI](https://developers.openai.com/api/docs/guides/error-codes), [Gemini](https://aistudio.google.com/docs/troubleshooting), [DeepSeek](https://api-docs.deepseek.com/quick_start/error_codes).

Key người dùng lỗi thì **không âm thầm chuyển sang key của chủ**: dữ liệu sẽ đi tới bên người dùng không chọn và chủ chịu phí. Chat báo lỗi; lời khuyên hằng ngày dùng bản luật.

## 7. Model mặc định khi người dùng tự nhập key

| Nhà cung cấp | Mặc định | Lựa chọn rẻ |
|---|---|---|
| Anthropic | `claude-sonnet-5-6` | `claude-haiku-5-5` |
| OpenAI | `gpt-6.2-sol` | `gpt-6-luna` |
| Gemini | `gemini-3.8-flash` | `gemini-3.5-flash-lite` |
| OpenRouter | người dùng nhập model id | không đặt sẵn |

Để model id trong cấu hình, không hard-code. Model đổi rất nhanh: tên cũ `gemini-2.5-flash` [đã bị chuyển hướng](https://ai.google.dev/gemini-api/docs/changelog) sang `gemini-3.5-flash-lite` từ 2026-12-01 (theo tóm tắt tìm kiếm).

## 8. Giới hạn của nghiên cứu
- Không gọi thử model nào; chưa đo tiếng Việt, độ trễ, tỉ lệ đạt bộ kiểm.
- Chưa kiểm: rate limit theo tier, điều khoản OpenRouter và DeepSeek Open Platform đầy đủ, data residency, system card của Haiku 5.5.
- Phần luật Việt Nam chỉ dựa nguồn thứ cấp, không phải tư vấn pháp lý.
- Một số trang được đọc qua công cụ tóm tắt; nên mở lại link trước khi trích nguyên văn.

## 9. Câu hỏi còn mở
1. Có cần URL tuỳ ý (Ollama, server riêng) hay OpenRouter là đủ cho "model khác"?
2. Đối tượng dùng có ai dưới 18 không? Nếu có thì không dùng Gemini.
3. Trần chi phí hằng tháng cho key của chủ là bao nhiêu?
4. Chat có được đọc kết quả xét nghiệm không? Khuyến nghị: không.
5. Trình đọc phiếu khám có dùng key của người dùng không? Khuyến nghị: giữ key của chủ ở đợt này.
