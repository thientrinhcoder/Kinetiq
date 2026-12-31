// Trợ lý của Kinetiq: nhận định AI cho lời khuyên theo khung giờ, tổng kết tuần và chữ tin nhắn Telegram từ số do công
// thức tính (`@kinetiq/scoring`, Spec §10). Mọi số trong chữ mô hình viết phải có trong đầu vào nó được xem, đúng dấu và
// đơn vị; bản không qua bộ kiểm bị loại và dùng bản luật. Mô hình là tuỳ chọn: chưa đồng ý hay thiếu khoá thì mọi chữ
// dựng bằng luật.
//   src/daily/     nhận định AI theo khung giờ và bộ kiểm chữ
//   src/providers/ giao diện chung và bộ nối tới các hãng AI
//   src/weekly/    tổng kết tuần
//   src/messages/  chữ tin Telegram dựng từ cùng bản đã lưu

export * from "./daily/number-guard.js";
export * from "./daily/ai-workout.js";
export * from "./daily/insight-guard.js";
export * from "./daily/write-insight.js";
export * from "./messages/morning-message.js";
export * from "./weekly/build-weekly-summary.js";
export * from "./messages/weekly-message.js";
export * from "./providers/types.js";
export * from "./providers/catalog.js";
export * from "./providers/create-client.js";
export { todayOnlyRules } from "./daily/insight-today-only.js";
export * from "./chat/emergency.js";
export * from "./chat/chat-numbers.js";
export * from "./chat/sentence-guard.js";
export * from "./chat/system-prompt.js";
export * from "./chat/run-chat.js";
export * from "./chat/eval/questions.js";
