// Ghép đầu vào `recommend()` từ dữ liệu đã đọc của một ngày; mã dùng chung với lời khuyên buổi sáng của worker sống ở
// `@kinetiq/worker`, để bản đã lưu và bản API tính khi đọc có cùng `facts`.
export { buildRecommendInput, type RecommendSources } from "@kinetiq/worker";
