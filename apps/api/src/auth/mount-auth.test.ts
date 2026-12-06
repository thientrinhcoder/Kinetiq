import { describe, it } from "vitest";

describe("mountAuth: gắn Better Auth ở /api/auth/*", () => {
  it.todo("GET /api/auth/ok trả 200 { ok: true } từ Better Auth, không qua router Nest");
  it.todo("POST /api/auth/sign-in/email với body JSON được Better Auth đọc đủ (body parser của Nest không nuốt body)");
  it.todo("POST /api/sync vẫn nhận body JSON và kiểm bằng ZodValidationPipe như trước");
  it.todo("biên: POST /api/sync với body urlencoded vẫn được parse");
  it.todo("lỗi: JSON hỏng gửi tới /api/sync vẫn thành 400 VALIDATION_FAILED");
  it.todo("lỗi: /api/auth/khong-co trả 404 của Better Auth, không phải lỗi 500");
});
